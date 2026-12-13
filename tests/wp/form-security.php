<?php
/**
 * Tests de seguridad de formularios (2.4): SSRF IPv4/IPv6, wrapper HTTP,
 * email de confirmacion, secretos y rate limit atomico.
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/form-security.php --user=<id-admin>
 *
 * No hace peticiones de red reales: pre_http_request simula las respuestas.
 * No envia correos: pre_wp_mail corta el envio.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/form-security.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_sec_ok']      = 0;
$GLOBALS['vb_sec_fail']    = array();
$GLOBALS['vb_sec_files']   = array();
$GLOBALS['vb_sec_options'] = array();
$GLOBALS['vb_sec_rl']      = array();
$GLOBALS['vb_sec_mail']    = null;

function vb_sec_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_sec_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_sec_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Respuesta HTTP simulada. */
function vb_sec_http_response( $code = 200, $body = '{}' ) {
	return array(
		'headers'  => array(),
		'body'     => $body,
		'response' => array( 'code' => $code, 'message' => 'OK' ),
		'cookies'  => array(),
	);
}

try {
	WP_CLI::log( 'SSRF: IPv4/IPv6 privadas, reservadas y metadatos' );
	$private = array(
		'http://127.0.0.1/',
		'http://10.0.0.1/',
		'http://172.16.5.4/x',
		'http://192.168.1.5/x',
		'http://169.254.169.254/latest/meta-data/',
		'http://0.0.0.0/',
		'http://100.64.0.1/',
		'http://[::1]/',
		'http://[fe80::1]/',
		'http://[fc00::1]/',
		'http://[fd12:3456::1]/',
		'http://[::ffff:192.168.1.1]/',
		'http://localhost/',
		'http://foo.local/',
		'http://servicio.internal/',
		'http://metadata.google.internal/computeMetadata/v1/',
	);
	$all_rejected = true;
	foreach ( $private as $url ) {
		if ( false !== velocita_builder_validate_external_url( $url ) ) {
			$all_rejected = false;
			WP_CLI::warning( 'URL privada aceptada: ' . $url );
		}
	}
	vb_sec_t( 'todas las URLs privadas/reservadas se rechazan', $all_rejected );
	vb_sec_t( 'IP publica IPv4 aceptada', 'https://93.184.216.34/' === velocita_builder_validate_external_url( 'https://93.184.216.34/' ) );
	vb_sec_t( 'IP publica IPv6 aceptada', 'http://[2606:4700:4700::1111]/' === velocita_builder_validate_external_url( 'http://[2606:4700:4700::1111]/' ) );
	vb_sec_t( 'esquema no http(s) rechazado', false === velocita_builder_validate_external_url( 'ftp://93.184.216.34/' ) && false === velocita_builder_validate_external_url( 'javascript:alert(1)' ) );
	vb_sec_t( 'credenciales embebidas rechazadas', false === velocita_builder_validate_external_url( 'https://user:pass@93.184.216.34/' ) );
	vb_sec_t( 'IP no publica detectada por helper', ! velocita_builder_ip_is_public( 'fd00::1' ) && ! velocita_builder_ip_is_public( '::ffff:127.0.0.1' ) && velocita_builder_ip_is_public( '1.1.1.1' ) );

	WP_CLI::log( 'SSRF: resolucion DNS (A y AAAA)' );
	$resolver = function ( $ips, $host ) {
		switch ( $host ) {
			case 'privado.example.net':
				return array( '10.9.8.7' );
			case 'mixto.example.net':
				return array( '93.184.216.34', 'fd00::1' );
			case 'publico.example.net':
				return array( '93.184.216.34', '2606:4700:4700::1111' );
		}
		return $ips;
	};
	add_filter( 'velocita_builder_resolved_host_ips', $resolver, 10, 2 );
	vb_sec_t( 'host que resuelve a IPv4 privada rechazado', false === velocita_builder_validate_external_url( 'https://privado.example.net/hook' ) );
	vb_sec_t( 'basta una IPv6 privada entre varias IPs para rechazar', false === velocita_builder_validate_external_url( 'https://mixto.example.net/hook' ) );
	vb_sec_t( 'host con A y AAAA publicas aceptado', 'https://publico.example.net/hook' === velocita_builder_validate_external_url( 'https://publico.example.net/hook' ) );
	remove_filter( 'velocita_builder_resolved_host_ips', $resolver, 10 );

	WP_CLI::log( 'Wrapper HTTP seguro' );
	$calls = 0;
	$seen  = array();
	$http  = function ( $pre, $args, $url ) use ( &$calls, &$seen ) {
		$calls++;
		$seen = array( 'args' => $args, 'url' => $url );
		return vb_sec_http_response( 200, '{"ok":true}' );
	};
	add_filter( 'pre_http_request', $http, 10, 3 );

	$unsafe = velocita_builder_safe_remote_post( 'http://169.254.169.254/latest/meta-data/' );
	vb_sec_t( 'wrapper rechaza URL insegura con WP_Error velocity_unsafe_url', is_wp_error( $unsafe ) && 'velocity_unsafe_url' === $unsafe->get_error_code() );
	vb_sec_t( 'URL insegura no genera peticion HTTP', 0 === $calls );

	$ok = velocita_builder_safe_remote_get( 'https://93.184.216.34/hook', array( 'timeout' => 30, 'redirection' => 5 ) );
	vb_sec_t( 'wrapper permite URL publica', ! is_wp_error( $ok ) && 200 === (int) wp_remote_retrieve_response_code( $ok ) );
	vb_sec_t( 'timeout limitado a 15 s', isset( $seen['args']['timeout'] ) && 15 === (int) $seen['args']['timeout'] );
	vb_sec_t( 'no sigue redirecciones', isset( $seen['args']['redirection'] ) && 0 === (int) $seen['args']['redirection'] );
	vb_sec_t( 'reject_unsafe_urls activo', ! empty( $seen['args']['reject_unsafe_urls'] ) );
	vb_sec_t( 'limite de respuesta definido', ! empty( $seen['args']['limit_response_size'] ) && (int) $seen['args']['limit_response_size'] <= 2 * 1024 * 1024 );

	$calls = 0;
	remove_filter( 'pre_http_request', $http, 10 );
	add_filter( 'pre_http_request', function () use ( &$calls ) {
		$calls++;
		return vb_sec_http_response( 301, '' );
	}, 10, 3 );
	$redirect = velocita_builder_safe_remote_get( 'https://93.184.216.34/redirect' );
	vb_sec_t( 'respuesta 3xx no se sigue (una sola peticion)', ! is_wp_error( $redirect ) && 1 === $calls );
	remove_all_filters( 'pre_http_request' );

	WP_CLI::log( 'Email de confirmacion' );
	add_filter( 'pre_wp_mail', function ( $return, $atts ) {
		$GLOBALS['vb_sec_mail'] = $atts;
		return true;
	}, 10, 2 );
	$config = array(
		'formConfirmation' => array(
			'enabled' => true,
			'subject' => 'Gracias',
			'message' => 'Hola {name}, hemos recibido tu mensaje. Web: {site} · {email}',
		),
	);
	$GLOBALS['vb_sec_mail'] = null;
	vb_sec_t( 'confirmacion NO se envia sin captcha verificado', false === velocita_builder_send_form_confirmation( $config, 'visita@example.com', false ) && null === $GLOBALS['vb_sec_mail'] );
	vb_sec_t( 'confirmacion NO se envia por defecto (sin flag enabled)', false === velocita_builder_send_form_confirmation( array(), 'visita@example.com', true ) );
	vb_sec_t( 'confirmacion NO se envia con email invalido', false === velocita_builder_send_form_confirmation( $config, 'no-es-email', true ) );

	$GLOBALS['vb_sec_mail'] = null;
	$sent = velocita_builder_send_form_confirmation( $config, 'visita@example.com', true );
	$mail = $GLOBALS['vb_sec_mail'];
	vb_sec_t( 'confirmacion se envia con enabled===true + captcha', true === $sent && is_array( $mail ) );
	vb_sec_t( 'confirmacion sin {name} interpolado', is_array( $mail ) && false !== strpos( (string) $mail['message'], '{name}' ) );
	vb_sec_t( 'confirmacion sustituye {site} y {email}', is_array( $mail ) && false === strpos( (string) $mail['message'], '{site}' ) && false !== strpos( (string) $mail['message'], 'visita@example.com' ) );
	vb_sec_t( 'confirmacion sin HTML', is_array( $mail ) && false === strpos( (string) $mail['message'], '<' ) );
	vb_sec_t( 'flag enabled no booleano no activa el envio', false === velocita_builder_send_form_confirmation( array( 'formConfirmation' => array( 'enabled' => '1' ) ), 'visita@example.com', true ) );

	add_filter( 'velocita_form_confirmation_enabled', '__return_false' );
	vb_sec_t( 'filtro velocita_form_confirmation_enabled desactiva', false === velocita_builder_send_form_confirmation( $config, 'visita@example.com', true ) );
	remove_filter( 'velocita_form_confirmation_enabled', '__return_false' );

	update_option( 'velocita_form_confirmation_enabled', '0', false );
	$GLOBALS['vb_sec_options'][] = 'velocita_form_confirmation_enabled';
	vb_sec_t( 'opcion global desactiva la confirmacion', false === velocita_builder_send_form_confirmation( $config, 'visita@example.com', true ) );
	update_option( 'velocita_form_confirmation_enabled', '1', false );
	remove_all_filters( 'pre_wp_mail' );

	WP_CLI::log( 'Secretos y mascara' );
	$secret = 'sk-test-' . strtolower( wp_generate_password( 10, false, false ) );
	update_option( 'velocita_brevo_api_key', $secret, false );
	$GLOBALS['vb_sec_options'][] = 'velocita_brevo_api_key';
	$html = '';
	ob_start();
	velocita_builder_render_secret_field( 'velocita_brevo_api_key', 'Brevo', 'vb-test-brevo', 'xkeysib' );
	$html = (string) ob_get_clean();
	vb_sec_t( 'campo de secreto es type=password', false !== strpos( $html, 'type="password"' ) );
	vb_sec_t( 'campo de secreto no reenvia el valor', false === strpos( $html, $secret ) && false !== strpos( $html, 'value=""' ) );
	vb_sec_t( 'placeholder de clave guardada', false !== strpos( $html, '(guardada)' ) );

	if ( ! defined( 'VELOCITY_MAILCHIMP_API_KEY' ) ) {
		define( 'VELOCITY_MAILCHIMP_API_KEY', 'const-mailchimp-us1' );
	}
	update_option( 'velocita_mailchimp_api_key', 'opcion-mailchimp-us1', false );
	$GLOBALS['vb_sec_options'][] = 'velocita_mailchimp_api_key';
	vb_sec_t( 'la constante tiene prioridad sobre la opcion', 'const-mailchimp-us1' === velocita_builder_secret( 'velocita_mailchimp_api_key' ) );
	vb_sec_t( 'constante detectada por helper', velocita_builder_secret_is_constant( 'velocita_mailchimp_api_key' ) );
	$html = '';
	ob_start();
	velocita_builder_render_secret_field( 'velocita_mailchimp_api_key', 'Mailchimp', 'vb-test-mc' );
	$html = (string) ob_get_clean();
	vb_sec_t( 'campo deshabilitado si la constante existe', false !== strpos( $html, 'disabled' ) && false !== strpos( $html, 'wp-config.php' ) );
	vb_sec_t( 'nunca imprime el valor de la constante', false === strpos( $html, 'const-mailchimp-us1' ) && false === strpos( $html, 'opcion-mailchimp-us1' ) );

	WP_CLI::log( 'Rate limit atomico' );
	vb_sec_t( 'tabla velocity_rate_limits disponible', velocita_builder_maybe_create_rate_limits_table() );
	$rl_key = 'vb_sec_rl_' . strtolower( wp_generate_password( 8, false, false ) );
	$GLOBALS['vb_sec_rl'][] = $rl_key;
	velocita_builder_rate_limit_reset( $rl_key );
	$counts  = array();
	$allowed = array();
	for ( $i = 0; $i < 5; $i++ ) {
		$r         = velocita_builder_rate_limit_consume_key( $rl_key, 3, 60 );
		$counts[]  = (int) $r['count'];
		$allowed[] = (bool) $r['allowed'];
	}
	vb_sec_t( 'conteo atomico consecutivo 1..5', array( 1, 2, 3, 4, 5 ) === $counts, wp_json_encode( $counts ) );
	vb_sec_t( 'permite 3 y bloquea el 4 y 5', array( true, true, true, false, false ) === $allowed, wp_json_encode( $allowed ) );
	vb_sec_t( 'retry_after informado al bloquear', ! empty( $r['retry_after'] ) && $r['retry_after'] > 0 );
	$after = velocita_builder_rate_limit_consume_key( $rl_key, 3, 60 );
	vb_sec_t( 'el bloqueo no reinicia el contador', 6 === (int) $after['count'] );

	velocita_builder_rate_limit_reset( $rl_key );
	$fresh = velocita_builder_rate_limit_consume_key( $rl_key, 3, 60 );
	vb_sec_t( 'reset reinicia la ventana', 1 === (int) $fresh['count'] && ! empty( $fresh['allowed'] ) );

	$exceeded = array();
	delete_transient( 'velocita_rl_vb_sec_test_' . get_current_user_id() );
	velocita_builder_rate_limit_reset( 'velocita_rl_vb_sec_test_' . get_current_user_id() );
	for ( $i = 0; $i < 3; $i++ ) {
		$exceeded[] = velocita_builder_rate_limit_exceeded( 'vb_sec_test', 2, 60 );
	}
	vb_sec_t( 'rate_limit_exceeded usa el contador nuevo', array( false, false, true ) === $exceeded, wp_json_encode( $exceeded ) );

	WP_CLI::log( 'Descarga privada' );
	$uploads   = wp_upload_dir( null, false );
	$private   = trailingslashit( $uploads['basedir'] ) . 'velocita-private';
	$created_d = ! is_dir( $private );
	wp_mkdir_p( $private . '/tests' );
	$abs       = $private . '/tests/vb-sec-' . strtolower( wp_generate_password( 6, false, false ) ) . '.txt';
	file_put_contents( $abs, 'contenido privado' );
	$GLOBALS['vb_sec_files'][] = $abs;
	$relative = ltrim( str_replace( wp_normalize_path( trailingslashit( $uploads['basedir'] ) ), '', wp_normalize_path( $abs ) ), '/' );

	$headers = implode( "\n", velocita_builder_private_download_headers( $abs, array( 'name' => 'informe privado.txt' ) ) );
	vb_sec_t( 'descarga con X-Content-Type-Options: nosniff', false !== strpos( $headers, 'X-Content-Type-Options: nosniff' ) );
	vb_sec_t( 'descarga con Content-Disposition: attachment', false !== strpos( $headers, 'Content-Disposition: attachment' ) );
	vb_sec_t( 'descarga con Cache-Control privado y no-store', false !== stripos( $headers, 'Cache-Control: private, no-store' ) );
	vb_sec_t( 'descarga con CSP sandbox', false !== strpos( $headers, "default-src 'none'" ) );
	vb_sec_t( 'archivo privado resuelto dentro de velocita-private', wp_normalize_path( $abs ) === wp_normalize_path( velocita_builder_submission_file_abspath( array( 'path' => $relative, 'name' => 'informe.txt' ) ) ) );
	vb_sec_t( 'path traversal rechazado', '' === velocita_builder_submission_file_abspath( array( 'path' => '../../wp-config.php', 'name' => 'x' ) ) );
	if ( $created_d ) {
		$GLOBALS['vb_sec_files'][] = $private . '/.htaccess';
		$GLOBALS['vb_sec_files'][] = $private . '/index.php';
	}

	WP_CLI::log( 'HTTPS en ActiveCampaign y validacion de URL de desarrollo' );
	vb_sec_t( 'https se acepta', 'https://cuenta.api-us1.com' === velocita_builder_require_https_url( 'https://cuenta.api-us1.com' ) );
	vb_sec_t( 'http externo se rechaza', '' === velocita_builder_require_https_url( 'http://cuenta.api-us1.com' ) );

} catch ( Throwable $e ) {
	$GLOBALS['vb_sec_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	foreach ( $GLOBALS['vb_sec_files'] as $file ) {
		if ( is_file( $file ) ) {
			@unlink( $file );
		}
	}
	foreach ( $GLOBALS['vb_sec_rl'] as $key ) {
		velocita_builder_rate_limit_reset( $key );
	}
	delete_transient( 'velocita_rl_vb_sec_test_' . get_current_user_id() );
	velocita_builder_rate_limit_reset( 'velocita_rl_vb_sec_test_' . get_current_user_id() );
	foreach ( array_unique( $GLOBALS['vb_sec_options'] ) as $option ) {
		delete_option( $option );
	}
	remove_all_filters( 'pre_http_request' );
	remove_all_filters( 'pre_wp_mail' );
	remove_all_filters( 'velocita_form_confirmation_enabled' );
}

$fail = count( $GLOBALS['vb_sec_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_sec_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
