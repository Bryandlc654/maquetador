<?php
/**
 * Tests de integracion de la Etapa 2A (Element Manager) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/element-manager.php --user=<id-admin>
 *
 * Comprueba el guardado con/sin permiso, la sanitizacion contra tipos
 * registrados, la persistencia, la supresion del HTML en frontend, que un
 * widget activo siga renderizando y que el rol solo afecte a la paleta.
 * Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/element-manager.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Element_Manager_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_Element_Manager_Die(); }; } );

$GLOBALS['vb_em_ok']      = 0;
$GLOBALS['vb_em_fail']    = array();
$GLOBALS['vb_em_created'] = array();

function vb_em_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_em_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_em_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Llama a un handler AJAX con $_POST como lo deja WordPress (con barras). */
function vb_em_ajax( $fn, array $post ) {
	$_POST = $_REQUEST = wp_slash( array_merge(
		array( 'nonce' => wp_create_nonce( 'velocita_builder_action' ) ),
		$post
	) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Element_Manager_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}

function vb_em_fixture( $elements ) {
	$id = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB ELEMENT MANAGER TEST',
	) );
	if ( is_wp_error( $id ) || ! $id ) {
		throw new Exception( 'No se pudo crear la pagina de prueba.' );
	}
	update_post_meta( $id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	$GLOBALS['vb_em_created'][] = $id;
	return $id;
}

function vb_em_reset_rate_limit() {
	delete_transient( 'velocita_rl_save_widget_visibility_' . get_current_user_id() );
}

$admin_id         = get_current_user_id();
$author_id        = 0;
$had_disabled     = null !== get_option( 'velocita_disabled_widgets', null );
$had_roles        = null !== get_option( 'velocita_hidden_widgets_roles', null );
$backup_disabled  = get_option( 'velocita_disabled_widgets', array() );
$backup_roles     = get_option( 'velocita_hidden_widgets_roles', array() );

