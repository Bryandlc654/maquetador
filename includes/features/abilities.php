<?php
/**
 * Velocity Builder - features/abilities
 *
 * Fase 1 del MCP: registra abilities nativas de WordPress (Abilities API) para
 * que un adaptador MCP (easy-mcp u oficial) las publique como tools.
 *
 * No implementa un protocolo MCP propio. Las abilities son privadas por
 * defecto: solo se exponen si `meta.mcp.public` es true. La opcion
 * `velocita_mcp_enabled` es el interruptor maestro y
 * `velocita_mcp_read_only` bloquea las escrituras (por defecto 1).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/* -------------------------------------------------------------------------
   Opciones y utilidades generales
   ------------------------------------------------------------------------- */

function velocita_mcp_enabled() {
	return (bool) get_option( 'velocita_mcp_enabled', 0 );
}

function velocita_mcp_read_only() {
	return (bool) get_option( 'velocita_mcp_read_only', 1 );
}

function velocita_mcp_allow_publish() {
	return (bool) get_option( 'velocita_mcp_allow_publish', 0 );
}

function velocita_mcp_plugin_version() {
	if ( defined( 'VELOCITY_BUILDER_VERSION' ) ) {
		return (string) VELOCITY_BUILDER_VERSION;
	}
	if ( function_exists( 'get_file_data' ) ) {
		$data = get_file_data( VELOCITY_BUILDER_DIR . 'velocity-builder.php', array( 'Version' => 'Version' ) );
		return isset( $data['Version'] ) ? (string) $data['Version'] : '';
	}
	return '';
}

function velocita_mcp_error( $code, $message, $status = 400 ) {
	return new WP_Error( $code, $message, array( 'status' => (int) $status ) );
}

/**
 * Valor Basic para el header Authorization: base64 de usuario:contraseña.
 * La Application Password conserva sus espacios; solo se recorta el usuario.
 */
function velocita_mcp_basic_auth_value( $user_login, $password ) {
	return base64_encode( trim( (string) $user_login ) . ':' . (string) $password );
}

/* -------------------------------------------------------------------------
   Helpers puros (probados sin WordPress en tests/php/unit.php)
   ------------------------------------------------------------------------- */

/**
 * Normaliza un status permitido. Devuelve false si no es valido o si intenta
 * publicar sin capacidad.
 */
function velocita_mcp_normalize_status( $status, $can_publish ) {
	$status = sanitize_key( (string) $status );
	if ( '' === $status ) {
		return 'draft';
	}
	if ( ! in_array( $status, array( 'draft', 'pending', 'publish', 'private' ), true ) ) {
		return false;
	}
	if ( in_array( $status, array( 'publish', 'private' ), true ) && ! $can_publish ) {
		return false;
	}
	return $status;
}

/**
 * Tipos de documento permitidos por capacidad. No usa WordPress para poder
 * probarse de forma aislada.
 */
function velocita_mcp_allowed_document_type( $type, $can_pages, $can_posts, $can_templates ) {
	$type = sanitize_key( (string) $type );
	if ( '' === $type ) {
		$type = 'page';
	}
	if ( 'page' === $type ) {
		return (bool) $can_pages;
	}
	if ( 'post' === $type ) {
		return (bool) $can_posts;
	}
	if ( in_array( $type, array( 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ), true ) ) {
		return (bool) $can_templates;
	}
	return false;
}

/** Tipos de documento admitidos por MCP (sin revisions, autosaves, attachments ni productos). */
function velocita_mcp_allowed_post_types() {
	return array( 'page', 'post', 'velocita_layout', 'velocita_loop_item', 'velocita_popup' );
}

function velocita_mcp_allowed_post_type( $type ) {
	return in_array( sanitize_key( (string) $type ), velocita_mcp_allowed_post_types(), true );
}

/** Confirma operaciones destructivas: solo true/1. */
function velocita_mcp_confirm_ok( $value ) {
	return true === $value || 1 === $value || '1' === (string) $value;
}

/** Devuelve true si el arbol contiene html_block o shortcode. */
function velocita_mcp_elements_contain_code( $elements ) {
	if ( ! is_array( $elements ) ) {
		return false;
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		$type = isset( $el['type'] ) ? sanitize_key( (string) $el['type'] ) : '';
		if ( in_array( $type, array( 'html_block', 'shortcode' ), true ) ) {
			return true;
		}
		if ( ! empty( $el['children'] ) && velocita_mcp_elements_contain_code( $el['children'] ) ) {
			return true;
		}
	}
	return false;
}

/** Elimina vbTrusted de toda la entrada para que el servidor lo recalcule. */
function velocita_mcp_strip_trusted( $elements ) {
	if ( ! is_array( $elements ) ) {
		return $elements;
	}
	foreach ( $elements as $key => $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		unset( $elements[ $key ]['vbTrusted'] );
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$elements[ $key ]['children'] = velocita_mcp_strip_trusted( $el['children'] );
		}
	}
	return $elements;
}

function velocita_mcp_design_system_contains_code( $design ) {
	if ( ! is_array( $design ) || empty( $design['site'] ) || ! is_array( $design['site'] ) ) {
		return false;
	}
	foreach ( array( 'globalCss', 'globalJsHead', 'globalJsBody' ) as $key ) {
		if ( isset( $design['site'][ $key ] ) && '' !== trim( (string) $design['site'][ $key ] ) ) {
			return true;
		}
	}
	return false;
}

/** Conflicto optimista: sin expected_modified nunca hay conflicto. */
function velocita_mcp_has_conflict( $expected, $actual ) {
	$expected = trim( (string) $expected );
	if ( '' === $expected ) {
		return false;
	}
	return $expected !== (string) $actual;
}

/**
 * Merge de una actualizacion parcial de elemento. content/style se fusionan
 * por clave (reemplazando arrays como items); children solo se cambia con
 * move/insert. No permite cambiar id ni type.
 */
function velocita_mcp_merge_element( $current, $patch ) {
	if ( ! is_array( $current ) || ! is_array( $patch ) ) {
		return null;
	}
	if ( isset( $patch['id'] ) && (string) $patch['id'] !== (string) ( isset( $current['id'] ) ? $current['id'] : '' ) ) {
		return null;
	}
	if ( isset( $patch['type'] ) && (string) $patch['type'] !== (string) ( isset( $current['type'] ) ? $current['type'] : '' ) ) {
		return null;
	}

	$merged = $current;
	foreach ( $patch as $key => $value ) {
		if ( 'id' === $key || 'children' === $key || 'type' === $key ) {
			continue;
		}
		if ( ( 'content' === $key || 'style' === $key ) ) {
			if ( ! is_array( $value ) ) {
				return null;
			}
			$base = isset( $merged[ $key ] ) && is_array( $merged[ $key ] ) ? $merged[ $key ] : array();
			$merged[ $key ] = array_replace( $base, $value );
			continue;
		}
		$merged[ $key ] = $value;
	}
	return $merged;
}

function velocita_mcp_generate_element_id() {
	if ( function_exists( 'wp_generate_uuid4' ) ) {
		$id = wp_generate_uuid4();
	} else {
		$id = uniqid( 'el-', true );
	}
	$id = strtolower( preg_replace( '/[^a-zA-Z0-9_-]/', '', (string) $id ) );
	return '' !== $id ? $id : 'el-' . (string) mt_rand( 1000, 9999 );
}

function velocita_mcp_is_root_parent( $parent_id ) {
	return null === $parent_id || '' === (string) $parent_id || '0' === (string) $parent_id;
}

/** Devuelve path (lista de indices) y elemento, o null. */
function velocita_mcp_find_element_path( $elements, $id, $path = array() ) {
	if ( ! is_array( $elements ) ) {
		return null;
	}
	foreach ( $elements as $index => $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( (string) ( isset( $el['id'] ) ? $el['id'] : '' ) === (string) $id ) {
			return array( 'path' => array_merge( $path, array( $index ) ), 'element' => $el );
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$found = velocita_mcp_find_element_path( $el['children'], $id, array_merge( $path, array( $index ) ) );
			if ( null !== $found ) {
				return $found;
			}
		}
	}
	return null;
}

function velocita_mcp_get_element_at_path( $elements, $path ) {
	$node = null;
	$list = $elements;
	foreach ( (array) $path as $index ) {
		if ( ! isset( $list[ $index ] ) || ! is_array( $list[ $index ] ) ) {
			return null;
		}
		$node = $list[ $index ];
		$list = isset( $node['children'] ) && is_array( $node['children'] ) ? $node['children'] : array();
	}
	return $node;
}

function velocita_mcp_tree_contains_id( $element, $id ) {
	if ( ! is_array( $element ) ) {
		return false;
	}
	if ( (string) ( isset( $element['id'] ) ? $element['id'] : '' ) === (string) $id ) {
		return true;
	}
	if ( ! empty( $element['children'] ) && is_array( $element['children'] ) ) {
		foreach ( $element['children'] as $child ) {
			if ( velocita_mcp_tree_contains_id( $child, $id ) ) {
				return true;
			}
		}
	}
	return false;
}

function velocita_mcp_insert_element( $elements, $element, $parent_id = 0, $index = null ) {
	if ( ! is_array( $elements ) || ! is_array( $element ) ) {
		return null;
	}
	if ( velocita_mcp_is_root_parent( $parent_id ) ) {
		$index = null === $index ? count( $elements ) : max( 0, min( (int) $index, count( $elements ) ) );
		array_splice( $elements, $index, 0, array( $element ) );
		return $elements;
	}

	foreach ( $elements as $i => $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( (string) ( isset( $el['id'] ) ? $el['id'] : '' ) === (string) $parent_id ) {
			$children = isset( $el['children'] ) && is_array( $el['children'] ) ? $el['children'] : array();
			$index    = null === $index ? count( $children ) : max( 0, min( (int) $index, count( $children ) ) );
			array_splice( $children, $index, 0, array( $element ) );
			$elements[ $i ]['children'] = $children;
			return $elements;
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$updated = velocita_mcp_insert_element( $el['children'], $element, $parent_id, $index );
			if ( null !== $updated ) {
				$elements[ $i ]['children'] = $updated;
				return $elements;
			}
		}
	}
	return null;
}

