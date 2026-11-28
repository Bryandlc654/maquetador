<?php
/**
 * Velocita Builder - maintenance
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   P1-15 MAINTENANCE / COMING SOON
   ========================================================================== */

function velocita_builder_get_maintenance_settings() {
	$design = velocita_builder_get_design_system();
	$defaults = velocita_builder_design_system_defaults();
	$stored = isset( $design['site']['maintenance'] ) && is_array( $design['site']['maintenance'] )
		? $design['site']['maintenance']
		: $defaults['site']['maintenance'];
	$mode = isset( $stored['mode'] ) ? sanitize_key( $stored['mode'] ) : 'maintenance';
	if ( ! in_array( $mode, array( 'maintenance', 'coming_soon' ), true ) ) {
		$mode = 'maintenance';
	}
	return array(
		'enabled'       => ! empty( $stored['enabled'] ),
		'mode'          => $mode,
		'pageId'        => isset( $stored['pageId'] ) ? max( 0, intval( $stored['pageId'] ) ) : 0,
		'excludeAdmins' => ! isset( $stored['excludeAdmins'] ) || ! empty( $stored['excludeAdmins'] ),
	);
}

function velocita_builder_prepare_maintenance_assets( $page_id, $elements ) {
	wp_register_style( 'velocita-base', false );
	wp_enqueue_style( 'velocita-base' );
	velocita_builder_add_base_inline_css();

	$upload_dir = wp_upload_dir();
	$css_path = get_post_meta( $page_id, '_velocita_css_path', true );
	if ( empty( $css_path ) || ! file_exists( $upload_dir['basedir'] . '/' . $css_path ) ) {
		$css_path = velocita_builder_save_css_file( $page_id, $elements );
	}
	if ( ! empty( $css_path ) ) {
		$css_file = $upload_dir['basedir'] . '/' . $css_path;
		$version = file_exists( $css_file ) ? filemtime( $css_file ) : time();
		wp_enqueue_style( 'velocita-maintenance-css', $upload_dir['baseurl'] . '/' . $css_path, array( 'velocita-base' ), $version );
	}

	$flags = array( 'interactions' => false, 'motion' => false, 'interactive' => false );
	$interactive_types = array( 'accordion', 'tabs', 'carousel', 'image_slider', 'countdown', 'counter', 'flip_box' );
	$walk = function( $list ) use ( &$walk, &$flags, $interactive_types ) {
		if ( ! is_array( $list ) ) {
			return;
		}
		foreach ( $list as $el ) {
			if ( ! is_array( $el ) ) {
				continue;
			}
			$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
			if ( ! empty( $el['interactions'] ) || ! empty( $el['customAttributes'] ) ) {
				$flags['interactions'] = true;
			}
			if ( ! empty( $style['motionSticky'] ) || ! empty( $style['motionParallax'] )
				|| ! empty( $style['motionScrollVertical'] ) || ! empty( $style['motionScrollHorizontal'] )
				|| ! empty( $style['motionScrollRotate'] ) || ! empty( $style['motionScrollScale'] )
				|| ! empty( $style['motionScrollBlur'] ) || ! empty( $style['motionScrollOpacity'] )
				|| ! empty( $style['motionMouseTilt'] ) || ! empty( $style['motionMouseTrack'] )
				|| ! empty( $style['motionEntrance'] )
				|| ( ! empty( $style['animationType'] ) && 'none' !== $style['animationType'] ) ) {
				$flags['motion'] = true;
			}
			if ( isset( $el['type'] ) && in_array( $el['type'], $interactive_types, true ) ) {
				$flags['interactive'] = true;
			}
			if ( ! empty( $el['children'] ) ) {
				$walk( $el['children'] );
			}
		}
	};
	$walk( $elements );

	if ( $flags['interactions'] || $flags['interactive'] ) {
		$path = VELOCITA_BUILDER_DIR . 'assets/interactions.js';
		wp_enqueue_script( 'velocita-interactions', VELOCITA_BUILDER_URL . 'assets/interactions.js', array(), file_exists( $path ) ? filemtime( $path ) : '1.0.0', true );
	}
	if ( $flags['motion'] ) {
		$path = VELOCITA_BUILDER_DIR . 'assets/motion.js';
		wp_enqueue_script( 'velocita-motion', VELOCITA_BUILDER_URL . 'assets/motion.js', array(), file_exists( $path ) ? filemtime( $path ) : '1.0.0', true );
	}
}

