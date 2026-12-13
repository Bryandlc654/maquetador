<?php
/**
 * Tests de escalabilidad del indice de elementos (2.4).
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/element-index-scale.php --user=<id-admin>
 *
 * Cubre: una peticion publica no reconstruye en linea (sirve indice vacio y
 * programa el evento), lock atomico y lock obsoleto, actualizacion incremental
 * al guardar/despublicar/borrar, eliminacion de entradas y busqueda que no
 * reconstruye. No ejecuta HTTP.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/element-index-scale.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_eis_ok']      = 0;
$GLOBALS['vb_eis_fail']    = array();
$GLOBALS['vb_eis_created'] = array();

function vb_eis_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_eis_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_eis_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Simula el contexto de una peticion anonima del frontend. */
$vb_eis_public = function () {
	return false;
};

$original_index = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
$original_state = get_option( VELOCITY_ELEMENT_INDEX_STATE );
$original_lock  = get_option( VELOCITY_ELEMENT_INDEX_LOCK );

add_filter( 'velocita_builder_element_index_allow_sync_rebuild', $vb_eis_public );

function vb_eis_reset() {
	wp_clear_scheduled_hook( VELOCITY_ELEMENT_INDEX_EVENT );
	delete_option( VELOCITY_ELEMENT_INDEX_OPTION );
	delete_option( VELOCITY_ELEMENT_INDEX_STATE );
	delete_option( VELOCITY_ELEMENT_INDEX_LOCK );
	unset( $GLOBALS['velocita_element_index'] );
}