function velocita_mcp_update_element( $elements, $id, $patch ) {
	if ( ! is_array( $elements ) ) {
		return null;
	}
	foreach ( $elements as $i => $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( (string) ( isset( $el['id'] ) ? $el['id'] : '' ) === (string) $id ) {
			$merged = velocita_mcp_merge_element( $el, $patch );
			if ( null === $merged ) {
				return null;
			}
			$elements[ $i ] = $merged;
			return $elements;
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$updated = velocita_mcp_update_element( $el['children'], $id, $patch );
			if ( null !== $updated ) {
				$elements[ $i ]['children'] = $updated;
				return $elements;
			}
		}
	}
	return null;
}

function velocita_mcp_remove_element( $elements, $id, &$removed = null ) {
	$out = array();
	if ( ! is_array( $elements ) ) {
		return $out;
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( (string) ( isset( $el['id'] ) ? $el['id'] : '' ) === (string) $id ) {
			$removed = $el;
			continue;
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$child_removed = null;
			$el['children'] = velocita_mcp_remove_element( $el['children'], $id, $child_removed );
			if ( null === $removed && null !== $child_removed ) {
				$removed = $child_removed;
			}
		}
		$out[] = $el;
	}
	return $out;
}

function velocita_mcp_move_element( $elements, $id, $parent_id = 0, $index = null ) {
	$found = velocita_mcp_find_element_path( $elements, $id );
	if ( null === $found ) {
		return null;
	}
	if ( ! velocita_mcp_is_root_parent( $parent_id ) ) {
		if ( (string) $parent_id === (string) $id || velocita_mcp_tree_contains_id( $found['element'], $parent_id ) ) {
			return null;
		}
	}

	$removed = null;
	$tree    = velocita_mcp_remove_element( $elements, $id, $removed );
	if ( null === $removed ) {
		return null;
	}
	$updated = velocita_mcp_insert_element( $tree, $removed, $parent_id, $index );
	return null === $updated ? null : $updated;
}

function velocita_mcp_clone_element( $element, &$new_ids = array() ) {
	if ( ! is_array( $element ) ) {
		return null;
	}
	$clone         = $element;
	$clone['id']   = velocita_mcp_generate_element_id();
	$new_ids[]     = $clone['id'];
	if ( ! empty( $element['children'] ) && is_array( $element['children'] ) ) {
		$children = array();
		foreach ( $element['children'] as $child ) {
			$child_clone = velocita_mcp_clone_element( $child, $new_ids );
			if ( null !== $child_clone ) {
				$children[] = $child_clone;
			}
		}
		$clone['children'] = $children;
	}
	return $clone;
}

function velocita_mcp_duplicate_element( $elements, $id, $parent_id = null, $index = null, &$new_ids = array() ) {
	$found = velocita_mcp_find_element_path( $elements, $id );
	if ( null === $found ) {
		return null;
	}
	$clone = velocita_mcp_clone_element( $found['element'], $new_ids );
	if ( null === $clone ) {
		return null;
	}
	$explicit_parent = null !== $parent_id;

	if ( null === $parent_id ) {
		$parent_path = array_slice( $found['path'], 0, -1 );
		if ( empty( $parent_path ) ) {
			$parent_id = 0;
		} else {
			$parent    = velocita_mcp_get_element_at_path( $elements, $parent_path );
			$parent_id = isset( $parent['id'] ) ? $parent['id'] : 0;
		}
	}
	$insert_index = null === $index ? ( $explicit_parent ? null : ( (int) end( $found['path'] ) + 1 ) ) : $index;
	$updated      = velocita_mcp_insert_element( $elements, $clone, $parent_id, $insert_index );
	return null === $updated ? null : $updated;
}

function velocita_mcp_collect_element_ids( $elements ) {
	$ids = array();
	if ( ! is_array( $elements ) ) {
		return $ids;
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( isset( $el['id'] ) ) {
			$ids[] = (string) $el['id'];
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$ids = array_merge( $ids, velocita_mcp_collect_element_ids( $el['children'] ) );
		}
	}
	return array_values( array_unique( $ids ) );
}

/**
 * Valida un arbol de elementos. Devuelve true o un codigo de error estable:
 * not_array, missing_id, duplicate_id, unknown_type, depth, total.
 */
function velocita_mcp_validate_element_tree( $elements, $allowed_types = array(), $max_depth = 10, $max_total = 2000 ) {
	if ( ! is_array( $elements ) ) {
		return 'not_array';
	}
	$ids   = array();
	$total = 0;

	$walk = function ( $list, $depth ) use ( &$walk, &$ids, &$total, $allowed_types, $max_depth, $max_total ) {
		if ( ! is_array( $list ) ) {
			return 'not_array';
		}
		if ( $depth > $max_depth ) {
			return 'depth';
		}
		foreach ( $list as $el ) {
			if ( ! is_array( $el ) ) {
				return 'not_array';
			}
			$id   = isset( $el['id'] ) ? (string) $el['id'] : '';
			$type = isset( $el['type'] ) ? sanitize_key( (string) $el['type'] ) : '';
			if ( '' === $id ) {
				return 'missing_id';
			}
			if ( isset( $ids[ $id ] ) ) {
				return 'duplicate_id';
			}
			$ids[ $id ] = true;
			if ( '' === $type || ( ! empty( $allowed_types ) && ! in_array( $type, $allowed_types, true ) ) ) {
				return 'unknown_type';
			}
			$total++;
			if ( $total > $max_total ) {
				return 'total';
			}
			if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
				$result = $walk( $el['children'], $depth + 1 );
				if ( null !== $result ) {
					return $result;
				}
			}
		}
		return null;
	};

	$result = $walk( $elements, 1 );
	return null === $result ? true : $result;
}

/** Problema estable de validacion: {code,path,message}. */
function velocita_mcp_element_issue( $code, $path, $message ) {
	return array(
		'code'    => (string) $code,
		'path'    => (string) $path,
		'message' => (string) $message,
	);
}

/**
 * Diagnostico completo de un arbol de elementos sin escribir nada.
 * Usa velocita_mcp_validate_element_tree como veredicto y anade errores con
 * path, count y maxDepth. `strict` convierte los warnings en errores.
 */
function velocita_mcp_inspect_element_tree( $elements, $allowed_types = array(), $max_depth = 10, $max_total = 2000, $strict = false ) {
	$report = array(
		'valid'    => false,
		'errors'   => array(),
		'count'    => 0,
		'maxDepth' => 0,
		'warnings' => array(),
	);

	if ( ! is_array( $elements ) ) {
		$report['errors'][] = velocita_mcp_element_issue( 'not_array', '', 'Elements must be an array.' );
		return $report;
	}

	$ids = array();
	$walk = function ( $list, $depth, $path_prefix ) use ( &$walk, &$report, &$ids, $allowed_types, $max_depth, $max_total, $strict ) {
		if ( $depth > $max_depth ) {
			$report['errors'][] = velocita_mcp_element_issue( 'depth', $path_prefix, 'Maximum depth of ' . (int) $max_depth . ' exceeded.' );
			return;
		}
		foreach ( $list as $index => $el ) {
			$path = '[' . $index . ']';
			$full = '' === $path_prefix ? $path : $path_prefix . $path;
			if ( ! is_array( $el ) ) {
				$report['errors'][] = velocita_mcp_element_issue( 'not_array', $full, 'Element must be an object.' );
				continue;
			}

			$report['count']++;
			$report['maxDepth'] = max( $report['maxDepth'], $depth );
			if ( $report['count'] > $max_total ) {
				$report['errors'][] = velocita_mcp_element_issue( 'total', $full, 'Maximum of ' . (int) $max_total . ' elements exceeded.' );
				return;
			}

			$id = isset( $el['id'] ) ? (string) $el['id'] : '';
			if ( '' === $id ) {
				$report['errors'][] = velocita_mcp_element_issue( 'missing_id', $full, 'Element is missing an id.' );
			} elseif ( isset( $ids[ $id ] ) ) {
				$report['errors'][] = velocita_mcp_element_issue( 'duplicate_id', $full, 'Duplicate element id: ' . $id . '.' );
			} else {
				$ids[ $id ] = true;
			}

			$type = isset( $el['type'] ) ? sanitize_key( (string) $el['type'] ) : '';
			if ( '' === $type || ( ! empty( $allowed_types ) && ! in_array( $type, $allowed_types, true ) ) ) {
				$report['errors'][] = velocita_mcp_element_issue( 'unknown_type', $full, 'Unknown or disallowed widget type.' );
			}

			if ( array_key_exists( 'content', $el ) && null !== $el['content'] && ! is_array( $el['content'] ) ) {
				$issue = velocita_mcp_element_issue( 'content_not_array', $full, 'content must be an object.' );
				if ( $strict ) {
					$report['errors'][] = $issue;
				} else {
					$report['warnings'][] = $issue;
				}
			}

			if ( array_key_exists( 'children', $el ) && null !== $el['children'] ) {
				if ( ! is_array( $el['children'] ) ) {
					$issue = velocita_mcp_element_issue( 'children_not_array', $full, 'children must be an array.' );
					if ( $strict ) {
						$report['errors'][] = $issue;
					} else {
						$report['warnings'][] = $issue;
					}
				} else {
					$walk( $el['children'], $depth + 1, $full . '.children' );
				}
			}
		}
	};

	$walk( $elements, 1, '' );

	$check = velocita_mcp_validate_element_tree( $elements, $allowed_types, $max_depth, $max_total );
	if ( true !== $check && empty( $report['errors'] ) ) {
		$report['errors'][] = velocita_mcp_element_issue( $check, '', 'Invalid elements: ' . $check . '.' );
	}
	$report['valid'] = ( true === $check ) && empty( $report['errors'] );
	return $report;
}

