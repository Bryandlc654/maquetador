<?php
/**
 * Velocity Builder - editor/ajax-templates
 *
 * AJAX de plantillas, loop items, kits y widgets globales.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Normaliza los parametros de listado de plantillas guardadas.
 *
 * `detail` devuelve el arbol completo (compatibilidad); sin el, solo
 * summaries ligeros. `id` limita el detalle a una plantilla concreta.
 */
function velocita_builder_normalize_template_list_args( $input = array() ) {
	$input    = is_array( $input ) ? $input : array();
	$paged    = isset( $input['paged'] ) ? (int) $input['paged'] : 1;
	$per_page = isset( $input['per_page'] ) ? (int) $input['per_page'] : 100;
	$search   = isset( $input['search'] ) ? trim( sanitize_text_field( (string) $input['search'] ) ) : '';
	$id       = isset( $input['id'] ) ? (int) $input['id'] : 0;
	$detail   = ! empty( $input['detail'] ) || ! empty( $input['full'] );

	if ( $paged < 1 ) {
		$paged = 1;
	}
	if ( $per_page < 1 ) {
		$per_page = 100;
	}
	$per_page = min( 200, $per_page );
	if ( function_exists( 'mb_substr' ) ) {
		$search = mb_substr( $search, 0, 100 );
	} else {
		$search = substr( $search, 0, 100 );
	}

	return array(
		'paged'    => $paged,
		'per_page' => $per_page,
		'search'   => $search,
		'id'       => $id,
		'detail'   => $detail,
	);
}

/**
 * Metadatos ligeros de las plantillas (sin `_velocita_elements_json`).
 */
function velocita_builder_get_template_meta_map( array $post_ids ) {
	global $wpdb;

	$post_ids = array_values( array_unique( array_filter( array_map( 'intval', $post_ids ) ) ) );
	$keys     = array(
		'_velocita_element_count',
		'_velocita_template_kind',
		'_velocita_template_category',
		'_velocita_template_description',
		'_velocita_template_tags',
	);
	if ( empty( $post_ids ) ) {
		return array();
	}

	$id_placeholders  = implode( ',', array_fill( 0, count( $post_ids ), '%d' ) );
	$key_placeholders = implode( ',', array_fill( 0, count( $keys ), '%s' ) );
	$sql = "SELECT post_id, meta_key, meta_value FROM {$wpdb->postmeta}"
		. " WHERE post_id IN ({$id_placeholders}) AND meta_key IN ({$key_placeholders})";
	$prepared = $wpdb->prepare( $sql, array_merge( $post_ids, $keys ) );
	if ( false === $prepared || null === $prepared ) {
		return array();
	}

	$map  = array();
	$rows = $wpdb->get_results( $prepared, ARRAY_A );
	foreach ( is_array( $rows ) ? $rows : array() as $row ) {
		$post_id = isset( $row['post_id'] ) ? (int) $row['post_id'] : 0;
		$key     = isset( $row['meta_key'] ) ? (string) $row['meta_key'] : '';
		if ( $post_id > 0 && in_array( $key, $keys, true ) ) {
			$map[ $post_id ][ $key ] = isset( $row['meta_value'] ) ? $row['meta_value'] : '';
		}
	}
	return $map;
}

/**
 * Summary ligero de una plantilla guardada (sin arbol de elementos).
 */
