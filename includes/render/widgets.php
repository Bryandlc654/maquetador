<?php
/**
 * Velocity Builder - render/widgets
 *
 * Registro y render PHP de los widgets.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$GLOBALS['velocita_widget_registry'] = array();

/**
 * Returns the inner wrapper class for section/container elements. The CSS
 * generator targets `.vb-el-{id}-inner`, while `$base_class` already contains
 * the type/local/custom classes.
 */
function velocita_builder_inner_class( $base_class ) {
	$classes = preg_split( '/\s+/', trim( (string) $base_class ) );
	$first   = ! empty( $classes[0] ) ? $classes[0] : '';
	return $first !== '' ? $first . '-inner' : $base_class . '-inner';
}

/**
 * Convierte lo que escribe el usuario en una URL que Google permite
 * mostrar en un iframe. Los enlaces normales (maps.google.com/?q=...,
 * /maps/place/...) llevan X-Frame-Options: SAMEORIGIN y salen como
 * "conexion rechazada"; solo /maps/embed u output=embed se pueden incrustar.
 * Acepta tambien una direccion en texto ("Av. Larco 123, Lima").
 */
function velocita_builder_maps_embed_url( $raw ) {
	$raw = trim( wp_strip_all_tags( (string) $raw ) );
	if ( '' === $raw ) {
		return '';
	}
	$embed = function ( $q ) {
		return 'https://maps.google.com/maps?q=' . rawurlencode( $q ) . '&output=embed';
	};
	if ( ! preg_match( '#^(https?:)?//#i', $raw ) ) {
		return $embed( $raw ); // Direccion o coordenadas en texto.
	}
	$url   = 0 === strpos( $raw, '//' ) ? 'https:' . $raw : $raw;
	$parts = wp_parse_url( $url );
	$host  = strtolower( $parts['host'] ?? '' );
	$path  = $parts['path'] ?? '';
	$is_google = (bool) preg_match( '/(^|\.)google\.[a-z.]+$/', $host );
	if ( ! $is_google ) {
		return $url; // Otro proveedor (OpenStreetMap, etc.): se valida fuera.
	}
	if ( false !== strpos( $path, '/maps/embed' ) ) {
		return $url;
	}
	parse_str( $parts['query'] ?? '', $query );
	if ( isset( $query['output'] ) && 'embed' === $query['output'] ) {
		return $url;
	}
	if ( ! empty( $query['q'] ) ) {
		return $embed( (string) $query['q'] );
	}
	if ( ! empty( $query['query'] ) ) {
		return $embed( (string) $query['query'] );
	}
	if ( preg_match( '#/maps/(?:place|search)/([^/@]+)#', $path, $m ) ) {
		return $embed( str_replace( '+', ' ', urldecode( $m[1] ) ) );
	}
	if ( preg_match( '#@(-?\d+\.\d+),(-?\d+\.\d+)#', $path, $m ) ) {
		return $embed( $m[1] . ',' . $m[2] );
	}
	return $url . ( false === strpos( $url, '?' ) ? '?' : '&' ) . 'output=embed';
}

function velocita_register_widget( $type, $render ) {	$GLOBALS['velocita_widget_registry'][ $type ] = $render;
}

/**
 * P1-02: safe excerpt generation. get_the_excerpt() runs the_content filters,
 * which can recursively render the current builder page while a loop is being
 * rendered. Temporarily detach the builder content filter.
 */
function velocita_builder_get_safe_excerpt( $post = null ) {
	remove_filter( 'the_content', 'velocita_builder_frontend_render', 1 );
	$excerpt = get_the_excerpt( $post );
	add_filter( 'the_content', 'velocita_builder_frontend_render', 1 );
	return $excerpt;
}

function velocita_builder_theme_context_post_id( $post_id = 0 ) {	$post = $post_id ? get_post( $post_id ) : null;
	if ( $post && ! in_array( $post->post_type, array( 'velocita_layout', 'velocita_template', 'velocita_component', 'velocita_popup' ), true ) ) {
		return (int) $post->ID;
	}
	$queried = get_queried_object();
	if ( $queried instanceof WP_Post ) {
		return (int) $queried->ID;
	}
	$current = get_the_ID();
	return $current ? (int) $current : 0;
}

function velocita_builder_render_post_card( $post, $content, $portfolio = false ) {
	if ( ! $post instanceof WP_Post ) {
		return '';
	}
	$thumb = get_the_post_thumbnail( $post->ID, 'medium_large', array( 'style' => 'width:100%;height:180px;object-fit:cover;display:block' ) );
	if ( $thumb === '' ) {
		$thumb = '<div style="height:180px;background:#e2e8f0"></div>';
	}
	$excerpt = '';
	if ( ! isset( $content['showExcerpt'] ) || false !== $content['showExcerpt'] ) {
		$excerpt = get_the_excerpt( $post );
		if ( $excerpt === '' ) {
			$excerpt = wp_trim_words( wp_strip_all_tags( $post->post_content ), 22 );
		}
	}
	$html  = '<article class="vb-archive-card" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#fff">';
	$html .= '<a href="' . esc_url( get_permalink( $post ) ) . '" style="display:block;text-decoration:none">' . $thumb . '</a>';
	$html .= '<div style="padding:14px">';
	$html .= '<h3 style="margin:0;font-size:16px;line-height:1.35"><a href="' . esc_url( get_permalink( $post ) ) . '" style="color:inherit;text-decoration:none">' . esc_html( get_the_title( $post ) ) . '</a></h3>';
	if ( $excerpt !== '' ) {
		$html .= '<p style="margin:6px 0 0;font-size:12px;line-height:1.6;color:#64748b">' . esc_html( $excerpt ) . '</p>';
	}
	$html .= '<div style="margin-top:10px;font-size:11px;color:#94a3b8">' . esc_html( get_the_date( '', $post ) ) . '</div>';
	$html .= '</div></article>';
	return $html;
}

function velocita_builder_render_archive_posts( $el, $base_class, $portfolio = false ) {
	$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
	$limit   = isset( $content['archiveLimit'] ) ? max( 1, min( 48, intval( $content['archiveLimit'] ) ) ) : 6;
	$columns = isset( $content['archiveColumns'] ) ? intval( $content['archiveColumns'] ) : 3;
	$columns = max( 1, min( 4, $columns ) );
	$paged   = max( 1, intval( get_query_var( 'paged' ) ? get_query_var( 'paged' ) : get_query_var( 'page' ) ) );
	$posts   = array();
	$total_pages = 1;
	$use_pagination = ! isset( $content['archivePagination'] ) || false !== $content['archivePagination'];

	$is_archive_context = is_archive() || is_search() || is_home();
	if ( ! $portfolio && $is_archive_context && ! empty( $GLOBALS['wp_query']->posts ) ) {
		$posts = array_slice( $GLOBALS['wp_query']->posts, 0, $limit );
		$total_pages = max( 1, (int) $GLOBALS['wp_query']->max_num_pages );
	} else {
		$post_type = isset( $content['archivePostType'] ) && $content['archivePostType'] !== '' ? sanitize_key( $content['archivePostType'] ) : '';
		if ( $portfolio && $post_type === '' ) {
			$post_type = post_type_exists( 'portfolio' ) ? 'portfolio' : 'post';
		}
		if ( $post_type === '' ) {
			$post_type = 'post';
		}
		$query = new WP_Query( array(
			'post_type'      => $post_type,
			'post_status'    => 'publish',
			'posts_per_page' => $limit,
			'paged'          => $paged,
			'orderby'        => 'date',
			'order'          => 'DESC',
		) );
		$posts = $query->posts;
		$total_pages = max( 1, (int) $query->max_num_pages );
	}

	$card_content = $content;
	$cards = '';
	foreach ( $posts as $post ) {
		$cards .= velocita_builder_render_post_card( $post, $card_content, $portfolio );
	}

	$html  = '<div class="' . esc_attr( $base_class ) . ' vb-archive-list">';
	$html .= '<div class="vb-archive-grid" style="display:grid;grid-template-columns:repeat(' . $columns . ',minmax(0,1fr));gap:20px">' . $cards . '</div>';
	if ( $use_pagination && $total_pages > 1 ) {
		if ( ! $portfolio && $is_archive_context ) {
			$pagination = get_the_posts_pagination( array( 'mid_size' => 1, 'prev_text' => '&#8249;', 'next_text' => '&#8250;', 'echo' => false ) );
		} else {
			$pagination = paginate_links( array(
				'total'     => $total_pages,
				'current'   => $paged,
				'prev_text' => '&#8249;',
				'next_text' => '&#8250;',
				'type'      => 'list',
			) );
		}
		if ( $pagination ) {
			$html .= '<nav class="vb-archive-pagination" style="margin-top:24px">' . $pagination . '</nav>';
		}
	}
	$html .= '</div>';
	return $html;
}

/**
 * Etapa 2D: allow-list de iconos para Icon List. El editor usa los mismos
 * slugs con lucide-react; aqui solo se imprimen paths estaticos y seguros.
 */
function velocita_builder_icon_list_svg( $name ) {
	$name  = sanitize_key( (string) $name );
	$paths = array(
		'check'       => '<path d="M20 6 9 17l-5-5"/>',
		'arrow-right' => '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
		'star'        => '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
		'shield'      => '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
		'zap'         => '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
		'heart'       => '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
		'map-pin'     => '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
		'mail'        => '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
	);
	if ( ! isset( $paths[ $name ] ) ) {
		$name = 'check';
	}
	return '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . $paths[ $name ] . '</svg>';
}

/**
 * P1-19: ejemplos por defecto de los nuevos widgets. Se usan cuando el
 * contenido llega vacio (el editor puede añadirlos desde el inspector).
 */
function velocita_builder_p119_testimonial_defaults() {
	return array(
		array( 'text' => 'Excelente servicio, transformo completamente nuestro sitio web.', 'author' => 'Maria Garcia', 'role' => 'CEO, Estudio Norte', 'rating' => 5, 'imageUrl' => '' ),
		array( 'text' => 'La velocidad de carga mejoro desde el primer dia.', 'author' => 'Carlos Ruiz', 'role' => 'Fundador, Cafe Central', 'rating' => 5, 'imageUrl' => '' ),
		array( 'text' => 'El editor es claro y el soporte respondio muy rapido.', 'author' => 'Ana Torres', 'role' => 'Marketing, Tienda Lunar', 'rating' => 4, 'imageUrl' => '' ),
	);
}

function velocita_builder_p119_progress_defaults() {
	return array(
		array( 'label' => 'Descubre', 'description' => 'Explora el catalogo' ),
		array( 'label' => 'Configura', 'description' => 'Elige las opciones' ),
		array( 'label' => 'Publica', 'description' => 'Lanza tu sitio' ),
	);
}

function velocita_builder_p119_rating_stars( $rating ) {
	$rating = max( 1, min( 5, intval( $rating ) ) );
	return str_repeat( '★', $rating ) . str_repeat( '☆', 5 - $rating );
}