/* -------------------------------------------------------------------------
   Permisos, rate limit y auditoria
   ------------------------------------------------------------------------- */

function velocita_mcp_permission_base() {
	if ( ! velocita_mcp_enabled() ) {
		return velocita_mcp_error( 'velocita_mcp_disabled', 'MCP is disabled for this site.', 403 );
	}
	if ( ! is_user_logged_in() ) {
		return velocita_mcp_error( 'velocita_mcp_auth', 'Authentication is required.', 401 );
	}
	$can_builder = velocita_builder_user_can( 'builder' ) || current_user_can( 'manage_options' );
	if ( ! $can_builder || ! current_user_can( 'edit_posts' ) ) {
		return velocita_mcp_error( 'velocita_mcp_forbidden', 'You do not have permission to use Velocity MCP.', 403 );
	}
	return true;
}

function velocita_mcp_permission_read( $input = null ) {
	$base = velocita_mcp_permission_base();
	if ( is_wp_error( $base ) ) {
		return $base;
	}
	if ( ! apply_filters( 'velocita_mcp_skip_rate_limit', false ) ) {
		$rate = velocita_mcp_rate_limit_consume( 'read' );
		if ( is_wp_error( $rate ) ) {
			return $rate;
		}
	}
	return true;
}

function velocita_mcp_permission_write( $input = null ) {
	$base = velocita_mcp_permission_base();
	if ( is_wp_error( $base ) ) {
		return $base;
	}
	if ( velocita_mcp_read_only() ) {
		return velocita_mcp_error( 'velocita_mcp_read_only', 'MCP is read-only; writes are disabled.', 403 );
	}
	if ( ! apply_filters( 'velocita_mcp_skip_rate_limit', false ) ) {
		$rate = velocita_mcp_rate_limit_consume( 'write' );
		if ( is_wp_error( $rate ) ) {
			return $rate;
		}
	}
	return true;
}

/** Clave pura del rate limit: usuario + IP + tipo + ventana de 60 s. */
function velocita_mcp_rate_limit_key( $kind, $user_id, $ip, $window ) {
	$kind = 'write' === $kind ? 'write' : 'read';
	return 'velocita_mcp_rl_' . $kind . '_' . (int) $user_id . '_' . md5( (string) $ip ) . '_' . (int) $window;
}

/**
 * Consume una unidad del rate limit. Lectura 120/min, escritura 30/min.
 * Los filtros permiten bajarlo en tests.
 */
function velocita_mcp_rate_limit_consume( $kind = 'read' ) {
	$kind    = 'write' === $kind ? 'write' : 'read';
	$default = 'write' === $kind ? 30 : 120;
	$limit   = (int) apply_filters( 'velocita_mcp_rate_limit_' . $kind, $default );
	$limit   = max( 1, $limit );

	$user_id = get_current_user_id();
	if ( $user_id <= 0 ) {
		return velocita_mcp_error( 'velocita_mcp_auth', 'Authentication is required.', 401 );
	}
	$ip     = function_exists( 'velocita_builder_client_ip' ) ? (string) velocita_builder_client_ip() : '';
	$window = (int) floor( time() / 60 );
	$key    = velocita_mcp_rate_limit_key( $kind, $user_id, $ip, $window );

	if ( function_exists( 'velocita_builder_rate_limit_consume_key' ) ) {
		$rate = velocita_builder_rate_limit_consume_key( $key, $limit, 60 );
		if ( ! empty( $rate['allowed'] ) ) {
			return true;
		}
		$retry_after = isset( $rate['retry_after'] ) ? (int) $rate['retry_after'] : ( 60 - ( time() % 60 ) );
		if ( $retry_after <= 0 ) {
			$retry_after = 60;
		}
		velocita_mcp_audit( 'denied', 0, 'rate_limit_' . $kind );
		return new WP_Error(
			'mcp_rate_limited',
			'Rate limit exceeded.',
			array( 'status' => 429, 'retry_after' => $retry_after )
		);
	}

	// Fallback para instalaciones donde la tabla aun no existe.
	$count = (int) get_transient( $key );

	if ( $count >= $limit ) {
		$retry_after = 60 - ( time() % 60 );
		if ( $retry_after <= 0 ) {
			$retry_after = 60;
		}
		velocita_mcp_audit( 'denied', 0, 'rate_limit_' . $kind );
		return new WP_Error(
			'mcp_rate_limited',
			'Rate limit exceeded.',
			array( 'status' => 429, 'retry_after' => $retry_after )
		);
	}

	set_transient( $key, $count + 1, 70 );
	return true;
}

/** Compatibilidad con llamadas antiguas: escribe. */
function velocita_mcp_rate_limit() {
	return velocita_mcp_rate_limit_consume( 'write' );
}

function velocita_mcp_audit( $operation, $post_id = 0, $details = '' ) {
	if ( function_exists( 'velocita_builder_log_audit' ) ) {
		velocita_builder_log_audit( 'mcp_' . sanitize_key( $operation ), (int) $post_id, (string) $details );
	}
}

/* -------------------------------------------------------------------------
   Documentos y validacion con WordPress
   ------------------------------------------------------------------------- */

function velocita_mcp_publish_cap( $post_type ) {
	return 'page' === $post_type ? 'publish_pages' : 'publish_posts';
}

function velocita_mcp_can_edit_document( $post_id ) {
	$post_id = (int) $post_id;
	return $post_id > 0 && current_user_can( 'edit_post', $post_id ) && velocita_builder_user_can( 'builder', $post_id );
}

function velocita_mcp_require_document( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_id', 'A valid document id is required.', 400 );
	}
	$post = get_post( $post_id );
	if ( ! $post ) {
		return velocita_mcp_error( 'velocita_mcp_not_found', 'Document not found.', 404 );
	}
	if ( ! velocita_mcp_allowed_post_type( $post->post_type ) ) {
		velocita_mcp_audit( 'denied', $post_id, 'type_not_allowed' );
		return velocita_mcp_error( 'velocita_mcp_type_not_allowed', 'This post type is not available through MCP.', 400 );
	}
	if ( ! velocita_mcp_can_edit_document( $post_id ) ) {
		return velocita_mcp_error( 'velocita_mcp_forbidden_document', 'You cannot edit this document.', 403 );
	}
	return $post;
}

function velocita_mcp_document_capabilities( $post_id ) {
	$post_type = get_post_type( $post_id );
	return array(
		'edit'      => current_user_can( 'edit_post', $post_id ),
		'publish'   => current_user_can( velocita_mcp_publish_cap( $post_type ) ),
		'builder'   => velocita_builder_user_can( 'builder', $post_id ),
		'edit_code' => velocita_builder_user_can( 'code', $post_id ),
	);
}

function velocita_mcp_document_payload( $post_id, $include_code = false ) {
	$post = get_post( $post_id );
	if ( ! $post ) {
		return velocita_mcp_error( 'velocita_mcp_not_found', 'Document not found.', 404 );
	}
	$data = velocita_builder_get_page_data( $post );
	if ( ! $data ) {
		return velocita_mcp_error( 'velocita_mcp_not_found', 'Document not found.', 404 );
	}

	$has_custom_css = isset( $data['customCss'] ) && '' !== trim( (string) $data['customCss'] );
	$has_custom_js  = ( isset( $data['customJsHead'] ) && '' !== trim( (string) $data['customJsHead'] ) )
		|| ( isset( $data['customJsBody'] ) && '' !== trim( (string) $data['customJsBody'] ) );

	if ( $include_code ) {
		if ( ! velocita_builder_user_can( 'code', $post_id ) ) {
			velocita_mcp_audit( 'denied', $post_id, 'code_required' );
			return velocita_mcp_error( 'mcp_code_required', 'The code capability is required to read custom CSS/JS.', 403 );
		}
	} else {
		unset( $data['customCss'], $data['customJsHead'], $data['customJsBody'] );
	}

	$data['hasCustomCss']  = $has_custom_css;
	$data['hasCustomJs']   = $has_custom_js;
	$data['include_code']  = (bool) $include_code;
	$data['modified']      = velocita_builder_get_post_modified_iso( $post );
	$data['edit_url']      = admin_url( 'admin.php?page=velocity-builder&velocita_post_id=' . (int) $post_id . '&velocita_fullscreen=1' );
	$data['preview_url']   = (string) get_preview_post_link( $post_id );
	$data['permalink']     = (string) get_permalink( $post_id );
	$data['capabilities']  = velocita_mcp_document_capabilities( $post_id );
	return $data;
}

function velocita_mcp_summary_payload( $summary ) {
	$keys = array( 'id', 'title', 'slug', 'status', 'type', 'modified', 'elementCount', 'permalink' );
	$out  = array();
	foreach ( $keys as $key ) {
		$out[ $key ] = isset( $summary[ $key ] ) ? $summary[ $key ] : ( 'elementCount' === $key ? 0 : '' );
	}
	return $out;
}

/** contentSchema vacio para widgets sin defaultContent o catalogos antiguos. */
function velocita_mcp_empty_content_schema() {
	return array(
		'type'                 => 'object',
		'properties'           => new stdClass(),
		'additionalProperties' => true,
	);
}

/**
 * Normaliza un contentSchema. Solo admite un objeto con properties y
 * additionalProperties booleanos; descarta claves desconocidas.
 */
