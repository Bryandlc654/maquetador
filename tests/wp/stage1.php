<?php
/**
 * Tests de regresion de la Etapa 1 (Bloque A: guardado/autosave, Bloque B:
 * popups y redirects de formularios) dentro de un WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/stage1.php --user=<id-admin>
 *
 * Comprueba que un payload invalido o ausente NUNCA vacia los elementos
 * existentes, que el autosave AJAX/REST responde error, que un popup exige el
 * permiso templates y que el redirect de formularios bloquea //evil.com.
 * Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/stage1.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Stage1_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_Stage1_Die(); }; } );
add_filter( 'pre_wp_mail', '__return_true' );

$GLOBALS['vb_s1_ok']      = 0;
$GLOBALS['vb_s1_fail']    = array();
$GLOBALS['vb_s1_created'] = array();
$GLOBALS['vb_s1_permissions_touched'] = false;
$GLOBALS['vb_s1_permissions_backup']  = null;
$admin_id                 = get_current_user_id();
$author_id                = 0;
$form_page                = 0;
$form_id                  = '';

function vb_s1_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_s1_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_s1_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}
/** Llama a un handler AJAX con $_POST como lo deja WordPress (con barras). */
function vb_s1_ajax( $fn, array $post, $nonce_action = 'velocita_builder_action', $nonce_field = 'nonce' ) {
	$_POST = $_REQUEST = wp_slash( array_merge( array( $nonce_field => wp_create_nonce( $nonce_action ) ), $post ) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Stage1_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}
function vb_s1_els( $id ) {
	return velocita_builder_decode_json_value( get_post_meta( $id, '_velocita_elements_json', true ) );
}
function vb_s1_fixture( $type, $status, $title, $elements, $author = 0 ) {
	$args = array( 'post_type' => $type, 'post_status' => $status, 'post_title' => $title );
	if ( $author > 0 ) {
		$args['post_author'] = $author;
	}
	$id = wp_insert_post( $args );
	if ( is_wp_error( $id ) || ! $id ) {
		throw new Exception( 'No se pudo crear el fixture ' . $type . ': ' . ( is_wp_error( $id ) ? $id->get_error_message() : 'id 0' ) );
	}
	update_post_meta( $id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	$GLOBALS['vb_s1_created'][] = $id;
	return $id;
}
function vb_s1_reset_auth_limits() {
	foreach ( array( 'save_page', 'autosave', 'rest_autosave', 'delete_page', 'list_pages', 'duplicate_page' ) as $action ) {
		delete_transient( 'velocita_rl_' . $action . '_' . get_current_user_id() );
	}
}
function vb_s1_reset_form_limit() {
	delete_transient( 'velocita_form_rl_' . md5( velocita_builder_client_ip() ) );
}

global $wpdb;
$audit_table = velocita_builder_audit_table();
$audit_max   = 0;
if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $audit_table ) ) ) === $audit_table ) {
	$audit_max = (int) $wpdb->get_var( "SELECT MAX(id) FROM {$audit_table}" );
}

