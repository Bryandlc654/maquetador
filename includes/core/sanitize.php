<?php
/**
 * Velocita Builder - core/sanitize
 *
 * Sanitizacion de todo lo que se guarda: elementos (segun el autor, vbTrusted), HTML/kses, iframes, CSS/JS, SVG, atributos.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_sanitize_custom_css( $css ) {
	$css = (string) $css;
	$css = preg_replace( '#</?style[^>]*>#i', '', $css );
	$css = preg_replace( '#<script[^>]*>.*?</script>#is', '', $css );
	$css = str_replace( '<', '', $css );
	$css = preg_replace( '/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', (string) $css );
	return substr( (string) $css, 0, 50000 );
}

function velocita_builder_sanitize_custom_js( $js ) {
	$js = (string) $js;
	// El editor guarda solo el cuerpo; si pegan etiquetas completas, se quitan.
	$js = preg_replace( '#<script\b[^>]*>#i', '', $js );
	$js = preg_replace( '#</script\s*>#i', '', $js );
	$js = preg_replace( '/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', (string) $js );
	return substr( (string) $js, 0, 100000 );
}

/**
 * P1-08: normaliza los atributos personalizados de un elemento. Solo se
 * permiten data-* y aria-* y nunca los atributos internos del editor.
 */
function velocita_builder_sanitize_custom_attributes( $attributes ) {
	$clean = array();
	if ( ! is_array( $attributes ) ) {
		return $clean;
	}
	foreach ( $attributes as $attribute ) {
		if ( ! is_array( $attribute ) ) {
			continue;
		}
		$name = strtolower( trim( (string) ( $attribute['name'] ?? '' ) ) );
		if ( ! preg_match( '/^(data|aria)-[a-z0-9_.:-]+$/', $name ) ) {
			continue;
		}
		if ( in_array( $name, array( 'data-el-id', 'data-ref-id', 'data-selected' ), true ) || 0 === strpos( $name, 'data-vb-' ) ) {
			continue;
		}
		$clean[ $name ] = (string) ( $attribute['value'] ?? '' );
	}
	return $clean;
}

/**
 * P1-10: interacciones configurables (click/hover/scroll) sin codigo.
 */
function velocita_builder_sanitize_interactions( $interactions ) {
	$clean = array();
	if ( ! is_array( $interactions ) ) {
		return $clean;
	}
	$allowed_triggers = array( 'click', 'hover', 'scroll' );
	$allowed_actions  = array(
		'open_popup', 'scroll_to', 'show', 'hide', 'toggle_visibility',
		'add_class', 'remove_class', 'toggle_class', 'play_animation',
	);
	$allowed_animations = array( 'fadeIn', 'slideUp', 'slideDown', 'slideLeft', 'slideRight', 'zoomIn', 'zoomOut' );

	foreach ( $interactions as $interaction ) {
		if ( ! is_array( $interaction ) ) {
			continue;
		}
		$trigger = sanitize_key( $interaction['trigger'] ?? 'click' );
		if ( ! in_array( $trigger, $allowed_triggers, true ) ) {
			$trigger = 'click';
		}
		$action = sanitize_key( $interaction['action'] ?? 'open_popup' );
		if ( ! in_array( $action, $allowed_actions, true ) ) {
			continue;
		}

		$id = sanitize_key( $interaction['id'] ?? '' );
		if ( '' === $id ) {
			$id = 'vb-int-' . substr( md5( $trigger . $action . count( $clean ) . microtime( true ) ), 0, 10 );
		}

		$target = sanitize_text_field( $interaction['target'] ?? 'self' );
		$target = str_replace( array( '<', '>', '{', '}', '`' ), '', $target );
		$target = substr( trim( $target ), 0, 200 );
		if ( '' === $target ) {
			$target = 'self';
		}

		$class_name = preg_replace( '/[^a-zA-Z0-9_-]/', '', sanitize_text_field( $interaction['className'] ?? '' ) );
		$animation  = sanitize_text_field( $interaction['animation'] ?? 'fadeIn' );
		if ( ! in_array( $animation, $allowed_animations, true ) ) {
			$animation = 'fadeIn';
		}

		$duration = sanitize_text_field( $interaction['duration'] ?? '0.6s' );
		if ( ! preg_match( '/^\d*\.?\d+(s|ms)$/', $duration ) ) {
			$duration = '0.6s';
		}
		$delay = sanitize_text_field( $interaction['delay'] ?? '0s' );
		if ( ! preg_match( '/^\d*\.?\d+(s|ms)$/', $delay ) ) {
			$delay = '0s';
		}

		$clean[] = array(
			'id'        => $id,
			'trigger'   => $trigger,
			'action'    => $action,
			'target'    => $target,
			'popupId'   => sanitize_key( $interaction['popupId'] ?? '' ),
			'className' => $class_name,
			'animation' => $animation,
			'duration'  => $duration,
			'delay'     => $delay,
			'once'      => ! empty( $interaction['once'] ),
		);
	}
	return $clean;
}