function velocita_builder_build_template_summary( $post, $meta = null ) {
	if ( ! $post instanceof WP_Post ) {
		return null;
	}
	$meta = is_array( $meta ) ? $meta : array();
	$tags = isset( $meta['_velocita_template_tags'] ) ? json_decode( (string) $meta['_velocita_template_tags'], true ) : array();
	if ( ! is_array( $tags ) ) {
		$tags = array();
	}
	$tags = array_values( array_filter( array_map( 'sanitize_text_field', $tags ) ) );

	$element_count = isset( $meta['_velocita_element_count'] ) && is_numeric( $meta['_velocita_element_count'] )
		? max( 0, (int) $meta['_velocita_element_count'] )
		: velocita_builder_get_element_count_for_post( $post->ID );

	$kind = isset( $meta['_velocita_template_kind'] ) ? (string) $meta['_velocita_template_kind'] : '';
	if ( ! in_array( $kind, array( 'page', 'section', 'element' ), true ) ) {
		$kind = 'section';
	}

	return array(
		'id'             => (string) $post->ID,
		'name'           => wp_kses_post( $post->post_title ),
		'kind'           => $kind,
		'category'       => isset( $meta['_velocita_template_category'] ) ? (string) $meta['_velocita_template_category'] : '',
		'tags'           => $tags,
		'description'    => isset( $meta['_velocita_template_description'] ) ? (string) $meta['_velocita_template_description'] : '',
		'createdAt'      => $post->post_date,
		'elementCount'   => $element_count,
		'elementsLoaded' => false,
	);
}

/**
 * Detalle completo de una plantilla (con elementos) para carga bajo demanda.
 */
function velocita_builder_get_template_detail( $id ) {
	$post = get_post( (int) $id );
	if ( ! $post instanceof WP_Post || 'velocita_template' !== $post->post_type ) {
		return null;
	}
	$meta  = array(
		'_velocita_element_count'       => get_post_meta( $post->ID, '_velocita_element_count', true ),
		'_velocita_template_kind'       => get_post_meta( $post->ID, '_velocita_template_kind', true ),
		'_velocita_template_category'   => get_post_meta( $post->ID, '_velocita_template_category', true ),
		'_velocita_template_description'=> get_post_meta( $post->ID, '_velocita_template_description', true ),
		'_velocita_template_tags'       => get_post_meta( $post->ID, '_velocita_template_tags', true ),
	);
	$summary = velocita_builder_build_template_summary( $post, $meta );
	if ( ! $summary ) {
		return null;
	}
	$elements = velocita_builder_decode_json_value( (string) get_post_meta( $post->ID, '_velocita_elements_json', true ) );
	$elements = is_array( $elements ) ? $elements : array();
	$summary['elements']       = $elements;
	$summary['elementCount']   = velocita_builder_count_elements( $elements );
	$summary['elementsLoaded'] = true;
	return $summary;
}

/**
 * Plantillas guardadas: summaries por defecto, detalle completo con
 * `detail`/`full` (compatibilidad con el payload antiguo).
 */
function velocita_builder_get_templates_data( $args = array() ) {
	$args = velocita_builder_normalize_template_list_args( $args );

	if ( $args['detail'] && $args['id'] > 0 ) {
		$detail = velocita_builder_get_template_detail( $args['id'] );
		return $detail ? array( $detail ) : array();
	}

	$query_args = array(
		'post_type'              => 'velocita_template',
		'posts_per_page'         => $args['per_page'],
		'paged'                  => $args['paged'],
		'post_status'            => 'publish',
		'orderby'                => 'date',
		'order'                  => 'DESC',
		'suppress_filters'       => true,
		'no_found_rows'          => true,
		'update_post_meta_cache' => false,
		'update_post_term_cache' => false,
	);
	if ( '' !== $args['search'] ) {
		$query_args['s'] = $args['search'];
	}

	if ( $args['detail'] ) {
		// Compatibilidad `full=1`: recorre todas las plantillas en lotes (sin
		// una unica consulta gigante) y devuelve el arbol completo.
		$templates = array();
		$paged     = 1;
		$max       = 100;
		do {
			$query_args['paged'] = $paged;
			$posts = get_posts( $query_args );
			foreach ( $posts as $post ) {
				$detail = velocita_builder_get_template_detail( $post->ID );
				if ( $detail ) {
					$templates[] = $detail;
				}
			}
			if ( count( $posts ) < (int) $query_args['posts_per_page'] ) {
				break;
			}
			$paged++;
		} while ( $paged <= $max );
		return $templates;
	}

	$posts = get_posts( $query_args );
	$meta_map  = velocita_builder_get_template_meta_map( wp_list_pluck( $posts, 'ID' ) );
	$templates = array();
	foreach ( $posts as $post ) {
		$summary = velocita_builder_build_template_summary(
			$post,
			isset( $meta_map[ $post->ID ] ) ? $meta_map[ $post->ID ] : array()
		);
		if ( $summary ) {
			$templates[] = $summary;
		}
	}
	return $templates;
}

