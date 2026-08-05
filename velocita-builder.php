<?php
/**
 * Plugin Name: Velocita Core Builder
 * Plugin URI: https://velocitabuilder.com
 * Description: Maquetador visual de paginas de rendimiento extremo. Bloques nativos ultra-ligeros sin el peso de Elementor.
 * Version: 1.0.0
 * Author: Velocita Core Team
 * Author URI: https://velocitabuilder.com
 * License: GPLv2 or later
 * Text Domain: velocita-builder
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registra el menu de administracion de Velocita Builder.
 */
function velocita_builder_add_admin_menu() {
	add_menu_page(
		'Velocita Builder',
		'Velocita Builder',
		'edit_posts',
		'velocita-builder',
		'velocita_builder_render_app',
		'dashicons-performance',
		59
	);
}
add_action( 'admin_menu', 'velocita_builder_add_admin_menu' );

/**
 * Renderiza el contenedor de la aplicacion React.
 */
function velocita_builder_render_app() {
	$is_fullscreen = isset( $_GET['velocita_fullscreen'] ) && $_GET['velocita_fullscreen'] === '1';
	$container_style = $is_fullscreen
		? 'background: #f8fafc; margin: 0; padding: 0;'
		: 'background: #f8fafc; margin: 0; padding: 0;';
	$root_style = $is_fullscreen
		? 'min-height: 100vh; background: #f8fafc;'
		: 'margin-top: 15px; margin-left: -20px; min-height: calc(100vh - 120px); background: #f8fafc;';
	?>
	<div class="wrap" style="<?php echo esc_attr( $container_style ); ?>">
		<div id="root" style="<?php echo esc_attr( $root_style ); ?>">
			<div style="padding: 40px; text-align: center; font-family: sans-serif; color: #4b5563;">
				<h2 style="font-weight: 700; color: #1e1b4b; margin-bottom: 8px;">Cargando Velocita Builder...</h2>
				<p>Por favor espera un momento mientras se inicia el entorno de diseno.</p>
			</div>
		</div>
	</div>
	<?php
}

/**
 * Encola los assets compilados del builder en el admin de WP.
 */
function velocita_builder_enqueue_admin_assets( $hook ) {
	if ( 'toplevel_page_velocita-builder' !== $hook ) {
		return;
	}

	$plugin_url = plugin_dir_url( __FILE__ );

	wp_enqueue_script(
		'velocita-builder-app',
		$plugin_url . 'velocita-builder.js',
		array(),
		'1.0.0',
		true
	);

	$saved_pages = array();
	$args = array(
		'post_type'      => array( 'page', 'post', 'velocita_layout' ),
		'posts_per_page' => -1,
		'post_status'    => 'any',
	);
	$posts = get_posts( $args );

	foreach ( $posts as $p ) {
		$elements_meta = get_post_meta( $p->ID, '_velocita_elements_json', true );
		$page_data = array(
			'id'        => (string) $p->ID,
			'title'     => wp_kses_post( $p->post_title ),
			'slug'      => sanitize_title( $p->post_name ),
			'status'    => $p->post_status,
			'type'      => $p->post_type,
			'elements'  => ! empty( $elements_meta ) ? json_decode( wp_unslash( $elements_meta ), true ) : array(),
			'permalink' => get_permalink( $p->ID ),
		);

		if ( 'velocita_layout' === $p->post_type ) {
			$page_data['template_type'] = get_post_meta( $p->ID, '_velocita_template_type', true );
			$conditions_json = get_post_meta( $p->ID, '_velocita_template_conditions', true );
			$page_data['template_conditions'] = json_decode( $conditions_json, true );
		}

		$saved_pages[] = $page_data;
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
		);
	}

	wp_localize_script(
		'velocita-builder-app',
		'velocita_wp_config',
		array(
			'is_wp'       => true,
			'ajax_url'    => admin_url( 'admin-ajax.php' ),
			'rest_url'    => esc_url_raw( rest_url( 'velocita/v1/page/' ) ),
			'nonce'       => wp_create_nonce( 'velocita_builder_action' ),
			'rest_nonce'  => wp_create_nonce( 'wp_rest' ),
			'site_title'  => get_bloginfo( 'name' ),
			'saved_pages' => $saved_pages,
			'admin_url'   => admin_url(),
		)
	);

	// Full-screen mode: hide WordPress admin chrome
	if ( isset( $_GET['velocita_fullscreen'] ) && $_GET['velocita_fullscreen'] === '1' ) {
		add_action( 'admin_head', function() {
			echo '<style>
				#wpadminbar, #adminmenumain, #adminmenuback, #adminmenuwrap, #adminmenu,
				#screen-meta-links, #screen-meta, .notice, .updated, .update-nag,
				#footer, .wp-footer, .auto-fold #adminmenu, .auto-fold #adminmenuback { display:none !important; }
				#wpcontent, #wpbody, #wpbody-content { margin:0 !important; padding:0 !important; }
				html.wp-toolbar { padding-top:0 !important; }
				#wpfooter { display:none !important; }
			</style>';
		} );
	}
}
add_action( 'admin_enqueue_scripts', 'velocita_builder_enqueue_admin_assets' );

/**
 * Registra Custom Post Type para plantillas reutilizables.
 */
function velocita_builder_register_cpt() {
	register_post_type( 'velocita_layout', array(
		'labels'       => array(
			'name'          => 'Plantillas',
			'singular_name' => 'Plantilla',
			'menu_name'     => 'Templates',
			'add_new_item'  => 'Anadir nueva plantilla',
			'edit_item'     => 'Editar plantilla',
			'new_item'      => 'Nueva plantilla',
			'view_item'     => 'Ver plantilla',
			'search_items'  => 'Buscar plantillas',
			'not_found'     => 'No se encontraron plantillas',
			'all_items'     => 'Todas las plantillas',
		),
		'public'       => true,
		'has_archive'  => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title', 'editor', 'revisions' ),
		'show_in_rest' => true,
		'menu_icon'    => 'dashicons-layout',
	) );
}
add_action( 'init', 'velocita_builder_register_cpt' );

/* ==========================================================================
   CSS GENERATOR - Convierte el arbol de elementos JSON en CSS puro
   ========================================================================== */

/**
 * Mapa CSSPropertyName -> valor. Convierte el modelo JSON en una cadena CSS.
 * Opcionalmente genera variables CSS (--vb-{id}-{key}) para updates incrementales.
 */
function velocita_builder_style_to_css( $style, $id = '' ) {
	if ( ! is_array( $style ) ) {
		return '';
	}

	$map = array(
		'paddingTop'    => 'padding-top',
		'paddingBottom' => 'padding-bottom',
		'paddingLeft'   => 'padding-left',
		'paddingRight'  => 'padding-right',
		'marginTop'     => 'margin-top',
		'marginBottom'  => 'margin-bottom',
		'marginLeft'    => 'margin-left',
		'marginRight'   => 'margin-right',
		'textAlign'     => 'text-align',
		'backgroundColor' => 'background-color',
		'textColor'     => 'color',
		'borderRadius'  => 'border-radius',
		'fontSize'      => 'font-size',
		'fontWeight'    => 'font-weight',
		'borderWidth'   => 'border-width',
		'borderColor'   => 'border-color',
		'maxWidth'      => 'max-width',
		'fontFamily'    => 'font-family',
		'lineHeight'    => 'line-height',
		'letterSpacing' => 'letter-spacing',
		'textTransform' => 'text-transform',
		'textDecoration' => 'text-decoration',
		'opacity'       => 'opacity',
		'boxShadow'     => 'box-shadow',
		'borderStyle'   => 'border-style',
		'position'      => 'position',
		'zIndex'        => 'z-index',
		'overflow'      => 'overflow',
		'width'         => 'width',
		'height'        => 'height',
		'minWidth'      => 'min-width',
		'minHeight'     => 'min-height',
		'maxHeight'     => 'max-height',
		'gap'           => 'gap',
		'flexDirection' => 'flex-direction',
		'justifyContent' => 'justify-content',
		'alignItems'    => 'align-items',
		'alignContent'  => 'align-content',
		'alignSelf'     => 'align-self',
		'columnCount'   => 'column-count',
		'flexWrap'      => 'flex-wrap',
		'order'         => 'order',
		'flexGrow'      => 'flex-grow',
		'flexShrink'    => 'flex-shrink',
		'backgroundImage' => 'background-image',
		'backgroundPosition' => 'background-position',
		'backgroundAttachment' => 'background-attachment',
		'backgroundRepeat' => 'background-repeat',
		'backgroundSize' => 'background-size',
		'borderRadiusTopLeft' => 'border-top-left-radius',
		'borderRadiusTopRight' => 'border-top-right-radius',
		'borderRadiusBottomRight' => 'border-bottom-right-radius',
		'borderRadiusBottomLeft' => 'border-bottom-left-radius',
		'textShadow' => 'text-shadow',
		'objectFit'  => 'object-fit',
		'aspectRatio' => 'aspect-ratio',
	);

	$prefix = '';
	if ( $id !== '' ) {
		$prefix = 'vb-' . sanitize_html_class( $id ) . '-';
	}

	$css = '';
	foreach ( $map as $key => $prop ) {
		if ( isset( $style[ $key ] ) && $style[ $key ] !== '' && $style[ $key ] !== null ) {
			if ( $key === 'backgroundImage' ) {
				$val = $style[ $key ];
				if ( strpos( $val, 'gradient' ) !== false || strpos( $val, 'repeating-' ) !== false ) {
					$value = esc_attr( $val );
				} else {
					$value = 'url(' . esc_attr( $val ) . ')';
				}
			} else {
				$value = esc_attr( $style[ $key ] );
			}
			if ( $id !== '' ) {
				$css .= '--' . $prefix . $key . ':' . $value . ';';
			}
			$css .= $prop . ':' . $value . ';';
		}
	}

	// Combine boxShadow + backgroundOverlay (comma-separated)
	$has_shadow  = isset( $style['boxShadow'] ) && $style['boxShadow'] !== '' && $style['boxShadow'] !== 'none';
	$has_overlay = isset( $style['backgroundOverlay'] ) && $style['backgroundOverlay'] !== '' && $style['backgroundOverlay'] !== 'transparent';
	if ( $has_shadow && $has_overlay ) {
		$overlay_value = 'inset 0 0 0 9999px ' . esc_attr( $style['backgroundOverlay'] );
		$css .= 'box-shadow:' . esc_attr( $style['boxShadow'] ) . ',' . $overlay_value . ';';
		if ( $id !== '' ) {
			$css .= '--vb-' . sanitize_html_class( $id ) . '-backgroundOverlay:' . esc_attr( $style['backgroundOverlay'] ) . ';';
		}
	} elseif ( $has_overlay ) {
		$css .= 'box-shadow:inset 0 0 0 9999px ' . esc_attr( $style['backgroundOverlay'] ) . ';';
		if ( $id !== '' ) {
			$css .= '--vb-' . sanitize_html_class( $id ) . '-backgroundOverlay:' . esc_attr( $style['backgroundOverlay'] ) . ';';
		}
	}

	return $css;
}

/**
 * Recorre el arbol de elementos y genera CSS plano con selectores .vb-el-{id}.
 */
function velocita_builder_generate_css_from_elements( $elements, $post_id ) {
	$css = '';
	foreach ( $elements as $el ) {
		$id = isset( $el['id'] ) ? $el['id'] : '';
		$style = isset( $el['style'] ) ? $el['style'] : array();
		$type = isset( $el['type'] ) ? $el['type'] : '';

		if ( ! empty( $id ) ) {
			$outer_style = $style;
			if ( $type === 'section' || $type === 'container' ) {
				unset( $outer_style['maxWidth'] );
			}
			$css_rules = velocita_builder_style_to_css( $outer_style, $id );

			if ( $type === 'section' || $type === 'container' ) {
				$css_rules .= 'width:100%;max-width:100%;';
			}

			if ( ! empty( $css_rules ) ) {
				$css .= '.vb-el-' . $id . '{min-width:0;' . $css_rules . '}' . "\n";
			} else {
				$css .= '.vb-el-' . $id . '{min-width:0;width:100%;max-width:100%;}' . "\n";
			}

			// Hover state
			if ( ! empty( $style['hoverBackgroundColor'] ) && $style['hoverBackgroundColor'] !== 'transparent' ) {
				$css .= '.vb-el-' . $id . ':hover{background-color:' . esc_attr( $style['hoverBackgroundColor'] ) . ';}' . "\n";
			}

			// Hover transform + shadow + opacity
			$hover_rules = '';
			if ( ! empty( $style['hoverTransform'] ) ) $hover_rules .= 'transform:' . esc_attr( $style['hoverTransform'] ) . ';';
			if ( ! empty( $style['hoverBoxShadow'] ) && $style['hoverBoxShadow'] !== 'none' ) $hover_rules .= 'box-shadow:' . esc_attr( $style['hoverBoxShadow'] ) . ';';
			if ( ! empty( $style['hoverOpacity'] ) ) $hover_rules .= 'opacity:' . esc_attr( $style['hoverOpacity'] ) . ';';
			if ( $hover_rules !== '' ) {
				$css .= '.vb-el-' . $id . '{transition:all 0.3s ease;}' . "\n";
				$css .= '.vb-el-' . $id . ':hover{' . $hover_rules . '}' . "\n";
			}

			// Transform (combined from individual props)
			$tf = array();
			if ( ! empty( $style['rotate'] ) ) $tf[] = 'rotate(' . esc_attr( $style['rotate'] ) . ')';
			if ( ! empty( $style['scale'] ) ) $tf[] = 'scale(' . esc_attr( $style['scale'] ) . ')';
			if ( ! empty( $style['translateX'] ) ) $tf[] = 'translateX(' . esc_attr( $style['translateX'] ) . ')';
			if ( ! empty( $style['translateY'] ) ) $tf[] = 'translateY(' . esc_attr( $style['translateY'] ) . ')';
			if ( ! empty( $style['skewX'] ) ) $tf[] = 'skewX(' . esc_attr( $style['skewX'] ) . ')';
			if ( ! empty( $style['skewY'] ) ) $tf[] = 'skewY(' . esc_attr( $style['skewY'] ) . ')';
			if ( ! empty( $style['transform'] ) ) $tf[] = esc_attr( $style['transform'] );
			if ( ! empty( $tf ) ) {
				$css .= '.vb-el-' . $id . '{transform:' . implode( ' ', $tf ) . ';}' . "\n";
			}

			// CSS Filters
			$fl = array();
			if ( ! empty( $style['filterBlur'] ) ) $fl[] = 'blur(' . esc_attr( $style['filterBlur'] ) . ')';
			if ( ! empty( $style['filterBrightness'] ) ) $fl[] = 'brightness(' . esc_attr( $style['filterBrightness'] ) . ')';
			if ( ! empty( $style['filterContrast'] ) ) $fl[] = 'contrast(' . esc_attr( $style['filterContrast'] ) . ')';
			if ( ! empty( $style['filterGrayscale'] ) ) $fl[] = 'grayscale(' . esc_attr( $style['filterGrayscale'] ) . ')';
			if ( ! empty( $style['filterSepia'] ) ) $fl[] = 'sepia(' . esc_attr( $style['filterSepia'] ) . ')';
			if ( ! empty( $fl ) ) {
				$css .= '.vb-el-' . $id . '{filter:' . implode( ' ', $fl ) . ';}' . "\n";
			}

			// Animation
			if ( ! empty( $style['animationType'] ) && $style['animationType'] !== 'none' ) {
				$duration = ! empty( $style['animationDuration'] ) ? esc_attr( $style['animationDuration'] ) : '0.5s';
				$delay    = ! empty( $style['animationDelay'] ) ? esc_attr( $style['animationDelay'] ) : '0s';
				$trigger  = ! empty( $style['animationTrigger'] ) ? $style['animationTrigger'] : 'load';

				if ( $trigger === 'viewport' ) {
					$css .= '.vb-el-' . $id . '{opacity:0;}' . "\n";
					$css .= '.vb-el-' . $id . '.vb-animated{animation:' . esc_attr( $style['animationType'] ) . ' ' . $duration . ' ' . $delay . ' both;}' . "\n";
				} else {
					$css .= '.vb-el-' . $id . '{animation:' . esc_attr( $style['animationType'] ) . ' ' . $duration . ' ' . $delay . ' both;}' . "\n";
				}
			}

			// Motion — Sticky
			if ( ! empty( $style['motionSticky'] ) && $style['motionSticky'] === '1' ) {
				$so = ! empty( $style['motionStickyOffset'] ) ? intval( $style['motionStickyOffset'] ) : 0;
				$css .= '.vb-el-' . $id . '{position:sticky;top:' . $so . 'px;z-index:100;}' . "\n";
			}

			// Motion — Parallax (handled via JS data attribute)
			// Motion — Entrance scroll animation (handled via JS IntersectionObserver)

		// Visibility by device
			if ( ! empty( $style['hiddenOn'] ) && $style['hiddenOn'] !== 'none' ) {
				$ho = $style['hiddenOn']; $bps = velocita_get_breakpoint_widths();
				$tw = isset( $bps['tablet'] ) ? $bps['tablet'] : 768;
				$mw = isset( $bps['mobile'] ) ? $bps['mobile'] : 480;
				if ( $ho === 'desktop' ) { $css .= '@media(min-width:' . ($mw + 1) . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
				elseif ( $ho === 'tablet' ) { $css .= '@media(min-width:' . ($mw + 1) . 'px) and (max-width:' . $tw . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
				elseif ( $ho === 'mobile' ) { $css .= '@media(max-width:' . $mw . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
				elseif ( $ho === 'tablet-mobile' ) { $css .= '@media(max-width:' . $tw . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
			}

			// Responsive overrides
			if ( ! empty( $style['responsive'] ) && is_array( $style['responsive'] ) ) {
				$bps = velocita_get_breakpoint_widths();
				foreach ( $style['responsive'] as $bk => $overrides ) {
					if ( ! empty( $overrides ) && isset( $bps[ $bk ] ) ) {
						$rules = velocita_builder_style_to_css( $overrides );
						if ( ! empty( $rules ) ) { $css .= '@media(max-width:' . intval( $bps[ $bk ] ) . 'px){.vb-el-' . $id . '{' . $rules . '}}' . "\n"; }
					}
				}
			}

			// Section and Container-specific: columns layout, contentWidth (boxed vs full_width), flexbox + width
			if ( $type === 'section' || $type === 'container' ) {
				$is_full_width = ! empty( $style['contentWidth'] ) && $style['contentWidth'] === 'full_width';
				$inner_w = $is_full_width ? '100%' : ( ! empty( $style['maxWidth'] ) ? $style['maxWidth'] : ( ! empty( $style['width'] ) ? $style['width'] : '1200px' ) );

				$is_grid = ! empty( $style['columnsLayout'] ) && $style['columnsLayout'] !== '1-col';
				if ( $is_grid ) {
					$layout = $style['columnsLayout'];
					$cols_map = array(
						'2-col'         => '1fr 1fr',
						'3-col'         => '1fr 1fr 1fr',
						'4-col'         => 'repeat(4, 1fr)',
						'sidebar-left'  => '1fr 2.5fr',
						'sidebar-right' => '2.5fr 1fr',
					);
					$cols = isset( $cols_map[ $layout ] ) ? $cols_map[ $layout ] : '1fr 1fr';
					$gap = isset( $style['gap'] ) ? esc_attr( $style['gap'] ) : '24px';
					$ai = isset( $style['alignItems'] ) ? esc_attr( $style['alignItems'] ) : 'stretch';
					$inner_css = 'display:grid;grid-template-columns:' . $cols . ';gap:' . $gap . ';align-items:' . $ai;
				} else {
					$fd = isset( $style['flexDirection'] ) ? esc_attr( $style['flexDirection'] ) : 'column';
					$jc = isset( $style['justifyContent'] ) ? esc_attr( $style['justifyContent'] ) : 'flex-start';
					$ai = isset( $style['alignItems'] ) ? esc_attr( $style['alignItems'] ) : 'stretch';
					$fw = isset( $style['flexWrap'] ) ? esc_attr( $style['flexWrap'] ) : 'nowrap';
					$gap = isset( $style['gap'] ) ? esc_attr( $style['gap'] ) : '24px';
					$inner_css = 'display:flex;flex-direction:' . $fd . ';justify-content:' . $jc . ';align-items:' . $ai . ';flex-wrap:' . $fw . ';gap:' . $gap;
				}
				$inner_css .= ';width:100%;';
				if ( $inner_w !== '' ) {
					$inner_css .= 'max-width:' . $inner_w . ';margin:0 auto;';
				} else {
					$inner_css .= 'max-width:100%;';
				}
				if ( ! empty( $style['minHeight'] ) ) {
					$inner_css .= 'min-height:' . esc_attr( $style['minHeight'] ) . ';';
				}
				if ( ! empty( $style['height'] ) ) {
					$inner_css .= 'height:' . esc_attr( $style['height'] ) . ';';
				}
				if ( ! empty( $style['maxHeight'] ) ) {
					$inner_css .= 'max-height:' . esc_attr( $style['maxHeight'] ) . ';';
				}
				$css .= '.vb-el-' . $id . '-inner{' . $inner_css . '}' . "\n";
				// Flex row: children get equal width
				if ( ! $is_grid ) {
					$fd = isset( $style['flexDirection'] ) ? $style['flexDirection'] : 'column';
					if ( $fd === 'row' || $fd === 'row-reverse' ) {
						$css .= '.vb-el-' . $id . '-inner > *{flex:1 1 0%;min-width:0;}' . "\n";
					}
				}
			// Responsive: stack on mobile
				if ( $is_grid ) {
					$bps = velocita_get_breakpoint_widths(); $mw = isset( $bps['mobile'] ) ? $bps['mobile'] : 480;
					$css .= '@media (max-width:' . $mw . 'px){.vb-el-' . $id . '-inner{grid-template-columns:1fr !important;gap:16px !important;}.vb-el-' . $id . '-inner > *{max-width:100% !important;width:100% !important;}}' . "\n";
				} else {
					$fd = isset( $style['flexDirection'] ) ? $style['flexDirection'] : 'column';
					if ( $fd === 'row' || $fd === 'row-reverse' ) {
						$bps = velocita_get_breakpoint_widths(); $mw = isset( $bps['mobile'] ) ? $bps['mobile'] : 480;
						$css .= '@media (max-width:' . $mw . 'px){.vb-el-' . $id . '-inner{flex-direction:column !important;}.vb-el-' . $id . '-inner > *{flex:auto !important;width:100% !important;}}' . "\n";
					}
				}
			}

	

			// Button: inline-block display
			if ( $type === 'button' ) {
				$css_rules_inline = velocita_builder_style_to_css( $style );
				$css .= '.vb-el-' . $id . ' a{' . $css_rules_inline . 'display:inline-block;text-decoration:none;}' . "\n";
			}

			// Image: specific properties
			if ( $type === 'image' ) {
				$obj_fit = isset( $style['objectFit'] ) ? $style['objectFit'] : 'cover';
				$css .= '.vb-el-' . $id . ' img{object-fit:' . esc_attr( $obj_fit ) . ';width:100%;height:auto;border-radius:' . esc_attr( isset( $style['borderRadius'] ) ? $style['borderRadius'] : '0px' ) . ';}' . "\n";
			}

			// Site logo: image inside
			if ( $type === 'site_logo' ) {
				$obj_fit = isset( $style['objectFit'] ) ? $style['objectFit'] : 'contain';
				$css .= '.vb-el-' . $id . ' a{display:inline-block;}' . "\n";
				$css .= '.vb-el-' . $id . ' img{max-width:100%;height:auto;object-fit:' . esc_attr( $obj_fit ) . ';display:block;}' . "\n";
			}

			// Stat card: layout
			if ( $type === 'stat_card' ) {
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;align-items:center;}' . "\n";
				$css .= '.vb-el-' . $id . ' .vb-stat-label{font-size:12px;text-transform:uppercase;letter-spacing:0.05em;opacity:0.6;margin-bottom:4px;}' . "\n";
				$css .= '.vb-el-' . $id . ' .vb-stat-suffix{color:#10b981;margin-left:4px;}' . "\n";
			}

			if ( $type === 'button' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'image' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'divider' ) {
				$bw = isset( $style['borderWidth'] ) ? $style['borderWidth'] : '1px';
				$bs = isset( $style['borderStyle'] ) ? $style['borderStyle'] : 'solid';
				$bc = isset( $style['borderColor'] ) ? $style['borderColor'] : '#e2e8f0';
				$css .= '.vb-el-' . $id . ' hr{border:none;border-top:' . esc_attr( $bw ) . ' ' . esc_attr( $bs ) . ' ' . esc_attr( $bc ) . ';width:100%;margin:0;}' . "\n";
			}

			if ( $type === 'video' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$br = isset( $style['borderRadius'] ) ? $style['borderRadius'] : '12px';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
				$css .= '.vb-el-' . $id . ' video{border-radius:' . esc_attr( $br ) . ';}' . "\n";
			}

			if ( $type === 'icon_box' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$fa = $ta === 'center' ? 'center' : ( $ta === 'right' ? 'flex-end' : 'flex-start' );
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;align-items:' . esc_attr( $fa ) . ';}' . "\n";
			}

			if ( $type === 'testimonial' ) {
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;}' . "\n";
			}

			if ( $type === 'counter' ) {
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;align-items:center;}' . "\n";
			}

			if ( $type === 'accordion' ) {
				$css .= '.vb-el-' . $id . '{width:100%;}' . "\n";
			}

			if ( $type === 'tabs' ) {
				$css .= '.vb-el-' . $id . '{width:100%;}' . "\n";
			}

			if ( $type === 'progress_bar' ) {
				$css .= '.vb-el-' . $id . '{width:100%;}' . "\n";
			}

			if ( $type === 'alert' ) {
				$css .= '.vb-el-' . $id . '{display:flex;align-items:flex-start;}' . "\n";
			}

			if ( $type === 'price_table' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'flip_box' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'star_rating' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'sharing_buttons' ) {
				$css .= '.vb-el-' . $id . '{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;}' . "\n";
			}

			if ( $type === 'google_maps' ) {
				$br = isset( $style['borderRadius'] ) ? $style['borderRadius'] : '12px';
				$css .= '.vb-el-' . $id . ' iframe{border-radius:' . esc_attr( $br ) . ';}' . "\n";
			}

			if ( $type === 'cta' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'team_member' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'countdown' ) {
				$css .= '.vb-el-' . $id . '{text-align:center;}' . "\n";
			}

			if ( $type === 'social_icons' ) {
				$css .= '.vb-el-' . $id . '{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;}' . "\n";
			}

			if ( $type === 'audio' ) {
				$css .= '.vb-el-' . $id . ' audio{width:100%;}' . "\n";
			}

			if ( $type === 'gallery' ) {
				$gap = isset( $style['gap'] ) ? esc_attr( $style['gap'] ) : '12px';
				$br = isset( $style['borderRadius'] ) ? esc_attr( $style['borderRadius'] ) : '8px';
				$css .= '.vb-el-' . $id . '{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:' . $gap . ';}' . "\n";
				$css .= '.vb-el-' . $id . ' div{border-radius:' . $br . ';overflow:hidden;}' . "\n";
			}

			if ( $type === 'carousel' ) {
				$br = isset( $style['borderRadius'] ) ? esc_attr( $style['borderRadius'] ) : '12px';
				$css .= '.vb-el-' . $id . '{overflow:hidden;}' . "\n";
				$css .= '.vb-el-' . $id . ', .vb-el-' . $id . ' > * {border-radius:' . esc_attr( $br ) . ';}' . "\n";
			}

			if ( $type === 'image_slider' ) {
				$br = isset( $style['borderRadius'] ) ? esc_attr( $style['borderRadius'] ) : '12px';
				$css .= '.vb-el-' . $id . '{overflow:hidden;border-radius:' . esc_attr( $br ) . ';}' . "\n";
				$css .= '.vb-el-' . $id . ' img{width:100%;display:block;}' . "\n";
			}
		}

		// Custom CSS (sanitized with unfiltered_html capability check)
		if ( ! empty( $style['customCss'] ) ) {
			$raw_css = wp_strip_all_tags( $style['customCss'] );
			if ( current_user_can( 'unfiltered_html' ) ) {
				$css .= $raw_css . "\n";
			} else {
				// Strict CSS sanitization for users without 'unfiltered_html' capability
				$clean_css = preg_replace( '/url\s*\([^\)]*\)/i', '', $raw_css );
				$clean_css = preg_replace( '/@import[^\x1b;]*;/i', '', $clean_css );
				$clean_css = preg_replace( '/expression\s*\([^\)]*\)/i', '', $clean_css );
				$clean_css = preg_replace( '/-moz-binding/i', '', $clean_css );
				$clean_css = preg_replace( '/behavior\s*:/i', '', $clean_css );
				$clean_css = preg_replace( '/position\s*:\s*(fixed|absolute)/i', 'position: relative', $clean_css );
				$css .= $clean_css . "\n";
			}
		}

		// Recurse into children
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$css .= velocita_builder_generate_css_from_elements( $el['children'], $post_id );
		}
	}

	return $css;
}

