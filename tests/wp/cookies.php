<?php
/**
 * Tests de integracion de la Etapa 3 (P2-04: consentimiento de cookies) en un
 * WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (modifica y restaura el design system):
 *   wp eval-file tests/wp/cookies.php --user=<id-admin>
 *
 * Comprueba ajustes enabled/disabled, banner y enlace, cookie y API publica,
 * scripts opt-in en el HTML, saneado de la URL, permisos de guardado y que el
 * design system quede restaurado. Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/cookies.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Cookie_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_Cookie_Die(); }; } );

$GLOBALS['vb_cookie_ok']   = 0;
$GLOBALS['vb_cookie_fail'] = array();

$admin_id      = get_current_user_id();
$author_id     = 0;
$original_opt  = get_option( 'velocita_design_system', null );
$original_cookie = $_COOKIE;
$permissions_backup = $GLOBALS['velocita_role_permissions_cache'] ?? null;
$permissions_touched = false;
$query_backup  = array( $GLOBALS['wp_query'] ?? null, $GLOBALS['wp_the_query'] ?? null );
$audit_max     = -1;
global $wpdb;
$audit_table = velocita_builder_audit_table();
if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $audit_table ) ) ) === $audit_table ) {
	$audit_max = (int) $wpdb->get_var( "SELECT MAX(id) FROM {$audit_table}" );
}

function vb_cookie_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_cookie_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_cookie_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

function vb_cookie_ajax( $fn, array $post ) {
	$_POST = $_REQUEST = wp_slash( array_merge( array( 'nonce' => wp_create_nonce( 'velocita_builder_action' ) ), $post ) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Cookie_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}

function vb_cookie_reset_rate_limit( $user_id = null ) {
	$user_id = null === $user_id ? get_current_user_id() : (int) $user_id;
	delete_transient( 'velocita_rl_save_design_system_' . $user_id );
}

/** Guarda site.cookieConsent en el design system real y refresca la cache. */
function vb_cookie_set_consent( array $consent ) {
	$design = velocita_builder_get_design_system();
	$current = isset( $design['site']['cookieConsent'] ) && is_array( $design['site']['cookieConsent'] )
		? $design['site']['cookieConsent']
		: array();
	$design['site']['cookieConsent'] = array_merge( $current, $consent );
	$clean = velocita_builder_sanitize_design_system( $design, $design );
	update_option( 'velocita_design_system', wp_json_encode( $clean ), false );
	velocita_builder_reset_design_system_cache();
	return $clean;
}

function vb_cookie_stored_consent() {
	$design = velocita_builder_get_design_system();
	return isset( $design['site']['cookieConsent'] ) && is_array( $design['site']['cookieConsent'] )
		? $design['site']['cookieConsent']
		: array();
}

function vb_cookie_set_cookie( $payload ) {
	$_COOKIE[ velocita_builder_cookie_consent_cookie_name() ] = rawurlencode( wp_json_encode( $payload ) );
}

function vb_cookie_banner_is_hidden( $html ) {
	return false !== strpos( $html, 'data-vb-consent-banner="1" hidden' );
}

function vb_cookie_with_query( array $flags, callable $fn ) {
	$backup_query     = $GLOBALS['wp_query'] ?? null;
	$backup_the_query = $GLOBALS['wp_the_query'] ?? null;
	$query                = new WP_Query();
	$query->is_feed       = ! empty( $flags['feed'] );
	$query->is_singular   = true;
	$query->in_the_loop   = true;
	$GLOBALS['wp_query']     = $query;
	$GLOBALS['wp_the_query'] = $query;
	try {
		return $fn();
	} finally {
		$GLOBALS['wp_query']     = $backup_query;
		$GLOBALS['wp_the_query'] = $backup_the_query;
	}
}