function velocita_mcp_normalize_content_schema( $schema ) {
	$default = velocita_mcp_empty_content_schema();
	if ( ! is_array( $schema ) ) {
		return $default;
	}

	$type = isset( $schema['type'] ) && is_string( $schema['type'] ) ? $schema['type'] : 'object';
	if ( 'object' !== $type ) {
		$type = 'object';
	}
	$properties = isset( $schema['properties'] ) && is_array( $schema['properties'] ) ? $schema['properties'] : array();
	if ( empty( $properties ) ) {
		$properties = new stdClass();
	}
	$additional = array_key_exists( 'additionalProperties', $schema ) ? (bool) $schema['additionalProperties'] : true;

	$out = array(
		'type'                 => $type,
		'properties'           => $properties,
		'additionalProperties' => $additional,
	);

	if ( isset( $schema['required'] ) && is_array( $schema['required'] ) ) {
		$required = array();
		foreach ( $schema['required'] as $key ) {
			if ( is_string( $key ) && '' !== $key ) {
				$required[] = $key;
			}
		}
		if ( ! empty( $required ) ) {
			$out['required'] = array_values( array_unique( $required ) );
		}
	}

	return $out;
}

/** Normaliza un controlHint individual; descarta controles desconocidos o vacios. */
function velocita_mcp_normalize_control_hint( $hint ) {
	if ( ! is_array( $hint ) ) {
		return null;
	}
	$control = isset( $hint['control'] ) && is_string( $hint['control'] ) ? sanitize_key( $hint['control'] ) : '';
	if ( '' === $control ) {
		return null;
	}

	$out = array( 'control' => $control );
	$type = isset( $hint['type'] ) && is_string( $hint['type'] ) ? sanitize_key( $hint['type'] ) : '';
	if ( '' !== $type ) {
		$out['type'] = $type;
	}
	if ( isset( $hint['enum'] ) && is_array( $hint['enum'] ) ) {
		$enum = array();
		foreach ( $hint['enum'] as $value ) {
			if ( is_string( $value ) || is_int( $value ) || is_float( $value ) || is_bool( $value ) ) {
				$enum[] = $value;
			}
		}
		if ( ! empty( $enum ) ) {
			$out['enum'] = array_values( $enum );
		}
	}
	foreach ( array( 'minimum', 'maximum' ) as $bound ) {
		if ( isset( $hint[ $bound ] ) && is_numeric( $hint[ $bound ] ) ) {
			$out[ $bound ] = 0 + $hint[ $bound ];
		}
	}
	if ( isset( $hint['format'] ) && is_string( $hint['format'] ) && '' !== $hint['format'] ) {
		$out['format'] = $hint['format'];
	}
	if ( isset( $hint['pattern'] ) && is_string( $hint['pattern'] ) && '' !== $hint['pattern'] ) {
		$out['pattern'] = $hint['pattern'];
	}
	if ( array_key_exists( 'responsive', $hint ) ) {
		$out['responsive'] = (bool) $hint['responsive'];
	}
	if ( isset( $hint['itemType'] ) && is_string( $hint['itemType'] ) ) {
		$item_type = sanitize_key( $hint['itemType'] );
		if ( '' !== $item_type ) {
			$out['itemType'] = $item_type;
		}
	}
	if ( isset( $hint['itemProperties'] ) && is_array( $hint['itemProperties'] ) ) {
		$item_properties = array();
		foreach ( $hint['itemProperties'] as $key => $item_hint ) {
			if ( ! is_string( $key ) || '' === $key ) {
				continue;
			}
			$clean = velocita_mcp_normalize_control_hint( $item_hint );
			if ( null !== $clean ) {
				$item_properties[ $key ] = $clean;
			}
		}
		if ( ! empty( $item_properties ) ) {
			$out['itemProperties'] = $item_properties;
		}
	}
	return $out;
}

/** Normaliza controlHints; un objeto vacio se serializa como {} y no como []. */
function velocita_mcp_normalize_control_hints( $hints ) {
	if ( ! is_array( $hints ) || empty( $hints ) ) {
		return new stdClass();
	}
	$out = array();
	foreach ( $hints as $key => $hint ) {
		if ( ! is_string( $key ) || '' === $key ) {
			continue;
		}
		$clean = velocita_mcp_normalize_control_hint( $hint );
		if ( null !== $clean ) {
			$out[ $key ] = $clean;
		}
	}
	return empty( $out ) ? new stdClass() : $out;
}

/** Normaliza el catalogo de widgets y descarta entradas invalidas. */
function velocita_mcp_normalize_widget_catalog( $entries ) {
	if ( ! is_array( $entries ) ) {
		return array();
	}
	$out = array();
	foreach ( $entries as $entry ) {
		if ( ! is_array( $entry ) || empty( $entry['type'] ) || ! is_string( $entry['type'] ) ) {
			continue;
		}
		$type = sanitize_key( $entry['type'] );
		if ( '' === $type ) {
			continue;
		}
		$out[] = array(
			'schemaVersion'  => isset( $entry['schemaVersion'] ) ? max( 1, (int) $entry['schemaVersion'] ) : 2,
			'type'           => $type,
			'name'           => isset( $entry['name'] ) ? (string) $entry['name'] : $type,
			'label'          => isset( $entry['label'] ) ? (string) $entry['label'] : $type,
			'description'    => isset( $entry['description'] ) ? (string) $entry['description'] : '',
			'group'          => isset( $entry['group'] ) ? (string) $entry['group'] : '',
			'requires'       => isset( $entry['requires'] ) ? (string) $entry['requires'] : '',
			'defaultContent' => isset( $entry['defaultContent'] ) && is_array( $entry['defaultContent'] ) ? $entry['defaultContent'] : array(),
			'contentSchema'  => velocita_mcp_normalize_content_schema( isset( $entry['contentSchema'] ) ? $entry['contentSchema'] : null ),
			'controlHints'   => velocita_mcp_normalize_control_hints( isset( $entry['controlHints'] ) ? $entry['controlHints'] : null ),
			'structural'     => ! empty( $entry['structural'] ),
		);
	}
	return $out;
}

function velocita_mcp_widget_catalog_fallback() {
	$structural = velocita_builder_structural_widget_types();
	$out        = array();
	foreach ( velocita_builder_registered_widget_types() as $type ) {
		$out[] = array(
			'schemaVersion'  => 2,
			'type'           => $type,
			'name'           => $type,
			'label'          => $type,
			'description'    => '',
			'group'          => '',
			'requires'       => '',
			'defaultContent' => array(),
			'contentSchema'  => velocita_mcp_empty_content_schema(),
			'controlHints'   => new stdClass(),
			'structural'     => in_array( $type, $structural, true ),
		);
	}
	return $out;
}

function velocita_mcp_widget_catalog() {
	static $catalog = null;
	if ( null !== $catalog ) {
		return $catalog;
	}
	$path = VELOCITY_BUILDER_DIR . 'assets/widget-catalog.json';
	$data = null;
	if ( is_readable( $path ) ) {
		if ( function_exists( 'wp_json_file_decode' ) ) {
			$data = wp_json_file_decode( $path, array( 'associative' => true ) );
		} else {
			$raw  = file_get_contents( $path );
			$data = is_string( $raw ) && '' !== $raw ? json_decode( $raw, true ) : null;
		}
	}
	$catalog = velocita_mcp_normalize_widget_catalog( $data );
	if ( empty( $catalog ) ) {
		$catalog = velocita_mcp_widget_catalog_fallback();
	}
	return $catalog;
}

/** Version del catalogo: la mayor de las entradas, con minimo 2. */
function velocita_mcp_widget_catalog_version() {
	$version = 2;
	foreach ( velocita_mcp_widget_catalog() as $entry ) {
		$version = max( $version, (int) $entry['schemaVersion'] );
	}
	return $version;
}

function velocita_mcp_find_widget_schema( $type ) {
	$type = sanitize_key( (string) $type );
	foreach ( velocita_mcp_widget_catalog() as $entry ) {
		if ( $entry['type'] === $type ) {
			return $entry;
		}
	}
	return null;
}

function velocita_mcp_get_elements( $post_id ) {
	$raw = get_post_meta( (int) $post_id, '_velocita_elements_json', true );
	$elements = velocita_builder_decode_json_value( $raw );
	return is_array( $elements ) ? $elements : array();
}

function velocita_mcp_validate_elements_for_ability( $elements ) {
	$decoded = velocita_builder_decode_elements_payload( $elements );
	if ( null === $decoded ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_elements', 'Elements must be a JSON array.', 400 );
	}
	$decoded = velocita_mcp_strip_trusted( $decoded );
	$allowed = velocita_builder_registered_widget_types();
	$check   = velocita_mcp_validate_element_tree( $decoded, $allowed );
	if ( true !== $check ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_elements', 'Invalid elements: ' . $check . '.', 400 );
	}
	if ( velocita_mcp_elements_contain_code( $decoded ) && ! velocita_builder_user_can( 'code' ) ) {
		velocita_mcp_audit( 'denied', 0, 'code_required' );
		return velocita_mcp_error( 'mcp_code_required', 'html_block and shortcode require the code capability.', 403 );
	}
	return $decoded;
}

function velocita_mcp_save_elements( $post_id, $elements ) {
	$elements  = velocita_mcp_strip_trusted( $elements );
	$sanitized = velocita_builder_sanitize_elements( $elements );
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $sanitized ) ) );
	update_post_meta( $post_id, '_velocita_element_count', velocita_builder_count_elements( $sanitized ) );
	if ( ! empty( $sanitized ) ) {
		velocita_builder_save_css_file( $post_id, $sanitized );
	}
	wp_update_post( array( 'ID' => (int) $post_id ) );
	return $sanitized;
}

/* -------------------------------------------------------------------------
   Implementacion de abilities
   ------------------------------------------------------------------------- */