/**
 * P1-19: pinta el arbol de paginas del sitemap respetando la profundidad.
 */
function velocita_builder_p119_sitemap_tree( $pages, $parent_id = 0, $level = 1, $max_depth = 0 ) {
	$html = '';
	foreach ( $pages as $page ) {
		if ( (int) $page->post_parent !== (int) $parent_id ) {
			continue;
		}
		$children = '';
		if ( 0 === $max_depth || $level < $max_depth ) {
			$children = velocita_builder_p119_sitemap_tree( $pages, (int) $page->ID, $level + 1, $max_depth );
		}
		$html .= '<li class="vb-sitemap__item"><a href="' . esc_url( get_permalink( $page->ID ) ) . '">' . esc_html( wp_strip_all_tags( get_the_title( $page ) ) ) . '</a>';
		if ( '' !== $children ) {
			$html .= '<ul class="vb-sitemap__children">' . $children . '</ul>';
		}
		$html .= '</li>';
	}
	return $html;
}

/**
 * P1-19: lista plana de posts publicados para el sitemap, sin noindex.
 *
 * El sitemap no debe cargar todo el sitio: el limite es explicito y
 * filtrable. Los posts que excedan el limite no se listan (documentado).
 */
function velocita_builder_p119_sitemap_posts( $order_by ) {
	$limit = max( 1, min( 5000, (int) apply_filters( 'velocita_builder_sitemap_posts_limit', 1000 ) ) );
	$posts = get_posts( array(
		'post_type'      => 'post',
		'post_status'    => 'publish',
		'posts_per_page' => $limit,
		'orderby'        => 'menu_order' === $order_by ? 'menu_order' : 'title',
		'order'          => 'ASC',
		'no_found_rows'  => true,
	) );
	$out = array();
	foreach ( $posts as $post ) {
		if ( '1' === (string) get_post_meta( $post->ID, '_velocita_seo_noindex', true ) ) {
			continue;
		}
		$out[] = $post;
	}
	return $out;
}



/**
 * P1-19 cierre: ejemplos y utilidades de Price List, Hotspot y SoundCloud.
 */
function velocita_builder_p160_price_defaults() {
	return array(
		array( 'name' => 'Cafe de especialidad', 'description' => 'Grano de origen, tueste medio', 'price' => '$4.50', 'badge' => 'Popular' ),
		array( 'name' => 'Prensa francesa', 'description' => 'Para dos personas', 'price' => '$6.00', 'badge' => '' ),
		array( 'name' => 'Postre del dia', 'description' => 'Consulta disponibilidad', 'price' => '$5.50', 'badge' => '' ),
	);
}

function velocita_builder_p160_hotspot_defaults() {
	return array(
		'imageUrl' => 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=1200&q=80',
		'imageAlt' => 'Espacio de trabajo',
		'items'    => array(
			array( 'x' => 25, 'y' => 30, 'label' => 'Wi-Fi', 'text' => 'Red de alta velocidad incluida.' ),
			array( 'x' => 60, 'y' => 45, 'label' => 'Cafeteria', 'text' => 'Bebidas y snacks durante todo el dia.' ),
			array( 'x' => 75, 'y' => 70, 'label' => 'Terraza', 'text' => 'Zona exterior para reuniones informales.' ),
		),
	);
}

function velocita_builder_p160_clamp_percent( $value, $fallback = 50 ) {
	if ( ! is_numeric( $value ) ) {
		return (float) $fallback;
	}
	return round( max( 0, min( 100, (float) $value ) ), 2 );
}

/** Acepta solo https de soundcloud.com u on.soundcloud.com. */
function velocita_builder_p160_soundcloud_url( $raw ) {
	$url = trim( (string) $raw );
	if ( '' === $url || strlen( $url ) > 2048 ) {
		return '';
	}
	if ( preg_match( '/[\x00-\x20\x7F<>"\']/', $url ) ) {
		return '';
	}

	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return '';
	}
	if ( 'https' !== strtolower( (string) $parts['scheme'] ) ) {
		return '';
	}
	if ( isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
		return '';
	}

	$host = preg_replace( '/^www\./i', '', strtolower( (string) $parts['host'] ) );
	if ( ! in_array( $host, array( 'soundcloud.com', 'on.soundcloud.com' ), true ) ) {
		return '';
	}

	$path = isset( $parts['path'] ) ? trim( (string) $parts['path'], '/' ) : '';
	if ( '' === $path ) {
		return '';
	}

	return 'https://' . $host . '/' . $path;
}

function velocita_builder_p160_soundcloud_color( $raw ) {
	$hex = ltrim( trim( (string) $raw ), '#' );
	return preg_match( '/^[0-9a-fA-F]{6}$/', $hex ) ? strtolower( $hex ) : '';
}

function velocita_builder_p160_soundcloud_height( $raw ) {
	$height = intval( $raw );
	return in_array( $height, array( 166, 300, 450 ), true ) ? $height : 166;
}

function velocita_builder_p160_soundcloud_embed_url( $url, $color = '' ) {
	$safe = velocita_builder_p160_soundcloud_url( $url );
	if ( '' === $safe ) {
		return '';
	}

	$args = array(
		'url'           => $safe,
		'auto_play'     => 'false',
		'hide_related'  => 'true',
		'show_comments' => 'false',
		'show_user'     => 'true',
		'show_reposts'  => 'false',
		'visual'        => 'false',
	);
	$safe_color = velocita_builder_p160_soundcloud_color( $color );
	if ( '' !== $safe_color ) {
		$args['color'] = $safe_color;
	}

	return 'https://w.soundcloud.com/player/?' . http_build_query( $args, '', '&', PHP_QUERY_RFC3986 );
}