function velocita_builder_sanitize_svg( $svg ) {
	$svg = (string) $svg;
	if ( '' === trim( $svg ) ) {
		return '';
	}
	$svg = preg_replace( '#<(script|foreignObject|style)\b[^>]*>.*?</\1>#is', '', $svg );
	$allowed = array(
		'svg' => array( 'xmlns' => true, 'viewBox' => true, 'viewbox' => true, 'width' => true, 'height' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'class' => true, 'role' => true, 'aria-hidden' => true, 'focusable' => true, 'preserveAspectRatio' => true ),
		'path' => array( 'd' => true, 'fill' => true, 'fill-rule' => true, 'clip-rule' => true, 'stroke' => true, 'stroke-width' => true, 'stroke-linecap' => true, 'stroke-linejoin' => true, 'opacity' => true ),
		'circle' => array( 'cx' => true, 'cy' => true, 'r' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'opacity' => true ),
		'rect' => array( 'x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true, 'ry' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'opacity' => true ),
		'line' => array( 'x1' => true, 'y1' => true, 'x2' => true, 'y2' => true, 'stroke' => true, 'stroke-width' => true, 'opacity' => true ),
		'polygon' => array( 'points' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'opacity' => true ),
		'polyline' => array( 'points' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'opacity' => true ),
		'g' => array( 'fill' => true, 'stroke' => true, 'stroke-width' => true, 'transform' => true, 'opacity' => true, 'clip-path' => true ),
		'defs' => array(),
		'title' => array(),
		'desc' => array(),
		'use' => array( 'href' => true, 'xlink:href' => true, 'x' => true, 'y' => true, 'width' => true, 'height' => true ),
	);
	$clean = wp_kses( $svg, $allowed );
	$clean = str_replace( array( 'viewbox=', 'preserveaspectratio=' ), array( 'viewBox=', 'preserveAspectRatio=' ), $clean );
	$clean = preg_replace( '/\son[a-z]+\s*=\s*(["\']).*?\1/isu', '', $clean );
	$clean = preg_replace( '/(href\s*=\s*["\'])\s*javascript:[^"\']*/iu', '$1#', $clean );
	return trim( $clean );
}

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
	// P1-06: rich text inline/block formatting.
	foreach ( array( 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'code', 'sub', 'sup' ) as $rich_tag ) {
		if ( ! isset( $allowed[ $rich_tag ] ) ) {
			$allowed[ $rich_tag ] = array( 'class' => true );
		}
	}
	if ( isset( $allowed['a'] ) && is_array( $allowed['a'] ) ) {
		$allowed['a']['href']   = true;
		$allowed['a']['title']  = true;
		$allowed['a']['target'] = true;
		$allowed['a']['rel']    = true;
	}
	return $allowed;
}

