<?php
/**
 * Velocita Builder - design-system
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   P0-03 DESIGN SYSTEM
   ========================================================================== */

function velocita_builder_design_system_defaults() {
	return array(
		'colors' => array(
			array( 'key' => 'primary', 'label' => 'Primario', 'value' => '#4f46e5' ),
			array( 'key' => 'secondary', 'label' => 'Secundario', 'value' => '#f43f5e' ),
			array( 'key' => 'accent', 'label' => 'Acento', 'value' => '#10b981' ),
			array( 'key' => 'text', 'label' => 'Texto', 'value' => '#0f172a' ),
			array( 'key' => 'muted', 'label' => 'Texto suave', 'value' => '#64748b' ),
			array( 'key' => 'background', 'label' => 'Fondo', 'value' => '#ffffff' ),
			array( 'key' => 'surface', 'label' => 'Superficie', 'value' => '#f8fafc' ),
			array( 'key' => 'border', 'label' => 'Borde', 'value' => '#e2e8f0' ),
			array( 'key' => 'success', 'label' => 'Exito', 'value' => '#10b981' ),
			array( 'key' => 'warning', 'label' => 'Aviso', 'value' => '#f59e0b' ),
			array( 'key' => 'danger', 'label' => 'Peligro', 'value' => '#ef4444' ),
			array( 'key' => 'on-primary', 'label' => 'Sobre primario', 'value' => '#ffffff' ),
		),
		'fontOptions' => array(
			array( 'key' => 'system', 'label' => 'Sistema', 'value' => 'system-ui, -apple-system, sans-serif' ),
			array( 'key' => 'inter', 'label' => 'Inter', 'value' => "'Inter', sans-serif" ),
			array( 'key' => 'roboto', 'label' => 'Roboto', 'value' => "'Roboto', sans-serif" ),
			array( 'key' => 'open-sans', 'label' => 'Open Sans', 'value' => "'Open Sans', sans-serif" ),
			array( 'key' => 'lato', 'label' => 'Lato', 'value' => "'Lato', sans-serif" ),
			array( 'key' => 'montserrat', 'label' => 'Montserrat', 'value' => "'Montserrat', sans-serif" ),
			array( 'key' => 'poppins', 'label' => 'Poppins', 'value' => "'Poppins', sans-serif" ),
			array( 'key' => 'playfair', 'label' => 'Playfair Display', 'value' => "'Playfair Display', serif" ),
			array( 'key' => 'merriweather', 'label' => 'Merriweather', 'value' => "'Merriweather', serif" ),
			array( 'key' => 'georgia', 'label' => 'Georgia', 'value' => 'Georgia, serif' ),
			array( 'key' => 'jetbrains', 'label' => 'JetBrains Mono', 'value' => "'JetBrains Mono', monospace" ),
		),
		'fonts' => array( 'body' => 'system', 'heading' => 'system' ),
		'customFonts' => array(),
		'customIcons' => array(),
		'spacing' => array(
			array( 'key' => 'xs', 'label' => 'XS', 'value' => '0.25rem' ),
			array( 'key' => 'sm', 'label' => 'SM', 'value' => '0.5rem' ),
			array( 'key' => 'md', 'label' => 'MD', 'value' => '1rem' ),
			array( 'key' => 'lg', 'label' => 'LG', 'value' => '1.5rem' ),
			array( 'key' => 'xl', 'label' => 'XL', 'value' => '2rem' ),
			array( 'key' => '2xl', 'label' => '2XL', 'value' => '3rem' ),
		),
		'radii' => array(
			array( 'key' => 'sm', 'label' => 'SM', 'value' => '0.125rem' ),
			array( 'key' => 'md', 'label' => 'MD', 'value' => '0.375rem' ),
			array( 'key' => 'lg', 'label' => 'LG', 'value' => '0.5rem' ),
			array( 'key' => 'xl', 'label' => 'XL', 'value' => '0.75rem' ),
			array( 'key' => 'full', 'label' => 'Full', 'value' => '9999px' ),
		),
		'shadows' => array(
			array( 'key' => 'sm', 'label' => 'SM', 'value' => '0 1px 2px rgba(15,23,42,0.06)' ),
			array( 'key' => 'md', 'label' => 'MD', 'value' => '0 8px 24px rgba(15,23,42,0.08)' ),
			array( 'key' => 'lg', 'label' => 'LG', 'value' => '0 24px 60px rgba(15,23,42,0.14)' ),
		),
		'themeStyle' => array(
			'body' => array(
				'fontToken' => 'body',
				'fontSize' => '16px',
				'lineHeight' => '1.6',
				'colorToken' => 'text',
				'backgroundColorToken' => 'background',
			),
			'headings' => array(
				'fontToken' => 'heading',
				'fontWeight' => '800',
				'lineHeight' => '1.2',
				'colorToken' => 'text',
				'letterSpacing' => '-0.02em',
				'textTransform' => 'none',
				'sizes' => array( 'h1' => '48px', 'h2' => '36px', 'h3' => '30px', 'h4' => '24px', 'h5' => '20px', 'h6' => '18px' ),
			),
			'links' => array(
				'colorToken' => 'primary',
				'hoverColorToken' => 'secondary',
				'textDecoration' => 'none',
				'fontWeight' => '500',
			),
			'buttons' => array(
				'backgroundColorToken' => 'primary',
				'textColorToken' => 'on-primary',
				'hoverBackgroundColorToken' => 'secondary',
				'hoverTextColorToken' => 'on-primary',
				'fontSize' => '14px',
				'fontWeight' => '600',
				'paddingX' => '20px',
				'paddingY' => '10px',
				'borderRadiusToken' => 'md',
			),
		),
		'site' => array(
			'logoId' => 0,
			'logoUrl' => '',
			'faviconId' => 0,
			'faviconUrl' => '',
			'contentWidth' => '1200px',
			'tabletBreakpoint' => '768',
			'mobileBreakpoint' => '480',
			'globalCss' => '',
			'globalJsHead' => '',
			'globalJsBody' => '',
			'pageTransition' => array(
				'enabled' => false,
				'style' => 'fade',
				'duration' => 500,
				'entry' => true,
				'exit' => true,
			),
			'maintenance' => array(
				'enabled' => false,
				'mode' => 'maintenance',
				'pageId' => 0,
				'excludeAdmins' => true,
			),
		),
	);
}