function velocita_init_widgets() {
	// --- SECTION ---
	velocita_register_widget( 'section', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		// Lista blanca (las mismas opciones del inspector): esc_attr() no basta
		// para un nombre de etiqueta ("img src=x onerror=..." no lleva comillas).
		$allowed_tags = array( 'section', 'div', 'main', 'article', 'header', 'footer', 'nav', 'aside', 'h1', 'h2', 'h3', 'h4', 'p', 'span' );
		$tag = isset( $style['htmlTag'] ) && in_array( $style['htmlTag'], $allowed_tags, true ) ? $style['htmlTag'] : 'section';
		$inner_class = velocita_builder_inner_class( $base_class );

		$div_color   = ! empty( $style['shapeDividerColor'] ) ? velocita_builder_css_color( $style['shapeDividerColor'], '#ffffff' ) : ( ! empty( $style['backgroundColor'] ) ? velocita_builder_css_color( $style['backgroundColor'], '#ffffff' ) : '#ffffff' );
		$divider_top = ! empty( $style['shapeDividerTop'] ) && $style['shapeDividerTop'] !== 'none' ? $style['shapeDividerTop'] : '';
		$divider_bot = ! empty( $style['shapeDividerBottom'] ) && $style['shapeDividerBottom'] !== 'none' ? $style['shapeDividerBottom'] : '';
		$divider_height = velocita_builder_css_length( $style['shapeDividerHeight'] ?? '', '60px' );
		$section_link = ! empty( $style['sectionLink'] ) ? esc_url( $style['sectionLink'] ) : '';
		$section_link_target = ( $style['sectionLinkTarget'] ?? '_self' ) === '_blank' ? '_blank' : '_self';
		$bg_video     = ! empty( $style['backgroundVideo'] ) ? esc_url( $style['backgroundVideo'] ) : '';
		$bg_video_fallback = ! empty( $style['backgroundVideoFallback'] ) ? esc_url( $style['backgroundVideoFallback'] ) : '';
		$section_overlay = ! empty( $style['backgroundOverlay'] ) ? velocita_builder_css_color( $style['backgroundOverlay'], '' ) : '';
		if ( 'transparent' === strtolower( $section_overlay ) ) {
			$section_overlay = '';
		}

		$wave_svg = function( $type ) use ( $div_color, $divider_height ) {
			$svgs = array(
				'wave'     => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:' . $divider_height . '"><path d="M0,60 C200,0 400,120 600,60 C800,0 1000,120 1200,60 L1200,120 L0,120 Z" fill="' . $div_color . '"/></svg>',
				'triangle' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:' . $divider_height . '"><polygon points="0,120 600,0 1200,120" fill="' . $div_color . '"/></svg>',
				'curve'    => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:' . $divider_height . '"><path d="M0,120 C300,0 900,0 1200,120" fill="' . $div_color . '"/></svg>',
				'tilt'     => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:' . $divider_height . '"><polygon points="0,0 1200,120 0,120" fill="' . $div_color . '"/></svg>',
				'arrow'    => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none" style="display:block;width:100%;height:' . $divider_height . '"><polygon points="600,0 1200,120 0,120" fill="' . $div_color . '"/></svg>',
			);
			return isset( $svgs[ $type ] ) ? $svgs[ $type ] : '';
		};

		$html = '<' . $tag . ' class="' . $base_class . '" style="position:relative;overflow:hidden">';
		if ( $section_link ) {
			$html .= '<a href="' . $section_link . '" target="' . esc_attr( $section_link_target ) . '"' . ( '_blank' === $section_link_target ? ' rel="noopener noreferrer"' : '' ) . ' style="position:absolute;inset:0;z-index:1"></a>';
		}
		if ( $bg_video ) {
			$html .= '<video src="' . $bg_video . '"' . ( $bg_video_fallback ? ' poster="' . $bg_video_fallback . '"' : '' ) . ' autoplay muted loop playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0"></video>';
		}
		if ( $section_overlay ) {
			$html .= '<div class="vb-section-overlay" style="position:absolute;inset:0;background-color:' . $section_overlay . ';z-index:0;pointer-events:none"></div>';
		}
		$content_class = str_replace( '-inner', '-content', $inner_class );
		$html .= '<div class="' . esc_attr( $content_class ) . '" style="position:relative;z-index:1;display:flex;flex-direction:column;flex:1;min-height:0">';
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
		return '<' . $tag . ' class="' . esc_attr( $base_class ) . ' vb-rich-text">' . velocita_builder_sanitize_rich_text( $text, false ) . '</' . $tag . '>';
	} );

	// --- PARAGRAPH ---
	velocita_register_widget( 'paragraph', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$text = $resolve_text( isset( $content['text'] ) ? $content['text'] : '', 'text' );
		$has_blocks = (bool) preg_match( '/<(ul|ol|li|p|div|blockquote|h[1-6])\b/i', (string) $text );
		$tag = $has_blocks ? 'div' : 'p';
		return '<' . $tag . ' class="' . esc_attr( $base_class ) . ' vb-rich-text">' . velocita_builder_sanitize_rich_text( $text, true ) . '</' . $tag . '>';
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
		$alt = isset( $content['alt'] ) ? esc_attr( $content['alt'] ) : 'Velocity optimized image';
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
		function velocita_build_wp_query_args( $content, $paged = 1, $request = array(), $el_id = '' ) {
			$request = is_array( $request ) ? $request : array();
			$post_type = ! empty( $content['queryPostType'] ) ? sanitize_text_field( $content['queryPostType'] ) : 'post';
			$public_types = get_post_types( array( 'public' => true ) );
			if ( 'any' === $post_type ) {
				$post_type = array_values( array_diff( $public_types, array( 'attachment' ) ) );
			} elseif ( ! in_array( $post_type, $public_types, true ) ) {
				$post_type = 'post';
			}
			$limit     = ! empty( $content['queryLimit'] ) ? intval( $content['queryLimit'] ) : 3;
			$limit     = max( 1, min( $limit, 100 ) );
			$offset    = isset( $content['queryOffset'] ) ? intval( $content['queryOffset'] ) : 0;
			$orderby   = ! empty( $content['queryOrderBy'] ) ? sanitize_text_field( $content['queryOrderBy'] ) : 'date';
			$order     = ! empty( $content['queryOrder'] ) ? strtoupper( sanitize_text_field( $content['queryOrder'] ) ) : 'DESC';
			$order     = in_array( $order, array( 'ASC', 'DESC' ), true ) ? $order : 'DESC';

			$query_args = array(
				'post_type'      => $post_type,
				'posts_per_page' => $limit,
				'post_status'    => 'publish',
				'paged'          => $paged,
			);

			$meta_key   = '';
			$meta_value = '';
			if ( ! empty( $content['queryAcfField'] ) ) {
				$meta_key = sanitize_text_field( $content['queryAcfField'] );
			}
			if ( ! empty( $content['queryMetaKey'] ) ) {
				$meta_key = sanitize_text_field( $content['queryMetaKey'] );
			}
			if ( isset( $content['queryMetaValue'] ) ) {
				$meta_value = sanitize_text_field( (string) $content['queryMetaValue'] );
			}

			$allowed_orderby = array( 'date', 'title', 'modified', 'rand', 'menu_order', 'comment_count', 'ID', 'author', 'meta_value', 'meta_value_num' );
			if ( in_array( $orderby, $allowed_orderby, true ) ) {
				$query_args['orderby'] = $orderby;
			} else {
				$query_args['orderby'] = 'date';
			}
			$query_args['order'] = $order;

			if ( in_array( $orderby, array( 'meta_value', 'meta_value_num' ), true ) && $meta_key !== '' ) {
				$query_args['meta_key'] = $meta_key;
			} elseif ( in_array( $orderby, array( 'meta_value', 'meta_value_num' ), true ) ) {
				$query_args['orderby'] = 'date';
			}

			if ( $offset > 0 ) {
				if ( $paged > 1 ) {
					$query_args['offset'] = $offset + ( ( $paged - 1 ) * $limit );
				} else {
					$query_args['offset'] = $offset;
				}
			}

			$tax_query = array();
			$taxonomy  = ! empty( $content['queryTaxonomy'] ) ? sanitize_key( $content['queryTaxonomy'] ) : '';
			$term      = ! empty( $content['queryTerm'] ) ? sanitize_text_field( $content['queryTerm'] ) : ( ! empty( $content['queryCategory'] ) ? sanitize_text_field( $content['queryCategory'] ) : '' );

			// Query based on the current archive/search context.
			if ( isset( $content['queryContext'] ) && 'current' === $content['queryContext'] ) {
				if ( is_search() && function_exists( 'get_search_query' ) ) {
					$query_args['s'] = get_search_query();
				} elseif ( is_post_type_archive() ) {
					$queried = get_queried_object();
					if ( $queried instanceof WP_Post_Type ) {
						$query_args['post_type'] = $queried->name;
					}
				} elseif ( is_category() || is_tag() || is_tax() ) {
					$queried = get_queried_object();
					if ( $queried instanceof WP_Term ) {
						$tax_query[] = array(
							'taxonomy' => $queried->taxonomy,
							'field'    => 'term_id',
							'terms'    => (int) $queried->term_id,
						);
					}
				} elseif ( is_author() ) {
					$queried = get_queried_object();
					if ( $queried instanceof WP_User ) {
						$query_args['author'] = (int) $queried->ID;
					}
				}
			}

			if ( $term !== '' ) {
				if ( '' === $taxonomy ) {
					$taxonomy = 'category';
				}
				if ( taxonomy_exists( $taxonomy ) ) {
					$tax_query[] = array(
						'taxonomy' => $taxonomy,
						'field'    => is_numeric( $term ) ? 'term_id' : 'slug',
						'terms'    => $term,
					);
				}
			}

			// P1-02: frontend taxonomy filters (URL/AJAX).
			$filter_taxonomies = array();
			if ( ! empty( $content['filtersTaxonomies'] ) ) {
				$raw_taxonomies = $content['filtersTaxonomies'];
				$raw_taxonomies = is_array( $raw_taxonomies ) ? $raw_taxonomies : explode( ',', (string) $raw_taxonomies );
				$filter_taxonomies = array_filter( array_map( 'sanitize_key', $raw_taxonomies ) );
			}
			if ( empty( $filter_taxonomies ) && $taxonomy !== '' ) {
				$filter_taxonomies = array( $taxonomy );
			}
			$source = ! empty( $request ) ? $request : $_GET;
			foreach ( $filter_taxonomies as $filter_tax ) {
				if ( ! taxonomy_exists( $filter_tax ) ) {
					continue;
				}
				$keys = array();
				if ( $el_id !== '' ) {
					$keys[] = 'vb_filter_' . $el_id . '_' . $filter_tax;
					$keys[] = 'vb_filter_' . $el_id;
				}
				$keys[] = 'vb_filter_' . $filter_tax;
				$filter_value = '';
				foreach ( $keys as $key ) {
					if ( isset( $source[ $key ] ) ) {
						$filter_value = sanitize_text_field( wp_unslash( (string) $source[ $key ] ) );
						break;
					}
				}
				if ( '' === $filter_value || 'all' === $filter_value ) {
					continue;
				}
				$tax_query = array_values(
					array_filter(
						$tax_query,
						function( $clause ) use ( $filter_tax ) {
							return ! ( isset( $clause['taxonomy'] ) && $clause['taxonomy'] === $filter_tax );
						}
					)
				);
				$tax_query[] = array(
					'taxonomy' => $filter_tax,
					'field'    => is_numeric( $filter_value ) ? 'term_id' : 'slug',
					'terms'    => $filter_value,
				);
			}

			if ( ! empty( $tax_query ) ) {
				$tax_query['relation'] = 'AND';
				$query_args['tax_query'] = $tax_query;
			}

			// P1-02: ACF / custom field query.
			if ( $meta_key !== '' ) {
				$compare = isset( $content['queryMetaCompare'] ) ? strtoupper( sanitize_text_field( $content['queryMetaCompare'] ) ) : '=';
				$allowed_compare = array( '=', '!=', '>', '>=', '<', '<=', 'LIKE', 'NOT LIKE', 'IN', 'NOT IN', 'EXISTS', 'NOT EXISTS', 'REGEXP', 'NOT REGEXP' );
				if ( ! in_array( $compare, $allowed_compare, true ) ) {
					$compare = '=';
				}
				$clause = array(
					'key'     => $meta_key,
					'compare' => $compare,
				);
				if ( ! in_array( $compare, array( 'EXISTS', 'NOT EXISTS' ), true ) ) {
					$clause['value'] = $meta_value;
					if ( in_array( $compare, array( 'IN', 'NOT IN' ), true ) ) {
						$clause['value'] = array_map( 'trim', explode( ',', $meta_value ) );
					}
					$meta_type = isset( $content['queryMetaType'] ) ? strtoupper( sanitize_text_field( $content['queryMetaType'] ) ) : 'CHAR';
					if ( in_array( $meta_type, array( 'NUMERIC', 'BINARY', 'DATE', 'DATETIME', 'TIME', 'CHAR' ), true ) ) {
						$clause['type'] = $meta_type;
					}
				}
				$query_args['meta_query'] = array( $clause );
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
		$content         = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$el_id           = isset( $el['id'] ) ? sanitize_key( (string) $el['id'] ) : '';
		$columns         = isset( $content['loopColumns'] ) ? intval( $content['loopColumns'] ) : 3;
		$columns         = in_array( $columns, array( 1, 2, 3, 4, 6 ), true ) ? $columns : 3;
		$gap             = isset( $content['loopGap'] ) ? (string) $content['loopGap'] : '20px';
		if ( ! preg_match( '/^[0-9.]+(px|rem|em|%|vw|vh|ch)?$/', $gap ) ) {
			$gap = '20px';
		}
		$layout          = isset( $content['loopLayout'] ) && 'carousel' === $content['loopLayout'] ? 'carousel' : 'grid';
		$pagination_type = isset( $content['paginationType'] ) ? sanitize_text_field( $content['paginationType'] ) : 'none';
		$paged           = max( 1, intval( get_query_var( 'paged' ) ? get_query_var( 'paged' ) : 1 ) );

		$query_args = velocita_build_wp_query_args( $content, $paged, array(), $el_id );
		$posts_q    = new WP_Query( $query_args );

		$children = isset( $el['children'] ) && is_array( $el['children'] ) ? $el['children'] : array();
		$rendered = velocita_builder_render_loop_items( $posts_q->posts, $content, $children, 0 );

		$html  = '<div class="' . esc_attr( $base_class ) . ' vb-loop-grid-wrapper vb-loop-layout-' . esc_attr( $layout ) . '" data-loop-id="' . esc_attr( $el_id ) . '">';
		$html .= velocita_builder_render_loop_filters( $el, $content );

		if ( 'carousel' === $layout ) {
			$html .= '<div class="vb-loop-carousel">';
			$html .= '<button type="button" class="vb-loop-carousel-prev" aria-label="Anterior">&#8249;</button>';
			$html .= '<div class="vb-loop-grid-items vb-loop-carousel-track" data-grid-id="' . esc_attr( $el_id ) . '" style="--vb-loop-cols:' . intval( $columns ) . ';--vb-loop-gap:' . esc_attr( $gap ) . ';">';
			$html .= $rendered['count'] > 0 ? $rendered['html'] : velocita_builder_render_loop_empty( $content );
			$html .= '</div>';
			$html .= '<button type="button" class="vb-loop-carousel-next" aria-label="Siguiente">&#8250;</button>';
			$html .= '</div>';
		} else {
			$style_attr = 'display:grid;grid-template-columns:repeat(' . intval( $columns ) . ',minmax(0,1fr));gap:' . esc_attr( $gap ) . ';width:100%;';
			$html .= '<div class="vb-loop-grid-items" data-grid-id="' . esc_attr( $el_id ) . '" data-loop-columns="' . intval( $columns ) . '" style="' . $style_attr . '">';
			$html .= $rendered['count'] > 0 ? $rendered['html'] : velocita_builder_render_loop_empty( $content );
			$html .= '</div>';
		}

		if ( 'numeric' === $pagination_type && $posts_q->max_num_pages > 1 ) {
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
		} elseif ( 'load_more' === $pagination_type && $posts_q->max_num_pages > 1 ) {
			$button_label = ! empty( $content['loadMoreText'] ) ? $content['loadMoreText'] : 'Cargar más entradas';
			$html .= '<div class="vb-load-more-container" data-loop-id="' . esc_attr( $el_id ) . '">';
			$html .= '<button type="button" class="vb-load-more-btn"'
				. ' data-loop-id="' . esc_attr( $el_id ) . '"'
				. ' data-index="' . intval( $rendered['count'] ) . '"'
				. ' data-page="' . intval( $paged ) . '"'
				. ' data-max-pages="' . intval( $posts_q->max_num_pages ) . '"'
				. ' data-post-id="' . intval( $post_id ) . '"'
				. ' data-nonce="' . esc_attr( wp_create_nonce( 'velocita_load_more' ) ) . '">' . esc_html( $button_label ) . '</button>';
			$html .= '</div>';
		}

		$html .= '</div>';
		return $html;
	} );

	// --- HTML_BLOCK ---
	velocita_register_widget( 'html_block', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content  = isset( $el['content'] ) ? $el['content'] : array();
		$html_raw = isset( $content['html'] ) ? $content['html'] : '';
		// La confianza depende de quien GUARDO el elemento, no de quien lo ve.
		if ( ! empty( $el['vbTrusted'] ) ) {
			return '<div class="' . esc_attr( $base_class ) . '">' . $html_raw . '</div>';
		}
		return '<div class="' . esc_attr( $base_class ) . '">' . velocita_builder_kses( $html_raw, false ) . '</div>';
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
		$inner_class = velocita_builder_inner_class( $base_class );
		return '<div class="' . esc_attr( $base_class ) . '"><div class="' . esc_attr( $inner_class ) . '">' . $children_html . '</div></div>';
	} );

	// --- DIVIDER ---
	velocita_register_widget( 'divider', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		// Sin estilo en linea: la linea la define la regla ".vb-el-X hr" del
		// generador de CSS (un style inline la anulaba y el separador no se veia).
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$style   = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		$html    = '<div class="' . esc_attr( $base_class ) . '"><hr />';
		if ( ! empty( $content['text'] ) && is_string( $content['text'] ) ) {
			// Texto centrado sobre la linea, igual que en el editor.
			$bg    = ! empty( $style['backgroundColor'] ) ? velocita_builder_css_color( $style['backgroundColor'], '#ffffff' ) : '#ffffff';
			$color = ! empty( $style['textColor'] ) ? velocita_builder_css_color( $style['textColor'], '#94a3b8' ) : '#94a3b8';
			$html .= '<div style="display:flex;align-items:center;margin-top:-10px"><span style="margin:0 auto;padding:0 12px;background:' . esc_attr( $bg ) . ';font-size:11px;color:' . esc_attr( $color ) . '">' . esc_html( wp_strip_all_tags( $content['text'] ) ) . '</span></div>';
		}
		return $html . '</div>';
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
		$html .= '<video src="' . $url . '" controls style="position:absolute;top:0;inset-inline-start:0;width:100%;height:100%"></video>';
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
		$icon_id = isset( $content['iconId'] ) ? sanitize_key( $content['iconId'] ) : '';
		$icon_svg = '';
		if ( $icon_id !== '' ) {
			$design = velocita_builder_get_design_system();
			foreach ( (array) ( $design['customIcons'] ?? array() ) as $icon ) {
				if ( sanitize_key( $icon['id'] ?? '' ) === $icon_id ) {
					$icon_svg = velocita_builder_sanitize_svg( $icon['svg'] ?? '' );
					break;
				}
			}
		}
		$icon_html = $icon_svg !== ''
			? '<span class="vb-custom-icon" style="display:flex;width:24px;height:24px;color:#fff">' . $icon_svg . '</span>'
			: '<span style="font-size:24px;color:#fff">◆</span>';
		$html .= '<div style="width:48px;height:48px;border-radius:12px;background-color:#6366f1;display:flex;align-items:center;justify-content:center;margin-bottom:16px">' . $icon_html . '</div>';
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
		$avatar_html = $avatar ? '<img src="' . $avatar . '" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover;margin-inline-end:12px" />' : '<div style="width:40px;height:40px;border-radius:50%;background:#e2e8f0;margin-inline-end:12px"></div>';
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
		$html = '<div class="' . esc_attr( $base_class ) . ' vb-counter" data-vb-counter data-target="' . esc_attr( $value ) . '" data-duration="1400" style="display:flex;flex-direction:column;align-items:center">';
		// Con color de texto elegido, sufijo y etiqueta lo heredan (antes eran
		// colores fijos que desaparecian sobre fondos de color).
		$has_color    = ! empty( $style['textColor'] );
		$suffix_color = $has_color ? 'color:inherit' : 'color:#6366f1';
		$label_color  = $has_color ? 'color:inherit;opacity:.8' : 'color:#64748b';
		$html .= '<span style="font-size:' . $fs . ';font-weight:' . $fw . ';line-height:1"><span class="vb-counter-value">0</span><span class="vb-counter-suffix" style="font-size:24px;' . $suffix_color . ';margin-inline-start:2px">' . $suffix . '</span></span>';
		$html .= '<span style="font-size:14px;' . $label_color . ';margin-top:8px">' . $label . '</span>';
		$html .= '</div>';
		return $html;
	} );

	// --- ACCORDION ---
	velocita_register_widget( 'accordion', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$title = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Titulo';
		$body = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : 'Contenido.';
		$open = ! isset( $content['accordionOpen'] ) || false !== $content['accordionOpen'];
		$html = '<div class="' . esc_attr( $base_class ) . '"><div class="vb-accordion' . ( $open ? ' is-open' : '' ) . '" data-vb-accordion style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">';
		$html .= '<button type="button" class="vb-accordion-header" aria-expanded="' . ( $open ? 'true' : 'false' ) . '" style="width:100%;padding:12px 16px;background:#f8fafc;cursor:pointer;display:flex;justify-content:space-between;align-items:center;border:none;font:inherit;text-align:start">';
		$html .= '<span style="font-size:14px;font-weight:600">' . $title . '</span><span class="vb-accordion-icon" aria-hidden="true" style="font-size:12px;transition:transform .2s">&#9660;</span></button>';
		$html .= '<div class="vb-accordion-panel" style="padding:12px 16px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569;line-height:1.6"' . ( $open ? '' : ' hidden' ) . '>' . $body . '</div>';
		$html .= '</div></div>';
		return $html;
	} );

	// --- TABS ---
	velocita_register_widget( 'tabs', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$titles = isset( $content['tabTitles'] ) && is_array( $content['tabTitles'] ) && ! empty( $content['tabTitles'] ) ? $content['tabTitles'] : array( 'Tab 1', 'Tab 2', 'Tab 3' );
		$bodies = isset( $content['tabContents'] ) && is_array( $content['tabContents'] ) && ! empty( $content['tabContents'] ) ? $content['tabContents'] : array( isset( $content['text'] ) ? $content['text'] : 'Contenido.', isset( $content['subtext'] ) ? $content['subtext'] : 'Contenido de la pestana 2.', 'Contenido de la pestana 3.' );
		$html = '<div class="' . esc_attr( $base_class ) . '"><div class="vb-tabs" data-vb-tabs>';
		$html .= '<div class="vb-tabs-nav" role="tablist" style="display:flex;border-bottom:1px solid #e2e8f0;gap:0;flex-wrap:wrap">';
		foreach ( $titles as $index => $title ) {
			$active = 0 === $index;
			$html .= '<button type="button" role="tab" class="vb-tab' . ( $active ? ' is-active' : '' ) . '" data-vb-tab="' . $index . '" aria-selected="' . ( $active ? 'true' : 'false' ) . '" style="padding:8px 16px;font-size:13px;font-weight:' . ( $active ? '600' : '400' ) . ';color:' . ( $active ? '#6366f1' : '#64748b' ) . ';border:none;border-bottom:' . ( $active ? '2px solid #6366f1' : '2px solid transparent' ) . ';background:transparent;cursor:pointer;white-space:nowrap">' . esc_html( $title ) . '</button>';
		}
		$html .= '</div>';
		foreach ( $titles as $index => $title ) {
			$html .= '<div role="tabpanel" class="vb-tab-panel' . ( 0 === $index ? ' is-active' : '' ) . '" data-vb-tab-panel="' . $index . '"' . ( 0 === $index ? '' : ' hidden' ) . ' style="padding:16px;font-size:13px;color:#475569;line-height:1.6">' . wp_kses_post( isset( $bodies[ $index ] ) ? $bodies[ $index ] : '' ) . '</div>';
		}
		$html .= '</div></div>';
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
		return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;align-items:flex-start"><div style="width:20px;height:20px;border-radius:50%;background:#3b82f6;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;margin-inline-end:12px;flex-shrink:0;margin-top:1px">i</div><div><div style="font-size:14px;font-weight:600;margin-bottom:4px">' . $title . '</div><div style="font-size:12px;opacity:0.7">' . $detail . '</div></div></div>';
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
		$html = '<div class="' . esc_attr( $base_class ) . '"><div class="vb-flip" tabindex="0"><div class="vb-flip-inner">';
		$html .= '<div class="vb-flip-face vb-flip-front"><div style="font-size:16px;font-weight:700">' . $front . '</div></div>';
		$html .= '<div class="vb-flip-face vb-flip-back"><div style="font-size:13px;line-height:1.6">' . $back . '</div></div>';
		$html .= '</div></div></div>';
		return $html;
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

	// --- MENU (WordPress) ---
	velocita_register_widget( 'menu', 'velocita_builder_render_menu_widget' );

	// --- TEMPLATE (plantilla enlazada) ---
	velocita_register_widget( 'template', 'velocita_builder_render_template_widget' );

	// --- THEME BUILDER POST WIDGETS ---
	velocita_register_widget( 'post_title', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		$tag = isset( $style['htmlTag'] ) && in_array( $style['htmlTag'], array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ), true ) ? $style['htmlTag'] : 'h1';
		$context_id = velocita_builder_theme_context_post_id( $post_id );
		$title = $context_id ? get_the_title( $context_id ) : 'Titulo de la entrada';
		return '<' . $tag . ' class="' . esc_attr( $base_class ) . '">' . esc_html( $title ) . '</' . $tag . '>';
	} );

	velocita_register_widget( 'post_content', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$context_id = velocita_builder_theme_context_post_id( $post_id );
		$content = '';
		if ( $context_id ) {
			$post = get_post( $context_id );
			if ( $post ) {
				$content = $post->post_content;
			}
		}
		remove_filter( 'the_content', 'velocita_builder_frontend_render', 1 );
		$content = apply_filters( 'the_content', $content );
		add_filter( 'the_content', 'velocita_builder_frontend_render', 1 );
		return '<div class="' . esc_attr( $base_class ) . ' vb-post-content">' . $content . '</div>';
	} );

	velocita_register_widget( 'post_excerpt', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$context_id = velocita_builder_theme_context_post_id( $post_id );
		$excerpt = '';
		if ( $context_id ) {
			$excerpt = velocita_builder_get_safe_excerpt( $context_id );
			if ( $excerpt === '' ) {
				$excerpt = wp_trim_words( wp_strip_all_tags( get_post_field( 'post_content', $context_id ) ), 30 );
			}
		}
		return '<div class="' . esc_attr( $base_class ) . ' vb-post-excerpt">' . esc_html( $excerpt ) . '</div>';
	} );

	velocita_register_widget( 'post_featured_image', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$context_id = velocita_builder_theme_context_post_id( $post_id );
		$size = isset( $el['content']['imageSize'] ) ? $el['content']['imageSize'] : 'large';
		$image = $context_id ? get_the_post_thumbnail( $context_id, $size, array( 'class' => 'vb-post-image' ) ) : '';
		if ( $image === '' ) {
			$image = '<div style="width:100%;aspect-ratio:16/9;background:#e2e8f0;border-radius:12px"></div>';
		}
		return '<div class="' . esc_attr( $base_class ) . ' vb-post-image-wrap">' . $image . '</div>';
	} );

	velocita_register_widget( 'post_info', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$context_id = velocita_builder_theme_context_post_id( $post_id );
		$items = array();
		if ( ! isset( $content['showDate'] ) || false !== $content['showDate'] ) {
			$items[] = $context_id ? get_the_date( '', $context_id ) : get_the_date();
		}
		if ( ! isset( $content['showAuthor'] ) || false !== $content['showAuthor'] ) {
			$author_id = $context_id ? (int) get_post_field( 'post_author', $context_id ) : get_the_author_meta( 'ID' );
			$author = $author_id ? get_the_author_meta( 'display_name', $author_id ) : 'Autor';
			$items[] = 'Por ' . $author;
		}
		if ( ! isset( $content['showCategories'] ) || false !== $content['showCategories'] ) {
			$categories = $context_id ? get_the_category_list( ', ', '', $context_id ) : get_the_category_list( ', ' );
			if ( $categories ) {
				$items[] = $categories;
			}
		}
		return '<div class="' . esc_attr( $base_class ) . ' vb-post-info" style="display:flex;flex-wrap:wrap;gap:10px 16px">' . implode( '', array_map( function( $item ) { return '<span>' . $item . '</span>'; }, $items ) ) . '</div>';
	} );

	velocita_register_widget( 'post_comments', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$context_id = velocita_builder_theme_context_post_id( $post_id );
		if ( ! $context_id || ( ! is_singular() && ! is_page() ) ) {
			return '<div class="' . esc_attr( $base_class ) . '"></div>';
		}
		ob_start();
		comments_template( '', true );
		$comments = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . ' vb-post-comments">' . $comments . '</div>';
	} );

	velocita_register_widget( 'post_navigation', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$prev = get_previous_post_link( '%link', '&#8249; %title' );
		$next = get_next_post_link( '%link', '%title &#8250;' );
		if ( ! $prev && ! $next ) {
			return '<div class="' . esc_attr( $base_class ) . '"></div>';
		}
		return '<nav class="' . esc_attr( $base_class ) . ' vb-post-nav" style="display:flex;justify-content:space-between;gap:16px">' . ( $prev ?: '<span></span>' ) . ( $next ?: '<span></span>' ) . '</nav>';
	} );

	velocita_register_widget( 'author_box', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$context_id = velocita_builder_theme_context_post_id( $post_id );
		$author_id = $context_id ? (int) get_post_field( 'post_author', $context_id ) : (int) get_the_author_meta( 'ID' );
		if ( ! $author_id ) {
			return '<div class="' . esc_attr( $base_class ) . '"></div>';
		}
		$avatar = get_avatar( $author_id, 64, '', '', array( 'class' => 'vb-author-avatar' ) );
		$name = get_the_author_meta( 'display_name', $author_id );
		$bio = get_the_author_meta( 'description', $author_id );
		$url = get_author_posts_url( $author_id );
		$html = '<div class="' . esc_attr( $base_class ) . ' vb-author-box" style="display:flex;gap:14px;align-items:flex-start"><div class="vb-author-avatar-wrap">' . $avatar . '</div><div><div class="vb-author-name" style="font-size:15px;font-weight:700">' . esc_html( $name ) . '</div>';
		if ( $bio !== '' ) {
			$html .= '<p class="vb-author-bio" style="margin:4px 0 0;font-size:12px;line-height:1.6;color:#64748b">' . esc_html( $bio ) . '</p>';
		}
		$html .= '<a class="vb-author-link" href="' . esc_url( $url ) . '" style="font-size:11px;color:#4f46e5">Ver todos los articulos</a></div></div>';
		return $html;
	} );

	velocita_register_widget( 'archive_posts', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		return velocita_builder_render_archive_posts( $el, $base_class, false );
	} );

	velocita_register_widget( 'portfolio', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		return velocita_builder_render_archive_posts( $el, $base_class, true );
	} );

	// --- GOOGLE_MAPS ---
	velocita_register_widget( 'google_maps', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$trusted = ! empty( $el['vbTrusted'] );
		$url     = velocita_builder_maps_embed_url( isset( $content['url'] ) ? (string) $content['url'] : '' );
		// Autores sin unfiltered_html: solo dominios de la lista blanca de embeds.
		if ( '' !== $url && ! $trusted && ! velocita_builder_is_allowed_embed_domain( $url, false ) ) {
			$url = '';
		}
		if ( $url === '' ) {
			return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;align-items:center;justify-content:center;min-height:200px;background:#f1f5f9;border-radius:12px"><span style="color:#94a3b8;font-size:14px">Ingresa la URL del mapa</span></div>';
		}
		$sandbox = '';
		if ( ! $trusted ) {
			$sandbox = ' sandbox="allow-scripts allow-popups allow-forms allow-presentation' . ( velocita_builder_is_same_site_url( $url ) ? '' : ' allow-same-origin' ) . '"';
		}
		return '<div class="' . esc_attr( $base_class ) . '"><iframe src="' . esc_url( $url ) . '" width="100%" height="300" style="border:0;border-radius:12px" allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="' . esc_attr__( 'Mapa', 'velocity-builder' ) . '"' . $sandbox . '></iframe></div>';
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
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$raw     = isset( $content['text'] ) ? trim( $content['text'] ) : '';
		$target  = $raw !== '' ? strtotime( $raw ) : false;
		if ( ! $target ) {
			$target = time() + 30 * 24 * 60 * 60;
		}
		$labels = array( 'Dias', 'Horas', 'Min', 'Seg' );
		$units  = array( 'days', 'hours', 'minutes', 'seconds' );
		$html   = '<div class="' . esc_attr( $base_class ) . '"><div class="vb-countdown" data-vb-countdown data-target="' . ( $target * 1000 ) . '"><div style="display:flex;justify-content:center;gap:16px">';
		foreach ( $labels as $i => $label ) {
			$html .= '<div style="text-align:center"><div class="vb-countdown-value" data-vb-unit="' . $units[ $i ] . '" style="min-width:48px;height:48px;padding:0 6px;border-radius:8px;background:rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:900">00</div><span style="display:block;margin-top:4px;font-size:10px;opacity:0.7;text-transform:uppercase">' . $label . '</span></div>';
		}
		$html .= '</div></div></div>';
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
		$children = isset( $el['children'] ) && is_array( $el['children'] ) ? $el['children'] : array();
		$count    = count( $children );
		$html     = '<div class="' . esc_attr( $base_class ) . '"><div class="vb-carousel" data-vb-carousel data-autoplay="0" style="position:relative;overflow:hidden;min-height:200px">';
		if ( empty( $count ) ) {
			$html .= '<div style="padding:40px;text-align:center;border:2px dashed #cbd5e1;border-radius:12px;min-height:150px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:12px">Carrusel vacio</div>';
		} else {
			$html .= '<div class="vb-carousel-track" style="display:flex;transition:transform .35s ease">';
			foreach ( $children as $child ) {
				$html .= '<div class="vb-carousel-slide" style="min-width:100%;flex-shrink:0">' . velocita_builder_render_element( $child, $post_id, 1 ) . '</div>';
			}
			$html .= '</div>';
			if ( $count > 1 ) {
				$html .= '<button type="button" class="vb-carousel-arrow vb-carousel-prev" data-carousel-prev aria-label="Anterior" style="position:absolute;inset-inline-start:8px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:50%;border:none;background:rgba(15,23,42,.45);color:#fff;cursor:pointer;z-index:5">&#8249;</button>';
				$html .= '<button type="button" class="vb-carousel-arrow vb-carousel-next" data-carousel-next aria-label="Siguiente" style="position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:50%;border:none;background:rgba(15,23,42,.45);color:#fff;cursor:pointer;z-index:5">&#8250;</button>';
				$html .= '<div class="vb-carousel-dots" style="position:absolute;bottom:10px;inset-inline-start:50%;transform:translateX(-50%);display:flex;gap:6px;z-index:5">';
				for ( $i = 0; $i < $count; $i++ ) {
					$html .= '<button type="button" class="vb-carousel-dot' . ( 0 === $i ? ' is-active' : '' ) . '" data-carousel-dot="' . $i . '" aria-label="Slide ' . ( $i + 1 ) . '" style="width:8px;height:8px;border-radius:50%;border:none;padding:0;cursor:pointer;background:' . ( 0 === $i ? '#fff' : 'rgba(255,255,255,.45)' ) . '"></button>';
				}
				$html .= '</div>';
			}
		}
		$html .= '</div></div>';
		return $html;
	} );

	// --- IMAGE_SLIDER ---
	velocita_register_widget( 'image_slider', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		$raw     = isset( $content['text'] ) ? $content['text'] : '';
		$images  = array_filter( array_map( 'trim', explode( ',', $raw ) ) );
		if ( empty( $images ) && ! empty( $content['url'] ) ) {
			$images = array( $content['url'] );
		}
		if ( empty( $images ) ) {
			$images = array( 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800', 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800' );
		}
		$alt   = isset( $content['alt'] ) ? esc_attr( $content['alt'] ) : 'Slider';
		$count = count( $images );
		$html  = '<div class="' . esc_attr( $base_class ) . '"><div class="vb-image-slider" data-vb-slider data-autoplay="0" style="position:relative;overflow:hidden;border-radius:12px">';
		$html .= '<div class="vb-slider-track" style="display:flex;transition:transform .35s ease">';
		foreach ( $images as $image ) {
			$html .= '<div class="vb-slider-slide" style="min-width:100%;flex-shrink:0"><img src="' . esc_url( $image ) . '" alt="' . $alt . '" style="width:100%;height:auto;display:block" loading="lazy" /></div>';
		}
		$html .= '</div>';
		if ( $count > 1 ) {
			$html .= '<button type="button" class="vb-slider-arrow vb-slider-prev" data-slider-prev aria-label="Anterior" style="position:absolute;inset-inline-start:8px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:50%;border:none;background:rgba(15,23,42,.45);color:#fff;cursor:pointer;z-index:5">&#8249;</button>';
			$html .= '<button type="button" class="vb-slider-arrow vb-slider-next" data-slider-next aria-label="Siguiente" style="position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:50%;border:none;background:rgba(15,23,42,.45);color:#fff;cursor:pointer;z-index:5">&#8250;</button>';
			$html .= '<div class="vb-slider-dots" style="position:absolute;bottom:10px;inset-inline-start:50%;transform:translateX(-50%);display:flex;gap:6px;z-index:5">';
			for ( $i = 0; $i < $count; $i++ ) {
				$html .= '<button type="button" class="vb-slider-dot' . ( 0 === $i ? ' is-active' : '' ) . '" data-slider-dot="' . $i . '" aria-label="Imagen ' . ( $i + 1 ) . '" style="width:8px;height:8px;border-radius:50%;border:none;padding:0;cursor:pointer;background:' . ( 0 === $i ? '#fff' : 'rgba(255,255,255,.45)' ) . '"></button>';
			}
			$html .= '</div>';
		}
		$html .= '</div></div>';
		return $html;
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
			$html .= '<div style="margin-bottom:12px;text-align:start"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;color:#475569">' . $l . '</label><input type="' . ( $i === 0 ? 'text' : 'password' ) . '" style="width:100%;padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box" /></div>';
		}
		$html .= '<button style="width:100%;padding:10px;background:#6366f1;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:600">Entrar</button></div>';
		return $html;
	} );

	// --- TABLE_WIDGET ---
	velocita_register_widget( 'table_widget', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$headers = array( 'Columna 1', 'Columna 2', 'Columna 3', 'Columna 4' );
		$rows = array( array( 'Dato 1', 'Dato 2', 'Dato 3', 'Dato 4' ), array( 'Dato 5', 'Dato 6', 'Dato 7', 'Dato 8' ) );
		$html = '<div class="' . esc_attr( $base_class ) . '" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#f8fafc">';
		foreach ( $headers as $h ) { $html .= '<th style="padding:10px 16px;text-align:start;font-weight:700;color:#475569;border-bottom:2px solid #e2e8f0">' . esc_html( $h ) . '</th>'; }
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
		return '<div class="' . esc_attr( $base_class ) . '" style="display:flex;align-items:flex-start"><div style="width:4px;border-radius:2px;background:#6366f1;margin-inline-end:16px;align-self:stretch;flex-shrink:0"></div><div><p style="font-size:16px;line-height:1.8;margin:0 0 12px 0;font-style:italic">' . $quote . '</p><p style="font-size:13px;color:#6366f1;font-weight:600;margin:0">- ' . $author . '</p></div></div>';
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

	// --- POPUP (inline preview placeholder) ---
	// Real popups live in the velocita_popup CPT. This element keeps editor/
	// frontend parity without injecting unexpected visible markup.
	velocita_register_widget( 'popup', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$text    = isset( $content['text'] ) ? wp_kses_post( $content['text'] ) : '';
		$html    = '<div class="' . esc_attr( $base_class ) . ' velocita-inline-popup" style="display:none" data-inline-popup="1">';
		if ( $text !== '' ) {
			$html .= '<div class="velocita-inline-popup-content">' . $text . '</div>';
		}
		$html .= $children_html . '</div>';
		return $html;
	} );

	// --- ICON_LIST (Etapa 2D) ---
	velocita_register_widget( 'icon_list', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$style   = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		$items   = isset( $content['items'] ) && is_array( $content['items'] ) ? $content['items'] : array();
		$gap     = isset( $style['gap'] ) && preg_match( '/^\d+(?:\.\d+)?(?:px|rem|em|%)$/', trim( (string) $style['gap'] ) ) ? trim( (string) $style['gap'] ) : '10px';
		$icon_style = 'display:inline-flex;flex-shrink:0;margin-top:.15em;' . ( ! empty( $style['textColor'] ) ? 'color:inherit' : 'color:#4f46e5' );
		if ( empty( $items ) ) {
			$items = array(
				array( 'icon' => 'check', 'text' => 'Primer beneficio destacado' ),
				array( 'icon' => 'check', 'text' => 'Segundo beneficio destacado' ),
				array( 'icon' => 'check', 'text' => 'Tercer beneficio destacado' ),
			);
		}
		$html = '<ul class="' . esc_attr( $base_class ) . ' vb-icon-list" style="display:flex;flex-direction:column;gap:' . esc_attr( $gap ) . '">';
		foreach ( $items as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}
			$icon = isset( $item['icon'] ) ? sanitize_key( $item['icon'] ) : 'check';
			$text = isset( $item['text'] ) ? $item['text'] : '';
			if ( is_callable( $resolve_text ) ) {
				$text = $resolve_text( $text, 'items' );
			}
			$html .= '<li class="vb-icon-list-item" style="display:flex;align-items:flex-start;gap:10px">';
			$html .= '<span class="vb-icon-list-icon" aria-hidden="true" style="' . esc_attr( $icon_style ) . '">' . velocita_builder_icon_list_svg( $icon ) . '</span>';
			$html .= '<span class="vb-icon-list-text">' . esc_html( wp_strip_all_tags( (string) $text ) ) . '</span>';
			$html .= '</li>';
		}
		$html .= '</ul>';
		return $html;
	} );

	// --- IMAGE_BOX (Etapa 2D) ---
	velocita_register_widget( 'image_box', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$style   = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		$raw_url = isset( $content['url'] ) ? (string) $content['url'] : '';
		$url     = strpos( $raw_url, 'data:' ) === 0
			? sanitize_text_field( $raw_url )
			: ( $raw_url !== '' ? velocita_builder_sanitize_url_value( $raw_url ) : '' );
		$alt     = isset( $content['alt'] ) ? esc_attr( wp_strip_all_tags( (string) $content['alt'] ) ) : '';
		$title_raw = isset( $content['text'] ) ? $content['text'] : '';
		if ( is_callable( $resolve_text ) ) {
			$title_raw = $resolve_text( $title_raw, 'text' );
		}
		$title   = esc_html( wp_strip_all_tags( (string) $title_raw ) );
		$desc    = esc_html( wp_strip_all_tags( (string) ( isset( $content['subtext'] ) ? $content['subtext'] : '' ) ) );
		$link    = isset( $content['linkUrl'] ) ? velocita_builder_sanitize_url_value( $content['linkUrl'] ) : '';
		$link    = $link !== '' ? esc_url( $link ) : '';
		$target  = isset( $style['linkTarget'] ) && '_blank' === $style['linkTarget'] ? '_blank' : '_self';

		$media = $url !== ''
			? '<img class="vb-image-box-img" src="' . esc_url( $url ) . '" alt="' . $alt . '" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block" />'
			: '<div class="vb-image-box-placeholder" aria-hidden="true" style="width:100%;height:100%;min-height:180px;background:#f1f5f9"></div>';

		$html  = '<div class="' . esc_attr( $base_class ) . ' vb-image-box">';
		$html .= '<div class="vb-image-box-media" style="overflow:hidden;background:#f1f5f9">' . $media . '</div>';
		$html .= '<div class="vb-image-box-body" style="padding:16px">';
		if ( $link !== '' ) {
			$html .= '<a class="vb-image-box-title" href="' . $link . '" target="' . esc_attr( $target ) . '"' . ( '_blank' === $target ? ' rel="noopener noreferrer"' : '' ) . ' style="display:block;font-size:1.2em;font-weight:700;color:inherit;text-decoration:none;margin-bottom:6px">' . ( $title !== '' ? $title : 'Título de la imagen' ) . '</a>';
		} else {
			$html .= '<h3 class="vb-image-box-title" style="font-size:1.2em;font-weight:700;margin:0 0 6px 0">' . ( $title !== '' ? $title : 'Título de la imagen' ) . '</h3>';
		}
		if ( $desc !== '' ) {
			$html .= '<p class="vb-image-box-desc" style="font-size:14px;line-height:1.6;color:#64748b;margin:0">' . $desc . '</p>';
		}
		if ( $link !== '' ) {
			$html .= '<span class="vb-image-box-more" style="display:inline-block;margin-top:10px;font-size:12px;font-weight:700;color:#4f46e5">Leer mas</span>';
		}
		$html .= '</div></div>';
		return $html;
	} );

	// --- ANIMATED_HEADLINE (Etapa 2D) ---
	velocita_register_widget( 'animated_headline', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$style   = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
		$tags    = array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div' );
		$tag     = isset( $style['htmlTag'] ) && in_array( $style['htmlTag'], $tags, true ) ? $style['htmlTag'] : 'h2';
		$text_raw = isset( $content['text'] ) ? $content['text'] : '';
		if ( is_callable( $resolve_text ) ) {
			$text_raw = $resolve_text( $text_raw, 'text' );
		}
		$text    = esc_html( wp_strip_all_tags( (string) $text_raw ) );
		$highlight = esc_html( wp_strip_all_tags( (string) ( isset( $content['subtext'] ) ? $content['subtext'] : '' ) ) );
		$animation = isset( $content['headlineAnimation'] ) && 'underline' === $content['headlineAnimation'] ? 'underline' : 'fade';
		$text      = $text !== '' ? $text : 'Diseña más rápido con';
		$highlight = $highlight !== '' ? $highlight : 'Velocity Builder';
		$html  = '<' . $tag . ' class="' . esc_attr( $base_class ) . ' vb-animated-headline vb-animated-headline--' . $animation . '">';
		$html .= '<span class="vb-animated-headline-text">' . $text . ' </span>';
		$html .= '<span class="vb-animated-headline-highlight"><span class="vb-animated-headline-highlight-text">' . $highlight . '</span></span>';
		$html .= '</' . $tag . '>';
		return $html;
	} );

	// --- TABLE_OF_CONTENTS (Etapa 2D) ---
	velocita_register_widget( 'table_of_contents', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$items   = isset( $content['items'] ) && is_array( $content['items'] ) ? $content['items'] : array();
		if ( empty( $items ) ) {
			$items = array(
				array( 'text' => 'Introducción', 'linkUrl' => '#introduccion', 'level' => 1 ),
				array( 'text' => 'Primera sección', 'linkUrl' => '#primera-seccion', 'level' => 2 ),
				array( 'text' => 'Segunda sección', 'linkUrl' => '#segunda-seccion', 'level' => 2 ),
			);
		}
		$html = '<nav class="' . esc_attr( $base_class ) . ' vb-toc" aria-label="Tabla de contenidos">';
		$html .= '<ol class="vb-toc-list" style="display:block">';
		foreach ( $items as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}
			$label = esc_html( wp_strip_all_tags( (string) ( isset( $item['text'] ) ? $item['text'] : '' ) ) );
			$href  = isset( $item['linkUrl'] ) ? velocita_builder_sanitize_url_value( $item['linkUrl'] ) : '';
			$href  = $href !== '' ? esc_url( $href ) : '#';
			$level = isset( $item['level'] ) && 2 === intval( $item['level'] ) ? 2 : 1;
			$html .= '<li class="vb-toc-item vb-toc-level-' . $level . '"' . ( 2 === $level ? ' style="padding-left:16px"' : '' ) . '>';
			$html .= '<a class="vb-toc-link" href="' . $href . '" style="color:inherit;text-decoration:none;display:inline-block;padding:2px 0">' . ( $label !== '' ? $label : 'Sección' ) . '</a>';
			$html .= '</li>';
		}
		$html .= '</ol></nav>';
		return $html;
	} );

	// --- SHORTCODE (Etapa 2D) ---
	velocita_register_widget( 'shortcode', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content   = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$raw       = isset( $content['shortcode'] ) ? $content['shortcode'] : '';
		$shortcode = velocita_builder_sanitize_shortcode_text( $raw );
		if ( '' === $shortcode ) {
			// Sin placeholder en frontend: el editor muestra su propio aviso.
			return '<div class="' . esc_attr( $base_class ) . ' vb-shortcode vb-shortcode--empty" aria-hidden="true"></div>';
		}
		$output = function_exists( 'do_shortcode' ) ? do_shortcode( $shortcode ) : '';
		return '<div class="' . esc_attr( $base_class ) . ' vb-shortcode">' . $output . '</div>';
	} );

	// --- P1-19: TESTIMONIAL_CAROUSEL ---
	velocita_register_widget( 'testimonial_carousel', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$items   = isset( $content['items'] ) && is_array( $content['items'] ) ? array_values( array_filter( $content['items'], 'is_array' ) ) : array();
		if ( empty( $items ) ) {
			$items = velocita_builder_p119_testimonial_defaults();
		}
		$autoplay = ! empty( $content['autoplay'] ) ? '1' : '0';
		$show_dots = ! isset( $content['showDots'] ) || ! empty( $content['showDots'] );
		$count = count( $items );

		$html  = '<div class="' . esc_attr( $base_class ) . ' vb-testimonial-carousel" data-vb-carousel data-autoplay="' . esc_attr( $autoplay ) . '" role="region" aria-roledescription="' . esc_attr__( 'carrusel', 'velocity-builder' ) . '" aria-label="' . esc_attr__( 'Testimonios', 'velocity-builder' ) . '">';
		$html .= '<div class="vb-carousel-track" style="display:flex;transition:transform .35s ease">';
		foreach ( $items as $index => $item ) {
			$text = isset( $item['text'] ) ? $item['text'] : '';
			if ( is_callable( $resolve_text ) ) {
				$text = $resolve_text( $text, 'items' );
			}
			$text   = esc_html( wp_strip_all_tags( (string) $text ) );
			$author = esc_html( wp_strip_all_tags( (string) ( isset( $item['author'] ) ? $item['author'] : '' ) ) );
			$role   = esc_html( wp_strip_all_tags( (string) ( isset( $item['role'] ) ? $item['role'] : '' ) ) );
			$rating = max( 1, min( 5, intval( isset( $item['rating'] ) ? $item['rating'] : 5 ) ) );
			$raw_image = isset( $item['imageUrl'] ) ? (string) $item['imageUrl'] : '';
			$image_url = strpos( $raw_image, 'data:' ) === 0
				? sanitize_text_field( $raw_image )
				: ( '' !== $raw_image ? velocita_builder_sanitize_url_value( $raw_image ) : '' );

			$html .= '<div class="vb-carousel-slide vb-tcarousel-slide" role="group" aria-roledescription="' . esc_attr__( 'diapositiva', 'velocity-builder' ) . '" aria-label="' . esc_attr( sprintf( __( 'Testimonio %1$d de %2$d', 'velocity-builder' ), $index + 1, $count ) ) . '">';
			$html .= '<figure class="vb-tcarousel-card">';
			if ( '' !== $image_url ) {
				$html .= '<img class="vb-tcarousel-avatar" src="' . esc_url( $image_url ) . '" alt="' . $author . '" loading="lazy" decoding="async" />';
			}
			$html .= '<div class="vb-tcarousel-stars" role="img" aria-label="' . esc_attr( sprintf( __( '%d de 5 estrellas', 'velocity-builder' ), $rating ) ) . '"><span aria-hidden="true">' . esc_html( velocita_builder_p119_rating_stars( $rating ) ) . '</span></div>';
			$html .= '<blockquote class="vb-tcarousel-quote"><p>' . ( '' !== $text ? $text : esc_html__( 'Testimonio del cliente.', 'velocity-builder' ) ) . '</p></blockquote>';
			$html .= '<figcaption class="vb-tcarousel-author">';
			$html .= '<strong>' . ( '' !== $author ? $author : esc_html__( 'Cliente', 'velocity-builder' ) ) . '</strong>';
			if ( '' !== $role ) {
				$html .= '<span>' . $role . '</span>';
			}
			$html .= '</figcaption>';
			$html .= '</figure></div>';
		}
		$html .= '</div>';

		if ( $count > 1 ) {
			$html .= '<button type="button" class="vb-carousel-arrow vb-carousel-prev" data-carousel-prev aria-label="' . esc_attr__( 'Testimonio anterior', 'velocity-builder' ) . '">&#8249;</button>';
			$html .= '<button type="button" class="vb-carousel-arrow vb-carousel-next" data-carousel-next aria-label="' . esc_attr__( 'Testimonio siguiente', 'velocity-builder' ) . '">&#8250;</button>';
			if ( $show_dots ) {
				$html .= '<div class="vb-carousel-dots vb-tcarousel-dots">';
				for ( $i = 0; $i < $count; $i++ ) {
					$html .= '<button type="button" class="vb-carousel-dot' . ( 0 === $i ? ' is-active' : '' ) . '" data-carousel-dot="' . $i . '" aria-label="' . esc_attr( sprintf( __( 'Ir al testimonio %d', 'velocity-builder' ), $i + 1 ) ) . '"></button>';
				}
				$html .= '</div>';
			}
		}
		$html .= '</div>';
		return $html;
	} );

	// --- P1-19: PROGRESS_TRACKER ---
	velocita_register_widget( 'progress_tracker', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$steps   = isset( $content['steps'] ) && is_array( $content['steps'] ) ? array_values( array_filter( $content['steps'], 'is_array' ) ) : array();
		if ( empty( $steps ) ) {
			$steps = velocita_builder_p119_progress_defaults();
		}
		$count       = count( $steps );
		$active_step = max( 1, min( $count, intval( isset( $content['activeStep'] ) ? $content['activeStep'] : 1 ) ) );
		$orientation = isset( $content['orientation'] ) && 'vertical' === $content['orientation'] ? 'vertical' : 'horizontal';

		$html  = '<div class="' . esc_attr( $base_class ) . ' vb-progress-tracker vb-progress-tracker--' . esc_attr( $orientation ) . '">';
		$html .= '<ol class="vb-progress-tracker__list">';
		foreach ( $steps as $index => $step ) {
			$number    = $index + 1;
			$completed = $number < $active_step;
			$current   = $number === $active_step;
			$classes   = 'vb-progress-tracker__step' . ( $completed ? ' is-completed' : '' ) . ( $current ? ' is-active' : '' );
			$label     = isset( $step['label'] ) ? $step['label'] : sprintf( __( 'Paso %d', 'velocity-builder' ), $number );
			$desc      = isset( $step['description'] ) ? $step['description'] : '';

			$html .= '<li class="' . esc_attr( $classes ) . '"' . ( $current ? ' aria-current="step"' : '' ) . '>';
			$html .= '<span class="vb-progress-tracker__marker" aria-hidden="true"><span class="vb-progress-tracker__circle">' . $number . '</span></span>';
			$html .= '<span class="vb-progress-tracker__body">';
			$html .= '<strong class="vb-progress-tracker__label">' . esc_html( wp_strip_all_tags( (string) $label ) ) . '</strong>';
			if ( '' !== (string) $desc ) {
				$html .= '<span class="vb-progress-tracker__desc">' . esc_html( wp_strip_all_tags( (string) $desc ) ) . '</span>';
			}
			$html .= '</span>';
			if ( $completed ) {
				$html .= '<span class="screen-reader-text">' . esc_html__( 'Completado', 'velocity-builder' ) . '</span>';
			}
			$html .= '</li>';
		}
		$html .= '</ol></div>';
		return $html;
	} );

	// --- P1-19: SITEMAP ---
	velocita_register_widget( 'sitemap', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content    = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$post_type  = isset( $content['postType'] ) && 'post' === $content['postType'] ? 'post' : 'page';
		$show_posts = ! empty( $content['showPosts'] );
		$order_by   = isset( $content['orderBy'] ) && 'menu_order' === $content['orderBy'] ? 'menu_order' : 'title';
		$max_depth  = max( 0, intval( isset( $content['depth'] ) ? $content['depth'] : 0 ) );

		$html = '<nav class="' . esc_attr( $base_class ) . ' vb-sitemap" aria-label="' . esc_attr__( 'Mapa del sitio', 'velocity-builder' ) . '">';

		if ( 'post' === $post_type ) {
			$posts = velocita_builder_p119_sitemap_posts( $order_by );
			$html .= '<ul class="vb-sitemap__list" aria-label="' . esc_attr__( 'Entradas', 'velocity-builder' ) . '">';
			foreach ( $posts as $post ) {
				$html .= '<li class="vb-sitemap__item"><a href="' . esc_url( get_permalink( $post->ID ) ) . '">' . esc_html( wp_strip_all_tags( get_the_title( $post ) ) ) . '</a></li>';
			}
			$html .= '</ul>';
			if ( empty( $posts ) ) {
				$html .= '<p class="vb-sitemap__empty">' . esc_html__( 'No hay entradas publicadas.', 'velocity-builder' ) . '</p>';
			}
		} else {
			$pages = get_pages( array(
				'post_status'  => 'publish',
				'sort_column'  => 'menu_order' === $order_by ? 'menu_order' : 'post_title',
				'sort_order'   => 'ASC',
				'hierarchical' => false,
			) );
			$visible = array();
			foreach ( $pages as $page ) {
				if ( '1' === (string) get_post_meta( $page->ID, '_velocita_seo_noindex', true ) ) {
					continue;
				}
				$visible[] = $page;
			}
			$tree = velocita_builder_p119_sitemap_tree( $visible, 0, 1, $max_depth );
			if ( '' !== $tree ) {
				$html .= '<ul class="vb-sitemap__list" aria-label="' . esc_attr__( 'Paginas', 'velocity-builder' ) . '">' . $tree . '</ul>';
			}
			if ( $show_posts ) {
				$posts = velocita_builder_p119_sitemap_posts( $order_by );
				if ( ! empty( $posts ) ) {
					$html .= '<span class="vb-sitemap__heading">' . esc_html__( 'Entradas', 'velocity-builder' ) . '</span>';
					$html .= '<ul class="vb-sitemap__list" aria-label="' . esc_attr__( 'Entradas', 'velocity-builder' ) . '">';
					foreach ( $posts as $post ) {
						$html .= '<li class="vb-sitemap__item"><a href="' . esc_url( get_permalink( $post->ID ) ) . '">' . esc_html( wp_strip_all_tags( get_the_title( $post ) ) ) . '</a></li>';
					}
					$html .= '</ul>';
				}
			}
			if ( '' === $tree && ( ! $show_posts || empty( $posts ) ) ) {
				$html .= '<p class="vb-sitemap__empty">' . esc_html__( 'No hay contenido publicado.', 'velocity-builder' ) . '</p>';
			}
		}

		$html .= '</nav>';
		return $html;
	} );

	// --- P1-19: SITE_TITLE ---
	velocita_register_widget( 'site_title', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$level   = isset( $content['level'] ) && in_array( $content['level'], array( 'h1', 'h2', 'h3' ), true ) ? $content['level'] : 'h2';
		$link    = ! isset( $content['linkHome'] ) || ! empty( $content['linkHome'] );
		$name    = get_bloginfo( 'name' );
		$name    = '' !== (string) $name ? (string) $name : 'Velocity Builder';

		$html = '<' . $level . ' class="' . esc_attr( $base_class ) . ' vb-site-title">';
		if ( $link ) {
			$html .= '<a href="' . esc_url( home_url( '/' ) ) . '">' . esc_html( $name ) . '</a>';
		} else {
			$html .= esc_html( $name );
		}
		$html .= '</' . $level . '>';
		return $html;
	} );

	// --- P1-19 cierre: PRICE_LIST ---
	velocita_register_widget( 'price_list', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$items   = isset( $content['items'] ) && is_array( $content['items'] ) ? array_values( array_filter( $content['items'], 'is_array' ) ) : array();
		if ( empty( $items ) ) {
			$items = velocita_builder_p160_price_defaults();
		}
		$show_dividers = ! isset( $content['showDividers'] ) || ! empty( $content['showDividers'] );

		$html  = '<div class="' . esc_attr( $base_class ) . ' vb-price-list' . ( $show_dividers ? ' vb-price-list--dividers' : '' ) . '">';
		$html .= '<ul class="vb-price-list__items" aria-label="' . esc_attr__( 'Lista de precios', 'velocity-builder' ) . '">';

		foreach ( $items as $item ) {
			$name  = esc_html( wp_strip_all_tags( (string) ( isset( $item['name'] ) ? $item['name'] : '' ) ) );
			$desc  = esc_html( wp_strip_all_tags( (string) ( isset( $item['description'] ) ? $item['description'] : '' ) ) );
			$price = esc_html( wp_strip_all_tags( (string) ( isset( $item['price'] ) ? $item['price'] : '' ) ) );
			$badge = esc_html( wp_strip_all_tags( (string) ( isset( $item['badge'] ) ? $item['badge'] : '' ) ) );

			if ( '' === $name && '' === $price ) {
				continue;
			}

			$html .= '<li class="vb-price-list__item">';
			$html .= '<span class="vb-price-list__main">';
			$html .= '<span class="vb-price-list__name">' . $name;
			if ( '' !== $badge ) {
				$html .= '<span class="vb-price-list__badge">' . $badge . '</span>';
			}
			$html .= '</span>';
			if ( '' !== $desc ) {
				$html .= '<span class="vb-price-list__desc">' . $desc . '</span>';
			}
			$html .= '</span>';
			$html .= '<span class="vb-price-list__price">' . $price . '</span>';
			$html .= '</li>';
		}

		$html .= '</ul></div>';
		return $html;
	} );

	// --- P1-19 cierre: HOTSPOT ---
	velocita_register_widget( 'hotspot', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content  = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$defaults = velocita_builder_p160_hotspot_defaults();
		$items    = isset( $content['items'] ) && is_array( $content['items'] ) ? array_values( array_filter( $content['items'], 'is_array' ) ) : array();
		if ( empty( $items ) ) {
			$items = $defaults['items'];
		}

		$raw_image = array_key_exists( 'imageUrl', $content ) ? (string) $content['imageUrl'] : $defaults['imageUrl'];
		$image_url = '' !== $raw_image ? velocita_builder_sanitize_url_value( $raw_image ) : '';
		$image_alt = isset( $content['imageAlt'] ) ? esc_attr( wp_strip_all_tags( (string) $content['imageAlt'] ) ) : esc_attr( $defaults['imageAlt'] );

		$html = '<figure class="' . esc_attr( $base_class ) . ' vb-hotspot">';

		if ( '' === $image_url ) {
			$html .= '<div class="vb-hotspot__empty" role="status">' . esc_html__( 'Añade una imagen para mostrar los puntos interactivos.', 'velocity-builder' ) . '</div>';
		} else {
			$uid = sanitize_html_class( (string) ( isset( $el['id'] ) ? $el['id'] : '' ) );
			if ( '' === $uid ) {
				$uid = 'hotspot';
			}

			$html .= '<div class="vb-hotspot__media">';
			$html .= '<img src="' . esc_url( $image_url ) . '" alt="' . $image_alt . '" loading="lazy" decoding="async" />';

			$panels = '';
			foreach ( $items as $index => $item ) {
				$x     = velocita_builder_p160_clamp_percent( isset( $item['x'] ) ? $item['x'] : 50 );
				$y     = velocita_builder_p160_clamp_percent( isset( $item['y'] ) ? $item['y'] : 50 );
				$label = esc_html( wp_strip_all_tags( (string) ( isset( $item['label'] ) ? $item['label'] : '' ) ) );
				$text  = esc_html( wp_strip_all_tags( (string) ( isset( $item['text'] ) ? $item['text'] : '' ) ) );
				$panel_id = 'vb-hotspot-' . $uid . '-' . ( $index + 1 );
				$button_label = '' !== $label ? $label : sprintf( __( 'Punto %d', 'velocity-builder' ), $index + 1 );

				$html .= '<button type="button" class="vb-hotspot__dot" style="--vb-x:' . esc_attr( $x ) . '%;--vb-y:' . esc_attr( $y ) . '%"'
					. ' aria-label="' . esc_attr( sprintf( __( 'Mostrar información: %s', 'velocity-builder' ), $button_label ) ) . '"'
					. ' aria-expanded="false" aria-controls="' . esc_attr( $panel_id ) . '">'
					. '<span aria-hidden="true">' . ( $index + 1 ) . '</span></button>';

				$panels .= '<div class="vb-hotspot__panel" id="' . esc_attr( $panel_id ) . '" role="group" aria-label="' . esc_attr( $button_label ) . '" tabindex="-1" hidden>';
				if ( '' !== $label ) {
					$panels .= '<strong>' . $label . '</strong>';
				}
				if ( '' !== $text ) {
					$panels .= '<p>' . $text . '</p>';
				}
				$panels .= '</div>';
			}

			$html .= '</div>';
			$html .= '<div class="vb-hotspot__panels">' . $panels . '</div>';
		}

		$html .= '</figure>';
		return $html;
	} );

	// --- P1-19 cierre: SOUNDCLOUD ---
	velocita_register_widget( 'soundcloud', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$url     = isset( $content['url'] ) ? (string) $content['url'] : '';
		$height  = velocita_builder_p160_soundcloud_height( isset( $content['height'] ) ? $content['height'] : 166 );
		$color   = isset( $content['color'] ) ? (string) $content['color'] : '';
		$embed   = velocita_builder_p160_soundcloud_embed_url( $url, $color );

		if ( '' === $embed ) {
			return '<div class="' . esc_attr( $base_class ) . ' vb-soundcloud vb-soundcloud--empty" role="status">'
				. esc_html__( 'Añade una URL válida de SoundCloud.', 'velocity-builder' )
				. '</div>';
		}

		$html  = '<div class="' . esc_attr( $base_class ) . ' vb-soundcloud">';
		$html .= '<iframe src="' . esc_url( $embed ) . '" title="' . esc_attr__( 'Reproductor de SoundCloud', 'velocity-builder' ) . '"'
			. ' width="100%" height="' . esc_attr( $height ) . '" loading="lazy" allow="autoplay; encrypted-media" frameborder="0" scrolling="no"></iframe>';
		$html .= '</div>';
		return $html;
	} );
}

