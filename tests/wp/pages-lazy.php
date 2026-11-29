<?php
/**
 * Tests de integracion de la carga perezosa de paginas (1.3) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/pages-lazy.php --user=<id-admin>
 *
 * Comprueba que el summary no lleva elements/SEO/codigo, que el detalle REST
 * y AJAX exige permiso y devuelve la pagina completa, y que el listado no
 * incluye paginas que el usuario no puede editar.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/pages-lazy.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

// Los handlers AJAX usan wp_send_json -> wp_die. En WP-CLI se marca DOING_AJAX
// para que se aplique wp_die_ajax_handler y el test pueda capturar la salida.
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

$GLOBALS['vb_pl_ok']      = 0;
$GLOBALS['vb_pl_fail']    = array();
$GLOBALS['vb_pl_created'] = array();
$GLOBALS['vb_pl_users']   = array();

function vb_pl_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_pl_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_pl_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

class VB_PL_Die extends Exception {}

// En WP-CLI `wp_send_json` termina con wp_die (no lanza). Se intercepta el
// handler CLI para poder capturar la respuesta y seguir con el test.
$vb_pl_die_handler = function () {
	throw new VB_PL_Die();
};
add_filter( 'wp_die_ajax_handler', function () use ( $vb_pl_die_handler ) {
	return $vb_pl_die_handler;
} );
add_filter( 'wp_die_cli_handler', function () use ( $vb_pl_die_handler ) {
	return $vb_pl_die_handler;
} );
add_filter( 'wp_die_handler', function () use ( $vb_pl_die_handler ) {
	return $vb_pl_die_handler;
} );

function vb_pl_ajax( $fn, array $post = array() ) {
	$_POST = $_REQUEST = wp_slash( array_merge(
		array( 'nonce' => wp_create_nonce( 'velocita_builder_action' ) ),
		$post
	) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_PL_Die $e ) {
		// wp_send_json_* termina con wp_die.
	}
	return json_decode( (string) ob_get_clean(), true );
}

function vb_pl_find( array $pages, $id ) {
	foreach ( $pages as $page ) {
		if ( isset( $page['id'] ) && (string) $page['id'] === (string) $id ) {
			return $page;
		}
	}
	return null;
}

$admin_id = get_current_user_id();
$page_id  = 0;
$other_id = 0;

try {
	// Pagina con 4 elementos (2 secciones + 2 hijos), SEO y codigo.
	$elements = array(
		array(
			'id'      => 'sec-1',
			'type'    => 'section',
			'content' => array(),
			'style'   => array(),
			'children'=> array(
				array( 'id' => 'h-1', 'type' => 'heading', 'content' => array( 'text' => 'Hola' ), 'style' => array() ),
			),
		),
		array( 'id' => 'p-1', 'type' => 'paragraph', 'content' => array( 'text' => str_repeat( 'Texto largo para medir payload. ', 40 ) ), 'style' => array() ),
		array( 'id' => 'p-2', 'type' => 'paragraph', 'content' => array( 'text' => 'Ultimo parrafo' ), 'style' => array() ),
	);

	$page_id = wp_insert_post( array(
		'post_type'    => 'page',
		'post_status'  => 'draft',
		'post_title'   => 'VB PAGES LAZY',
		'post_name'    => 'vb-pages-lazy-' . strtolower( wp_generate_password( 5, false, false ) ),
		'post_content' => '',
	), true );
	if ( is_wp_error( $page_id ) || ! $page_id ) {
		throw new Exception( 'No se pudo crear la pagina de prueba.' );
	}
	$GLOBALS['vb_pl_created'][] = $page_id;
	update_post_meta( $page_id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	update_post_meta( $page_id, '_velocita_page_custom_css', 'body{color:red}' );
	update_post_meta( $page_id, '_velocita_page_custom_js_head', 'window.vbLazy=1;' );
	update_post_meta( $page_id, '_velocita_seo_title', 'SEO lazy' );
	update_post_meta( $page_id, '_velocita_seo_description', 'Descripcion lazy' );

	$other_id = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB PAGES AJENA',
		'post_name'   => 'vb-pages-ajena-' . strtolower( wp_generate_password( 5, false, false ) ),
	), true );
	if ( ! is_wp_error( $other_id ) && $other_id ) {
		$GLOBALS['vb_pl_created'][] = $other_id;
	}

	WP_CLI::log( 'Summary ligero' );
	vb_pl_t( 'recuento de elementos cacheado', 4 === velocita_builder_get_element_count_for_post( $page_id ) );
	$summary = velocita_builder_get_saved_pages_summary();
	$entry   = vb_pl_find( $summary, $page_id );
	vb_pl_t( 'la pagina aparece en el summary', ! empty( $entry ) );
	if ( $entry ) {
		vb_pl_t( 'summary sin elements', ! array_key_exists( 'elements', $entry ) );
		vb_pl_t( 'summary sin SEO', ! array_key_exists( 'seoTitle', $entry ) && ! array_key_exists( 'seoDescription', $entry ) );
		vb_pl_t( 'summary sin codigo', ! array_key_exists( 'customCss', $entry ) && ! array_key_exists( 'customJsHead', $entry ) );
		vb_pl_t( 'summary con elementCount', 4 === ( $entry['elementCount'] ?? -1 ) );
		vb_pl_t( 'summary con modified', ! empty( $entry['modified'] ) );
	}
	$summary_json = (string) wp_json_encode( $summary );
	foreach ( array( 'elements', 'seoTitle', 'seoDescription', 'customCss', 'customJsHead' ) as $forbidden ) {
		vb_pl_t( "payload sin $forbidden", false === strpos( $summary_json, '"' . $forbidden . '"' ) );
	}
	$full = velocita_builder_get_saved_pages_data( true );
	$full_entry = vb_pl_find( $full, $page_id );
	$full_json  = (string) wp_json_encode( $full );
	WP_CLI::log( sprintf( 'Payload: summary %d bytes / full %d bytes', strlen( $summary_json ), strlen( $full_json ) ) );
	vb_pl_t( 'full conserva elements', ! empty( $full_entry ) && 4 === velocita_builder_count_elements( $full_entry['elements'] ) );
	vb_pl_t( 'summary menor que full', strlen( $summary_json ) < strlen( $full_json ) );

	WP_CLI::log( 'List y detalle AJAX' );
	$list = vb_pl_ajax( 'velocita_builder_ajax_list_pages' );
	vb_pl_t( 'list_pages devuelve summary', ! empty( $list['success'] ) && ! empty( $list['data']['pages'] ) );
	$list_entry = vb_pl_find( $list['data']['pages'] ?? array(), $page_id );
	vb_pl_t( 'list_pages sin elements', $list_entry && ! array_key_exists( 'elements', $list_entry ) );
	$list_full = vb_pl_ajax( 'velocita_builder_ajax_list_pages', array( 'full' => '1' ) );
	$full_list_entry = vb_pl_find( $list_full['data']['pages'] ?? array(), $page_id );
	vb_pl_t( 'list_pages full=1 conserva elements', $full_list_entry && 4 === velocita_builder_count_elements( $full_list_entry['elements'] ) );
	$detail = vb_pl_ajax( 'velocita_builder_ajax_get_page', array( 'post_id' => (string) $page_id ) );
	vb_pl_t( 'ajax_get_page devuelve detalle', ! empty( $detail['success'] ) && 4 === velocita_builder_count_elements( $detail['data']['page']['elements'] ?? array() ) );
	vb_pl_t( 'ajax_get_page incluye SEO/codigo', 'SEO lazy' === ( $detail['data']['page']['seoTitle'] ?? '' ) && 'body{color:red}' === ( $detail['data']['page']['customCss'] ?? '' ) );

	WP_CLI::log( 'REST con permisos' );
	$request = new WP_REST_Request( 'GET', '/velocita/v1/page/' . $page_id );
	$response = rest_do_request( $request );
	$data = $response->get_data();
	vb_pl_t( 'REST admin 200', 200 === $response->get_status(), (string) $response->get_status() );
	vb_pl_t( 'REST devuelve detalle', is_array( $data ) && 4 === velocita_builder_count_elements( $data['elements'] ?? array() ) && 'SEO lazy' === ( $data['seoTitle'] ?? '' ) );

	$sub_id = wp_insert_user( array(
		'user_login' => 'vb_pl_sub_' . strtolower( wp_generate_password( 6, false, false ) ),
		'user_pass'  => wp_generate_password( 20, true, true ),
		'role'       => 'subscriber',
	) );
	if ( ! is_wp_error( $sub_id ) && $sub_id ) {
		$GLOBALS['vb_pl_users'][] = $sub_id;
		wp_set_current_user( $sub_id );
		$sub_response = rest_do_request( new WP_REST_Request( 'GET', '/velocita/v1/page/' . $page_id ) );
		$sub_status   = $sub_response->get_status();
		vb_pl_t( 'REST sin permiso 401/403', in_array( $sub_status, array( 401, 403 ), true ), (string) $sub_status );
		$sub_ajax = vb_pl_ajax( 'velocita_builder_ajax_get_page', array( 'post_id' => (string) $page_id ) );
		vb_pl_t( 'AJAX sin permiso rechazado', empty( $sub_ajax['success'] ) );
		wp_set_current_user( $admin_id );
	}

	WP_CLI::log( 'Listado sin paginas ajenas' );
	$author_id = wp_insert_user( array(
		'user_login' => 'vb_pl_author_' . strtolower( wp_generate_password( 6, false, false ) ),
		'user_pass'  => wp_generate_password( 20, true, true ),
		'role'       => 'author',
	) );
	if ( ! is_wp_error( $author_id ) && $author_id ) {
		$GLOBALS['vb_pl_users'][] = $author_id;
		wp_set_current_user( $author_id );
		$author_summary = velocita_builder_get_saved_pages_summary();
		vb_pl_t( 'summary filtra paginas sin edit_post', null === vb_pl_find( $author_summary, $page_id ) && null === vb_pl_find( $author_summary, $other_id ) );
		$author_list = vb_pl_ajax( 'velocita_builder_ajax_list_pages' );
		vb_pl_t( 'list AJAX filtra paginas ajenas', ! empty( $author_list['success'] ) && null === vb_pl_find( $author_list['data']['pages'] ?? array(), $page_id ) );
		wp_set_current_user( $admin_id );
	}

} catch ( Throwable $e ) {
	$GLOBALS['vb_pl_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );

	foreach ( array_unique( $GLOBALS['vb_pl_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $revision ) {
			wp_delete_post_revision( $revision->ID );
		}
		wp_delete_post( $id, true );
	}

	if ( ! function_exists( 'wp_delete_user' ) ) {
		require_once ABSPATH . 'wp-admin/includes/user.php';
	}
	foreach ( array_unique( $GLOBALS['vb_pl_users'] ) as $user_id ) {
		if ( $user_id > 0 && $user_id !== $admin_id ) {
			wp_delete_user( $user_id );
		}
	}
}

$fail = count( $GLOBALS['vb_pl_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_pl_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