try {
	WP_CLI::log( 'Ajustes: defaults y saneado' );
	$defaults = velocita_builder_design_system_defaults();
	vb_cookie_t( 'default: desactivado', false === $defaults['site']['cookieConsent']['enabled'] );
	vb_cookie_t( 'default: expiracion 180 dias', 180 === $defaults['site']['cookieConsent']['expiryDays'] );

	$clean = vb_cookie_set_consent( array(
		'enabled'     => true,
		'message'     => 'Usamos cookies para mejorar el sitio.',
		'acceptLabel' => 'Aceptar todo',
		'rejectLabel' => 'Solo necesarias',
		'policyLabel' => 'Política de cookies',
		'policyUrl'   => '/politica-de-cookies',
		'position'    => 'top',
		'categories'  => array( 'analytics' => true, 'marketing' => false ),
		'expiryDays'  => 90,
	) );
	$stored = $clean['site']['cookieConsent'];
	vb_cookie_t( 'enabled persistido', true === $stored['enabled'] );
	vb_cookie_t( 'posicion persistida', 'top' === $stored['position'] );
	vb_cookie_t( 'expiracion persistida', 90 === $stored['expiryDays'] );
	vb_cookie_t( 'categorias persistidas', true === $stored['categories']['analytics'] && false === $stored['categories']['marketing'] );
	vb_cookie_t( 'ruta de politica normalizada', esc_url_raw( home_url( '/politica-de-cookies' ) ) === $stored['policyUrl'], $stored['policyUrl'] );

	WP_CLI::log( 'Banner (SSR) y respeto de la cookie existente' );
	unset( $_COOKIE[ velocita_builder_cookie_consent_cookie_name() ] );
	$html = velocita_builder_cookie_consent_banner_html();
	vb_cookie_t( 'banner impreso cuando no hay consentimiento', '' !== trim( $html ) );
	vb_cookie_t( 'banner con role=region y etiqueta', false !== strpos( $html, 'role="region"' ) && false !== strpos( $html, 'aria-label="Consentimiento de cookies"' ) );
	vb_cookie_t( 'banner visible sin cookie', ! vb_cookie_banner_is_hidden( $html ) );
	vb_cookie_t( 'banner en posicion superior', false !== strpos( $html, 'vb-consent--top' ) );
	vb_cookie_t( 'mensaje escapado', false !== strpos( $html, 'Usamos cookies para mejorar el sitio.' ) );
	vb_cookie_t( 'botones aceptar y rechazar', false !== strpos( $html, 'data-vb-consent-action="accept"' ) && false !== strpos( $html, 'data-vb-consent-action="reject"' ) );
	vb_cookie_t( 'boton de preferencias', false !== strpos( $html, 'data-vb-consent-action="preferences"' ) );
	vb_cookie_t( 'categoria analytics ofrecida', false !== strpos( $html, 'data-vb-consent-category="analytics"' ) );
	vb_cookie_t( 'categoria marketing no ofrecida', false === strpos( $html, 'data-vb-consent-category="marketing"' ) );
	vb_cookie_t( 'enlace a la politica', false !== strpos( $html, 'href="' . esc_url( home_url( '/politica-de-cookies' ) ) . '"' ) && false !== strpos( $html, 'Política de cookies' ) );

	vb_cookie_set_cookie( array( 'necessary' => true, 'analytics' => true, 'marketing' => false, 'version' => velocita_builder_cookie_consent_version() ) );
	$html = velocita_builder_cookie_consent_banner_html();
	vb_cookie_t( 'cookie valida: banner oculto', vb_cookie_banner_is_hidden( $html ), $html );

	vb_cookie_set_cookie( array( 'necessary' => true, 'analytics' => true, 'version' => 999 ) );
	$html = velocita_builder_cookie_consent_banner_html();
	vb_cookie_t( 'version distinta: banner visible', '' !== trim( $html ) && ! vb_cookie_banner_is_hidden( $html ) );

	$_COOKIE[ velocita_builder_cookie_consent_cookie_name() ] = 'no-es-json';
	$html = velocita_builder_cookie_consent_banner_html();
	vb_cookie_t( 'cookie corrupta: banner visible', '' !== trim( $html ) && ! vb_cookie_banner_is_hidden( $html ) );
	unset( $_COOKIE[ velocita_builder_cookie_consent_cookie_name() ] );

	WP_CLI::log( 'Desactivado: sin banner, sin CSS y sin JS' );
	$clean = vb_cookie_set_consent( array( 'enabled' => false ) );
	vb_cookie_t( 'disabled persistido', false === $clean['site']['cookieConsent']['enabled'] );
	vb_cookie_t( 'disabled: sin banner (sin cookie)', '' === trim( velocita_builder_cookie_consent_banner_html() ) );
	vb_cookie_set_cookie( array( 'necessary' => true, 'analytics' => true, 'version' => velocita_builder_cookie_consent_version() ) );
	vb_cookie_t( 'disabled: sin banner (con cookie)', '' === trim( velocita_builder_cookie_consent_banner_html() ) );
	vb_cookie_t( 'disabled: sin CSS', '' === trim( velocita_builder_cookie_consent_css() ) );
	wp_dequeue_script( 'velocita-consent' );
	velocita_builder_cookie_consent_enqueue();
	vb_cookie_t( 'disabled: JS no encolado', ! wp_script_is( 'velocita-consent', 'enqueued' ) );
	unset( $_COOKIE[ velocita_builder_cookie_consent_cookie_name() ] );

	WP_CLI::log( 'Activo: asset JS, configuracion y API publica' );
	vb_cookie_set_consent( array( 'enabled' => true ) );
	velocita_builder_cookie_consent_enqueue();
	vb_cookie_t( 'JS encolado en frontend', wp_script_is( 'velocita-consent', 'enqueued' ) );
	$localized = wp_scripts()->get_data( 'velocita-consent', 'data' );
	vb_cookie_t( 'config localizada (version/expiry/categorias)', is_string( $localized ) && false !== strpos( $localized, 'velocitaConsentConfig' ) && false !== strpos( $localized, 'expiryDays' ) && false !== strpos( $localized, 'cookieName' ) );
	$css = velocita_builder_cookie_consent_css();
	vb_cookie_t( 'CSS del banner', false !== strpos( $css, '.vb-consent' ) && false !== strpos( $css, 'position:fixed' ) && false !== strpos( $css, '[hidden]' ) );
	vb_cookie_t( 'CSS en el head (hook registrado)', false !== has_action( 'wp_head', 'velocita_builder_cookie_consent_print_css' ) );
	vb_cookie_t( 'banner en el footer (hook registrado)', false !== has_action( 'wp_footer', 'velocita_builder_cookie_consent_print_banner' ) );

	$js_path = VELOCITA_BUILDER_DIR . 'assets/cookies.js';
	vb_cookie_t( 'assets/cookies.js existe', file_exists( $js_path ) );
	$js = file_exists( $js_path ) ? (string) file_get_contents( $js_path ) : '';
	foreach ( array( 'window.VelocitaConsent', 'SameSite=Lax', 'path=/', 'velocita:consent', 'type="text/plain"', 'data-vb-consent', 'get:', 'has:', 'set:', 'clear:', 'expires=' ) as $token ) {
		vb_cookie_t( 'cookies.js contiene ' . $token, false !== strpos( $js, $token ) );
	}

	WP_CLI::log( 'Scripts opt-in en el HTML y saneado' );
	$optin_html = '<script type="text/plain" data-vb-consent="analytics">window.__vbConsentTest = 1;</script>';
	$element    = array( 'id' => 'optin', 'type' => 'html_block', 'vbTrusted' => true, 'content' => array( 'html' => $optin_html ), 'style' => array() );
	$rendered   = velocita_builder_render_elements( array( $element ), 0 );
	vb_cookie_t( 'render conserva type="text/plain"', false !== strpos( $rendered, 'type="text/plain"' ), $rendered );
	vb_cookie_t( 'render conserva data-vb-consent="analytics"', false !== strpos( $rendered, 'data-vb-consent="analytics"' ), $rendered );

	$sanitized = velocita_builder_sanitize_elements( array( $element ) );
	vb_cookie_t( 'admin: el script opt-in se conserva inerte', false !== strpos( $sanitized[0]['content']['html'], 'type="text/plain"' ) );

	$author_id = wp_insert_user( array(
		'user_login' => 'vb_cookie_author_' . wp_generate_password( 12, false, false ),
		'user_pass'  => wp_generate_password( 20, false ),
		'user_email' => 'vb-cookie-' . wp_generate_password( 12, false, false ) . '@example.test',
		'role'       => 'author',
	) );
	if ( is_wp_error( $author_id ) ) {
		throw new Exception( 'No se pudo crear el usuario autor: ' . $author_id->get_error_message() );
	}
	wp_set_current_user( $author_id );
	$sanitized_author = velocita_builder_sanitize_elements( array( $element ) );
	wp_set_current_user( $admin_id );
	vb_cookie_t( 'autor sin unfiltered_html: script eliminado', false === strpos( $sanitized_author[0]['content']['html'], '<script' ), $sanitized_author[0]['content']['html'] );

	WP_CLI::log( 'Saneado de textos y URL de politica' );
	$clean = vb_cookie_set_consent( array(
		'enabled'  => true,
		'message'  => '<script>alert(1)</script>Texto <b>visible</b>',
		'policyUrl'=> 'javascript:alert(2)',
	) );
	vb_cookie_t( 'mensaje sin HTML', false === stripos( $clean['site']['cookieConsent']['message'], '<script' ) && false === stripos( $clean['site']['cookieConsent']['message'], '<b' ), $clean['site']['cookieConsent']['message'] );
	vb_cookie_t( 'javascript: rechazado', '' === $clean['site']['cookieConsent']['policyUrl'] );

	$clean = vb_cookie_set_consent( array( 'policyUrl' => '//evil.example/pwn' ) );
	vb_cookie_t( 'protocol-relative rechazado', '' === $clean['site']['cookieConsent']['policyUrl'] );
	$clean = vb_cookie_set_consent( array( 'policyUrl' => 'https://legal.example/politica' ) );
	vb_cookie_t( 'URL http(s) externa aceptada', 'https://legal.example/politica' === $clean['site']['cookieConsent']['policyUrl'], $clean['site']['cookieConsent']['policyUrl'] );

	WP_CLI::log( 'Permisos de guardado (AJAX design system)' );
	$payload = velocita_builder_get_design_system();
	$payload['site']['cookieConsent']['enabled']    = true;
	$payload['site']['cookieConsent']['expiryDays'] = 300;
	vb_cookie_reset_rate_limit( $admin_id );
	$response = vb_cookie_ajax( 'velocita_builder_ajax_save_design_system', array( 'design_system' => wp_json_encode( $payload ) ) );
	velocita_builder_reset_design_system_cache();
	vb_cookie_t( 'admin guarda los ajustes de cookies', ! empty( $response['success'] ), wp_json_encode( $response ) );
	vb_cookie_t( 'AJAX persiste expiryDays', 300 === (int) ( vb_cookie_stored_consent()['expiryDays'] ?? 0 ) );

	$GLOBALS['velocita_role_permissions_cache'] = array(
		'author' => array( 'builder' => true, 'design' => false, 'advanced' => false, 'code' => false, 'templates' => false, 'export' => false, 'import' => false ),
	);
	$permissions_touched = true;
	wp_set_current_user( $author_id );
	$payload = velocita_builder_get_design_system();
	$payload['site']['cookieConsent']['enabled']    = false;
	$payload['site']['cookieConsent']['expiryDays'] = 30;
	vb_cookie_reset_rate_limit( $author_id );
	$response = vb_cookie_ajax( 'velocita_builder_ajax_save_design_system', array( 'design_system' => wp_json_encode( $payload ) ) );
	velocita_builder_reset_design_system_cache();
	wp_set_current_user( $admin_id );
	$stored_after = vb_cookie_stored_consent();
	vb_cookie_t( 'autor sin design no guarda', empty( $response['success'] ), wp_json_encode( $response ) );
	vb_cookie_t( 'autor no cambia enabled', true === $stored_after['enabled'] );
	vb_cookie_t( 'autor no cambia expiryDays', 300 === (int) $stored_after['expiryDays'] );

	WP_CLI::log( 'Contextos: feed y REST no imprimen' );
	vb_cookie_set_consent( array( 'enabled' => true ) );
	unset( $_COOKIE[ velocita_builder_cookie_consent_cookie_name() ] );
	$feed_banner = vb_cookie_with_query( array( 'feed' => true ), function () { return velocita_builder_cookie_consent_banner_html(); } );
	$feed_css    = vb_cookie_with_query( array( 'feed' => true ), function () { return velocita_builder_cookie_consent_css(); } );
	vb_cookie_t( 'feed: sin banner', '' === trim( $feed_banner ) );
	vb_cookie_t( 'feed: sin CSS', '' === trim( $feed_css ) );
	$normal_banner = vb_cookie_with_query( array( 'feed' => false ), function () { return velocita_builder_cookie_consent_banner_html(); } );
	vb_cookie_t( 'contexto normal: banner presente', '' !== trim( $normal_banner ) );

	if ( ! defined( 'REST_REQUEST' ) ) {
		define( 'REST_REQUEST', true );
		vb_cookie_t( 'REST: sin banner', '' === trim( velocita_builder_cookie_consent_banner_html() ) );
		vb_cookie_t( 'REST: sin CSS', '' === trim( velocita_builder_cookie_consent_css() ) );
	} else {
		WP_CLI::log( '  (REST_REQUEST ya definido: se omite la simulacion REST)' );
	}
} catch ( Throwable $e ) {
	$GLOBALS['vb_cookie_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );

	if ( $permissions_touched ) {
		if ( null === $permissions_backup ) {
			unset( $GLOBALS['velocita_role_permissions_cache'] );
		} else {
			$GLOBALS['velocita_role_permissions_cache'] = $permissions_backup;
		}
	}

	if ( null === $original_opt ) {
		delete_option( 'velocita_design_system' );
	} else {
		update_option( 'velocita_design_system', $original_opt, false );
	}
	velocita_builder_reset_design_system_cache();

	$_COOKIE = $original_cookie;
	wp_dequeue_script( 'velocita-consent' );
	wp_deregister_script( 'velocita-consent' );
	$GLOBALS['wp_query']     = $query_backup[0];
	$GLOBALS['wp_the_query'] = $query_backup[1];

	if ( $author_id > 0 && ! is_wp_error( $author_id ) ) {
		if ( ! function_exists( 'wp_delete_user' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		wp_delete_user( $author_id );
	}
	vb_cookie_reset_rate_limit( $admin_id );
	if ( $audit_max >= 0 ) {
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$audit_table} WHERE id > %d AND action = %s", $audit_max, 'save_design_system' ) );
	}

	$restored = get_option( 'velocita_design_system', null );
	$is_restored = null === $original_opt
		? null === $restored || '' === $restored
		: (string) $restored === (string) $original_opt;
	vb_cookie_t( 'design system restaurado', $is_restored );

	WP_CLI::log( sprintf( 'Limpieza: usuario temporal %s, cookie y opcion restauradas', $author_id > 0 ? 'eliminado' : 'no creado' ) );
}

$fail = count( $GLOBALS['vb_cookie_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_cookie_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
