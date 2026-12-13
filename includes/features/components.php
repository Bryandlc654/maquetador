<?php
/**
 * Velocity Builder - features/components
 *
 * Componentes reutilizables y sincronizacion de widgets globales.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_register_component_cpt() {
	register_post_type(
		'velocita_component',
		array(
			'labels' => array(
				'name'          => 'Componentes',
				'singular_name' => 'Componente',
			),
			'public'              => false,
			'show_ui'             => true,
			'show_in_menu'        => false,
			'exclude_from_search' => true,
			'supports'            => array( 'title' ),
			'capability_type'     => 'post',
		)
	);
}

add_action( 'init', 'velocita_builder_register_component_cpt', 10 );

function velocita_builder_get_component_elements( $component_id ) {
	$component_id = intval( $component_id );
	if ( $component_id <= 0 ) {
		return null;
	}
	if ( isset( $GLOBALS['velocita_component_cache'][ $component_id ] ) ) {
		return $GLOBALS['velocita_component_cache'][ $component_id ];
	}

	$post = get_post( $component_id );
	if ( ! $post || 'velocita_component' !== $post->post_type ) {
		$GLOBALS['velocita_component_cache'][ $component_id ] = null;
		return null;
	}

	$raw = get_post_meta( $component_id, '_velocita_elements_json', true );
	$elements = velocita_builder_decode_json_value( (string) $raw );
	if ( ! is_array( $elements ) ) {
		$elements = array();
	}

	$component = array(
		'id'       => (string) $component_id,
		'title'    => $post->post_title,
		'elements' => $elements,
	);
	$GLOBALS['velocita_component_cache'][ $component_id ] = $component;
	return $component;
}

function velocita_builder_get_components_data() {
	// La paleta no tiene todavia paginacion propia: el limite es explicito y
	// filtrable en lugar de silencioso. Para bibliotecas mayores, subir el
	// filtro (max 500 por peticion).
	$limit = max( 1, min( 500, (int) apply_filters( 'velocita_builder_components_limit', 100 ) ) );
	$posts = get_posts(
		array(
			'post_type'        => 'velocita_component',
			'post_status'      => 'publish',
			'numberposts'      => $limit,
			'orderby'          => 'title',
			'order'            => 'ASC',
			'suppress_filters' => true,
			'no_found_rows'    => true,
		)
	);

	$components = array();
	foreach ( $posts as $post ) {
		$component = velocita_builder_get_component_elements( $post->ID );
		if ( $component && ! empty( $component['elements'] ) ) {
			$components[] = $component;
		}
	}
	return $components;
}

/**
 * Mapa globalId => elemento, para resolver instancias globales en frontend.
 */
function velocita_builder_get_global_widgets_map() {
	if ( isset( $GLOBALS['velocita_globals_map'] ) ) {
		return $GLOBALS['velocita_globals_map'];
	}

	// El frontend necesita resolver cualquier instancia global: se recorren
	// todos los widgets en lotes pequenos (sin limite silencioso y sin una
	// unica consulta gigante).
	$batch    = max( 1, min( 500, (int) apply_filters( 'velocita_builder_global_widgets_batch_size', 300 ) ) );
	$paged    = 1;
	$max      = 100;
	$map      = array();
	do {
		$posts = get_posts(
			array(
				'post_type'        => 'velocita_global',
				'post_status'      => 'publish',
				'numberposts'      => $batch,
				'paged'            => $paged,
				'orderby'          => 'ID',
				'order'            => 'ASC',
				'suppress_filters' => true,
				'no_found_rows'    => true,
			)
		);

		foreach ( $posts as $post ) {
			$raw = get_post_meta( $post->ID, '_velocita_global_element', true );
			$element = velocita_builder_decode_json_value( (string) $raw );
			if ( ! is_array( $element ) || empty( $element['globalId'] ) ) {
				continue;
			}
			$map[ $element['globalId'] ] = array(
				'id'      => (string) $post->ID,
				'title'   => $post->post_title,
				'element' => $element,
			);
		}

		if ( count( $posts ) < $batch ) {
			break;
		}
		$paged++;
	} while ( $paged <= $max );

	$GLOBALS['velocita_globals_map'] = $map;
	return $map;
}

