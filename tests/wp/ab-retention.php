<?php
/**
 * Tests de integracion de la retencion de metricas A/B en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/ab-retention.php --user=<id-admin>
 *
 * Cubre: cron diario programado, conservacion de metricas de experimentos
 * activos o pausados, purga de experimentos eliminados o inexistentes, y
 * limpieza de metricas + indice inverso al enviar a papelera o borrar.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/ab-retention.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_abret_ok']      = 0;
$GLOBALS['vb_abret_fail']    = array();
$GLOBALS['vb_abret_created'] = array();

function vb_abret_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_abret_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_abret_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

global $wpdb;
$admin_id = get_current_user_id();
$table    = velocita_ab_table_name();
$control  = 0;
$variant  = 0;

$stats_count = function ( $experiment_id ) use ( $wpdb, $table ) {
	return (int) $wpdb->get_var(
		$wpdb->prepare( "SELECT COUNT(*) FROM {$table} WHERE experiment_id = %d", (int) $experiment_id )
	);
};

try {
	delete_option( 'velocita_ab_db_version' );
	velocita_ab_maybe_install_table();
	vb_abret_t( 'tabla de metricas disponible', velocita_ab_table_exists() );

	velocita_ab_schedule_stats_cleanup();
	vb_abret_t( 'cron diario programado', (bool) wp_next_scheduled( 'velocita_builder_ab_stats_cleanup' ) );

	$control = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB AB RETENCION CONTROL',
		'post_name'   => 'vb-ab-ret-control-' . strtolower( wp_generate_password( 6, false, false ) ),
	) );
	$variant = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB AB RETENCION VARIANTE',
		'post_name'   => 'vb-ab-ret-variante-' . strtolower( wp_generate_password( 6, false, false ) ),
	) );

	foreach ( array( $control, $variant ) as $created_id ) {
		if ( $created_id && ! is_wp_error( $created_id ) ) {
			$GLOBALS['vb_abret_created'][] = $created_id;
		}
	}
	if ( ! $control || ! $variant || is_wp_error( $control ) || is_wp_error( $variant ) ) {
		throw new Exception( 'No se pudieron crear las paginas de prueba.' );
	}

	velocita_ab_save_experiment( $control, array(
		'enabled'    => true,
		'variant_id' => $variant,
		'split'      => 50,
		'goal_url'   => '/gracias',
	) );
	velocita_ab_increment( $control, 'a', 3, 1 );
	velocita_ab_increment( $control, 'b', 2, 1 );

	velocita_ab_run_stats_cleanup();
	vb_abret_t( 'experimento activo conserva sus metricas', 2 === $stats_count( $control ) );

	// Pausado pero con configuracion: las metricas se conservan para reanudar.
	velocita_ab_save_experiment( $control, array(
		'enabled'    => false,
		'variant_id' => $variant,
		'split'      => 50,
		'goal_url'   => '',
	) );
	velocita_ab_run_stats_cleanup();
	vb_abret_t( 'experimento pausado conserva sus metricas', 2 === $stats_count( $control ) );

	// Sin meta: el experimento ya no existe y sus metricas son huerfanas.
	delete_post_meta( $control, velocita_ab_meta_key() );
	velocita_ab_run_stats_cleanup();
	vb_abret_t( 'experimento eliminado purga sus metricas', 0 === $stats_count( $control ) );

	// ID inexistente (nunca fue una pagina): se purga igualmente.
	$ghost = 987654321;
	velocita_ab_increment( $ghost, 'a', 1, 0 );
	vb_abret_t( 'fila huerfana de prueba insertada', 1 === $stats_count( $ghost ) );
	velocita_ab_run_stats_cleanup();
	vb_abret_t( 'experiment_id inexistente purgado', 0 === $stats_count( $ghost ) );

	// Reactivar para probar papelera y borrado definitivo.
	velocita_ab_save_experiment( $control, array(
		'enabled'    => true,
		'variant_id' => $variant,
		'split'      => 50,
		'goal_url'   => '/gracias',
	) );
	velocita_ab_increment( $control, 'a', 4, 0 );
	vb_abret_t( 'indice inverso creado al activar', $control === (int) get_post_meta( $variant, velocita_ab_variant_meta_key(), true ) );

	wp_trash_post( $control );
	vb_abret_t( 'papelera borra las metricas del control', 0 === $stats_count( $control ) );
	vb_abret_t( 'papelera borra el indice inverso de la variante', '' === (string) get_post_meta( $variant, velocita_ab_variant_meta_key(), true ) );

	// Si quedaran filas de una limpieza fallida, el cron tambien las purga.
	velocita_ab_increment( $control, 'a', 5, 0 );
	velocita_ab_run_stats_cleanup();
	vb_abret_t( 'cron purga metricas de control en papelera', 0 === $stats_count( $control ) );

	if ( ! function_exists( 'wp_untrash_post' ) ) {
		require_once ABSPATH . 'wp-admin/includes/post.php';
	}
	wp_untrash_post( $control );
	vb_abret_t( 'restaurar reconstruye el indice inverso', $control === (int) get_post_meta( $variant, velocita_ab_variant_meta_key(), true ) );
	$restored = velocita_ab_get_experiment( $control );
	vb_abret_t( 'restaurar conserva la configuracion', true === $restored['enabled'] && $variant === (int) $restored['variant_id'] );

	velocita_ab_increment( $control, 'a', 2, 0 );
	wp_delete_post( $control, true );
	$GLOBALS['vb_abret_created'] = array_values( array_diff( $GLOBALS['vb_abret_created'], array( $control ) ) );
	vb_abret_t( 'borrado definitivo purga las metricas', 0 === $stats_count( $control ) );
	vb_abret_t( 'borrado definitivo limpia el indice inverso', '' === (string) get_post_meta( $variant, velocita_ab_variant_meta_key(), true ) );

} catch ( Throwable $e ) {
	$GLOBALS['vb_abret_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	if ( $control > 0 ) {
		velocita_ab_reset_stats( $control );
		delete_post_meta( $control, velocita_ab_meta_key() );
	}
	if ( $variant > 0 ) {
		delete_post_meta( $variant, velocita_ab_variant_meta_key() );
	}
	foreach ( array_unique( $GLOBALS['vb_abret_created'] ) as $id ) {
		wp_delete_post( $id, true );
	}
	wp_set_current_user( $admin_id );
}

$fail = count( $GLOBALS['vb_abret_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_abret_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