/**
 * Genera y cachea el archivo CSS en uploads/velocita/css/.
 */
function velocita_builder_save_css_file( $post_id, $elements ) {
	global $wp_filesystem;
	if ( empty( $wp_filesystem ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		WP_Filesystem();
	}

	$upload_dir = wp_upload_dir();
	$css_dir    = $upload_dir['basedir'] . '/velocita/css';

	if ( ! $wp_filesystem->is_dir( $css_dir ) ) {
		wp_mkdir_p( $css_dir );
	}

	$css      = velocita_builder_generate_css_from_elements( $elements, $post_id );
	$css_file = $css_dir . '/post-' . intval( $post_id ) . '.css';

	// Write file via native WP_Filesystem API with atomic write
	$wp_filesystem->put_contents( $css_file, $css, FS_CHMOD_FILE );

	$css_rel_path = 'velocita/css/post-' . intval( $post_id ) . '.css';

	update_post_meta( $post_id, '_velocita_css_path', $css_rel_path );

	return $css_rel_path;
}

/* ==========================================================================
   WIDGET REGISTRY - Plugin system for extensible widget renderers
   ========================================================================== */

$GLOBALS['velocita_widget_registry'] = array();

function velocita_register_widget( $type, $render ) {
	$GLOBALS['velocita_widget_registry'][ $type ] = $render;
}

function velocita_init_widgets() {

	// --- SECTION ---
	velocita_register_widget( 'section', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		$tag = isset( $style['htmlTag'] ) && $style['htmlTag'] !== '' ? esc_attr( $style['htmlTag'] ) : 'section';
		$inner_class = $base_class . '-inner';

		$div_color   = ! empty( $style['shapeDividerColor'] ) ? esc_attr( $style['shapeDividerColor'] ) : ( ! empty( $style['backgroundColor'] ) ? esc_attr( $style['backgroundColor'] ) : '#ffffff' );
		$divider_top = ! empty( $style['shapeDividerTop'] ) && $style['shapeDividerTop'] !== 'none' ? $style['shapeDividerTop'] : '';
		$divider_bot = ! empty( $style['shapeDividerBottom'] ) && $style['shapeDividerBottom'] !== 'none' ? $style['shapeDividerBottom'] : '';
		$section_link = ! empty( $style['sectionLink'] ) ? esc_url( $style['sectionLink'] ) : '';
		$bg_video     = ! empty( $style['backgroundVideo'] ) ? esc_url( $style['backgroundVideo'] ) : '';

		$wave_svg = function( $type ) use ( $div_color ) {
			$svgs = array(
				'wave'     => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><path d="M0,60 C200,0 400,120 600,60 C800,0 1000,120 1200,60 L1200,120 L0,120 Z" fill="' . $div_color . '"/></svg>',
				'triangle' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><polygon points="0,120 600,0 1200,120" fill="' . $div_color . '"/></svg>',
				'curve'    => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><path d="M0,120 C300,0 900,0 1200,120" fill="' . $div_color . '"/></svg>',
				'tilt'     => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><polygon points="0,0 1200,120 0,120" fill="' . $div_color . '"/></svg>',
				'arrow'    => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:60px"><polygon points="600,0 1200,120 0,120" fill="' . $div_color . '"/></svg>',
			);
			return isset( $svgs[ $type ] ) ? $svgs[ $type ] : '';
		};

		$html = '<' . $tag . ' class="' . $base_class . '" style="position:relative;overflow:hidden">';
		if ( $section_link ) $html .= '<a href="' . $section_link . '" style="position:absolute;inset:0;z-index:1"></a>';
		if ( $bg_video ) $html .= '<video src="' . $bg_video . '" autoplay muted loop playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0"></video>';
		$html .= '<div style="position:relative;z-index:1">';
		if ( $divider_top ) $html .= '<div style="margin-bottom:-1px">' . $wave_svg( $divider_top ) . '</div>';
		$html .= '<div class="' . esc_attr( $inner_class ) . '">' . $children_html . '</div>';
		if ( $divider_bot ) $html .= '<div style="margin-top:-1px;transform:rotate(180deg)">' . $wave_svg( $divider_bot ) . '</div>';
		$html .= '</div></' . $tag . '>';
		return $html;
	} );

	// --- HEADING ---
	velocita_register_widget( 'heading', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$style = isset( $el['style'] ) ? $el['style'] : array();
		$tag = isset( $style['htmlTag'] ) && in_array( $style['htmlTag'], array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ) ) ? $style['htmlTag'] : 'h2';
		$text = $resolve_text( isset( $content['text'] ) ? $content['text'] : '', 'text' );
		return '<' . $tag . ' class="' . esc_attr( $base_class ) . '">' . wp_kses_post( $text ) . '</' . $tag . '>';
	} );

	// --- PARAGRAPH ---
	velocita_register_widget( 'paragraph', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$text = $resolve_text( isset( $content['text'] ) ? $content['text'] : '', 'text' );
		return '<p class="' . esc_attr( $base_class ) . '">' . wp_kses_post( $text ) . '</p>';
	} );

	// --- BUTTON ---
	velocita_register_widget( 'button', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$style = isset( $el['style'] ) ? $el['style'] : array();
		$label = isset( $content['label'] ) ? $content['label'] : 'Boton';
		$href  = isset( $content['linkUrl'] ) ? esc_url( $content['linkUrl'] ) : '#';
		$target = isset( $style['linkTarget'] ) ? esc_attr( $style['linkTarget'] ) : '_self';
		return '<div class="' . esc_attr( $base_class ) . '"><a href="' . $href . '" target="' . $target . '">' . esc_html( $label ) . '</a></div>';
	} );

	// --- IMAGE ---
	velocita_register_widget( 'image', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$raw_url = isset( $content['url'] ) ? $content['url'] : '';
		if ( strpos( $raw_url, 'data:' ) === 0 ) {
			$url = sanitize_text_field( $raw_url );
		} else {
			$url = $raw_url !== '' ? esc_url( $raw_url ) : 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800';
		}
		if ( empty( $url ) ) $url = 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800';
		$alt = isset( $content['alt'] ) ? esc_attr( $content['alt'] ) : 'Velocita optimized image';
		return '<div class="' . esc_attr( $base_class ) . '"><img src="' . $url . '" alt="' . $alt . '" loading="lazy" referrer-policy="no-referrer"></div>';
	} );

	// --- STAT_CARD ---
	velocita_register_widget( 'stat_card', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$label_text = $resolve_text( isset( $content['text'] ) ? $content['text'] : '', 'text' );
		if ( empty( $label_text ) ) $label_text = 'Metrica';
		$value = isset( $content['statValue'] ) ? esc_html( $content['statValue'] ) : '0';
		$suffix = isset( $content['statSuffix'] ) ? esc_html( $content['statSuffix'] ) : '';
		$html = '<div class="' . esc_attr( $base_class ) . '">';
		$html .= '<span class="vb-stat-label">' . wp_kses_post( $label_text ) . '</span>';
		$html .= '<span class="vb-stat-value">' . $value;
		if ( $suffix !== '' ) {
			$html .= '<span class="vb-stat-suffix">' . $suffix . '</span>';
		}
		$html .= '</span>';
		$html .= '</div>';
		return $html;
	} );

	// --- QUERY BUILDER HELPER ---
	if ( ! function_exists( 'velocita_build_wp_query_args' ) ) {
		function velocita_build_wp_query_args( $content, $paged = 1 ) {
			$post_type = ! empty( $content['queryPostType'] ) ? sanitize_text_field( $content['queryPostType'] ) : 'post';
			$limit     = ! empty( $content['queryLimit'] ) ? intval( $content['queryLimit'] ) : 3;
			$offset    = isset( $content['queryOffset'] ) ? intval( $content['queryOffset'] ) : 0;
			$orderby   = ! empty( $content['queryOrderBy'] ) ? sanitize_text_field( $content['queryOrderBy'] ) : 'date';
			$order     = ! empty( $content['queryOrder'] ) ? strtoupper( sanitize_text_field( $content['queryOrder'] ) ) : 'DESC';

			$query_args = array(
				'post_type'      => $post_type,
				'posts_per_page' => $limit,
				'post_status'    => 'publish',
				'orderby'        => $orderby,
				'order'          => $order,
				'paged'          => $paged,
			);

			if ( $offset > 0 ) {
				if ( $paged > 1 ) {
					$query_args['offset'] = $offset + ( ( $paged - 1 ) * $limit );
				} else {
					$query_args['offset'] = $offset;
				}
			}

			$taxonomy = ! empty( $content['queryTaxonomy'] ) ? sanitize_text_field( $content['queryTaxonomy'] ) : '';
			$term     = ! empty( $content['queryTerm'] ) ? sanitize_text_field( $content['queryTerm'] ) : ( ! empty( $content['queryCategory'] ) ? sanitize_text_field( $content['queryCategory'] ) : '' );

			if ( $term !== '' ) {
				if ( $taxonomy === 'category' || ( empty( $taxonomy ) && empty( $content['queryTaxonomy'] ) ) ) {
					$query_args['category_name'] = $term;
				} elseif ( $taxonomy === 'post_tag' ) {
					$query_args['tag'] = $term;
				} elseif ( ! empty( $taxonomy ) ) {
					$query_args['tax_query'] = array(
						array(
							'taxonomy' => $taxonomy,
							'field'    => is_numeric( $term ) ? 'term_id' : 'slug',
							'terms'    => $term,
						),
					);
				}
			}

			return $query_args;
		}
	}

	// --- POST_LIST ---
	velocita_register_widget( 'post_list', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content    = isset( $el['content'] ) ? $el['content'] : array();
		$query_args = velocita_build_wp_query_args( $content, 1 );
		$posts_q    = new WP_Query( $query_args );
		$html       = '<div class="' . esc_attr( $base_class ) . '">';
		if ( $posts_q->have_posts() ) {
			while ( $posts_q->have_posts() ) {
				$posts_q->the_post();
				$html .= '<div class="vb-post-item">';
				$html .= '<a href="' . esc_url( get_permalink() ) . '" class="vb-post-title">' . esc_html( get_the_title() ) . '</a>';
				$html .= '<time class="vb-post-date" datetime="' . esc_attr( get_the_date( 'c' ) ) . '">' . esc_html( get_the_date() ) . ' por ' . esc_html( get_the_author() ) . '</time>';
				$html .= '</div>';
			}
			wp_reset_postdata();
		} else {
			$html .= '<p>No hay publicaciones disponibles.</p>';
		}
		$html .= '</div>';
		return $html;
	} );

	// --- LOOP_GRID ---
	velocita_register_widget( 'loop_grid', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content         = isset( $el['content'] ) ? $el['content'] : array();
		$columns         = isset( $content['loopColumns'] ) ? sanitize_text_field( $content['loopColumns'] ) : '3';
		$gap             = isset( $content['loopGap'] ) ? sanitize_text_field( $content['loopGap'] ) : '20px';
		$pagination_type = isset( $content['paginationType'] ) ? sanitize_text_field( $content['paginationType'] ) : 'none';

		$paged      = get_query_var( 'paged' ) ? get_query_var( 'paged' ) : 1;
		$query_args = velocita_build_wp_query_args( $content, $paged );
		$posts_q    = new WP_Query( $query_args );

		$style_attr = 'display: grid; grid-template-columns: repeat(' . esc_attr( $columns ) . ', 1fr); gap: ' . esc_attr( $gap ) . '; width: 100%;';
		
		$html = '<div class="' . esc_attr( $base_class ) . ' vb-loop-grid-wrapper">';
		$html .= '<div class="vb-loop-grid-items" style="' . $style_attr . '" data-grid-id="' . esc_attr( isset( $el['id'] ) ? $el['id'] : '' ) . '">';

		$children = isset( $el['children'] ) && is_array( $el['children'] ) ? $el['children'] : array();

		if ( $posts_q->have_posts() ) {
			while ( $posts_q->have_posts() ) {
				$posts_q->the_post();
				$html .= '<div class="vb-loop-item">';
				if ( ! empty( $children ) ) {
					foreach ( $children as $child_el ) {
						$html .= velocita_render_element( $child_el, get_the_ID() );
					}
				} else {
					$html .= '<div class="vb-loop-default-item">';
					$html .= '<a href="' . esc_url( get_permalink() ) . '"><h3>' . esc_html( get_the_title() ) . '</h3></a>';
					$html .= '<p>' . esc_html( get_the_excerpt() ) . '</p>';
					$html .= '</div>';
				}
				$html .= '</div>';
			}
			wp_reset_postdata();
		} else {
			$html .= '<p class="vb-no-posts">No se encontraron publicaciones.</p>';
		}
		$html .= '</div>';

		if ( $pagination_type === 'numeric' && $posts_q->max_num_pages > 1 ) {
			$big       = 999999999;
			$pag_links = paginate_links( array(
				'base'      => str_replace( $big, '%#%', esc_url( get_pagenum_link( $big ) ) ),
				'format'    => '?paged=%#%',
				'current'   => max( 1, $paged ),
				'total'     => $posts_q->max_num_pages,
				'type'      => 'plain',
				'prev_text' => '&laquo;',
				'next_text' => '&raquo;',
			) );
			if ( $pag_links ) {
				$html .= '<nav class="vb-loop-pagination numeric-pagination">' . $pag_links . '</nav>';
			}
		} elseif ( $pagination_type === 'load_more' && $posts_q->max_num_pages > 1 ) {
			$query_json    = esc_attr( wp_json_encode( $content ) );
			$children_json = esc_attr( wp_json_encode( $children ) );
			$html .= '<div class="vb-load-more-container" style="text-align: center; margin-top: 24px;">';
			$html .= '<button class="vb-load-more-btn" data-query="' . $query_json . '" data-children="' . $children_json . '" data-page="' . $paged . '" data-max-pages="' . intval( $posts_q->max_num_pages ) . '" data-post-id="' . intval( $post_id ) . '" style="padding: 10px 24px; background: #4f46e5; color: #fff; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">Cargar más entradas</button>';
			$html .= '</div>';
		}

		$html .= '</div>';
		return $html;
	} );

	// --- HTML_BLOCK ---
	velocita_register_widget( 'html_block', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content  = isset( $el['content'] ) ? $el['content'] : array();
		$html_raw = isset( $content['html'] ) ? $content['html'] : '';
		if ( current_user_can( 'unfiltered_html' ) ) {
			return '<div class="' . esc_attr( $base_class ) . '">' . $html_raw . '</div>';
		}
		return '<div class="' . esc_attr( $base_class ) . '">' . velocita_builder_kses( $html_raw ) . '</div>';
	} );

	// --- SITE_LOGO ---
	velocita_register_widget( 'site_logo', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$raw_url = isset( $content['url'] ) ? $content['url'] : '';
		if ( strpos( $raw_url, 'data:' ) === 0 ) { $url = sanitize_text_field( $raw_url ); }
		else { $url = $raw_url !== '' ? esc_url( $raw_url ) : ''; }
		$alt = isset( $content['alt'] ) ? esc_attr( $content['alt'] ) : 'Logo';
		$href = isset( $content['linkUrl'] ) ? esc_url( $content['linkUrl'] ) : '';
		$img = '<img src="' . $url . '" alt="' . $alt . '" loading="lazy" style="max-width:100%;height:auto;object-fit:' . esc_attr( isset( $style['objectFit'] ) ? $style['objectFit'] : 'contain' ) . '" />';
		if ( $href !== '' ) {
			$img = '<a href="' . $href . '">' . $img . '</a>';
		}
		return '<div class="' . esc_attr( $base_class ) . '">' . $img . '</div>';
	} );

	// --- CONTAINER ---
	velocita_register_widget( 'container', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$inner_class = $base_class . '-inner';
		return '<div class="' . esc_attr( $base_class ) . '"><div class="' . esc_attr( $inner_class ) . '">' . $children_html . '</div></div>';
	} );

	// --- DIVIDER ---
	velocita_register_widget( 'divider', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		return '<div class="' . esc_attr( $base_class ) . '"><hr style="border:none;width:100%;margin:0;border-top:inherit" /></div>';
	} );

	// --- SPACER ---
	velocita_register_widget( 'spacer', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		return '<div class="' . esc_attr( $base_class ) . '" aria-hidden="true"></div>';
	} );

	// --- VIDEO ---
	velocita_register_widget( 'video', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$raw_url = isset( $content['url'] ) ? $content['url'] : '';
		if ( strpos( $raw_url, 'data:' ) === 0 ) { $url = sanitize_text_field( $raw_url ); }
		else { $url = $raw_url !== '' ? esc_url( $raw_url ) : ''; }
		if ( $url === '' ) {
			return '<div class="' . esc_attr( $base_class ) . '"><p style="padding:40px;text-align:center;color:#94a3b8;font-size:12px;background:#f1f5f9;border-radius:12px">Video URL no proporcionada</p></div>';
		}
		$html = '<div class="' . esc_attr( $base_class ) . '">';
		$html .= '<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:inherit">';
		$html .= '<video src="' . $url . '" controls style="position:absolute;top:0;left:0;width:100%;height:100%"></video>';
		$html .= '</div></div>';
		return $html;
	} );

	// --- ICON_BOX ---
	velocita_register_widget( 'icon_box', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Titulo';
		$desc = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Descripcion del servicio.';
		$style = isset( $el['style'] ) ? $el['style'] : array();
		$align = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
		$flex_align = $align === 'center' ? 'center' : ( $align === 'right' ? 'flex-end' : 'flex-start' );
		$html = '<div class="' . esc_attr( $base_class ) . '" style="display:flex;flex-direction:column;align-items:' . esc_attr( $flex_align ) . '">';
		$html .= '<div style="width:48px;height:48px;border-radius:12px;background-color:#6366f1;display:flex;align-items:center;justify-content:center;margin-bottom:16px"><span style="font-size:24px;color:#fff">◆</span></div>';
		$html .= '<h3 style="font-size:20px;font-weight:700;margin:0 0 8px 0">' . $title . '</h3>';
		$html .= '<p style="font-size:14px;color:#64748b;margin:0;line-height:1.6">' . $desc . '</p>';
		$html .= '</div>';
		return $html;
	} );

	// --- TESTIMONIAL ---
	velocita_register_widget( 'testimonial', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$quote = isset( $content['text'] ) ? wp_kses_post( $content['text'] ) : 'Testimonio del cliente.';
		$author = isset( $content['subtext'] ) ? esc_html( $content['subtext'] ) : 'Cliente';
		$avatar = isset( $content['url'] ) ? esc_url( $content['url'] ) : '';
		$avatar_html = $avatar ? '<img src="' . $avatar . '" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover;margin-right:12px" />' : '<div style="width:40px;height:40px;border-radius:50%;background:#e2e8f0;margin-right:12px"></div>';
		$html = '<div class="' . esc_attr( $base_class ) . '" style="display:flex;flex-direction:column">';
		$html .= '<div style="font-size:32px;color:#818cf8;line-height:1;margin-bottom:8px;opacity:0.6">"</div>';
		$html .= '<p style="font-size:16px;line-height:1.7;margin:0 0 16px 0;font-style:italic">' . $quote . '</p>';
		$html .= '<div style="display:flex;align-items:center;margin-top:auto">' . $avatar_html . '<span style="font-size:14px;font-weight:600">' . $author . '</span></div>';
		$html .= '</div>';
		return $html;
	} );

	// --- COUNTER ---
	velocita_register_widget( 'counter', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$style = isset( $el['style'] ) ? $el['style'] : array();
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$value = isset( $content['statValue'] ) ? esc_html( $content['statValue'] ) : '0';
		$suffix = isset( $content['statSuffix'] ) ? esc_html( $content['statSuffix'] ) : '';
		$label = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Clientes';
		$fs = isset( $style['fontSize'] ) ? esc_attr( $style['fontSize'] ) : '48px';
		$fw = isset( $style['fontWeight'] ) ? esc_attr( $style['fontWeight'] ) : '900';
		$html = '<div class="' . esc_attr( $base_class ) . '" style="display:flex;flex-direction:column;align-items:center">';
		$html .= '<span style="font-size:' . $fs . ';font-weight:' . $fw . ';line-height:1">' . $value . '<span style="font-size:24px;color:#6366f1;margin-left:2px">' . $suffix . '</span></span>';
		$html .= '<span style="font-size:14px;color:#64748b;margin-top:8px">' . $label . '</span>';
		$html .= '</div>';
		return $html;
	} );

	// --- ACCORDION ---
	velocita_register_widget( 'accordion', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Titulo';
		$body = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Contenido.';
		return '<div class="' . esc_attr( $base_class ) . '"><div style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden"><div style="padding:12px 16px;background:#f8fafc;cursor:pointer;display:flex;justify-content:space-between;align-items:center"><span style="font-size:14px;font-weight:600">' . $title . '</span><span style="font-size:12px">' . '&#9660;' . '</span></div><div style="padding:12px 16px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569;line-height:1.6">' . $body . '</div></div></div>';
	} );

	// --- TABS ---
	velocita_register_widget( 'tabs', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$text = isset( $content['text'] ) ? wp_kses_post( $content['text'] ) : 'Contenido.';
		$html = '<div class="' . esc_attr( $base_class ) . '">';
		$html .= '<div style="display:flex;border-bottom:1px solid #e2e8f0;gap:0">';
		foreach ( array( 'Tab 1', 'Tab 2', 'Tab 3' ) as $i => $t ) {
			$html .= '<div style="padding:8px 16px;font-size:13px;font-weight:' . ( $i === 0 ? '600' : '400' ) . ';color:' . ( $i === 0 ? '#6366f1' : '#64748b' ) . ';border-bottom:' . ( $i === 0 ? '2px solid #6366f1' : '2px solid transparent' ) . ';cursor:pointer">' . esc_html( $t ) . '</div>';
		}
		$html .= '</div><div style="padding:16px;font-size:13px;color:#475569;line-height:1.6">' . $text . '</div></div>';
		return $html;
	} );

	// --- PROGRESS_BAR ---
	velocita_register_widget( 'progress_bar', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$label = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Habilidad';
		$val = isset( $content['statValue'] ) ? intval( $content['statValue'] ) : 75;
		return '<div class="' . esc_attr( $base_class ) . '"><div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:12px;color:#475569"><span>' . $label . '</span><span>' . $val . '%</span></div><div style="width:100%;height:8px;background:#e2e8f0;border-radius:4px;overflow:hidden"><div style="width:' . $val . '%;height:100%;background:linear-gradient(90deg,#6366f1,#10b981);border-radius:4px"></div></div></div>';
	} );

	// --- ALERT ---
	velocita_register_widget( 'alert', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Informacion';
		$detail = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Detalles.';
		return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;align-items:flex-start"><div style="width:20px;height:20px;border-radius:50%;background:#3b82f6;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;margin-right:12px;flex-shrink:0;margin-top:1px">i</div><div><div style="font-size:14px;font-weight:600;margin-bottom:4px">' . $title . '</div><div style="font-size:12px;opacity:0.7">' . $detail . '</div></div></div>';
	} );

	// --- PRICE_TABLE ---
	velocita_register_widget( 'price_table', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$name = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Plan';
		$price = isset( $content['statValue'] ) ? esc_html( $content['statValue'] ) : '29';
		$currency = isset( $content['statSuffix'] ) ? esc_html( $content['statSuffix'] ) : '$';
		$features = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Caracteristicas.';
		return '<div class="' . esc_attr( $base_class ) . '" style="text-align:center"><div style="font-size:14px;font-weight:600;color:#6366f1;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px">' . $name . '</div><div style="font-size:48px;font-weight:900;margin-bottom:4px"><span style="font-size:20px">' . $currency . '</span>' . $price . '<span style="font-size:14px;color:#94a3b8;font-weight:400">/mes</span></div><div style="font-size:13px;color:#64748b;line-height:1.8;margin-top:16px;border-top:1px solid #e2e8f0;padding-top:16px">' . $features . '</div><button style="margin-top:16px;width:100%;padding:10px;background:#6366f1;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600">Empezar</button></div>';
	} );

	// --- FLIP_BOX ---
	velocita_register_widget( 'flip_box', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$front = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Frontal';
		$back = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Trasero.';
		return '<div class="' . esc_attr( $base_class ) . '"><div style="font-size:16px;font-weight:700;margin-bottom:8px">' . $front . '</div><div style="font-size:13px;opacity:0.9">' . $back . '</div></div>';
	} );

	// --- STAR_RATING ---
	velocita_register_widget( 'star_rating', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$val = isset( $content['statValue'] ) ? intval( $content['statValue'] ) : 5;
		$stars = '';
		for ( $i = 1; $i <= 5; $i++ ) {
			$stars .= '<span style="color:' . ( $i <= $val ? '#fbbf24' : '#d1d5db' ) . '">' . '★' . '</span>';
		}
		return '<div class="' . esc_attr( $base_class ) . '">' . $stars . '</div>';
	} );

	// --- SHARING_BUTTONS ---
	velocita_register_widget( 'sharing_buttons', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$btns = '';
		foreach ( array( array( 'l' => 'FB', 'c' => '#1877f2' ), array( 'l' => 'TW', 'c' => '#1da1f2' ), array( 'l' => 'IN', 'c' => '#0a66c2' ), array( 'l' => 'WA', 'c' => '#25d366' ) ) as $b ) {
			$btns .= '<span style="width:36px;height:36px;border-radius:50%;background:' . $b['c'] . ';color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;margin:0 4px;cursor:pointer">' . $b['l'] . '</span>';
		}
		return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;justify-content:center;flex-wrap:wrap;gap:8px">' . $btns . '</div>';
	} );

	// --- MENU_ANCHOR ---
	velocita_register_widget( 'menu_anchor', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$id = isset( $content['text'] ) ? esc_attr( $content['text'] ) : '';
		return '<div class="' . esc_attr( $base_class ) . '"' . ( $id ? ' id="' . $id . '"' : '' ) . '></div>';
	} );

	// --- GOOGLE_MAPS ---
	velocita_register_widget( 'google_maps', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$url = isset( $content['url'] ) ? esc_url( $content['url'] ) : '';
		if ( $url === '' ) {
			return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;align-items:center;justify-content:center;min-height:200px;background:#f1f5f9;border-radius:12px"><span style="color:#94a3b8;font-size:14px">Ingresa la URL del mapa</span></div>';
		}
		return '<div class="' . esc_attr( $base_class ) . '"><iframe src="' . $url . '" width="100%" height="300" style="border:0;border-radius:12px" allowfullscreen="" loading="lazy"></iframe></div>';
	} );

	// --- CTA ---
	velocita_register_widget( 'cta', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Llamado a la accion';
		$desc = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Descripcion.';
		$label = isset( $content['label'] ) ? esc_html( $content['label'] ) : 'Empezar';
		$link = isset( $content['linkUrl'] ) ? esc_url( $content['linkUrl'] ) : '#';
		$html = '<div class="' . esc_attr( $base_class ) . '"><h2 style="font-size:28px;font-weight:800;margin:0 0 12px 0">' . $title . '</h2><p style="font-size:16px;opacity:0.9;margin:0 0 24px 0;line-height:1.6">' . $desc . '</p><a href="' . $link . '" style="display:inline-block;padding:12px 28px;background:#fff;color:#6366f1;border-radius:8px;font-weight:700;font-size:14px;text-decoration:none">' . $label . '</a></div>';
		return $html;
	} );

	// --- TEAM_MEMBER ---
	velocita_register_widget( 'team_member', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$name = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Nombre';
		$role = isset( $content['subtext'] ) ? esc_html( $content['subtext'] ) : 'Cargo';
		$photo = isset( $content['url'] ) ? esc_url( $content['url'] ) : '';
		$img = $photo ? '<img src="' . $photo . '" alt="' . esc_attr( $name ) . '" style="width:100%;height:100%;object-fit:cover" />' : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:24px">👤</div>';
		$html = '<div class="' . esc_attr( $base_class ) . '"><div style="width:80px;height:80px;border-radius:50%;overflow:hidden;margin:0 auto 16px;background:#e2e8f0">' . $img . '</div><h3 style="font-size:16px;font-weight:700;margin:0 0 4px 0">' . $name . '</h3><p style="font-size:13px;color:#64748b;margin:0">' . $role . '</p></div>';
		return $html;
	} );

	// --- COUNTDOWN ---
	velocita_register_widget( 'countdown', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$html = '<div class="' . esc_attr( $base_class ) . '"><div style="display:flex;justify-content:center;gap:16px">';
		foreach ( array( 'Dias', 'Horas', 'Min', 'Seg' ) as $i => $l ) {
			$html .= '<div style="text-align:center"><div style="width:48px;height:48px;border-radius:8px;background:rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:900">00</div><span style="display:block;margin-top:4px;font-size:10px;opacity:0.7;text-transform:uppercase">' . $l . '</span></div>';
		}
		$html .= '</div></div>';
		return $html;
	} );

	// --- SOCIAL_ICONS ---
	velocita_register_widget( 'social_icons', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$icons = '';
		foreach ( array( array( 'l' => 'FB', 'c' => '#1877f2' ), array( 'l' => 'IG', 'c' => '#e4405f' ), array( 'l' => 'TW', 'c' => '#1da1f2' ), array( 'l' => 'YT', 'c' => '#ff0000' ), array( 'l' => 'LI', 'c' => '#0a66c2' ), array( 'l' => 'GH', 'c' => '#333333' ) ) as $b ) {
			$icons .= '<a href="#" style="width:40px;height:40px;border-radius:50%;background:' . $b['c'] . ';color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;text-decoration:none;margin:0 6px">' . $b['l'] . '</a>';
		}
		return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;justify-content:center;flex-wrap:wrap;gap:12px">' . $icons . '</div>';
	} );

	// --- AUDIO ---
	velocita_register_widget( 'audio', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$raw_url = isset( $content['url'] ) ? $content['url'] : '';
		if ( strpos( $raw_url, 'data:' ) === 0 ) { $url = sanitize_text_field( $raw_url ); }
		else { $url = $raw_url !== '' ? esc_url( $raw_url ) : ''; }
		if ( $url === '' ) {
			return '<div class="' . esc_attr( $base_class ) . '" style="background:#f1f5f9;border-radius:8px;padding:24px;text-align:center;color:#94a3b8;font-size:12px">URL de audio no proporcionada</div>';
		}
		return '<div class="' . esc_attr( $base_class ) . '"><audio src="' . $url . '" controls style="width:100%"></audio></div>';
	} );

	// --- GALLERY ---
	velocita_register_widget( 'gallery', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$urls = isset( $content['text'] ) ? explode( ',', $content['text'] ) : array();
		$images = '';
		foreach ( $urls as $url ) {
			$url = trim( $url );
			if ( $url === '' ) continue;
			$images .= '<div style="border-radius:8px;overflow:hidden;aspect-ratio:4/3;background:#e2e8f0"><img src="' . esc_url( $url ) . '" alt="" style="width:100%;height:100%;object-fit:cover" loading="lazy" /></div>';
		}
		return '<div class="' . esc_attr( $base_class ) . '" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px">' . $images . '</div>';
	} );

	// --- CAROUSEL ---
	velocita_register_widget( 'carousel', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$html = '<div class="' . esc_attr( $base_class ) . '" style="position:relative;overflow:hidden;min-height:200px">';
		if ( empty( $children_html ) ) {
			$html .= '<div style="padding:40px;text-align:center;border:2px dashed #cbd5e1;border-radius:12px;min-height:150px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:12px">Carrusel vacio</div>';
		} else {
			$html .= $children_html;
		}
		$html .= '</div>';
		return $html;
	} );

	// --- IMAGE_SLIDER ---
	velocita_register_widget( 'image_slider', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$url = isset( $content['url'] ) ? esc_url( $content['url'] ) : 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800';
		$alt = isset( $content['alt'] ) ? esc_attr( $content['alt'] ) : 'Slider';
		return '<div class="' . esc_attr( $base_class ) . '" style="position:relative;overflow:hidden"><img src="' . $url . '" alt="' . $alt . '" style="width:100%;height:auto;display:block" /></div>';
	} );

	// --- FORM ---
	velocita_register_widget( 'form', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Formulario';
		$desc = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Completa el formulario.';
		$html = '<div class="' . esc_attr( $base_class ) . '"><h3 style="font-size:20px;font-weight:700;margin:0 0 8px 0">' . $title . '</h3><p style="font-size:13px;color:#64748b;margin:0 0 16px 0">' . $desc . '</p>';
		foreach ( array( 'Nombre', 'Email', 'Mensaje' ) as $i => $l ) {
			$html .= '<div style="margin-bottom:12px"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;color:#475569">' . $l . '</label>';
			$html .= $i < 2 ? '<input type="text" style="width:100%;padding:8px 12px;border:1px solid #e2e8f0;border-radius:6px;font-size:13px;box-sizing:border-box" />' : '<textarea style="width:100%;padding:8px 12px;border:1px solid #e2e8f0;border-radius:6px;font-size:13px;box-sizing:border-box;min-height:80px;resize:vertical"></textarea>';
			$html .= '</div>';
		}
		$html .= '<button style="width:100%;padding:10px;background:#6366f1;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:600">Enviar</button></div>';
		return $html;
	} );

	// --- LOGIN ---
	velocita_register_widget( 'login', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Iniciar Sesion';
		$desc = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Accede a tu cuenta.';
		$html = '<div class="' . esc_attr( $base_class ) . '" style="text-align:center"><h3 style="font-size:20px;font-weight:700;margin:0 0 4px 0">' . $title . '</h3><p style="font-size:13px;color:#64748b;margin:0 0 20px 0">' . $desc . '</p>';
		foreach ( array( 'Usuario', 'Contrasena' ) as $i => $l ) {
			$html .= '<div style="margin-bottom:12px;text-align:left"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;color:#475569">' . $l . '</label><input type="' . ( $i === 0 ? 'text' : 'password' ) . '" style="width:100%;padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box" /></div>';
		}
		$html .= '<button style="width:100%;padding:10px;background:#6366f1;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:600">Entrar</button></div>';
		return $html;
	} );

	// --- TABLE_WIDGET ---
	velocita_register_widget( 'table_widget', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$headers = array( 'Columna 1', 'Columna 2', 'Columna 3', 'Columna 4' );
		$rows = array( array( 'Dato 1', 'Dato 2', 'Dato 3', 'Dato 4' ), array( 'Dato 5', 'Dato 6', 'Dato 7', 'Dato 8' ) );
		$html = '<div class="' . esc_attr( $base_class ) . '" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#f8fafc">';
		foreach ( $headers as $h ) { $html .= '<th style="padding:10px 16px;text-align:left;font-weight:700;color:#475569;border-bottom:2px solid #e2e8f0">' . esc_html( $h ) . '</th>'; }
		$html .= '</tr></thead><tbody>';
		foreach ( $rows as $row ) {
			$html .= '<tr style="border-bottom:1px solid #f1f5f9">';
			foreach ( $row as $cell ) { $html .= '<td style="padding:10px 16px;color:#334155">' . esc_html( $cell ) . '</td>'; }
			$html .= '</tr>';
		}
		$html .= '</tbody></table></div>';
		return $html;
	} );

	// --- BLOCKQUOTE ---
	velocita_register_widget( 'blockquote', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$quote = isset( $content['text'] ) ? wp_kses_post( $content['text'] ) : 'Cita textual.';
		$author = isset( $content['subtext'] ) ? esc_html( $content['subtext'] ) : 'Autor';
		return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;align-items:flex-start"><div style="width:4px;border-radius:2px;background:#6366f1;margin-right:16px;align-self:stretch;flex-shrink:0"></div><div><p style="font-size:16px;line-height:1.8;margin:0 0 12px 0;font-style:italic">' . $quote . '</p><p style="font-size:13px;color:#6366f1;font-weight:600;margin:0">— ' . $author . '</p></div></div>';
	} );

	// --- SEARCH ---
	velocita_register_widget( 'search', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$placeholder = isset( $content['text'] ) ? esc_attr( $content['text'] ) : 'Buscar...';
		return '<div class="' . esc_attr( $base_class ) . '"><form role="search" method="get"><div style="display:flex;align-items:center;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden"><input type="text" name="s" placeholder="' . $placeholder . '" style="flex:1;padding:10px 16px;border:none;font-size:14px;outline:none;min-width:0" /><button type="submit" style="padding:10px 20px;background:#6366f1;color:#fff;border:none;font-size:14px;font-weight:600;white-space:nowrap">Buscar</button></div></form></div>';
	} );

	// --- BREADCRUMBS ---
	velocita_register_widget( 'breadcrumbs', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$html = '<div class="' . esc_attr( $base_class ) . '"><a href="/" style="color:#6366f1;text-decoration:none">Inicio</a><span style="color:#94a3b8;margin:0 8px">/</span><a href="#" style="color:#6366f1;text-decoration:none">Categoria</a><span style="color:#94a3b8;margin:0 8px">/</span><span style="color:#475569;font-weight:600">Pagina actual</span></div>';
		return $html;
	} );

	// --- SCROLL_TOP ---
	velocita_register_widget( 'scroll_top', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		return '<div class="' . esc_attr( $base_class ) . '"><button onclick="window.scrollTo({top:0,behavior:\'smooth\'})" style="width:44px;height:44px;border-radius:50%;background:#6366f1;color:#fff;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 4px 12px rgba(99,102,241,0.3)">⬆</button></div>';
	} );

	// --- WHATSAPP ---
	velocita_register_widget( 'whatsapp', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$link = isset( $content['linkUrl'] ) ? esc_url( $content['linkUrl'] ) : '#';
		return '<div class="' . esc_attr( $base_class ) . '"><a href="' . $link . '" target="_blank" style="width:56px;height:56px;border-radius:50%;background:#25d366;color:#fff;display:flex;align-items:center;justify-content:center;font-size:28px;text-decoration:none;box-shadow:0 4px 12px rgba(37,211,102,0.3)">💬</a></div>';
	} );

	// --- NEWSLETTER ---
	velocita_register_widget( 'newsletter', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Suscribete';
		$desc = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Recibe noticias.';
		return '<div class="' . esc_attr( $base_class ) . '"><h3 style="font-size:22px;font-weight:800;margin:0 0 8px 0">' . $title . '</h3><p style="font-size:14px;opacity:0.9;margin:0 0 20px 0;line-height:1.5">' . $desc . '</p><div style="display:flex;align-items:center;max-width:400px;margin:0 auto"><input type="email" placeholder="tu@email.com" style="flex:1;padding:10px 16px;border:2px solid rgba(255,255,255,0.3);border-radius:8px 0 0 8px;font-size:14px;outline:none;background:rgba(255,255,255,0.1);color:#fff;min-width:0" /><button style="padding:10px 20px;background:#10b981;color:#fff;border:none;border-radius:0 8px 8px 0;font-size:14px;font-weight:600;white-space:nowrap">Suscribir</button></div></div>';
	} );

	// --- CONTAINER ---
	velocita_register_widget( 'container', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		return '<div class="' . esc_attr( $base_class ) . '">' . $children_html . '</div>';
	} );
}
add_action( 'init', 'velocita_init_widgets', 5 );