function velocita_builder_get_globals_data() {
	$globals = array();
	foreach ( velocita_builder_get_global_widgets_map() as $global_id => $entry ) {
		$globals[] = array(
			'id'       => $entry['id'],
			'globalId' => $global_id,
			'title'    => $entry['title'],
			'element'  => $entry['element'],
		);
	}
	return $globals;
}

/** Aplica overrides de instancia a un arbol de componente. */
function velocita_builder_apply_component_overrides( $elements, $overrides ) {
	if ( ! is_array( $elements ) ) {
		return array();
	}
	if ( ! is_array( $overrides ) ) {
		$overrides = array();
	}

	$result = array();
	foreach ( $elements as $element ) {
		if ( ! is_array( $element ) ) {
			continue;
		}
		$element_id = isset( $element['id'] ) ? $element['id'] : '';
		if ( $element_id !== '' && isset( $overrides[ $element_id ] ) && is_array( $overrides[ $element_id ] ) ) {
			$override = $overrides[ $element_id ];
			foreach ( array( 'text', 'subtext', 'label' ) as $field ) {
				if ( isset( $override[ $field ] ) ) {
					$element['content'][ $field ] = $override[ $field ];
				}
			}
			if ( ! empty( $override['style'] ) && is_array( $override['style'] ) ) {
				$element['style'] = array_merge(
					isset( $element['style'] ) && is_array( $element['style'] ) ? $element['style'] : array(),
					velocita_builder_sanitize_class_styles( $override['style'] )
				);
			}
		}
		if ( ! empty( $element['children'] ) && is_array( $element['children'] ) ) {
			$element['children'] = velocita_builder_apply_component_overrides( $element['children'], $overrides );
		}
		$result[] = $element;
	}
	return $result;
}

function velocita_builder_fill_component_slots( $elements, $slot_children ) {
	if ( ! is_array( $elements ) ) {
		return array();
	}
	$result = array();
	foreach ( $elements as $element ) {
		if ( ! is_array( $element ) ) {
			continue;
		}
		if ( ! empty( $element['content']['componentSlot'] ) ) {
			$element['children'] = is_array( $slot_children ) ? $slot_children : array();
		} elseif ( ! empty( $element['children'] ) && is_array( $element['children'] ) ) {
			$element['children'] = velocita_builder_fill_component_slots( $element['children'], $slot_children );
		}
		$result[] = $element;
	}
	return $result;
}

function velocita_builder_tree_has_slot( $elements ) {
	foreach ( (array) $elements as $element ) {
		if ( ! empty( $element['content']['componentSlot'] ) ) {
			return true;
		}
		if ( ! empty( $element['children'] ) && velocita_builder_tree_has_slot( $element['children'] ) ) {
			return true;
		}
	}
	return false;
}

function velocita_builder_ajax_create_component() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'create_component', 30, 60 );

	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'templates' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para crear componentes.', 'velocity-builder' ) ) );
	}

	$title = isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : 'Componente';
	$raw   = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';
	$elements = json_decode( $raw, true );
	if ( ! is_array( $elements ) || empty( $elements ) ) {
		wp_send_json_error( array( 'message' => __( 'El componente no tiene elementos.', 'velocity-builder' ) ) );
	}
	$elements = velocita_builder_sanitize_elements( $elements );

	$post_id = wp_insert_post(
		array(
			'post_type'   => 'velocita_component',
			'post_title'  => $title !== '' ? $title : 'Componente',
			'post_status' => 'publish',
		)
	);
	if ( is_wp_error( $post_id ) ) {
		wp_send_json_error( array( 'message' => $post_id->get_error_message() ) );
	}

	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	velocita_builder_log_audit( 'create_component', $post_id, $title );

	wp_send_json_success(
		array(
			'component' => array(
				'id'       => (string) $post_id,
				'title'    => get_the_title( $post_id ),
				'elements' => $elements,
			),
		)
	);
}

add_action( 'wp_ajax_velocita_create_component', 'velocita_builder_ajax_create_component' );

