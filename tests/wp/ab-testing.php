<?php
/**
 * Tests de integracion del A/B testing (P2-08) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/ab-testing.php --user=<id-admin>
 *
 * Cubre: tabla e indice unico, guardado saneado del meta, variante invalida,
 * noindex/canonical de la variante, redireccion con el filtro forzado,
 * contadores atomicos, conversion unica y ausencia de cookie sin
 * consentimiento o para editores.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/ab-testing.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_ab_ok']      = 0;
$GLOBALS['vb_ab_fail']    = array();
$GLOBALS['vb_ab_created'] = array();
$GLOBALS['vb_ab_users']   = array();

// Los handlers AJAX usan wp_send_json -> wp_die. Se intercepta para poder
// comprobar nonce/capability sin terminar el proceso.
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}
class VB_AB_Die extends Exception {}
$vb_ab_die_handler = function () {
	throw new VB_AB_Die();
};
add_filter( 'wp_die_ajax_handler', function () use ( $vb_ab_die_handler ) {
	return $vb_ab_die_handler;
} );
add_filter( 'wp_die_cli_handler', function () use ( $vb_ab_die_handler ) {
	return $vb_ab_die_handler;
} );
add_filter( 'wp_die_handler', function () use ( $vb_ab_die_handler ) {
	return $vb_ab_die_handler;
} );

function vb_ab_ajax( $fn, array $post = array() ) {
	$_POST = $_REQUEST = wp_slash( array_merge(
		array( 'nonce' => wp_create_nonce( 'velocita_builder_action' ) ),
		$post
	) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_AB_Die $e ) {
		// wp_send_json_* termina con wp_die.
	}
	return json_decode( (string) ob_get_clean(), true );
}


function vb_ab_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_ab_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_ab_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

$admin_id = get_current_user_id();
$control  = 0;
$variant  = 0;
$draft    = 0;

$force_b       = function () { return 'b'; };
$consent_true  = function () { return true; };
$consent_false = function () { return false; };
$editor_false  = function () { return false; };

$old_query = $GLOBALS['wp_query'] ?? null;
$old_q_is_singular = $old_query->is_singular ?? null;
$old_q_object      = $old_query->queried_object ?? null;
$old_q_object_id   = $old_query->queried_object_id ?? null;
$old_server_host = $_SERVER['HTTP_HOST'] ?? null;
$old_server_uri  = $_SERVER['REQUEST_URI'] ?? null;

try {
	// La tabla se crea con dbDelta en init; se fuerza para comprobar el esquema.
	delete_option( 'velocita_ab_db_version' );
	velocita_ab_maybe_install_table();

	WP_CLI::log( 'Tabla de metricas' );
	vb_ab_t( 'tabla creada', velocita_ab_table_exists() );

	global $wpdb;
	$table = velocita_ab_table_name();
	$index = $wpdb->get_results( "SHOW INDEX FROM {$table} WHERE Key_name = 'experiment_bucket'" );
	vb_ab_t( 'indice unico experimento/bucket', ! empty( $index ) && 0 === (int) $index[0]->Non_unique );

	WP_CLI::log( 'Contenido temporal' );
	$control = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB AB CONTROL',
		'post_name'   => 'vb-ab-control-' . strtolower( wp_generate_password( 5, false, false ) ),
	) );
	$variant = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB AB VARIANTE',
		'post_name'   => 'vb-ab-variante-' . strtolower( wp_generate_password( 5, false, false ) ),
	) );
	$draft = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB AB BORRADOR',
	) );

	foreach ( array( $control, $variant, $draft ) as $created_id ) {
		if ( $created_id && ! is_wp_error( $created_id ) ) {
			$GLOBALS['vb_ab_created'][] = $created_id;
		}
	}
	if ( ! $control || ! $variant || is_wp_error( $control ) || is_wp_error( $variant ) ) {
		throw new Exception( 'No se pudieron crear las paginas de prueba.' );
	}

	WP_CLI::log( 'Guardado saneado del meta' );
	$saved = velocita_ab_save_experiment( $control, array(
		'enabled'    => true,
		'variant_id' => $variant,
		'split'      => 150,
		'goal_url'   => '/gracias',
	) );
	$experiment = velocita_ab_get_experiment( $control );
	vb_ab_t( 'enabled guardado', true === $experiment['enabled'] );
	vb_ab_t( 'variant_id guardado', $variant === (int) $experiment['variant_id'] );
	vb_ab_t( 'split recortado a 99', 99 === $experiment['split'] );
	vb_ab_t( 'goal normalizado', home_url( '/gracias' ) === $experiment['goal_url'], $experiment['goal_url'] );
	vb_ab_t( 'experimento ejecutable', velocita_ab_experiment_is_runnable( $control, $experiment ) );
	vb_ab_t( 'indice inverso en la variante', $control === (int) get_post_meta( $variant, velocita_ab_variant_meta_key(), true ) );

	$bad = velocita_ab_save_experiment( $control, array(
		'enabled'    => true,
		'variant_id' => 999999,
		'split'      => 50,
		'goal_url'   => '',
	) );
	vb_ab_t( 'variante inexistente desactiva', false === $bad['enabled'] && 0 === (int) $bad['variant_id'] );
	vb_ab_t( 'sin nada configurado se borra el meta', '' === (string) get_post_meta( $control, velocita_ab_meta_key(), true ) );
	vb_ab_t( 'indice inverso limpiado', '' === (string) get_post_meta( $variant, velocita_ab_variant_meta_key(), true ) );

	// Restaurar el experimento valido para el resto de pruebas.
	velocita_ab_save_experiment( $control, array(
		'enabled'    => true,
		'variant_id' => $variant,
		'split'      => 50,
		'goal_url'   => '/gracias',
	) );
	$experiment = velocita_ab_get_experiment( $control );

	vb_ab_t( 'la variante detecta su control', velocita_ab_is_variant_page( $variant ) && $control === velocita_ab_variant_control_id( $variant ) );
	vb_ab_t( 'el control no es variante', ! velocita_ab_is_variant_page( $control ) );

	WP_CLI::log( 'SEO de la variante' );
	if ( ! $old_query ) {
		$GLOBALS['wp_query'] = new WP_Query();
	}
	$GLOBALS['wp_query']->is_singular      = true;
	$GLOBALS['wp_query']->queried_object   = get_post( $variant );
	$GLOBALS['wp_query']->queried_object_id = $variant;

	$robots = apply_filters( 'wp_robots', array( 'index' => 'index', 'follow' => 'follow' ) );
	vb_ab_t( 'variante noindex', is_array( $robots ) && isset( $robots['noindex'] ) && 'noindex' === $robots['noindex'] && ! isset( $robots['index'] ), wp_json_encode( $robots ) );

	$canonical = apply_filters( 'get_canonical_url', get_permalink( $variant ), get_post( $variant ) );
	vb_ab_t( 'canonical apunta al control', get_permalink( $control ) === $canonical, (string) $canonical );

	update_post_meta( $variant, '_velocita_seo_canonical', home_url( '/propio' ) );
	$canonical_own = apply_filters( 'get_canonical_url', get_permalink( $variant ), get_post( $variant ) );
	vb_ab_t( 'canonical propio respetado', home_url( '/propio' ) === $canonical_own, (string) $canonical_own );
	delete_post_meta( $variant, '_velocita_seo_canonical' );

	// Restaurar la query global.
	if ( $old_query ) {
		$old_query->is_singular      = $old_q_is_singular;
		$old_query->queried_object   = $old_q_object;
		$old_query->queried_object_id = $old_q_object_id;
		$GLOBALS['wp_query'] = $old_query;
	}

	WP_CLI::log( 'Redireccion y cookies' );
	velocita_ab_reset_stats( $control );
	unset( $_COOKIE[ velocita_ab_cookie_name( $control ) ] );
	add_filter( 'velocita_ab_force_bucket', $force_b );
	add_filter( 'velocita_ab_has_analytics_consent', $consent_true );
	add_filter( 'velocita_ab_visitor_is_editor', $editor_false );

	$decision = velocita_ab_decide_for_visitor( $control, $experiment );
	vb_ab_t( 'filtro fuerza bucket B', is_array( $decision ) && 'b' === $decision['bucket'] );
	vb_ab_t( 'redirige a la variante', is_array( $decision ) && get_permalink( $variant ) === $decision['redirect'] );
	vb_ab_t( 'cookie vb_ab_* = b', 'b' === ( $_COOKIE[ velocita_ab_cookie_name( $control ) ] ?? '' ) );

	$stats = velocita_ab_get_stats( $control );
	vb_ab_t( 'impresion B contada', 1 === $stats['b']['impressions'], wp_json_encode( $stats ) );

	$decision2 = velocita_ab_decide_for_visitor( $control, $experiment );
	$stats     = velocita_ab_get_stats( $control );
	vb_ab_t( 'no duplica impresion con cookie', 'b' === $decision2['bucket'] && 1 === $stats['b']['impressions'] );

	WP_CLI::log( 'Contadores atomicos' );
	velocita_ab_increment( $control, 'a', 1, 0 );
	velocita_ab_increment( $control, 'a', 1, 0 );
	velocita_ab_increment( $control, 'a', 0, 1 );
	$stats = velocita_ab_get_stats( $control );
	vb_ab_t( 'impresiones acumuladas', 2 === $stats['a']['impressions'], wp_json_encode( $stats ) );
	vb_ab_t( 'conversiones acumuladas', 1 === $stats['a']['conversions'], wp_json_encode( $stats ) );

	WP_CLI::log( 'Conversion' );
	velocita_ab_reset_stats( $control );
	$_COOKIE[ velocita_ab_cookie_name( $control ) ] = 'a';
	unset( $_COOKIE[ velocita_ab_conv_cookie_name( $control ) ] );
	$_SERVER['HTTP_HOST']   = (string) wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	$_SERVER['REQUEST_URI'] = '/gracias';

	velocita_ab_maybe_count_conversion();
	$stats = velocita_ab_get_stats( $control );
	vb_ab_t( 'conversion contada', 1 === $stats['a']['conversions'], wp_json_encode( $stats ) );
	vb_ab_t( 'cookie de conversion creada', '1' === ( $_COOKIE[ velocita_ab_conv_cookie_name( $control ) ] ?? '' ) );

	velocita_ab_maybe_count_conversion();
	$stats = velocita_ab_get_stats( $control );
	vb_ab_t( 'conversion no se duplica', 1 === $stats['a']['conversions'], wp_json_encode( $stats ) );

	WP_CLI::log( 'Privacidad y editores' );
	remove_filter( 'velocita_ab_has_analytics_consent', $consent_true );
	add_filter( 'velocita_ab_has_analytics_consent', $consent_false );
	velocita_ab_reset_stats( $control );
	unset( $_COOKIE[ velocita_ab_cookie_name( $control ) ] );

	$no_consent = velocita_ab_decide_for_visitor( $control, $experiment );
	vb_ab_t( 'sin consentimiento sirve A', is_array( $no_consent ) && 'a' === $no_consent['bucket'] && '' === $no_consent['redirect'] );
	vb_ab_t( 'sin consentimiento no asigna cookie', ! isset( $_COOKIE[ velocita_ab_cookie_name( $control ) ] ) );
	$stats = velocita_ab_get_stats( $control );
	vb_ab_t( 'sin consentimiento no cuenta', 0 === $stats['a']['impressions'] && 0 === $stats['b']['impressions'], wp_json_encode( $stats ) );

	remove_filter( 'velocita_ab_has_analytics_consent', $consent_false );
	add_filter( 'velocita_ab_has_analytics_consent', $consent_true );
	remove_filter( 'velocita_ab_visitor_is_editor', $editor_false );
	velocita_ab_reset_stats( $control );
	unset( $_COOKIE[ velocita_ab_cookie_name( $control ) ] );

	$editor = velocita_ab_decide_for_visitor( $control, $experiment );
	vb_ab_t( 'editor ve A', is_array( $editor ) && 'a' === $editor['bucket'] && '' === $editor['redirect'] );
	vb_ab_t( 'editor sin cookie', ! isset( $_COOKIE[ velocita_ab_cookie_name( $control ) ] ) );

	WP_CLI::log( 'Variante inexistente' );
	$broken = array( 'enabled' => true, 'variant_id' => 999999, 'split' => 50, 'goal_url' => '' );
	vb_ab_t( 'no es ejecutable', ! velocita_ab_experiment_is_runnable( $control, $broken ) );
	vb_ab_t( 'decide devuelve null', null === velocita_ab_decide_for_visitor( $control, $broken ) );

	WP_CLI::log( 'Seguridad de endpoints' );
	$sub_id = wp_insert_user( array(
		'user_login' => 'vb_ab_sub_' . strtolower( wp_generate_password( 6, false, false ) ),
		'user_pass'  => wp_generate_password( 20, true, true ),
		'role'       => 'subscriber',
	) );
	if ( is_wp_error( $sub_id ) || ! $sub_id ) {
		$sub_id = 0;
	} else {
		$GLOBALS['vb_ab_users'][] = $sub_id;
	}

	// Nonce invalido: check_ajax_referer debe cortar antes de responder datos.
	$_POST = $_REQUEST = array( 'nonce' => 'nonce-invalido', 'post_id' => (string) $control );
	ob_start();
	try {
		velocita_builder_ajax_ab_stats();
	} catch ( VB_AB_Die $e ) {
		// wp_die interceptado.
	}
	$bad_nonce = json_decode( (string) ob_get_clean(), true );
	vb_ab_t( 'ab stats nonce invalido', empty( $bad_nonce['success'] ) );

	$_POST = $_REQUEST = array( 'nonce' => 'nonce-invalido', 'post_id' => (string) $control );
	ob_start();
	try {
		velocita_builder_ajax_get_page();
	} catch ( VB_AB_Die $e ) {
		// wp_die interceptado.
	}
	$bad_nonce_page = json_decode( (string) ob_get_clean(), true );
	vb_ab_t( 'get page nonce invalido', empty( $bad_nonce_page['success'] ) );

	$_POST = $_REQUEST = array( 'nonce' => 'nonce-invalido' );
	ob_start();
	try {
		velocita_builder_ajax_save_page();
	} catch ( VB_AB_Die $e ) {
		// wp_die interceptado.
	}
	$bad_nonce_save = json_decode( (string) ob_get_clean(), true );
	vb_ab_t( 'save page nonce invalido', empty( $bad_nonce_save['success'] ) );

	$bad_id = vb_ab_ajax( 'velocita_builder_ajax_ab_stats', array( 'post_id' => '0' ) );
	vb_ab_t( 'ab stats post_id invalido', empty( $bad_id['success'] ) );
	$bad_page = vb_ab_ajax( 'velocita_builder_ajax_get_page', array( 'post_id' => '0' ) );
	vb_ab_t( 'get page post_id invalido', empty( $bad_page['success'] ) );

	if ( $sub_id ) {
		wp_set_current_user( $sub_id );
		$sub_stats = vb_ab_ajax( 'velocita_builder_ajax_ab_stats', array( 'post_id' => (string) $control ) );
		vb_ab_t( 'ab stats sin permiso', empty( $sub_stats['success'] ) );
		$sub_page = vb_ab_ajax( 'velocita_builder_ajax_get_page', array( 'post_id' => (string) $control ) );
		vb_ab_t( 'get page sin permiso', empty( $sub_page['success'] ) );
		$sub_save = velocita_ab_save_experiment( $control, array( 'enabled' => true, 'variant_id' => $variant, 'split' => 50, 'goal_url' => '' ) );
		vb_ab_t( 'save experiment sin permiso', false === $sub_save );

		$sub_rest = rest_do_request( new WP_REST_Request( 'GET', '/velocita/v1/page/' . $control ) );
		vb_ab_t( 'REST sin permiso 401/403', in_array( $sub_rest->get_status(), array( 401, 403 ), true ), (string) $sub_rest->get_status() );
		wp_set_current_user( $admin_id );
	}

	// Variante no editable: se simula denegando edit_post solo para la variante.
	$deny_variant = function ( $caps, $cap, $user_id, $args ) use ( $variant ) {
		if ( 'edit_post' === $cap && ! empty( $args[0] ) && (int) $args[0] === (int) $variant ) {
			$caps[] = 'do_not_allow';
		}
		return $caps;
	};
	add_filter( 'map_meta_cap', $deny_variant, 10, 4 );
	$denied = velocita_ab_save_experiment( $control, array( 'enabled' => true, 'variant_id' => $variant, 'split' => 50, 'goal_url' => '' ) );
	remove_filter( 'map_meta_cap', $deny_variant, 10 );
	vb_ab_t( 'variante no editable desactiva', false === $denied['enabled'] && 0 === (int) $denied['variant_id'] );

	$malicious = velocita_ab_save_experiment( $control, array( 'enabled' => true, 'variant_id' => $variant, 'split' => 50, 'goal_url' => 'javascript:alert(1)' ) );
	vb_ab_t( 'goal javascript descartado', '' === $malicious['goal_url'] );
	$external = velocita_ab_save_experiment( $control, array( 'enabled' => true, 'variant_id' => $variant, 'split' => 50, 'goal_url' => 'https://evil.example/robo' ) );
	vb_ab_t( 'goal host externo descartado', '' === $external['goal_url'] );
	$own_goal = velocita_ab_save_experiment( $control, array( 'enabled' => true, 'variant_id' => $variant, 'split' => 50, 'goal_url' => home_url( '/gracias' ) ) );
	vb_ab_t( 'goal mismo host aceptado', '' !== $own_goal['goal_url'] );

	$post_control = wp_insert_post( array(
		'post_type'   => 'post',
		'post_status' => 'publish',
		'post_title'  => 'VB AB POST CONTROL',
	) );
	if ( $post_control && ! is_wp_error( $post_control ) ) {
		$GLOBALS['vb_ab_created'][] = $post_control;
		$not_page = velocita_ab_save_experiment( $post_control, array( 'enabled' => true, 'variant_id' => $variant, 'split' => 50, 'goal_url' => '' ) );
		vb_ab_t( 'control que no es pagina rechazado', false === $not_page );
	}

} catch ( Throwable $e ) {
	$GLOBALS['vb_ab_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	remove_filter( 'velocita_ab_force_bucket', $force_b );
	remove_filter( 'velocita_ab_has_analytics_consent', $consent_true );
	remove_filter( 'velocita_ab_has_analytics_consent', $consent_false );
	remove_filter( 'velocita_ab_visitor_is_editor', $editor_false );
	if ( isset( $deny_variant ) ) {
		remove_filter( 'map_meta_cap', $deny_variant, 10 );
	}

	if ( $control > 0 ) {
		velocita_ab_reset_stats( $control );
		delete_post_meta( $control, velocita_ab_meta_key() );
	}
	if ( $variant > 0 ) {
		delete_post_meta( $variant, '_velocita_seo_canonical' );
		delete_post_meta( $variant, velocita_ab_variant_meta_key() );
	}

	foreach ( array_unique( $GLOBALS['vb_ab_created'] ) as $id ) {
		wp_delete_post( $id, true );
	}

	if ( ! function_exists( 'wp_delete_user' ) ) {
		require_once ABSPATH . 'wp-admin/includes/user.php';
	}
	foreach ( array_unique( $GLOBALS['vb_ab_users'] ) as $user_id ) {
		if ( $user_id > 0 && $user_id !== $admin_id ) {
			wp_delete_user( $user_id );
		}
	}

	if ( $old_query ) {
		$old_query->is_singular      = $old_q_is_singular;
		$old_query->queried_object   = $old_q_object;
		$old_query->queried_object_id = $old_q_object_id;
		$GLOBALS['wp_query'] = $old_query;
	}
	if ( null !== $old_server_host ) {
		$_SERVER['HTTP_HOST'] = $old_server_host;
	}
	if ( null !== $old_server_uri ) {
		$_SERVER['REQUEST_URI'] = $old_server_uri;
	}

	wp_set_current_user( $admin_id );
}

$fail = count( $GLOBALS['vb_ab_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_ab_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