function velocita_mcp_execute_get_site_info( $input = null ) {
	$post_types = get_post_types( array( 'public' => true ), 'names' );
	$post_types = array_values( array_unique( array_merge( array_values( $post_types ), array( 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ) ) ) );
	return array(
		'plugin_version' => velocita_mcp_plugin_version(),
		'wp_version'     => get_bloginfo( 'version' ),
		'widget_count'   => count( velocita_builder_registered_widget_types() ),
		'post_types'     => $post_types,
		'mcp'            => array(
			'enabled'       => velocita_mcp_enabled(),
			'read_only'     => velocita_mcp_read_only(),
			'allow_publish' => velocita_mcp_allow_publish(),
		),
		'capabilities'   => array(
			'manage_options' => current_user_can( 'manage_options' ),
			'edit_posts'     => current_user_can( 'edit_posts' ),
			'edit_pages'     => current_user_can( 'edit_pages' ),
			'publish_posts'  => current_user_can( 'publish_posts' ),
			'publish_pages'  => current_user_can( 'publish_pages' ),
			'builder'        => velocita_builder_user_can( 'builder' ),
			'templates'      => velocita_builder_user_can( 'templates' ),
			'code'           => velocita_builder_user_can( 'code' ),
		),
	);
}

function velocita_mcp_execute_list_documents( $input ) {
	$input    = is_array( $input ) ? $input : array();
	$type     = isset( $input['type'] ) ? sanitize_key( $input['type'] ) : '';
	if ( '' !== $type && ! velocita_mcp_allowed_post_type( $type ) ) {
		return velocita_mcp_error( 'velocita_mcp_type_not_allowed', 'This post type is not available through MCP.', 400 );
	}
	$status   = isset( $input['status'] ) ? sanitize_key( $input['status'] ) : '';
	$search   = isset( $input['search'] ) ? sanitize_text_field( $input['search'] ) : '';
	$page     = isset( $input['page'] ) ? max( 1, (int) $input['page'] ) : 1;
	$per_page = isset( $input['per_page'] ) ? max( 1, min( 100, (int) $input['per_page'] ) ) : 20;

	$all = array();
	foreach ( velocita_builder_get_saved_pages_summary() as $summary ) {
		if ( ! is_array( $summary ) || ! isset( $summary['id'] ) || ! ctype_digit( (string) $summary['id'] ) ) {
			continue;
		}
		if ( ! isset( $summary['type'] ) || ! velocita_mcp_allowed_post_type( $summary['type'] ) ) {
			continue;
		}
		if ( '' !== $type && ( ! isset( $summary['type'] ) || $summary['type'] !== $type ) ) {
			continue;
		}
		if ( '' !== $status && ( ! isset( $summary['status'] ) || $summary['status'] !== $status ) ) {
			continue;
		}
		if ( '' !== $search ) {
			$haystack = ( isset( $summary['title'] ) ? $summary['title'] : '' ) . ' ' . ( isset( $summary['slug'] ) ? $summary['slug'] : '' );
			if ( false === stripos( $haystack, $search ) ) {
				continue;
			}
		}
		$all[] = velocita_mcp_summary_payload( $summary );
	}

	$total = count( $all );
	$items = array_slice( $all, ( $page - 1 ) * $per_page, $per_page );
	return array(
		'documents' => array_values( $items ),
		'total'     => $total,
		'page'      => $page,
		'per_page'  => $per_page,
	);
}

function velocita_mcp_execute_get_document( $input ) {
	$post = velocita_mcp_require_document( isset( $input['id'] ) ? (int) $input['id'] : 0 );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	return velocita_mcp_document_payload( $post->ID, ! empty( $input['include_code'] ) );
}

function velocita_mcp_execute_validate_document( $input ) {
	$input = is_array( $input ) ? $input : array();
	if ( ! array_key_exists( 'elements', $input ) ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_elements', 'elements is required.', 400 );
	}
	$decoded = velocita_builder_decode_elements_payload( $input['elements'] );
	if ( null === $decoded ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_elements', 'Elements must be a JSON array.', 400 );
	}
	$strict = ! empty( $input['strict'] );
	return velocita_mcp_inspect_element_tree(
		$decoded,
		velocita_builder_registered_widget_types(),
		10,
		2000,
		$strict
	);
}

function velocita_mcp_execute_create_document( $input ) {
	$input = is_array( $input ) ? $input : array();
	$title = isset( $input['title'] ) ? sanitize_text_field( $input['title'] ) : '';
	if ( '' === $title ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_title', 'A title is required.', 400 );
	}

	$type = isset( $input['type'] ) ? sanitize_key( $input['type'] ) : 'page';
	if ( ! velocita_mcp_allowed_post_type( $type ) || ! velocita_mcp_allowed_document_type( $type, current_user_can( 'edit_pages' ), current_user_can( 'edit_posts' ), velocita_builder_user_can( 'templates' ) ) ) {
		velocita_mcp_audit( 'denied', 0, 'type_not_allowed' );
		return velocita_mcp_error( 'velocita_mcp_forbidden_type', 'You cannot create documents of this type.', 403 );
	}

	$can_publish = current_user_can( velocita_mcp_publish_cap( $type ) ) && velocita_mcp_allow_publish();
	$status      = velocita_mcp_normalize_status( isset( $input['status'] ) ? $input['status'] : 'draft', $can_publish );
	if ( false === $status ) {
		velocita_mcp_audit( 'denied', 0, 'publish_not_allowed' );
		return velocita_mcp_error( 'velocita_mcp_forbidden_status', 'Publishing is not allowed or you cannot set this status.', 403 );
	}

	$post_id = wp_insert_post(
		array(
			'post_type'    => $type,
			'post_status'  => 'draft',
			'post_title'   => $title,
			'post_name'    => isset( $input['slug'] ) ? sanitize_title( $input['slug'] ) : '',
			'post_content' => '',
		),
		true
	);
	if ( is_wp_error( $post_id ) ) {
		return $post_id;
	}

	if ( 'velocita_popup' === $type ) {
		update_post_meta( $post_id, '_velocita_popup_enabled', '1' );
	}

	$layout = isset( $input['layout'] ) ? sanitize_key( $input['layout'] ) : 'default';
	if ( ! in_array( $layout, array( 'default', 'canvas', 'full_width' ), true ) ) {
		$layout = 'default';
	}
	update_post_meta( $post_id, '_velocita_page_layout', $layout );

	if ( isset( $input['template'] ) && '' !== (string) $input['template'] ) {
		$template = sanitize_text_field( $input['template'] );
		$templates = velocita_builder_get_page_templates();
		if ( isset( $templates[ $template ] ) && 'default' !== $template ) {
			update_post_meta( $post_id, '_wp_page_template', $template );
		}
	}

	if ( isset( $input['elements'] ) ) {
		$elements = velocita_mcp_validate_elements_for_ability( $input['elements'] );
		if ( is_wp_error( $elements ) ) {
			wp_delete_post( $post_id, true );
			return $elements;
		}
		velocita_mcp_save_elements( $post_id, $elements );
	}

	if ( 'draft' !== $status ) {
		$updated = wp_update_post( array( 'ID' => $post_id, 'post_status' => $status ), true );
		if ( is_wp_error( $updated ) ) {
			return $updated;
		}
	}

	velocita_mcp_audit( 'create_document', $post_id, $title );
	return velocita_mcp_document_payload( $post_id );
}

function velocita_mcp_execute_update_document( $input ) {
	$input = is_array( $input ) ? $input : array();
	$post  = velocita_mcp_require_document( isset( $input['id'] ) ? (int) $input['id'] : 0 );
	if ( is_wp_error( $post ) ) {
		return $post;
	}

	$expected = isset( $input['expected_modified'] ) ? sanitize_text_field( $input['expected_modified'] ) : '';
	$actual   = velocita_builder_get_post_modified_iso( $post );
	if ( velocita_mcp_has_conflict( $expected, $actual ) ) {
		return velocita_mcp_error( 'velocita_mcp_conflict', 'The document changed since it was read.', 409 );
	}

	$post_data = array( 'ID' => $post->ID );
	if ( isset( $input['title'] ) ) {
		$title = sanitize_text_field( $input['title'] );
		if ( '' === $title ) {
			return velocita_mcp_error( 'velocita_mcp_invalid_title', 'Title cannot be empty.', 400 );
		}
		$post_data['post_title'] = $title;
	}
	if ( isset( $input['slug'] ) ) {
		$post_data['post_name'] = sanitize_title( $input['slug'] );
	}
	if ( isset( $input['status'] ) ) {
		$can_publish = current_user_can( velocita_mcp_publish_cap( $post->post_type ) ) && velocita_mcp_allow_publish();
		$status      = velocita_mcp_normalize_status( $input['status'], $can_publish );
		if ( false === $status ) {
			velocita_mcp_audit( 'denied', $post->ID, 'publish_not_allowed' );
			return velocita_mcp_error( 'velocita_mcp_forbidden_status', 'Publishing is not allowed or you cannot set this status.', 403 );
		}
		$post_data['post_status'] = $status;
	}

	$elements = null;
	if ( isset( $input['elements'] ) ) {
		$elements = velocita_mcp_validate_elements_for_ability( $input['elements'] );
		if ( is_wp_error( $elements ) ) {
			return $elements;
		}
	}

	$updated = wp_update_post( $post_data, true );
	if ( is_wp_error( $updated ) ) {
		return $updated;
	}

	if ( isset( $input['layout'] ) ) {
		$layout = sanitize_key( $input['layout'] );
		if ( ! in_array( $layout, array( 'default', 'canvas', 'full_width' ), true ) ) {
			$layout = 'default';
		}
		update_post_meta( $post->ID, '_velocita_page_layout', $layout );
	}
	if ( isset( $input['template'] ) ) {
		$template = sanitize_text_field( $input['template'] );
		$templates = velocita_builder_get_page_templates();
		if ( '' !== $template && isset( $templates[ $template ] ) && 'default' !== $template ) {
			update_post_meta( $post->ID, '_wp_page_template', $template );
		} else {
			delete_post_meta( $post->ID, '_wp_page_template' );
		}
	}
	if ( isset( $input['hide_title'] ) ) {
		if ( ! empty( $input['hide_title'] ) ) {
			update_post_meta( $post->ID, '_velocita_hide_title', '1' );
		} else {
			delete_post_meta( $post->ID, '_velocita_hide_title' );
		}
	}

	if ( null !== $elements ) {
		velocita_mcp_save_elements( $post->ID, $elements );
	}

	velocita_mcp_audit( 'update_document', $post->ID, isset( $input['title'] ) ? $input['title'] : '' );
	return velocita_mcp_document_payload( $post->ID );
}