function velocita_builder_ajax_save_component() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_component', 60, 60 );

	$id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $id <= 0 || ! current_user_can( 'edit_post', $id ) || ! velocita_builder_user_can( 'templates', $id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para guardar este componente.', 'velocity-builder' ) ) );
	}
	$post = get_post( $id );
	if ( ! $post || 'velocita_component' !== $post->post_type ) {
		wp_send_json_error( array( 'message' => __( 'El ID no corresponde a un componente.', 'velocity-builder' ) ) );
	}

	if ( isset( $_POST['title'] ) ) {
		wp_update_post(
			array(
				'ID'         => $id,
				'post_title' => sanitize_text_field( wp_unslash( $_POST['title'] ) ),
			)
		);
	}

	if ( isset( $_POST['elements'] ) ) {
		$elements = json_decode( wp_unslash( $_POST['elements'] ), true );
		if ( ! is_array( $elements ) ) {
			wp_send_json_error( array( 'message' => __( 'Los elementos del componente no son validos.', 'velocity-builder' ) ) );
		}
		$elements = velocita_builder_sanitize_elements( $elements );
		update_post_meta( $id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
		unset( $GLOBALS['velocita_component_cache'][ $id ] );
		// Las paginas que usan el componente deben regenerar su CSS.
		velocita_builder_regenerate_all_css();
	}

	velocita_builder_log_audit( 'save_component', $id, get_the_title( $id ) );
	wp_send_json_success(
		array(
			'message'   => 'Componente guardado.',
			'component' => velocita_builder_get_component_elements( $id ),
		)
	);
}

add_action( 'wp_ajax_velocita_save_component', 'velocita_builder_ajax_save_component' );

function velocita_builder_ajax_delete_component() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $id <= 0 || ! current_user_can( 'delete_post', $id ) || ! velocita_builder_user_can( 'templates', $id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para eliminar este componente.', 'velocity-builder' ) ) );
	}
	if ( get_post_type( $id ) !== 'velocita_component' ) {
		wp_send_json_error( array( 'message' => __( 'El ID no corresponde a un componente.', 'velocity-builder' ) ) );
	}
	wp_delete_post( $id, true );
	unset( $GLOBALS['velocita_component_cache'][ $id ] );
	velocita_builder_regenerate_all_css();
	wp_send_json_success( array( 'message' => __( 'Componente eliminado.', 'velocity-builder' ) ) );
}

add_action( 'wp_ajax_velocita_delete_component', 'velocita_builder_ajax_delete_component' );

function velocita_builder_ajax_update_global() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'update_global', 60, 60 );

	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'templates' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para sincronizar el widget global.', 'velocity-builder' ) ) );
	}

	$global_id = isset( $_POST['global_id'] ) ? sanitize_text_field( wp_unslash( $_POST['global_id'] ) ) : '';
	$raw       = isset( $_POST['element'] ) ? wp_unslash( $_POST['element'] ) : '{}';
	$element   = json_decode( $raw, true );
	if ( $global_id === '' || ! is_array( $element ) ) {
		wp_send_json_error( array( 'message' => __( 'Datos del widget global no validos.', 'velocity-builder' ) ) );
	}

	$map = velocita_builder_get_global_widgets_map();
	if ( empty( $map[ $global_id ] ) ) {
		wp_send_json_error( array( 'message' => __( 'Widget global no encontrado.', 'velocity-builder' ) ) );
	}
	$post_id = intval( $map[ $global_id ]['id'] );
	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes sobre este widget global.', 'velocity-builder' ) ) );
	}

	$element['globalId'] = $global_id;
	$element['id']       = $global_id; // estable dentro del widget global
	$element             = velocita_builder_sanitize_elements( array( $element ) );
	$element             = $element[0];

	update_post_meta( $post_id, '_velocita_global_element', wp_slash( wp_json_encode( $element ) ) );
	unset( $GLOBALS['velocita_globals_map'] );
	velocita_builder_regenerate_all_css();
	velocita_builder_log_audit( 'update_global', $post_id, $global_id );

	wp_send_json_success(
		array(
			'message'  => 'Widget global sincronizado.',
			'globalId' => $global_id,
			'element'  => $element,
		)
	);
}

add_action( 'wp_ajax_velocita_update_global', 'velocita_builder_ajax_update_global' );