/**
 * Total de plantillas publicadas (para paginacion/UI).
 */
function velocita_builder_count_templates() {
	$counts = wp_count_posts( 'velocita_template' );
	return isset( $counts->publish ) ? (int) $counts->publish : 0;
}

function velocita_builder_get_loop_items_data( $args = array() ) {
	// El Canvas necesita el arbol de cada Loop Item (no hay carga perezosa
	// sin tocarlo). El limite es explicito y filtrable; por encima de el los
	// elementos no se envian al editor.
	$args     = is_array( $args ) ? $args : array();
	$limit    = isset( $args['per_page'] ) ? (int) $args['per_page'] : 100;
	$limit    = max( 1, min( 200, (int) apply_filters( 'velocita_builder_loop_items_limit', $limit ) ) );
	$posts    = get_posts(
		array(
			'post_type'        => 'velocita_loop_item',
			'posts_per_page'   => $limit,
			'post_status'      => array( 'publish', 'draft', 'private' ),
			'orderby'          => 'date',
			'order'            => 'DESC',
			'suppress_filters' => true,
			'no_found_rows'    => true,
		)
	);
	$items = array();
	foreach ( $posts as $post ) {
		$elements_json = get_post_meta( $post->ID, '_velocita_elements_json', true );
		$elements = velocita_builder_decode_json_value( (string) $elements_json );
		if ( ! is_array( $elements ) ) {
			$elements = array();
		}
		$items[] = array(
			'id'        => (string) $post->ID,
			'name'      => $post->post_title,
			'elements'  => $elements,
			'createdAt' => $post->post_date,
		);
	}
	return $items;
}

function velocita_builder_ajax_save_loop_item() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'templates' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) );
	}

	$item_id  = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	$name     = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : 'Loop Item sin nombre';
	$elements = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';
	$decoded  = json_decode( $elements, true );
	if ( ! is_array( $decoded ) || empty( $decoded ) ) {
		wp_send_json_error( array( 'message' => __( 'El Loop Item necesita al menos un elemento.', 'velocity-builder' ) ) );
	}
	$decoded = velocita_builder_sanitize_elements( $decoded );

	if ( $item_id > 0 ) {
		if ( ! current_user_can( 'edit_post', $item_id ) || 'velocita_loop_item' !== get_post_type( $item_id ) ) {
			wp_send_json_error( array( 'message' => __( 'Loop Item no válido.', 'velocity-builder' ) ) );
		}
		wp_update_post( array( 'ID' => $item_id, 'post_title' => $name ) );
	} else {
		$item_id = wp_insert_post(
			array(
				'post_type'   => 'velocita_loop_item',
				'post_title'  => $name,
				'post_status' => 'publish',
			)
		);
		if ( is_wp_error( $item_id ) ) {
			wp_send_json_error( array( 'message' => $item_id->get_error_message() ) );
		}
	}

	update_post_meta( $item_id, '_velocita_elements_json', wp_slash( wp_json_encode( $decoded ) ) );
	velocita_builder_save_css_file( $item_id, $decoded );

	wp_send_json_success(
		array(
			'id'       => (string) $item_id,
			'name'     => get_post_field( 'post_title', $item_id ),
			'elements' => $decoded,
			'message'  => 'Loop Item guardado.',
		)
	);
}

add_action( 'wp_ajax_velocita_save_loop_item', 'velocita_builder_ajax_save_loop_item' );