function velocita_builder_maintenance_redirect() {
	if ( is_admin() || wp_doing_ajax() || wp_doing_cron() || defined( 'REST_REQUEST' ) ) {
		return;
	}
	if ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) {
		return;
	}
	if ( defined( 'WP_CLI' ) && WP_CLI ) {
		return;
	}
	if ( function_exists( 'wp_is_json_request' ) && wp_is_json_request() ) {
		return;
	}
	if ( is_feed() || is_robots() || is_trackback() || is_customize_preview() || is_login() ) {
		return;
	}

	$settings = velocita_builder_get_maintenance_settings();
	if ( empty( $settings['enabled'] ) ) {
		return;
	}
	if ( ! empty( $settings['excludeAdmins'] ) && current_user_can( 'manage_options' ) ) {
		return;
	}

	$page_id = intval( $settings['pageId'] );
	$elements = array();
	$title = get_bloginfo( 'name' );
	if ( $page_id > 0 ) {
		$page = get_post( $page_id );
		if ( $page instanceof WP_Post && 'page' === $page->post_type && 'publish' === $page->post_status ) {
			$raw = get_post_meta( $page_id, '_velocita_elements_json', true );
			if ( ! empty( $raw ) ) {
				$decoded = velocita_builder_decode_json_value( $raw );
				if ( is_array( $decoded ) ) {
					$elements = $decoded;
				}
			}
			if ( get_the_title( $page ) ) {
				$title = get_the_title( $page );
			}
		}
	}

	$GLOBALS['velocita_maintenance_post_id'] = $page_id;
	$GLOBALS['velocita_maintenance_context'] = array(
		'mode'     => $settings['mode'],
		'pageId'   => $page_id,
		'title'    => $title,
		'elements' => $elements,
	);

	if ( 'maintenance' === $settings['mode'] ) {
		status_header( 503 );
		header( 'Retry-After: 3600' );
	} else {
		status_header( 200 );
	}
	nocache_headers();
	header( 'X-Robots-Tag: noindex, nofollow', true );
	show_admin_bar( false );

	if ( $page_id > 0 && ! empty( $elements ) ) {
		velocita_builder_prepare_maintenance_assets( $page_id, $elements );
	}
	add_filter( 'pre_get_document_title', function() use ( $title ) {
		return $title;
	} );

	$template = VELOCITA_BUILDER_DIR . 'template-velocita-maintenance.php';
	if ( file_exists( $template ) ) {
		include $template;
		exit;
	}
}
add_action( 'template_redirect', 'velocita_builder_maintenance_redirect', 1 );

function velocita_builder_print_custom_code_head() {
	if ( is_admin() || is_feed() ) {
		return;
	}

	$design = velocita_builder_get_design_system();
	$site   = isset( $design['site'] ) && is_array( $design['site'] ) ? $design['site'] : array();
	$page   = ( is_singular() || ! empty( $GLOBALS['velocita_maintenance_post_id'] ) ) ? velocita_builder_get_page_custom_code() : array( 'css' => '', 'js_head' => '', 'js_body' => '' );

	echo velocita_builder_custom_css_markup( $page['css'], 'velocita-page-css' );
	echo velocita_builder_custom_js_markup( $site['globalJsHead'] ?? '', 'velocita-global-js-head' );
	echo velocita_builder_custom_js_markup( $page['js_head'], 'velocita-page-js-head' );
}
add_action( 'wp_head', 'velocita_builder_print_custom_code_head', 99 );

function velocita_builder_print_custom_code_body() {
	if ( is_admin() || is_feed() ) {
		return;
	}

	$design = velocita_builder_get_design_system();
	$site   = isset( $design['site'] ) && is_array( $design['site'] ) ? $design['site'] : array();
	$page   = ( is_singular() || ! empty( $GLOBALS['velocita_maintenance_post_id'] ) ) ? velocita_builder_get_page_custom_code() : array( 'css' => '', 'js_head' => '', 'js_body' => '' );

	echo velocita_builder_custom_js_markup( $site['globalJsBody'] ?? '', 'velocita-global-js-body' );
	echo velocita_builder_custom_js_markup( $page['js_body'], 'velocita-page-js-body' );
}
add_action( 'wp_footer', 'velocita_builder_print_custom_code_body', 1000 );

function velocita_builder_get_theme_archives_data() {
	$post_types = array();
	foreach ( get_post_types( array( 'public' => true ), 'objects' ) as $type ) {
		if ( in_array( $type->name, array( 'attachment', 'velocita_layout', 'velocita_template', 'velocita_component', 'velocita_popup' ), true ) ) {
			continue;
		}
		$post_types[] = array(
			'name'  => $type->name,
			'label' => isset( $type->labels->singular_name ) ? $type->labels->singular_name : $type->name,
		);
	}
	$taxonomies = array();
	foreach ( get_taxonomies( array( 'public' => true ), 'objects' ) as $taxonomy ) {
		$taxonomies[] = array(
			'name'  => $taxonomy->name,
			'label' => isset( $taxonomy->labels->singular_name ) ? $taxonomy->labels->singular_name : $taxonomy->name,
		);
	}
	return array( 'post_types' => $post_types, 'taxonomies' => $taxonomies );
}