/* ==========================================================================
   FRONTEND RENDERER - Converts JSON element tree to HTML
   ========================================================================== */

function velocita_builder_render_element( $el, $post_id = 0 ) {
	$type = isset( $el['type'] ) ? $el['type'] : '';
	$id   = isset( $el['id'] ) ? esc_attr( $el['id'] ) : '';
	$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
	$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
	$children = isset( $el['children'] ) && is_array( $el['children'] ) ? $el['children'] : array();

	$css_class = 'vb-el-' . esc_attr( $id );
	$custom_class = isset( $style['customClass'] ) && $style['customClass'] !== '' ? ' ' . esc_attr( $style['customClass'] ) : '';
	$base_class = $css_class . $custom_class;

	$resolve_text = function( $text, $content_field ) use ( $el, $post_id ) {
		if ( empty( $text ) ) return '';
		$db = isset( $el['dynamicBinding'] ) && is_array( $el['dynamicBinding'] ) ? $el['dynamicBinding'] : array();
		if ( ! empty( $db['enabled'] ) && ! empty( $db['fieldKey'] ) ) {
			$field = $db['fieldKey'];
			$fallback = isset( $db['fallbackValue'] ) ? $db['fallbackValue'] : $text;
			$resolved = velocita_builder_resolve_dynamic_text( $text, $field, $post_id, $db );
			return ! empty( $resolved ) && $resolved !== $text ? $resolved : $fallback;
		}
		return $text;
	};

	$children_html = '';
	foreach ( $children as $child ) {
		$children_html .= velocita_builder_render_element( $child, $post_id );
	}

	if ( isset( $GLOBALS['velocita_widget_registry'][ $type ] ) ) {
		return call_user_func( $GLOBALS['velocita_widget_registry'][ $type ], $el, $children_html, $base_class, $resolve_text, $post_id );
	}

	return '<div class="' . esc_attr( $base_class ) . '">Elemento desconocido: ' . esc_html( $type ) . '</div>';
}

function velocita_builder_render_elements( $elements, $post_id = 0 ) {
	if ( empty( $elements ) || ! is_array( $elements ) ) {
		error_log( '[Velocita] render_elements: vacio o no array para post ' . $post_id );
		return '';
	}
	error_log( '[Velocita] render_elements: post=' . $post_id . ' count=' . count( $elements ) . ' first_type=' . ( isset( $elements[0]['type'] ) ? $elements[0]['type'] : 'unknown' ) );
	$html = '';
	foreach ( $elements as $el ) {
		$html .= velocita_builder_render_element( $el, $post_id );
	}
	error_log( '[Velocita] render_elements: post=' . $post_id . ' html_len=' . strlen( $html ) );
	return $html;
}

/**
 * Remueve filtros conflictivos de the_content para paginas de Velocita Builder.
 */
function velocita_builder_disable_conflicting_filters() {
	error_log( '[Velocita] wp hook INICIO' );
	if ( ! is_singular() ) {
		error_log( '[Velocita] wp hook: no es singular' );
		return;
	}
	$post = get_queried_object();
	if ( ! is_a( $post, 'WP_Post' ) ) {
		error_log( '[Velocita] wp hook: no es WP_Post' );
		return;
	}
	$elements_meta = get_post_meta( $post->ID, '_velocita_elements_json', true );
	if ( empty( $elements_meta ) ) {
		error_log( '[Velocita] wp hook: meta vacia para post=' . $post->ID );
		return;
	}
	error_log( '[Velocita] wp hook: removiendo filtros para post=' . $post->ID );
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

	$elements = json_decode( wp_unslash( $elements_meta ), true );

	if ( ! is_array( $elements ) || empty( $elements ) ) {
		return $content;
	}

	return velocita_builder_render_elements( $elements, $the_post->ID );
}
add_filter( 'the_content', 'velocita_builder_frontend_render', 1 );