// Helper: Validar dominio de iframe embebido contra lista blanca
// $trusted: null = usar los permisos del usuario actual (solo valido al GUARDAR,
// cuando el usuario actual es el autor). Al renderizar pasar siempre un booleano.
function velocita_builder_is_allowed_embed_domain( $url, $trusted = null ) {
	if ( empty( $url ) ) return false;
	if ( null === $trusted ) {
		$trusted = current_user_can( 'unfiltered_html' );
	}

	// Autor con 'unfiltered_html': cualquier dominio.
	if ( $trusted ) {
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

/**
 * True si la URL apunta al propio sitio (mismo host o subdominio) o es
 * relativa / sin host (que el navegador resuelve contra el propio sitio).
 */
function velocita_builder_is_same_site_url( $url ) {
	$url = trim( (string) $url );
	if ( 0 === strpos( $url, '//' ) ) {
		$url = 'https:' . $url;
	}
	$host = strtolower( (string) parse_url( $url, PHP_URL_HOST ) );
	if ( '' === $host ) {
		return true;
	}
	$site = strtolower( (string) parse_url( get_home_url(), PHP_URL_HOST ) );
	return $host === $site || ( '' !== $site && substr( $host, -strlen( '.' . $site ) ) === '.' . $site );
}

// Override sanitization in element content to use custom allowed tags + iframe domain whitelist & sandboxing
function velocita_builder_kses( $content, $trusted = null ) {
	if ( null === $trusted ) {
		$trusted = current_user_can( 'unfiltered_html' );
	}
	$sanitized = wp_kses( (string) $content, velocita_builder_allowed_html() );
	if ( strpos( $sanitized, '<iframe' ) !== false ) {
		$sanitized = preg_replace_callback( '/<iframe(\s+[^>]*)?>/i', function( $matches ) use ( $trusted ) {
			$tag_inside = isset( $matches[1] ) ? $matches[1] : '';
			$url        = '';
			if ( preg_match( '/\ssrc=["\']([^"\']+)["\']/i', ' ' . $tag_inside, $src_match ) ) {
				$url = $src_match[1];
				if ( ! velocita_builder_is_allowed_embed_domain( $url, $trusted ) ) {
					$tag_inside = str_replace( $src_match[1], 'about:blank', $tag_inside );
					$url        = 'about:blank';
				}
			}
			if ( ! $trusted ) {
				// El sandbox lo decide siempre el servidor: se descarta el que
				// escriba el autor (podia darse a si mismo cualquier permiso).
				$tag_inside = preg_replace( '/\s+sandbox\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]*)/i', '', $tag_inside );
				$tag_inside = preg_replace( '/\s+sandbox(?=[\s>]|$)/i', '', $tag_inside );
				// allow-scripts + allow-same-origin sobre una URL del MISMO sitio
				// anula el sandbox (el iframe podria quitarselo y leer la pagina
				// padre). Solo los embeds de terceros conservan allow-same-origin,
				// que YouTube, Vimeo, Maps... necesitan para funcionar.
				$tokens = array( 'allow-scripts', 'allow-popups', 'allow-forms', 'allow-presentation' );
				if ( '' !== $url && 'about:blank' !== $url && ! velocita_builder_is_same_site_url( $url ) ) {
					$tokens[] = 'allow-same-origin';
				}
				$tag_inside .= ' sandbox="' . implode( ' ', $tokens ) . '"';
			}
			return '<iframe' . $tag_inside . '>';
		}, $sanitized );
	}
	return $sanitized;
}

/**
 * CSS personalizado de un elemento. Sin tags siempre; para autores sin
 * 'unfiltered_html' ademas se quitan url(), @import, expression(), etc.
 */
function velocita_builder_sanitize_element_css( $css, $trusted ) {
	$css = wp_strip_all_tags( (string) $css );
	if ( ! $trusted ) {
		$css = preg_replace( '/url\s*\([^\)]*\)/i', '', $css );
		$css = preg_replace( '/@import[^;]*;?/i', '', $css );
		$css = preg_replace( '/expression\s*\([^\)]*\)/i', '', $css );
		$css = preg_replace( '/-moz-binding/i', '', $css );
		$css = preg_replace( '/behavior\s*:/i', '', $css );
		$css = preg_replace( '/position\s*:\s*(fixed|absolute)/i', 'position: relative', $css );
	}
	return substr( (string) $css, 0, 20000 );
}

// Update the sanitize elements function to use custom kses
function velocita_builder_sanitize_text_field( $text ) {
	return velocita_builder_kses( $text );
}

// Security: Sanitize text fields in element content recursively
function velocita_builder_sanitize_rich_text( $text, $allow_blocks = true ) {
	$text = (string) $text;
	// Remove dangerous element bodies entirely so their text does not leak
	// into the paragraph (wp_kses would keep the inner text).
	$text = preg_replace( '#<(script|style|iframe|object|embed)\b[^>]*>.*?</\1>#is', '', $text );
	$allowed = array(
		'strong' => array(), 'b' => array(), 'em' => array(), 'i' => array(),
		'u' => array(), 's' => array(), 'strike' => array(), 'mark' => array(),
		'code' => array(), 'sub' => array(), 'sup' => array(), 'br' => array(),
		'span' => array(),
		'a' => array( 'href' => true, 'title' => true, 'target' => true, 'rel' => true ),
	);
	if ( $allow_blocks ) {
		$allowed['p'] = array();
		$allowed['div'] = array();
		$allowed['blockquote'] = array();
		$allowed['ul'] = array();
		$allowed['ol'] = array();
		$allowed['li'] = array();
	}
	return wp_kses( (string) $text, $allowed );
}

/**
 * Etapa 2D: un shortcode no admite HTML libre. Se rechaza cualquier `<`/`>`,
 * se limita a un unico shortcode (suelto o cerrado) y a 500 caracteres.
 */
function velocita_builder_sanitize_shortcode_text( $raw ) {
	$raw = (string) $raw;
	if ( '' === trim( $raw ) ) {
		return '';
	}
	if ( false !== strpos( $raw, '<' ) || false !== strpos( $raw, '>' ) ) {
		return '';
	}
	$raw = preg_replace( '/[\x00-\x1F\x7F]+/', ' ', $raw );
	$raw = trim( preg_replace( '/\s+/', ' ', (string) $raw ) );
	if ( '' === $raw || strlen( $raw ) > 500 ) {
		return '';
	}
	if ( ! preg_match( '/^\[[a-zA-Z0-9_\-]+(?:\s[^\[\]]*)?\](?:.*\[\/[a-zA-Z0-9_\-]+\])?$/s', $raw ) ) {
		return '';
	}
	return $raw;
}

/**
 * Neutraliza esquemas peligrosos (javascript:, vbscript:, data:text/html...)
 * en campos de URL. No usa esc_url_raw() porque romperia las etiquetas
 * dinamicas ({post_url}) y los valores relativos/anclas.
 */
function velocita_builder_sanitize_url_value( $value ) {
	$value = (string) $value;
	$check = strtolower( preg_replace( '/[\x00-\x20]+/', '', html_entity_decode( $value, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) ) );
	if ( preg_match( '/^([a-z][a-z0-9+.\-]*):/', $check, $m ) ) {
		$scheme = $m[1];
		if ( 'data' === $scheme ) {
			if ( ! preg_match( '#^data:image/(png|jpe?g|gif|webp|avif);#', $check ) ) {
				return '';
			}
			// Las imagenes deben vivir en la biblioteca de medios. Se toleran
			// data URI pequenos (previsualizaciones/legado), nunca archivos de
			// varios MB que inflan el HTML, el meta y localStorage.
			$max_bytes = (int) apply_filters( 'velocita_max_data_uri_bytes', 65536 );
			if ( strlen( $value ) > max( 1024, $max_bytes ) ) {
				return '';
			}
			return $value;
		}
		if ( ! in_array( $scheme, wp_allowed_protocols(), true ) ) {
			return '';
		}
	}
	return $value;
}

/**
 * Recorre los valores de content (incluidos arrays anidados como items,
 * slides o tabs). Las claves de URL se filtran por esquema; para autores
 * sin unfiltered_html cualquier texto con HTML pasa por kses.
 * text/subtext/html se tratan aparte en velocita_builder_sanitize_elements().
 */
function velocita_builder_sanitize_content_values( $data, $trusted, $depth = 0 ) {
	if ( ! is_array( $data ) || $depth > 8 ) {
		return $data;
	}
	foreach ( $data as $key => $value ) {
		if ( 0 === $depth && in_array( $key, array( 'text', 'subtext', 'html' ), true ) ) {
			continue;
		}
		if ( is_array( $value ) ) {
			$data[ $key ] = velocita_builder_sanitize_content_values( $value, $trusted, $depth + 1 );
			continue;
		}
		if ( ! is_string( $value ) ) {
			continue;
		}
		if ( is_string( $key ) && preg_match( '/(url|href|src|link)$/i', $key ) ) {
			$data[ $key ] = velocita_builder_sanitize_url_value( $value );
		} elseif ( ! $trusted && false !== strpos( $value, '<' ) ) {
			$data[ $key ] = velocita_builder_kses( $value, false );
		}
	}
	return $data;
}

/**
 * Valores de estilo: se usan dentro de CSS/atributos style. Para autores sin
 * unfiltered_html se eliminan caracteres que permiten salir de la declaracion.
 * customCss se trata aparte.
 */
function velocita_builder_sanitize_style_values( $style, $trusted, $depth = 0 ) {
	if ( ! is_array( $style ) || $depth > 4 ) {
		return $style;
	}
	foreach ( $style as $key => $value ) {
		if ( 'customCss' === $key ) {
			continue;
		}
		if ( is_array( $value ) ) {
			$style[ $key ] = velocita_builder_sanitize_style_values( $value, $trusted, $depth + 1 );
		} elseif ( is_string( $value ) ) {
			if ( ! $trusted ) {
				$value = str_replace( array( '<', '>', '{', '}' ), '', $value );
				$value = preg_replace( '/expression\s*\(|javascript:|@import/i', '', $value );
			}
			$style[ $key ] = $value;
		}
	}
	return $style;
}

/**
 * Indexa los shortcodes ya guardados por id de elemento. Se usa para que un
 * usuario sin `code` pueda guardar la pagina sin borrar un shortcode existente,
 * pero no pueda introducir ni modificar uno.
 */
function velocita_builder_collect_previous_shortcodes( $elements, &$map ) {
	if ( ! is_array( $elements ) ) {
		return;
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		$id = isset( $el['id'] ) ? (string) $el['id'] : '';
		if ( '' !== $id && 'shortcode' === ( $el['type'] ?? '' ) ) {
			$raw = isset( $el['content']['shortcode'] ) ? $el['content']['shortcode'] : '';
			$map[ $id ] = velocita_builder_sanitize_shortcode_text( $raw );
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			velocita_builder_collect_previous_shortcodes( $el['children'], $map );
		}
	}
}

function velocita_builder_sanitize_elements( $elements, $context = array(), $preserved = null ) {
	if ( ! is_array( $elements ) ) return $elements;
	// Se evalua con los permisos del AUTOR (quien guarda) y se persiste en
	// 'vbTrusted' para que el render no dependa de quien visita la pagina.
	$trusted = current_user_can( 'unfiltered_html' );
	if ( null === $preserved ) {
		$preserved = array();
		if ( is_array( $context ) && ! empty( $context['previous_elements'] ) ) {
			velocita_builder_collect_previous_shortcodes( $context['previous_elements'], $preserved );
		}
	}
	foreach ( $elements as &$el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		$el['vbTrusted'] = $trusted;
		$type = isset( $el['type'] ) ? sanitize_key( $el['type'] ) : '';
		if ( isset( $el['content'] ) && is_array( $el['content'] ) ) {
			if ( ! empty( $el['content']['text'] ) ) {
				if ( 'heading' === $type ) {
					$el['content']['text'] = velocita_builder_sanitize_rich_text( $el['content']['text'], false );
				} elseif ( 'paragraph' === $type ) {
					$el['content']['text'] = velocita_builder_sanitize_rich_text( $el['content']['text'], true );
				} else {
					$el['content']['text'] = velocita_builder_kses( $el['content']['text'] );
				}
			}
			if ( ! empty( $el['content']['subtext'] ) ) $el['content']['subtext'] = velocita_builder_kses( $el['content']['subtext'] );
			if ( ! empty( $el['content']['html'] ) ) {
				// Autor con unfiltered_html: el bloque HTML se guarda tal cual (scripts incluidos).
				$el['content']['html'] = ( $trusted && 'html_block' === $type )
					? (string) $el['content']['html']
					: velocita_builder_kses( $el['content']['html'], $trusted );
			}
		}
		if ( isset( $el['content'] ) && is_array( $el['content'] ) ) {
			$el['content'] = velocita_builder_sanitize_content_values( $el['content'], $trusted );
			// Etapa 2D: el shortcode exige la capacidad `code` (unfiltered_html)
			// y nunca admite HTML libre. Sin permiso solo se conserva el valor
			// previo del mismo id; cualquier alta o cambio se guarda vacio.
			if ( 'shortcode' === $type && isset( $el['content']['shortcode'] ) ) {
				$incoming = velocita_builder_sanitize_shortcode_text( $el['content']['shortcode'] );
				$id       = isset( $el['id'] ) ? (string) $el['id'] : '';
				$can_keep = $trusted || (
					'' !== $incoming &&
					'' !== $id &&
					isset( $preserved[ $id ] ) &&
					hash_equals( $preserved[ $id ], $incoming )
				);
				$el['content']['shortcode'] = $can_keep ? $incoming : '';
			}
		}
		if ( isset( $el['style'] ) && is_array( $el['style'] ) ) {
			$el['style'] = velocita_builder_sanitize_style_values( $el['style'], $trusted );
			if ( isset( $el['style']['customCss'] ) ) {
				$el['style']['customCss'] = velocita_builder_sanitize_element_css( $el['style']['customCss'], $trusted );
			}
		}
		if ( isset( $el['customAttributes'] ) ) {
			// Mismo criterio que el render: solo data-* / aria-* no internos.
			$allowed_attrs = velocita_builder_sanitize_custom_attributes( $el['customAttributes'] );
			$el['customAttributes'] = array_values( array_filter( (array) $el['customAttributes'], function( $attr ) use ( $allowed_attrs ) {
				return is_array( $attr ) && isset( $allowed_attrs[ strtolower( trim( (string) ( $attr['name'] ?? '' ) ) ) ] );
			} ) );
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$el['children'] = velocita_builder_sanitize_elements( $el['children'], $context, $preserved );
		}
		if ( isset( $el['interactions'] ) ) {
			$el['interactions'] = velocita_builder_sanitize_interactions( $el['interactions'] );
		}
	}
	return $elements;
}

// Hook: sanitize elements before saving to DB
add_filter( 'velocita_before_save_elements', 'velocita_builder_sanitize_elements', 10, 2 );
