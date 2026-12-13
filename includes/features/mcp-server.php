<?php
/**
 * Velocity Builder - features/mcp-server
 *
 * Servidor MCP propio (Fase 2), sobre las abilities nativas de WordPress.
 * Endpoint Streamable HTTP: /wp-json/velocity/v1/mcp (alias legacy: /velocita/v1/mcp).
 *
 * Solo POST JSON-RPC 2.0. No hay SSE ni tokens propios: autenticacion por
 * Application Password de WordPress (Basic, HTTPS).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_mcp_server_protocol_versions() {
	return array( '2025-06-18', '2025-03-26', '2024-11-05' );
}

function velocita_mcp_server_protocol_version( $requested ) {
	$requested = is_string( $requested ) ? trim( $requested ) : '';
	return in_array( $requested, velocita_mcp_server_protocol_versions(), true ) ? $requested : '2025-06-18';
}

/** `velocita/get-site-info` -> `velocity-get-site-info` (nombre publico). */
function velocita_mcp_server_tool_name( $ability_name ) {
	$ability_name = (string) $ability_name;
	if ( 0 !== strpos( $ability_name, 'velocita/' ) ) {
		return '';
	}
	return 'velocity-' . substr( $ability_name, strlen( 'velocita/' ) );
}

/** `velocity-get-site-info` (o alias legacy `velocita-...`) -> `velocita/get-site-info`. */
function velocita_mcp_server_ability_name( $tool_name ) {
	$tool_name = (string) $tool_name;
	if ( 0 === strpos( $tool_name, 'velocity-' ) ) {
		return 'velocita/' . substr( $tool_name, strlen( 'velocity-' ) );
	}
	if ( 0 === strpos( $tool_name, 'velocita-' ) ) {
		return 'velocita/' . substr( $tool_name, strlen( 'velocita-' ) );
	}
	return '';
}

function velocita_mcp_server_jsonrpc_result( $id, $result ) {
	return array(
		'jsonrpc' => '2.0',
		'id'      => $id,
		'result'  => $result,
	);
}

function velocita_mcp_server_jsonrpc_error( $id, $code, $message, $data = null ) {
	$error = array(
		'code'    => (int) $code,
		'message' => (string) $message,
	);
	if ( null !== $data ) {
		$error['data'] = $data;
	}
	return array(
		'jsonrpc' => '2.0',
		'id'      => $id,
		'error'   => $error,
	);
}

function velocita_mcp_server_response( $payload, $status = 200, $headers = array() ) {
	$response = new WP_REST_Response( $payload, (int) $status );
	$response->header( 'Content-Type', 'application/json; charset=utf-8' );
	$response->header( 'Cache-Control', 'no-store' );
	$response->header( 'X-Content-Type-Options', 'nosniff' );
	$response->header( 'Referrer-Policy', 'no-referrer' );
	foreach ( (array) $headers as $name => $value ) {
		$response->header( $name, $value );
	}
	return $response;
}

function velocita_mcp_server_payload_too_large( $body, $limit = 2097152 ) {
	return strlen( (string) $body ) > (int) $limit;
}

/** La peticion debe traer Authorization: Basic; nunca se acepta cookie auth. */
function velocita_mcp_server_has_basic_auth( $server = null ) {
	$server = is_array( $server ) ? $server : $_SERVER;
	$auth   = '';
	if ( isset( $server['HTTP_AUTHORIZATION'] ) ) {
		$auth = (string) $server['HTTP_AUTHORIZATION'];
	} elseif ( isset( $server['REDIRECT_HTTP_AUTHORIZATION'] ) ) {
		$auth = (string) $server['REDIRECT_HTTP_AUTHORIZATION'];
	}
	return 1 === preg_match( '/^\s*Basic\s+\S+/i', $auth );
}

function velocita_mcp_server_https_ok() {
	$ok = is_ssl() || in_array( wp_get_environment_type(), array( 'local', 'development' ), true );
	return (bool) apply_filters( 'velocita_mcp_require_https', $ok );
}

function velocita_mcp_server_response_error( $id, $code, $message, $status = 200, $data = null, $headers = array() ) {
	return velocita_mcp_server_response( velocita_mcp_server_jsonrpc_error( $id, $code, $message, $data ), $status, $headers );
}

function velocita_mcp_server_route_exists() {
	if ( ! function_exists( 'rest_get_server' ) ) {
		return false;
	}
	$server = rest_get_server();
	if ( ! $server || ! method_exists( $server, 'get_routes' ) ) {
		return false;
	}
	foreach ( $server->get_routes() as $route => $handlers ) {
		if ( '/velocity/v1/mcp' === $route || '/velocita/v1/mcp' === $route ) {
			return true;
		}
	}
	return false;
}

