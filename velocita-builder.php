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
	?>
	<div class="wrap" style="background: #f8fafc; margin: 0; padding: 0;">
		<div id="root" style="margin-top: 15px; margin-left: -20px; min-height: calc(100vh - 120px); background: #f8fafc;">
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
		$saved_pages[] = array(
			'id'        => (string) $p->ID,
			'title'     => wp_kses_post( $p->post_title ),
			'slug'      => sanitize_title( $p->post_name ),
			'status'    => $p->post_status,
			'type'      => $p->post_type,
			'elements'  => ! empty( $elements_meta ) ? json_decode( wp_unslash( $elements_meta ), true ) : array(),
			'permalink' => get_permalink( $p->ID ),
		);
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
}
add_action( 'admin_enqueue_scripts', 'velocita_builder_enqueue_admin_assets' );

/**
 * Registra Custom Post Type para plantillas reutilizables.
 */
function velocita_builder_register_cpt() {
	register_post_type( 'velocita_layout', array(
		'labels'       => array(
			'name'          => 'Secciones Velocita',
			'singular_name' => 'Seccion Velocita',
			'menu_name'     => 'Velocita Layouts',
		),
		'public'       => true,
		'has_archive'  => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title', 'editor', 'revisions' ),
		'show_in_rest' => true,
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
		'minHeight'     => 'min-height',
		'gap'           => 'gap',
	);

	$prefix = '';
	if ( $id !== '' ) {
		$prefix = 'vb-' . sanitize_html_class( $id ) . '-';
	}

	$css = '';
	foreach ( $map as $key => $prop ) {
		if ( isset( $style[ $key ] ) && $style[ $key ] !== '' && $style[ $key ] !== null ) {
			$escaped = esc_attr( $style[ $key ] );
			if ( $id !== '' ) {
				$css .= '--' . $prefix . $key . ':' . $escaped . ';';
			}
			$css .= $prop . ':' . $escaped . ';';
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
			$css_rules = velocita_builder_style_to_css( $style, $id );

			if ( ! empty( $css_rules ) ) {
				$css .= '.vb-el-' . $id . '{' . $css_rules . '}' . "\n";
			}

			// Section-specific: columns layout
			if ( $type === 'section' && ! empty( $style['columnsLayout'] ) && $style['columnsLayout'] !== '1-col' ) {
				$layout = $style['columnsLayout'];
				$cols_map = array(
					'2-col'         => '1fr 1fr',
					'3-col'         => '1fr 1fr 1fr',
					'4-col'         => 'repeat(4, 1fr)',
					'sidebar-left'  => '1fr 2.5fr',
					'sidebar-right' => '2.5fr 1fr',
				);
				$cols = isset( $cols_map[ $layout ] ) ? $cols_map[ $layout ] : '1fr 1fr';
				$css .= '.vb-el-' . $id . '-inner{display:grid;grid-template-columns:' . $cols . ';gap:' . esc_attr( isset( $style['gap'] ) ? $style['gap'] : '24px' ) . ';align-items:stretch;}' . "\n";
			} elseif ( $type === 'section' ) {
				$css .= '.vb-el-' . $id . '-inner{display:flex;flex-direction:column;}' . "\n";
			}

			// Section wrapper
			if ( $type === 'section' ) {
				$max_w = isset( $style['maxWidth'] ) ? $style['maxWidth'] : '1200px';
				$pad_x = isset( $style['paddingLeft'] ) ? $style['paddingLeft'] : '0px';
				$css .= '.vb-el-' . $id . '-wrap{max-width:' . esc_attr( $max_w ) . ';margin:0 auto;padding:0 ' . esc_attr( $pad_x ) . ';}' . "\n";
			}

			// Button: inline-block display
			if ( $type === 'button' ) {
				$css_rules_inline = velocita_builder_style_to_css( $style );
				$css .= '.vb-el-' . $id . ' a{' . $css_rules_inline . 'display:inline-block;text-decoration:none;}' . "\n";
			}

			// Image: specific properties
			if ( $type === 'image' ) {
				$obj_fit = isset( $style['objectFit'] ) ? $style['objectFit'] : 'cover';
				$css .= '.vb-el-' . $id . ' img{object-fit:' . esc_attr( $obj_fit ) . ';max-height:400px;}' . "\n";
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
		}

		// Custom CSS (verbatim)
		if ( ! empty( $style['customCss'] ) ) {
			$css .= $style['customCss'] . "\n";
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
	$upload_dir = wp_upload_dir();
	$css_dir = $upload_dir['basedir'] . '/velocita/css';

	if ( ! file_exists( $css_dir ) ) {
		wp_mkdir_p( $css_dir );
	}

	$css = velocita_builder_generate_css_from_elements( $elements, $post_id );
	$css_file = $css_dir . '/post-' . intval( $post_id ) . '.css';
	file_put_contents( $css_file, $css );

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
		$max_w = isset( $style['maxWidth'] ) ? esc_attr( $style['maxWidth'] ) : '1200px';
		$pad_x = isset( $style['paddingLeft'] ) ? esc_attr( $style['paddingLeft'] ) : '0px';
		$inner_class = $base_class . '-inner';
		$wrap_class  = $base_class . '-wrap';
		$html = '<section class="' . $base_class . '"><div class="' . esc_attr( $wrap_class ) . '"><div class="' . esc_attr( $inner_class ) . '">' . $children_html . '</div></div></section>';
		return $html;
	} );

	// --- HEADING ---
	velocita_register_widget( 'heading', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$text = $resolve_text( isset( $content['text'] ) ? $content['text'] : '', 'text' );
		return '<h2 class="' . esc_attr( $base_class ) . '">' . wp_kses_post( $text ) . '</h2>';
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
		$url = isset( $content['url'] ) && $content['url'] !== '' ? esc_url( $content['url'] ) : 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800';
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

	// --- POST_LIST ---
	velocita_register_widget( 'post_list', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$limit = isset( $content['queryLimit'] ) ? intval( $content['queryLimit'] ) : 3;
		$category = isset( $content['queryCategory'] ) ? sanitize_text_field( $content['queryCategory'] ) : '';
		$query_args = array(
			'posts_per_page' => $limit,
			'post_status'    => 'publish',
			'post_type'      => 'post',
		);
		if ( $category !== '' ) {
			$query_args['category_name'] = $category;
		}
		$posts_q = new WP_Query( $query_args );
		$html = '<div class="' . esc_attr( $base_class ) . '">';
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

	// --- HTML_BLOCK ---
	velocita_register_widget( 'html_block', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$html_raw = isset( $content['html'] ) ? $content['html'] : '';
		return '<div class="' . esc_attr( $base_class ) . '">' . wp_kses_post( $html_raw ) . '</div>';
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
			$val = '';
			if ( $field === 'post_title' && $post_id > 0 ) {
				$post = get_post( $post_id );
				$val = $post ? $post->post_title : '';
			} elseif ( $field === 'post_author' && $post_id > 0 ) {
				$post = get_post( $post_id );
				$val = $post ? get_the_author_meta( 'display_name', $post->post_author ) : '';
			} elseif ( $field === 'post_date' && $post_id > 0 ) {
				$post = get_post( $post_id );
				$val = $post ? get_the_date( '', $post ) : '';
			} elseif ( $field === 'site_title' ) {
				$val = get_bloginfo( 'name' );
			} elseif ( $field === 'custom_meta' ) {
				$val = isset( $db['fallbackValue'] ) ? $db['fallbackValue'] : '';
			}
			return $val !== '' ? $val : ( isset( $db['fallbackValue'] ) ? $db['fallbackValue'] : $text );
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
		return '';
	}
	$html = '';
	foreach ( $elements as $el ) {
		$html .= velocita_builder_render_element( $el, $post_id );
	}
	return $html;
}

/**
 * Remueve filtros conflictivos de the_content para paginas de Velocita Builder.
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
	wp_add_inline_style( 'velocita-base', '
		.vb-post-item{border-bottom:1px solid #e2e8f0;padding:12px 0;}
		.vb-post-title{font-weight:700;font-size:18px;color:#1e293b;text-decoration:none;display:block;}
		.vb-post-title:hover{text-decoration:underline;}
		.vb-post-date{font-size:12px;color:#94a3b8;margin-top:4px;display:block;}
		section{box-sizing:border-box;}
		img{max-width:100%;height:auto;}
	');
}
add_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_public_assets' );

/* ==========================================================================
   AJAX HANDLERS - Save, autosave, delete
   ========================================================================== */

function velocita_builder_ajax_save_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );

	if ( ! current_user_can( 'edit_posts' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) );
	}

	$post_id          = isset( $_POST['post_id'] ) ? sanitize_text_field( wp_unslash( $_POST['post_id'] ) ) : '';
	$title            = isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : 'Nueva Pagina Velocita';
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

	if ( ! current_user_can( 'edit_posts' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) );
	}

	$post_id       = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$elements_json = isset( $_POST['elements'] ) ? wp_unslash( $_POST['elements'] ) : '[]';

	if ( $post_id <= 0 ) {
		wp_send_json_error( array( 'message' => 'ID de post no valido para auto-save.' ) );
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
			'permission_callback' => function () { return current_user_can( 'edit_posts' ); },
		),
		array(
			'methods'             => 'PATCH',
			'callback'            => 'velocita_builder_rest_autosave',
			'permission_callback' => function () { return current_user_can( 'edit_posts' ); },
		),
		array(
			'methods'             => WP_REST_Server::DELETABLE,
			'callback'            => 'velocita_builder_rest_delete_page',
			'permission_callback' => function () { return current_user_can( 'delete_posts' ); },
		),
	) );
}
add_action( 'rest_api_init', 'velocita_builder_register_rest_routes' );