function velocita_mcp_execute_manage_elements( $input ) {
	$input = is_array( $input ) ? $input : array();
	$post  = velocita_mcp_require_document( isset( $input['document_id'] ) ? (int) $input['document_id'] : 0 );
	if ( is_wp_error( $post ) ) {
		return $post;
	}

	$expected = isset( $input['expected_modified'] ) ? sanitize_text_field( $input['expected_modified'] ) : '';
	$actual   = velocita_builder_get_post_modified_iso( $post );
	if ( velocita_mcp_has_conflict( $expected, $actual ) ) {
		return velocita_mcp_error( 'velocita_mcp_conflict', 'The document changed since it was read.', 409 );
	}

	$elements    = velocita_mcp_get_elements( $post->ID );
	$operation   = isset( $input['operation'] ) ? sanitize_key( $input['operation'] ) : '';
	$element_id  = isset( $input['element_id'] ) ? sanitize_text_field( (string) $input['element_id'] ) : '';
	$parent_id   = array_key_exists( 'parent_id', $input ) ? sanitize_text_field( (string) $input['parent_id'] ) : null;
	$index       = isset( $input['index'] ) ? max( 0, (int) $input['index'] ) : null;
	$changed_ids = array();

	switch ( $operation ) {
		case 'insert':
			$element = isset( $input['element'] ) && is_array( $input['element'] ) ? $input['element'] : null;
			if ( null === $element ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_element', 'An element object is required.', 400 );
			}
			$new_id = '' !== $element_id ? $element_id : ( isset( $element['id'] ) ? sanitize_text_field( (string) $element['id'] ) : velocita_mcp_generate_element_id() );
			$element['id'] = $new_id;
			$element['type'] = isset( $element['type'] ) ? sanitize_key( $element['type'] ) : '';
			$updated = velocita_mcp_insert_element( $elements, $element, $parent_id, $index );
			if ( null === $updated ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_parent', 'Parent element not found.', 400 );
			}
			$elements      = $updated;
			$changed_ids[] = $new_id;
			break;

		case 'update':
			if ( '' === $element_id || ! isset( $input['element'] ) || ! is_array( $input['element'] ) ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_element', 'element_id and a patch are required.', 400 );
			}
			$updated = velocita_mcp_update_element( $elements, $element_id, $input['element'] );
			if ( null === $updated ) {
				return velocita_mcp_error( 'velocita_mcp_element_not_found', 'Element not found or patch changes id/type.', 404 );
			}
			$elements      = $updated;
			$changed_ids[] = $element_id;
			break;

		case 'move':
			if ( '' === $element_id ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_element', 'element_id is required.', 400 );
			}
			$updated = velocita_mcp_move_element( $elements, $element_id, $parent_id, $index );
			if ( null === $updated ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_move', 'Invalid move target.', 400 );
			}
			$elements      = $updated;
			$changed_ids[] = $element_id;
			break;

		case 'duplicate':
			if ( '' === $element_id ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_element', 'element_id is required.', 400 );
			}
			$new_ids = array();
			$updated = velocita_mcp_duplicate_element( $elements, $element_id, $parent_id, $index, $new_ids );
			if ( null === $updated ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_duplicate', 'Element could not be duplicated.', 400 );
			}
			$elements    = $updated;
			$changed_ids = array_merge( $changed_ids, $new_ids );
			break;

		case 'remove':
			if ( '' === $element_id ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_element', 'element_id is required.', 400 );
			}
			$removed = null;
			$elements = velocita_mcp_remove_element( $elements, $element_id, $removed );
			if ( null === $removed ) {
				return velocita_mcp_error( 'velocita_mcp_element_not_found', 'Element not found.', 404 );
			}
			$changed_ids[] = $element_id;
			break;

		case 'replace':
			if ( empty( $input['confirm'] ) || ! velocita_mcp_confirm_ok( $input['confirm'] ) ) {
				velocita_mcp_audit( 'denied', $post->ID, 'confirm_required' );
				return velocita_mcp_error( 'velocita_mcp_confirm_required', 'replace requires confirm=true.', 400 );
			}
			if ( ! isset( $input['elements'] ) ) {
				return velocita_mcp_error( 'velocita_mcp_invalid_elements', 'elements is required.', 400 );
			}
			$decoded = velocita_mcp_validate_elements_for_ability( $input['elements'] );
			if ( is_wp_error( $decoded ) ) {
				return $decoded;
			}
			$elements    = $decoded;
			$changed_ids = velocita_mcp_collect_element_ids( $elements );
			break;

		default:
			return velocita_mcp_error( 'velocita_mcp_invalid_operation', 'Unknown operation.', 400 );
	}

	$check = velocita_mcp_validate_element_tree( $elements, velocita_builder_registered_widget_types() );
	if ( true !== $check ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_elements', 'Invalid elements after ' . $operation . ': ' . $check . '.', 400 );
	}

	$elements = velocita_mcp_save_elements( $post->ID, $elements );
	velocita_mcp_audit( 'manage_elements', $post->ID, $operation );

	return array(
		'document_id'    => (int) $post->ID,
		'changed_ids'    => array_values( array_unique( $changed_ids ) ),
		'elements_count' => velocita_builder_count_elements( $elements ),
		'modified'       => velocita_builder_get_post_modified_iso( get_post( $post->ID ) ),
	);
}

function velocita_mcp_execute_get_design_system( $input = null ) {
	$include_code = is_array( $input ) && ! empty( $input['include_code'] );
	$design       = velocita_builder_get_design_system();
	$has_css      = isset( $design['site']['globalCss'] ) && '' !== trim( (string) $design['site']['globalCss'] );
	$has_js       = ( isset( $design['site']['globalJsHead'] ) && '' !== trim( (string) $design['site']['globalJsHead'] ) )
		|| ( isset( $design['site']['globalJsBody'] ) && '' !== trim( (string) $design['site']['globalJsBody'] ) );

	if ( $include_code ) {
		if ( ! velocita_builder_user_can( 'code' ) ) {
			velocita_mcp_audit( 'denied', 0, 'code_required' );
			return velocita_mcp_error( 'mcp_code_required', 'The code capability is required to read custom CSS/JS.', 403 );
		}
	} else {
		unset( $design['site']['globalCss'], $design['site']['globalJsHead'], $design['site']['globalJsBody'] );
	}

	return array(
		'design_system'  => $design,
		'global_classes' => velocita_builder_get_global_classes(),
		'variables'      => velocita_builder_get_variables(),
		'breakpoints'    => velocita_get_breakpoints(),
		'hasGlobalCss'   => $has_css,
		'hasGlobalJs'    => $has_js,
		'include_code'   => (bool) $include_code,
	);
}

function velocita_mcp_execute_create_preview_link( $input ) {
	$post = velocita_mcp_require_document( isset( $input['id'] ) ? (int) $input['id'] : 0 );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	return array( 'url' => (string) get_preview_post_link( $post->ID ) );
}

function velocita_mcp_execute_list_widgets( $input = null ) {
	$types    = velocita_builder_registered_widget_types();
	$disabled = get_option( 'velocita_disabled_widgets', array() );
	$disabled = is_array( $disabled ) ? array_values( array_intersect( $types, array_map( 'sanitize_key', $disabled ) ) ) : array();
	return array(
		'types'      => array_values( $types ),
		'structural' => velocita_builder_structural_widget_types(),
		'disabled'   => $disabled,
		'count'      => count( $types ),
	);
}

function velocita_mcp_execute_list_widget_schemas( $input = null ) {
	$widgets = array();
	foreach ( velocita_mcp_widget_catalog() as $entry ) {
		$widgets[] = array(
			'schemaVersion' => (int) $entry['schemaVersion'],
			'type'          => $entry['type'],
			'label'         => $entry['label'],
			'group'         => $entry['group'],
			'requires'      => $entry['requires'],
			'structural'    => (bool) $entry['structural'],
		);
	}
	return array(
		'schemaVersion' => velocita_mcp_widget_catalog_version(),
		'count'         => count( $widgets ),
		'widgets'       => $widgets,
	);
}

function velocita_mcp_execute_get_widget_schema( $input ) {
	$type  = isset( $input['type'] ) && is_string( $input['type'] ) ? sanitize_key( $input['type'] ) : '';
	$entry = velocita_mcp_find_widget_schema( $type );
	if ( null === $entry ) {
		return velocita_mcp_error( 'velocita_mcp_widget_not_found', 'Widget not found.', 404 );
	}
	return $entry;
}

function velocita_mcp_execute_publish_document( $input ) {
	$input = is_array( $input ) ? $input : array();
	$post  = velocita_mcp_require_document( isset( $input['id'] ) ? (int) $input['id'] : 0 );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	$status = isset( $input['status'] ) ? sanitize_key( $input['status'] ) : 'draft';
	if ( ! in_array( $status, array( 'publish', 'private', 'draft' ), true ) ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_status', 'Status must be publish, private or draft.', 400 );
	}
	if ( in_array( $status, array( 'publish', 'private' ), true ) ) {
		if ( ! velocita_mcp_allow_publish() || ! current_user_can( velocita_mcp_publish_cap( $post->post_type ) ) ) {
			velocita_mcp_audit( 'denied', $post->ID, 'publish_not_allowed' );
			return velocita_mcp_error( 'velocita_mcp_forbidden_publish', 'Publishing is disabled or you cannot publish this document.', 403 );
		}
	}
	$updated = wp_update_post( array( 'ID' => $post->ID, 'post_status' => $status ), true );
	if ( is_wp_error( $updated ) ) {
		return $updated;
	}
	velocita_mcp_audit( 'publish_document', $post->ID, $status );
	return array(
		'id'     => (int) $post->ID,
		'status' => get_post_status( $post->ID ),
		'url'    => (string) get_permalink( $post->ID ),
	);
}