/**
 * Decodes a JSON value stored in post meta. WordPress returns meta already
 * unslashed, but JSON unicode escapes (e.g. \u00ed) must survive until
 * json_decode. Try the raw value first and fall back to unslashing.
 */
function velocita_builder_decode_json_value( $raw ) {
	if ( is_array( $raw ) ) {
		return $raw;
	}
	$raw = (string) $raw;
	if ( '' === trim( $raw ) ) {
		return array();
	}
	$decoded = json_decode( $raw, true );
	if ( is_array( $decoded ) ) {
		return $decoded;
	}
	// Fallback para valores guardados con barras de mas (doble slash).
	// Nunca volver a llamar a esta funcion con el mismo valor: recursion infinita.
	$unslashed = wp_unslash( $raw );
	if ( $unslashed !== $raw ) {
		$decoded = json_decode( $unslashed, true );
		if ( is_array( $decoded ) ) {
			return $decoded;
		}
	}
	return array();
}

/**
 * Datos de una pagina/posta/plantilla para el editor.
 */
function velocita_builder_get_page_data( $p ) {
	if ( is_numeric( $p ) ) {
		$p = get_post( $p );
	}
	if ( ! $p instanceof WP_Post ) {
		return null;
	}

	$elements_meta = get_post_meta( $p->ID, '_velocita_elements_json', true );
	$elements = ! empty( $elements_meta ) ? velocita_builder_decode_json_value( $elements_meta ) : array();
	if ( ! is_array( $elements ) ) {
		$elements = array();
	}
	$page_data = array(
		'id'        => (string) $p->ID,
		'title'     => wp_kses_post( $p->post_title ),
		'slug'      => sanitize_title( $p->post_name ),
		'status'    => $p->post_status,
		'type'      => $p->post_type,
		'elements'  => $elements,
		'permalink' => get_permalink( $p->ID ),
		'layout'    => get_post_meta( $p->ID, '_velocita_page_layout', true ) ?: 'default',
		'hideTitle' => get_post_meta( $p->ID, '_velocita_hide_title', true ) === '1',
		'pageTemplate' => get_post_meta( $p->ID, '_wp_page_template', true ) ?: 'default',
		'featuredImageId' => (int) get_post_thumbnail_id( $p->ID ),
		'featuredImageUrl' => get_the_post_thumbnail_url( $p->ID, 'full' ) ?: '',
		'customCss' => (string) get_post_meta( $p->ID, '_velocita_page_custom_css', true ),
		'customJsHead' => (string) get_post_meta( $p->ID, '_velocita_page_custom_js_head', true ),
		'customJsBody' => (string) get_post_meta( $p->ID, '_velocita_page_custom_js_body', true ),
	);

	if ( 'velocita_layout' === $p->post_type ) {
		$page_data['template_type'] = get_post_meta( $p->ID, '_velocita_template_type', true );
		$conditions_json = get_post_meta( $p->ID, '_velocita_template_conditions', true );
		$page_data['template_conditions'] = json_decode( $conditions_json, true );
	}

	if ( 'velocita_popup' === $p->post_type ) {
		$triggers_raw = get_post_meta( $p->ID, '_velocita_popup_triggers', true );
		$page_data['popup_triggers'] = velocita_builder_decode_json_value( $triggers_raw );
		$page_data['popup_enabled']  = get_post_meta( $p->ID, '_velocita_popup_enabled', true ) === '1';
	}

	return $page_data;
}

/**
 * Arbol inicial que consume el editor (paginas, posts y plantillas).
 */
function velocita_builder_get_saved_pages_data() {
	$posts = get_posts( array(
		'post_type'      => array( 'page', 'post', 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ),
		'posts_per_page' => -1,
		'post_status'    => 'any',
	) );

	$saved_pages = array();
	foreach ( $posts as $p ) {
		if ( ! current_user_can( 'edit_post', $p->ID ) ) {
			continue;
		}
		$page_data = velocita_builder_get_page_data( $p );
		if ( $page_data ) {
			$saved_pages[] = $page_data;
		}
	}

	if ( empty( $saved_pages ) ) {
		$saved_pages[] = array(
			'id'        => 'default-home',
			'title'     => 'Pagina de Inicio Velocita',
			'slug'      => 'inicio-velocita',
			'status'    => 'draft',
			'type'      => 'page',
			'elements'  => array(),
			'permalink' => '',
			'layout'    => 'default',
			'hideTitle' => false,
			'pageTemplate' => 'default',
			'featuredImageId' => 0,
			'featuredImageUrl' => '',
			'customCss' => '',
			'customJsHead' => '',
			'customJsBody' => '',
		);
	}

	return $saved_pages;
}

