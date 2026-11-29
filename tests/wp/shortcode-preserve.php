<?php
/**
 * Regresion: un usuario sin `code` no puede introducir/cambiar un shortcode,
 * pero guardar la pagina no debe borrar el shortcode que ya existia.
 *
 * Ejecutar en un WordPress de pruebas:
 *   wp eval-file tests/wp/shortcode-preserve.php --user=<id-admin>
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/shortcode-preserve.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_SC_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () {
	return function () {
		throw new VB_SC_Die();
	};
} );

$GLOBALS['vb_sc_ok']   = 0;
$GLOBALS['vb_sc_fail'] = array();
$created_page = 0;
$created_user = 0;
$admin_id     = get_current_user_id();
$roles_backup = get_option( 'velocita_role_permissions', null );

function vb_sc_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_sc_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_sc_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

function vb_sc_save( $post_id, $elements ) {
	$_POST = $_REQUEST = wp_slash( array(
		'nonce'            => wp_create_nonce( 'velocita_builder_action' ),
		'post_id'          => (string) $post_id,
		'post_type'        => 'post',
		'title'            => 'VB SHORTCODE PRESERVE',
		'slug'             => 'vb-shortcode-preserve',
		'status'           => 'draft',
		'elements'         => wp_json_encode( $elements ),
		'gutenberg_markup' => '',
		'page_layout'      => 'default',
		'hide_title'       => '1',
		'page_template'    => 'default',
	) );
	ob_start();
	try {
		velocita_builder_ajax_save_page();
	} catch ( VB_SC_Die $e ) {
		// wp_send_json_* termina la peticion; el buffer ya tiene el JSON.
	}
	return json_decode( ob_get_clean(), true );
}

function vb_sc_meta( $post_id ) {
	return velocita_builder_decode_json_value( get_post_meta( $post_id, '_velocita_elements_json', true ) );
}

try {
	$created_page = wp_insert_post( array(
		'post_type'   => 'post',
		'post_status' => 'draft',
		'post_title'  => 'VB SHORTCODE PRESERVE',
		'post_author' => $admin_id,
	) );
	$elements = array(
		array(
			'id'      => 'sc-sec',
			'type'    => 'section',
			'content' => array(),
			'style'   => array(),
			'children' => array(
				array(
					'id'      => 'sc-1',
					'type'    => 'shortcode',
					'content' => array( 'shortcode' => '[gallery]' ),
					'style'   => array(),
				),
			),
		),
	);
	update_post_meta( $created_page, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );

	$created_user = wp_insert_user( array(
		'user_login' => 'vb_sc_author_' . wp_rand( 1000, 9999 ),
		'user_pass'  => wp_generate_password( 20 ),
		'user_email' => 'vb-sc-' . wp_rand( 1000, 9999 ) . '@example.com',
		'role'       => 'author',
	) );
	if ( is_wp_error( $created_user ) ) {
		throw new Exception( $created_user->get_error_message() );
	}
	wp_update_post( array( 'ID' => $created_page, 'post_author' => $created_user ) );

	// El autor no tiene builder por defecto en todos los sitios: se concede
	// temporalmente para probar el guardado (sigue sin unfiltered_html).
	$roles = is_array( $roles_backup ) ? $roles_backup : array();
	$roles['author']['builder'] = true;
	update_option( 'velocita_role_permissions', $roles, false );
	unset( $GLOBALS['velocita_role_permissions_cache'] );
	wp_set_current_user( $created_user );

	$r = vb_sc_save( $created_page, $elements );
	vb_sc_t( 'autor sin code guarda la pagina', is_array( $r ) && ! empty( $r['success'] ), wp_json_encode( $r ) );
	$after = vb_sc_meta( $created_page );
	vb_sc_t( 'shortcode existente se conserva', '[gallery]' === ( $after[0]['children'][0]['content']['shortcode'] ?? '' ), wp_json_encode( $after ) );

	$elements[0]['children'][0]['content']['shortcode'] = '[contact-form-7]';
	$r = vb_sc_save( $created_page, $elements );
	$after = vb_sc_meta( $created_page );
	vb_sc_t( 'shortcode nuevo se rechaza', '' === ( $after[0]['children'][0]['content']['shortcode'] ?? 'x' ), wp_json_encode( $after ) );
} catch ( Throwable $e ) {
	$GLOBALS['vb_sc_fail'][] = 'excepcion: ' . $e->getMessage();
} finally {
	wp_set_current_user( $admin_id );
	if ( null === $roles_backup ) {
		delete_option( 'velocita_role_permissions' );
	} else {
		update_option( 'velocita_role_permissions', $roles_backup, false );
	}
	unset( $GLOBALS['velocita_role_permissions_cache'] );
	if ( $created_page ) {
		wp_delete_post( $created_page, true );
	}
	if ( $created_user && ! is_wp_error( $created_user ) ) {
		require_once ABSPATH . 'wp-admin/includes/user.php';
		wp_delete_user( $created_user );
	}
	WP_CLI::log( 'Limpieza: pagina, usuario y permisos temporales restaurados.' );
}

foreach ( $GLOBALS['vb_sc_fail'] as $fail ) {
	WP_CLI::log( 'FAIL ' . $fail );
}
WP_CLI::log( sprintf( 'Resultado: %d OK, %d fallidos', $GLOBALS['vb_sc_ok'], count( $GLOBALS['vb_sc_fail'] ) ) );
if ( ! empty( $GLOBALS['vb_sc_fail'] ) ) {
	WP_CLI::halt( 1 );
}
