<?php
/**
 * Tests de compatibilidad con cache del A/B testing (2.4).
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/ab-cache.php --user=<id-admin>
 *
 * En CLI no hay `headers_list`, asi que se comprueban las funciones puras que
 * construyen las cabeceras, el filtro de muestreo, DONOTCACHEPAGE y los hooks
 * registrados.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/ab-cache.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_abc_ok']   = 0;
$GLOBALS['vb_abc_fail'] = array();

function vb_abc_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_abc_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_abc_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

$sampling_zero  = function () {
	return 0;
};
$sampling_full  = function () {
	return 100;
};
$sampling_over  = function () {
	return 150;
};
$sampling_under = function () {
	return -5;
};
$sampling_half  = function () {
	return 50;
};

try {
	WP_CLI::log( 'Cabeceras del experimento' );
	$variant = velocita_ab_cache_headers_for_bucket( 'b', 42 );
	vb_abc_t( 'Cache-Control privada y sin cache',
		isset( $variant['Cache-Control'] )
		&& false !== strpos( $variant['Cache-Control'], 'private' )
		&& false !== strpos( $variant['Cache-Control'], 'no-cache' )
		&& false !== strpos( $variant['Cache-Control'], 'no-store' )
		&& false !== strpos( $variant['Cache-Control'], 'must-revalidate' ),
		$variant['Cache-Control'] ?? '' );
	vb_abc_t( 'Pragma no-cache', 'no-cache' === $variant['Pragma'] );
	vb_abc_t( 'Vary Cookie', 'Cookie' === $variant['Vary'] );
	vb_abc_t( 'X-Velocity-AB variante', 'variant' === $variant['X-Velocity-AB'] );
	vb_abc_t( 'X-Velocity-AB-Experiment', '42' === $variant['X-Velocity-AB-Experiment'] );

	$control = velocita_ab_cache_headers_for_bucket( 'a', 7 );
	vb_abc_t( 'X-Velocity-AB control', 'control' === $control['X-Velocity-AB'] );
	vb_abc_t( 'bucket invalido se trata como control', 'control' === velocita_ab_cache_headers_for_bucket( 'z', 7 )['X-Velocity-AB'] );

	$redirect = velocita_ab_redirect_cache_headers();
	vb_abc_t( '302 sin store', isset( $redirect['Cache-Control'] ) && false !== strpos( $redirect['Cache-Control'], 'no-store' ) );
	vb_abc_t( '302 Vary Cookie', 'Cookie' === $redirect['Vary'] );

	WP_CLI::log( 'Vary sin duplicados' );
	vb_abc_t( 'fusion conserva orden y elimina duplicados',
		'Accept-Encoding, Cookie' === velocita_ab_merge_vary_values( array( 'Accept-Encoding', 'Cookie', 'cookie' ) ) );
	vb_abc_t( 'fusion desde una sola linea',
		'Accept-Encoding, Cookie' === velocita_ab_merge_vary_values( array( 'Accept-Encoding, cookie' ) ) );
	vb_abc_t( 'lista vacia', '' === velocita_ab_merge_vary_values( array() ) );

	WP_CLI::log( 'Muestreo de impresiones' );
	add_filter( 'velocita_ab_impression_sampling', $sampling_full );
	vb_abc_t( 'muestreo 100 registra', true === velocita_ab_should_record_impression() );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_full );

	add_filter( 'velocita_ab_impression_sampling', $sampling_zero );
	vb_abc_t( 'muestreo 0 no registra', false === velocita_ab_should_record_impression() );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_zero );

	add_filter( 'velocita_ab_impression_sampling', $sampling_over );
	vb_abc_t( 'muestreo >100 se recorta a 100', true === velocita_ab_should_record_impression() );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_over );

	add_filter( 'velocita_ab_impression_sampling', $sampling_under );
	vb_abc_t( 'muestreo <0 se recorta a 0', false === velocita_ab_should_record_impression() );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_under );

	add_filter( 'velocita_ab_impression_sampling', $sampling_half );
	vb_abc_t( 'muestreo 50 devuelve booleano', is_bool( velocita_ab_should_record_impression() ) );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_half );

	WP_CLI::log( 'Cache y hooks' );
	velocita_ab_disable_page_cache();
	vb_abc_t( 'DONOTCACHEPAGE definido', defined( 'DONOTCACHEPAGE' ) && true === DONOTCACHEPAGE );
	vb_abc_t( 'envio de cabeceras no falla en CLI', true === velocita_ab_send_cache_headers( 'a', 1 ) );
	vb_abc_t( 'hook send_headers registrado', false !== has_action( 'send_headers', 'velocita_ab_send_headers' ) );
	vb_abc_t( 'hook template_redirect registrado', false !== has_action( 'template_redirect', 'velocita_ab_template_redirect' ) );
	vb_abc_t( 'noindex de la variante registrado', false !== has_filter( 'wp_robots', 'velocita_ab_variant_robots' ) );
	vb_abc_t( 'sin experimento no hay decision en CLI', null === velocita_ab_resolve_request() );

} catch ( Throwable $e ) {
	$GLOBALS['vb_abc_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	remove_filter( 'velocita_ab_impression_sampling', $sampling_zero );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_full );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_over );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_under );
	remove_filter( 'velocita_ab_impression_sampling', $sampling_half );
}

$fail = count( $GLOBALS['vb_abc_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_abc_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
