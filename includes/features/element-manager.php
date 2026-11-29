<?php
/**
 * Velocita Builder - features/element-manager
 *
 * Catalogo de widgets por sitio y por rol.
 *
 * - Opcion `velocita_disabled_widgets`: tipos desactivados globalmente. Su
 *   render se suprime en el frontend, pero el JSON de la pagina se conserva.
 * - Opcion `velocita_hidden_widgets_roles`: mapa rol => tipos ocultos SOLO
 *   en la paleta/Finder del editor. El contenido publicado sigue igual.
 *
 * Los widgets estructurales (section, container, template, carousel) nunca se
 * pueden desactivar: mantienen el arbol editable y evitan callejones sin salida.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const VELOCITA_DISABLED_WIDGETS_OPTION     = 'velocita_disabled_widgets';
const VELOCITA_HIDDEN_WIDGETS_ROLES_OPTION = 'velocita_hidden_widgets_roles';

/**
 * Widgets que sostienen la estructura de la pagina y no se pueden desactivar.
 */
function velocita_builder_structural_widget_types() {
	return array( 'section', 'container', 'template', 'carousel' );
}

/**
 * Tipos registrados en el renderer PHP. En una peticion normal el registro
 * ya esta completo (init prioridad 5/20) cuando se usa esta funcion.
 */
function velocita_builder_registered_widget_types() {
	$types = array();
	if ( isset( $GLOBALS['velocita_widget_registry'] ) && is_array( $GLOBALS['velocita_widget_registry'] ) ) {
		$types = array_keys( $GLOBALS['velocita_widget_registry'] );
	}
	$types = array_map( 'sanitize_key', $types );
	return array_values( array_unique( array_filter( $types ) ) );
}

/**
 * Normaliza una lista de tipos contra los widgets registrados y excluye los
 * estructurales. Si el registro aun no existe (tests unitarios aislados),
 * acepta solo identificadores seguros para no perder configuraciones.
 */
function velocita_builder_sanitize_widget_types( $input, $strict = true ) {
	if ( ! is_array( $input ) ) {
		return array();
	}
	$registered = velocita_builder_registered_widget_types();
	$structural = velocita_builder_structural_widget_types();
	$clean      = array();
	foreach ( $input as $type ) {
		if ( ! is_string( $type ) ) {
			continue;
		}
		$type = sanitize_key( $type );
		if ( '' === $type || in_array( $type, $structural, true ) ) {
			continue;
		}
		if ( $strict && ! empty( $registered ) ) {
			if ( ! in_array( $type, $registered, true ) ) {
				continue;
			}
		} elseif ( ! preg_match( '/^[a-z0-9_]+$/', $type ) ) {
			continue;
		}
		$clean[ $type ] = true;
	}
	return array_keys( $clean );
}

/**
 * Normaliza el mapa rol => tipos ocultos. Solo roles existentes y nunca
 * administrator (conserva acceso total).
 */
function velocita_builder_sanitize_widget_roles( $input, $strict = true ) {
	if ( ! is_array( $input ) ) {
		return array();
	}
	$roles = wp_roles()->roles;
	$clean = array();
	foreach ( $input as $role => $types ) {
		$role = sanitize_key( $role );
		if ( '' === $role || 'administrator' === $role || ! isset( $roles[ $role ] ) ) {
			continue;
		}
		$types = velocita_builder_sanitize_widget_types( $types, $strict );
		if ( ! empty( $types ) ) {
			$clean[ $role ] = $types;
		}
	}
	return $clean;
}

function velocita_builder_get_disabled_widgets() {
	$stored = get_option( VELOCITA_DISABLED_WIDGETS_OPTION, array() );
	return velocita_builder_sanitize_widget_types( $stored, false );
}

function velocita_builder_get_hidden_widgets_roles() {
	$stored = get_option( VELOCITA_HIDDEN_WIDGETS_ROLES_OPTION, array() );
	return velocita_builder_sanitize_widget_roles( $stored, false );
}

/**
 * `true` si el tipo no debe imprimirse en el frontend. Consulta la opcion en
 * cada llamada; WordPress cachea `get_option` y la invalida al guardar.
 */
function velocita_builder_is_widget_disabled( $type ) {
	$type = sanitize_key( (string) $type );
	if ( '' === $type || in_array( $type, velocita_builder_structural_widget_types(), true ) ) {
		return false;
	}
	$disabled = get_option( VELOCITA_DISABLED_WIDGETS_OPTION, array() );
	return is_array( $disabled ) && in_array( $type, $disabled, true );
}

/**
 * Tipos del widget ocultos para alguno de los roles indicados. Solo afecta a
 * la paleta/Finder del editor.
 */