function velocita_builder_ajax_delete_loop_item() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$item_id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $item_id <= 0 || ! current_user_can( 'delete_post', $item_id ) || 'velocita_loop_item' !== get_post_type( $item_id ) || ! velocita_builder_user_can( 'templates', $item_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Loop Item no válido.', 'velocity-builder' ) ) );
	}
	wp_trash_post( $item_id );
	wp_send_json_success( array( 'id' => (string) $item_id ) );
}

add_action( 'wp_ajax_velocita_delete_loop_item', 'velocita_builder_ajax_delete_loop_item' );

function velocita_builder_ajax_save_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'templates' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) ); }
	$name = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : 'Plantilla sin nombre';
	$elements_json = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';
	$decoded = json_decode( $elements_json, true );
	if ( ! is_array( $decoded ) ) { wp_send_json_error( array( 'message' => __( 'Elementos no válidos.', 'velocity-builder' ) ) ); }
	$decoded = apply_filters( 'velocita_before_save_elements', $decoded );

	$kind = isset( $_POST['kind'] ) ? sanitize_key( wp_unslash( $_POST['kind'] ) ) : 'section';
	if ( ! in_array( $kind, array( 'page', 'section', 'element' ), true ) ) {
		$kind = 'section';
	}
	$category = isset( $_POST['category'] ) ? sanitize_text_field( wp_unslash( $_POST['category'] ) ) : '';
	$description = isset( $_POST['description'] ) ? sanitize_textarea_field( wp_unslash( $_POST['description'] ) ) : '';
	$tags_raw = isset( $_POST['tags'] ) ? wp_unslash( $_POST['tags'] ) : '[]';
	$tags = json_decode( $tags_raw, true );
	if ( ! is_array( $tags ) ) {
		$tags = array_map( 'trim', explode( ',', (string) $tags_raw ) );
	}
	$tags = array_values( array_filter( array_map( 'sanitize_text_field', $tags ) ) );

	$post_id = wp_insert_post( array( 'post_type' => 'velocita_template', 'post_title' => $name, 'post_status' => 'publish' ) );
	if ( is_wp_error( $post_id ) ) { wp_send_json_error( array( 'message' => $post_id->get_error_message() ) ); }
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $decoded ) ) );
	update_post_meta( $post_id, '_velocita_template_kind', $kind );
	update_post_meta( $post_id, '_velocita_template_category', $category );
	update_post_meta( $post_id, '_velocita_template_description', $description );
	update_post_meta( $post_id, '_velocita_template_tags', wp_slash( wp_json_encode( $tags ) ) );

	wp_send_json_success( array(
		'id'          => (string) $post_id,
		'name'        => $name,
		'kind'        => $kind,
		'category'    => $category,
		'tags'        => $tags,
		'description' => $description,
		'createdAt'   => current_time( 'mysql' ),
		'elements'    => $decoded,
		'elementCount' => velocita_builder_count_elements( $decoded ),
		'elementsLoaded' => true,
	) );
}

add_action( 'wp_ajax_velocita_save_template', 'velocita_builder_ajax_save_template' );