/**
 * Enqueue CSS generado para paginas construidas con Velocita Builder.
 */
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
		$elements = json_decode( wp_unslash( $elements_meta ), true );
		if ( is_array( $elements ) && ! empty( $elements ) ) {
			$css_path = velocita_builder_save_css_file( $the_post->ID, $elements );
		}
	}

	if ( ! empty( $css_path ) ) {
		$css_url = $upload_dir['baseurl'] . '/' . $css_path;
		$full_css_path = $upload_dir['basedir'] . '/' . $css_path;
		$mtime = @filemtime( $full_css_path );
		$version = $mtime ? $mtime : time();
		wp_enqueue_style( 'velocita-builder-styles', $css_url, array(), $version );
	}

	wp_register_style( 'velocita-base', false );
	wp_enqueue_style( 'velocita-base' );
	$bps = velocita_get_breakpoint_widths();
	$tw = isset( $bps['tablet'] ) ? $bps['tablet'] : 768;
	$mw = isset( $bps['mobile'] ) ? $bps['mobile'] : 480;
	wp_add_inline_style( 'velocita-base', '
		.vb-post-item{border-bottom:1px solid #e2e8f0;padding:12px 0;}
		.vb-post-title{font-weight:700;font-size:18px;color:#1e293b;text-decoration:none;display:block;}
		.vb-post-title:hover{text-decoration:underline;}
		.vb-post-date{font-size:12px;color:#94a3b8;margin-top:4px;display:block;}
		section{box-sizing:border-box;}
		img,video,audio,iframe,canvas{max-width:100%;height:auto;}
		[class*="vb-el-"]{word-wrap:break-word;overflow-wrap:anywhere;}
		@media (max-width:' . $tw . 'px){
			[class*="vb-el-"]{max-width:100% !important;width:auto !important;box-sizing:border-box;}
			[class*="vb-el-"][class*="-inner"]{width:100% !important;max-width:100% !important;}
			section[class*="vb-el-"]{padding-left:16px !important;padding-right:16px !important;}
			[class*="vb-el-"] h1{font-size:clamp(24px,6vw,36px) !important;}
			[class*="vb-el-"] h2{font-size:clamp(20px,5vw,28px) !important;}
			[class*="vb-el-"] h3{font-size:clamp(18px,4.5vw,24px) !important;}
			[class*="vb-el-"] p,[class*="vb-el-"] span{font-size:clamp(14px,4vw,16px) !important;}
			table[class*="vb-el-"],.vb-el- table{display:block;overflow-x:auto;white-space:nowrap;}
		}
		@media (max-width:' . $mw . 'px){
			[class*="vb-el-"][class*="-inner"] > *{max-width:100% !important;margin-left:0 !important;margin-right:0 !important;}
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
		@keyframes zoomOut{from{opacity:0;transform:scale(1.1)}to{opacity:1;transform:scale(1)}
	');
}
add_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_public_assets' );

/* ==========================================================================
   AJAX HANDLERS - Save, autosave, delete
   ========================================================================== */

function velocita_builder_ajax_save_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_page', 40, 60 );

	$post_id_raw      = isset( $_POST['post_id'] ) ? sanitize_text_field( wp_unslash( $_POST['post_id'] ) ) : '';
	$post_id          = intval( $post_id_raw );

	if ( $post_id > 0 ) {
		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			wp_send_json_error( array( 'message' => 'Permisos insuficientes para editar esta página.' ) );
		}
	} else {
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => 'Permisos insuficientes para crear páginas.' ) );
		}
	}

	$title            = isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : 'Nueva Pagina Velocita';
	velocita_builder_log_audit( 'save_page', $post_id, $title );
	$slug             = isset( $_POST['slug'] ) ? sanitize_title( wp_unslash( $_POST['slug'] ) ) : '';
	$elements_json    = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';
	$gutenberg_markup = isset( $_POST['gutenberg_markup'] ) ? wp_unslash( $_POST['gutenberg_markup'] ) : '';
	$post_status      = isset( $_POST['status'] ) && in_array( $_POST['status'], array( 'publish', 'draft' ), true )
		? sanitize_text_field( wp_unslash( $_POST['status'] ) )
		: 'publish';

	$decoded_elements = json_decode( $elements_json, true );
	if ( json_last_error() !== JSON_ERROR_NONE ) {
		$decoded_elements = array();
	}

	$allowed_html = array(
		'section' => array( 'class' => array(), 'style' => array() ),
		'div'     => array( 'class' => array(), 'style' => array(), 'id' => array() ),
		'span'    => array( 'class' => array(), 'style' => array() ),
		'h1'      => array( 'class' => array(), 'style' => array() ),
		'h2'      => array( 'class' => array(), 'style' => array() ),
		'h3'      => array( 'class' => array(), 'style' => array() ),
		'h4'      => array( 'class' => array(), 'style' => array() ),
		'h5'      => array( 'class' => array(), 'style' => array() ),
		'h6'      => array( 'class' => array(), 'style' => array() ),
		'p'       => array( 'class' => array(), 'style' => array() ),
		'a'       => array( 'class' => array(), 'style' => array(), 'href' => array(), 'target' => array(), 'rel' => array() ),
		'img'     => array( 'class' => array(), 'src' => array(), 'alt' => array(), 'loading' => array(), 'width' => array(), 'height' => array() ),
		'figure'  => array( 'class' => array() ),
		'ul'      => array( 'class' => array() ),
		'ol'      => array( 'class' => array() ),
		'li'      => array( 'class' => array() ),
		'strong'  => array( 'class' => array() ),
		'em'      => array( 'class' => array() ),
		'time'    => array( 'class' => array(), 'datetime' => array() ),
	);
	$gutenberg_markup = wp_kses( $gutenberg_markup, $allowed_html );

	if ( empty( $post_id ) || ! is_numeric( $post_id ) ) {
		$post_data = array(
			'post_title'   => $title,
			'post_content' => $gutenberg_markup,
			'post_status'  => $post_status,
			'post_type'    => 'page',
			'post_name'    => $slug,
		);

		$new_post_id = wp_insert_post( $post_data );

		if ( is_wp_error( $new_post_id ) ) {
			wp_send_json_error( array( 'message' => $new_post_id->get_error_message() ) );
		}

		$post_id = $new_post_id;
	} else {
		$post_id = intval( $post_id );
		$post_data = array(
			'ID'           => $post_id,
			'post_title'   => $title,
			'post_content' => $gutenberg_markup,
			'post_status'  => $post_status,
		);

		if ( ! empty( $slug ) ) {
			$post_data['post_name'] = $slug;
		}

		wp_update_post( $post_data );
	}

	$encoded_json = wp_json_encode( $decoded_elements );
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $encoded_json ) );

	if ( ! empty( $decoded_elements ) ) {
		velocita_builder_save_css_file( $post_id, $decoded_elements );
	}

	wp_send_json_success( array(
		'post_id'   => (string) $post_id,
		'permalink' => get_permalink( $post_id ),
		'message'   => 'Pagina publicada con exito!',
	) );
}
add_action( 'wp_ajax_velocita_save_page', 'velocita_builder_ajax_save_page' );

function velocita_builder_ajax_autosave() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'autosave', 60, 60 );

	$post_id       = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$elements_json = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para auto-guardar esta página.' ) );
	}

	$decoded = json_decode( $elements_json, true );
	if ( json_last_error() !== JSON_ERROR_NONE ) {
		wp_send_json_error( array( 'message' => 'JSON de elementos no valido.' ) );
	}

	$encoded = wp_json_encode( $decoded );
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $encoded ) );

	if ( ! empty( $decoded ) ) {
		velocita_builder_save_css_file( $post_id, $decoded );
	}

	wp_send_json_success( array( 'message' => 'Auto-guardado exitoso.' ) );
}
add_action( 'wp_ajax_velocita_autosave', 'velocita_builder_ajax_autosave' );

/* ==========================================================================
   REST API - Autosave via wp-json
   ========================================================================== */

function velocita_builder_register_rest_routes() {
	register_rest_route( 'velocita/v1', '/page/(?P<id>\d+)', array(
		array(
			'methods'             => WP_REST_Server::READABLE,
			'callback'            => 'velocita_builder_rest_get_page',
			'permission_callback' => function ( $request ) {
				$id = intval( $request['id'] );
				return current_user_can( 'edit_post', $id );
			},
		),
		array(
			'methods'             => WP_REST_Server::EDITABLE,
			'callback'            => 'velocita_builder_rest_autosave',
			'permission_callback' => function ( $request ) {
				$id = intval( $request['id'] );
				return current_user_can( 'edit_post', $id );
			},
		),
		array(
			'methods'             => WP_REST_Server::DELETABLE,
			'callback'            => 'velocita_builder_rest_delete_page',
			'permission_callback' => function ( $request ) {
				$id = intval( $request['id'] );
				return current_user_can( 'delete_post', $id );
			},
		),
	) );
}
add_action( 'rest_api_init', 'velocita_builder_register_rest_routes' );

function velocita_builder_rest_get_page( $request ) {
	$post_id = intval( $request['id'] );
	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		return new WP_Error( 'forbidden', 'Permisos insuficientes.', array( 'status' => 403 ) );
	}
	$post = get_post( $post_id );
	if ( ! $post ) {
		return new WP_Error( 'not_found', 'Pagina no encontrada.', array( 'status' => 404 ) );
	}
	$elements_meta = get_post_meta( $post_id, '_velocita_elements_json', true );
	return array(
		'id'        => (string) $post_id,
		'title'     => $post->post_title,
		'slug'      => $post->post_name,
		'status'    => $post->post_status,
		'type'      => $post->post_type,
		'elements'  => ! empty( $elements_meta ) ? json_decode( wp_unslash( $elements_meta ), true ) : array(),
		'permalink' => get_permalink( $post_id ),
	);
}

function velocita_builder_rest_autosave( $request ) {
	$post_id = intval( $request['id'] );
	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		return new WP_Error( 'forbidden', 'Permisos insuficientes.', array( 'status' => 403 ) );
	}
	$post = get_post( $post_id );
	if ( ! $post ) {
		return new WP_Error( 'not_found', 'Pagina no encontrada.', array( 'status' => 404 ) );
	}

	$body = $request->get_json_params();
	$elements_json = isset( $body['elements'] ) ? $body['elements'] : '[]';
	$decoded = is_string( $elements_json ) ? json_decode( $elements_json, true ) : $elements_json;

	if ( ! is_array( $decoded ) ) {
		return new WP_Error( 'invalid_json', 'JSON de elementos no valido.', array( 'status' => 400 ) );
	}

	$encoded = wp_json_encode( $decoded );
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $encoded ) );

	if ( ! empty( $decoded ) ) {
		velocita_builder_save_css_file( $post_id, $decoded );
	}

	return array( 'success' => true, 'message' => 'Auto-guardado REST exitoso.' );
}

function velocita_builder_rest_delete_page( $request ) {
	$post_id = intval( $request['id'] );
	if ( ! current_user_can( 'delete_post', $post_id ) ) {
		return new WP_Error( 'forbidden', 'Permisos insuficientes.', array( 'status' => 403 ) );
	}
	velocita_builder_delete_css_file( $post_id );
	velocita_builder_log_audit( 'delete_page_rest', $post_id );
	wp_delete_post( $post_id, false );
	return array( 'success' => true, 'message' => 'Pagina eliminada.' );
}

/* ==========================================================================
   DELETE PAGE (AJAX)
   ========================================================================== */

function velocita_builder_ajax_delete_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'delete_page', 20, 60 );

	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;

	if ( $post_id <= 0 || ! current_user_can( 'delete_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para eliminar esta página.' ) );
	}

	velocita_builder_delete_css_file( $post_id );
	velocita_builder_log_audit( 'delete_page_ajax', $post_id );
	wp_delete_post( $post_id, false );
	wp_send_json_success( array( 'message' => 'Pagina enviada a la papelera.' ) );
}
add_action( 'wp_ajax_velocita_delete_page', 'velocita_builder_ajax_delete_page' );

/* ==========================================================================
   ROW ACTIONS - "Editar con Velocita" en la tabla de paginas
   ========================================================================== */

function velocita_builder_add_row_actions( $actions, $post ) {
	if ( current_user_can( 'edit_post', $post->ID ) && in_array( $post->post_type, array( 'page', 'post', 'velocita_layout' ), true ) ) {
		$link = admin_url( 'admin.php?page=velocita-builder&velocita_post_id=' . $post->ID . '&velocita_fullscreen=1' );
		$actions['edit_with_velocita'] = '<a href="' . esc_url( $link ) . '" target="_blank" style="color: #4f46e5; font-weight: 800;">' . esc_html__( 'Editar con Velocita', 'velocita-builder' ) . '</a>';
	}
	return $actions;
}
add_filter( 'page_row_actions', 'velocita_builder_add_row_actions', 10, 2 );
add_filter( 'post_row_actions', 'velocita_builder_add_row_actions', 10, 2 );

/* ==========================================================================
   TEMPLATE SYSTEM - Header, Footer, Single, Archive, 404 templates
   ========================================================================== */

/**
 * Tipos de plantilla disponibles.
 */
function velocita_builder_get_template_types() {
	return array(
		'header'  => array( 'label' => 'Cabecera', 'description' => 'Se muestra en la parte superior de todas las paginas que coincidan.' ),
		'footer'  => array( 'label' => 'Pie de pagina', 'description' => 'Se muestra en la parte inferior de todas las paginas que coincidan.' ),
		'single'  => array( 'label' => 'Entrada individual', 'description' => 'Reemplaza el contenido de entradas individuales (posts, pages).' ),
		'archive' => array( 'label' => 'Archivo', 'description' => 'Reemplaza la pagina de archivo (categorias, etiquetas, etc.).' ),
		'404'     => array( 'label' => 'Pagina 404', 'description' => 'Reemplaza la pagina de error 404.' ),
	);
}

/**
 * Registra el meta campo de tipo de plantilla para velocita_layout.
 */
function velocita_builder_register_template_meta() {
	register_post_meta( 'velocita_layout', '_velocita_template_type', array(
		'show_in_rest'  => true,
		'single'        => true,
		'type'          => 'string',
		'default'       => '',
		'auth_callback' => function ( $allowed, $meta_key, $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		},
	) );

	register_post_meta( 'velocita_layout', '_velocita_template_conditions', array(
		'show_in_rest'  => true,
		'single'        => true,
		'type'          => 'string',
		'default'       => '[]',
		'auth_callback' => function ( $allowed, $meta_key, $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		},
	) );
}
add_action( 'init', 'velocita_builder_register_template_meta' );

/**
 * Agrega columnas de tipo y condiciones a la tabla de velocita_layout.
 */
function velocita_builder_template_columns( $columns ) {
	$new = array();
	foreach ( $columns as $key => $label ) {
		$new[ $key ] = $label;
		if ( 'title' === $key ) {
			$new['template_type'] = 'Tipo de plantilla';
			$new['template_conditions'] = 'Condiciones';
		}
	}
	return $new;
}
add_filter( 'manage_velocita_layout_posts_columns', 'velocita_builder_template_columns' );

function velocita_builder_template_columns_content( $column, $post_id ) {
	if ( 'template_type' === $column ) {
		$type = get_post_meta( $post_id, '_velocita_template_type', true );
		$types = velocita_builder_get_template_types();
		echo isset( $types[ $type ] ) ? esc_html( $types[ $type ]['label'] ) : '—';
	}
	if ( 'template_conditions' === $column ) {
		$conditions = get_post_meta( $post_id, '_velocita_template_conditions', true );
		$decoded = json_decode( $conditions, true );
		if ( is_array( $decoded ) && ! empty( $decoded ) ) {
			$labels = array();
			foreach ( $decoded as $c ) {
				if ( isset( $c['label'] ) ) {
					$labels[] = esc_html( $c['label'] );
				}
			}
			echo implode( ', ', $labels );
		} else {
			echo '—';
		}
	}
}
add_action( 'manage_velocita_layout_posts_custom_column', 'velocita_builder_template_columns_content', 10, 2 );

/**
 * Meta box de tipo de plantilla y condiciones en el editor de WordPress.
 */
function velocita_builder_add_template_meta_boxes() {
	add_meta_box(
		'velocita_template_settings',
		'Configuracion de plantilla',
		'velocita_builder_render_template_meta_box',
		'velocita_layout',
		'side',
		'default'
	);
}
add_action( 'add_meta_boxes', 'velocita_builder_add_template_meta_boxes' );

function velocita_builder_render_template_meta_box( $post ) {
	$type = get_post_meta( $post->ID, '_velocita_template_type', true );
	$conditions_json = get_post_meta( $post->ID, '_velocita_template_conditions', true );
	$conditions = json_decode( $conditions_json, true );
	if ( ! is_array( $conditions ) ) {
		$conditions = array();
	}
	$types = velocita_builder_get_template_types();
	wp_nonce_field( 'velocita_template_save', 'velocita_template_nonce' );
	?>
	<p><label for="velocita-template-type"><strong>Tipo:</strong></label></p>
	<select id="velocita-template-type" name="velocita_template_type" style="width:100%;margin-bottom:12px;">
		<option value="">— Sin plantilla —</option>
		<?php foreach ( $types as $key => $t ) : ?>
			<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $type, $key ); ?>><?php echo esc_html( $t['label'] ); ?></option>
		<?php endforeach; ?>
	</select>
	<p><strong>Condiciones de visualizacion:</strong></p>
	<div id="velocita-conditions-list" style="margin-bottom:8px;">
		<?php if ( empty( $conditions ) ) : ?>
			<p style="color:#94a3b8;font-size:12px;">Sin condiciones. Selecciona abajo para agregar.</p>
		<?php else : ?>
			<?php foreach ( $conditions as $i => $c ) : ?>
				<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:6px 8px;margin-bottom:4px;font-size:12px;display:flex;justify-content:space-between;align-items:center;">
					<span><?php echo esc_html( isset( $c['label'] ) ? $c['label'] : $c['rule'] ); ?></span>
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][type]" value="<?php echo esc_attr( $c['type'] ); ?>">
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][rule]" value="<?php echo esc_attr( $c['rule'] ); ?>">
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][label]" value="<?php echo esc_attr( $c['label'] ); ?>">
					<button type="button" class="velocita-remove-condition" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;">&times;</button>
				</div>
			<?php endforeach; ?>
		<?php endif; ?>
	</div>
	<p>
		<select id="velocita-add-condition-rule" style="width:100%;margin-bottom:4px;">
			<optgroup label="General">
				<option value="entire_site">Todo el sitio</option>
			</optgroup>
			<optgroup label="Singulares">
				<option value="singular:page">Todas las paginas</option>
				<option value="singular:post">Todas las entradas</option>
				<option value="singular:page:id">Pagina especifica...</option>
				<option value="singular:post:id">Entrada especifica...</option>
			</optgroup>
			<optgroup label="Archivos">
				<option value="archive:category">Categoria</option>
				<option value="archive:post_tag">Etiqueta</option>
				<option value="archive:author">Autor</option>
				<option value="archive:date">Fecha</option>
			</optgroup>
		</select>
	</p>
	<p>
		<input type="text" id="velocita-add-condition-value" placeholder="ID o slug..." style="width:100%;margin-bottom:4px;display:none;">
		<button type="button" id="velocita-add-condition-btn" class="button" style="margin-top:4px;">Agregar condicion</button>
	</p>
	<script>
	(function() {
		var valueInput = document.getElementById('velocita-add-condition-value');
		var ruleSelect = document.getElementById('velocita-add-condition-rule');
		var addBtn = document.getElementById('velocita-add-condition-btn');
		var list = document.getElementById('velocita-conditions-list');

		ruleSelect.addEventListener('change', function() {
			var val = this.value;
			if (val === 'singular:page:id' || val === 'singular:post:id') {
				valueInput.style.display = 'block';
				valueInput.placeholder = val === 'singular:page:id' ? 'ID de la pagina...' : 'ID de la entrada...';
			} else {
				valueInput.style.display = 'none';
			}
		});

		addBtn.addEventListener('click', function() {
			var rule = ruleSelect.value;
			var label = ruleSelect.options[ruleSelect.selectedIndex].text;
			var value = valueInput.value.trim();

			if (rule === 'singular:page:id' && value) {
				rule = 'singular:page:id:' + value;
				label = 'Pagina: ' + value;
			} else if (rule === 'singular:post:id' && value) {
				rule = 'singular:post:id:' + value;
				label = 'Entrada: ' + value;
			}

			var div = document.createElement('div');
			div.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:6px 8px;margin-bottom:4px;font-size:12px;display:flex;justify-content:space-between;align-items:center;';
			div.innerHTML = '<span>' + label + '</span>' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][type]" value="include">' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][rule]" value="' + rule + '">' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][label]" value="' + label + '">' +
				'<button type="button" class="velocita-remove-condition" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;">&times;</button>';

			var emptyMsg = list.querySelector('p');
			if (emptyMsg) list.removeChild(emptyMsg);

			list.appendChild(div);
			valueInput.value = '';
			valueInput.style.display = 'none';
		});

		list.addEventListener('click', function(e) {
			if (e.target.classList.contains('velocita-remove-condition')) {
				var item = e.target.parentElement;
				list.removeChild(item);
				// Reindex
				var items = list.querySelectorAll('div');
				items.forEach(function(el, idx) {
					var inputs = el.querySelectorAll('input[type="hidden"]');
					inputs.forEach(function(inp) {
						var name = inp.getAttribute('name');
						if (name) {
							inp.setAttribute('name', name.replace(/\[\d+\]/, '[' + idx + ']'));
						}
					});
				});
				if (items.length === 0) {
					list.innerHTML = '<p style="color:#94a3b8;font-size:12px;">Sin condiciones. Selecciona abajo para agregar.</p>';
				}
			}
		});
	})();
	</script>
	<?php
}

/**
 * Guarda el meta de tipo y condiciones de plantilla.
 */
function velocita_builder_save_template_meta( $post_id ) {
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) { return; }
	if ( ! isset( $_POST['velocita_template_nonce'] ) || ! wp_verify_nonce( $_POST['velocita_template_nonce'], 'velocita_template_save' ) ) { return; }
	if ( ! current_user_can( 'edit_post', $post_id ) ) { return; }

	if ( isset( $_POST['velocita_template_type'] ) ) {
		$type = sanitize_text_field( $_POST['velocita_template_type'] );
		$valid = array_keys( velocita_builder_get_template_types() );
		if ( in_array( $type, $valid, true ) ) {
			update_post_meta( $post_id, '_velocita_template_type', $type );
		} else {
			delete_post_meta( $post_id, '_velocita_template_type' );
		}
	}

	if ( isset( $_POST['velocita_conditions'] ) && is_array( $_POST['velocita_conditions'] ) ) {
		$conditions = array();
		foreach ( $_POST['velocita_conditions'] as $c ) {
			if ( isset( $c['type'], $c['rule'], $c['label'] ) ) {
				$conditions[] = array(
					'type'  => sanitize_text_field( $c['type'] ),
					'rule'  => sanitize_text_field( $c['rule'] ),
					'label' => sanitize_text_field( $c['label'] ),
				);
			}
		}
		update_post_meta( $post_id, '_velocita_template_conditions', wp_json_encode( $conditions ) );
	} else {
		update_post_meta( $post_id, '_velocita_template_conditions', '[]' );
	}
}
add_action( 'save_post_velocita_layout', 'velocita_builder_save_template_meta' );

/**
 * Evaluacion de condiciones: determina si una plantilla debe mostrarse.
 */
function velocita_builder_evaluate_template_conditions( $conditions ) {
	if ( ! is_array( $conditions ) || empty( $conditions ) ) {
		return false;
	}

	// Si hay condiciones "exclude", evaluarlas primero
	foreach ( $conditions as $c ) {
		if ( ! isset( $c['type'], $c['rule'] ) ) { continue; }
		if ( $c['type'] !== 'exclude' ) { continue; }

		if ( velocita_builder_match_rule( $c['rule'] ) ) {
			return false;
		}
	}

	// Evaluar condiciones "include"
	foreach ( $conditions as $c ) {
		if ( ! isset( $c['type'], $c['rule'] ) ) { continue; }
		if ( $c['type'] !== 'include' ) { continue; }

		if ( velocita_builder_match_rule( $c['rule'] ) ) {
			return true;
		}
	}

	return false;
}

/**
 * Evalua una regla individual contra la pagina actual.
 */
function velocita_builder_match_rule( $rule ) {
	switch ( true ) {
		case $rule === 'entire_site':
			return true;

		case $rule === 'singular:page':
			return is_page();

		case $rule === 'singular:post':
			return is_singular( 'post' );

		case strpos( $rule, 'singular:page:id:' ) === 0:
			$id = intval( str_replace( 'singular:page:id:', '', $rule ) );
			return is_page( $id );

		case strpos( $rule, 'singular:post:id:' ) === 0:
			$id = intval( str_replace( 'singular:post:id:', '', $rule ) );
			return is_single( $id );

		case $rule === 'archive:category':
			return is_category();

		case $rule === 'archive:post_tag':
			return is_tag();

		case $rule === 'archive:author':
			return is_author();

		case $rule === 'archive:date':
			return is_date();

		case $rule === '404':
			return is_404();

		case $rule === 'singular:product' || $rule === 'wc_single_product':
			return is_singular( 'product' ) || ( function_exists( 'is_product' ) && is_product() );

		case $rule === 'archive:product' || $rule === 'wc_shop':
			return function_exists( 'is_shop' ) && is_shop();

		case $rule === 'archive:product_cat':
			return function_exists( 'is_product_category' ) && is_product_category();

		case $rule === 'archive:product_tag':
			return function_exists( 'is_product_tag' ) && is_product_tag();

		case $rule === 'page:cart' || $rule === 'wc_cart':
			return function_exists( 'is_cart' ) && is_cart();

		case $rule === 'page:checkout' || $rule === 'wc_checkout':
			return function_exists( 'is_checkout' ) && is_checkout();

		case $rule === 'page:account' || $rule === 'wc_account':
			return function_exists( 'is_account_page' ) && is_account_page();

		default:
			return false;
	}
}

/**
 * Busca la primera plantilla que coincida para un tipo dado.
 */
function velocita_builder_find_matching_template( $type ) {
	$posts = get_posts( array(
		'post_type'      => 'velocita_layout',
		'post_status'    => 'publish',
		'posts_per_page' => -1,
		'meta_key'       => '_velocita_template_type',
		'meta_value'     => $type,
		'orderby'        => 'date',
		'order'          => 'ASC',
	) );

	foreach ( $posts as $post ) {
		$conditions_json = get_post_meta( $post->ID, '_velocita_template_conditions', true );
		$conditions = json_decode( $conditions_json, true );
		if ( ! is_array( $conditions ) || empty( $conditions ) ) {
			// Sin condiciones = se muestra en todas partes
			return $post;
		}
		if ( velocita_builder_evaluate_template_conditions( $conditions ) ) {
			return $post;
		}
	}

	return null;
}