function velocita_builder_rest_get_page( $request ) {
	$post_id = intval( $request['id'] );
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
	$css_path = get_post_meta( $post_id, '_velocita_css_path', true );
	if ( ! empty( $css_path ) ) {
		$upload_dir = wp_upload_dir();
		$full_path = $upload_dir['basedir'] . '/' . $css_path;
		if ( file_exists( $full_path ) ) {
			unlink( $full_path );
		}
	}
	wp_delete_post( $post_id, false );
	return array( 'success' => true, 'message' => 'Pagina eliminada.' );
}

/* ==========================================================================
   DELETE PAGE (AJAX)
   ========================================================================== */

function velocita_builder_ajax_delete_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );

	if ( ! current_user_can( 'delete_posts' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) );
	}

	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;

	if ( $post_id > 0 ) {
		$css_path = get_post_meta( $post_id, '_velocita_css_path', true );
		if ( ! empty( $css_path ) ) {
			$upload_dir = wp_upload_dir();
			$full_path = $upload_dir['basedir'] . '/' . $css_path;
			if ( file_exists( $full_path ) ) {
				unlink( $full_path );
			}
		}
		wp_delete_post( $post_id, false );
		wp_send_json_success( array( 'message' => 'Pagina enviada a la papelera.' ) );
	} else {
		wp_send_json_error( array( 'message' => 'ID de pagina no valido.' ) );
	}
}
add_action( 'wp_ajax_velocita_delete_page', 'velocita_builder_ajax_delete_page' );

/* ==========================================================================
   ROW ACTIONS - "Editar con Velocita" en la tabla de paginas
   ========================================================================== */

function velocita_builder_add_row_actions( $actions, $post ) {
	if ( current_user_can( 'edit_post', $post->ID ) && in_array( $post->post_type, array( 'page', 'post', 'velocita_layout' ), true ) ) {
		$link = admin_url( 'admin.php?page=velocita-builder&velocita_post_id=' . $post->ID );
		$actions['edit_with_velocita'] = '<a href="' . esc_url( $link ) . '" style="color: #4f46e5; font-weight: 800;">' . esc_html__( 'Editar con Velocita', 'velocita-builder' ) . '</a>';
	}
	return $actions;
}
add_filter( 'page_row_actions', 'velocita_builder_add_row_actions', 10, 2 );
add_filter( 'post_row_actions', 'velocita_builder_add_row_actions', 10, 2 );