function velocita_builder_css_value( $value ) {
	$value = wp_strip_all_tags( (string) $value );
	$value = str_replace( array( '<', '>', '{', '}', ';' ), '', $value );
	return trim( $value );
}

function velocita_builder_css_length( $value, $fallback = '0px' ) {
	$value = velocita_builder_css_value( $value );
	if ( preg_match( '/^-?\d*\.?\d+(px|rem|em|%|vw|vh|vmin|vmax|ch|ex|pt)?$/', $value ) ) {
		return $value;
	}
	return $fallback;
}

function velocita_builder_css_color( $value, $fallback = '#000000' ) {
	$value = velocita_builder_css_value( $value );
	if ( preg_match( '/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/', $value ) ) {
		return $value;
	}
	if ( preg_match( '/^(rgb|rgba|hsl|hsla)\([^\)]+\)$/i', $value ) ) {
		return $value;
	}
	if ( 'transparent' === strtolower( $value ) || 'currentcolor' === strtolower( $value ) ) {
		return strtolower( $value );
	}
	return $fallback;
}

function velocita_builder_sanitize_token_list( $input, $defaults, $type ) {
	$incoming = is_array( $input ) ? $input : array();
	$by_key = array();
	foreach ( $incoming as $item ) {
		if ( ! is_array( $item ) || empty( $item['key'] ) ) {
			continue;
		}
		$key = sanitize_key( $item['key'] );
		if ( $key === '' ) {
			continue;
		}
		$by_key[ $key ] = $item;
	}

	$result = array();
	foreach ( $defaults as $default ) {
		$key = $default['key'];
		$item = isset( $by_key[ $key ] ) ? $by_key[ $key ] : array();
		$label = isset( $item['label'] ) ? sanitize_text_field( $item['label'] ) : $default['label'];
		if ( 'color' === $type ) {
			$value = velocita_builder_css_color( $item['value'] ?? $default['value'], $default['value'] );
		} else {
			$value = velocita_builder_css_value( $item['value'] ?? $default['value'] );
		}
		if ( $value === '' ) {
			$value = $default['value'];
		}
		$result[] = array( 'key' => $key, 'label' => $label, 'value' => $value );
		unset( $by_key[ $key ] );
	}

	foreach ( $by_key as $key => $item ) {
		$value = 'color' === $type
			? velocita_builder_css_color( $item['value'] ?? '', '' )
			: velocita_builder_css_value( $item['value'] ?? '' );
		if ( $value === '' ) {
			continue;
		}
		$result[] = array(
			'key' => $key,
			'label' => isset( $item['label'] ) ? sanitize_text_field( $item['label'] ) : $key,
			'value' => $value,
		);
	}

	return $result;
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

function velocita_builder_custom_attributes_html( $attributes ) {
	$html = '';
	foreach ( velocita_builder_sanitize_custom_attributes( $attributes ) as $name => $value ) {
		$html .= ' ' . $name . '="' . esc_attr( $value ) . '"';
	}
	return $html;
}

/**
 * Inserta atributos en la primera etiqueta de apertura del HTML del widget.
 * Se respetan las comillas para no cortar valores que contengan ">".
 */
function velocita_builder_inject_html_attributes( $html, $attributes_html ) {
	if ( '' === $attributes_html || '' === trim( (string) $html ) ) {
		return $html;
	}
	$result = preg_replace_callback(
		'/<([a-zA-Z][a-zA-Z0-9:-]*)((?:"[^"]*"|\'[^\']*\'|[^\'">])*)>/',
		function( $matches ) use ( $attributes_html ) {
			return '<' . $matches[1] . $matches[2] . $attributes_html . '>';
		},
		$html,
		1
	);
	return is_string( $result ) ? $result : $html;
}

function velocita_builder_apply_custom_attributes( $html, $attributes ) {
	return velocita_builder_inject_html_attributes( $html, velocita_builder_custom_attributes_html( $attributes ) );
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

function velocita_builder_apply_interactions( $html, $interactions ) {
	$clean = velocita_builder_sanitize_interactions( $interactions );
	if ( empty( $clean ) ) {
		return $html;
	}
	$json = wp_json_encode( $clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
	if ( ! is_string( $json ) || '' === $json ) {
		return $html;
	}
	return velocita_builder_inject_html_attributes( $html, ' data-vb-interactions="' . esc_attr( $json ) . '"' );
}

/** Aplica atributos personalizados e interacciones al wrapper del elemento. */
function velocita_builder_apply_element_extras( $html, $el ) {
	if ( ! is_array( $el ) ) {
		return $html;
	}
	$html = velocita_builder_inject_html_attributes( $html, velocita_builder_motion_attributes_html( $el ) );
	$html = velocita_builder_apply_interactions( $html, $el['interactions'] ?? array() );
	return velocita_builder_apply_custom_attributes( $html, $el['customAttributes'] ?? array() );
}

/**
 * P1-11: normaliza un valor numerico de motion dentro de un rango seguro.
 */
function velocita_builder_motion_number( $value, $min, $max, $default = 0.0 ) {
	if ( ! is_numeric( $value ) ) {
		return (float) $default;
	}
	$number = (float) $value;
	if ( $number < $min ) {
		return (float) $min;
	}
	if ( $number > $max ) {
		return (float) $max;
	}
	return $number;
}

/**
 * P1-11: atributos data-* que consume el motor motion.js en frontend.
 */
function velocita_builder_motion_attributes_html( $el ) {
	if ( ! is_array( $el ) ) {
		return '';
	}
	$style = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();
	$attrs = '';

	$parallax = ! empty( $style['motionParallax'] ) ? velocita_builder_motion_number( $style['motionParallaxSpeed'] ?? 0.5, -2, 2, 0.5 ) : 0;
	if ( $parallax != 0 ) {
		$axis = ( $style['motionParallaxAxis'] ?? 'y' ) === 'x' ? 'x' : 'y';
		$attrs .= ' data-vb-parallax="' . esc_attr( $parallax ) . '" data-vb-parallax-axis="' . esc_attr( $axis ) . '"';
	}

	$scroll = array();
	$scroll_y = velocita_builder_motion_number( $style['motionScrollVertical'] ?? 0, -400, 400, 0 );
	$scroll_x = velocita_builder_motion_number( $style['motionScrollHorizontal'] ?? 0, -400, 400, 0 );
	$scroll_rotate = velocita_builder_motion_number( $style['motionScrollRotate'] ?? 0, -180, 180, 0 );
	$scroll_scale = velocita_builder_motion_number( $style['motionScrollScale'] ?? 1, 0.2, 3, 1 );
	$scroll_blur = velocita_builder_motion_number( $style['motionScrollBlur'] ?? 0, 0, 30, 0 );
	$scroll_opacity = velocita_builder_motion_number( $style['motionScrollOpacity'] ?? 1, 0, 1, 1 );
	if ( abs( $scroll_y ) > 0.001 ) $scroll['y'] = $scroll_y;
	if ( abs( $scroll_x ) > 0.001 ) $scroll['x'] = $scroll_x;
	if ( abs( $scroll_rotate ) > 0.001 ) $scroll['rotate'] = $scroll_rotate;
	if ( abs( $scroll_scale - 1 ) > 0.001 ) $scroll['scale'] = $scroll_scale;
	if ( $scroll_blur > 0.001 ) $scroll['blur'] = $scroll_blur;
	if ( $scroll_opacity < 0.999 ) $scroll['opacity'] = $scroll_opacity;
	if ( ! empty( $scroll ) ) {
		$attrs .= ' data-vb-scroll-motion="' . esc_attr( wp_json_encode( $scroll, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) ) . '"';
	}

	$tilt = velocita_builder_motion_number( $style['motionMouseTilt'] ?? 0, 0, 45, 0 );
	if ( $tilt > 0.001 ) {
		$attrs .= ' data-vb-mouse-tilt="' . esc_attr( $tilt ) . '"';
	}
	$track = velocita_builder_motion_number( $style['motionMouseTrack'] ?? 0, 0, 100, 0 );
	if ( $track > 0.001 ) {
		$attrs .= ' data-vb-mouse-track="' . esc_attr( $track ) . '"';
	}
	if ( ! empty( $style['motionMobile'] ) ) {
		$attrs .= ' data-vb-motion-mobile="1"';
	}
	if ( ! empty( $style['animationType'] ) && $style['animationType'] !== 'none' && ( $style['animationTrigger'] ?? 'load' ) === 'viewport' ) {
		$attrs .= ' data-vb-animate-viewport="1"';
	}
	if ( ! empty( $style['motionEntrance'] ) && $style['motionEntrance'] !== 'none' ) {
		$entrance_map = array(
			'fade' => 'fadeIn', 'slide-up' => 'slideUp', 'slide-left' => 'slideLeft',
			'slide-right' => 'slideRight', 'zoom' => 'zoomIn',
		);
		$entrance = isset( $entrance_map[ $style['motionEntrance'] ] ) ? $entrance_map[ $style['motionEntrance'] ] : 'fadeIn';
		$duration = ! empty( $style['animationDuration'] ) ? $style['animationDuration'] : '0.6s';
		$delay = ! empty( $style['animationDelay'] ) ? $style['animationDelay'] : '0s';
		$attrs .= ' data-vb-entrance="' . esc_attr( $entrance ) . '" data-vb-duration="' . esc_attr( $duration ) . '" data-vb-delay="' . esc_attr( $delay ) . '"';
	}

	return $attrs;
}

function velocita_builder_get_page_custom_code( $post_id = 0 ) {
	if ( $post_id <= 0 && ! empty( $GLOBALS['velocita_maintenance_post_id'] ) ) {
		$post_id = (int) $GLOBALS['velocita_maintenance_post_id'];
	}
	if ( $post_id <= 0 ) {
		$post_id = (int) get_queried_object_id();
	}
	if ( $post_id <= 0 ) {
		return array( 'css' => '', 'js_head' => '', 'js_body' => '' );
	}
	return array(
		'css'     => (string) get_post_meta( $post_id, '_velocita_page_custom_css', true ),
		'js_head' => (string) get_post_meta( $post_id, '_velocita_page_custom_js_head', true ),
		'js_body' => (string) get_post_meta( $post_id, '_velocita_page_custom_js_body', true ),
	);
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

function velocita_builder_sanitize_design_system( $input, $base = null ) {
	$defaults = $base ? $base : velocita_builder_design_system_defaults();
	if ( ! is_array( $input ) ) {
		return $defaults;
	}

	$design = $defaults;

	$design['colors'] = velocita_builder_sanitize_token_list(
		$input['colors'] ?? null,
		$defaults['colors'],
		'color'
	);

	$incoming_fonts = is_array( $input['fontOptions'] ?? null ) ? $input['fontOptions'] : array();
	if ( ! empty( $incoming_fonts ) ) {
		$design['fontOptions'] = array();
		foreach ( $incoming_fonts as $font ) {
			if ( ! is_array( $font ) || empty( $font['key'] ) || empty( $font['value'] ) ) {
				continue;
			}
			$design['fontOptions'][] = array(
				'key' => sanitize_key( $font['key'] ),
				'label' => sanitize_text_field( $font['label'] ?? $font['key'] ),
				'value' => velocita_builder_css_value( $font['value'] ),
			);
		}
	}
	if ( empty( $design['fontOptions'] ) ) {
		$design['fontOptions'] = $defaults['fontOptions'];
	}

	$custom_fonts_input = array_key_exists( 'customFonts', $input ) && is_array( $input['customFonts'] )
		? $input['customFonts']
		: ( $base['customFonts'] ?? array() );
	$design['customFonts'] = array();
	foreach ( $custom_fonts_input as $font ) {
		if ( ! is_array( $font ) || empty( $font['family'] ) ) {
			continue;
		}
		$family = sanitize_text_field( $font['family'] );
		$family = preg_replace( '/[^a-zA-Z0-9 _-]/', '', $family );
		if ( '' === $family ) {
			continue;
		}
		$font_id = sanitize_key( $font['id'] ?? $font['family'] );
		if ( '' === $font_id ) {
			$font_id = sanitize_key( $family );
		}
		$faces = array();
		foreach ( (array) ( $font['faces'] ?? array() ) as $face ) {
			if ( ! is_array( $face ) || empty( $face['url'] ) ) {
				continue;
			}
			$format = sanitize_key( $face['format'] ?? 'woff2' );
			if ( ! in_array( $format, array( 'woff2', 'woff', 'truetype', 'opentype' ), true ) ) {
				$format = 'woff2';
			}
			$faces[] = array(
				'url'    => esc_url_raw( $face['url'] ),
				'weight' => preg_replace( '/[^0-9a-zA-Z ]/', '', sanitize_text_field( $face['weight'] ?? '400' ) ),
				'style'  => ( $face['style'] ?? 'normal' ) === 'italic' ? 'italic' : 'normal',
				'format' => $format,
			);
		}
		if ( empty( $faces ) ) {
			continue;
		}
		$design['customFonts'][] = array(
			'id'     => $font_id,
			'family' => $family,
			'label'  => sanitize_text_field( $font['label'] ?? $family ),
			'faces'  => $faces,
		);
		$option_key = 'custom-' . $font_id;
		if ( ! in_array( $option_key, wp_list_pluck( $design['fontOptions'], 'key' ), true ) ) {
			$design['fontOptions'][] = array(
				'key'   => $option_key,
				'label' => sanitize_text_field( $font['label'] ?? $family ),
				'value' => "'" . $family . "', sans-serif",
			);
		}
	}

	$custom_icons_input = array_key_exists( 'customIcons', $input ) && is_array( $input['customIcons'] )
		? $input['customIcons']
		: ( $base['customIcons'] ?? array() );
	$design['customIcons'] = array();
	foreach ( $custom_icons_input as $icon ) {
		if ( ! is_array( $icon ) ) {
			continue;
		}
		$svg = isset( $icon['svg'] ) ? velocita_builder_sanitize_svg( (string) $icon['svg'] ) : '';
		if ( '' === $svg && empty( $icon['url'] ) ) {
			continue;
		}
		$icon_id = sanitize_key( $icon['id'] ?? $icon['name'] ?? '' );
		$design['customIcons'][] = array(
			'id'   => $icon_id !== '' ? $icon_id : sanitize_key( 'icon-' . count( $design['customIcons'] ) ),
			'name' => sanitize_text_field( $icon['name'] ?? 'Icono' ),
			'url'  => esc_url_raw( $icon['url'] ?? '' ),
			'svg'  => $svg,
		);
	}

	$font_keys = wp_list_pluck( $design['fontOptions'], 'key' );
	if ( ! in_array( 'system', $font_keys, true ) ) {
		array_unshift( $design['fontOptions'], $defaults['fontOptions'][0] );
		$font_keys = wp_list_pluck( $design['fontOptions'], 'key' );
	}
	$body_font = sanitize_key( $input['fonts']['body'] ?? '' );
	$heading_font = sanitize_key( $input['fonts']['heading'] ?? '' );
	$design['fonts'] = array(
		'body' => in_array( $body_font, $font_keys, true ) ? $body_font : 'system',
		'heading' => in_array( $heading_font, $font_keys, true ) ? $heading_font : 'system',
	);

	$design['spacing'] = velocita_builder_sanitize_token_list( $input['spacing'] ?? null, $defaults['spacing'], 'value' );
	$design['radii']   = velocita_builder_sanitize_token_list( $input['radii'] ?? null, $defaults['radii'], 'value' );
	$design['shadows'] = velocita_builder_sanitize_token_list( $input['shadows'] ?? null, $defaults['shadows'], 'value' );

	$color_keys = wp_list_pluck( $design['colors'], 'key' );
	$radius_keys = wp_list_pluck( $design['radii'], 'key' );
	$token = function ( $value, $fallback, $allowed ) {
		$key = sanitize_key( $value );
		return in_array( $key, $allowed, true ) ? $key : $fallback;
	};

	$theme = is_array( $input['themeStyle'] ?? null ) ? $input['themeStyle'] : array();
	$body_in = is_array( $theme['body'] ?? null ) ? $theme['body'] : array();
	$design['themeStyle']['body'] = array(
		'fontToken' => 'body',
		'fontSize' => velocita_builder_css_length( $body_in['fontSize'] ?? '', $defaults['themeStyle']['body']['fontSize'] ),
		'lineHeight' => velocita_builder_css_length( $body_in['lineHeight'] ?? '', $defaults['themeStyle']['body']['lineHeight'] ),
		'colorToken' => $token( $body_in['colorToken'] ?? '', $defaults['themeStyle']['body']['colorToken'], $color_keys ),
		'backgroundColorToken' => $token( $body_in['backgroundColorToken'] ?? '', $defaults['themeStyle']['body']['backgroundColorToken'], $color_keys ),
	);

	$head_in = is_array( $theme['headings'] ?? null ) ? $theme['headings'] : array();
	$sizes_in = is_array( $head_in['sizes'] ?? null ) ? $head_in['sizes'] : array();
	$sizes = array();
	foreach ( array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ) as $tag ) {
		$sizes[ $tag ] = velocita_builder_css_length(
			$sizes_in[ $tag ] ?? '',
			$defaults['themeStyle']['headings']['sizes'][ $tag ]
		);
	}
	$transform = $head_in['textTransform'] ?? 'none';
	if ( ! in_array( $transform, array( 'none', 'uppercase', 'lowercase', 'capitalize' ), true ) ) {
		$transform = 'none';
	}
	$design['themeStyle']['headings'] = array(
		'fontToken' => 'heading',
		'fontWeight' => preg_match( '/^[1-9]00$/', (string) ( $head_in['fontWeight'] ?? '' ) ) ? (string) $head_in['fontWeight'] : '800',
		'lineHeight' => velocita_builder_css_length( $head_in['lineHeight'] ?? '', $defaults['themeStyle']['headings']['lineHeight'] ),
		'colorToken' => $token( $head_in['colorToken'] ?? '', $defaults['themeStyle']['headings']['colorToken'], $color_keys ),
		'letterSpacing' => velocita_builder_css_length( $head_in['letterSpacing'] ?? '', $defaults['themeStyle']['headings']['letterSpacing'] ),
		'textTransform' => $transform,
		'sizes' => $sizes,
	);

	$links_in = is_array( $theme['links'] ?? null ) ? $theme['links'] : array();
	$decoration = $links_in['textDecoration'] ?? 'none';
	if ( ! in_array( $decoration, array( 'none', 'underline' ), true ) ) {
		$decoration = 'none';
	}
	$design['themeStyle']['links'] = array(
		'colorToken' => $token( $links_in['colorToken'] ?? '', $defaults['themeStyle']['links']['colorToken'], $color_keys ),
		'hoverColorToken' => $token( $links_in['hoverColorToken'] ?? '', $defaults['themeStyle']['links']['hoverColorToken'], $color_keys ),
		'textDecoration' => $decoration,
		'fontWeight' => preg_match( '/^[1-9]00$/', (string) ( $links_in['fontWeight'] ?? '' ) ) ? (string) $links_in['fontWeight'] : '500',
	);

	$buttons_in = is_array( $theme['buttons'] ?? null ) ? $theme['buttons'] : array();
	$design['themeStyle']['buttons'] = array(
		'backgroundColorToken' => $token( $buttons_in['backgroundColorToken'] ?? '', $defaults['themeStyle']['buttons']['backgroundColorToken'], $color_keys ),
		'textColorToken' => $token( $buttons_in['textColorToken'] ?? '', $defaults['themeStyle']['buttons']['textColorToken'], $color_keys ),
		'hoverBackgroundColorToken' => $token( $buttons_in['hoverBackgroundColorToken'] ?? '', $defaults['themeStyle']['buttons']['hoverBackgroundColorToken'], $color_keys ),
		'hoverTextColorToken' => $token( $buttons_in['hoverTextColorToken'] ?? '', $defaults['themeStyle']['buttons']['hoverTextColorToken'], $color_keys ),
		'fontSize' => velocita_builder_css_length( $buttons_in['fontSize'] ?? '', $defaults['themeStyle']['buttons']['fontSize'] ),
		'fontWeight' => preg_match( '/^[1-9]00$/', (string) ( $buttons_in['fontWeight'] ?? '' ) ) ? (string) $buttons_in['fontWeight'] : '600',
		'paddingX' => velocita_builder_css_length( $buttons_in['paddingX'] ?? '', $defaults['themeStyle']['buttons']['paddingX'] ),
		'paddingY' => velocita_builder_css_length( $buttons_in['paddingY'] ?? '', $defaults['themeStyle']['buttons']['paddingY'] ),
		'borderRadiusToken' => $token( $buttons_in['borderRadiusToken'] ?? '', $defaults['themeStyle']['buttons']['borderRadiusToken'], $radius_keys ),
	);

	$site_in = is_array( $input['site'] ?? null ) ? $input['site'] : array();
	$logo_id = max( 0, intval( $site_in['logoId'] ?? $defaults['site']['logoId'] ) );
	$favicon_id = max( 0, intval( $site_in['faviconId'] ?? $defaults['site']['faviconId'] ) );
	$logo_url = esc_url_raw( $site_in['logoUrl'] ?? $defaults['site']['logoUrl'] );
	$favicon_url = esc_url_raw( $site_in['faviconUrl'] ?? $defaults['site']['faviconUrl'] );
	// La URL se deriva del adjunto para no confiar en URLs arbitrarias del cliente.
	if ( $logo_id > 0 ) {
		$attachment_url = wp_get_attachment_image_url( $logo_id, 'full' );
		if ( $attachment_url ) {
			$logo_url = $attachment_url;
		} else {
			$logo_id = 0;
			$logo_url = '';
		}
	}
	if ( $favicon_id > 0 ) {
		$favicon_url_from_id = wp_get_attachment_image_url( $favicon_id, 'full' );
		if ( $favicon_url_from_id ) {
			$favicon_url = $favicon_url_from_id;
		} else {
			$favicon_id = 0;
			$favicon_url = '';
		}
	}
	$global_css = isset( $site_in['globalCss'] ) && is_string( $site_in['globalCss'] ) ? $site_in['globalCss'] : '';
	$global_css = velocita_builder_sanitize_custom_css( $global_css );

	$global_js_head = array_key_exists( 'globalJsHead', $site_in ) && is_string( $site_in['globalJsHead'] )
		? velocita_builder_sanitize_custom_js( $site_in['globalJsHead'] )
		: (string) ( $base['site']['globalJsHead'] ?? '' );
	$global_js_body = array_key_exists( 'globalJsBody', $site_in ) && is_string( $site_in['globalJsBody'] )
		? velocita_builder_sanitize_custom_js( $site_in['globalJsBody'] )
		: (string) ( $base['site']['globalJsBody'] ?? '' );

	$site_fallbacks = velocita_builder_design_system_defaults();
	$transition_defaults = isset( $base['site']['pageTransition'] ) && is_array( $base['site']['pageTransition'] )
		? $base['site']['pageTransition']
		: $site_fallbacks['site']['pageTransition'];
	$transition_input = isset( $site_in['pageTransition'] ) && is_array( $site_in['pageTransition'] )
		? $site_in['pageTransition']
		: $transition_defaults;
	$transition_style = isset( $transition_input['style'] ) ? sanitize_key( $transition_input['style'] ) : 'fade';
	if ( ! in_array( $transition_style, array( 'fade', 'slide', 'scale', 'blur', 'wipe' ), true ) ) {
		$transition_style = 'fade';
	}
	$transition_duration = isset( $transition_input['duration'] ) ? intval( $transition_input['duration'] ) : 500;
	$transition_duration = max( 100, min( 3000, $transition_duration ) );
	$page_transition = array(
		'enabled'  => ! empty( $transition_input['enabled'] ),
		'style'    => $transition_style,
		'duration' => $transition_duration,
		'entry'    => ! isset( $transition_input['entry'] ) || ! empty( $transition_input['entry'] ),
		'exit'     => ! isset( $transition_input['exit'] ) || ! empty( $transition_input['exit'] ),
	);

	$maintenance_defaults = isset( $base['site']['maintenance'] ) && is_array( $base['site']['maintenance'] )
		? $base['site']['maintenance']
		: $site_fallbacks['site']['maintenance'];
	$maintenance_input = isset( $site_in['maintenance'] ) && is_array( $site_in['maintenance'] )
		? $site_in['maintenance']
		: $maintenance_defaults;
	$maintenance_mode = isset( $maintenance_input['mode'] ) ? sanitize_key( $maintenance_input['mode'] ) : 'maintenance';
	if ( ! in_array( $maintenance_mode, array( 'maintenance', 'coming_soon' ), true ) ) {
		$maintenance_mode = 'maintenance';
	}
	$maintenance = array(
		'enabled'       => ! empty( $maintenance_input['enabled'] ),
		'mode'          => $maintenance_mode,
		'pageId'        => isset( $maintenance_input['pageId'] ) ? max( 0, intval( $maintenance_input['pageId'] ) ) : 0,
		'excludeAdmins' => ! isset( $maintenance_input['excludeAdmins'] ) || ! empty( $maintenance_input['excludeAdmins'] ),
	);

	$tablet_bp = isset( $site_in['tabletBreakpoint'] ) ? intval( $site_in['tabletBreakpoint'] ) : intval( $defaults['site']['tabletBreakpoint'] );
	$mobile_bp = isset( $site_in['mobileBreakpoint'] ) ? intval( $site_in['mobileBreakpoint'] ) : intval( $defaults['site']['mobileBreakpoint'] );
	$tablet_bp = max( 240, min( 2000, $tablet_bp ) );
	$mobile_bp = max( 240, min( 2000, $mobile_bp ) );
	if ( $mobile_bp >= $tablet_bp ) {
		$mobile_bp = max( 240, $tablet_bp - 1 );
	}

	$design['site'] = array(
		'logoId' => $logo_id,
		'logoUrl' => $logo_url,
		'faviconId' => $favicon_id,
		'faviconUrl' => $favicon_url,
		'contentWidth' => velocita_builder_css_length( $site_in['contentWidth'] ?? '', $defaults['site']['contentWidth'] ),
		'tabletBreakpoint' => (string) $tablet_bp,
		'mobileBreakpoint' => (string) $mobile_bp,
		'globalCss' => $global_css,
		'globalJsHead' => $global_js_head,
		'globalJsBody' => $global_js_body,
		'pageTransition' => $page_transition,
		'maintenance' => $maintenance,
	);

	return $design;
}

function velocita_builder_get_design_system() {
	static $design = null;
	if ( $design !== null ) {
		return $design;
	}

	$base = velocita_builder_design_system_defaults();

	$logo_id = (int) get_theme_mod( 'custom_logo' );
	if ( $logo_id ) {
		$base['site']['logoId'] = $logo_id;
		$base['site']['logoUrl'] = wp_get_attachment_image_url( $logo_id, 'full' ) ?: '';
	}
	$favicon_id = (int) get_option( 'site_icon' );
	if ( $favicon_id ) {
		$base['site']['faviconId'] = $favicon_id;
		$base['site']['faviconUrl'] = wp_get_attachment_image_url( $favicon_id, 'full' ) ?: '';
	}

	$stored = get_option( 'velocita_design_system', '' );
	if ( ! empty( $stored ) ) {
		$decoded = json_decode( $stored, true );
		if ( is_array( $decoded ) ) {
			$base = velocita_builder_sanitize_design_system( $decoded, $base );
		}
	}

	$design = $base;
	return $design;
}

function velocita_builder_design_system_css() {
	$design = velocita_builder_get_design_system();
	$colors = array();
	foreach ( $design['colors'] as $color ) {
		$colors[ $color['key'] ] = $color['value'];
	}
	$font_options = array();
	foreach ( $design['fontOptions'] as $font ) {
		$font_options[ $font['key'] ] = $font['value'];
	}

	$vars = array();
	foreach ( $design['colors'] as $color ) {
		$vars[ '--velocita-' . $color['key'] ] = $color['value'];
	}
	foreach ( $design['spacing'] as $token ) {
		$vars[ '--velocita-space-' . $token['key'] ] = $token['value'];
	}
	foreach ( $design['radii'] as $token ) {
		$vars[ '--velocita-radius-' . $token['key'] ] = $token['value'];
	}
	foreach ( $design['shadows'] as $token ) {
		$vars[ '--velocita-shadow-' . $token['key'] ] = $token['value'];
	}

	$body_font = $font_options[ $design['fonts']['body'] ] ?? $design['fontOptions'][0]['value'];
	$heading_font = $font_options[ $design['fonts']['heading'] ] ?? $design['fontOptions'][0]['value'];
	$vars['--velocita-font-body'] = $body_font;
	$vars['--velocita-font-heading'] = $heading_font;

	$body = $design['themeStyle']['body'];
	$headings = $design['themeStyle']['headings'];
	$links = $design['themeStyle']['links'];
	$buttons = $design['themeStyle']['buttons'];

	$color_var = function ( $token, $fallback = 'text' ) use ( $colors ) {
		$key = sanitize_key( $token );
		if ( ! isset( $colors[ $key ] ) ) {
			$key = $fallback;
		}
		return 'var(--velocita-' . $key . ')';
	};

	$vars['--velocita-body-font'] = 'var(--velocita-font-body)';
	$vars['--velocita-body-size'] = $body['fontSize'];
	$vars['--velocita-body-line-height'] = $body['lineHeight'];
	$vars['--velocita-body-color'] = $color_var( $body['colorToken'], 'text' );
	$vars['--velocita-body-background'] = $color_var( $body['backgroundColorToken'], 'background' );

	$vars['--velocita-heading-font'] = 'var(--velocita-font-heading)';
	$vars['--velocita-heading-weight'] = $headings['fontWeight'];
	$vars['--velocita-heading-line-height'] = $headings['lineHeight'];
	$vars['--velocita-heading-color'] = $color_var( $headings['colorToken'], 'text' );
	$vars['--velocita-heading-letter-spacing'] = $headings['letterSpacing'];
	$vars['--velocita-heading-text-transform'] = $headings['textTransform'];
	foreach ( array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ) as $tag ) {
		$vars[ '--velocita-' . $tag . '-size' ] = $headings['sizes'][ $tag ];
	}

	$vars['--velocita-link-color'] = $color_var( $links['colorToken'], 'primary' );
	$vars['--velocita-link-hover-color'] = $color_var( $links['hoverColorToken'], 'secondary' );
	$vars['--velocita-link-decoration'] = $links['textDecoration'];
	$vars['--velocita-link-weight'] = $links['fontWeight'];

	$vars['--velocita-button-background'] = $color_var( $buttons['backgroundColorToken'], 'primary' );
	$vars['--velocita-button-color'] = $color_var( $buttons['textColorToken'], 'on-primary' );
	$vars['--velocita-button-hover-background'] = $color_var( $buttons['hoverBackgroundColorToken'], 'secondary' );
	$vars['--velocita-button-hover-color'] = $color_var( $buttons['hoverTextColorToken'], 'on-primary' );
	$vars['--velocita-button-size'] = $buttons['fontSize'];
	$vars['--velocita-button-weight'] = $buttons['fontWeight'];
	$vars['--velocita-button-padding-x'] = $buttons['paddingX'];
	$vars['--velocita-button-padding-y'] = $buttons['paddingY'];
	$vars['--velocita-button-radius'] = 'var(--velocita-radius-' . $buttons['borderRadiusToken'] . ')';
	$vars['--velocita-content-width'] = $design['site']['contentWidth'];

	// P0-05: variables de usuario dentro del MISMO bloque :root.
	foreach ( velocita_builder_variables_map() as $variable_name => $variable_value ) {
		$vars[ $variable_name ] = $variable_value;
	}

	$root = ':root{';
	foreach ( $vars as $key => $value ) {
		$root .= $key . ':' . $value . ';';
	}
	$root .= '}';

	$css = $root;
	$css .= 'body{font-family:var(--velocita-body-font);font-size:var(--velocita-body-size);line-height:var(--velocita-body-line-height);color:var(--velocita-body-color);background-color:var(--velocita-body-background);}';
	$css .= 'h1,h2,h3,h4,h5,h6{font-family:var(--velocita-heading-font);font-weight:var(--velocita-heading-weight);line-height:var(--velocita-heading-line-height);letter-spacing:var(--velocita-heading-letter-spacing);text-transform:var(--velocita-heading-text-transform);color:var(--velocita-heading-color);}';
	foreach ( array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ) as $tag ) {
		$css .= $tag . '{font-size:var(--velocita-' . $tag . '-size);}';
	}
	$css .= 'a{color:var(--velocita-link-color);text-decoration:var(--velocita-link-decoration);font-weight:var(--velocita-link-weight);}';
	$css .= 'a:hover{color:var(--velocita-link-hover-color);}';
	$css .= '.vb-type-button a{background-color:var(--velocita-button-background);color:var(--velocita-button-color);font-size:var(--velocita-button-size);font-weight:var(--velocita-button-weight);padding:var(--velocita-button-padding-y) var(--velocita-button-padding-x);border-radius:var(--velocita-button-radius);display:inline-block;text-decoration:none;}';
	$css .= '.vb-type-button a:hover{background-color:var(--velocita-button-hover-background);color:var(--velocita-button-hover-color);}';

	// P1-07: custom uploaded fonts.
	if ( ! empty( $design['customFonts'] ) ) {
		foreach ( $design['customFonts'] as $font ) {
			$family = preg_replace( '/[^a-zA-Z0-9 _-]/', '', (string) ( $font['family'] ?? '' ) );
			if ( '' === $family ) {
				continue;
			}
			foreach ( (array) ( $font['faces'] ?? array() ) as $face ) {
				$url = esc_url_raw( $face['url'] ?? '' );
				if ( '' === $url ) {
					continue;
				}
				$format = sanitize_key( $face['format'] ?? 'woff2' );
				if ( ! in_array( $format, array( 'woff2', 'woff', 'truetype', 'opentype' ), true ) ) {
					$format = 'woff2';
				}
				$weight = preg_replace( '/[^0-9a-zA-Z ]/', '', (string) ( $face['weight'] ?? '400' ) );
				$style  = ( $face['style'] ?? 'normal' ) === 'italic' ? 'italic' : 'normal';
				$css .= "@font-face{font-family:'" . $family . "';src:url('" . $url . "') format('" . $format . "');font-weight:" . ( $weight ?: '400' ) . ';font-style:' . $style . ';font-display:swap;}';
			}
		}
	}

	return $css;
}

