<?php
/**
 * Velocity Builder - render/frontend
 *
 * Render del frontend y carga condicional de assets publicos.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_render_element( $el, $post_id = 0, $depth = 0 ) {
	if ( ! is_array( $el ) || $depth > 12 ) {
		return '';
	}
	// Elements hidden from the Structure panel are not printed on the frontend.
	if ( ! empty( $el['isHidden'] ) ) {
		return '';
	}

	// P0-06: las instancias de widgets globales se resuelven desde su origen.
	$instance_global_id = ! empty( $el['globalId'] ) ? $el['globalId'] : '';
	if ( $instance_global_id ) {
		$globals_map = velocita_builder_get_global_widgets_map();
		if ( ! empty( $globals_map[ $instance_global_id ]['element'] ) && is_array( $globals_map[ $instance_global_id ]['element'] ) ) {
			$instance_id = isset( $el['id'] ) ? $el['id'] : '';
			$instance_custom_attributes = isset( $el['customAttributes'] ) ? $el['customAttributes'] : array();
			$instance_interactions = isset( $el['interactions'] ) ? $el['interactions'] : array();
			$el = $globals_map[ $instance_global_id ]['element'];
			$el['id'] = $instance_id;
			$el['globalId'] = $instance_global_id;
			if ( ! empty( $instance_custom_attributes ) ) {
				$el['customAttributes'] = $instance_custom_attributes;
			}
			if ( ! empty( $instance_interactions ) ) {
				$el['interactions'] = $instance_interactions;
			}
		}
	}

	$type = isset( $el['type'] ) ? $el['type'] : '';

	// Element Manager: un widget desactivado en el sitio no imprime HTML. El
	// JSON de la pagina se conserva y los estructurales nunca llegan aqui.
	if ( '' !== $type && velocita_builder_is_widget_disabled( $type ) ) {
		return '';
	}

	$id   = isset( $el['id'] ) ? esc_attr( $el['id'] ) : '';
	$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
	foreach ( array( 'text', 'subtext', 'label', 'alt' ) as $inline_tag_field ) {
		if ( isset( $content[ $inline_tag_field ] ) && is_string( $content[ $inline_tag_field ] ) ) {
			$content[ $inline_tag_field ] = velocita_builder_resolve_inline_tags( $content[ $inline_tag_field ], $post_id );
		}
	}
	$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
	$children = isset( $el['children'] ) && is_array( $el['children'] ) ? $el['children'] : array();

	$css_class = 'vb-el-' . esc_attr( $id ) . ' vb-type-' . sanitize_html_class( $type );
	$global_classes = '';
	if ( ! empty( $style['classes'] ) ) {
		foreach ( velocita_builder_sanitize_class_ids( $style['classes'] ) as $class_id ) {
			$global_classes .= ' vb-class-' . $class_id;
		}
	}
	$local_class = ! empty( $style['localClass']['name'] ) ? ' vb-local-' . sanitize_html_class( $id ) : '';
	$custom_class = isset( $style['customClass'] ) && $style['customClass'] !== '' ? ' ' . esc_attr( $style['customClass'] ) : '';
	$base_class = $css_class . $global_classes . $local_class . $custom_class;

	// P0-06: componente reutilizable con overrides y slots.
	if ( 'component' === $type ) {
		$component_id = isset( $content['componentId'] ) ? intval( $content['componentId'] ) : 0;
		$component    = velocita_builder_get_component_elements( $component_id );
		$overrides    = isset( $content['componentOverrides'] ) && is_array( $content['componentOverrides'] ) ? $content['componentOverrides'] : array();
		$inner        = '';

		if ( $component ) {
			$resolved  = velocita_builder_apply_component_overrides( $component['elements'], $overrides );
			$has_slot  = velocita_builder_tree_has_slot( $resolved );
			$resolved  = velocita_builder_fill_component_slots( $resolved, $children );
			foreach ( $resolved as $child ) {
				$inner .= velocita_builder_render_element( $child, $post_id, $depth + 1 );
			}
			if ( ! $has_slot && ! empty( $children ) ) {
				foreach ( $children as $slot_child ) {
					$inner .= velocita_builder_render_element( $slot_child, $post_id, $depth + 1 );
				}
			}
		} else {
			$inner = '<div style="padding:16px;text-align:center;color:#b45309;font-size:11px">Componente no encontrado</div>';
		}

		return velocita_builder_apply_element_extras(
			'<div class="vb-component-instance ' . esc_attr( $base_class ) . '" data-vb-instance="' . esc_attr( $id ) . '">' . $inner . '</div>',
			$el
		);
	}

	$resolve_text = function( $text, $content_field ) use ( $el, $post_id ) {
		if ( empty( $text ) ) return '';
		$resolved_text = $text;
		$db = isset( $el['dynamicBinding'] ) && is_array( $el['dynamicBinding'] ) ? $el['dynamicBinding'] : array();
		if ( ! empty( $db['enabled'] ) && ! empty( $db['fieldKey'] ) ) {
			$field = $db['fieldKey'];
			$fallback = isset( $db['fallbackValue'] ) ? $db['fallbackValue'] : $text;
			$resolved = velocita_builder_resolve_dynamic_text( $text, $field, $post_id, $db );
			$resolved_text = ! empty( $resolved ) && $resolved !== $text ? $resolved : $fallback;
		}
		return velocita_builder_resolve_inline_tags( $resolved_text, $post_id );
	};

	$children_html = '';
	foreach ( $children as $child ) {
		$children_html .= velocita_builder_render_element( $child, $post_id, $depth + 1 );
	}

	if ( isset( $GLOBALS['velocita_widget_registry'][ $type ] ) ) {
		$widget_html = call_user_func( $GLOBALS['velocita_widget_registry'][ $type ], $el, $children_html, $base_class, $resolve_text, $post_id );
		return velocita_builder_apply_element_extras( $widget_html, $el );
	}

	return velocita_builder_apply_element_extras(
		'<div class="' . esc_attr( $base_class ) . '">Elemento desconocido: ' . esc_html( $type ) . '</div>',
		$el
	);
}

function velocita_builder_render_elements( $elements, $post_id = 0 ) {
	if ( empty( $elements ) || ! is_array( $elements ) ) {
		return '';
	}
	$html = '';
	foreach ( $elements as $el ) {
		$html .= velocita_builder_render_element( $el, $post_id );
	}
	return $html;
}

/**
 * Remueve filtros conflictivos de the_content para paginas de Velocity Builder.
 */