function velocita_builder_ajax_update_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $id <= 0 || ! current_user_can( 'edit_post', $id ) || ! velocita_builder_user_can( 'templates', $id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para editar esta plantilla.', 'velocity-builder' ) ) );
	}
	if ( get_post_type( $id ) !== 'velocita_template' ) {
		wp_send_json_error( array( 'message' => __( 'El ID no corresponde a una plantilla.', 'velocity-builder' ) ) );
	}

	$post_update = array( 'ID' => $id );
	if ( isset( $_POST['name'] ) ) {
		$post_update['post_title'] = sanitize_text_field( wp_unslash( $_POST['name'] ) );
	}
	wp_update_post( $post_update );

	if ( isset( $_POST['elements'] ) ) {
		$elements = json_decode( wp_unslash( $_POST['elements'] ), true );
		if ( is_array( $elements ) ) {
			$elements = apply_filters( 'velocita_before_save_elements', $elements );
			update_post_meta( $id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
			// Refresca el CSS de las paginas que usan la plantilla enlazada.
			velocita_builder_regenerate_all_css();
		}
	}
	if ( isset( $_POST['kind'] ) ) {
		$kind = sanitize_key( wp_unslash( $_POST['kind'] ) );
		if ( in_array( $kind, array( 'page', 'section', 'element' ), true ) ) {
			update_post_meta( $id, '_velocita_template_kind', $kind );
		}
	}
	if ( isset( $_POST['category'] ) ) {
		update_post_meta( $id, '_velocita_template_category', sanitize_text_field( wp_unslash( $_POST['category'] ) ) );
	}
	if ( isset( $_POST['description'] ) ) {
		update_post_meta( $id, '_velocita_template_description', sanitize_textarea_field( wp_unslash( $_POST['description'] ) ) );
	}
	if ( isset( $_POST['tags'] ) ) {
		$tags = json_decode( wp_unslash( $_POST['tags'] ), true );
		$tags = is_array( $tags ) ? $tags : array();
		$tags = array_values( array_filter( array_map( 'sanitize_text_field', $tags ) ) );
		update_post_meta( $id, '_velocita_template_tags', wp_slash( wp_json_encode( $tags ) ) );
	}

	velocita_builder_log_audit( 'update_template', $id, get_the_title( $id ) );
	wp_send_json_success( array( 'message' => __( 'Plantilla actualizada.', 'velocity-builder' ) ) );
}

add_action( 'wp_ajax_velocita_update_template', 'velocita_builder_ajax_update_template' );

// AJAX: List templates
function velocita_builder_ajax_list_templates() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'builder' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) ); }

	// detail=1/full=1 devuelve el arbol completo (compatibilidad). Con `id`
	// devuelve solo esa plantilla, para la carga bajo demanda del panel.
	$detail = ( isset( $_POST['detail'] ) && '1' === (string) wp_unslash( $_POST['detail'] ) )
		|| ( isset( $_POST['full'] ) && '1' === (string) wp_unslash( $_POST['full'] ) );
	$id     = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;

	$args = array(
		'paged'    => isset( $_POST['paged'] ) ? intval( $_POST['paged'] ) : 1,
		'per_page' => isset( $_POST['per_page'] ) ? intval( $_POST['per_page'] ) : 100,
		'search'   => isset( $_POST['search'] ) ? wp_unslash( $_POST['search'] ) : '',
		'id'       => $id,
		'detail'   => $detail,
	);
	$templates = velocita_builder_get_templates_data( $args );
	$response  = array(
		'templates' => $templates,
		'detail'    => $detail,
		'version'   => 2,
	);
	if ( $detail && $id > 0 && ! empty( $templates ) ) {
		$response['template'] = $templates[0];
	}
	wp_send_json_success( $response );
}

add_action( 'wp_ajax_velocita_list_templates', 'velocita_builder_ajax_list_templates' );

// AJAX: Delete template
function velocita_builder_ajax_delete_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $id <= 0 || ! current_user_can( 'delete_post', $id ) || ! velocita_builder_user_can( 'templates', $id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para eliminar esta plantilla.', 'velocity-builder' ) ) );
	}
	if ( get_post_type( $id ) !== 'velocita_template' ) {
		wp_send_json_error( array( 'message' => __( 'El ID indicado no es una plantilla de Velocity.', 'velocity-builder' ) ) );
	}
	wp_delete_post( $id, true );
	wp_send_json_success( array( 'message' => __( 'Plantilla eliminada.', 'velocity-builder' ) ) );
}

add_action( 'wp_ajax_velocita_delete_template', 'velocita_builder_ajax_delete_template' );