// Save element JSON into WordPress revision system
function velocita_builder_save_revision( $post_id ) {
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) return;
	if ( wp_is_post_revision( $post_id ) ) return;
	if ( wp_is_post_autosave( $post_id ) ) return;
	$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $elements_json ) ) return;
	// Only create revision if elements changed
	$last_revision = wp_get_post_revisions( $post_id, array( 'posts_per_page' => 1 ) );
	if ( ! empty( $last_revision ) ) {
		$last = reset( $last_revision );
		$last_json = get_post_meta( $last->ID, '_velocita_elements_json', true );
		if ( $last_json === $elements_json ) return; // No changes
	}
	$elements = json_decode( wp_unslash( $elements_json ), true );
	$count = is_array( $elements ) ? velocita_builder_count_elements( $elements ) : 0;
	$revision_id = wp_save_post_revision( $post_id );
	if ( $revision_id ) {
		update_post_meta( $revision_id, '_velocita_elements_json', wp_slash( $elements_json ) );
		update_post_meta( $revision_id, '_velocita_element_count', $count );
	}
}
add_action( 'post_updated', 'velocita_builder_save_revision', 20 );

// Count elements recursively
function velocita_builder_count_elements( $elements ) {
	$count = 0;
	foreach ( $elements as $el ) {
		$count++;
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$count += velocita_builder_count_elements( $el['children'] );
		}
	}
	return $count;
}

// Restore element JSON when revision is restored
function velocita_builder_restore_revision( $post_id, $revision_id ) {
	$elements_json = get_post_meta( $revision_id, '_velocita_elements_json', true );
	if ( ! empty( $elements_json ) ) {
		update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $elements_json ) );
		$elements = json_decode( wp_unslash( $elements_json ), true );
		if ( is_array( $elements ) ) {
			velocita_builder_save_css_file( $post_id, $elements );
		}
	}
}
add_action( 'wp_restore_post_revision', 'velocita_builder_restore_revision', 10, 2 );

// Admin CRM Settings Menu
function velocita_builder_crm_settings_menu() {
	add_submenu_page(
		'velocita-builder',
		'Integraciones CRM',
		'Integraciones CRM',
		'manage_options',
		'velocita-crm-settings',
		'velocita_builder_crm_settings_page'
	);
}
add_action( 'admin_menu', 'velocita_builder_crm_settings_menu', 25 );

function velocita_builder_crm_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) return;

	if ( isset( $_POST['velocita_save_crm'] ) && check_admin_referer( 'velocita_crm_settings_nonce' ) ) {
		update_option( 'velocita_mailchimp_api_key', sanitize_text_field( $_POST['velocita_mailchimp_api_key'] ) );
		update_option( 'velocita_convertkit_api_key', sanitize_text_field( $_POST['velocita_convertkit_api_key'] ) );
		update_option( 'velocita_ac_api_url', esc_url_raw( $_POST['velocita_ac_api_url'] ) );
		update_option( 'velocita_ac_api_key', sanitize_text_field( $_POST['velocita_ac_api_key'] ) );
		update_option( 'velocita_brevo_api_key', sanitize_text_field( $_POST['velocita_brevo_api_key'] ) );
		echo '<div class="notice notice-success is-dismissible"><p>Claves API de CRM guardadas correctamente.</p></div>';
	}

	$mc_key    = get_option( 'velocita_mailchimp_api_key', '' );
	$ck_key    = get_option( 'velocita_convertkit_api_key', '' );
	$ac_url    = get_option( 'velocita_ac_api_url', '' );
	$ac_key    = get_option( 'velocita_ac_api_key', '' );
	$brevo_key = get_option( 'velocita_brevo_api_key', '' );

	echo '<div class="wrap">';
	echo '<h1>Integraciones CRM & Email Marketing</h1>';
	echo '<form method="post" action="">';
	wp_nonce_field( 'velocita_crm_settings_nonce' );
	echo '<table class="form-table">';
	echo '<tr><th><label>Mailchimp API Key</label></th><td><input type="text" name="velocita_mailchimp_api_key" value="' . esc_attr( $mc_key ) . '" class="regular-text"></td></tr>';
	echo '<tr><th><label>ConvertKit API Key</label></th><td><input type="text" name="velocita_convertkit_api_key" value="' . esc_attr( $ck_key ) . '" class="regular-text"></td></tr>';
	echo '<tr><th><label>ActiveCampaign API URL</label></th><td><input type="url" name="velocita_ac_api_url" value="' . esc_attr( $ac_url ) . '" class="regular-text" placeholder="https://cuenta.api-us1.com"></td></tr>';
	echo '<tr><th><label>ActiveCampaign API Key</label></th><td><input type="text" name="velocita_ac_api_key" value="' . esc_attr( $ac_key ) . '" class="regular-text"></td></tr>';
	echo '<tr><th><label>Brevo (Sendinblue) API Key</label></th><td><input type="text" name="velocita_brevo_api_key" value="' . esc_attr( $brevo_key ) . '" class="regular-text"></td></tr>';
	echo '</table>';
	echo '<p class="submit"><input type="submit" name="velocita_save_crm" class="button button-primary" value="Guardar Ajustes CRM"></p>';
	echo '</form></div>';
}
function velocita_builder_get_template_elements( $post_id ) {
	$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $elements_json ) ) {
		return array();
	}
	return json_decode( wp_unslash( $elements_json ), true );
}

/* -------------------------------------------------------------------------
   FRONTEND HOOKS - Template override via template_include
   ------------------------------------------------------------------------- */

/**
 * Encola el CSS de una plantilla y lo guarda en globales para el template file.
 */
function velocita_builder_setup_template_globals( $template_post, $suffix ) {
	$elements = velocita_builder_get_template_elements( $template_post->ID );
	if ( empty( $elements ) ) { return false; }

	$css_path = get_post_meta( $template_post->ID, '_velocita_css_path', true );
	if ( ! empty( $css_path ) ) {
		$upload_dir = wp_upload_dir();
		$css_url = $upload_dir['baseurl'] . '/' . $css_path;
		$mtime = @filemtime( $upload_dir['basedir'] . '/' . $css_path );
		wp_enqueue_style( 'velocita-' . $suffix . '-css', $css_url, array(), $mtime ?: time() );
	}

	$GLOBALS['velocita_override_elements'] = $elements;
	$GLOBALS['velocita_override_post_id'] = $template_post->ID;
	return true;
}

/**
 * Reemplaza el template de WordPress segun las plantillas activas.
 * Prioridad: header/footer wrapper > single > archive > 404.
 */
function velocita_builder_override_template( $template ) {
	// 1. Verificar si hay plantillas de cabecera o pie que requieran un wrapper
	$header_template = velocita_builder_find_matching_template( 'header' );
	$footer_template = velocita_builder_find_matching_template( 'footer' );

	if ( $header_template || $footer_template ) {
		if ( $header_template ) {
			$GLOBALS['velocita_header_data'] = array(
				'post' => $header_template,
				'elements' => velocita_builder_get_template_elements( $header_template->ID ),
			);
			// Encolar CSS del header
			$css_path = get_post_meta( $header_template->ID, '_velocita_css_path', true );
			if ( ! empty( $css_path ) ) {
				$upload_dir = wp_upload_dir();
				$css_url = $upload_dir['baseurl'] . '/' . $css_path;
				$mtime = @filemtime( $upload_dir['basedir'] . '/' . $css_path );
				wp_enqueue_style( 'velocita-header-css', $css_url, array(), $mtime ?: time() );
			}
		}
		if ( $footer_template ) {
			$GLOBALS['velocita_footer_data'] = array(
				'post' => $footer_template,
				'elements' => velocita_builder_get_template_elements( $footer_template->ID ),
			);
			// Encolar CSS del footer
			$css_path = get_post_meta( $footer_template->ID, '_velocita_css_path', true );
			if ( ! empty( $css_path ) ) {
				$upload_dir = wp_upload_dir();
				$css_url = $upload_dir['baseurl'] . '/' . $css_path;
				$mtime = @filemtime( $upload_dir['basedir'] . '/' . $css_path );
				wp_enqueue_style( 'velocita-footer-css', $css_url, array(), $mtime ?: time() );
			}
		}
		$wrapper = dirname( __FILE__ ) . '/template-velocita-full.php';
		if ( file_exists( $wrapper ) ) {
			return $wrapper;
		}
	}

	// 2. Verificar plantillas de single, single_product, cart, checkout, archive, shop o 404
	$type = null;
	if ( is_404() ) {
		$type = '404';
	} elseif ( function_exists( 'is_cart' ) && is_cart() ) {
		$type = 'cart';
	} elseif ( function_exists( 'is_checkout' ) && is_checkout() ) {
		$type = 'checkout';
	} elseif ( function_exists( 'is_product' ) && is_product() ) {
		$type = 'single_product';
		if ( ! velocita_builder_find_matching_template( 'single_product' ) ) {
			$type = 'single';
		}
	} elseif ( function_exists( 'is_shop' ) && is_shop() ) {
		$type = 'shop';
		if ( ! velocita_builder_find_matching_template( 'shop' ) ) {
			$type = 'archive';
		}
	} elseif ( is_singular() ) {
		$type = 'single';
	} elseif ( is_category() || is_tag() || is_author() || is_date() || is_archive() ) {
		$type = 'archive';
	}

	if ( $type ) {
		$template_post = velocita_builder_find_matching_template( $type );
		if ( $template_post && velocita_builder_setup_template_globals( $template_post, $type ) ) {
			$tp = dirname( __FILE__ ) . '/template-velocita.php';
			if ( file_exists( $tp ) ) {
				return $tp;
			}
		}
	}

	return $template;
}
add_filter( 'template_include', 'velocita_builder_override_template', 20 );

/**
 * Renderiza los elementos de plantilla guardados en globales.
 */
function velocita_builder_render_override_content() {
	if ( ! isset( $GLOBALS['velocita_override_elements'] ) ) {
		return;
	}
	echo velocita_builder_render_elements(
		$GLOBALS['velocita_override_elements'],
		$GLOBALS['velocita_override_post_id']
	);
}

/**
 * Renderiza la cabecera de plantilla Velocita (usado en template-velocita-full.php).
 */
function velocita_builder_render_template_header() {
	if ( ! isset( $GLOBALS['velocita_header_data'] ) ) { return; }
	$data = $GLOBALS['velocita_header_data'];
	if ( empty( $data['elements'] ) ) { return; }
	echo '<header id="velocita-header-template" class="velocita-template">';
	echo velocita_builder_render_elements( $data['elements'], $data['post']->ID );
	echo '</header>';
}

/**
 * Renderiza el pie de pagina de plantilla Velocita (usado en template-velocita-full.php).
 */
function velocita_builder_render_template_footer() {
	if ( ! isset( $GLOBALS['velocita_footer_data'] ) ) { return; }
	$data = $GLOBALS['velocita_footer_data'];
	if ( empty( $data['elements'] ) ) { return; }
	echo '<footer id="velocita-footer-template" class="velocita-template">';
	echo velocita_builder_render_elements( $data['elements'], $data['post']->ID );
	echo '</footer>';
}


/* ==========================================================================
   TEMPLATES CPT + GLOBAL WIDGETS
   ========================================================================== */

// Register velocita_template CPT for saved templates
function velocita_builder_register_template_cpt() {
	register_post_type( 'velocita_template', array(
		'labels' => array( 'name' => 'Plantillas', 'singular_name' => 'Plantilla' ),
		'public' => false, 'show_ui' => false, 'show_in_menu' => false,
		'capability_type' => 'post', 'supports' => array( 'title' ),
	) );

	register_post_type( 'velocita_global_widget', array(
		'labels' => array( 'name' => 'Widgets Globales', 'singular_name' => 'Widget Global' ),
		'public' => false, 'show_ui' => false, 'show_in_menu' => false,
		'capability_type' => 'post', 'supports' => array( 'title' ),
	) );
}
add_action( 'init', 'velocita_builder_register_template_cpt', 10 );

// AJAX: Save Theme Builder layout conditions
function velocita_builder_ajax_save_layout_conditions() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id       = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$template_type = isset( $_POST['template_type'] ) ? sanitize_text_field( wp_unslash( $_POST['template_type'] ) ) : 'header';
	$conditions    = isset( $_POST['conditions'] ) ? wp_unslash( $_POST['conditions'] ) : '[]';

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para modificar las condiciones de esta plantilla.' ) );
	}

	update_post_meta( $post_id, '_velocita_template_type', $template_type );
	update_post_meta( $post_id, '_velocita_template_conditions', wp_slash( $conditions ) );

	velocita_builder_log_audit( 'save_layout_conditions', $post_id, $template_type );
	wp_send_json_success( array( 'message' => 'Condiciones de visualización guardadas correctamente.' ) );
}
add_action( 'wp_ajax_velocita_save_layout_conditions', 'velocita_builder_ajax_save_layout_conditions' );

// AJAX: Save popup triggers config
function velocita_builder_ajax_save_popup_triggers() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$config  = isset( $_POST['config'] ) ? wp_unslash( $_POST['config'] ) : '{}';

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para configurar los disparadores del popup.' ) );
	}

	update_post_meta( $post_id, '_velocita_popup_triggers', wp_slash( $config ) );
	velocita_builder_log_audit( 'save_popup_triggers', $post_id );
	wp_send_json_success( array( 'message' => 'Disparadores guardados correctamente.' ) );
}
add_action( 'wp_ajax_velocita_save_popup_triggers', 'velocita_builder_ajax_save_popup_triggers' );

// AJAX: Get native WP revisions list
function velocita_builder_ajax_get_revisions() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para ver el historial de revisiones.' ) );
	}

	$revisions_posts = wp_get_post_revisions( $post_id, array( 'posts_per_page' => 20 ) );
	$revisions       = array();

	foreach ( $revisions_posts as $rev ) {
		$elements_json = get_metadata( 'post', $rev->ID, '_velocita_elements_json', true );
		if ( empty( $elements_json ) ) {
			$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
		}
		$elements_array = ! empty( $elements_json ) ? json_decode( wp_unslash( $elements_json ), true ) : array();
		$author         = get_userdata( $rev->post_author );

		$revisions[] = array(
			'id'            => $rev->ID,
			'date'          => sprintf( '%s (%s)', human_time_diff( strtotime( $rev->post_date ), current_time( 'timestamp' ) ) . ' ' . __( 'atrás', 'velocita' ), get_date_from_gmt( $rev->post_date_gmt, 'j F Y H:i' ) ),
			'author'        => $author ? $author->display_name : 'Sistema',
			'elementsCount' => is_array( $elements_array ) ? count( $elements_array ) : 0,
			'elements'      => is_array( $elements_array ) ? $elements_array : array(),
		);
	}

	wp_send_json_success( array( 'revisions' => $revisions ) );
}
add_action( 'wp_ajax_velocita_get_revisions', 'velocita_builder_ajax_get_revisions' );

// AJAX: Restore native WP revision
function velocita_builder_ajax_restore_revision() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id     = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$revision_id = isset( $_POST['revision_id'] ) ? intval( $_POST['revision_id'] ) : 0;

	if ( $post_id <= 0 || $revision_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para restaurar esta revisión.' ) );
	}

	$elements_json = get_metadata( 'post', $revision_id, '_velocita_elements_json', true );
	if ( empty( $elements_json ) ) {
		$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
	}

	$decoded = ! empty( $elements_json ) ? json_decode( wp_unslash( $elements_json ), true ) : array();
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $decoded ) ) );

	if ( ! empty( $decoded ) ) {
		velocita_builder_save_css_file( $post_id, $decoded );
	}

	velocita_builder_log_audit( 'restore_revision', $post_id, 'Revision #' . $revision_id );
	wp_send_json_success( array( 'message' => 'Revisión restaurada con éxito.', 'elements' => $decoded ) );
}
add_action( 'wp_ajax_velocita_restore_revision', 'velocita_builder_ajax_restore_revision' );

// AJAX: Save template
function velocita_builder_ajax_save_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) ) { wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) ); }
	$name = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : 'Plantilla sin nombre';
	$elements_json = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';
	$post_id = wp_insert_post( array( 'post_type' => 'velocita_template', 'post_title' => $name, 'post_status' => 'publish' ) );
	if ( is_wp_error( $post_id ) ) { wp_send_json_error( array( 'message' => $post_id->get_error_message() ) ); }
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $elements_json ) );
	wp_send_json_success( array( 'id' => (string) $post_id, 'name' => $name ) );
}
add_action( 'wp_ajax_velocita_save_template', 'velocita_builder_ajax_save_template' );

// AJAX: List templates
function velocita_builder_ajax_list_templates() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) ) { wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) ); }
	$posts = get_posts( array( 'post_type' => 'velocita_template', 'posts_per_page' => 50, 'post_status' => 'publish' ) );
	$templates = array();
	foreach ( $posts as $p ) {
		$elements_json = get_post_meta( $p->ID, '_velocita_elements_json', true );
		$templates[] = array( 'id' => (string) $p->ID, 'name' => $p->post_title, 'elements' => json_decode( $elements_json, true ) ?: array(), 'createdAt' => $p->post_date );
	}
	wp_send_json_success( array( 'templates' => $templates ) );
}
add_action( 'wp_ajax_velocita_list_templates', 'velocita_builder_ajax_list_templates' );

// AJAX: Delete template
function velocita_builder_ajax_delete_template() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$id = isset( $_POST['id'] ) ? intval( $_POST['id'] ) : 0;
	if ( $id <= 0 || ! current_user_can( 'delete_post', $id ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para eliminar esta plantilla.' ) );
	}
	wp_delete_post( $id, true );
	wp_send_json_success( array( 'message' => 'Plantilla eliminada.' ) );
}
add_action( 'wp_ajax_velocita_delete_template', 'velocita_builder_ajax_delete_template' );

// AJAX: Make widget global
function velocita_builder_ajax_make_global() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) ) { wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) ); }
	$element_json = isset( $_POST['element'] ) ? wp_unslash( $_POST['element'] ) : '{}';
	$element = json_decode( $element_json, true );
	if ( ! $element ) { wp_send_json_error( array( 'message' => 'Elemento no valido.' ) ); }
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
	if ( ! current_user_can( 'edit_posts' ) ) { wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) ); }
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



/* ==========================================================================
   CSS REGENERATION + SECURITY HARDENING
   ========================================================================== */

// AJAX: Regenerate all cached CSS files
function velocita_builder_ajax_regenerate_css() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'manage_options' ) ) { wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) ); }
	$upload_dir = wp_upload_dir();
	$css_dir = $upload_dir['basedir'] . '/velocita/css';
	$count = 0;
	if ( is_dir( $css_dir ) ) {
		$files = glob( $css_dir . '/post-*.css' );
		foreach ( $files as $file ) { @unlink( $file ); $count++; }
	}
	// Regenerate for all pages with Velocita elements
	$posts = get_posts( array( 'post_type' => array( 'page', 'post' ), 'posts_per_page' => -1, 'meta_key' => '_velocita_elements_json', 'post_status' => 'any' ) );
	$regen = 0;
	foreach ( $posts as $p ) {
		$elements_meta = get_post_meta( $p->ID, '_velocita_elements_json', true );
		if ( empty( $elements_meta ) ) continue;
		$elements = json_decode( wp_unslash( $elements_meta ), true );
		if ( ! is_array( $elements ) ) continue;
		velocita_builder_save_css_file( $p->ID, $elements );
		$regen++;
	}
	wp_send_json_success( array( 'deleted' => $count, 'regenerated' => $regen ) );
}
add_action( 'wp_ajax_velocita_regenerate_css', 'velocita_builder_ajax_regenerate_css' );

// Security: Sanitize text fields in element content recursively
function velocita_builder_sanitize_elements( $elements ) {
	if ( ! is_array( $elements ) ) return $elements;
	foreach ( $elements as &$el ) {
		if ( isset( $el['content'] ) && is_array( $el['content'] ) ) {
			if ( ! empty( $el['content']['text'] ) ) $el['content']['text'] = velocita_builder_kses( $el['content']['text'] );
			if ( ! empty( $el['content']['subtext'] ) ) $el['content']['subtext'] = velocita_builder_kses( $el['content']['subtext'] );
			if ( ! empty( $el['content']['html'] ) ) $el['content']['html'] = velocita_builder_kses( $el['content']['html'] );
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$el['children'] = velocita_builder_sanitize_elements( $el['children'] );
		}
	}
	return $elements;
}

// Hook: sanitize elements before saving to DB
add_filter( 'velocita_before_save_elements', 'velocita_builder_sanitize_elements' );

// SEO: Add schema-friendly wrapper to sections
function velocita_builder_section_wrapper( $html, $el ) {
	$type = isset( $el['type'] ) ? $el['type'] : '';
	$content = isset( $el['content'] ) ? $el['content'] : array();
	if ( $type === 'heading' && ! empty( $content['text'] ) ) {
		$tag = isset( $el['style']['htmlTag'] ) ? $el['style']['htmlTag'] : 'h2';
		return str_replace( '<' . $tag, '<' . $tag . ' itemprop="headline"', $html );
	}
	return $html;
}
add_filter( 'velocita_render_element_html', 'velocita_builder_section_wrapper', 10, 2 );



/* ==========================================================================
   CUSTOM KSES + CSS CLEANUP
   ========================================================================== */

