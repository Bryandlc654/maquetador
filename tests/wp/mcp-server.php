<?php
/**
 * Tests del servidor MCP propio de Velocity (Fase 2).
 *
 * Ejecutar solo en un sitio de pruebas:
 *   wp eval-file tests/wp/mcp-server.php --user=<id-admin>
 *
 * Prueba JSON-RPC sobre /velocity/v1/mcp, autenticacion, read-only, tool
 * desconocida, ping, metodo desconocido, JSON invalido y GET/HEAD 405.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/mcp-server.php --user=<admin>\n" );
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

$GLOBALS['vb_ms_ok']   = 0;
$GLOBALS['vb_ms_fail'] = array();

function vb_ms_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_ms_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_ms_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

function vb_ms_request( $method, $payload = null ) {
	$request = new WP_REST_Request( $method, '/velocity/v1/mcp' );
	if ( null !== $payload ) {
		$request->set_header( 'Content-Type', 'application/json' );
		$request->set_body( is_string( $payload ) ? $payload : wp_json_encode( $payload ) );
	}
	return rest_do_request( $request );
}

function vb_ms_data( $response ) {
	return $response instanceof WP_REST_Response ? $response->get_data() : null;
}

function vb_ms_status( $response ) {
	return $response instanceof WP_REST_Response ? (int) $response->get_status() : 0;
}

function vb_ms_header( $response, $name ) {
	if ( ! $response instanceof WP_REST_Response ) {
		return '';
	}
	foreach ( $response->get_headers() as $key => $value ) {
		if ( 0 === strcasecmp( (string) $key, (string) $name ) ) {
			return (string) $value;
		}
	}
	return '';
}

$admin_id = get_current_user_id();
$publish_doc = 0;
$deny_edit   = null;

try {
	delete_transient( 'velocita_mcp_rl_' . $admin_id . '_' . (int) floor( time() / 60 ) );
	update_option( 'velocita_mcp_enabled', '1', false );
	update_option( 'velocita_mcp_read_only', '1', false );
	update_option( 'velocita_mcp_allow_publish', '0', false );
	$_SERVER['HTTP_AUTHORIZATION'] = 'Basic ' . base64_encode( 'admin:dummy' );
	add_filter( 'velocita_mcp_require_https', '__return_true' );

	do_action( 'wp_abilities_api_categories_init' );
	do_action( 'wp_abilities_api_init' );
	do_action( 'rest_api_init' );

	WP_CLI::log( 'initialize' );
	$initialize = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 1,
		'method'  => 'initialize',
		'params'  => array(
			'protocolVersion' => '2025-03-26',
			'capabilities'    => new stdClass(),
			'clientInfo'      => array( 'name' => 'wp-cli', 'version' => '1' ),
		),
	) );
	$data = vb_ms_data( $initialize );
	vb_ms_t( 'initialize 200', 200 === vb_ms_status( $initialize ), (string) vb_ms_status( $initialize ) );
	vb_ms_t( 'protocolVersion aceptada', isset( $data['result']['protocolVersion'] ) && '2025-03-26' === $data['result']['protocolVersion'] );
	vb_ms_t( 'capabilities tools', isset( $data['result']['capabilities']['tools']['listChanged'] ) && false === $data['result']['capabilities']['tools']['listChanged'] );
	vb_ms_t( 'serverInfo', isset( $data['result']['serverInfo']['name'] ) && 'velocity-builder' === $data['result']['serverInfo']['name'] && ! empty( $data['result']['serverInfo']['version'] ) );

	$notification = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'method'  => 'notifications/initialized',
	) );
	vb_ms_t( 'notifications/initialized 202', 202 === vb_ms_status( $notification ) );

	WP_CLI::log( 'tools/list' );
	$list = vb_ms_request( 'POST', array( 'jsonrpc' => '2.0', 'id' => 2, 'method' => 'tools/list' ) );
	$data = vb_ms_data( $list );
	$tools = isset( $data['result']['tools'] ) && is_array( $data['result']['tools'] ) ? $data['result']['tools'] : array();
	vb_ms_t( 'tools/list devuelve 16', 16 === count( $tools ), (string) count( $tools ) );
	$found           = null;
	$widget_schema   = null;
	$validate_schema = null;
	foreach ( $tools as $tool ) {
		if ( isset( $tool['name'] ) && 'velocity-get-site-info' === $tool['name'] ) {
			$found = $tool;
		}
		if ( isset( $tool['name'] ) && 'velocity-get-widget-schema' === $tool['name'] ) {
			$widget_schema = $tool;
		}
		if ( isset( $tool['name'] ) && 'velocity-validate-document' === $tool['name'] ) {
			$validate_schema = $tool;
		}
	}
	vb_ms_t( 'nombre MCP con guiones', null !== $found );
	vb_ms_t( 'inputSchema presente', null !== $found && isset( $found['inputSchema'] ) && is_array( $found['inputSchema'] ) );
	vb_ms_t( 'annotations presente', null !== $found && isset( $found['annotations']['readonly'] ) );
	vb_ms_t( 'tools/list incluye get-widget-schema', null !== $widget_schema );
	vb_ms_t( 'get-widget-schema MCP readonly', null !== $widget_schema && isset( $widget_schema['annotations']['readonly'] ) && true === $widget_schema['annotations']['readonly'] );
	vb_ms_t( 'tools/list incluye validate-document', null !== $validate_schema );
	vb_ms_t( 'validate-document MCP readonly', null !== $validate_schema && isset( $validate_schema['annotations']['readonly'] ) && true === $validate_schema['annotations']['readonly'] );
	vb_ms_t( 'validate-document inputSchema elements', null !== $validate_schema && isset( $validate_schema['inputSchema']['properties']['elements']['type'] ) && 'array' === $validate_schema['inputSchema']['properties']['elements']['type'] );

	WP_CLI::log( 'tools/call' );
	$call = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 3,
		'method'  => 'tools/call',
		'params'  => array( 'name' => 'velocity-get-site-info', 'arguments' => new stdClass() ),
	) );
	$data = vb_ms_data( $call );
	vb_ms_t( 'get-site-info isError false', isset( $data['result']['isError'] ) && false === $data['result']['isError'] );
	vb_ms_t( 'get-site-info datos', isset( $data['result']['structuredContent']['mcp']['enabled'] ) && true === $data['result']['structuredContent']['mcp']['enabled'] );

	$validate = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 32,
		'method'  => 'tools/call',
		'params'  => array(
			'name'      => 'velocity-validate-document',
			'arguments' => array(
				'elements' => array(
					array( 'id' => 'ok-sec', 'type' => 'section', 'content' => array(), 'children' => array(
						array( 'id' => 'ok-h1', 'type' => 'heading', 'content' => array( 'text' => 'Hola' ) ),
					) ),
				),
			),
		),
	) );
	$data = vb_ms_data( $validate );
	vb_ms_t( 'validate-document via MCP', isset( $data['result']['isError'] ) && false === $data['result']['isError'] && true === $data['result']['structuredContent']['valid'] && 2 === (int) $data['result']['structuredContent']['count'] );

	$validate_bad = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 33,
		'method'  => 'tools/call',
		'params'  => array(
			'name'      => 'velocity-validate-document',
			'arguments' => array( 'elements' => 'no-json' ),
		),
	) );
	$data = vb_ms_data( $validate_bad );
	vb_ms_t( 'validate-document input invalido 400', isset( $data['result']['structuredContent']['error']['status'] ) && 400 === (int) $data['result']['structuredContent']['error']['status'] );

	$legacy_endpoint = new WP_REST_Request( 'POST', '/velocita/v1/mcp' );
	$legacy_endpoint->set_header( 'Content-Type', 'application/json' );
	$legacy_endpoint->set_body( wp_json_encode( array( 'jsonrpc' => '2.0', 'id' => 34, 'method' => 'tools/list' ) ) );
	$legacy_list = rest_do_request( $legacy_endpoint );
	$legacy_data = vb_ms_data( $legacy_list );
	vb_ms_t( 'endpoint legacy /velocita/v1/mcp', 200 === vb_ms_status( $legacy_list ) && isset( $legacy_data['result']['tools'] ) && 16 === count( $legacy_data['result']['tools'] ) );

	$legacy = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 31,
		'method'  => 'tools/call',
		'params'  => array( 'name' => 'velocita-get-site-info', 'arguments' => new stdClass() ),
	) );
	$legacy_data = vb_ms_data( $legacy );
	vb_ms_t( 'alias legacy velocita-* sigue funcionando', isset( $legacy_data['result']['isError'] ) && false === $legacy_data['result']['isError'] );

	$legacy_validate = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 35,
		'method'  => 'tools/call',
		'params'  => array(
			'name'      => 'velocita-validate-document',
			'arguments' => array( 'elements' => array( array( 'id' => 'legacy-h', 'type' => 'heading', 'content' => array() ) ) ),
		),
	) );
	$legacy_validate_data = vb_ms_data( $legacy_validate );
	vb_ms_t( 'alias legacy validate-document', isset( $legacy_validate_data['result']['structuredContent']['valid'] ) && true === $legacy_validate_data['result']['structuredContent']['valid'] );

	$bad = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 4,
		'method'  => 'tools/call',
		'params'  => array( 'name' => 'velocity-no-existe', 'arguments' => new stdClass() ),
	) );
	$data = vb_ms_data( $bad );
	vb_ms_t( 'tool invalida devuelve isError', isset( $data['result']['isError'] ) && true === $data['result']['isError'] );

	wp_set_current_user( 0 );
	$anon = vb_ms_request( 'POST', array( 'jsonrpc' => '2.0', 'id' => 5, 'method' => 'initialize' ) );
	vb_ms_t( 'anonimo 401', 401 === vb_ms_status( $anon ), (string) vb_ms_status( $anon ) );
	vb_ms_t( 'WWW-Authenticate Basic', false !== stripos( vb_ms_header( $anon, 'WWW-Authenticate' ), 'Basic realm="Velocity Builder MCP"' ) );
	wp_set_current_user( $admin_id );

	update_option( 'velocita_mcp_read_only', '1', false );
	$readonly = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 6,
		'method'  => 'tools/call',
		'params'  => array( 'name' => 'velocity-create-document', 'arguments' => array( 'title' => 'Bloqueado' ) ),
	) );
	$data = vb_ms_data( $readonly );
	vb_ms_t( 'read-only bloquea create', isset( $data['result']['isError'] ) && true === $data['result']['isError'] );
	vb_ms_t( 'read-only status 403', isset( $data['result']['structuredContent']['error']['status'] ) && 403 === (int) $data['result']['structuredContent']['error']['status'], wp_json_encode( $data['result']['structuredContent'] ?? array() ) );
	vb_ms_t( 'read-only code mcp_read_only', isset( $data['result']['structuredContent']['error']['code'] ) && 'mcp_read_only' === $data['result']['structuredContent']['error']['code'] );
	vb_ms_t( 'read-only legacy_code', isset( $data['result']['structuredContent']['error']['legacy_code'] ) && 'velocita_mcp_read_only' === $data['result']['structuredContent']['error']['legacy_code'] );

	update_option( 'velocita_mcp_read_only', '0', false );
	update_option( 'velocita_mcp_allow_publish', '0', false );
	$publish_doc = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'VB MS PUBLISH' ) );
	$publish = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 61,
		'method'  => 'tools/call',
		'params'  => array( 'name' => 'velocity-publish-document', 'arguments' => array( 'id' => (int) $publish_doc, 'status' => 'publish' ) ),
	) );
	$data = vb_ms_data( $publish );
	vb_ms_t( 'publish desactivado mcp_publish_disabled', isset( $data['result']['structuredContent']['error']['code'] ) && 'mcp_publish_disabled' === $data['result']['structuredContent']['error']['code'] && 403 === (int) $data['result']['structuredContent']['error']['status'] );
	vb_ms_t( 'publish desactivado legacy_code', isset( $data['result']['structuredContent']['error']['legacy_code'] ) && 'velocita_mcp_forbidden_publish' === $data['result']['structuredContent']['error']['legacy_code'] );

	$deny_edit = function ( $allcaps ) {
		$allcaps['edit_posts'] = false;
		return $allcaps;
	};
	add_filter( 'user_has_cap', $deny_edit, 10, 1 );
	$denied = vb_ms_request( 'POST', array(
		'jsonrpc' => '2.0',
		'id'      => 62,
		'method'  => 'tools/call',
		'params'  => array( 'name' => 'velocity-create-document', 'arguments' => array( 'title' => 'Sin permiso' ) ),
	) );
	$data = vb_ms_data( $denied );
	vb_ms_t( 'sin capability permission_denied', isset( $data['result']['structuredContent']['error']['code'] ) && 'permission_denied' === $data['result']['structuredContent']['error']['code'] && 403 === (int) $data['result']['structuredContent']['error']['status'] );
	remove_filter( 'user_has_cap', $deny_edit, 10 );
	$deny_edit = null;

	$ping = vb_ms_request( 'POST', array( 'jsonrpc' => '2.0', 'id' => 7, 'method' => 'ping' ) );
	$data = vb_ms_data( $ping );
	vb_ms_t( 'ping devuelve objeto vacio', isset( $data['result'] ) && empty( (array) $data['result'] ) );

	$unknown = vb_ms_request( 'POST', array( 'jsonrpc' => '2.0', 'id' => 8, 'method' => 'metodo/inexistente' ) );
	$data = vb_ms_data( $unknown );
	vb_ms_t( 'metodo desconocido -32601', isset( $data['error']['code'] ) && -32601 === $data['error']['code'] );

	$invalid_request = new WP_REST_Request( 'POST', '/velocity/v1/mcp' );
	$invalid_request->set_header( 'Content-Type', 'application/json' );
	$invalid_request->set_body( '{"jsonrpc":"2.0",' );
	$invalid = rest_do_request( $invalid_request );
	$data = vb_ms_data( $invalid );
	vb_ms_t( 'JSON invalido -32700', isset( $data['error']['code'] ) && -32700 === $data['error']['code'], is_wp_error( $invalid ) ? $invalid->get_error_message() : '' );

	$get = vb_ms_request( 'GET' );
	vb_ms_t( 'GET devuelve 405', 405 === vb_ms_status( $get ), (string) vb_ms_status( $get ) );
	vb_ms_t( 'Allow POST', false !== stripos( vb_ms_header( $get, 'Allow' ), 'POST' ) );

	update_option( 'velocita_mcp_enabled', '0', false );
	$disabled = vb_ms_request( 'POST', array( 'jsonrpc' => '2.0', 'id' => 9, 'method' => 'initialize' ) );
	$data = vb_ms_data( $disabled );
	vb_ms_t( 'MCP disabled 403', 403 === vb_ms_status( $disabled ) && isset( $data['error']['data']['code'] ) && 'mcp_disabled' === $data['error']['data']['code'] );

} catch ( Throwable $e ) {
	$GLOBALS['vb_ms_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	if ( null !== $deny_edit ) {
		remove_filter( 'user_has_cap', $deny_edit, 10 );
	}
	if ( $publish_doc > 0 ) {
		wp_delete_post( $publish_doc, true );
	}
	update_option( 'velocita_mcp_enabled', '0', false );
	update_option( 'velocita_mcp_read_only', '1', false );
	update_option( 'velocita_mcp_allow_publish', '0', false );
	remove_filter( 'velocita_mcp_require_https', '__return_true' );
	unset( $_SERVER['HTTP_AUTHORIZATION'] );
	delete_transient( 'velocita_mcp_rl_' . $admin_id . '_' . (int) floor( time() / 60 ) );
	delete_transient( 'velocita_mcp_app_password_' . $admin_id );
	wp_set_current_user( $admin_id );
}

$fail = count( $GLOBALS['vb_ms_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_ms_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
