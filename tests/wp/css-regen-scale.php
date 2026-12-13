<?php
/**
 * Tests de escalabilidad de la regeneracion de CSS (2.4).
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/css-regen-scale.php --user=<id-admin>
 *
 * Cubre: lotes con offset, limite por lote, creacion del job, handler que
 * completa y libera el lock, estado consultable y el wrapper sincrono con
 * limite de tiempo.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/css-regen-scale.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_css_ok']      = 0;
$GLOBALS['vb_css_fail']    = array();
$GLOBALS['vb_css_created'] = array();

function vb_css_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_css_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_css_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

function vb_css_reset_job() {
	if ( function_exists( 'as_unschedule_all_actions' ) ) {
		as_unschedule_all_actions( VELOCITY_CSS_REGEN_EVENT );
	}
	wp_clear_scheduled_hook( VELOCITY_CSS_REGEN_EVENT );
	delete_option( VELOCITY_CSS_REGEN_JOB );
	delete_option( VELOCITY_CSS_REGEN_LOCK );
}

$original_job  = get_option( VELOCITY_CSS_REGEN_JOB );
$original_lock = get_option( VELOCITY_CSS_REGEN_LOCK );

try {
	WP_CLI::log( 'Contenido temporal' );
	for ( $i = 1; $i <= 3; $i++ ) {
		$elements = array(
			array(
				'id'      => 'sec-css-' . $i . '-' . strtolower( wp_generate_password( 4, false, false ) ),
				'type'    => 'section',
				'style'   => array( 'paddingTop' => $i . '0px', 'backgroundColor' => '#ffffff' ),
				'content' => array( 'text' => 'Bloque ' . $i ),
			),
		);
		$post_id = wp_insert_post( array(
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'VB CSS SCALE ' . $i,
			'meta_input'  => array( '_velocita_elements_json' => wp_slash( wp_json_encode( $elements ) ) ),
		), true );
		if ( is_wp_error( $post_id ) || ! $post_id ) {
			throw new Exception( 'No se pudo crear la pagina ' . $i . '.' );
		}
		$GLOBALS['vb_css_created'][] = $post_id;
	}

	vb_css_reset_job();

	WP_CLI::log( 'Lotes con offset' );
	$total = velocita_builder_count_css_posts();
	vb_css_t( 'total cuenta los 3 posts', $total >= 3, (string) $total );

	$batch = velocita_builder_regenerate_css_batch( 0, 2 );
	vb_css_t( 'procesa el limite exacto', 2 === (int) $batch['processed'], (string) $batch['processed'] );
	vb_css_t( 'total informado', (int) $batch['total'] >= 3 );
	vb_css_t( 'regenera devuelve entero', is_int( $batch['regenerated'] ) );
	vb_css_t( 'primer lote no termina', false === $batch['done'] );

	$batch2 = velocita_builder_regenerate_css_batch( 2, 2 );
	vb_css_t( 'segundo lote avanza el offset', (int) $batch2['processed'] >= 1, (string) $batch2['processed'] );

	$limited = velocita_builder_regenerate_css_batch( 0, 1 );
	vb_css_t( 'no procesa mas del limite', 1 === (int) $limited['processed'], (string) $limited['processed'] );

	WP_CLI::log( 'Job en segundo plano' );
	$job = velocita_builder_start_css_regeneration();
	vb_css_t( 'job con id', ! empty( $job['id'] ) );
	vb_css_t( 'job arranca en offset 0', 0 === (int) $job['offset'] );
	vb_css_t( 'job con total', (int) $job['total'] >= 3, (string) $job['total'] );
	vb_css_t( 'estado inicial valido', in_array( $job['status'], array( 'queued', 'running', 'done' ), true ) );
	vb_css_t( 'lock del job creado', false !== get_option( VELOCITY_CSS_REGEN_LOCK, false ) || 'done' === $job['status'] );
	vb_css_t( 'evento programado', (bool) wp_next_scheduled( VELOCITY_CSS_REGEN_EVENT ) || ( function_exists( 'as_next_scheduled_action' ) && (bool) as_next_scheduled_action( VELOCITY_CSS_REGEN_EVENT, array(), 'velocita-builder' ) ) || 'done' === $job['status'] );

	$guard = 0;
	while ( 'done' !== $job['status'] && $guard < 500 ) {
		$job = velocita_builder_process_css_regen_job();
		$guard++;
	}

	vb_css_t( 'handler completa el job', 'done' === $job['status'], $job['status'] );
	vb_css_t( 'handler libera el lock', false === get_option( VELOCITY_CSS_REGEN_LOCK, false ) );
	vb_css_t( 'progreso al 100 %', 100 === (int) $job['progress'] );
	vb_css_t( 'procesados todos', (int) $job['processed'] >= 3, (string) $job['processed'] );
	vb_css_t( 'hojas regeneradas acumuladas', (int) $job['regenerated'] >= 1 );

	WP_CLI::log( 'Estado y CLI' );
	$status = velocita_builder_get_css_regen_status();
	vb_css_t( 'status devuelve el mismo job', $job['id'] === $status['id'] );
	vb_css_t( 'status done', 'done' === $status['status'] );
	vb_css_t( 'status con progreso', 100 === (int) $status['progress'] );
	vb_css_t( 'comando CLI de estado disponible', function_exists( 'velocita_builder_cli_css_status' ) );

	WP_CLI::log( 'Wrapper sincrono con limite de tiempo' );
	$one_second = function () {
		return 1;
	};
	add_filter( 'velocita_builder_css_regen_time_limit', $one_second );
	$regenerated = velocita_builder_regenerate_all_css();
	remove_filter( 'velocita_builder_css_regen_time_limit', $one_second );
	vb_css_t( 'regenerate_all_css devuelve entero', is_int( $regenerated ) );

} catch ( Throwable $e ) {
	$GLOBALS['vb_css_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	foreach ( array_unique( $GLOBALS['vb_css_created'] ) as $id ) {
		wp_delete_post( $id, true );
	}

	vb_css_reset_job();

	// Restaurar el estado previo del sitio de pruebas.
	if ( is_array( $original_job ) ) {
		update_option( VELOCITY_CSS_REGEN_JOB, $original_job, false );
	}
	if ( false !== $original_lock ) {
		update_option( VELOCITY_CSS_REGEN_LOCK, $original_lock, false );
	}
}

$fail = count( $GLOBALS['vb_css_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_css_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