// Custom wp_kses allowed tags (SVG + iframe support)
function velocita_builder_allowed_html() {
	$allowed = wp_kses_allowed_html( 'post' );
	// Allow iframe (YouTube, Vimeo, Google Maps)
	$allowed['iframe'] = array(
		'src'             => true, 'width' => true, 'height' => true,
		'frameborder'    => true, 'allow' => true, 'allowfullscreen' => true,
		'loading'        => true, 'referrerpolicy' => true,
		'style'          => true, 'title' => true, 'sandbox' => true,
	);
	// Allow SVG elements
	$allowed['svg'] = array(
		'xmlns'    => true, 'width' => true, 'height' => true,
		'viewBox'  => true, 'fill' => true, 'stroke' => true,
		'class'    => true, 'id' => true, 'style' => true,
	);
	$allowed['path'] = array( 'd' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true );
	$allowed['circle'] = array( 'cx' => true, 'cy' => true, 'r' => true, 'fill' => true, 'stroke' => true );
	$allowed['rect'] = array( 'x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true, 'fill' => true );
	$allowed['line'] = array( 'x1' => true, 'y1' => true, 'x2' => true, 'y2' => true, 'stroke' => true );
	$allowed['polygon'] = array( 'points' => true, 'fill' => true );
	$allowed['g'] = array( 'transform' => true, 'fill' => true, 'stroke' => true );
	$allowed['defs'] = array();
	$allowed['use'] = array( 'href' => true );
	$allowed['video'] = array(
		'src' => true, 'controls' => true, 'autoplay' => true,
		'loop' => true, 'muted' => true, 'poster' => true,
		'width' => true, 'height' => true, 'style' => true, 'class' => true,
	);
	$allowed['source'] = array( 'src' => true, 'type' => true );
	$allowed['audio'] = array(
		'src' => true, 'controls' => true, 'autoplay' => true,
		'loop' => true, 'muted' => true, 'style' => true, 'class' => true,
	);
	return $allowed;
}

// Helper: Validar dominio de iframe embebido contra lista blanca
function velocita_builder_is_allowed_embed_domain( $url ) {
	if ( empty( $url ) ) return false;
	
	// Si el usuario tiene la capacidad 'unfiltered_html', permitir cualquier dominio
	if ( current_user_can( 'unfiltered_html' ) ) {
		return true;
	}

	$host = strtolower( (string) parse_url( $url, PHP_URL_HOST ) );
	if ( empty( $host ) ) return false;

	$site_host = strtolower( (string) parse_url( get_home_url(), PHP_URL_HOST ) );
	if ( $host === $site_host || ( strlen( $host ) > strlen( $site_host ) && substr( $host, -strlen( '.' . $site_host ) ) === '.' . $site_host ) ) {
		return true;
	}

	$allowed_hosts = array(
		'youtube.com',
		'www.youtube.com',
		'youtube-nocookie.com',
		'www.youtube-nocookie.com',
		'youtu.be',
		'vimeo.com',
		'player.vimeo.com',
		'google.com',
		'www.google.com',
		'maps.google.com',
		'spotify.com',
		'open.spotify.com',
		'soundcloud.com',
		'w.soundcloud.com',
		'dailymotion.com',
		'www.dailymotion.com',
	);

	foreach ( $allowed_hosts as $allowed ) {
		if ( $host === $allowed || ( strlen( $host ) > strlen( $allowed ) && substr( $host, -strlen( '.' . $allowed ) ) === '.' . $allowed ) ) {
			return true;
		}
	}

	return false;
}

// Override sanitization in element content to use custom allowed tags + iframe domain whitelist & sandboxing
function velocita_builder_kses( $content ) {
	$sanitized = wp_kses( $content, velocita_builder_allowed_html() );
	if ( strpos( $sanitized, '<iframe' ) !== false ) {
		$sanitized = preg_replace_callback( '/<iframe(\s+[^>]*)>/i', function( $matches ) {
			$tag_inside = $matches[1];
			// Extract src
			if ( preg_match( '/src=["\']([^"\']+)["\']/i', $tag_inside, $src_match ) ) {
				$url = $src_match[1];
				if ( ! velocita_builder_is_allowed_embed_domain( $url ) ) {
					$tag_inside = str_replace( $src_match[1], 'about:blank', $tag_inside );
				}
			}
			// Enforce sandbox attribute if missing and not unfiltered_html
			if ( ! current_user_can( 'unfiltered_html' ) && strpos( strtolower( $tag_inside ), 'sandbox=' ) === false ) {
				$tag_inside .= ' sandbox="allow-scripts allow-same-origin allow-popups allow-forms"';
			}
			return '<iframe' . $tag_inside . '>';
		}, $sanitized );
	}
	return $sanitized;
}

// Update the sanitize elements function to use custom kses
function velocita_builder_sanitize_text_field( $text ) {
	return velocita_builder_kses( $text );
}

// CSS file cleanup on page delete
function velocita_builder_delete_css_file( $post_id ) {
	global $wp_filesystem;
	if ( empty( $wp_filesystem ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		WP_Filesystem();
	}

	$css_path = get_post_meta( $post_id, '_velocita_css_path', true );
	if ( ! empty( $css_path ) ) {
		$upload_dir = wp_upload_dir();
		$full_path  = $upload_dir['basedir'] . '/' . $css_path;
		if ( $wp_filesystem->exists( $full_path ) ) {
			$wp_filesystem->delete( $full_path );
		}
	}
	delete_post_meta( $post_id, '_velocita_css_path' );
	delete_post_meta( $post_id, '_velocita_elements_json' );
}
add_action( 'before_delete_post', 'velocita_builder_delete_css_file' );



/* ==========================================================================
   POPUP BUILDER
   ========================================================================== */

// Register velocita_popup CPT
function velocita_builder_register_popup_cpt() {
	register_post_type( 'velocita_popup', array(
		'labels' => array( 'name' => 'Popups', 'singular_name' => 'Popup' ),
		'public' => false, 'show_ui' => true, 'show_in_menu' => 'velocita-builder',
		'capability_type' => 'post', 'supports' => array( 'title' ),
	) );
}
add_action( 'init', 'velocita_builder_register_popup_cpt', 11 );

// Inject popup HTML + lightweight JS on frontend
function velocita_builder_inject_popups() {
	if ( is_admin() ) return;
	$popups = get_posts( array( 'post_type' => 'velocita_popup', 'posts_per_page' => 10, 'post_status' => 'publish', 'meta_key' => '_velocita_popup_enabled', 'meta_value' => '1' ) );
	if ( empty( $popups ) ) return;
	foreach ( $popups as $popup ) {
		// Page targeting
		$show_pages = get_post_meta( $popup->ID, '_velocita_popup_pages', true ) ?: 'all';
		if ( $show_pages === 'home' && ! is_front_page() ) continue;
		if ( $show_pages === 'posts' && ! is_single() ) continue;
// Inject popup HTML + lightweight JS on frontend
function velocita_builder_inject_popups() {
	if ( is_admin() ) return;
	$popups = get_posts( array( 'post_type' => 'velocita_popup', 'posts_per_page' => 10, 'post_status' => 'publish', 'meta_key' => '_velocita_popup_enabled', 'meta_value' => '1' ) );
	if ( empty( $popups ) ) return;
	foreach ( $popups as $popup ) {
		// Page targeting
		$show_pages = get_post_meta( $popup->ID, '_velocita_popup_pages', true ) ?: 'all';
		if ( $show_pages === 'home' && ! is_front_page() ) continue;
		if ( $show_pages === 'posts' && ! is_single() ) continue;
		if ( $show_pages === 'pages' && ! is_page() ) continue;

		$elements_json = get_post_meta( $popup->ID, '_velocita_elements_json', true );
		if ( empty( $elements_json ) ) continue;
		$elements = json_decode( wp_unslash( $elements_json ), true );
		if ( ! is_array( $elements ) ) continue;

		$triggers_json = get_post_meta( $popup->ID, '_velocita_popup_triggers', true );
		$triggers_cfg  = ! empty( $triggers_json ) ? json_decode( wp_unslash( $triggers_json ), true ) : array();

		$trigger        = ! empty( $triggers_cfg['triggerType'] ) ? $triggers_cfg['triggerType'] : ( get_post_meta( $popup->ID, '_velocita_popup_trigger', true ) ?: 'load' );
		$delay          = isset( $triggers_cfg['delaySeconds'] ) ? intval( $triggers_cfg['delaySeconds'] ) : intval( get_post_meta( $popup->ID, '_velocita_popup_delay', true ) ?: 0 );
		$scroll         = isset( $triggers_cfg['scrollPercentage'] ) ? intval( $triggers_cfg['scrollPercentage'] ) : intval( get_post_meta( $popup->ID, '_velocita_popup_scroll', true ) ?: 50 );
		$click_selector = ! empty( $triggers_cfg['clickSelector'] ) ? esc_attr( $triggers_cfg['clickSelector'] ) : '.open-popup-btn';
		$animation      = get_post_meta( $popup->ID, '_velocita_popup_animation', true ) ?: 'fade';
		$frequency      = ! empty( $triggers_cfg['frequency'] ) ? $triggers_cfg['frequency'] : ( get_post_meta( $popup->ID, '_velocita_popup_frequency', true ) ?: '7' );
		$auto_close     = intval( get_post_meta( $popup->ID, '_velocita_popup_auto_close', true ) ?: 0 );

		$html = velocita_builder_render_elements( $elements, $popup->ID );
		$anim_inner = $animation !== 'none' ? 'opacity:0;transform:translateY(20px);transition:opacity 0.4s ease,transform 0.4s ease' : '';

		echo '<div class="velocita-popup" id="velocita-popup-' . esc_attr( $popup->ID ) . '" style="display:none;position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.5);align-items:center;justify-content:center" data-trigger="' . esc_attr( $trigger ) . '" data-delay="' . $delay . '" data-scroll="' . $scroll . '" data-click-selector="' . $click_selector . '" data-frequency="' . esc_attr( $frequency ) . '" data-auto-close="' . $auto_close . '" data-animation="' . esc_attr( $animation ) . '">';
		echo '<div class="velocita-popup-inner" style="position:relative;max-width:90vw;max-height:90vh;overflow:auto;background:#fff;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,0.3);' . $anim_inner . '">';
		echo '<button class="velocita-popup-close" style="position:absolute;top:8px;right:12px;background:none;border:none;font-size:20px;cursor:pointer;z-index:1;color:#94a3b8;transition:color 0.2s" onmouseover="this.style.color=\'#1e293b\'" onmouseout="this.style.color=\'#94a3b8\'">&times;</button>';
		echo $html;
		echo '</div></div>';
	}
	if ( ! empty( $popups ) ) {
		echo '<script>(function(){var pops=document.querySelectorAll(".velocita-popup");pops.forEach(function(pop){var t=pop.dataset.trigger,d=parseInt(pop.dataset.delay)||0,s=parseInt(pop.dataset.scroll)||50,sel=pop.dataset.clickSelector||".open-popup-btn",f=pop.dataset.frequency||"7",ac=parseInt(pop.dataset.autoClose)||0,anim=pop.dataset.animation||"fade";var inner=pop.querySelector(".velocita-popup-inner");function animIn(){if(anim==="none")return;requestAnimationFrame(function(){inner.style.opacity="1";inner.style.transform="translateY(0)"})}function animOut(cb){if(anim==="none"){cb();return}inner.style.opacity="0";inner.style.transform="translateY(20px)";setTimeout(cb,300)}function show(){document.body.style.overflow="hidden";pop.style.display="flex";animIn();if(ac>0){setTimeout(function(){close()},ac*1000)}}function close(){animOut(function(){pop.style.display="none";document.body.style.overflow=""})}function setCookie(n,v,d){var e=new Date();e.setTime(e.getTime()+d*864e5);document.cookie=n+"="+v+";expires="+e.toUTCString()+";path=/"}function getCookie(n){var m=document.cookie.match("(^|;)\\s*"+n+"\\s*=\\s*([^;]+)");return m?m.pop():""}var ck="vp_"+pop.id;var days=f==="session"?0:parseInt(f)||7;if(days===0){if(sessionStorage.getItem(ck))return}else{if(getCookie(ck))return}var closeBtn=pop.querySelector(".velocita-popup-close");if(closeBtn)closeBtn.onclick=close;pop.onclick=function(e){if(e.target===pop)close};document.addEventListener("keydown",function(e){if(e.key==="Escape"&&pop.style.display==="flex")close()});if(t==="load"){setTimeout(function(){show();if(days>0)setCookie(ck,"1",days);else sessionStorage.setItem(ck,"1")},d*1000)}else if(t==="exit"){var shown=false;document.addEventListener("mouseout",function(e){if(!shown&&e.clientY<0){show();shown=true;if(days>0)setCookie(ck,"1",days);else sessionStorage.setItem(ck,"1")}})}else if(t==="scroll"){var scrolled=false;window.addEventListener("scroll",function(){if(!scrolled&&(window.scrollY+window.innerHeight)/document.body.scrollHeight*100>=s){show();scrolled=true;if(days>0)setCookie(ck,"1",days);else sessionStorage.setItem(ck,"1")}},{passive:true})}else if(t==="click"){document.querySelectorAll(sel).forEach(function(el){el.addEventListener("click",function(e){e.preventDefault();show();if(days>0)setCookie(ck,"1",days);else sessionStorage.setItem(ck,"1")})})}else if(t==="inactivity"){var timer=null;function reset(){clearTimeout(timer);timer=setTimeout(function(){show();if(days>0)setCookie(ck,"1",days);else sessionStorage.setItem(ck,"1")},d*1000)}["mousemove","keydown","scroll","click","touchstart"].forEach(function(ev){document.addEventListener(ev,reset)});reset()}})});})();</script>';
	}
}
add_action( 'wp_footer', 'velocita_builder_inject_popups', 999 );

// Motion Effects IntersectionObserver script for viewport animations
function velocita_builder_motion_effects_script() {
	if ( is_admin() ) return;
	echo '<script>(function(){if("IntersectionObserver"in window){var obs=new IntersectionObserver(function(entries){entries.forEach(function(e){if(e.isIntersecting){e.target.classList.add("vb-animated");obs.unobserve(e.target);}});},{threshold:0.15});document.addEventListener("DOMContentLoaded",function(){document.querySelectorAll("[class*=\'vb-el-\']").forEach(function(el){if(getComputedStyle(el).opacity==="0"){obs.observe(el);}});});}})();</script>';
}
add_action( 'wp_footer', 'velocita_builder_motion_effects_script', 998 );

function velocita_builder_popup_meta_box() {
	add_meta_box( 'velocita_popup_settings', 'Configuracion del Popup', function($post) {
		$trigger   = get_post_meta( $post->ID, '_velocita_popup_trigger', true ) ?: 'load';
		$delay     = get_post_meta( $post->ID, '_velocita_popup_delay', true ) ?: '0';
		$scroll    = get_post_meta( $post->ID, '_velocita_popup_scroll', true ) ?: '50';
		$enabled   = get_post_meta( $post->ID, '_velocita_popup_enabled', true ) ?: '1';
		$animation = get_post_meta( $post->ID, '_velocita_popup_animation', true ) ?: 'fade';
		$frequency = get_post_meta( $post->ID, '_velocita_popup_frequency', true ) ?: '7';
		$auto_close = get_post_meta( $post->ID, '_velocita_popup_auto_close', true ) ?: '0';
		$pages     = get_post_meta( $post->ID, '_velocita_popup_pages', true ) ?: 'all';
		wp_nonce_field( 'velocita_popup_save', 'velocita_popup_nonce' );
		echo '<p><label><input type="checkbox" name="velocita_popup_enabled" value="1" ' . checked( $enabled, '1', false ) . '> <strong>Habilitado</strong></label></p>';
		echo '<hr><p><strong>Trigger</strong></p>';
		echo '<p><label>Activacion: <select name="velocita_popup_trigger">';
		foreach ( array( 'load' => 'Al cargar la pagina', 'exit' => 'Intencion de salida', 'scroll' => 'Scroll (%)', 'inactivity' => 'Inactividad (seg)' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $trigger, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></label></p>';
		echo '<p><label>Retraso / Scroll / Inactividad: <input type="number" name="velocita_popup_delay" value="' . esc_attr( $delay ) . '" min="0" style="width:80px"></label></p>';
		if ( $trigger === 'scroll' ) echo '<p><label>Scroll %: <input type="number" name="velocita_popup_scroll" value="' . esc_attr( $scroll ) . '" min="0" max="100" style="width:80px"></label></p>';
		echo '<hr><p><strong>Animacion</strong></p>';
		echo '<p><select name="velocita_popup_animation">';
		foreach ( array( 'fade' => 'Desvanecer', 'slideUp' => 'Deslizar arriba', 'slideDown' => 'Deslizar abajo', 'zoom' => 'Zoom', 'none' => 'Sin animacion' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $animation, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></p>';
		echo '<hr><p><strong>Frecuencia</strong></p>';
		echo '<p><select name="velocita_popup_frequency">';
		foreach ( array( '0' => 'Siempre (cada visita)', '1' => '1 vez al dia', '7' => '1 vez por semana', '30' => '1 vez al mes', 'session' => '1 vez por sesion' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $frequency, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></p>';
		echo '<p><label>Auto-cerrar (seg): <input type="number" name="velocita_popup_auto_close" value="' . esc_attr( $auto_close ) . '" min="0" style="width:80px"> (0 = manual)</label></p>';
		echo '<hr><p><strong>Mostrar en</strong></p>';
		echo '<p><select name="velocita_popup_pages">';
		foreach ( array( 'all' => 'Todas las paginas', 'home' => 'Solo pagina de inicio', 'posts' => 'Solo entradas del blog', 'pages' => 'Solo paginas' ) as $v => $l ) {
			echo '<option value="' . $v . '" ' . selected( $pages, $v, false ) . '>' . $l . '</option>';
		}
		echo '</select></p>';
	}, 'velocita_popup', 'side' );
}
add_action( 'add_meta_boxes', 'velocita_builder_popup_meta_box' );

function velocita_builder_save_popup_meta( $post_id ) {
	if ( ! isset( $_POST['velocita_popup_nonce'] ) || ! wp_verify_nonce( $_POST['velocita_popup_nonce'], 'velocita_popup_save' ) ) return;
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) return;
	if ( ! current_user_can( 'edit_post', $post_id ) ) return;
	update_post_meta( $post_id, '_velocita_popup_enabled', isset( $_POST['velocita_popup_enabled'] ) ? '1' : '0' );
	if ( isset( $_POST['velocita_popup_trigger'] ) ) update_post_meta( $post_id, '_velocita_popup_trigger', sanitize_text_field( $_POST['velocita_popup_trigger'] ) );
	if ( isset( $_POST['velocita_popup_delay'] ) ) update_post_meta( $post_id, '_velocita_popup_delay', intval( $_POST['velocita_popup_delay'] ) );
	if ( isset( $_POST['velocita_popup_scroll'] ) ) update_post_meta( $post_id, '_velocita_popup_scroll', intval( $_POST['velocita_popup_scroll'] ) );
	if ( isset( $_POST['velocita_popup_animation'] ) ) update_post_meta( $post_id, '_velocita_popup_animation', sanitize_text_field( $_POST['velocita_popup_animation'] ) );
	if ( isset( $_POST['velocita_popup_frequency'] ) ) update_post_meta( $post_id, '_velocita_popup_frequency', sanitize_text_field( $_POST['velocita_popup_frequency'] ) );
	if ( isset( $_POST['velocita_popup_auto_close'] ) ) update_post_meta( $post_id, '_velocita_popup_auto_close', intval( $_POST['velocita_popup_auto_close'] ) );
	if ( isset( $_POST['velocita_popup_pages'] ) ) update_post_meta( $post_id, '_velocita_popup_pages', sanitize_text_field( $_POST['velocita_popup_pages'] ) );
}
add_action( 'save_post', 'velocita_builder_save_popup_meta' );


/* ==========================================================================
   VERSION HISTORY (WordPress Revisions) — 100%
   ========================================================================== */

// Save element JSON into WordPress revision system
function velocita_builder_save_revision( $post_id ) {
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) return;
	if ( wp_is_post_revision( $post_id ) ) return;
	if ( wp_is_post_autosave( $post_id ) ) return;
	$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );

// Limit revisions to last 15 per page
function velocita_builder_limit_revisions( $num, $post ) {
	return 15;
}
add_filter( 'wp_revisions_to_keep', 'velocita_builder_limit_revisions', 10, 2 );

// Clean up revision meta on revision delete
function velocita_builder_delete_revision_meta( $revision_id ) {
	delete_post_meta( $revision_id, '_velocita_elements_json' );
	delete_post_meta( $revision_id, '_velocita_element_count' );
}
add_action( 'delete_post', 'velocita_builder_delete_revision_meta' );

// Add "Revisions" button in admin bar for Velocita pages
function velocita_builder_admin_bar_revisions( $wp_admin_bar ) {
	if ( is_admin() || ! is_singular( array( 'page', 'post' ) ) ) return;
	$post_id = get_the_ID();
	$elements = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $elements ) ) return;
	$revisions = wp_get_post_revisions( $post_id );
	if ( count( $revisions ) <= 1 ) return;
	$wp_admin_bar->add_node( array(
		'id'    => 'velocita-revisions',
		'title' => 'Historial (' . count( $revisions ) . ' revisiones)',
		'href'  => admin_url( 'revision.php?revision=' . array_key_first( $revisions ) ),
		'meta'  => array( 'title' => 'Ver historial de cambios de Velocita' ),
	) );
}
add_action( 'admin_bar_menu', 'velocita_builder_admin_bar_revisions', 100 );


/* ==========================================================================
   MOTION EFFECTS � Sticky + Parallax + Scroll Animations
   ========================================================================== */

// Add motion data attributes to elements
function velocita_builder_add_motion_attrs( $html, $el ) {
	$style = isset( $el['style'] ) ? $el['style'] : array();
	if ( ! empty( $style['motionSticky'] ) ) {
		$offset = ! empty( $style['motionStickyOffset'] ) ? intval( $style['motionStickyOffset'] ) : 0;
		$html = str_replace( 'class="', 'data-vb-sticky="' . $offset . '" class="', $html );
	}
	if ( ! empty( $style['motionParallax'] ) ) {
		$speed = ! empty( $style['motionParallaxSpeed'] ) ? floatval( $style['motionParallaxSpeed'] ) : 0.5;
		$html = str_replace( 'class="', 'data-vb-parallax="' . $speed . '" class="', $html );
	}
	if ( ! empty( $style['motionEntrance'] ) && $style['motionEntrance'] !== 'none' ) {
		$entrance_map = array(
			'fade' => 'fadeIn', 'slide-up' => 'slideUp', 'slide-left' => 'slideLeft',
			'slide-right' => 'slideRight', 'zoom' => 'zoomIn',
		);
		$anim = isset( $entrance_map[ $style['motionEntrance'] ] ) ? $entrance_map[ $style['motionEntrance'] ] : 'fadeIn';
		$html = str_replace( 'class="', 'data-vb-entrance="' . esc_attr( $anim ) . '" class="', $html );
		if ( ! empty( $style['animationDuration'] ) ) {
			$html = str_replace( 'class="', 'data-vb-duration="' . esc_attr( $style['animationDuration'] ) . '" class="', $html );
		}
		if ( ! empty( $style['animationDelay'] ) ) {
			$html = str_replace( 'class="', 'data-vb-delay="' . esc_attr( $style['animationDelay'] ) . '" class="', $html );
		}
	}
	if ( ! empty( $style['animationType'] ) && $style['animationType'] !== 'none' ) {
		$html = str_replace( 'class="', 'data-vb-animate="' . esc_attr( $style['animationType'] ) . '" class="', $html );
	}
	return $html;
}
add_filter( 'velocita_render_element_html', 'velocita_builder_add_motion_attrs', 20, 2 );

// Inject lightweight Intersection Observer for scroll animations + sticky + parallax + entrance
function velocita_builder_motion_script() {
	if ( is_admin() ) return;
	echo '<script>(function(){var s=document.querySelectorAll("[data-vb-sticky]");s.forEach(function(e){var o=parseInt(e.dataset.vbSticky)||0;e.style.position="sticky";e.style.top=o+"px";e.style.zIndex="100"});var a=document.querySelectorAll("[data-vb-entrance]");if(a.length&&"IntersectionObserver"in window){var ob=new IntersectionObserver(function(e){e.forEach(function(en){if(en.isIntersecting){var t=en.target.dataset.vbEntrance;var d=en.target.dataset.vbDuration||"0.6s";var dl=en.target.dataset.vbDelay||"0s";en.target.style.animation=t+" "+d+" "+dl+" both";ob.unobserve(en.target)}})},{threshold:0.1,rootMargin:"0px 0px -50px 0px"});a.forEach(function(e){ob.observe(e)})}var p=document.querySelectorAll("[data-vb-parallax]");if(p.length){window.addEventListener("scroll",function(){p.forEach(function(e){var sp=parseFloat(e.dataset.vbParallax)||0.5;var r=e.getBoundingClientRect();var vh=window.innerHeight;if(r.top<vh&&r.bottom>0){var y=(r.top-vh)*sp*0.2;e.style.transform="translate3d(0,"+y+"px,0)";e.style.willChange="transform"}})},{passive:true})}})();</script>';
}
add_action( 'wp_footer', 'velocita_builder_motion_script', 998 );


/* ==========================================================================
   DYNAMIC BINDING � ACF Integration
   ========================================================================== */

// Extended resolve_text with ACF support
function velocita_builder_resolve_dynamic_text( $text, $field_key, $post_id, $db = array() ) {
	if ( empty( $field_key ) ) return $text;

	if ( $field_key === 'post_title' ) { $p = get_post( $post_id ); return $p ? $p->post_title : $text; }
	if ( $field_key === 'post_author' ) { $p = get_post( $post_id ); $aid = $p ? $p->post_author : 0; return $aid ? get_the_author_meta( 'display_name', $aid ) : $text; }
	if ( $field_key === 'post_date' ) return get_the_date( '', $post_id ) ?: $text;
	if ( $field_key === 'post_excerpt' ) { $excerpt = get_the_excerpt( $post_id ); return $excerpt ? wp_strip_all_tags( $excerpt ) : $text; }
	if ( $field_key === 'post_featured_image' ) { $img = get_the_post_thumbnail_url( $post_id, 'full' ); return $img ?: $text; }
	if ( $field_key === 'post_categories' ) { $cats = get_the_category_list( ', ', '', $post_id ); return $cats ? wp_strip_all_tags( $cats ) : $text; }
	if ( $field_key === 'post_tags' ) { $tags = get_the_tag_list( '', ', ', $post_id ); return $tags ? wp_strip_all_tags( $tags ) : $text; }
	if ( $field_key === 'site_title' ) return get_bloginfo( 'name' ) ?: $text;
	if ( $field_key === 'site_tagline' ) return get_bloginfo( 'description' ) ?: $text;
	if ( $field_key === 'current_year' ) return date( 'Y' );

	if ( $field_key === 'woo_price' && function_exists( 'wc_get_product' ) ) {
		$pid = ! empty( $db['fallbackValue'] ) ? intval( $db['fallbackValue'] ) : $post_id;
		$product = wc_get_product( $pid );
		return $product ? $product->get_price_html() : $text;
	}
	if ( $field_key === 'woo_title' && function_exists( 'wc_get_product' ) ) {
		$pid = ! empty( $db['fallbackValue'] ) ? intval( $db['fallbackValue'] ) : $post_id;
		$product = wc_get_product( $pid );
		return $product ? $product->get_name() : $text;
	}

	if ( function_exists( 'get_field' ) ) {
		$acf_name = ! empty( $db['acfFieldName'] ) ? $db['acfFieldName'] : ( ! empty( $db['fallbackValue'] ) ? $db['fallbackValue'] : '' );
		if ( ( $field_key === 'acf_text' || $field_key === 'acf_image' || $field_key === 'acf_url' ) && $acf_name ) {
			$value = get_field( $acf_name, $post_id );
			if ( $value ) {
				if ( is_array( $value ) ) return esc_url( $value['url'] ?? '' ) ?: $text;
				return ( $field_key === 'acf_url' ? esc_url( (string) $value ) : esc_html( (string) $value ) ) ?: $text;
			}
		}
	}
	if ( $field_key === 'custom_meta' ) {
		$meta = get_post_meta( $post_id, '_velocita_custom_meta', true );
		return $meta ?: ( ! empty( $db['fallbackValue'] ) ? $db['fallbackValue'] : $text );
	}
	return $text;
}

// Override the element renderer resolve_text function
function velocita_builder_update_resolve_text() {
	// Hook into the renderer to use our extended resolver
	add_filter( 'velocita_render_element_html', function( $html, $el ) {
		// This is handled inside each widget renderer via $resolve_text callback
		return $html;
	}, 1, 2 );
}


/* ==========================================================================
   WOOCOMMERCE WIDGETS (Conditional)
   ========================================================================== */

// Helper: Get active WC Product
if ( ! function_exists( 'velocita_get_current_product' ) ) {
	function velocita_get_current_product( $post_id = 0 ) {
		global $product;
		if ( $product instanceof WC_Product ) {
			return $product;
		}
		if ( $post_id > 0 ) {
			$p = wc_get_product( $post_id );
			if ( $p ) return $p;
		}
		$current_id = get_the_ID();
		if ( $current_id ) {
			$p = wc_get_product( $current_id );
			if ( $p ) return $p;
		}
		$recent = wc_get_products( array( 'limit' => 1, 'status' => 'publish' ) );
		if ( ! empty( $recent ) ) {
			return $recent[0];
		}
		return null;
	}
}

// Register WooCommerce widgets only if WC is active
function velocita_builder_register_woo_widgets() {
	if ( ! class_exists( 'WooCommerce' ) ) return;

	// Product Grid
	velocita_register_widget( 'product_grid', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$limit   = ! empty( $content['queryLimit'] ) ? intval( $content['queryLimit'] ) : 4;
		$products = wc_get_products( array( 'limit' => $limit, 'status' => 'publish' ) );
		$html = '<div class="' . esc_attr( $base_class ) . '" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:24px">';
		foreach ( $products as $product ) {
			$html .= '<div class="vb-product-card" style="background:#fff;border-radius:8px;overflow:hidden;border:1px solid #e2e8f0">';
			$html .= '<a href="' . esc_url( $product->get_permalink() ) . '">' . $product->get_image( 'medium', array( 'style' => 'width:100%;height:200px;object-fit:cover' ) ) . '</a>';
			$html .= '<div style="padding:16px"><h3 style="font-size:14px;font-weight:600;margin:0 0 8px 0"><a href="' . esc_url( $product->get_permalink() ) . '" style="color:#1e293b;text-decoration:none">' . esc_html( $product->get_name() ) . '</a></h3>';
			$html .= '<span style="font-size:16px;font-weight:700;color:#6366f1">' . $product->get_price_html() . '</span></div>';
			$html .= '</div>';
		}
		$html .= '</div>';
		return $html;
	} );

	// Add to Cart Button (Simple)
	velocita_register_widget( 'add_to_cart', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$product_id = ! empty( $content['queryLimit'] ) ? intval( $content['queryLimit'] ) : 0;
		if ( $product_id <= 0 ) {
			$product = velocita_get_current_product( $post_id );
			$product_id = $product ? $product->get_id() : 0;
		}
		if ( $product_id <= 0 ) return '<div class="' . esc_attr( $base_class ) . '"><p>Selecciona un producto en la pestaña Contenido</p></div>';
		$product = wc_get_product( $product_id );
		if ( ! $product ) return '<div class="' . esc_attr( $base_class ) . '"><p>Producto no encontrado</p></div>';
		return '<div class="' . esc_attr( $base_class ) . '"><a href="?add-to-cart=' . $product_id . '" class="vb-add-to-cart button alt" style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">' . esc_html( $product->add_to_cart_text() ) . '</a></div>';
	} );

	// WC Product Title
	velocita_register_widget( 'wc_product_title', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		$title = $product ? $product->get_name() : get_the_title( $post_id );
		return '<div class="' . esc_attr( $base_class ) . '"><h1 class="product_title entry-title">' . esc_html( $title ) . '</h1></div>';
	} );

	// WC Product Price
	velocita_register_widget( 'wc_product_price', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		$price_html = $product ? $product->get_price_html() : '<span class="price"><span class="amount">$29.99</span></span>';
		return '<div class="' . esc_attr( $base_class ) . '"><p class="price">' . $price_html . '</p></div>';
	} );

	// WC Product Rating
	velocita_register_widget( 'wc_product_rating', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_template_single_rating' ) ) {
			global $product;
			woocommerce_template_single_rating();
		} else {
			echo '<div class="woocommerce-product-rating"><span class="star-rating">★★★★★</span> (12 valoraciones)</div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Description
	velocita_register_widget( 'wc_product_description', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		$desc = $product ? $product->get_description() : get_the_content( null, false, $post_id );
		return '<div class="' . esc_attr( $base_class ) . '"><div class="woocommerce-product-details__short-description">' . wp_kses_post( wpautop( $desc ) ) . '</div></div>';
	} );

	// WC Product Gallery
	velocita_register_widget( 'wc_product_gallery', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_show_product_images' ) ) {
			global $product;
			woocommerce_show_product_images();
		} else {
			echo '<div class="woocommerce-product-gallery"><img src="https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800" style="width:100%;max-height:400px;object-fit:cover;border-radius:12px;" /></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Add to Cart (Full Form with variations & quantity)
	velocita_register_widget( 'wc_product_add_to_cart', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_template_single_add_to_cart' ) ) {
			global $product;
			woocommerce_template_single_add_to_cart();
		} else {
			echo '<form class="cart"><button type="button" class="single_add_to_cart_button button alt" style="padding:12px 24px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-weight:700">Añadir al carrito</button></form>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Meta
	velocita_register_widget( 'wc_product_meta', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_template_single_meta' ) ) {
			global $product;
			woocommerce_template_single_meta();
		} else {
			echo '<div class="product_meta"><span>SKU: VEL-001</span> | <span>Categoría: General</span></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Tabs
	velocita_register_widget( 'wc_product_tabs', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_output_product_data_tabs' ) ) {
			global $product;
			woocommerce_output_product_data_tabs();
		} else {
			echo '<div class="woocommerce-tabs"><ul class="tabs"><li><a href="#">Descripción</a></li></ul><div class="panel">Detalles del producto</div></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Related Products
	velocita_register_widget( 'wc_related_products', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_related_products' ) ) {
			global $product;
			woocommerce_related_products( array( 'posts_per_page' => 4, 'columns' => 4 ) );
		} else {
			echo '<div class="related products"><h2>Productos relacionados</h2></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Breadcrumbs
	velocita_register_widget( 'wc_breadcrumbs', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( function_exists( 'woocommerce_breadcrumb' ) ) {
			woocommerce_breadcrumb();
		} else {
			echo '<nav class="woocommerce-breadcrumb">Inicio / Tienda / Producto</nav>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Cart Page
	velocita_register_widget( 'wc_cart_page', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( shortcode_exists( 'woocommerce_cart' ) ) {
			echo do_shortcode( '[woocommerce_cart]' );
		} else {
			echo '<div class="woocommerce-cart-preview"><p>Página de Carrito WooCommerce (Shortcode [woocommerce_cart])</p></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Checkout Page
	velocita_register_widget( 'wc_checkout_page', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( shortcode_exists( 'woocommerce_checkout' ) ) {
			echo do_shortcode( '[woocommerce_checkout]' );
		} else {
			echo '<div class="woocommerce-checkout-preview"><p>Página de Checkout WooCommerce (Shortcode [woocommerce_checkout])</p></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Off-Canvas Mini-Cart Drawer
	velocita_register_widget( 'wc_mini_cart', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content       = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$show_badge    = ! isset( $content['showBadge'] ) || ! empty( $content['showBadge'] );
		$show_subtotal = ! isset( $content['showSubtotal'] ) || ! empty( $content['showSubtotal'] );
		$position      = ! empty( $content['drawerPosition'] ) ? $content['drawerPosition'] : 'right';

		$count    = function_exists( 'WC' ) && WC()->cart ? WC()->cart->get_cart_contents_count() : 0;
		$subtotal = function_exists( 'WC' ) && WC()->cart ? WC()->cart->get_cart_subtotal() : '$0.00';

		ob_start();
		echo '<div class="' . esc_attr( $base_class ) . ' velocita-mini-cart-wrapper">';
		echo '<button type="button" class="velocita-mini-cart-toggle" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;background:#1e293b;color:#fff;border:none;border-radius:8px;font-weight:600;font-size:13px;cursor:pointer;position:relative;">';
		echo '<span class="velocita-cart-icon">🛍️</span>';
		if ( $show_subtotal ) {
			echo '<span class="velocita-cart-subtotal">' . $subtotal . '</span>';
		}
		if ( $show_badge ) {
			echo '<span class="velocita-cart-badge" style="position:absolute;top:-6px;right:-6px;background:#ef4444;color:#fff;border-radius:9999px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800">' . $count . '</span>';
		}
		echo '</button>';

		// Off-Canvas Drawer Markup
		$drawer_pos_style = $position === 'left' ? 'left:0;right:auto;transform:translateX(-100%)' : 'right:0;left:auto;transform:translateX(100%)';
		echo '<div class="velocita-mini-cart-drawer" style="position:fixed;top:0;bottom:0;width:380px;max-width:90vw;background:#fff;z-index:999999;box-shadow:0 10px 40px rgba(0,0,0,0.2);transition:transform 0.3s ease;' . $drawer_pos_style . '">';
		echo '<div style="padding:16px 20px;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:between;border-bottom:1px solid #1e293b">';
		echo '<h3 style="margin:0;font-size:15px;font-weight:700">Carrito de Compras</h3>';
		echo '<button type="button" class="velocita-mini-cart-close" style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer">&times;</button>';
		echo '</div>';
		echo '<div class="velocita-mini-cart-content" style="padding:20px;height:calc(100% - 60px);overflow-y:auto">';
		if ( function_exists( 'woocommerce_mini_cart' ) ) {
			woocommerce_mini_cart();
		} else {
			echo '<p style="text-align:center;color:#64748b;font-size:13px">Tu carrito está vacío.</p>';
		}
		echo '</div>';
		echo '</div>';

		// Drawer Overlay Backdrop
		echo '<div class="velocita-mini-cart-overlay" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,0.6);z-index:999998;backdrop-filter:blur(2px)"></div>';

		echo '</div>';
		return ob_get_clean();
	} );
}
add_action( 'init', 'velocita_builder_register_woo_widgets', 20 );

// WooCommerce AJAX Fragment update for Mini-Cart
function velocita_builder_mini_cart_fragments( $fragments ) {
	if ( ! function_exists( 'WC' ) || ! WC()->cart ) return $fragments;
	$count    = WC()->cart->get_cart_contents_count();
	$subtotal = WC()->cart->get_cart_subtotal();

	$fragments['span.velocita-cart-badge']    = '<span class="velocita-cart-badge" style="position:absolute;top:-6px;right:-6px;background:#ef4444;color:#fff;border-radius:9999px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800">' . $count . '</span>';
	$fragments['span.velocita-cart-subtotal'] = '<span class="velocita-cart-subtotal">' . $subtotal . '</span>';

	ob_start();
	echo '<div class="velocita-mini-cart-content" style="padding:20px;height:calc(100% - 60px);overflow-y:auto">';
	if ( function_exists( 'woocommerce_mini_cart' ) ) {
		woocommerce_mini_cart();
	}
	echo '</div>';
	$fragments['div.velocita-mini-cart-content'] = ob_get_clean();

	return $fragments;
}
add_filter( 'woocommerce_add_to_cart_fragments', 'velocita_builder_mini_cart_fragments' );

// Script de eventos Off-Canvas Mini-Cart
function velocita_builder_mini_cart_script() {
	if ( is_admin() ) return;
	echo '<script>(function(){document.addEventListener("DOMContentLoaded",function(){function openCart(){var d=document.querySelector(".velocita-mini-cart-drawer");var o=document.querySelector(".velocita-mini-cart-overlay");if(d){d.style.transform="translateX(0)";}if(o){o.style.display="block";}}function closeCart(){var d=document.querySelector(".velocita-mini-cart-drawer");var o=document.querySelector(".velocita-mini-cart-overlay");if(d){var pos=d.style.left==="0px"?"-100%":"100%";d.style.transform="translateX("+pos+")";}if(o){o.style.display="none";}}document.addEventListener("click",function(e){if(e.target.closest(".velocita-mini-cart-toggle")){e.preventDefault();openCart();}if(e.target.closest(".velocita-mini-cart-close")||e.target.matches(".velocita-mini-cart-overlay")){closeCart();}});if(typeof jQuery!=="undefined"){jQuery(document.body).on("added_to_cart",function(){openCart();});}});})();</script>';
}
add_action( 'wp_footer', 'velocita_builder_mini_cart_script', 997 );



/* ==========================================================================
   ADVANCED FORMS � Submission, Webhooks, Email, Redirect, Multi-step
   ========================================================================== */

// Helper: Validar URL externa previniendo SSRF hacia IPs privadas/redes internas
function velocita_builder_validate_external_url( $url ) {
	if ( empty( $url ) ) return false;
	$validated = wp_http_validate_url( $url );
	if ( ! $validated ) return false;

	$host = strtolower( (string) parse_url( $validated, PHP_URL_HOST ) );
	if ( empty( $host ) || $host === 'localhost' || $host === '127.0.0.1' || $host === '::1' ) {
		return false;
	}

	$ip = gethostbyname( $host );
	if ( $ip && $ip !== $host ) {
		if ( filter_var( $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) === false ) {
			return false;
		}
	}

	return $validated;
}

// Helper: Registro de Auditoría de Seguridad
function velocita_builder_log_audit( $action, $post_id = 0, $details = '' ) {
	$user = wp_get_current_user();
	$log_entry = array(
		'timestamp' => current_time( 'mysql' ),
		'user_id'   => $user->ID,
		'user_login'=> $user->user_login ? $user->user_login : 'anonymous',
		'action'    => sanitize_text_field( $action ),
		'post_id'   => intval( $post_id ),
		'details'   => sanitize_text_field( $details ),
		'ip'        => isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( $_SERVER['REMOTE_ADDR'] ) : '0.0.0.0',
	);

	$logs = get_option( '_velocita_audit_logs', array() );
	if ( ! is_array( $logs ) ) $logs = array();

	array_unshift( $logs, $log_entry );
	if ( count( $logs ) > 100 ) {
		$logs = array_slice( $logs, 0, 100 );
	}

	update_option( '_velocita_audit_logs', $logs, false );
	do_action( 'velocita_builder_audit_log', $log_entry );
}

// Helper: Rate limiting para peticiones AJAX de administración
function velocita_builder_check_authenticated_rate_limit( $action = 'builder_action', $max_requests = 40, $period_seconds = 60 ) {
	$user_id = get_current_user_id();
	if ( $user_id <= 0 ) return;

	$key     = 'velocita_rl_' . $action . '_' . $user_id;
	$current = (int) get_transient( $key );

	if ( $current >= $max_requests ) {
		wp_send_json_error( array( 'message' => 'Límite de solicitudes de edición excedido. Por favor espera un minuto.' ), 429 );
	}

	set_transient( $key, $current + 1, $period_seconds );
}

// AJAX: Process form submission
function velocita_builder_submit_form() {
	check_ajax_referer( 'velocita_form_action', 'vb_form_nonce' );

	// 1. Anti-Spam Honeypot Check
	if ( ! empty( $_POST['vb_hp_check'] ) ) {
		// Trap silencioso para bots
		wp_send_json_success( array( 'message' => 'Formulario enviado correctamente.' ) );
	}

	// 2. IP Rate Limiting (Máx 5 envíos por minuto por IP)
	$ip       = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( $_SERVER['REMOTE_ADDR'] ) : '0.0.0.0';
	$rl_key   = 'velocita_form_rl_' . md5( $ip );
	$rl_count = (int) get_transient( $rl_key );
	if ( $rl_count >= 5 ) {
		wp_send_json_error( array( 'message' => 'Demasiados envíos desde tu IP. Por favor espera un minuto antes de reintentar.' ), 429 );
	}
	set_transient( $rl_key, $rl_count + 1, 60 );

	$element_id = isset( $_POST['vb_element_id'] ) ? sanitize_text_field( wp_unslash( $_POST['vb_element_id'] ) ) : '';
	$post_id    = isset( $_POST['vb_post_id'] ) ? intval( $_POST['vb_post_id'] ) : 0;
	$form_data  = array();
	foreach ( $_POST as $key => $value ) {
		if ( strpos( $key, 'vb_field_' ) === 0 ) {
			$form_data[ substr( $key, 9 ) ] = sanitize_text_field( wp_unslash( $value ) );
		}
	}
	if ( empty( $form_data ) ) { wp_send_json_error( array( 'message' => 'No hay datos del formulario.' ) ); }

	// Find element config
	$elements = get_post_meta( $post_id, '_velocita_elements_json', true );
	$config   = array();
	if ( $elements ) {
		$parsed = json_decode( wp_unslash( $elements ), true );
		$found  = velocita_builder_find_element( $parsed, $element_id );
		if ( $found && isset( $found['content'] ) ) $config = $found['content'];
	}

	// 3. Webhook (Zapier/Make) con prevención SSRF
	$webhook_url = ! empty( $config['webhookUrl'] ) ? esc_url_raw( $config['webhookUrl'] ) : '';
	if ( $webhook_url && velocita_builder_validate_external_url( $webhook_url ) ) {
		wp_remote_post( $webhook_url, array( 'body' => $form_data, 'timeout' => 10 ) );
	}

	// Email notification
	$email_to = ! empty( $config['emailTo'] ) ? sanitize_email( $config['emailTo'] ) : get_option( 'admin_email' );
	if ( $email_to ) {
		$subject = ! empty( $config['emailSubject'] ) ? sanitize_text_field( $config['emailSubject'] ) : 'Nuevo formulario de ' . get_bloginfo( 'name' );
		$body = '';
		foreach ( $form_data as $k => $v ) { $body .= ucfirst( $k ) . ': ' . $v . "\n"; }
		wp_mail( $email_to, $subject, $body );
	}

	// Mailchimp integration
	$mc_api   = get_option( 'velocita_mailchimp_api_key', '' );
	$mc_list  = ! empty( $config['mailchimpList'] ) ? sanitize_text_field( $config['mailchimpList'] ) : '';
	$form_email = isset( $form_data['email'] ) ? $form_data['email'] : ( isset( $form_data['correo'] ) ? $form_data['correo'] : '' );

	if ( $mc_api && $mc_list && $form_email ) {
		$dc = explode( '-', $mc_api ); $dc = end( $dc );
		wp_remote_post( 'https://' . $dc . '.api.mailchimp.com/3.0/lists/' . $mc_list . '/members', array(
			'headers' => array( 'Authorization' => 'apikey ' . $mc_api, 'Content-Type' => 'application/json' ),
			'body'    => json_encode( array( 'email_address' => $form_email, 'status' => 'subscribed', 'merge_fields' => array( 'FNAME' => $form_data['nombre'] ?? '', 'LNAME' => $form_data['apellido'] ?? '' ) ) ),
			'timeout' => 10,
		) );
	}

	// ConvertKit integration
	$ck_api     = get_option( 'velocita_convertkit_api_key', '' );
	$ck_form_id = ! empty( $config['convertkitFormId'] ) ? sanitize_text_field( $config['convertkitFormId'] ) : '';
	if ( $ck_api && $ck_form_id && $form_email ) {
		wp_remote_post( 'https://api.convertkit.com/v3/forms/' . rawurlencode( $ck_form_id ) . '/subscribe', array(
			'headers' => array( 'Content-Type' => 'application/json' ),
			'body'    => json_encode( array(
				'api_key'    => $ck_api,
				'email'      => $form_email,
				'first_name' => $form_data['nombre'] ?? '',
			) ),
			'timeout' => 10,
		) );
	}

	// ActiveCampaign integration
	$ac_url     = rtrim( get_option( 'velocita_ac_api_url', '' ), '/' );
	$ac_key     = get_option( 'velocita_ac_api_key', '' );
	$ac_list_id = ! empty( $config['activecampaignListId'] ) ? intval( $config['activecampaignListId'] ) : 0;
	if ( $ac_url && $ac_key && $form_email ) {
		$contact_res = wp_remote_post( $ac_url . '/api/3/contacts', array(
			'headers' => array( 'Api-Token' => $ac_key, 'Content-Type' => 'application/json' ),
			'body'    => json_encode( array(
				'contact' => array(
					'email'     => $form_email,
					'firstName' => $form_data['nombre'] ?? '',
					'lastName'  => $form_data['apellido'] ?? '',
				),
			) ),
			'timeout' => 10,
		) );
		if ( $ac_list_id > 0 && ! is_wp_error( $contact_res ) ) {
			$c_body = json_decode( wp_remote_retrieve_body( $contact_res ), true );
			$cid    = $c_body['contact']['id'] ?? 0;
			if ( $cid ) {
				wp_remote_post( $ac_url . '/api/3/contactLists', array(
					'headers' => array( 'Api-Token' => $ac_key, 'Content-Type' => 'application/json' ),
					'body'    => json_encode( array(
						'contactList' => array(
							'list'    => $ac_list_id,
							'contact' => $cid,
							'status'  => 1,
						),
					) ),
					'timeout' => 10,
				) );
			}
		}
	}

	// Brevo (Sendinblue) integration
	$brevo_key     = get_option( 'velocita_brevo_api_key', '' );
	$brevo_list_id = ! empty( $config['brevoListId'] ) ? intval( $config['brevoListId'] ) : 0;
	if ( $brevo_key && $form_email ) {
		$brevo_body = array(
			'email'         => $form_email,
			'updateEnabled' => true,
			'attributes'    => array(
				'FIRSTNAME' => $form_data['nombre'] ?? '',
				'LASTNAME'  => $form_data['apellido'] ?? '',
			),
		);
		if ( $brevo_list_id > 0 ) {
			$brevo_body['listIds'] = array( $brevo_list_id );
		}
		wp_remote_post( 'https://api.brevo.com/v3/contacts', array(
			'headers' => array( 'api-key' => $brevo_key, 'Content-Type' => 'application/json' ),
			'body'    => json_encode( $brevo_body ),
			'timeout' => 10,
		) );
	}

	// 4. Redirect URL seguro
	$redirect_raw = ! empty( $config['redirectUrl'] ) ? esc_url_raw( $config['redirectUrl'] ) : '';
	$redirect = '';
	if ( $redirect_raw ) {
		if ( strpos( $redirect_raw, '/' ) === 0 || velocita_builder_validate_external_url( $redirect_raw ) ) {
			$redirect = $redirect_raw;
		}
	}

	wp_send_json_success( array( 'message' => 'Formulario enviado correctamente.', 'redirect' => $redirect ) );
}
add_action( 'wp_ajax_velocita_submit_form', 'velocita_builder_submit_form' );
add_action( 'wp_ajax_nopriv_velocita_submit_form', 'velocita_builder_submit_form' );

// Helper: find element by ID in tree
function velocita_builder_find_element( $elements, $id ) {
	foreach ( $elements as $el ) {
		if ( isset( $el['id'] ) && $el['id'] === $id ) return $el;
		if ( ! empty( $el['children'] ) ) { $found = velocita_builder_find_element( $el['children'], $id ); if ( $found ) return $found; }
	}
	return null;
}

// Mailchimp settings page
function velocita_builder_mailchimp_settings() {
	add_options_page( 'Velocita Forms', 'Velocita Forms', 'manage_options', 'velocita-forms', function() {
		if ( isset( $_POST['velocita_mailchimp_api_key'] ) && wp_verify_nonce( $_POST['_wpnonce'], 'velocita_forms_save' ) ) {
			update_option( 'velocita_mailchimp_api_key', sanitize_text_field( wp_unslash( $_POST['velocita_mailchimp_api_key'] ) ) );
			echo '<div class="updated"><p>Configuracion guardada.</p></div>';
		}
		$api_key = get_option( 'velocita_mailchimp_api_key', '' );
		echo '<div class="wrap"><h1>Velocita Forms � Configuracion</h1>';
		echo '<form method="post"><table class="form-table"><tr><th>Mailchimp API Key</th><td><input type="text" name="velocita_mailchimp_api_key" value="' . esc_attr( $api_key ) . '" class="regular-text" placeholder="xxxxxxxx-usXX" /></td></tr></table>';
		wp_nonce_field( 'velocita_forms_save' );
		echo '<p class="submit"><input type="submit" class="button-primary" value="Guardar"></p></form></div>';
	} );
}
add_action( 'admin_menu', 'velocita_builder_mailchimp_settings' );

// Localize AJAX URL + nonce for frontend forms
function velocita_builder_form_script() {
	if ( is_admin() ) return;
	wp_register_script( 'velocita-forms', false );
	wp_enqueue_script( 'velocita-forms' );
	wp_add_inline_script( 'velocita-forms', '
		document.addEventListener("submit",function(e){
			var f=e.target;
			if(!f.classList.contains("vb-form"))return;
			e.preventDefault();
			var d=new FormData(f);
			d.append("action","velocita_submit_form");
			var btn=f.querySelector("button[type=submit]");
			if(btn){btn.disabled=true;btn.textContent="Enviando...";}
			fetch("' . admin_url( 'admin-ajax.php' ) . '",{method:"POST",body:d})
			.then(function(r){return r.json()})
			.then(function(d){if(d.success){
				if(d.data.redirect)window.location.href=d.data.redirect;
				else{var m=f.querySelector(".vb-form-message");if(m){m.textContent=d.data.message;m.style.color="green";}else{alert(d.data.message);}}
				f.reset();
			}else{alert(d.data.message||"Error");}})
			.catch(function(){alert("Error de conexion");})
			.finally(function(){if(btn){btn.disabled=false;btn.textContent="Enviar";}});
		});
	' );
}
add_action( 'wp_enqueue_scripts', 'velocita_builder_form_script' );

// Multi-step form support: update form renderer
function velocita_builder_update_form_renderer() {
	// Re-register form widget with multi-step + webhook + email support
	if ( isset( $GLOBALS['velocita_widget_registry']['form'] ) ) {
		$GLOBALS['velocita_widget_registry']['form'] = function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
			$content   = isset( $el['content'] ) ? $el['content'] : array();
			$el_id     = isset( $el['id'] ) ? esc_attr( $el['id'] ) : '';
			$title     = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Formulario';
			$desc      = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : '';
			$btn_label = isset( $content['label'] ) ? esc_html( $content['label'] ) : 'Enviar';
			$steps     = ! empty( $content['steps'] ) ? intval( $content['steps'] ) : 1;

			$html = '<div class="' . esc_attr( $base_class ) . '">';
			$html .= '<h3>' . $title . '</h3>';
			if ( $desc ) $html .= '<p style="font-size:13px;color:#64748b;margin:0 0 16px 0">' . $desc . '</p>';
			$html .= '<form class="vb-form" method="post" data-steps="' . $steps . '">';
			$html .= '<input type="hidden" name="vb_element_id" value="' . $el_id . '">';
			$html .= '<input type="hidden" name="vb_post_id" value="' . intval( $post_id ) . '">';
			$html .= '<input type="text" name="vb_hp_check" value="" style="display:none !important; visibility:hidden !important; position:absolute !important; left:-9999px !important;" tabindex="-1" autocomplete="off">';
			$html .= wp_nonce_field( 'velocita_form_action', 'vb_form_nonce', true, false );

			$fields = array(
				array( 'name' => 'nombre', 'label' => 'Nombre', 'type' => 'text' ),
				array( 'name' => 'email', 'label' => 'Email', 'type' => 'email' ),
				array( 'name' => 'telefono', 'label' => 'Telefono', 'type' => 'tel' ),
				array( 'name' => 'mensaje', 'label' => 'Mensaje', 'type' => 'textarea' ),
			);

			for ( $s = 0; $s < $steps; $s++ ) {
				$active = $s === 0 ? ' active' : '';
				$html .= '<div class="vb-form-step' . $active . '" style="' . ( $s > 0 ? 'display:none' : '' ) . '">';
				$start = $s * 2;
				for ( $i = $start; $i < min( $start + 2, count( $fields ) ); $i++ ) {
					$f = $fields[ $i ];
					$html .= '<div style="margin-bottom:12px"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;color:#475569">' . $f['label'] . '</label>';
					if ( $f['type'] === 'textarea' ) {
						$html .= '<textarea name="vb_field_' . $f['name'] . '" style="width:100%;padding:8px 12px;border:1px solid #e2e8f0;border-radius:6px;font-size:13px;box-sizing:border-box;min-height:80px;resize:vertical"></textarea>';
					} else {
						$html .= '<input type="' . $f['type'] . '" name="vb_field_' . $f['name'] . '" style="width:100%;padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box" required>';
					}
					$html .= '</div>';
				}
				if ( $steps > 1 ) {
					$html .= '<div style="display:flex;justify-content:space-between;gap:8px">';
					if ( $s > 0 ) $html .= '<button type="button" class="vb-form-prev" style="padding:8px 16px;background:#e2e8f0;border:none;border-radius:6px;font-size:13px;cursor:pointer">Anterior</button>';
					if ( $s < $steps - 1 ) $html .= '<button type="button" class="vb-form-next" style="padding:8px 16px;background:#6366f1;color:#fff;border:none;border-radius:6px;font-size:13px;cursor:pointer;margin-left:auto">Siguiente</button>';
					$html .= '</div>';
				}
				$html .= '</div>';
			}

			$html .= '<button type="submit" style="width:100%;padding:10px;background:#6366f1;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;margin-top:12px">' . $btn_label . '</button>';
			$html .= '<div class="vb-form-message" style="margin-top:8px;font-size:12px"></div>';
			$html .= '</form></div>';

			// Multi-step navigation JS
			$html .= '<script>(function(){var f=document.currentScript.previousElementSibling;if(!f||!f.classList.contains("vb-form"))return;var steps=f.querySelectorAll(".vb-form-step");var prevs=f.querySelectorAll(".vb-form-prev");var nexts=f.querySelectorAll(".vb-form-next");var cur=0;function show(i){steps.forEach(function(s,idx){s.style.display=idx===i?"block":"none"});cur=i}prevs.forEach(function(b){b.onclick=function(){show(Math.max(0,cur-1))}});nexts.forEach(function(b){b.onclick=function(){show(Math.min(steps.length-1,cur+1))}})})();</script>';
			return $html;
		};
	}
}
add_action( 'init', 'velocita_builder_update_form_renderer', 30 );



/* ==========================================================================
   VELOCITA DASHBOARD HOME PAGE
   ========================================================================== */

function velocita_builder_add_dashboard_page() {
	add_submenu_page(
		'velocita-builder',
		'Velocita Builder � Inicio',
		'Inicio',
		'edit_posts',
		'velocita-home',
		'velocita_builder_render_home'
	);
}
add_action( 'admin_menu', 'velocita_builder_add_dashboard_page', 20 );


function velocita_builder_render_home() {
	$total_pages = count( get_posts( array( 'post_type' => array( 'page', 'post' ), 'posts_per_page' => -1, 'meta_key' => '_velocita_elements_json', 'post_status' => 'any' ) ) );
	?>
	<style>
		#velocita-dashboard * { box-sizing:border-box; }
		#velocita-dashboard { max-width:1100px; margin:20px 20px 0 0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; color:#1e293b; }
		#velocita-dashboard .vb-card { background:#fff; border-radius:16px; box-shadow:0 1px 3px rgba(0,0,0,0.08); overflow:hidden; margin-bottom:24px; border:1px solid #e2e8f0; }
		#velocita-dashboard .vb-hero { background:linear-gradient(135deg,#0f172a,#1e1b4b,#312e81); padding:48px 40px; color:#fff; position:relative; }
		#velocita-dashboard .vb-hero h1 { font-size:28px; font-weight:800; margin:0 0 8px 0; color:#fff; }
		#velocita-dashboard .vb-hero p { font-size:15px; opacity:0.8; margin:0 0 20px 0; max-width:700px; line-height:1.6; }
		#velocita-dashboard .vb-badge { display:inline-block; background:rgba(16,185,129,0.2); color:#34d399; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:600; margin:4px 8px 4px 0; }
		#velocita-dashboard .vb-stats { display:grid; grid-template-columns:repeat(3,1fr); }
		#velocita-dashboard .vb-stat { padding:28px 20px; text-align:center; border-right:1px solid #f1f5f9; }
		#velocita-dashboard .vb-stat:last-child { border-right:none; }
		#velocita-dashboard .vb-stat .vb-num { font-size:32px; font-weight:900; color:#0f172a; display:block; }
		#velocita-dashboard .vb-stat .vb-lbl { font-size:11px; color:#64748b; margin-top:4px; text-transform:uppercase; letter-spacing:0.05em; }
		#velocita-dashboard .vb-section { padding:32px 40px; }
		#velocita-dashboard .vb-section h2 { font-size:18px; font-weight:700; color:#0f172a; margin:0 0 16px 0; padding:0; }
		#velocita-dashboard .vb-grid-4 { display:grid; grid-template-columns:repeat(auto-fill,minmax(130px,1fr)); gap:8px; }
		#velocita-dashboard .vb-widget-item { background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px 10px; text-align:center; font-size:11px; font-weight:600; color:#334155; }
		#velocita-dashboard .vb-widget-item:hover { border-color:#818cf8; background:#eef2ff; }
		#velocita-dashboard .vb-group-label { font-size:11px; font-weight:700; color:#6366f1; text-transform:uppercase; letter-spacing:0.05em; margin:16px 0 6px 0; display:block; }
		#velocita-dashboard .vb-group-label:first-child { margin-top:0; }
		#velocita-dashboard .vb-benefits { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:12px; }
		#velocita-dashboard .vb-benefit { background:#f8fafc; border-radius:12px; padding:24px; border:1px solid #e2e8f0; }
		#velocita-dashboard .vb-benefit .vb-b-icon { font-size:28px; margin-bottom:8px; display:block; }
		#velocita-dashboard .vb-benefit h3 { font-size:14px; font-weight:700; margin:0 0 6px 0; color:#0f172a; }
		#velocita-dashboard .vb-benefit p { font-size:12px; color:#64748b; margin:0; line-height:1.6; }
		#velocita-dashboard .vb-kbd-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:8px; }
		#velocita-dashboard .vb-kbd-item { background:#f8fafc; padding:10px 14px; border-radius:8px; font-size:13px; color:#475569; }
		#velocita-dashboard .vb-kbd-item kbd { background:#e2e8f0; padding:2px 8px; border-radius:4px; font-size:11px; font-weight:700; color:#0f172a; border:1px solid #cbd5e1; margin-right:8px; }
		#velocita-dashboard .vb-cta { text-align:center; padding:24px; }
		#velocita-dashboard .vb-btn { display:inline-block; padding:12px 32px; background:#6366f1; color:#fff !important; border-radius:8px; text-decoration:none; font-size:14px; font-weight:600; border:none; cursor:pointer; }
		#velocita-dashboard .vb-btn:hover { background:#4f46e5; color:#fff !important; }
		@media (max-width:782px){ #velocita-dashboard .vb-stats{grid-template-columns:1fr} #velocita-dashboard .vb-stat{border-right:none;border-bottom:1px solid #f1f5f9} #velocita-dashboard .vb-stat:last-child{border-bottom:none} #velocita-dashboard .vb-hero{padding:32px 24px} #velocita-dashboard .vb-section{padding:24px 20px} }
	</style>
	<div id="velocita-dashboard">
		<div class="vb-card">
			<div class="vb-hero">
				<h1>Velocita Builder</h1>
				<p>El constructor visual de paginas mas rapido para WordPress. Disena paginas impresionantes sin sacrificar el rendimiento. Zero JavaScript en el frontend, 100% Core Web Vitals.</p>
				<div><span class="vb-badge">' . esc_html( $total_pages ) . ' paginas</span><span class="vb-badge">47 widgets</span><span class="vb-badge">0 KB JS frontend</span></div>
			</div>
			<div class="vb-stats">
				<div class="vb-stat"><span class="vb-num">47</span><span class="vb-lbl">Widgets</span></div>
				<div class="vb-stat"><span class="vb-num">' . esc_html( $total_pages ) . '</span><span class="vb-lbl">Paginas Velocita</span></div>
				<div class="vb-stat"><span class="vb-num">0 KB</span><span class="vb-lbl">JS en Frontend</span></div>
			</div>
		</div>
		<div class="vb-card"><div class="vb-section">
			<h2>Como funciona</h2>
			<div class="vb-benefits">
				<div class="vb-benefit"><span class="vb-b-icon">1</span><h3>Arrastra y suelta</h3><p>Selecciona cualquier widget del panel izquierdo y arrastralo al canvas.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">2</span><h3>Personaliza al detalle</h3><p>98 propiedades de estilo: colores, tipografia, espaciado, bordes, sombras, transform, animaciones.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">3</span><h3>Publica y listo</h3><p>Velocita genera HTML y CSS puro. Tus visitantes ven una pagina instantanea sin JavaScript.</p></div>
			</div>
			<div class="vb-cta"><a class="vb-btn" href="' . admin_url( 'admin.php?page=velocita-builder' ) . '">Abrir el Editor</a></div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Widgets incluidos (47)</h2>';
	$groups = array(
		'Estructura'  => array('Seccion','Carrusel','Separador','Espaciador','Menu Anchor'),
		'Texto'       => array('Encabezado','Parrafo','Icono+Texto','Acordeon','Pestanas','CTA'),
		'Medios'      => array('Boton','Imagen','Slider','Video','Audio','Galeria','Logo','Flip Box'),
		'Dinamicos'   => array('Estadistica','Contador','Progreso','Rating','Countdown','Testimonio','Precios','Equipo','Blog','HTML'),
		'Utilidades'  => array('Alerta','Redes Sociales','Compartir','Google Maps'),
		'Formularios' => array('Formulario','Login','Newsletter','Busqueda','Tabla'),
		'Navegacion'  => array('Breadcrumbs','Scroll Top','WhatsApp','Cita'),
		'WooCommerce' => array('Product Grid','Add to Cart'),
		'Popups'      => array('Popup Modal'),
	);
	foreach ( $groups as $group => $widgets ) {
		echo '<span class="vb-group-label">' . esc_html( $group ) . '</span><div class="vb-grid-4">';
		foreach ( $widgets as $w ) { echo '<div class="vb-widget-item">' . esc_html( $w ) . '</div>'; }
		echo '</div>';
	}
	echo '</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Beneficios clave</h2>
			<div class="vb-benefits">
				<div class="vb-benefit"><span class="vb-b-icon">&#9889;</span><h3>Rendimiento extremo</h3><p>Zero JavaScript en frontend. HTML y CSS puro generado en el servidor.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#127912;</span><h3>98 propiedades</h3><p>Control total: colores, tipografia, espaciado, filtros, animaciones.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128241;</span><h3>Responsive nativo</h3><p>Breakpoints individuales por dispositivo.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128260;</span><h3>Undo/Redo</h3><p>50 niveles de historial. Ctrl+Z deshacer, Ctrl+Y rehacer.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128268;</span><h3>API de extension</h3><p>Hooks y filtros para plugins externos.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128722;</span><h3>WooCommerce</h3><p>Widgets de producto, add to cart, precios.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128203;</span><h3>Forms avanzados</h3><p>Webhooks, email, Mailchimp, multi-step.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#127916;</span><h3>Motion effects</h3><p>Sticky, parallax, animaciones scroll.</p></div>
			</div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Atajos de teclado</h2>
			<div class="vb-kbd-grid">
				<div class="vb-kbd-item"><kbd>Ctrl+Z</kbd> Deshacer</div>
				<div class="vb-kbd-item"><kbd>Ctrl+Y</kbd> Rehacer</div>
				<div class="vb-kbd-item"><kbd>Delete</kbd> Eliminar elemento</div>
				<div class="vb-kbd-item"><kbd>Esc</kbd> Deseleccionar</div>
				<div class="vb-kbd-item"><kbd>Ctrl+D</kbd> Duplicar elemento</div>
				<div class="vb-kbd-item"><kbd>Ctrl+Shift+C</kbd> Copiar estilos</div>
				<div class="vb-kbd-item"><kbd>Ctrl+Shift+V</kbd> Pegar estilos</div>
			</div>
		</div></div>
		<div class="vb-card"><div class="vb-cta"><a class="vb-btn" href="' . admin_url( 'admin.php?page=velocita-builder&velocita_fullscreen=1' ) . '">Abrir Editor (Pantalla Completa)</a></div></div>
	</div>
	<?php
}




/* ==========================================================================
   CUSTOM BREAKPOINTS
   ========================================================================== */

// Default breakpoints
function velocita_get_breakpoints() {
	$default = array(
		array( 'name' => 'tablet', 'label' => 'Tablet', 'width' => 768, 'icon' => 'tablet' ),
		array( 'name' => 'mobile', 'label' => 'Movil', 'width' => 480, 'icon' => 'mobile' ),
	);
	$stored = get_option( 'velocita_breakpoints', '' );
	if ( ! empty( $stored ) ) {
		$parsed = json_decode( $stored, true );
		if ( is_array( $parsed ) ) return $parsed;
	}
	return $default;
}

// Settings page: Velocita > Breakpoints
function velocita_breakpoints_settings_page() {
	add_submenu_page( 'velocita-builder', 'Breakpoints', 'Breakpoints', 'manage_options', 'velocita-breakpoints', 'velocita_render_breakpoints_page' );
}
add_action( 'admin_menu', 'velocita_breakpoints_settings_page', 30 );

function velocita_render_breakpoints_page() {
	if ( isset( $_POST['velocita_breakpoints'] ) && wp_verify_nonce( $_POST['_wpnonce'], 'velocita_bp_save' ) ) {
		$raw = wp_unslash( $_POST['velocita_breakpoints'] );
		$parsed = json_decode( $raw, true );
		if ( is_array( $parsed ) ) {
			// Sort by width descending
			usort( $parsed, function( $a, $b ) { return intval( $b['width'] ) - intval( $a['width'] ); } );
			update_option( 'velocita_breakpoints', wp_json_encode( $parsed ) );
			echo '<div class="updated"><p>Breakpoints guardados.</p></div>';
		}
	}
	$bps = velocita_get_breakpoints();
	$json = wp_json_encode( $bps );
	?>
	<div class="wrap" style="max-width:700px">
		<h1>Breakpoints Personalizados</h1>
		<p>Define los breakpoints para el diseno responsive. Se ordenan de mayor a menor ancho.</p>
		<form method="post">
			<?php wp_nonce_field( 'velocita_bp_save' ); ?>
			<table class="form-table" id="bp-table">
				<thead><tr><th>Nombre (slug)</th><th>Etiqueta</th><th>Ancho (px)</th><th></th></tr></thead>
				<tbody></tbody>
			</table>
			<input type="hidden" name="velocita_breakpoints" id="bp-json" value="<?php echo esc_attr( $json ); ?>">
			<p><button type="button" id="bp-add" class="button">+ Agregar breakpoint</button></p>
			<p class="submit"><input type="submit" class="button-primary" value="Guardar"></p>
		</form>
		<script>
			var bps = <?php echo $json; ?>;
			function render() {
				var t = document.getElementById("bp-table").querySelector("tbody");
				t.innerHTML = "";
				bps.forEach(function(b, i) {
					t.innerHTML += '<tr><td><input type="text" value="' + b.name + '" data-i="' + i + '" data-f="name" class="regular-text"></td><td><input type="text" value="' + (b.label||"") + '" data-i="' + i + '" data-f="label" class="regular-text"></td><td><input type="number" value="' + b.width + '" data-i="' + i + '" data-f="width" class="small-text"> px</td><td><button type="button" class="button" onclick="bps.splice(' + i + ',1);render()">X</button></td></tr>';
				});
				document.getElementById("bp-json").value = JSON.stringify(bps);
			}
			document.getElementById("bp-add").onclick = function() { bps.push({name:"custom-"+(bps.length+1),label:"Custom",width:1024}); render(); };
			document.getElementById("bp-table").addEventListener("change", function(e) {
				if (e.target.dataset.i && e.target.dataset.f) { bps[e.target.dataset.i][e.target.dataset.f] = e.target.value; document.getElementById("bp-json").value = JSON.stringify(bps); }
			});
			render();
		</script>
	</div>
	<?php
}

// Pass breakpoints to JS via velocita_wp_config
function velocita_inject_breakpoints() {
	$bps = velocita_get_breakpoints();
	$bps_json = wp_json_encode( $bps );
	echo '<script>window.__velocita_breakpoints = ' . $bps_json . ';</script>';
}
add_action( 'admin_head', 'velocita_inject_breakpoints' );

// PHP CSS generator helper: get breakpoint widths
function velocita_get_breakpoint_widths() {
	$bps = velocita_get_breakpoints();
	$widths = array();
	foreach ( $bps as $bp ) { $widths[ $bp['name'] ] = intval( $bp['width'] ); }
	return $widths;
}

// AJAX: Process Load More for Loop Grid
function velocita_builder_ajax_load_more_posts() {
	$content_raw  = isset( $_POST['query'] ) ? wp_unslash( $_POST['query'] ) : '';
	$children_raw = isset( $_POST['children'] ) ? wp_unslash( $_POST['children'] ) : '';
	$paged        = isset( $_POST['page'] ) ? intval( $_POST['page'] ) : 2;
	$post_id      = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;

	$content  = json_decode( $content_raw, true );
	$children = json_decode( $children_raw, true );

	if ( ! is_array( $content ) ) {
		wp_send_json_error( array( 'message' => 'Parámetros de consulta inválidos.' ) );
	}

	$query_args = velocita_build_wp_query_args( $content, $paged );
	$posts_q    = new WP_Query( $query_args );

	$html = '';
	if ( $posts_q->have_posts() ) {
		while ( $posts_q->have_posts() ) {
			$posts_q->the_post();
			$html .= '<div class="vb-loop-item">';
			if ( ! empty( $children ) && is_array( $children ) ) {
				foreach ( $children as $child_el ) {
					$html .= velocita_render_element( $child_el, get_the_ID() );
				}
			} else {
				$html .= '<div class="vb-loop-default-item">';
				$html .= '<a href="' . esc_url( get_permalink() ) . '"><h3>' . esc_html( get_the_title() ) . '</h3></a>';
				$html .= '<p>' . esc_html( get_the_excerpt() ) . '</p>';
				$html .= '</div>';
			}
			$html .= '</div>';
		}
		wp_reset_postdata();
		wp_send_json_success( array(
			'html'     => $html,
			'has_more' => $paged < $posts_q->max_num_pages,
			'next_page'=> $paged + 1,
		) );
	} else {
		wp_send_json_success( array(
			'html'     => '',
			'has_more' => false,
			'next_page'=> $paged,
		) );
	}
}
add_action( 'wp_ajax_velocita_load_more_posts', 'velocita_builder_ajax_load_more_posts' );
add_action( 'wp_ajax_nopriv_velocita_load_more_posts', 'velocita_builder_ajax_load_more_posts' );

// Enqueue lightweight vanilla JS script for AJAX Load More buttons
function velocita_builder_loop_script() {
	if ( is_admin() ) return;
	wp_register_script( 'velocita-loop', false );
	wp_enqueue_script( 'velocita-loop' );
	wp_add_inline_script( 'velocita-loop', '
		document.addEventListener("click", function(e) {
			var btn = e.target.closest(".vb-load-more-btn");
			if (!btn) return;
			e.preventDefault();
			var query = btn.getAttribute("data-query");
			var children = btn.getAttribute("data-children");
			var currentPage = parseInt(btn.getAttribute("data-page") || "1");
			var nextPage = currentPage + 1;
			var maxPages = parseInt(btn.getAttribute("data-max-pages") || "1");
			var postId = btn.getAttribute("data-post-id") || "0";

			btn.disabled = true;
			var originalText = btn.textContent;
			btn.textContent = "Cargando...";

			var formData = new FormData();
			formData.append("action", "velocita_load_more_posts");
			formData.append("query", query);
			formData.append("children", children);
			formData.append("page", nextPage);
			formData.append("post_id", postId);

			fetch("' . admin_url( 'admin-ajax.php' ) . '", { method: "POST", body: formData })
			.then(function(r) { return r.json(); })
			.then(function(res) {
				if (res.success && res.data.html) {
					var wrapper = btn.closest(".vb-loop-grid-wrapper");
					var itemsContainer = wrapper ? wrapper.querySelector(".vb-loop-grid-items") : null;
					if (itemsContainer) {
						itemsContainer.insertAdjacentHTML("beforeend", res.data.html);
					}
					btn.setAttribute("data-page", nextPage);
					if (nextPage >= maxPages || !res.data.has_more) {
						btn.remove();
					} else {
						btn.disabled = false;
						btn.textContent = originalText;
					}
				} else {
					btn.remove();
				}
			})
			.catch(function() {
				btn.disabled = false;
				btn.textContent = originalText;
			});
		});
	' );
}
add_action( 'wp_enqueue_scripts', 'velocita_builder_loop_script' );


