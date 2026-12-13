<?php
/**
 * Tests de integracion del panel Velocity > Rendimiento (2.2).
 *
 * Ejecutar solo en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/performance.php --user=<id-admin>
 *
 * Cubre presupuestos, calculo de tamanos CSS/JSON, deteccion de base64 y la
 * capability de la pantalla. No ejecuta HTTP ni necesita build.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/performance.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! function_exists( 'velocita_performance_collect' ) ) {
	WP_CLI::error( 'El panel de rendimiento no esta cargado. Activa Velocity Builder.' );
}

$GLOBALS['vb_perf_ok']      = 0;
$GLOBALS['vb_perf_fail']    = array();
$GLOBALS['vb_perf_created'] = array();
$GLOBALS['vb_perf_users']   = array();
$GLOBALS['vb_perf_dirs']    = array();

function vb_perf_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_perf_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_perf_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

function vb_perf_rmdir( $dir ) {
	if ( ! is_dir( $dir ) ) {
		return;
	}
	$entries = @scandir( $dir );
	if ( ! is_array( $entries ) ) {
		return;
	}
	foreach ( $entries as $entry ) {
		if ( '.' === $entry || '..' === $entry ) {
			continue;
		}
		$path = trailingslashit( $dir ) . $entry;
		if ( is_dir( $path ) ) {
			vb_perf_rmdir( $path );
		} else {
			@unlink( $path );
		}
	}
	@rmdir( $dir );
}

function vb_perf_find_page( array $rows, $id ) {
	foreach ( $rows as $row ) {
		if ( isset( $row['ID'] ) && (int) $row['ID'] === (int) $id ) {
			return $row;
		}
	}
	return null;
}

$admin_id = get_current_user_id();

try {
	WP_CLI::log( 'Presupuestos y estados' );
	$budgets = velocita_performance_budgets();
	vb_perf_t( 'presupuesto CSS 120 KB', 120 * 1024 === (int) $budgets['css_total'] );
	vb_perf_t( 'presupuesto entry JS 10 KB', 10 * 1024 === (int) $budgets['entry_js'] );
	vb_perf_t( 'presupuesto app chunk 700 KB', 700 * 1024 === (int) $budgets['app_chunk'] );
	vb_perf_t( 'presupuesto base64 100 KB', 100 * 1024 === (int) $budgets['base64_max'] );

	vb_perf_t( 'PASS bajo el 90 %', 'pass' === velocita_performance_budget_status( 100 * 1024, $budgets['css_total'] ) );
	vb_perf_t( 'WARN entre el 90 % y el limite', 'warn' === velocita_performance_budget_status( 114 * 1024, $budgets['css_total'] ) );
	vb_perf_t( 'FAIL por encima del limite', 'fail' === velocita_performance_budget_status( 130 * 1024, $budgets['css_total'] ) );
	vb_perf_t( 'limite invalido es FAIL', 'fail' === velocita_performance_budget_status( 10, 0 ) );
	vb_perf_t( 'base64 limpio es PASS', 'pass' === velocita_performance_base64_status( 0 ) );
	vb_perf_t( 'base64 detectado es FAIL', 'fail' === velocita_performance_base64_status( 2 ) );
	vb_perf_t( 'etiqueta PASS', 'PASS' === velocita_performance_status_label( 'pass' ) );
	vb_perf_t( 'etiqueta FAIL', 'FAIL' === velocita_performance_status_label( 'fail' ) );

	WP_CLI::log( 'Formato y agregacion de tamanos' );
	vb_perf_t( '0 bytes', '0 B' === velocita_performance_format_bytes( 0 ) );
	vb_perf_t( '512 bytes', '512 B' === velocita_performance_format_bytes( 512 ) );
	vb_perf_t( '1 KB', '1 KB' === velocita_performance_format_bytes( 1024 ) );
	vb_perf_t( '1.5 KB', '1.5 KB' === velocita_performance_format_bytes( 1536 ) );
	vb_perf_t( '120 KB', '120 KB' === velocita_performance_format_bytes( 120 * 1024 ) );
	vb_perf_t( '1 MB', '1 MB' === velocita_performance_format_bytes( 1024 * 1024 ) );
	vb_perf_t( '1.5 MB', '1.5 MB' === velocita_performance_format_bytes( (int) ( 1.5 * 1024 * 1024 ) ) );

	$sum = velocita_performance_summarize_sizes( array( 100, 2048, 600 ) );
	vb_perf_t( 'suma de tamanos', 2748 === $sum['total'] );
	vb_perf_t( 'mayor tamano', 2048 === $sum['max'] );
	vb_perf_t( 'recuento de tamanos', 3 === $sum['count'] );
	vb_perf_t( 'negativos ignorados', array( 'total' => 100, 'max' => 100, 'count' => 1 ) === velocita_performance_summarize_sizes( array( -5, 100 ) ) );
	vb_perf_t( 'lista vacia', array( 'total' => 0, 'max' => 0, 'count' => 0 ) === velocita_performance_summarize_sizes( array() ) );

	WP_CLI::log( 'Escaneo de CSS en disco' );
	$uploads = wp_upload_dir();
	$tmp_dir = trailingslashit( $uploads['basedir'] ) . 'velocita-perf-' . strtolower( wp_generate_password( 8, false, false ) );
	if ( ! wp_mkdir_p( $tmp_dir ) ) {
		throw new Exception( 'No se pudo crear el directorio temporal.' );
	}
	$GLOBALS['vb_perf_dirs'][] = $tmp_dir;
	file_put_contents( $tmp_dir . '/a.css', str_repeat( 'a', 1000 ) );
	file_put_contents( $tmp_dir . '/b.css', str_repeat( 'b', 3000 ) );
	file_put_contents( $tmp_dir . '/ignorar.js', str_repeat( 'c', 9000 ) );

	$walk = velocita_performance_scan_dir( $tmp_dir, array( 'css' ) );
	vb_perf_t( 'directorio disponible', true === $walk['available'] );
	vb_perf_t( 'solo cuenta CSS', 2 === $walk['count'] );
	vb_perf_t( 'total CSS', 4000 === $walk['total'] );
	vb_perf_t( 'mayor CSS', 3000 === $walk['max'] );
	vb_perf_t( 'nombre del mayor CSS', 'b.css' === $walk['largest']['name'] );

	$missing = velocita_performance_scan_dir( $tmp_dir . '-no-existe', array( 'css' ) );
	vb_perf_t( 'directorio ausente no disponible', false === $missing['available'] && 0 === $missing['total'] );

	WP_CLI::log( 'Metricas del JSON del editor' );
	$before_pages = velocita_performance_page_metrics();
	vb_perf_t( 'metricas de paginas disponibles', true === $before_pages['available'] );

	$json_small = wp_json_encode( array( array( 'id' => 'p1', 'type' => 'paragraph', 'content' => array( 'text' => str_repeat( 'x', 4000 ) ) ) ) );
	$json_big   = wp_json_encode( array( array( 'id' => 'p2', 'type' => 'section', 'content' => array( 'text' => str_repeat( 'y', 12000 ) ) ) ) );

	$small_id = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB PERF JSON SMALL',
	), true );
	$big_id = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB PERF JSON BIG',
	), true );
	if ( is_wp_error( $small_id ) || ! $small_id || is_wp_error( $big_id ) || ! $big_id ) {
		throw new Exception( 'No se pudieron crear las paginas de prueba.' );
	}
	$GLOBALS['vb_perf_created'][] = $small_id;
	$GLOBALS['vb_perf_created'][] = $big_id;
	update_post_meta( $small_id, '_velocita_elements_json', wp_slash( $json_small ) );
	update_post_meta( $big_id, '_velocita_elements_json', wp_slash( $json_big ) );

	$after_pages = velocita_performance_page_metrics();
	$max_expected = max( strlen( $json_small ), strlen( $json_big ) );
	vb_perf_t( 'total suma las paginas nuevas', $after_pages['total'] >= $before_pages['total'] + 2 );
	vb_perf_t( 'maximo cubre el mayor JSON', $after_pages['max'] >= $max_expected, $after_pages['max'] . ' < ' . $max_expected );
	vb_perf_t( 'media calculada', $after_pages['avg'] > 0 );

	$largest = velocita_performance_largest_pages( 10 );
	vb_perf_t( 'tabla de mayores paginas con filas', ! empty( $largest ) );
	$descending = true;
	$previous   = PHP_INT_MAX;
	foreach ( $largest as $row ) {
		$bytes = isset( $row['bytes'] ) ? (int) $row['bytes'] : 0;
		if ( $bytes > $previous ) {
			$descending = false;
		}
		$previous = $bytes;
	}
	vb_perf_t( 'mayores paginas ordenadas de mayor a menor', $descending );
	vb_perf_t( 'el mayor JSON aparece en la tabla', isset( $largest[0]['bytes'] ) && (int) $largest[0]['bytes'] >= $max_expected );

	WP_CLI::log( 'Deteccion de base64' );
	$before_b64 = velocita_performance_base64_metrics();
	vb_perf_t( 'metricas base64 disponibles', true === $before_b64['available'] );
	vb_perf_t( 'umbral base64 de 100 KB', 100 * 1024 === (int) $before_b64['threshold'] );

	// JSON pequeno con data:image: existe, pero no supera el presupuesto.
	$tiny_json = wp_json_encode( array( array( 'type' => 'image', 'content' => array( 'src' => 'data:image/png;base64,' . str_repeat( 'A', 600 ) ) ) ) );
	$tiny_id   = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB PERF BASE64 TINY',
	), true );
	if ( is_wp_error( $tiny_id ) || ! $tiny_id ) {
		throw new Exception( 'No se pudo crear la pagina base64 pequena.' );
	}
	$GLOBALS['vb_perf_created'][] = $tiny_id;
	update_post_meta( $tiny_id, '_velocita_elements_json', wp_slash( $tiny_json ) );
	vb_perf_t( 'base64 pequeno no cuenta', $before_b64['count'] === velocita_performance_base64_metrics()['count'] );

	// JSON grande sin data:image: el LIKE debe descartarlo.
	$plain_json = wp_json_encode( array( array( 'type' => 'section', 'content' => array( 'text' => str_repeat( 'z', 110 * 1024 ) ) ) ) );
	$plain_id   = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB PERF PLAIN BIG',
	), true );
	if ( is_wp_error( $plain_id ) || ! $plain_id ) {
		throw new Exception( 'No se pudo crear la pagina grande sin base64.' );
	}
	$GLOBALS['vb_perf_created'][] = $plain_id;
	update_post_meta( $plain_id, '_velocita_elements_json', wp_slash( $plain_json ) );
	vb_perf_t( 'JSON grande sin data:image no cuenta', $before_b64['count'] === velocita_performance_base64_metrics()['count'] );

	// JSON grande con data:image: debe detectarse.
	$b64_json = wp_json_encode( array( array( 'type' => 'image', 'content' => array( 'src' => 'data:image/png;base64,' . str_repeat( 'B', 110 * 1024 ) ) ) ) );
	$b64_id   = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB PERF BASE64 BIG',
	), true );
	if ( is_wp_error( $b64_id ) || ! $b64_id ) {
		throw new Exception( 'No se pudo crear la pagina base64 grande.' );
	}
	$GLOBALS['vb_perf_created'][] = $b64_id;
	update_post_meta( $b64_id, '_velocita_elements_json', wp_slash( $b64_json ) );
	vb_perf_t( 'base64 grande detectado', velocita_performance_base64_metrics()['count'] === $before_b64['count'] + 1 );
	vb_perf_t( 'base64 grande marcado FAIL', 'fail' === velocita_performance_base64_status( 1 ) );

	WP_CLI::log( 'Assets y coleccion' );
	$assets = velocita_performance_asset_metrics();
	vb_perf_t( 'assets con entry JS', isset( $assets['entry_js']['available'], $assets['entry_js']['bytes'] ) );
	vb_perf_t( 'assets con CSS', isset( $assets['css']['available'], $assets['css']['bytes'] ) );
	vb_perf_t( 'assets con chunks', isset( $assets['chunks']['available'], $assets['chunks']['total'] ) );
	vb_perf_t( 'tamanos no negativos', (int) $assets['entry_js']['bytes'] >= 0 && (int) $assets['css']['bytes'] >= 0 && (int) $assets['chunks']['total'] >= 0 );

	$collected = velocita_performance_collect();
	vb_perf_t( 'coleccion con cuatro checks', 4 === count( $collected['checks'] ) );
	vb_perf_t( 'checks con estado valido', in_array( $collected['checks']['css_total']['status'], array( 'pass', 'warn', 'fail', 'na' ), true ) );
	vb_perf_t( 'estado general valido', in_array( $collected['overall'], array( 'pass', 'warn', 'fail' ), true ) );
	vb_perf_t( 'peor estado gana', 'fail' === velocita_performance_overall_status( array( 'pass', 'warn', 'fail' ) ) );

	WP_CLI::log( 'Capability y pantalla' );
	vb_perf_t( 'capability manage_options', 'manage_options' === velocita_performance_capability() );
	vb_perf_t( 'menu registrado en admin_menu', has_action( 'admin_menu', 'velocita_builder_performance_menu' ) !== false );
	vb_perf_t( 'render registrado', function_exists( 'velocita_builder_render_performance_page' ) );

	ob_start();
	velocita_builder_render_performance_page();
	$admin_html = (string) ob_get_clean();
	vb_perf_t( 'admin ve la pantalla', false !== strpos( $admin_html, 'Rendimiento' ) );
	vb_perf_t( 'admin ve el presupuesto', false !== strpos( $admin_html, 'Presupuesto' ) );
	vb_perf_t( 'enlace a documentacion CWV', false !== strpos( $admin_html, 'web.dev/articles/vitals' ) );

	$sub_id = wp_insert_user( array(
		'user_login' => 'vb_perf_sub_' . strtolower( wp_generate_password( 6, false, false ) ),
		'user_pass'  => wp_generate_password( 20, true, true ),
		'role'       => 'subscriber',
	) );
	if ( ! is_wp_error( $sub_id ) && $sub_id ) {
		$GLOBALS['vb_perf_users'][] = $sub_id;
		wp_set_current_user( $sub_id );
		ob_start();
		velocita_builder_render_performance_page();
		$sub_html = (string) ob_get_clean();
		vb_perf_t( 'suscriptor no ve la pantalla', '' === trim( $sub_html ) );
		wp_set_current_user( $admin_id );
	}

	$source_path = VELOCITY_BUILDER_DIR . 'includes/admin/performance.php';
	$source      = is_readable( $source_path ) ? (string) file_get_contents( $source_path ) : '';
	vb_perf_t( 'sin peticiones HTTP externas', false === strpos( $source, 'wp_remote_' ) && false === strpos( $source, 'curl_' ) );
	vb_perf_t( 'sin datos simulados', false === strpos( $source, 'rand(' ) && false === strpos( $source, 'mt_rand(' ) );

} catch ( Throwable $e ) {
	$GLOBALS['vb_perf_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );

	foreach ( array_unique( $GLOBALS['vb_perf_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $revision ) {
			wp_delete_post_revision( $revision->ID );
		}
		wp_delete_post( $id, true );
	}

	if ( ! function_exists( 'wp_delete_user' ) ) {
		require_once ABSPATH . 'wp-admin/includes/user.php';
	}
	foreach ( array_unique( $GLOBALS['vb_perf_users'] ) as $user_id ) {
		if ( $user_id > 0 && $user_id !== $admin_id ) {
			wp_delete_user( $user_id );
		}
	}

	foreach ( array_unique( $GLOBALS['vb_perf_dirs'] ) as $dir ) {
		vb_perf_rmdir( $dir );
	}
}

$fail = count( $GLOBALS['vb_perf_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_perf_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
