<?php
/**
 * Velocita Builder - editor/ajax-templates
 *
 * AJAX de plantillas, loop items, kits y widgets globales.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// AJAX: Save template
function velocita_builder_get_templates_data() {
	$posts = get_posts(
		array(
			'post_type'        => 'velocita_template',
			'posts_per_page'   => 200,
			'post_status'      => 'publish',
			'orderby'          => 'date',
			'order'            => 'DESC',
			'suppress_filters' => true,
		)
	);
	$templates = array();
	foreach ( $posts as $post ) {
		$elements_json = get_post_meta( $post->ID, '_velocita_elements_json', true );
		$elements = velocita_builder_decode_json_value( (string) $elements_json );
		if ( ! is_array( $elements ) ) {
			$elements = array();
		}
		$tags = get_post_meta( $post->ID, '_velocita_template_tags', true );
		$tags = json_decode( (string) $tags, true );
		$templates[] = array(
			'id'          => (string) $post->ID,
			'name'        => $post->post_title,
			'elements'    => $elements,
			'createdAt'   => $post->post_date,
			'kind'        => get_post_meta( $post->ID, '_velocita_template_kind', true ) ?: 'section',
			'category'    => get_post_meta( $post->ID, '_velocita_template_category', true ) ?: '',
			'tags'        => is_array( $tags ) ? $tags : array(),
			'description' => get_post_meta( $post->ID, '_velocita_template_description', true ) ?: '',
		);
	}
	return $templates;
}

function velocita_builder_get_loop_items_data() {
	$posts = get_posts(
		array(
			'post_type'        => 'velocita_loop_item',
			'posts_per_page'   => 200,
			'post_status'      => array( 'publish', 'draft', 'private' ),
			'orderby'          => 'date',
			'order'            => 'DESC',
			'suppress_filters' => true,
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
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocita-builder' ) ) );
	}

	$item_id  = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	$name     = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : 'Loop Item sin nombre';
	$elements = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';
	$decoded  = json_decode( $elements, true );
	if ( ! is_array( $decoded ) || empty( $decoded ) ) {
		wp_send_json_error( array( 'message' => __( 'El Loop Item necesita al menos un elemento.', 'velocita-builder' ) ) );
	}
	$decoded = velocita_builder_sanitize_elements( $decoded );

	if ( $item_id > 0 ) {
		if ( ! current_user_can( 'edit_post', $item_id ) || 'velocita_loop_item' !== get_post_type( $item_id ) ) {
			wp_send_json_error( array( 'message' => __( 'Loop Item no válido.', 'velocita-builder' ) ) );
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
		wp_send_json_error( array( 'message' => __( 'Loop Item no válido.', 'velocita-builder' ) ) );
	}
	wp_trash_post( $item_id );
	wp_send_json_success( array( 'id' => (string) $item_id ) );
}

add_action( 'wp_ajax_velocita_delete_loop_item', 'velocita_builder_ajax_delete_loop_item' );

function velocita_builder_ajax_save_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'templates' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocita-builder' ) ) ); }
	$name = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : 'Plantilla sin nombre';
	$elements_json = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';
	$decoded = json_decode( $elements_json, true );
	if ( ! is_array( $decoded ) ) { wp_send_json_error( array( 'message' => __( 'Elementos no válidos.', 'velocita-builder' ) ) ); }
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
	) );
}

add_action( 'wp_ajax_velocita_save_template', 'velocita_builder_ajax_save_template' );

function velocita_builder_ajax_update_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $id <= 0 || ! current_user_can( 'edit_post', $id ) || ! velocita_builder_user_can( 'templates', $id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para editar esta plantilla.', 'velocita-builder' ) ) );
	}
	if ( get_post_type( $id ) !== 'velocita_template' ) {
		wp_send_json_error( array( 'message' => __( 'El ID no corresponde a una plantilla.', 'velocita-builder' ) ) );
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
	wp_send_json_success( array( 'message' => __( 'Plantilla actualizada.', 'velocita-builder' ) ) );
}

add_action( 'wp_ajax_velocita_update_template', 'velocita_builder_ajax_update_template' );

// AJAX: List templates
function velocita_builder_ajax_list_templates() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'builder' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocita-builder' ) ) ); }
	wp_send_json_success( array( 'templates' => velocita_builder_get_templates_data() ) );
}

add_action( 'wp_ajax_velocita_list_templates', 'velocita_builder_ajax_list_templates' );

// AJAX: Delete template
function velocita_builder_ajax_delete_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $id <= 0 || ! current_user_can( 'delete_post', $id ) || ! velocita_builder_user_can( 'templates', $id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para eliminar esta plantilla.', 'velocita-builder' ) ) );
	}
	if ( get_post_type( $id ) !== 'velocita_template' ) {
		wp_send_json_error( array( 'message' => __( 'El ID indicado no es una plantilla de Velocita.', 'velocita-builder' ) ) );
	}
	wp_delete_post( $id, true );
	wp_send_json_success( array( 'message' => __( 'Plantilla eliminada.', 'velocita-builder' ) ) );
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
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para importar el kit.', 'velocita-builder' ) ) );
	}

	$raw = isset( $_POST['kit'] ) ? wp_unslash( $_POST['kit'] ) : '';
	$kit = json_decode( $raw, true );
	if ( ! is_array( $kit ) || ( $kit['format'] ?? '' ) !== 'velocita-kit' ) {
		wp_send_json_error( array( 'message' => __( 'El archivo no es un kit de Velocita valido.', 'velocita-builder' ) ) );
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
	if ( ! current_user_can( 'edit_posts' ) || ! velocita_builder_user_can( 'templates' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocita-builder' ) ) ); }
	$element_json = isset( $_POST['element'] ) ? wp_unslash( $_POST['element'] ) : '{}';
	$element = json_decode( $element_json, true );
	if ( ! is_array( $element ) || empty( $element['type'] ) ) { wp_send_json_error( array( 'message' => __( 'Elemento no valido.', 'velocita-builder' ) ) ); }
	$element = velocita_builder_sanitize_elements( array( $element ) );
	$element = $element[0];
	$global_id = 'gbl-' . wp_generate_uuid4();
	$element['globalId'] = $global_id;
	$post_id = wp_insert_post( array( 'post_type' => 'velocita_global_widget', 'post_title' => $element['type'] . ' - ' . $global_id, 'post_status' => 'publish' ) );
	if ( is_wp_error( $post_id ) ) { wp_send_json_error( array( 'message' => $post_id->get_error_message() ) ); }
	update_post_meta( $post_id, '_velocita_global_element', wp_slash( wp_json_encode( $element ) ) );
	wp_send_json_success( array( 'globalId' => $global_id ) );
}

add_action( 'wp_ajax_velocita_make_global', 'velocita_builder_ajax_make_global' );

// AJAX: Get global widgets
function velocita_builder_ajax_get_globals() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'builder' ) ) { wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocita-builder' ) ) ); }
	$posts = get_posts( array( 'post_type' => 'velocita_global_widget', 'posts_per_page' => 100, 'post_status' => 'publish' ) );
	$globals = array();
	foreach ( $posts as $p ) {
		$el_json = get_post_meta( $p->ID, '_velocita_global_element', true );
		$el = json_decode( $el_json, true );
		if ( $el ) { $globals[] = $el; }
	}
	wp_send_json_success( array( 'globals' => $globals ) );
}

add_action( 'wp_ajax_velocita_get_globals', 'velocita_builder_ajax_get_globals' );