function velocita_mcp_execute_update_design_system( $input ) {
	$input = is_array( $input ) ? $input : array();
	if ( ! velocita_builder_user_can( 'design' ) ) {
		velocita_mcp_audit( 'denied', 0, 'design_forbidden' );
		return velocita_mcp_error( 'velocita_mcp_forbidden_design', 'You cannot edit the design system.', 403 );
	}
	if ( ! isset( $input['design_system'] ) && ! isset( $input['global_classes'] ) && ! isset( $input['variables'] ) ) {
		return velocita_mcp_error( 'velocita_mcp_invalid_design', 'At least one design section is required.', 400 );
	}

	$updated = array();
	if ( isset( $input['design_system'] ) ) {
		if ( ! is_array( $input['design_system'] ) ) {
			return velocita_mcp_error( 'velocita_mcp_invalid_design', 'design_system must be an object.', 400 );
		}
		if ( velocita_mcp_design_system_contains_code( $input['design_system'] ) && ! velocita_builder_user_can( 'code' ) ) {
			velocita_mcp_audit( 'denied', 0, 'code_required' );
			return velocita_mcp_error( 'mcp_code_required', 'The code capability is required to set global CSS/JS.', 403 );
		}
		$current = velocita_builder_get_design_system();
		$clean   = velocita_builder_sanitize_design_system( $input['design_system'], $current );
		update_option( 'velocita_design_system', wp_json_encode( $clean ), false );
		velocita_builder_reset_design_system_cache();
		$updated['design_system'] = true;
	}
	if ( isset( $input['global_classes'] ) ) {
		if ( ! is_array( $input['global_classes'] ) ) {
			return velocita_mcp_error( 'velocita_mcp_invalid_design', 'global_classes must be an array.', 400 );
		}
		$clean = velocita_builder_sanitize_global_classes( $input['global_classes'] );
		update_option( 'velocita_global_classes', wp_json_encode( $clean ), false );
		unset( $GLOBALS['velocita_global_classes_cache'], $GLOBALS['velocita_global_classes_css_cache'] );
		$updated['global_classes'] = true;
	}
	if ( isset( $input['variables'] ) ) {
		if ( ! is_array( $input['variables'] ) ) {
			return velocita_mcp_error( 'velocita_mcp_invalid_design', 'variables must be an array.', 400 );
		}
		$clean = velocita_builder_sanitize_variables( $input['variables'] );
		update_option( 'velocita_variables', wp_json_encode( $clean ), false );
		unset( $GLOBALS['velocita_variables_cache'] );
		$updated['variables'] = true;
	}

	velocita_builder_regenerate_all_css();
	velocita_mcp_audit( 'update_design_system', 0, implode( ',', array_keys( $updated ) ) );
	return array(
		'updated' => $updated,
		'keys'    => array_keys( $updated ),
	);
}

function velocita_mcp_execute_delete_document( $input ) {
	$input = is_array( $input ) ? $input : array();
	$post  = velocita_mcp_require_document( isset( $input['id'] ) ? (int) $input['id'] : 0 );
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	if ( ! current_user_can( 'delete_post', $post->ID ) ) {
		return velocita_mcp_error( 'velocita_mcp_forbidden_delete', 'You cannot delete this document.', 403 );
	}
	$force = ! empty( $input['force'] );
	if ( $force && ! velocita_mcp_confirm_ok( isset( $input['confirm'] ) ? $input['confirm'] : false ) ) {
		velocita_mcp_audit( 'denied', $post->ID, 'confirm_required' );
		return velocita_mcp_error( 'velocita_mcp_confirm_required', 'force delete requires confirm=true.', 400 );
	}

	$result = $force ? wp_delete_post( $post->ID, true ) : wp_trash_post( $post->ID );
	if ( ! $result ) {
		return velocita_mcp_error( 'velocita_mcp_delete_failed', 'The document could not be deleted.', 500 );
	}
	velocita_mcp_audit( 'delete_document', $post->ID, $force ? 'force' : 'trash' );
	return array(
		'id'      => (int) $post->ID,
		'deleted' => (bool) $result,
		'trashed' => ! $force,
	);
}

function velocita_mcp_execute_duplicate_document( $input ) {
	$input = is_array( $input ) ? $input : array();
	$post  = velocita_mcp_require_document( isset( $input['id'] ) ? (int) $input['id'] : 0 );
	if ( is_wp_error( $post ) ) {
		return $post;
	}

	$type = $post->post_type;
	if ( ! velocita_mcp_allowed_post_type( $type ) ) {
		return velocita_mcp_error( 'velocita_mcp_type_not_allowed', 'This post type is not available through MCP.', 400 );
	}
	$create_cap = 'page' === $type ? 'edit_pages' : 'edit_posts';
	if ( ! current_user_can( $create_cap ) ) {
		return velocita_mcp_error( 'velocita_mcp_forbidden_duplicate', 'You cannot duplicate this document.', 403 );
	}
	if ( in_array( $type, array( 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ), true ) && ! velocita_builder_user_can( 'templates' ) ) {
		return velocita_mcp_error( 'velocita_mcp_forbidden_duplicate', 'You cannot duplicate this document.', 403 );
	}

	$title = isset( $input['title'] ) ? sanitize_text_field( $input['title'] ) : '';
	if ( '' === $title ) {
		$title = trim( $post->post_title ) !== '' ? $post->post_title . ' (copia)' : 'Copia';
	}
	$new_id = wp_insert_post(
		array(
			'post_type'    => $type,
			'post_status'  => 'draft',
			'post_title'   => $title,
			'post_name'    => sanitize_title( $title ),
			'post_content' => '',
		),
		true
	);
	if ( is_wp_error( $new_id ) ) {
		return $new_id;
	}

	$elements = velocita_mcp_get_elements( $post->ID );
	if ( ! empty( $elements ) ) {
		if ( velocita_mcp_elements_contain_code( $elements ) && ! velocita_builder_user_can( 'code' ) ) {
			velocita_mcp_audit( 'denied', $post->ID, 'code_required' );
			wp_delete_post( $new_id, true );
			return velocita_mcp_error( 'mcp_code_required', 'The code capability is required to duplicate this document.', 403 );
		}
		$sanitized = velocita_builder_sanitize_elements( $elements );
		update_post_meta( $new_id, '_velocita_elements_json', wp_slash( wp_json_encode( $sanitized ) ) );
		update_post_meta( $new_id, '_velocita_element_count', velocita_builder_count_elements( $sanitized ) );
		velocita_builder_save_css_file( $new_id, $sanitized );
	}

	// Settings y SEO: nunca CSS/JS personalizado ni experimentos A/B.
	$copy_keys = array(
		'_velocita_page_layout',
		'_wp_page_template',
		'_velocita_hide_title',
		'_velocita_popup_enabled',
		'_velocita_seo_title',
		'_velocita_seo_description',
		'_velocita_seo_canonical',
		'_velocita_seo_image',
		'_velocita_seo_noindex',
	);
	foreach ( $copy_keys as $key ) {
		$value = get_post_meta( $post->ID, $key, true );
		if ( '' !== $value && null !== $value ) {
			update_post_meta( $new_id, $key, wp_slash( $value ) );
		}
	}

	velocita_mcp_audit( 'duplicate_document', $new_id, 'source=' . (int) $post->ID );
	return velocita_mcp_document_payload( $new_id );
}

function velocita_builder_register_ability_category() {
	static $done = false;
	if ( $done ) {
		return;
	}
	$done = true;
	if ( ! function_exists( 'wp_register_ability_category' ) ) {
		return;
	}
	wp_register_ability_category(
		'velocita',
		array(
			'label'       => 'Velocity Builder',
			'description' => 'Abilities exposed by Velocity Builder for AI clients.',
		)
	);
}