function velocita_builder_disable_conflicting_filters() {
	if ( ! is_singular() ) {
		return;
	}
	$post = get_queried_object();
	if ( ! is_a( $post, 'WP_Post' ) ) {
		return;
	}
	$elements_meta = get_post_meta( $post->ID, '_velocita_elements_json', true );
	if ( empty( $elements_meta ) ) {
		return;
	}
	remove_filter( 'the_content', 'wpautop' );
	remove_filter( 'the_content', 'wptexturize' );
	remove_filter( 'the_content', 'do_blocks' );
	remove_filter( 'the_content', 'convert_smilies' );
	remove_filter( 'the_content', 'shortcode_unautop' );
	remove_filter( 'the_content', 'prepend_attachment' );
}

add_action( 'wp', 'velocita_builder_disable_conflicting_filters', 0 );

/**
 * Filtro the_content: reemplaza contenido por el renderizado del JSON builder.
 */
function velocita_builder_frontend_render( $content ) {
	static $rendering = false;
	if ( $rendering ) {
		return $content;
	}
	$the_post = null;
	global $post;
	if ( is_a( $post, 'WP_Post' ) ) {
		$the_post = $post;
	} else {
		$qp = get_queried_object();
		if ( is_a( $qp, 'WP_Post' ) ) {
			$the_post = $qp;
		}
	}

	if ( ! $the_post ) {
		return $content;
	}

	$elements_meta = get_post_meta( $the_post->ID, '_velocita_elements_json', true );

	if ( empty( $elements_meta ) ) {
		return $content;
	}

	remove_filter( 'the_content', 'wpautop' );
	remove_filter( 'the_content', 'wptexturize' );
	remove_filter( 'the_content', 'do_blocks' );
	remove_filter( 'the_content', 'convert_smilies' );
	remove_filter( 'the_content', 'shortcode_unautop' );
	remove_filter( 'the_content', 'prepend_attachment' );

	$elements = velocita_builder_decode_json_value( $elements_meta );

	if ( ! is_array( $elements ) || empty( $elements ) ) {
		return $content;
	}

	$rendering = true;
	try {
		$html = velocita_builder_render_elements( $elements, $the_post->ID );
	} finally {
		$rendering = false;
	}
	return $html;
}