/**
 * P1-19: estilos de los widgets nuevos, solo en paginas con la capa base.
 */
function velocita_builder_p119_enqueue_styles() {
	if ( is_admin() ) {
		return;
	}
	$base_enqueued = wp_style_is( 'velocita-base', 'enqueued' );
	$needed = $base_enqueued;
	if ( ! $needed && function_exists( 'velocita_builder_context_has_widget' ) ) {
		foreach ( array( 'testimonial_carousel', 'progress_tracker', 'sitemap', 'site_title', 'price_list', 'hotspot', 'soundcloud' ) as $widget_type ) {
			if ( velocita_builder_context_has_widget( $widget_type ) ) {
				$needed = true;
				break;
			}
		}
	}
	if ( ! $needed ) {
		return;
	}
	$path = VELOCITY_BUILDER_DIR . 'assets/widgets-p119.css';
	if ( ! file_exists( $path ) ) {
		return;
	}
	if ( ! $base_enqueued ) {
		// Widgets nuevos en un popup/plantilla de una pagina no construida:
		// asegura la capa base para que hereden tipografia y box-sizing.
		wp_register_style( 'velocita-base', false );
		wp_enqueue_style( 'velocita-base' );
		if ( function_exists( 'velocita_builder_add_base_inline_css' ) ) {
			velocita_builder_add_base_inline_css();
		}
	}
	wp_enqueue_style(
		'velocita-p119-widgets',
		VELOCITY_BUILDER_URL . 'assets/widgets-p119.css',
		array( 'velocita-base' ),
		filemtime( $path )
	);
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_p119_enqueue_styles', 25 );

/**
 * El carrusel de testimonios usa interactions.js (mismo controlador que el
 * carrusel existente), pero su tipo no esta en la lista historica de widgets
 * interactivos. Se encola aqui solo cuando aparece en el contexto.
 */
function velocita_builder_p119_enqueue_scripts() {
	if ( is_admin() || ! function_exists( 'velocita_builder_context_has_widget' ) ) {
		return;
	}
	if ( ! velocita_builder_context_has_widget( 'testimonial_carousel' ) && ! velocita_builder_context_has_widget( 'hotspot' ) ) {
		return;
	}
	if ( wp_script_is( 'velocita-interactions', 'enqueued' ) ) {
		return;
	}
	$path = VELOCITY_BUILDER_DIR . 'assets/interactions.js';
	if ( ! file_exists( $path ) ) {
		return;
	}
	wp_enqueue_script(
		'velocita-interactions',
		VELOCITY_BUILDER_URL . 'assets/interactions.js',
		array(),
		filemtime( $path ),
		true
	);
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_p119_enqueue_scripts', 22 );

add_action( 'init', 'velocita_init_widgets', 5 );