// AJAX: Import complete kit (pages + templates + styles)
function velocita_builder_remap_kit_elements( $elements, $template_map, $component_map ) {
	if ( ! is_array( $elements ) ) {
		return array();
	}
	$result = array();
	foreach ( $elements as $element ) {
		if ( ! is_array( $element ) ) {
			continue;
		}
		if ( isset( $element['content'] ) && is_array( $element['content'] ) ) {
			if ( ! empty( $element['content']['templateId'] ) && isset( $template_map[ (string) $element['content']['templateId'] ] ) ) {
				$element['content']['templateId'] = $template_map[ (string) $element['content']['templateId'] ];
			}
			if ( ! empty( $element['content']['componentId'] ) && isset( $component_map[ (string) $element['content']['componentId'] ] ) ) {
				$element['content']['componentId'] = $component_map[ (string) $element['content']['componentId'] ];
			}
		}
		if ( ! empty( $element['children'] ) && is_array( $element['children'] ) ) {
			$element['children'] = velocita_builder_remap_kit_elements( $element['children'], $template_map, $component_map );
		}
		$result[] = $element;
	}
	return $result;
}

function velocita_builder_ajax_import_kit() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'import_kit', 10, 60 );

	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'import' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para importar el kit.', 'velocity-builder' ) ) );
	}

	$raw = isset( $_POST['kit'] ) ? wp_unslash( $_POST['kit'] ) : '';
	$kit = json_decode( $raw, true );
	if ( ! is_array( $kit ) || ( $kit['format'] ?? '' ) !== 'velocita-kit' ) {
		wp_send_json_error( array( 'message' => __( 'El archivo no es un kit de Velocity valido.', 'velocity-builder' ) ) );
	}

	$can_styles = velocita_builder_user_can( 'design' );
	$can_code   = velocita_builder_user_can( 'code' );
	$can_templates = velocita_builder_user_can( 'templates' );
	$imported_design = null;

	// Estilos globales.
	if ( $can_styles ) {
		if ( ! empty( $kit['designSystem'] ) && is_array( $kit['designSystem'] ) ) {
			$current = velocita_builder_get_design_system();
			if ( ! $can_code ) {
				if ( ! isset( $kit['designSystem']['site'] ) || ! is_array( $kit['designSystem']['site'] ) ) {
					$kit['designSystem']['site'] = array();
				}
				$kit['designSystem']['site']['globalCss'] = $current['site']['globalCss'] ?? '';
				$kit['designSystem']['site']['globalJsHead'] = $current['site']['globalJsHead'] ?? '';
				$kit['designSystem']['site']['globalJsBody'] = $current['site']['globalJsBody'] ?? '';
			}
			$imported_design = velocita_builder_sanitize_design_system( $kit['designSystem'], $current );
			update_option( 'velocita_design_system', wp_json_encode( $imported_design ), false );
		}
		if ( isset( $kit['classes'] ) && is_array( $kit['classes'] ) ) {
			update_option( 'velocita_global_classes', wp_json_encode( velocita_builder_sanitize_global_classes( $kit['classes'] ) ), false );
		}
		if ( isset( $kit['variables'] ) && is_array( $kit['variables'] ) ) {
			update_option( 'velocita_variables', wp_json_encode( velocita_builder_sanitize_variables( $kit['variables'] ) ), false );
		}
	}

	$component_map = array();
	$imported_components = array();
	if ( $can_templates && ! empty( $kit['components'] ) && is_array( $kit['components'] ) ) {
		foreach ( $kit['components'] as $component ) {
			if ( ! is_array( $component ) || empty( $component['elements'] ) || ! is_array( $component['elements'] ) ) {
				continue;
			}
			$elements = velocita_builder_sanitize_elements( $component['elements'] );
			$post_id = wp_insert_post(
				array(
					'post_type'   => 'velocita_component',
					'post_title'  => sanitize_text_field( $component['title'] ?? 'Componente importado' ),
					'post_status' => 'publish',
				)
			);
			if ( is_wp_error( $post_id ) ) {
				continue;
			}
			update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
			$component_map[ (string) ( $component['id'] ?? '' ) ] = (string) $post_id;
			$imported_components[] = array( 'id' => (string) $post_id, 'title' => get_the_title( $post_id ), 'elements' => $elements );
		}
		unset( $GLOBALS['velocita_component_cache'] );
	}

	$template_map = array();
	$imported_templates = array();
	if ( $can_templates && ! empty( $kit['templates'] ) && is_array( $kit['templates'] ) ) {
		$template_sources = array();
		// Fase 1: crear posts y mapa de IDs.
		foreach ( $kit['templates'] as $template ) {
			if ( ! is_array( $template ) || empty( $template['elements'] ) || ! is_array( $template['elements'] ) ) {
				continue;
			}
			$post_id = wp_insert_post(
				array(
					'post_type'   => 'velocita_template',
					'post_title'  => sanitize_text_field( $template['name'] ?? 'Plantilla importada' ),
					'post_status' => 'publish',
				)
			);
			if ( is_wp_error( $post_id ) ) {
				continue;
			}
			$template_map[ (string) ( $template['id'] ?? '' ) ] = (string) $post_id;
			$template_sources[] = array( 'post_id' => $post_id, 'template' => $template );
		}
		// Fase 2: elementos con referencias a otras plantillas ya resueltas.
		foreach ( $template_sources as $source ) {
			$template = $source['template'];
			$post_id  = $source['post_id'];
			$elements = velocita_builder_sanitize_elements( $template['elements'] );
			$elements = velocita_builder_remap_kit_elements( $elements, $template_map, $component_map );
			update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
			$kind = $template['kind'] ?? 'section';
			if ( ! in_array( $kind, array( 'page', 'section', 'element' ), true ) ) {
				$kind = 'section';
			}
			update_post_meta( $post_id, '_velocita_template_kind', $kind );
			update_post_meta( $post_id, '_velocita_template_category', sanitize_text_field( $template['category'] ?? '' ) );
			update_post_meta( $post_id, '_velocita_template_description', sanitize_textarea_field( $template['description'] ?? '' ) );
			$tags = isset( $template['tags'] ) && is_array( $template['tags'] ) ? array_map( 'sanitize_text_field', $template['tags'] ) : array();
			update_post_meta( $post_id, '_velocita_template_tags', wp_slash( wp_json_encode( $tags ) ) );
			$imported_templates[] = array(
				'id'          => (string) $post_id,
				'name'        => get_the_title( $post_id ),
				'elements'    => $elements,
				'createdAt'   => current_time( 'mysql' ),
				'kind'        => $kind,
				'category'    => $template['category'] ?? '',
				'tags'        => $tags,
				'description' => $template['description'] ?? '',
			);
		}
	}

	$imported_pages = array();
	if ( ! empty( $kit['pages'] ) && is_array( $kit['pages'] ) ) {
		foreach ( $kit['pages'] as $page ) {
			if ( ! is_array( $page ) || ! isset( $page['elements'] ) || ! is_array( $page['elements'] ) ) {
				continue;
			}
			$elements = velocita_builder_sanitize_elements( $page['elements'] );
			$elements = velocita_builder_remap_kit_elements( $elements, $template_map, $component_map );
			$status = $page['status'] ?? 'draft';
			if ( ! in_array( $status, array( 'publish', 'draft', 'private', 'pending' ), true ) ) {
				$status = 'draft';
			}
			if ( 'publish' === $status && ! current_user_can( 'publish_pages' ) ) {
				$status = 'draft';
			}
			$post_id = wp_insert_post(
				array(
					'post_type'    => 'page',
					'post_title'   => sanitize_text_field( $page['title'] ?? 'Pagina importada' ),
					'post_name'    => sanitize_title( $page['slug'] ?? '' ),
					'post_status'  => $status,
					'post_content' => '',
				)
			);
			if ( is_wp_error( $post_id ) ) {
				continue;
			}
			update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
			if ( ! empty( $page['layout'] ) && in_array( $page['layout'], array( 'default', 'canvas', 'full_width' ), true ) ) {
				update_post_meta( $post_id, '_velocita_page_layout', $page['layout'] );
			}
			if ( ! empty( $page['hideTitle'] ) ) {
				update_post_meta( $post_id, '_velocita_hide_title', '1' );
			}
			if ( ! empty( $page['pageTemplate'] ) && 'default' !== $page['pageTemplate'] ) {
				update_post_meta( $post_id, '_wp_page_template', sanitize_text_field( $page['pageTemplate'] ) );
			}
			velocita_builder_save_css_file( $post_id, $elements );
			$imported_pages[] = array(
				'id'          => (string) $post_id,
				'title'       => get_the_title( $post_id ),
				'slug'        => get_post_field( 'post_name', $post_id ),
				'status'      => $status,
				'permalink'   => get_permalink( $post_id ),
				'elements'    => $elements,
				'layout'      => $page['layout'] ?? 'default',
				'hideTitle'   => ! empty( $page['hideTitle'] ),
				'pageTemplate' => $page['pageTemplate'] ?? 'default',
			);
		}
	}

	unset( $GLOBALS['velocita_variables_cache'], $GLOBALS['velocita_global_classes_cache'], $GLOBALS['velocita_global_classes_css_cache'] );
	velocita_builder_regenerate_all_css();

	velocita_builder_log_audit( 'import_kit', 0, count( $imported_pages ) . ' paginas, ' . count( $imported_templates ) . ' plantillas' );

	wp_send_json_success(
		array(
			'message'    => 'Kit importado correctamente.',
			'templates'  => $imported_templates,
			'components' => $imported_components,
			'pages'      => $imported_pages,
			'design_system' => $can_styles ? $imported_design : null,
			'classes'    => $can_styles ? velocita_builder_get_global_classes() : null,
			'variables'  => $can_styles ? velocita_builder_get_variables() : null,
		)
	);
}