function velocita_mcp_server_is_route( $request ) {
	$route = untrailingslashit( (string) $request->get_route() );
	return '/velocity/v1/mcp' === $route || '/velocita/v1/mcp' === $route;
}

/** Abilities velocita/* expuestas como tools. */
function velocita_mcp_server_public_abilities() {
	$out = array();
	if ( ! function_exists( 'wp_get_abilities' ) ) {
		return $out;
	}
	foreach ( wp_get_abilities() as $key => $ability ) {
		if ( ! is_object( $ability ) || ! method_exists( $ability, 'get_name' ) ) {
			continue;
		}
		$name = (string) $ability->get_name();
		if ( 0 !== strpos( $name, 'velocita/' ) ) {
			continue;
		}
		$meta = method_exists( $ability, 'get_meta' ) ? $ability->get_meta() : array();
		if ( empty( $meta['mcp']['public'] ) ) {
			continue;
		}
		$out[ $name ] = $ability;
	}
	return $out;
}

function velocita_mcp_server_tools_list() {
	$tools = array();
	foreach ( velocita_mcp_server_public_abilities() as $name => $ability ) {
		$schema = method_exists( $ability, 'get_input_schema' ) ? $ability->get_input_schema() : null;
		if ( ! is_array( $schema ) || empty( $schema ) ) {
			$schema = array(
				'type'       => 'object',
				'properties' => new stdClass(),
			);
		}
		$meta        = method_exists( $ability, 'get_meta' ) ? $ability->get_meta() : array();
		$annotations = isset( $meta['annotations'] ) && is_array( $meta['annotations'] ) ? $meta['annotations'] : array();
		$tools[]     = array(
			'name'        => velocita_mcp_server_tool_name( $name ),
			'description' => method_exists( $ability, 'get_description' ) ? (string) $ability->get_description() : '',
			'inputSchema' => $schema,
			'annotations' => array(
				'readonly'    => ! empty( $annotations['readonly'] ),
				'idempotent'  => ! empty( $annotations['idempotent'] ),
				'destructive' => ! empty( $annotations['destructive'] ),
			),
		);
	}
	usort( $tools, function ( $a, $b ) {
		return strcmp( $a['name'], $b['name'] );
	} );
	return array( 'tools' => $tools );
}

function velocita_mcp_server_tool_error( $code, $message, $status = 500, $legacy_code = '' ) {
	$error = array(
		'code'    => (string) $code,
		'message' => (string) $message,
		'status'  => (int) $status,
	);
	if ( '' !== (string) $legacy_code && (string) $legacy_code !== (string) $code ) {
		$error['legacy_code'] = (string) $legacy_code;
	}
	return array(
		'content'           => array(
			array(
				'type' => 'text',
				'text' => (string) wp_json_encode( array( 'error' => $error ), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ),
			),
		),
		'structuredContent' => array( 'error' => $error ),
		'isError'           => true,
	);
}

