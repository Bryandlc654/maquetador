<?php
/**
 * Velocita Builder - features/maintenance
 *
 * Modo mantenimiento / proximamente.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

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