function velocita_builder_widget_hidden_for_roles( $type, $roles = null ) {
	$type = sanitize_key( (string) $type );
	if ( '' === $type || in_array( $type, velocita_builder_structural_widget_types(), true ) ) {
		return false;
	}
	if ( null === $roles ) {
		$user  = wp_get_current_user();
		$roles = (array) $user->roles;
	}
	$hidden = velocita_builder_get_hidden_widgets_roles();
	foreach ( (array) $roles as $role ) {
		$role = sanitize_key( $role );
		if ( isset( $hidden[ $role ] ) && in_array( $type, $hidden[ $role ], true ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Configuracion que consume el editor en `velocita_wp_config`. No incluye el
 * escaneo de uso: ese se pide bajo demanda por AJAX al abrir el manager.
 */
function velocita_builder_get_widget_visibility_config() {
	$roles = array();
	foreach ( wp_roles()->roles as $slug => $data ) {
		if ( 'administrator' === $slug ) {
			continue;
		}
		$roles[] = array(
			'slug'  => $slug,
			'label' => isset( $data['name'] ) ? $data['name'] : $slug,
		);
	}
	$user = wp_get_current_user();

	return array(
		'disabled'      => velocita_builder_get_disabled_widgets(),
		'hidden_roles'  => velocita_builder_get_hidden_widgets_roles(),
		'roles'         => $roles,
		'current_roles' => array_values( (array) $user->roles ),
		'structural'    => velocita_builder_structural_widget_types(),
		'can_edit'      => velocita_builder_user_can( 'design' ),
	);
}

/**
 * Recorre un arbol y devuelve los tipos presentes (una vez por pagina).
 */
function velocita_builder_collect_widget_types( $elements, &$types ) {
	if ( ! is_array( $elements ) ) {
		return;
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( ! empty( $el['type'] ) && is_string( $el['type'] ) ) {
			$type = sanitize_key( $el['type'] );
			if ( '' !== $type ) {
				$types[ $type ] = true;
			}
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			velocita_builder_collect_widget_types( $el['children'], $types );
		}
	}
}

/**
 * Cuenta en cuantas paginas/entradas aparece cada widget. Limite duro de 100
 * documentos con `_velocita_elements_json` para que el AJAX sea barato.
 */
function velocita_builder_count_widget_usage() {
	$limit = 100;
	$ids   = get_posts( array(
		'post_type'        => array( 'page', 'post' ),
		'post_status'      => 'any',
		'posts_per_page'   => $limit + 1,
		'fields'           => 'ids',
		'meta_key'         => '_velocita_elements_json',
		'orderby'          => 'ID',
		'order'            => 'ASC',
		'no_found_rows'    => true,
		'suppress_filters' => true,
	) );
	$limited = count( $ids ) > $limit;
	$ids     = array_slice( $ids, 0, $limit );
	$counts  = array();

	foreach ( $ids as $id ) {
		$raw = (string) get_post_meta( $id, '_velocita_elements_json', true );
		if ( '' === trim( $raw ) ) {
			continue;
		}
		$elements = velocita_builder_decode_json_value( $raw );
		if ( ! is_array( $elements ) ) {
			continue;
		}
		$types = array();
		velocita_builder_collect_widget_types( $elements, $types );
		foreach ( array_keys( $types ) as $type ) {
			if ( ! isset( $counts[ $type ] ) ) {
				$counts[ $type ] = 0;
			}
			$counts[ $type ]++;
		}
	}

	ksort( $counts );
	return array(
		'counts'  => $counts,
		'scanned' => count( $ids ),
		'limit'   => $limit,
		'limited' => $limited,
	);
}

/**
 * Decodifica un payload AJAX que puede llegar como array o JSON string.
 * Devuelve null si el JSON es invalido.
 */
function velocita_builder_decode_widget_payload( $raw ) {
	if ( is_array( $raw ) ) {
		return $raw;
	}
	if ( ! is_string( $raw ) || '' === trim( $raw ) ) {
		return array();
	}
	$decoded = json_decode( wp_unslash( $raw ), true );
	return is_array( $decoded ) ? $decoded : null;
}

function velocita_builder_ajax_save_widget_visibility() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para gestionar widgets.', 'velocita-builder' ) ), 403 );
	}
	velocita_builder_check_authenticated_rate_limit( 'save_widget_visibility', 30, 60 );

	$disabled_raw = isset( $_POST['disabled'] ) ? $_POST['disabled'] : '[]';
	$hidden_raw   = isset( $_POST['hidden_roles'] ) ? $_POST['hidden_roles'] : '{}';
	$disabled_in  = velocita_builder_decode_widget_payload( $disabled_raw );
	$hidden_in    = velocita_builder_decode_widget_payload( $hidden_raw );

	if ( null === $disabled_in || null === $hidden_in ) {
		wp_send_json_error( array( 'message' => __( 'La configuracion de widgets no es valida.', 'velocita-builder' ) ), 400 );
	}

	$disabled = velocita_builder_sanitize_widget_types( $disabled_in );
	$hidden   = velocita_builder_sanitize_widget_roles( $hidden_in );

	update_option( VELOCITA_DISABLED_WIDGETS_OPTION, $disabled, false );
	update_option( VELOCITA_HIDDEN_WIDGETS_ROLES_OPTION, $hidden, false );
	velocita_builder_log_audit( 'save_widget_visibility', 0, 'Element Manager' );

	wp_send_json_success( array(
		'message'      => __( 'Catalogo de widgets guardado.', 'velocita-builder' ),
		'disabled'     => $disabled,
		'hidden_roles' => $hidden,
	) );
}

add_action( 'wp_ajax_velocita_save_widget_visibility', 'velocita_builder_ajax_save_widget_visibility' );

function velocita_builder_ajax_widget_usage() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para consultar el uso de widgets.', 'velocita-builder' ) ), 403 );
	}

	wp_send_json_success( velocita_builder_count_widget_usage() );
}

add_action( 'wp_ajax_velocita_widget_usage', 'velocita_builder_ajax_widget_usage' );