function velocita_mcp_server_call_tool( $params ) {
	$tool_name = isset( $params['name'] ) ? (string) $params['name'] : '';
	$args      = isset( $params['arguments'] ) && is_array( $params['arguments'] ) ? $params['arguments'] : array();
	$ability_name = velocita_mcp_server_ability_name( $tool_name );
	if ( '' === $ability_name || ! function_exists( 'wp_get_ability' ) ) {
		return velocita_mcp_server_tool_error( 'unknown_tool', 'Tool not found.', 404 );
	}
	$ability = wp_get_ability( $ability_name );
	if ( ! $ability ) {
		return velocita_mcp_server_tool_error( 'unknown_tool', 'Tool not found.', 404 );
	}
	$meta = method_exists( $ability, 'get_meta' ) ? $ability->get_meta() : array();
	if ( empty( $meta['mcp']['public'] ) ) {
		return velocita_mcp_server_tool_error( 'unknown_tool', 'Tool not found.', 404 );
	}

	$is_write = empty( $meta['annotations']['readonly'] );

	// Errores claros antes de ejecutar: read-only, publicacion desactivada y
	// permisos. Los codigos nuevos son estables; legacy_code conserva el
	// codigo antiguo para clientes que ya lo consumian.
	if ( $is_write ) {
		if ( velocita_mcp_read_only() ) {
			velocita_mcp_audit( 'denied', 0, 'read_only' );
			return velocita_mcp_server_tool_error( 'mcp_read_only', 'MCP is read-only; writes are disabled.', 403, 'velocita_mcp_read_only' );
		}
		if ( 'velocita/publish-document' === $ability_name ) {
			$requested_status = isset( $args['status'] ) ? sanitize_key( (string) $args['status'] ) : '';
			if ( in_array( $requested_status, array( 'publish', 'private' ), true ) && ! velocita_mcp_allow_publish() ) {
				velocita_mcp_audit( 'denied', 0, 'publish_disabled' );
				return velocita_mcp_server_tool_error( 'mcp_publish_disabled', 'Publishing is disabled for this site.', 403, 'velocita_mcp_forbidden_publish' );
			}
		}
		if ( method_exists( $ability, 'check_permissions' ) ) {
			add_filter( 'velocita_mcp_skip_rate_limit', '__return_true' );
			try {
				$permission = $ability->check_permissions( $args );
			} finally {
				remove_filter( 'velocita_mcp_skip_rate_limit', '__return_true' );
			}
			if ( true !== $permission ) {
				velocita_mcp_audit( 'denied', 0, 'permission_denied' );
				return velocita_mcp_server_tool_error( 'permission_denied', 'Permission denied for this operation.', 403, 'ability_invalid_permissions' );
			}
		}
	}

	$kind = $is_write ? 'write' : 'read';
	$rate = velocita_mcp_rate_limit_consume( $kind );
	if ( is_wp_error( $rate ) ) {
		return $rate;
	}

	$schema = method_exists( $ability, 'get_input_schema' ) ? $ability->get_input_schema() : null;
	add_filter( 'velocita_mcp_skip_rate_limit', '__return_true' );
	try {
		$result = ( null === $schema || array() === $schema ) ? $ability->execute() : $ability->execute( $args );
	} finally {
		remove_filter( 'velocita_mcp_skip_rate_limit', '__return_true' );
	}
	if ( is_wp_error( $result ) ) {
		$data   = $result->get_error_data();
		$status = is_array( $data ) && isset( $data['status'] ) ? (int) $data['status'] : 500;
		$code   = $result->get_error_code();
		$message = $result->get_error_message();
		$legacy  = '';
		// WP_Ability oculta los errores de permiso como
		// `ability_invalid_permissions` sin status. Se traduce a un 403 claro
		// para el cliente MCP sin filtrar detalles internos.
		if ( 'ability_invalid_permissions' === $code ) {
			$legacy  = 'ability_invalid_permissions';
			$code    = 'permission_denied';
			$status  = 403;
			$message = 'Permission denied for this operation.';
		} elseif ( 'velocita_mcp_read_only' === $code ) {
			$legacy  = 'velocita_mcp_read_only';
			$code    = 'mcp_read_only';
			$status  = 403;
			$message = 'MCP is read-only; writes are disabled.';
		} elseif ( 'velocita_mcp_forbidden_publish' === $code ) {
			$legacy  = 'velocita_mcp_forbidden_publish';
			$code    = 'permission_denied';
			$status  = 403;
			$message = 'Permission denied for this operation.';
		} elseif ( 'ability_invalid_input' === $code ) {
			$status = 400;
		}
		return velocita_mcp_server_tool_error( $code, $message, $status, $legacy );
	}
	$structured = is_array( $result ) ? $result : array( 'result' => $result );
	$text       = (string) wp_json_encode( $structured, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
	return array(
		'content'           => array(
			array( 'type' => 'text', 'text' => $text ),
		),
		'structuredContent' => $structured,
		'isError'           => false,
	);
}

/**
 * Handler JSON-RPC. Se registra con permission_callback __return_true y valida
 * autenticacion/estado dentro para devolver JSON-RPC 401/403.
 */
function velocita_mcp_server_handle( $request ) {
	$method = strtoupper( (string) $request->get_method() );
	if ( 'POST' !== $method ) {
		return velocita_mcp_server_response_error( null, -32600, 'Method Not Allowed', 405, null, array( 'Allow' => 'POST' ) );
	}

	if ( ! velocita_mcp_server_https_ok() ) {
		velocita_mcp_audit( 'denied', 0, 'https_required' );
		return velocita_mcp_server_response_error( null, -32003, 'HTTPS is required.', 403, array( 'code' => 'https_required' ) );
	}

	if ( ! velocita_mcp_server_has_basic_auth() ) {
		velocita_mcp_audit( 'denied', 0, 'basic_auth_required' );
		return velocita_mcp_server_response_error(
			null,
			-32001,
			'Authentication required. Use a WordPress Application Password over HTTPS.',
			401,
			array( 'code' => 'unauthorized' ),
			array( 'WWW-Authenticate' => 'Basic realm="Velocity Builder MCP"' )
		);
	}

	if ( ! is_user_logged_in() ) {
		return velocita_mcp_server_response_error(
			null,
			-32001,
			'Authentication required. Use a WordPress Application Password over HTTPS.',
			401,
			array( 'code' => 'unauthorized' ),
			array( 'WWW-Authenticate' => 'Basic realm="Velocity Builder MCP"' )
		);
	}

	if ( ! velocita_mcp_enabled() ) {
		return velocita_mcp_server_response_error(
			null,
			-32002,
			'MCP is disabled for this site.',
			403,
			array( 'code' => 'mcp_disabled' )
		);
	}

	$body = (string) $request->get_body();
	if ( velocita_mcp_server_payload_too_large( $body ) ) {
		return velocita_mcp_server_response_error( null, -32600, 'Payload too large.', 413, array( 'code' => 'mcp_payload_too_large' ) );
	}
	$data = json_decode( $body, true, 32 );
	if ( JSON_ERROR_NONE !== json_last_error() ) {
		if ( JSON_ERROR_DEPTH === json_last_error() ) {
			return velocita_mcp_server_response_error( null, -32600, 'Payload nesting is too deep.', 400, array( 'code' => 'mcp_payload_invalid_depth' ) );
		}
		return velocita_mcp_server_response_error( null, -32700, 'Parse error', 200 );
	}
	if ( ! is_array( $data ) || ( isset( $data[0] ) && is_array( $data[0] ) ) ) {
		return velocita_mcp_server_response_error( null, -32600, 'Batch requests are not supported', 200 );
	}

	$id     = array_key_exists( 'id', $data ) ? $data['id'] : null;
	$rpc    = isset( $data['jsonrpc'] ) ? $data['jsonrpc'] : '';
	$method = isset( $data['method'] ) ? $data['method'] : '';
	if ( '2.0' !== $rpc || ! is_string( $method ) || '' === $method ) {
		return velocita_mcp_server_response_error( $id, -32600, 'Invalid Request', 200 );
	}

	if ( 'notifications/initialized' === $method ) {
		return velocita_mcp_server_response( null, 202, array( 'X-Velocity-MCP-Empty' => '1' ) );
	}

	if ( isset( $data['params'] ) && ! is_array( $data['params'] ) ) {
		return velocita_mcp_server_response_error( $id, -32602, 'Invalid params', 200 );
	}
	$params = isset( $data['params'] ) ? $data['params'] : array();

	switch ( $method ) {
		case 'initialize':
			$result = array(
				'protocolVersion' => velocita_mcp_server_protocol_version( isset( $params['protocolVersion'] ) ? $params['protocolVersion'] : '' ),
				'capabilities'    => array(
					'tools' => array( 'listChanged' => false ),
				),
				'serverInfo'      => array(
					'name'    => 'velocity-builder',
					'version' => velocita_mcp_plugin_version(),
				),
			);
			return velocita_mcp_server_response( velocita_mcp_server_jsonrpc_result( $id, $result ) );

		case 'tools/list':
			return velocita_mcp_server_response( velocita_mcp_server_jsonrpc_result( $id, velocita_mcp_server_tools_list() ) );

		case 'tools/call':
			if ( empty( $params['name'] ) || ! is_string( $params['name'] ) ) {
				return velocita_mcp_server_response_error( $id, -32602, 'Invalid params: name is required', 200 );
			}
			if ( isset( $params['arguments'] ) && ! is_array( $params['arguments'] ) ) {
				return velocita_mcp_server_response_error( $id, -32602, 'Invalid params: arguments must be an object', 200 );
			}
			$call = velocita_mcp_server_call_tool( $params );
			if ( is_wp_error( $call ) ) {
				$error_data = $call->get_error_data();
				$retry      = is_array( $error_data ) && isset( $error_data['retry_after'] ) ? (int) $error_data['retry_after'] : 0;
				return velocita_mcp_server_response_error(
					$id,
					'mcp_rate_limited' === $call->get_error_code() ? -32029 : -32000,
					$call->get_error_message(),
					200,
					array(
						'code'        => $call->get_error_code(),
						'status'      => is_array( $error_data ) && isset( $error_data['status'] ) ? (int) $error_data['status'] : 500,
						'retry_after' => $retry,
					)
				);
			}
			return velocita_mcp_server_response( velocita_mcp_server_jsonrpc_result( $id, $call ) );

		case 'ping':
			return velocita_mcp_server_response( velocita_mcp_server_jsonrpc_result( $id, new stdClass() ) );

		default:
			return velocita_mcp_server_response_error( $id, -32601, 'Method not found', 200 );
	}
}

function velocita_mcp_server_register_routes() {
	foreach ( array( 'velocity/v1', 'velocita/v1' ) as $namespace ) {
		register_rest_route(
			$namespace,
			'/mcp',
			array(
				'methods'             => array( 'POST', 'GET', 'HEAD' ),
				'callback'            => 'velocita_mcp_server_handle',
				'permission_callback' => '__return_true',
			)
		);
	}
}

add_action( 'rest_api_init', 'velocita_mcp_server_register_routes' );

/** Invalid JSON antes de que el REST server lo convierta en un 400 generico. */
function velocita_mcp_server_pre_dispatch( $result, $server, $request ) {
	if ( null !== $result ) {
		return $result;
	}
	if ( ! velocita_mcp_server_is_route( $request ) ) {
		return $result;
	}
	$method = strtoupper( (string) $request->get_method() );
	if ( 'POST' !== $method ) {
		return velocita_mcp_server_response_error( null, -32600, 'Method Not Allowed', 405, null, array( 'Allow' => 'POST' ) );
	}
	if ( ! velocita_mcp_server_https_ok() ) {
		velocita_mcp_audit( 'denied', 0, 'https_required' );
		return velocita_mcp_server_response_error( null, -32003, 'HTTPS is required.', 403, array( 'code' => 'https_required' ) );
	}
	if ( ! velocita_mcp_server_has_basic_auth() ) {
		velocita_mcp_audit( 'denied', 0, 'basic_auth_required' );
		return velocita_mcp_server_response_error(
			null,
			-32001,
			'Authentication required. Use a WordPress Application Password over HTTPS.',
			401,
			array( 'code' => 'unauthorized' ),
			array( 'WWW-Authenticate' => 'Basic realm="Velocity Builder MCP"' )
		);
	}
	if ( ! is_user_logged_in() ) {
		return velocita_mcp_server_response_error(
			null,
			-32001,
			'Authentication required. Use a WordPress Application Password over HTTPS.',
			401,
			array( 'code' => 'unauthorized' ),
			array( 'WWW-Authenticate' => 'Basic realm="Velocity Builder MCP"' )
		);
	}
	if ( ! velocita_mcp_enabled() ) {
		return velocita_mcp_server_response_error( null, -32002, 'MCP is disabled for this site.', 403, array( 'code' => 'mcp_disabled' ) );
	}
	$body = (string) $request->get_body();
	if ( velocita_mcp_server_payload_too_large( $body ) ) {
		return velocita_mcp_server_response_error( null, -32600, 'Payload too large.', 413, array( 'code' => 'mcp_payload_too_large' ) );
	}
	if ( '' === trim( $body ) ) {
		return $result;
	}
	json_decode( $body, true, 32 );
	if ( JSON_ERROR_NONE !== json_last_error() ) {
		if ( JSON_ERROR_DEPTH === json_last_error() ) {
			return velocita_mcp_server_response_error( null, -32600, 'Payload nesting is too deep.', 400, array( 'code' => 'mcp_payload_invalid_depth' ) );
		}
		return velocita_mcp_server_response_error( null, -32700, 'Parse error', 200 );
	}
	return $result;
}

add_filter( 'rest_pre_dispatch', 'velocita_mcp_server_pre_dispatch', 10, 3 );

function velocita_mcp_server_post_dispatch( $response, $server, $request ) {
	if ( ! velocita_mcp_server_is_route( $request ) || ! ( $response instanceof WP_REST_Response ) ) {
		return $response;
	}
	$response->header( 'Content-Type', 'application/json; charset=utf-8' );
	$response->header( 'Cache-Control', 'no-store' );
	$response->header( 'X-Content-Type-Options', 'nosniff' );
	$response->header( 'Referrer-Policy', 'no-referrer' );
	return $response;
}

add_filter( 'rest_post_dispatch', 'velocita_mcp_server_post_dispatch', 10, 3 );

/** 202 de notifications/initialized sin cuerpo. */
function velocita_mcp_server_pre_serve( $served, $result, $request, $server ) {
	if ( ! velocita_mcp_server_is_route( $request ) || ! ( $result instanceof WP_REST_Response ) ) {
		return $served;
	}
	$headers = $result->get_headers();
	if ( ! empty( $headers['X-Velocity-MCP-Empty'] ) ) {
		status_header( (int) $result->get_status() );
		header( 'Content-Type: application/json; charset=utf-8' );
		header( 'Cache-Control: no-store' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'Referrer-Policy: no-referrer' );
		return true;
	}
	return $served;
}

add_filter( 'rest_pre_serve_request', 'velocita_mcp_server_pre_serve', 10, 4 );