add_action( 'wp_ajax_velocita_import_kit', 'velocita_builder_ajax_import_kit' );

// AJAX: Make widget global
function velocita_builder_ajax_make_global() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'make_global', 30, 60 );
	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'templates' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) ); }
	$element_json = isset( $_POST['element'] ) ? wp_unslash( $_POST['element'] ) : '{}';
	$element = json_decode( $element_json, true );
	if ( ! is_array( $element ) || empty( $element['type'] ) ) { wp_send_json_error( array( 'message' => __( 'Elemento no valido.', 'velocity-builder' ) ) ); }
	$element = velocita_builder_sanitize_elements( array( $element ) );
	$element = $element[0];
	$global_id = 'gbl-' . wp_generate_uuid4();
	$element['globalId'] = $global_id;
	$post_id = wp_insert_post( array( 'post_type' => 'velocita_global', 'post_title' => $element['type'] . ' - ' . $global_id, 'post_status' => 'publish' ) );
	if ( is_wp_error( $post_id ) ) { wp_send_json_error( array( 'message' => $post_id->get_error_message() ) ); }
	update_post_meta( $post_id, '_velocita_global_element', wp_slash( wp_json_encode( $element ) ) );
	wp_send_json_success( array( 'globalId' => $global_id ) );
}

add_action( 'wp_ajax_velocita_make_global', 'velocita_builder_ajax_make_global' );

// AJAX: Get global widgets
function velocita_builder_ajax_get_globals() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'builder' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) ); }
	$posts = get_posts( array( 'post_type' => 'velocita_global', 'posts_per_page' => 100, 'post_status' => 'publish' ) );
	$globals = array();
	foreach ( $posts as $p ) {
		$el_json = get_post_meta( $p->ID, '_velocita_global_element', true );
		$el = json_decode( $el_json, true );
		if ( $el ) { $globals[] = $el; }
	}
	wp_send_json_success( array( 'globals' => $globals ) );
}

add_action( 'wp_ajax_velocita_get_globals', 'velocita_builder_ajax_get_globals' );