function velocita_builder_register_abilities() {
	static $done = false;
	if ( $done ) {
		return;
	}
	$done = true;
	if ( ! function_exists( 'wp_register_ability' ) ) {
		return;
	}
	if ( function_exists( 'wp_get_ability_category' ) && function_exists( 'wp_register_ability_category' ) && ! wp_get_ability_category( 'velocita' ) ) {
		velocita_builder_register_ability_category();
	}

	$read_meta = array(
		'show_in_rest' => true,
		'mcp'          => array( 'public' => true, 'type' => 'tool' ),
		'annotations'  => array( 'readonly' => true, 'idempotent' => true, 'destructive' => false ),
	);
	$write_meta = array(
		'show_in_rest' => true,
		'mcp'          => array( 'public' => true, 'type' => 'tool' ),
		'annotations'  => array( 'readonly' => false, 'idempotent' => false, 'destructive' => false ),
	);
	$destructive_meta = array(
		'show_in_rest' => true,
		'mcp'          => array( 'public' => true, 'type' => 'tool' ),
		'annotations'  => array( 'readonly' => false, 'idempotent' => false, 'destructive' => true ),
	);

	wp_register_ability(
		'velocita/get-site-info',
		array(
			'label'               => 'Get site info',
			'description'         => 'Returns the Velocity Builder version, WordPress version, widget count, post types, MCP status and the current user capabilities.',
			'category'            => 'velocita',
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_get_site_info',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/list-documents',
		array(
			'label'               => 'List documents',
			'description'         => 'Lists Velocity Builder documents the current user can edit. Supports type, status, search, page and per_page (1-100) filters.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'type'     => array( 'type' => 'string', 'description' => 'Document type (page, post, velocita_layout, velocita_loop_item, velocita_popup).' ),
					'status'   => array( 'type' => 'string', 'description' => 'Post status filter.' ),
					'search'   => array( 'type' => 'string', 'description' => 'Search title and slug.' ),
					'page'     => array( 'type' => 'integer', 'minimum' => 1, 'default' => 1 ),
					'per_page' => array( 'type' => 'integer', 'minimum' => 1, 'maximum' => 100, 'default' => 20 ),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_list_documents',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/get-document',
		array(
			'label'               => 'Get document',
			'description'         => 'Returns a Velocity Builder document with elements, modified timestamp, edit URL, preview URL, permalink and current user capabilities.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'id'           => array( 'type' => 'integer', 'minimum' => 1, 'description' => 'Document ID.' ),
					'include_code' => array( 'type' => 'boolean', 'default' => false, 'description' => 'Include custom CSS/JS when the user has the code capability.' ),
				),
				'required'             => array( 'id' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_get_document',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/validate-document',
		array(
			'label'               => 'Validate document',
			'description'         => 'Validates an element tree without writing: allowed widget types, unique IDs, max depth 10 and max 2000 elements. Returns valid, errors with code/path/message, count, maxDepth and warnings.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'elements' => array( 'type' => 'array', 'items' => array( 'type' => 'object' ), 'description' => 'Element tree to validate.' ),
					'strict'   => array( 'type' => 'boolean', 'default' => false, 'description' => 'Treat warnings (content/children not objects) as errors.' ),
				),
				'required'             => array( 'elements' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_validate_document',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/create-document',
		array(
			'label'               => 'Create document',
			'description'         => 'Creates a Velocity Builder draft. Publishing or private status requires publish_pages/publish_posts. Elements are sanitized server-side.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'title'    => array( 'type' => 'string', 'minLength' => 1, 'description' => 'Document title.' ),
					'slug'     => array( 'type' => 'string', 'description' => 'Optional slug.' ),
					'type'     => array( 'type' => 'string', 'enum' => array( 'page', 'post', 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ), 'default' => 'page' ),
					'layout'   => array( 'type' => 'string', 'enum' => array( 'default', 'canvas', 'full_width' ) ),
					'template' => array( 'type' => 'string', 'description' => 'Optional theme page template file.' ),
					'elements' => array( 'type' => 'array', 'items' => array( 'type' => 'object' ), 'description' => 'Optional element tree.' ),
					'status'   => array( 'type' => 'string', 'enum' => array( 'draft', 'pending', 'publish', 'private' ), 'default' => 'draft' ),
				),
				'required'             => array( 'title' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_create_document',
			'permission_callback' => 'velocita_mcp_permission_write',
			'meta'                => $write_meta,
		)
	);

	wp_register_ability(
		'velocita/update-document',
		array(
			'label'               => 'Update document',
			'description'         => 'Updates title, slug, status, layout, template, hide_title or elements. Supports optimistic conflict detection with expected_modified. Custom CSS/JS is not accepted.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'id'                => array( 'type' => 'integer', 'minimum' => 1 ),
					'expected_modified' => array( 'type' => 'string', 'description' => 'Timestamp from get-document.modified for optimistic locking.' ),
					'title'             => array( 'type' => 'string', 'minLength' => 1 ),
					'slug'              => array( 'type' => 'string' ),
					'status'            => array( 'type' => 'string', 'enum' => array( 'draft', 'pending', 'publish', 'private' ) ),
					'layout'            => array( 'type' => 'string', 'enum' => array( 'default', 'canvas', 'full_width' ) ),
					'template'          => array( 'type' => 'string' ),
					'hide_title'        => array( 'type' => 'boolean' ),
					'elements'          => array( 'type' => 'array', 'items' => array( 'type' => 'object' ) ),
				),
				'required'             => array( 'id' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_update_document',
			'permission_callback' => 'velocita_mcp_permission_write',
			'meta'                => $write_meta,
		)
	);

	wp_register_ability(
		'velocita/manage-elements',
		array(
			'label'               => 'Manage elements',
			'description'         => 'Inserts, updates, moves, duplicates, removes or replaces elements in a document. Validates widget types, unique IDs, depth (max 10) and total elements (max 2000).',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'document_id'       => array( 'type' => 'integer', 'minimum' => 1 ),
					'operation'         => array( 'type' => 'string', 'enum' => array( 'insert', 'update', 'move', 'duplicate', 'remove', 'replace' ) ),
					'expected_modified' => array( 'type' => 'string' ),
					'element_id'        => array( 'type' => 'string' ),
					'parent_id'         => array( 'type' => array( 'string', 'integer' ) ),
					'index'             => array( 'type' => 'integer', 'minimum' => 0 ),
					'element'           => array( 'type' => 'object' ),
					'elements'          => array( 'type' => 'array', 'items' => array( 'type' => 'object' ) ),
					'confirm'           => array( 'type' => 'boolean', 'description' => 'Required true for operation=replace.' ),
				),
				'required'             => array( 'document_id', 'operation' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_manage_elements',
			'permission_callback' => 'velocita_mcp_permission_write',
			'meta'                => $destructive_meta,
		)
	);

	wp_register_ability(
		'velocita/get-design-system',
		array(
			'label'               => 'Get design system',
			'description'         => 'Returns the Velocity design system, global classes, CSS variables and breakpoints. Custom CSS/JS is only included with include_code and the code capability.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'include_code' => array( 'type' => 'boolean', 'default' => false ),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_get_design_system',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/create-preview-link',
		array(
			'label'               => 'Create preview link',
			'description'         => 'Returns the preview URL for a document without changing any data.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array( 'id' => array( 'type' => 'integer', 'minimum' => 1 ) ),
				'required'             => array( 'id' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_create_preview_link',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/list-widgets',
		array(
			'label'               => 'List widgets',
			'description'         => 'Lists registered Velocity widget types, structural widgets, disabled widgets and the total count.',
			'category'            => 'velocita',
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_list_widgets',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/list-widget-schemas',
		array(
			'label'               => 'List widget schemas',
			'description'         => 'Lists the 93 Velocity widgets with schemaVersion, type, label, group, requires and structural flags. Does not include default content, contentSchema or controlHints; use get-widget-schema for full schemas.',
			'category'            => 'velocita',
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_list_widget_schemas',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/get-widget-schema',
		array(
			'label'               => 'Get widget schema',
			'description'         => 'Returns schemaVersion, contentSchema (JSON Schema), controlHints (inferred control metadata), requires, structural and defaultContent for a Velocity widget type. Unknown types return 404 velocita_mcp_widget_not_found.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'type' => array( 'type' => 'string', 'description' => 'Widget type key, e.g. heading or image_box.' ),
				),
				'required'             => array( 'type' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_get_widget_schema',
			'permission_callback' => 'velocita_mcp_permission_read',
			'meta'                => $read_meta,
		)
	);

	wp_register_ability(
		'velocita/publish-document',
		array(
			'label'               => 'Publish document',
			'description'         => 'Changes a document status to publish, private or draft. Publishing or private requires allow_publish and the matching publish capability.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'id'     => array( 'type' => 'integer', 'minimum' => 1 ),
					'status' => array( 'type' => 'string', 'enum' => array( 'publish', 'private', 'draft' ) ),
				),
				'required'             => array( 'id', 'status' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_publish_document',
			'permission_callback' => 'velocita_mcp_permission_write',
			'meta'                => $write_meta,
		)
	);

	wp_register_ability(
		'velocita/update-design-system',
		array(
			'label'               => 'Update design system',
			'description'         => 'Updates design system, global classes and/or CSS variables, then regenerates global CSS. Global CSS/JS requires the code capability.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'design_system'  => array( 'type' => 'object' ),
					'global_classes' => array( 'type' => 'array', 'items' => array( 'type' => 'object' ) ),
					'variables'      => array( 'type' => 'array', 'items' => array( 'type' => 'object' ) ),
				),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_update_design_system',
			'permission_callback' => 'velocita_mcp_permission_write',
			'meta'                => $write_meta,
		)
	);

	wp_register_ability(
		'velocita/delete-document',
		array(
			'label'               => 'Delete document',
			'description'         => 'Moves a document to trash, or permanently deletes it with force=true and confirm=true.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'id'      => array( 'type' => 'integer', 'minimum' => 1 ),
					'force'   => array( 'type' => 'boolean', 'default' => false ),
					'confirm' => array( 'type' => 'boolean', 'default' => false, 'description' => 'Required true when force is true.' ),
				),
				'required'             => array( 'id' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_delete_document',
			'permission_callback' => 'velocita_mcp_permission_write',
			'meta'                => $destructive_meta,
		)
	);

	wp_register_ability(
		'velocita/duplicate-document',
		array(
			'label'               => 'Duplicate document',
			'description'         => 'Creates a draft copy with elements, settings and SEO. Custom CSS/JS and A/B experiments are not copied.',
			'category'            => 'velocita',
			'input_schema'        => array(
				'type'                 => 'object',
				'properties'           => array(
					'id'    => array( 'type' => 'integer', 'minimum' => 1 ),
					'title' => array( 'type' => 'string' ),
				),
				'required'             => array( 'id' ),
				'additionalProperties' => false,
			),
			'output_schema'       => array( 'type' => 'object' ),
			'execute_callback'    => 'velocita_mcp_execute_duplicate_document',
			'permission_callback' => 'velocita_mcp_permission_write',
			'meta'                => $write_meta,
		)
	);
}

add_action( 'wp_abilities_api_categories_init', 'velocita_builder_register_ability_category' );
add_action( 'abilities_api_categories_init', 'velocita_builder_register_ability_category' );
add_action( 'wp_abilities_api_init', 'velocita_builder_register_abilities' );
add_action( 'abilities_api_init', 'velocita_builder_register_abilities' );