try {
	WP_CLI::log( 'Guardado: payload invalido no vacia la pagina' );
	vb_s1_reset_auth_limits();
	$initial = array(
		array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Original' ), 'style' => array() ),
		array( 'id' => 's1', 'type' => 'section', 'content' => array(), 'style' => array(), 'children' => array() ),
	);
	$pid    = vb_s1_fixture( 'page', 'draft', 'VB STAGE1 GUARDADO', $initial );
	$before = vb_s1_els( $pid );

	foreach ( array( '{"a":' => 'JSON roto', '{"id":"x"}' => 'objeto JSON', '"texto"' => 'escalar' ) as $bad => $label ) {
		$r = vb_s1_ajax( 'velocita_builder_ajax_save_page', array( 'post_id' => (string) $pid, 'title' => 'VB STAGE1 GUARDADO', 'status' => 'draft', 'elements' => $bad ) );
		vb_s1_t( "save_page rechaza $label", empty( $r['success'] ), wp_json_encode( $r ) );
		vb_s1_t( "save_page conserva elementos tras $label", vb_s1_els( $pid ) === $before );
	}

	$r = vb_s1_ajax( 'velocita_builder_ajax_save_page', array( 'post_id' => (string) $pid, 'title' => 'VB STAGE1 GUARDADO', 'status' => 'draft' ) );
	vb_s1_t( 'save_page sin elements responde error', empty( $r['success'] ) && false !== strpos( $r['data']['message'] ?? '', 'Faltan' ), wp_json_encode( $r ) );
	vb_s1_t( 'save_page sin elements conserva elementos', vb_s1_els( $pid ) === $before );

	$r = vb_s1_ajax( 'velocita_builder_ajax_autosave', array( 'post_id' => (string) $pid, 'elements' => '{"a":' ) );
	vb_s1_t( 'autosave invalido responde error', empty( $r['success'] ), wp_json_encode( $r ) );
	vb_s1_t( 'autosave invalido conserva elementos', vb_s1_els( $pid ) === $before );

	WP_CLI::log( 'REST autosave invalido' );
	$req = new WP_REST_Request( 'POST', '/velocita/v1/page/' . $pid );
	$req->set_header( 'Content-Type', 'application/json' );
	$req->set_body( wp_json_encode( array( 'elements' => '{"a":' ) ) );
	$res = rest_do_request( $req );
	vb_s1_t( 'REST autosave invalido devuelve 400', 400 === $res->get_status(), 'status ' . $res->get_status() );
	$res_data = $res->get_data();
	$res_code = is_wp_error( $res_data ) ? $res_data->get_error_code() : ( is_array( $res_data ) ? ( $res_data['code'] ?? '' ) : '' );
	vb_s1_t( 'REST autosave invalido es invalid_json', 'invalid_json' === $res_code, 'code ' . $res_code );
	vb_s1_t( 'REST autosave invalido conserva elementos', vb_s1_els( $pid ) === $before );

	$req = new WP_REST_Request( 'POST', '/velocita/v1/page/' . $pid );
	$req->set_header( 'Content-Type', 'application/json' );
	$req->set_body( wp_json_encode( array( 'title' => 'sin elementos' ) ) );
	$res = rest_do_request( $req );
	vb_s1_t( 'REST autosave sin elements devuelve 400', 400 === $res->get_status(), 'status ' . $res->get_status() );
	vb_s1_t( 'REST autosave sin elements conserva elementos', vb_s1_els( $pid ) === $before );

	WP_CLI::log( 'Popups: permiso templates' );
	$author_id = wp_insert_user( array(
		'user_login' => 'vb_stage1_author_' . wp_generate_password( 12, false, false ),
		'user_pass'  => wp_generate_password( 20, false ),
		'user_email' => 'vb-stage1-' . wp_generate_password( 12, false, false ) . '@example.test',
		'role'       => 'author',
	) );
	if ( is_wp_error( $author_id ) ) {
		throw new Exception( 'No se pudo crear el usuario autor: ' . $author_id->get_error_message() );
	}

	$popup_elements = array( array( 'id' => 'p1', 'type' => 'heading', 'content' => array( 'text' => 'Popup original' ), 'style' => array() ) );
	$popup_id       = vb_s1_fixture( 'velocita_popup', 'draft', 'VB STAGE1 POPUP', $popup_elements, $author_id );
	$popup_before   = vb_s1_els( $popup_id );

	wp_set_current_user( $author_id );
	vb_s1_reset_auth_limits();
	$permissions_cache_backup = $GLOBALS['velocita_role_permissions_cache'] ?? null;
	$GLOBALS['vb_s1_permissions_backup']  = $permissions_cache_backup;
	$GLOBALS['vb_s1_permissions_touched'] = true;
	$GLOBALS['velocita_role_permissions_cache'] = array(
		'author' => array(
			'builder'   => true,
			'design'    => false,
			'advanced'  => false,
			'code'      => false,
			'templates' => false,
			'export'    => false,
			'import'    => false,
		),
	);

	$r = vb_s1_ajax( 'velocita_builder_ajax_save_page', array(
		'post_id'   => '',
		'title'     => 'VB STAGE1 POPUP NUEVO',
		'status'    => 'draft',
		'post_type' => 'velocita_popup',
		'elements'  => '[]',
	) );
	vb_s1_t( 'popup: crear sin permiso templates falla', empty( $r['success'] ) && false !== stripos( $r['data']['message'] ?? '', 'popup' ), wp_json_encode( $r ) );
	vb_s1_t( 'popup: crear sin permiso no devuelve post_id', empty( $r['data']['post_id'] ?? '' ) );

	$r = vb_s1_ajax( 'velocita_builder_ajax_save_page', array(
		'post_id'  => (string) $popup_id,
		'title'    => 'VB STAGE1 POPUP',
		'status'   => 'draft',
		'elements' => wp_json_encode( array( array( 'id' => 'p1', 'type' => 'heading', 'content' => array( 'text' => 'Secuestrado' ), 'style' => array() ) ) ),
	) );
	vb_s1_t( 'popup: guardar sin permiso templates falla', empty( $r['success'] ) && false !== stripos( $r['data']['message'] ?? '', 'popup' ), wp_json_encode( $r ) );
	vb_s1_t( 'popup: elementos intactos tras intento sin permiso', vb_s1_els( $popup_id ) === $popup_before );

	wp_set_current_user( $admin_id );
	if ( null === $permissions_cache_backup ) {
		unset( $GLOBALS['velocita_role_permissions_cache'] );
	} else {
		$GLOBALS['velocita_role_permissions_cache'] = $permissions_cache_backup;
	}
	$GLOBALS['vb_s1_permissions_touched'] = false;

	WP_CLI::log( 'Formularios: redirect seguro' );
	vb_s1_reset_auth_limits();
	$form_id      = 'form-stage1';
	$form_content = array(
		'text'          => 'Formulario Stage 1',
		'emailTo'       => 'stage1@example.test',
		'formRecaptcha' => false,
		'formFields'    => array(
			array( 'id' => 'f1', 'type' => 'text', 'label' => 'Nombre', 'name' => 'nombre', 'required' => true, 'width' => '100', 'step' => 1 ),
		),
	);
	$form_page = vb_s1_fixture( 'page', 'publish', 'VB STAGE1 FORMULARIO', array(
		array( 'id' => $form_id, 'type' => 'form', 'content' => $form_content + array( 'redirectUrl' => '//evil.com' ), 'style' => array() ),
	) );

	wp_set_current_user( 0 );
	$cases = array(
		'//evil.com' => '',
		'/gracias'   => '/gracias',
	);
	foreach ( $cases as $redirect_url => $expected ) {
		$content = $form_content + array( 'redirectUrl' => $redirect_url );
		update_post_meta( $form_page, '_velocita_elements_json', wp_slash( wp_json_encode( array(
			array( 'id' => $form_id, 'type' => 'form', 'content' => $content, 'style' => array() ),
		) ) ) );
		vb_s1_reset_form_limit();
		$r = vb_s1_ajax( 'velocita_builder_submit_form', array(
			'vb_element_id' => $form_id,
			'vb_post_id'    => (string) $form_page,
			'vb_field_nombre' => 'Prueba',
		), 'velocita_form_action', 'vb_form_nonce' );
		vb_s1_t( "formulario acepta envio con redirect $redirect_url", ! empty( $r['success'] ), wp_json_encode( $r ) );
		vb_s1_t( "formulario redirect $redirect_url -> " . ( '' === $expected ? 'vacio' : $expected ), ( $r['data']['redirect'] ?? 'x' ) === $expected, wp_json_encode( $r['data'] ?? array() ) );
	}
	wp_set_current_user( $admin_id );
} catch ( Throwable $e ) {
	$GLOBALS['vb_s1_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );

	if ( $GLOBALS['vb_s1_permissions_touched'] ) {
		$backup = $GLOBALS['vb_s1_permissions_backup'];
		if ( null === $backup ) {
			unset( $GLOBALS['velocita_role_permissions_cache'] );
		} else {
			$GLOBALS['velocita_role_permissions_cache'] = $backup;
		}
	}

	foreach ( array_unique( $GLOBALS['vb_s1_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $rv ) {
			wp_delete_post_revision( $rv->ID );
		}
		wp_delete_post( $id, true );
	}

	if ( $author_id > 0 && ! is_wp_error( $author_id ) ) {
		if ( ! function_exists( 'wp_delete_user' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		wp_delete_user( $author_id );
	}

	if ( $form_page > 0 ) {
		$table = velocita_builder_submissions_table();
		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) ) === $table ) {
			$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE form_id = %s", $form_id ) );
		}
	}

	if ( $audit_table && $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $audit_table ) ) ) === $audit_table ) {
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$audit_table} WHERE id > %d", $audit_max ) );
	}

	foreach ( array( 'save_page', 'autosave', 'rest_autosave', 'delete_page', 'list_pages', 'duplicate_page' ) as $action ) {
		delete_transient( 'velocita_rl_' . $action . '_' . ( $author_id > 0 ? $author_id : $admin_id ) );
		delete_transient( 'velocita_rl_' . $action . '_' . $admin_id );
	}
	vb_s1_reset_form_limit();

	WP_CLI::log( sprintf(
		'Limpieza: %d posts temporales, %d usuario temporal y submissions/auditoria de la prueba',
		count( array_unique( $GLOBALS['vb_s1_created'] ) ),
		( $author_id > 0 && ! is_wp_error( $author_id ) ) ? 1 : 0
	) );
}

$fail = count( $GLOBALS['vb_s1_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_s1_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