try {
	vb_eis_reset();

	WP_CLI::log( 'Peticion publica sin indice' );
	$index = velocita_builder_get_element_index();
	vb_eis_t( 'indice con forma valida', is_array( $index )
		&& VELOCITY_ELEMENT_INDEX_VERSION === (int) $index['v']
		&& is_array( $index['form'] )
		&& is_array( $index['loop_grid'] ) );
	vb_eis_t( 'indice vacio', empty( $index['form'] ) && empty( $index['loop_grid'] ) );
	vb_eis_t( 'no se reconstruye en linea', ! is_array( get_option( VELOCITY_ELEMENT_INDEX_OPTION ) ) );
	vb_eis_t( 'evento de reconstruccion programado', (bool) wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ) );
	vb_eis_t( 'lock adquirido', false !== get_option( VELOCITY_ELEMENT_INDEX_LOCK, false ) );

	WP_CLI::log( 'Lock vigente' );
	$first_lock  = (int) get_option( VELOCITY_ELEMENT_INDEX_LOCK, 0 );
	$first_event = (int) wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT );
	unset( $GLOBALS['velocita_element_index'] );
	velocita_builder_get_element_index();
	vb_eis_t( 'no se duplica el evento', $first_event === (int) wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ) );
	vb_eis_t( 'no se reprograma con lock vigente', $first_lock === (int) get_option( VELOCITY_ELEMENT_INDEX_LOCK, 0 ) );

	WP_CLI::log( 'Lock obsoleto' );
	wp_clear_scheduled_hook( VELOCITY_ELEMENT_INDEX_EVENT );
	update_option( VELOCITY_ELEMENT_INDEX_LOCK, time() - ( VELOCITY_ELEMENT_INDEX_LOCK_TTL + 60 ), false );
	unset( $GLOBALS['velocita_element_index'] );
	velocita_builder_get_element_index();
	vb_eis_t( 'lock obsoleto se reemplaza', (int) get_option( VELOCITY_ELEMENT_INDEX_LOCK, 0 ) > ( time() - 60 ) );
	vb_eis_t( 'evento reprogramado', (bool) wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ) );

	WP_CLI::log( 'Busqueda sin reconstruccion' );
	vb_eis_reset();
	$found = velocita_builder_find_indexed_element( 'form', 'no-existe-' . wp_generate_password( 6, false, false ) );
	vb_eis_t( 'find devuelve null', null === $found );
	vb_eis_t( 'find no crea el indice', ! is_array( get_option( VELOCITY_ELEMENT_INDEX_OPTION ) ) );
	vb_eis_t( 'find deja la reconstruccion programada', (bool) wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ) );

	WP_CLI::log( 'Actualizacion incremental' );
	vb_eis_reset();
	update_option( VELOCITY_ELEMENT_INDEX_OPTION, velocita_builder_empty_element_index(), false );
	unset( $GLOBALS['velocita_element_index'] );

	$form_id = 'vb-scale-form-' . strtolower( wp_generate_password( 4, false, false ) );
	$loop_id = 'loop-scale-' . strtolower( wp_generate_password( 4, false, false ) );
	$json    = wp_json_encode( array(
		array(
			'id'       => 'sec-' . $form_id,
			'type'     => 'section',
			'children' => array(
				array( 'id' => $form_id, 'type' => 'form', 'content' => array( 'fields' => array() ) ),
				array( 'id' => $loop_id, 'type' => 'loop_grid', 'content' => array( 'postType' => 'post' ) ),
			),
		),
	) );

	$post_id = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB SCALE INDEX',
		'meta_input'  => array( '_velocita_elements_json' => wp_slash( $json ) ),
	), true );
	if ( is_wp_error( $post_id ) || ! $post_id ) {
		throw new Exception( 'No se pudo crear la pagina de prueba.' );
	}
	$GLOBALS['vb_eis_created'][] = $post_id;

	$index = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
	vb_eis_t( 'form añadido al indice', isset( $index['form'][ $form_id ][0] ) && (int) $index['form'][ $form_id ][0] === (int) $post_id );
	vb_eis_t( 'loop añadido al indice', isset( $index['loop_grid'][ $loop_id ][0] ) && (int) $index['loop_grid'][ $loop_id ][0] === (int) $post_id );

	$found = velocita_builder_find_indexed_element( 'form', $form_id );
	vb_eis_t( 'find encuentra el formulario', is_array( $found ) && 'form' === $found['type'] );

	// Despublicar: la entrada desaparece sin reconstruir.
	wp_update_post( array( 'ID' => $post_id, 'post_status' => 'draft' ) );
	unset( $GLOBALS['velocita_element_index'] );
	$index = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
	vb_eis_t( 'despublicar elimina form', ! isset( $index['form'][ $form_id ] ) );
	vb_eis_t( 'despublicar elimina loop', ! isset( $index['loop_grid'][ $loop_id ] ) );

	// Republicar: vuelve a entrar.
	wp_update_post( array( 'ID' => $post_id, 'post_status' => 'publish' ) );
	unset( $GLOBALS['velocita_element_index'] );
	$index = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
	vb_eis_t( 'republicar añade form', isset( $index['form'][ $form_id ] ) );

	// Borrar el meta: se eliminan sus entradas.
	delete_post_meta( $post_id, '_velocita_elements_json' );
	unset( $GLOBALS['velocita_element_index'] );
	$index = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
	vb_eis_t( 'borrar meta elimina form', ! isset( $index['form'][ $form_id ] ) );

	wp_delete_post( $post_id, true );
	$GLOBALS['vb_eis_created'] = array();

	WP_CLI::log( 'Handler del evento' );
	vb_eis_reset();
	$rebuild_id = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB SCALE REBUILD',
		'meta_input'  => array(
			'_velocita_elements_json' => wp_slash( wp_json_encode( array(
				array( 'id' => $form_id, 'type' => 'form', 'content' => array() ),
			) ) ),
		),
	), true );
	if ( is_wp_error( $rebuild_id ) || ! $rebuild_id ) {
		throw new Exception( 'No se pudo crear la pagina de reconstruccion.' );
	}
	$GLOBALS['vb_eis_created'][] = $rebuild_id;

	// El handler exige un lock como el que deja la peticion publica.
	velocita_builder_acquire_element_index_lock();
	for ( $guard = 0; $guard < 100; $guard++ ) {
		velocita_builder_run_element_index_rebuild_event();
		if ( false === get_option( VELOCITY_ELEMENT_INDEX_LOCK, false ) ) {
			break;
		}
	}

	$index = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
	vb_eis_t( 'handler guarda el indice', is_array( $index ) && VELOCITY_ELEMENT_INDEX_VERSION === (int) $index['v'] );
	vb_eis_t( 'handler indexa el contenido', isset( $index['form'][ $form_id ] ) );
	vb_eis_t( 'handler libera el lock', false === get_option( VELOCITY_ELEMENT_INDEX_LOCK, false ) );

	$status = velocita_builder_element_index_status();
	vb_eis_t( 'status: indice existe', true === $status['exists'] );
	vb_eis_t( 'status: formularios contados', (int) $status['form'] >= 1 );

} catch ( Throwable $e ) {
	$GLOBALS['vb_eis_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	remove_filter( 'velocita_builder_element_index_allow_sync_rebuild', $vb_eis_public );

	foreach ( array_unique( $GLOBALS['vb_eis_created'] ) as $id ) {
		wp_delete_post( $id, true );
	}

	wp_clear_scheduled_hook( VELOCITY_ELEMENT_INDEX_EVENT );
	delete_option( VELOCITY_ELEMENT_INDEX_STATE );

	// Restaurar el estado previo del sitio de pruebas.
	if ( is_array( $original_index ) ) {
		update_option( VELOCITY_ELEMENT_INDEX_OPTION, $original_index, false );
	} else {
		delete_option( VELOCITY_ELEMENT_INDEX_OPTION );
	}
	if ( false !== $original_lock ) {
		update_option( VELOCITY_ELEMENT_INDEX_LOCK, $original_lock, false );
	} else {
		delete_option( VELOCITY_ELEMENT_INDEX_LOCK );
	}
	if ( is_array( $original_state ) ) {
		update_option( VELOCITY_ELEMENT_INDEX_STATE, $original_state, false );
	}
	unset( $GLOBALS['velocita_element_index'] );
}

$fail = count( $GLOBALS['vb_eis_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_eis_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
