<?php
/**
 * Tests de hardening del MCP de Velocita (Fase 3).
 *
 * Ejecutar solo en un sitio de pruebas:
 *   wp eval-file tests/wp/mcp-security.php --user=<id-admin>
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/mcp-security.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! function_exists( 'wp_get_ability' ) ) {
	WP_CLI::error( 'La Abilities API no esta disponible (requiere WordPress 6.9+).' );
}

$GLOBALS['vb_sec_ok']   = 0;
$GLOBALS['vb_sec_fail'] = array();
$GLOBALS['vb_sec_posts'] = array();

function vb_sec_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_sec_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_sec_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

function vb_sec_exec( $name, $input = null ) {
	$ability = wp_get_ability( $name );
	if ( ! $ability ) {
		return new WP_Error( 'missing_ability', $name );
	}
	return null === $input ? $ability->execute() : $ability->execute( $input );
}

function vb_sec_status( $result ) {
	if ( ! is_wp_error( $result ) ) {
		return 0;
	}
	$data = $result->get_error_data();
	return is_array( $data ) && isset( $data['status'] ) ? (int) $data['status'] : 0;
}

function vb_sec_mcp( $payload = null, $method = 'POST', $body = null ) {
	$request = new WP_REST_Request( $method, '/velocita/v1/mcp' );
	if ( null !== $payload || null !== $body ) {
		$request->set_header( 'Content-Type', 'application/json' );
		$request->set_body( null !== $body ? $body : wp_json_encode( $payload ) );
	}
	return rest_do_request( $request );
}

function vb_sec_mcp_data( $response ) {
	return $response instanceof WP_REST_Response ? $response->get_data() : null;
}

function vb_sec_mcp_status( $response ) {
	return $response instanceof WP_REST_Response ? (int) $response->get_status() : 0;
}

$admin_id = get_current_user_id();
$grant_code = function ( $allcaps ) {
	$allcaps['unfiltered_html'] = true;
	return $allcaps;
};
$deny_code = function ( $allcaps ) {
	$allcaps['unfiltered_html'] = false;
	return $allcaps;
};

try {
	update_option( 'velocita_mcp_enabled', '1', false );
	update_option( 'velocita_mcp_read_only', '0', false );
	update_option( 'velocita_mcp_allow_publish', '0', false );
	$_SERVER['HTTP_AUTHORIZATION'] = 'Basic ' . base64_encode( 'admin:dummy' );
	add_filter( 'velocita_mcp_require_https', '__return_true' );
	do_action( 'wp_abilities_api_categories_init' );
	do_action( 'wp_abilities_api_init' );
	do_action( 'rest_api_init' );

	WP_CLI::log( 'Autenticacion Basic y HTTPS' );
	unset( $_SERVER['HTTP_AUTHORIZATION'], $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] );
	$cookie_only = vb_sec_mcp( array( 'jsonrpc' => '2.0', 'id' => 1, 'method' => 'initialize' ) );
	vb_sec_t( 'sin Authorization 401', 401 === vb_sec_mcp_status( $cookie_only ), (string) vb_sec_mcp_status( $cookie_only ) );
	$_SERVER['HTTP_AUTHORIZATION'] = 'Basic ' . base64_encode( 'admin:dummy' );
	$with_basic = vb_sec_mcp( array( 'jsonrpc' => '2.0', 'id' => 1, 'method' => 'initialize' ) );
	vb_sec_t( 'con Basic dummy 200', 200 === vb_sec_mcp_status( $with_basic ), (string) vb_sec_mcp_status( $with_basic ) );

	add_filter( 'velocita_mcp_require_https', '__return_false' );
	$no_https = vb_sec_mcp( array( 'jsonrpc' => '2.0', 'id' => 2, 'method' => 'initialize' ) );
	$data = vb_sec_mcp_data( $no_https );
	vb_sec_t( 'sin HTTPS 403 https_required', 403 === vb_sec_mcp_status( $no_https ) && isset( $data['error']['data']['code'] ) && 'https_required' === $data['error']['data']['code'] );
	remove_filter( 'velocita_mcp_require_https', '__return_false' );
	add_filter( 'velocita_mcp_require_https', '__return_true' );

	WP_CLI::log( 'Rate limit y payload' );
	$key = velocita_mcp_rate_limit_key( 'read', $admin_id, velocita_builder_client_ip(), (int) floor( time() / 60 ) );
	delete_transient( $key );
	add_filter( 'velocita_mcp_rate_limit_read', function () { return 1; } );
	$first  = vb_sec_mcp( array( 'jsonrpc' => '2.0', 'id' => 3, 'method' => 'tools/call', 'params' => array( 'name' => 'velocita-get-site-info', 'arguments' => new stdClass() ) ) );
	$second = vb_sec_mcp( array( 'jsonrpc' => '2.0', 'id' => 4, 'method' => 'tools/call', 'params' => array( 'name' => 'velocita-get-site-info', 'arguments' => new stdClass() ) ) );
	$data   = vb_sec_mcp_data( $second );
	vb_sec_t( 'rate limit mcp_rate_limited', isset( $data['error']['data']['code'] ) && 'mcp_rate_limited' === $data['error']['data']['code'] && ! empty( $data['error']['data']['retry_after'] ) );
	remove_all_filters( 'velocita_mcp_rate_limit_read' );
	delete_transient( $key );

	$big_body = str_repeat( 'x', ( 2 * 1024 * 1024 ) + 10 );
	$big      = vb_sec_mcp( null, 'POST', $big_body );
	$data     = vb_sec_mcp_data( $big );
	vb_sec_t( 'payload >2MB rechazado', isset( $data['error']['data']['code'] ) && 'mcp_payload_too_large' === $data['error']['data']['code'] );

	WP_CLI::log( 'Tipos de documento' );
	$revision_source = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'VB SEC REV', 'post_content' => 'v1' ) );
	$GLOBALS['vb_sec_posts'][] = $revision_source;
	wp_update_post( array( 'ID' => $revision_source, 'post_content' => 'v2' ) );
	$revision_id = wp_save_post_revision( $revision_source );
	if ( is_wp_error( $revision_id ) || ! $revision_id ) {
		$revision_id = wp_insert_post( array( 'post_type' => 'revision', 'post_status' => 'inherit', 'post_parent' => $revision_source, 'post_title' => 'VB SEC REVISION' ) );
	}
	if ( $revision_id && ! is_wp_error( $revision_id ) ) {
		$rev = vb_sec_exec( 'velocita/get-document', array( 'id' => (int) $revision_id ) );
		vb_sec_t( 'revision rechazada', is_wp_error( $rev ) && 'velocita_mcp_type_not_allowed' === $rev->get_error_code() );
	}
	$attachment = wp_insert_post( array( 'post_type' => 'attachment', 'post_status' => 'inherit', 'post_title' => 'VB SEC ATTACH' ) );
	if ( $attachment && ! is_wp_error( $attachment ) ) {
		$GLOBALS['vb_sec_posts'][] = $attachment;
		$att = vb_sec_exec( 'velocita/get-document', array( 'id' => (int) $attachment ) );
		vb_sec_t( 'attachment rechazado', is_wp_error( $att ) && 'velocita_mcp_type_not_allowed' === $att->get_error_code() );
	}

	WP_CLI::log( 'Codigo y publicacion' );
	add_filter( 'user_has_cap', $deny_code, 10, 1 );
	$blocked = vb_sec_exec( 'velocita/create-document', array(
		'title'    => 'VB SEC CODE BLOCK',
		'elements' => array(
			array( 'id' => 'hb1', 'type' => 'html_block', 'content' => array( 'html' => '<b>x</b>' ), 'style' => array() ),
		),
	) );
	vb_sec_t( 'html_block sin code rechazado', is_wp_error( $blocked ) && 'mcp_code_required' === $blocked->get_error_code() );
	remove_filter( 'user_has_cap', $deny_code, 10 );

	add_filter( 'user_has_cap', $grant_code, 10, 1 );
	$allowed = vb_sec_exec( 'velocita/create-document', array(
		'title'    => 'VB SEC CODE OK',
		'elements' => array(
			array( 'id' => 'hb2', 'type' => 'html_block', 'content' => array( 'html' => '<b>x</b>' ), 'style' => array() ),
		),
	) );
	vb_sec_t( 'html_block con code permitido', ! is_wp_error( $allowed ) && ! empty( $allowed['id'] ) );
	$code_doc = ! is_wp_error( $allowed ) ? (int) $allowed['id'] : 0;
	if ( $code_doc ) {
		$GLOBALS['vb_sec_posts'][] = $code_doc;
	}

	$draft = vb_sec_exec( 'velocita/create-document', array( 'title' => 'VB SEC PUBLISH', 'status' => 'draft' ) );
	$publish_id = ! is_wp_error( $draft ) ? (int) $draft['id'] : 0;
	if ( $publish_id ) {
		$GLOBALS['vb_sec_posts'][] = $publish_id;
		$no_pub = vb_sec_exec( 'velocita/publish-document', array( 'id' => $publish_id, 'status' => 'publish' ) );
		vb_sec_t( 'publish sin allow_publish 403', is_wp_error( $no_pub ) && 403 === vb_sec_status( $no_pub ) );
		update_option( 'velocita_mcp_allow_publish', '1', false );
		$yes_pub = vb_sec_exec( 'velocita/publish-document', array( 'id' => $publish_id, 'status' => 'publish' ) );
		vb_sec_t( 'publish con allow_publish', ! is_wp_error( $yes_pub ) && 'publish' === get_post_status( $publish_id ) );
	}

	WP_CLI::log( 'include_code y confirmaciones' );
	if ( $publish_id ) {
		update_post_meta( $publish_id, '_velocita_page_custom_css', 'body{color:red}' );
		update_post_meta( $publish_id, '_velocita_page_custom_js_head', 'window.x=1;' );
		remove_filter( 'user_has_cap', $grant_code, 10 );
		$safe = vb_sec_exec( 'velocita/get-document', array( 'id' => $publish_id ) );
		vb_sec_t( 'get-document sin code no expone CSS/JS', ! is_wp_error( $safe ) && ! isset( $safe['customCss'] ) && ! empty( $safe['hasCustomCss'] ) && ! empty( $safe['hasCustomJs'] ) );
		add_filter( 'user_has_cap', $grant_code, 10, 1 );
		$full = vb_sec_exec( 'velocita/get-document', array( 'id' => $publish_id, 'include_code' => true ) );
		vb_sec_t( 'get-document include_code con cap', ! is_wp_error( $full ) && isset( $full['customCss'] ) && 'body{color:red}' === $full['customCss'] );
	}

	$replace_doc = vb_sec_exec( 'velocita/create-document', array( 'title' => 'VB SEC REPLACE', 'elements' => array( array( 'id' => 'sec1', 'type' => 'section', 'content' => array(), 'style' => array() ) ) ) );
	$replace_id = ! is_wp_error( $replace_doc ) ? (int) $replace_doc['id'] : 0;
	if ( $replace_id ) {
		$GLOBALS['vb_sec_posts'][] = $replace_id;
		$no_confirm = vb_sec_exec( 'velocita/manage-elements', array( 'document_id' => $replace_id, 'operation' => 'replace', 'elements' => array() ) );
		vb_sec_t( 'replace sin confirm rechazado', is_wp_error( $no_confirm ) && 'velocita_mcp_confirm_required' === $no_confirm->get_error_code() );
	}

	$delete_doc = vb_sec_exec( 'velocita/create-document', array( 'title' => 'VB SEC DELETE' ) );
	$delete_id = ! is_wp_error( $delete_doc ) ? (int) $delete_doc['id'] : 0;
	if ( $delete_id ) {
		$GLOBALS['vb_sec_posts'][] = $delete_id;
		$no_confirm = vb_sec_exec( 'velocita/delete-document', array( 'id' => $delete_id, 'force' => true ) );
		vb_sec_t( 'delete force sin confirm rechazado', is_wp_error( $no_confirm ) && 'velocita_mcp_confirm_required' === $no_confirm->get_error_code() );
		$deleted = vb_sec_exec( 'velocita/delete-document', array( 'id' => $delete_id, 'force' => true, 'confirm' => true ) );
		vb_sec_t( 'delete force con confirm', ! is_wp_error( $deleted ) && ! empty( $deleted['deleted'] ) );
	}

	WP_CLI::log( 'Design system, duplicado' );
	$design_before = get_option( 'velocita_design_system', '' );
	$design = velocita_builder_get_design_system();
	$design['site']['contentWidth'] = '1140px';
	$design_update = vb_sec_exec( 'velocita/update-design-system', array( 'design_system' => $design ) );
	vb_sec_t( 'update-design-system', ! is_wp_error( $design_update ) && ! empty( $design_update['updated']['design_system'] ) );
	if ( '' === $design_before || false === $design_before ) {
		delete_option( 'velocita_design_system' );
	} else {
		update_option( 'velocita_design_system', $design_before, false );
	}

	$source = vb_sec_exec( 'velocita/create-document', array( 'title' => 'VB SEC DUP', 'elements' => array( array( 'id' => 'sec2', 'type' => 'section', 'content' => array(), 'style' => array() ) ) ) );
	$source_id = ! is_wp_error( $source ) ? (int) $source['id'] : 0;
	if ( $source_id ) {
		$GLOBALS['vb_sec_posts'][] = $source_id;
		$dup = vb_sec_exec( 'velocita/duplicate-document', array( 'id' => $source_id ) );
		$dup_id = ! is_wp_error( $dup ) ? (int) $dup['id'] : 0;
		vb_sec_t( 'duplicate-document crea draft', $dup_id > 0 && 'draft' === get_post_status( $dup_id ) );
		if ( $dup_id ) {
			$GLOBALS['vb_sec_posts'][] = $dup_id;
			$del = vb_sec_exec( 'velocita/delete-document', array( 'id' => $dup_id, 'force' => true, 'confirm' => true ) );
			vb_sec_t( 'delete duplicado', ! is_wp_error( $del ) && ! empty( $del['deleted'] ) );
		}
	}

} catch ( Throwable $e ) {
	$GLOBALS['vb_sec_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	remove_filter( 'velocita_mcp_require_https', '__return_true' );
	remove_filter( 'user_has_cap', $grant_code, 10 );
	remove_filter( 'user_has_cap', $deny_code, 10 );
	unset( $_SERVER['HTTP_AUTHORIZATION'], $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] );
	update_option( 'velocita_mcp_enabled', '0', false );
	update_option( 'velocita_mcp_read_only', '1', false );
	update_option( 'velocita_mcp_allow_publish', '0', false );
	foreach ( array_unique( $GLOBALS['vb_sec_posts'] ) as $id ) {
		if ( $id > 0 ) {
			wp_delete_post( $id, true );
		}
	}
	wp_set_current_user( $admin_id );
}

$fail = count( $GLOBALS['vb_sec_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_sec_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