add_filter( 'the_content', 'velocita_builder_frontend_render', 1 );

/**
 * Enqueue CSS generado para paginas construidas con Velocity Builder.
 */
/**
 * P0-09: carga interactions.js solo si la pagina/plantilla contiene widgets
 * interactivos.
 */
function velocita_builder_enqueue_interactions() {
	if ( is_admin() ) {
		return;
	}
	$types = array( 'accordion', 'tabs', 'carousel', 'image_slider', 'countdown', 'counter', 'flip_box' );
	$needed = false;
	foreach ( $types as $type ) {
		if ( velocita_builder_context_has_widget( $type ) ) {
			$needed = true;
			break;
		}
	}
	if ( ! $needed && velocita_builder_context_has_interactions() ) {
		$needed = true;
	}
	if ( ! $needed ) {
		return;
	}

	$path = VELOCITY_BUILDER_DIR . 'assets/interactions.js';
	$version = file_exists( $path ) ? filemtime( $path ) : '1.0.0';
	wp_enqueue_script(
		'velocita-interactions',
		VELOCITY_BUILDER_URL . 'assets/interactions.js',
		array(),
		$version,
		true
	);
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_interactions', 20 );

/**
 * P1-11: motor de motion (scroll, mouse, parallax).
 */
function velocita_builder_enqueue_motion() {
	if ( is_admin() ) {
		return;
	}
	if ( ! velocita_builder_context_has_motion() ) {
		return;
	}
	$path = VELOCITY_BUILDER_DIR . 'assets/motion.js';
	$version = file_exists( $path ) ? filemtime( $path ) : '1.0.0';
	wp_enqueue_script(
		'velocita-motion',
		VELOCITY_BUILDER_URL . 'assets/motion.js',
		array(),
		$version,
		true
	);
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_motion', 20 );

function velocita_builder_enqueue_public_assets() {
	$the_post = get_queried_object();

	if ( ! is_a( $the_post, 'WP_Post' ) ) {
		return;
	}

	$elements_meta = get_post_meta( $the_post->ID, '_velocita_elements_json', true );

	if ( empty( $elements_meta ) ) {
		return;
	}

	$upload_dir = wp_upload_dir();
	$css_path = get_post_meta( $the_post->ID, '_velocita_css_path', true );

	if ( empty( $css_path ) || ! file_exists( $upload_dir['basedir'] . '/' . $css_path ) ) {
		$elements = velocita_builder_decode_json_value( $elements_meta );
		if ( is_array( $elements ) && ! empty( $elements ) ) {
			$css_path = velocita_builder_save_css_file( $the_post->ID, $elements );
		}
	}

	// La capa base (tokens + Theme Style + clases globales) se encola ANTES
	// del CSS de la pagina para que los estilos locales del elemento ganen en
	// el orden de cascada y las clases actuen como capa intermedia.
	wp_register_style( 'velocita-base', false, array(), VELOCITY_BUILDER_VERSION );
	wp_enqueue_style( 'velocita-base' );
	velocita_builder_add_base_inline_css();

	if ( ! empty( $css_path ) ) {
		$css_url = $upload_dir['baseurl'] . '/' . $css_path;
		$full_css_path = $upload_dir['basedir'] . '/' . $css_path;
		$mtime = @filemtime( $full_css_path );
		$version = $mtime ? $mtime : time();
		wp_enqueue_style( 'velocity-builder-styles', $css_url, array( 'velocita-base' ), $version );
	}
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_public_assets' );

/**
 * Hoja RTL del frontend. Se carga solo si el sitio es RTL y la capa base de
 * Velocity ya esta en cola (pagina, Theme Builder o mantenimiento).
 */
function velocita_builder_enqueue_rtl_assets() {
	if ( is_admin() || ! is_rtl() || ! wp_style_is( 'velocita-base', 'enqueued' ) ) {
		return;
	}
	$path = VELOCITY_BUILDER_DIR . 'assets/velocity-rtl.css';
	if ( ! file_exists( $path ) ) {
		return;
	}
	wp_enqueue_style(
		'velocity-rtl',
		VELOCITY_BUILDER_URL . 'assets/velocity-rtl.css',
		array( 'velocita-base' ),
		filemtime( $path )
	);
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_rtl_assets', 30 );

/**
 * Encola la capa CSS base de Velocity (reset, responsive, animaciones).
 * Se usa tanto en paginas con contenido como en plantillas del Theme Builder.
 */
function velocita_builder_add_base_inline_css() {
	static $added = false;
	if ( $added ) {
		return;
	}
	$added = true;

	$bps = velocita_get_breakpoint_widths();
	$tw = isset( $bps['tablet'] ) ? $bps['tablet'] : 768;
	$mw = isset( $bps['mobile'] ) ? $bps['mobile'] : 480;
	$base_css = '
		.vb-post-item{border-bottom:1px solid #e2e8f0;padding:12px 0;}
		.vb-post-title{font-weight:700;font-size:18px;color:#1e293b;text-decoration:none;display:block;}
		.vb-post-title:hover{text-decoration:underline;}
		.vb-post-date{font-size:12px;color:#94a3b8;margin-top:4px;display:block;}
		body.velocita-hide-title .entry-title,body.velocita-hide-title .page-title,body.velocita-hide-title .wp-block-post-title{display:none !important;}
		body.velocita-layout-full_width .site-content,body.velocita-layout-full_width .content-area,body.velocita-layout-full_width #content,body.velocita-layout-full_width .entry-content{width:100% !important;max-width:none !important;margin-inline:0 !important;}
		section{box-sizing:border-box;}
		img,video,audio,iframe,canvas{max-width:100%;height:auto;}
		[class*="vb-el-"]{box-sizing:border-box;word-wrap:break-word;overflow-wrap:anywhere;}
		@media (max-width:' . $tw . 'px){
			[class*="vb-el-"]{max-width:100% !important;width:auto !important;box-sizing:border-box;}
			[class*="vb-el-"][class*="-inner"]{width:100% !important;max-width:100% !important;}
			section[class*="vb-el-"]{padding-inline:16px !important;}
			[class*="vb-el-"] h1{font-size:clamp(24px,6vw,36px) !important;}
			[class*="vb-el-"] h2{font-size:clamp(20px,5vw,28px) !important;}
			[class*="vb-el-"] h3{font-size:clamp(18px,4.5vw,24px) !important;}
			[class*="vb-el-"] p,[class*="vb-el-"] span{font-size:clamp(14px,4vw,16px) !important;}
			table[class*="vb-el-"],.vb-el- table{display:block;overflow-x:auto;white-space:nowrap;}
			.vb-loop-grid-items:not(.vb-loop-carousel-track)[data-loop-columns="3"],
			.vb-loop-grid-items:not(.vb-loop-carousel-track)[data-loop-columns="4"],
			.vb-loop-grid-items:not(.vb-loop-carousel-track)[data-loop-columns="6"]{grid-template-columns:repeat(2,minmax(0,1fr)) !important;}
		}
		@media (max-width:' . $mw . 'px){
			[class*="vb-el-"][class*="-inner"] > *{max-width:100% !important;margin-inline:0 !important;}
			.vb-loop-grid-items:not(.vb-loop-carousel-track)[data-loop-columns]{grid-template-columns:1fr !important;}
			.vb-loop-filter{width:100%;}
			.vb-loop-filter-select{width:100%;}
			.vb-el- [style*="font-size:48px"]{font-size:32px !important;}
			.vb-el- [style*="font-size:36px"]{font-size:28px !important;}
			.vb-el- [style*="font-size:60px"]{font-size:36px !important;}
			.vb-el- [style*="font-size:72px"]{font-size:42px !important;}
			[class*="vb-el-"] button[style*="absolute"]{width:40px !important;height:40px !important;font-size:18px !important;}
		}
		@keyframes fadeIn{from{opacity:0}to{opacity:1}}
		@keyframes slideUp{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:translateY(0)}}
		@keyframes slideDown{from{opacity:0;transform:translateY(-30px)}to{opacity:1;transform:translateY(0)}}
		@keyframes slideLeft{from{opacity:0;transform:translateX(30px)}to{opacity:1;transform:translateX(0)}}
		@keyframes slideRight{from{opacity:0;transform:translateX(-30px)}to{opacity:1;transform:translateX(0)}}
		@keyframes zoomIn{from{opacity:0;transform:scale(0.9)}to{opacity:1;transform:scale(1)}}
		@keyframes zoomOut{from{opacity:0;transform:scale(1.1)}to{opacity:1;transform:scale(1)}}
	';
	$base_css .= '
		.vb-menu{position:relative;width:100%;}
		.vb-menu-list{list-style:none;margin:0;padding:0;display:flex;gap:var(--vb-menu-gap,24px);flex-wrap:wrap;align-items:center;}
		.vb-menu--vertical .vb-menu-list{flex-direction:column;align-items:flex-start;}
		.vb-menu-item{position:relative;}
		.vb-menu-link{display:inline-flex;align-items:center;gap:4px;text-decoration:none;color:inherit;padding:4px 2px;}
		.vb-menu-caret{width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid currentColor;display:inline-block;margin-inline-start:3px;opacity:.7;}
		.vb-submenu{position:absolute;top:100%;inset-inline-start:0;min-width:220px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 16px 40px rgba(15,23,42,0.14);padding:8px;list-style:none;margin:0;display:none;z-index:50;}
		.vb-submenu .vb-menu-item{width:100%;}
		.vb-submenu .vb-menu-link{display:block;padding:8px 10px;border-radius:6px;white-space:normal;}
		.vb-submenu .vb-menu-link:hover{background:#f8fafc;}
		.vb-menu-item:hover>.vb-submenu,.vb-menu-item:focus-within>.vb-submenu,.vb-menu-item.is-open>.vb-submenu{display:block;}
		.vb-menu--mega .vb-submenu--mega{grid-template-columns:repeat(var(--vb-menu-cols,3),minmax(0,1fr));gap:4px 20px;min-width:min(720px,90vw);padding:16px;display:none;}
		.vb-menu--mega .vb-menu-item:hover>.vb-submenu--mega,.vb-menu--mega .vb-menu-item:focus-within>.vb-submenu--mega,.vb-menu--mega .vb-menu-item.is-open>.vb-submenu--mega{display:grid;}
		.vb-menu-toggle{display:none;align-items:center;gap:8px;background:transparent;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;font:inherit;color:inherit;cursor:pointer;}
		.vb-menu-toggle-icon{display:inline-flex;flex-direction:column;gap:3px;width:18px;}
		.vb-menu-toggle-icon span{display:block;height:2px;background:currentColor;border-radius:2px;}
		.vb-menu-panel{width:100%;}
		.vb-menu-overlay{display:none;}
		.vb-menu-no-scroll{overflow:hidden;}
		.vb-flip{perspective:1000px;width:100%;min-height:180px;height:180px;cursor:pointer;outline:none;}
		.vb-flip-inner{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform .55s ease;}
		.vb-flip:hover .vb-flip-inner,.vb-flip:focus-visible .vb-flip-inner{transform:rotateY(180deg);}
		.vb-flip-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:12px;padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:#f8fafc;border:1px solid #e2e8f0;}
		.vb-flip-back{transform:rotateY(180deg);background:#4f46e5;color:#fff;border-color:#4f46e5;}
		.vb-accordion-panel[hidden],.vb-tab-panel[hidden]{display:none !important;}
		.vb-author-avatar img,.vb-author-avatar{border-radius:50%;}
		.vb-post-nav a{color:#4f46e5;text-decoration:none;font-weight:600;}
		.vb-loop-grid-wrapper{width:100%;}
		.vb-loop-layout-grid .vb-loop-grid-items{align-items:stretch;}
		.vb-loop-filters{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-end;margin:0 0 18px;}
		.vb-loop-filter{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#475569;}
		.vb-loop-filter-label{font-weight:700;text-transform:uppercase;letter-spacing:.05em;font-size:10px;color:#64748b;}
		.vb-loop-filter-select{min-width:170px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font-size:13px;}
		.vb-loop-filter-submit{padding:8px 16px;border:0;border-radius:8px;background:#4f46e5;color:#fff;font-weight:600;cursor:pointer;}
		.vb-loop-carousel{position:relative;padding:0 34px;}
		.vb-loop-carousel-track{display:flex;gap:var(--vb-loop-gap,20px);overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 10px;scrollbar-width:thin;}
		.vb-loop-carousel-track>.vb-loop-item{flex:0 0 calc((100% - (var(--vb-loop-cols,3) - 1) * var(--vb-loop-gap,20px)) / var(--vb-loop-cols,3));scroll-snap-align:start;min-width:0;}
		.vb-loop-carousel-prev,.vb-loop-carousel-next{position:absolute;top:50%;transform:translateY(-50%);width:32px;height:32px;border-radius:50%;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:20px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:2;box-shadow:0 2px 8px rgba(15,23,42,.12);}
		.vb-loop-carousel-prev{inset-inline-start:0;}.vb-loop-carousel-next{inset-inline-end:0;}
		.vb-loop-carousel-prev:hover,.vb-loop-carousel-next:hover{background:#4f46e5;color:#fff;border-color:#4f46e5;}
		.vb-loop-empty{padding:28px 20px;text-align:center;border:1px dashed #cbd5e1;border-radius:12px;color:#64748b;font-size:14px;background:#f8fafc;grid-column:1 / -1;width:100%;}
		.vb-load-more-container{text-align:center;margin-top:24px;}
		.vb-load-more-btn{padding:10px 24px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer;}
		.vb-load-more-btn:disabled{opacity:.65;cursor:wait;}
		.vb-loop-pagination{margin-top:24px;text-align:center;}
		@media(max-width:782px){.vb-loop-carousel-track>.vb-loop-item{flex-basis:calc((100% - var(--vb-loop-gap,20px)) / 2);}}
		@media(max-width:480px){.vb-loop-carousel{padding:0;}.vb-loop-carousel-prev,.vb-loop-carousel-next{display:none;}.vb-loop-carousel-track>.vb-loop-item{flex-basis:100%;}}
		.vb-rich-text ul{list-style:disc;padding-inline-start:1.4em;margin:.5em 0;}
		.vb-rich-text ol{list-style:decimal;padding-inline-start:1.4em;margin:.5em 0;}
		.vb-rich-text li{margin:.2em 0;}
		.vb-rich-text a{color:#4f46e5;text-decoration:underline;}
		.vb-rich-text p{margin:.4em 0;}
		.vb-rich-text blockquote{margin:.6em 0;padding-inline-start:1em;border-inline-start:3px solid #cbd5e1;color:#475569;}
		.vb-animated-headline{display:block;margin:0;}
		.vb-animated-headline-highlight{position:relative;display:inline-block;font-weight:inherit;}
		.vb-animated-headline--fade .vb-animated-headline-highlight{animation:vb-headline-fade .9s ease both;}
		.vb-animated-headline--underline .vb-animated-headline-highlight::after{content:"";position:absolute;inset-inline:0;bottom:-.08em;height:.12em;background:currentColor;transform:scaleX(0);transform-origin:left;animation:vb-headline-underline .8s ease .15s both;}
		@keyframes vb-headline-fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
		@keyframes vb-headline-underline{to{transform:scaleX(1)}}
		.vb-image-box{overflow:hidden;}
		.vb-image-box-media{aspect-ratio:16 / 10;overflow:hidden;}
		.vb-image-box-img{width:100%;height:100%;object-fit:cover;display:block;}
		.vb-shortcode--empty{display:none;}
		.vb-icon-list,.vb-toc-list{list-style:none;margin:0;padding:0;}
		@media (prefers-reduced-motion:reduce){
			.vb-animated-headline-highlight{animation:none !important;transform:none !important;}
			.vb-animated-headline-highlight::after{animation:none !important;transform:none !important;}
		}
		.vb-custom-icon svg{width:24px;height:24px;display:block;}
		.vb-wc-product-categories .vb-wc-category{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;color:#334155;text-decoration:none;font-weight:600;transition:border-color .2s,background-color .2s;}
		.vb-wc-product-categories .vb-wc-category:hover{border-color:#a5b4fc;background:#eef2ff;color:#4338ca;}
		.vb-wc-product-categories .vb-wc-category-count{font-size:11px;font-weight:600;color:#94a3b8;}
		.vb-product-stock{display:inline-flex;flex-wrap:wrap;align-items:center;gap:10px;}
		.vb-product-stock .stock{margin:0;font-weight:700;}
		.vb-product-stock .vb-stock-quantity{font-size:12px;color:#64748b;}
		.velocita-menu-cart{position:relative;display:inline-flex;align-items:center;gap:6px;color:inherit;text-decoration:none;font-weight:600;}
		.velocita-menu-cart-icon{display:inline-flex;align-items:center;}
		.velocita-menu-cart-count{position:absolute;top:-8px;inset-inline-end:-10px;min-width:16px;height:16px;border-radius:9999px;background:#ef4444;color:#fff;font-size:9px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;padding:0 4px;line-height:1;}
		.vb-wc-section-title{font-size:18px;font-weight:700;margin:0 0 14px;}
		.vb-wc-empty{margin:0;color:#64748b;font-size:13px;}
		@media(max-width:640px){.vb-archive-grid{grid-template-columns:1fr !important;}}
	';
	$base_css .= velocita_builder_design_system_css();
	$base_css .= velocita_builder_global_classes_css();
	$base_css .= velocita_builder_global_custom_css();
	wp_add_inline_style( 'velocita-base', $base_css );
}

/**
 * Devuelve los arboles de elementos que pueden renderizarse en esta peticion
 * (pagina actual, override del Theme Builder, header/footer y popups activos).
 * Se usa para cargar JS solo cuando el widget realmente existe.
 */
function velocita_builder_get_context_element_trees() {
	static $trees = null;
	if ( $trees !== null ) {
		return $trees;
	}
	$trees = array();
	$add = function ( $elements ) use ( &$trees ) {
		if ( is_array( $elements ) && ! empty( $elements ) ) {
			$trees[] = $elements;
		}
	};

	$post = get_queried_object();
	if ( $post instanceof WP_Post ) {
		$meta = get_post_meta( $post->ID, '_velocita_elements_json', true );
		if ( ! empty( $meta ) ) {
			$add( velocita_builder_decode_json_value( $meta ) );
		}
	}
	if ( ! empty( $GLOBALS['velocita_override_elements'] ) ) {
		$add( $GLOBALS['velocita_override_elements'] );
	}
	if ( ! empty( $GLOBALS['velocita_header_data']['elements'] ) ) {
		$add( $GLOBALS['velocita_header_data']['elements'] );
	}
	if ( ! empty( $GLOBALS['velocita_footer_data']['elements'] ) ) {
		$add( $GLOBALS['velocita_footer_data']['elements'] );
	}
	foreach ( velocita_builder_get_active_popups() as $popup ) {
		$meta = get_post_meta( $popup->ID, '_velocita_elements_json', true );
		if ( ! empty( $meta ) ) {
			$add( velocita_builder_decode_json_value( $meta ) );
		}
	}

	return $trees;
}

/**
 * Recorre recursivamente un arbol de elementos buscando una coincidencia.
 */
function velocita_builder_elements_match( $elements, $callback ) {
	if ( ! is_array( $elements ) ) {
		return false;
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( call_user_func( $callback, $el ) ) {
			return true;
		}
		if ( ! empty( $el['children'] ) && velocita_builder_elements_match( $el['children'], $callback ) ) {
			return true;
		}
	}
	return false;
}

function velocita_builder_context_has( $callback ) {
	foreach ( velocita_builder_get_context_element_trees() as $tree ) {
		if ( velocita_builder_elements_match( $tree, $callback ) ) {
			return true;
		}
	}
	return false;
}

function velocita_builder_context_has_widget( $type ) {
	return velocita_builder_context_has( function ( $el ) use ( $type ) {
		return isset( $el['type'] ) && $el['type'] === $type;
	} );
}

function velocita_builder_context_has_interactions() {
	return velocita_builder_context_has( function ( $el ) {
		return ! empty( $el['interactions'] ) && is_array( $el['interactions'] );
	} );
}

function velocita_builder_context_has_load_more() {
	return velocita_builder_context_has( function ( $el ) {
		return isset( $el['type'], $el['content']['paginationType'] )
			&& $el['type'] === 'loop_grid'
			&& $el['content']['paginationType'] === 'load_more';
	} );
}

function velocita_builder_context_has_loop_features() {
	return velocita_builder_context_has( function ( $el ) {
		if ( ! isset( $el['type'] ) || $el['type'] !== 'loop_grid' ) {
			return false;
		}
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		return ( isset( $content['paginationType'] ) && $content['paginationType'] === 'load_more' )
			|| ( isset( $content['loopLayout'] ) && $content['loopLayout'] === 'carousel' )
			|| ! empty( $content['filtersEnabled'] );
	} );
}

function velocita_builder_context_has_motion() {
	return velocita_builder_context_has( function ( $el ) {
		$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		$motion_keys = array(
			'motionSticky', 'motionParallax', 'motionEntrance',
			'motionScrollVertical', 'motionScrollHorizontal', 'motionScrollRotate',
			'motionScrollScale', 'motionScrollBlur', 'motionScrollOpacity',
			'motionMouseTilt', 'motionMouseTrack',
		);
		foreach ( $motion_keys as $key ) {
			if ( ! empty( $style[ $key ] ) && 'none' !== $style[ $key ] ) {
				return true;
			}
		}
		return ! empty( $style['animationType'] )
			&& 'none' !== $style['animationType']
			&& ( $style['animationTrigger'] ?? 'load' ) === 'viewport';
	} );
}

function velocita_builder_context_has_viewport_animation() {
	return velocita_builder_context_has( function ( $el ) {
		$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		return ! empty( $style['animationType'] )
			&& $style['animationType'] !== 'none'
			&& ( $style['animationTrigger'] ?? 'load' ) === 'viewport';
	} );
}

// SEO: Add schema-friendly wrapper to sections
function velocita_builder_section_wrapper( $html, $el ) {
	$type = isset( $el['type'] ) ? $el['type'] : '';
	$content = isset( $el['content'] ) ? $el['content'] : array();
	if ( $type === 'heading' && ! empty( $content['text'] ) ) {
		$tag = isset( $el['style']['htmlTag'] ) && in_array( $el['style']['htmlTag'], array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ), true ) ? $el['style']['htmlTag'] : 'h2';
		return str_replace( '<' . $tag, '<' . $tag . ' itemprop="headline"', $html );
	}
	return $html;
}

add_filter( 'velocita_render_element_html', 'velocita_builder_section_wrapper', 10, 2 );
