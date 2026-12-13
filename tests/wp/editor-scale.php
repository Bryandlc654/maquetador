<?php
/**
 * Tests de escala del editor (2.1) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/editor-scale.php --user=<id-admin>
 *
 * Comprueba:
 *  - list_pages paginado/busqueda/total y payload inicial <= 100 summaries.
 *  - summary inicial sin elements; full=1 conserva la compatibilidad.
 *  - plantillas como summary sin arbol y detalle bajo demanda.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/editor-scale.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

$GLOBALS['vb_es_ok']      = 0;
$GLOBALS['vb_es_fail']    = array();
$GLOBALS['vb_es_created'] = array();
$GLOBALS['vb_es_marker']  = 'vbes' . strtolower( wp_generate_password( 8, false, false ) );

function vb_es_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_es_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_es_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

class VB_ES_Die extends Exception {}

$vb_es_die_handler = function () {
	throw new VB_ES_Die();
};
add_filter( 'wp_die_ajax_handler', function () use ( $vb_es_die_handler ) {
	return $vb_es_die_handler;
} );
add_filter( 'wp_die_cli_handler', function () use ( $vb_es_die_handler ) {
	return $vb_es_die_handler;
} );
add_filter( 'wp_die_handler', function () use ( $vb_es_die_handler ) {
	return $vb_es_die_handler;
} );

function vb_es_ajax( $fn, array $post = array() ) {
	$_POST = $_REQUEST = wp_slash( array_merge(
		array( 'nonce' => wp_create_nonce( 'velocita_builder_action' ) ),
		$post
	) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_ES_Die $e ) {
		// wp_send_json_* termina con wp_die.
	}
	return json_decode( (string) ob_get_clean(), true );
}

function vb_es_find( array $items, $id ) {
	foreach ( $items as $item ) {
		if ( isset( $item['id'] ) && (string) $item['id'] === (string) $id ) {
			return $item;
		}
	}
	return null;
}

$admin_id = get_current_user_id();
$marker   = $GLOBALS['vb_es_marker'];

try {
	$elements = array(
		array(
			'id'       => 'sec-1',
			'type'     => 'section',
			'content'  => array(),
			'style'    => array(),
			'children' => array(
				array( 'id' => 'h-1', 'type' => 'heading', 'content' => array( 'text' => 'Escala' ), 'style' => array() ),
			),
		),
		array( 'id' => 'p-1', 'type' => 'paragraph', 'content' => array( 'text' => 'Contenido' ), 'style' => array() ),
	);

	$page_ids = array();
	for ( $i = 1; $i <= 105; $i++ ) {
		$page_id = wp_insert_post(
			array(
				'post_type'   => 'page',
				'post_status' => 'draft',
				'post_title'  => sprintf( 'VBSCALE %s %03d', $marker, $i ),
				'post_name'   => sprintf( 'vbscale-%s-%03d', $marker, $i ),
			),
			true
		);
		if ( is_wp_error( $page_id ) || ! $page_id ) {
			throw new Exception( 'No se pudieron crear las paginas de prueba.' );
		}
		$page_ids[] = $page_id;
		$GLOBALS['vb_es_created'][] = $page_id;
	}
	update_post_meta( $page_ids[0], '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );

	WP_CLI::log( 'Listado paginado' );
	$page1 = velocita_builder_get_saved_pages_page( array( 'paged' => 1, 'per_page' => 100 ) );
	vb_es_t( 'payload inicial <= 100 summaries', count( $page1['pages'] ) <= 100, (string) count( $page1['pages'] ) );
	vb_es_t( 'payload inicial incluye total real', (int) $page1['total'] >= 105, (string) $page1['total'] );
	vb_es_t( 'payload inicial calcula pages_total', (int) $page1['pages_total'] >= 2, (string) $page1['pages_total'] );
	$first = $page1['pages'][0] ?? array();
	vb_es_t( 'summary inicial sin elements', ! array_key_exists( 'elements', $first ) );

	$query = velocita_builder_get_saved_pages_page( array( 'search' => $marker, 'per_page' => 10, 'paged' => 2 ) );
	vb_es_t( 'busqueda pagina 2 devuelve 10', 10 === count( $query['pages'] ), (string) count( $query['pages'] ) );
	vb_es_t( 'busqueda conserva total', (int) $query['total'] >= 105, (string) $query['total'] );
	vb_es_t( 'busqueda respeta pages_total', (int) $query['pages_total'] >= 11, (string) $query['pages_total'] );
	$types = array_unique( array_map( function ( $p ) { return $p['type'] ?? ''; }, $query['pages'] ) );
	vb_es_t( 'busqueda no mezcla tipos', array( 'page' ) === array_values( array_filter( $types ) ), implode( ',', $types ) );

	$default_payload = velocita_builder_get_saved_pages_page();
	vb_es_t( 'el listado por defecto no pide todo', count( $default_payload['pages'] ) <= 100, (string) count( $default_payload['pages'] ) );
	vb_es_t( 'get_saved_pages_data() acota el payload', count( velocita_builder_get_saved_pages_data() ) <= 100 );

	WP_CLI::log( 'Compatibilidad full=1' );
	$full = velocita_builder_get_saved_pages_data( true );
	$full_page = vb_es_find( $full, $page_ids[0] );
	vb_es_t( 'full=1 conserva elements', $full_page && 3 === velocita_builder_count_elements( $full_page['elements'] ?? array() ) );

	WP_CLI::log( 'AJAX list_pages' );
	$list = vb_es_ajax(
		'velocita_builder_ajax_list_pages',
		array( 'paged' => 2, 'per_page' => 10, 'search' => $marker, 'type' => 'page' )
	);
	vb_es_t( 'list_pages devuelve metadatos', ! empty( $list['success'] ) && isset( $list['data']['total'], $list['data']['pages_total'], $list['data']['paged'], $list['data']['per_page'] ) );
	vb_es_t( 'list_pages pagina correcta', 2 === (int) ( $list['data']['paged'] ?? 0 ) );
	vb_es_t( 'list_pages respeta per_page', 10 === (int) ( $list['data']['per_page'] ?? 0 ) );
	vb_es_t( 'list_pages devuelve 10 filas', 10 === count( $list['data']['pages'] ?? array() ) );
	$list_full = vb_es_ajax( 'velocita_builder_ajax_list_pages', array( 'full' => '1' ) );
	$list_full_entry = vb_es_find( $list_full['data']['pages'] ?? array(), $page_ids[0] );
	vb_es_t( 'list_pages full=1 conserva elements', $list_full_entry && 3 === velocita_builder_count_elements( $list_full_entry['elements'] ?? array() ) );

	WP_CLI::log( 'Plantillas ligeras + detalle bajo demanda' );
	$template_id = wp_insert_post(
		array(
			'post_type'   => 'velocita_template',
			'post_status' => 'publish',
			'post_title'  => 'VBTPL ' . $marker,
		),
		true
	);
	if ( is_wp_error( $template_id ) || ! $template_id ) {
		throw new Exception( 'No se pudo crear la plantilla de prueba.' );
	}
	$GLOBALS['vb_es_created'][] = $template_id;
	update_post_meta( $template_id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	update_post_meta( $template_id, '_velocita_template_kind', 'section' );
	update_post_meta( $template_id, '_velocita_template_category', 'Escala' );
	update_post_meta( $template_id, '_velocita_template_tags', wp_slash( wp_json_encode( array( 'escala', 'test' ) ) ) );

	$templates = velocita_builder_get_templates_data( array( 'search' => $marker, 'per_page' => 10 ) );
	$template  = vb_es_find( $templates, $template_id );
	vb_es_t( 'summary de plantilla sin elements', $template && ! array_key_exists( 'elements', $template ) );
	vb_es_t( 'summary de plantilla marca elementsLoaded=false', $template && false === ( $template['elementsLoaded'] ?? null ) );
	vb_es_t( 'summary de plantilla incluye elementCount', $template && 3 === ( $template['elementCount'] ?? -1 ) );

	$detail = velocita_builder_get_template_detail( $template_id );
	vb_es_t( 'detalle de plantilla carga elements', $detail && 3 === velocita_builder_count_elements( $detail['elements'] ?? array() ) );
	vb_es_t( 'detalle marca elementsLoaded=true', $detail && true === ( $detail['elementsLoaded'] ?? null ) );

	$tpl_ajax = vb_es_ajax( 'velocita_builder_ajax_list_templates', array( 'detail' => '1', 'id' => (string) $template_id ) );
	vb_es_t( 'AJAX detail devuelve la plantilla', ! empty( $tpl_ajax['success'] ) && 3 === velocita_builder_count_elements( $tpl_ajax['data']['template']['elements'] ?? array() ) );
	$tpl_list = vb_es_ajax( 'velocita_builder_ajax_list_templates', array( 'search' => $marker, 'per_page' => 10 ) );
	$tpl_summary = vb_es_find( $tpl_list['data']['templates'] ?? array(), $template_id );
	vb_es_t( 'AJAX list devuelve summaries', $tpl_summary && ! array_key_exists( 'elements', $tpl_summary ) && false === ( $tpl_summary['elementsLoaded'] ?? null ) );

} catch ( Throwable $e ) {
	$GLOBALS['vb_es_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );

	foreach ( array_unique( $GLOBALS['vb_es_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $revision ) {
			wp_delete_post_revision( $revision->ID );
		}
		wp_delete_post( $id, true );
	}
}

$fail = count( $GLOBALS['vb_es_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_es_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