try {
	update_option( 'velocita_disabled_widgets', array(), false );
	update_option( 'velocita_hidden_widgets_roles', array(), false );

	$elements = array(
		array(
			'id'       => 'sec',
			'type'     => 'section',
			'content'  => array(),
			'style'    => array(),
			'children' => array(
				array( 'id' => 'h', 'type' => 'heading', 'content' => array( 'text' => 'DISABLED HEADING' ), 'style' => array() ),
				array( 'id' => 'p', 'type' => 'paragraph', 'content' => array( 'text' => 'ACTIVE PARAGRAPH' ), 'style' => array() ),
			),
		),
	);
	$pid = vb_em_fixture( $elements );

	WP_CLI::log( 'Guardar con permiso y sanitizar' );
	vb_em_reset_rate_limit();
	$r = vb_em_ajax( 'velocita_builder_ajax_save_widget_visibility', array(
		'disabled'     => wp_json_encode( array( 'heading', 'section', 'unknown_widget_type' ) ),
		'hidden_roles' => wp_json_encode( array(
			'author'        => array( 'paragraph' ),
			'administrator' => array( 'heading' ),
			'ghost_role'    => array( 'heading' ),
		) ),
	) );
	vb_em_t( 'admin guarda el catalogo', ! empty( $r['success'] ), wp_json_encode( $r ) );

	$disabled = get_option( 'velocita_disabled_widgets', array() );
	vb_em_t( 'heading persistido como desactivado', in_array( 'heading', $disabled, true ), wp_json_encode( $disabled ) );
	vb_em_t( 'section estructural no se desactiva', ! in_array( 'section', $disabled, true ), wp_json_encode( $disabled ) );
	vb_em_t( 'tipo desconocido descartado', ! in_array( 'unknown_widget_type', $disabled, true ), wp_json_encode( $disabled ) );

	$roles = get_option( 'velocita_hidden_widgets_roles', array() );
	vb_em_t( 'rol author conserva paragraph', ( $roles['author'] ?? array() ) === array( 'paragraph' ), wp_json_encode( $roles ) );
	vb_em_t( 'rol administrator no se guarda', ! isset( $roles['administrator'] ), wp_json_encode( $roles ) );
	vb_em_t( 'rol inexistente descartado', ! isset( $roles['ghost_role'] ), wp_json_encode( $roles ) );
	vb_em_t( 'helper de frontend conoce heading', velocita_builder_is_widget_disabled( 'heading' ) );
	vb_em_t( 'helper de frontend protege section', ! velocita_builder_is_widget_disabled( 'section' ) );

	WP_CLI::log( 'Render frontend' );
	$html = velocita_builder_render_elements( $elements, $pid );
	vb_em_t( 'widget desactivado no imprime su HTML', false === strpos( $html, 'DISABLED HEADING' ) && false === strpos( $html, 'vb-type-heading' ), $html );
	vb_em_t( 'widget activo sigue renderizando', false !== strpos( $html, 'ACTIVE PARAGRAPH' ) && false !== strpos( $html, 'vb-type-paragraph' ), $html );
	vb_em_t( 'estructura sigue renderizando', false !== strpos( $html, 'vb-type-section' ), $html );
	vb_em_t( 'rol oculto no suprime el frontend', false !== strpos( $html, 'ACTIVE PARAGRAPH' ), $html );

	WP_CLI::log( 'Guardar sin permiso' );
	$author_id = wp_insert_user( array(
		'user_login' => 'vb_element_manager_' . wp_generate_password( 12, false, false ),
		'user_pass'  => wp_generate_password( 20, false ),
		'user_email' => 'vb-element-manager-' . wp_generate_password( 12, false, false ) . '@example.test',
		'role'       => 'author',
	) );
	if ( is_wp_error( $author_id ) ) {
		throw new Exception( 'No se pudo crear el usuario autor: ' . $author_id->get_error_message() );
	}

	wp_set_current_user( $author_id );
	vb_em_reset_rate_limit();
	$r = vb_em_ajax( 'velocita_builder_ajax_save_widget_visibility', array(
		'disabled'     => wp_json_encode( array( 'paragraph' ) ),
		'hidden_roles' => wp_json_encode( array() ),
	) );
	wp_set_current_user( $admin_id );

	vb_em_t( 'autor sin design es rechazado', empty( $r['success'] ), wp_json_encode( $r ) );
	$disabled_after = get_option( 'velocita_disabled_widgets', array() );
	vb_em_t( 'el rechazo no modifica la opcion', $disabled_after === $disabled, wp_json_encode( $disabled_after ) );

	WP_CLI::log( 'Configuracion expuesta' );
	$config = velocita_builder_get_widget_visibility_config();
	vb_em_t( 'config incluye disabled', isset( $config['disabled'] ) && in_array( 'heading', $config['disabled'], true ), wp_json_encode( $config ) );
	vb_em_t( 'config incluye roles y structural', isset( $config['roles'], $config['structural'] ) );
	vb_em_t( 'config no incluye el escaneo de uso', ! isset( $config['usage'] ) && ! isset( $config['counts'] ) );

	vb_em_reset_rate_limit();
	$r = vb_em_ajax( 'velocita_builder_ajax_widget_usage', array() );
	vb_em_t( 'AJAX de uso responde', ! empty( $r['success'] ) && isset( $r['data']['counts'], $r['data']['scanned'], $r['data']['limit'] ), wp_json_encode( $r ) );
	vb_em_t( 'el escaneo respeta el limite de 100', 100 === intval( $r['data']['limit'] ?? 0 ) && intval( $r['data']['scanned'] ?? -1 ) <= 100 );
} catch ( Throwable $e ) {
	$GLOBALS['vb_em_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );

	if ( $had_disabled ) {
		update_option( 'velocita_disabled_widgets', $backup_disabled, false );
	} else {
		delete_option( 'velocita_disabled_widgets' );
	}
	if ( $had_roles ) {
		update_option( 'velocita_hidden_widgets_roles', $backup_roles, false );
	} else {
		delete_option( 'velocita_hidden_widgets_roles' );
	}

	foreach ( array_unique( $GLOBALS['vb_em_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $revision ) {
			wp_delete_post_revision( $revision->ID );
		}
		wp_delete_post( $id, true );
	}

	if ( $author_id > 0 && ! is_wp_error( $author_id ) ) {
		if ( ! function_exists( 'wp_delete_user' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		wp_delete_user( $author_id );
	}

	foreach ( array( $admin_id, $author_id ) as $user_id ) {
		if ( $user_id > 0 && ! is_wp_error( $user_id ) ) {
			delete_transient( 'velocita_rl_save_widget_visibility_' . $user_id );
		}
	}

	WP_CLI::log( sprintf(
		'Limpieza: %d posts temporales, opciones restauradas',
		count( array_unique( $GLOBALS['vb_em_created'] ) )
	) );
}

$fail = count( $GLOBALS['vb_em_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_em_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
