<?php
/**
 * Velocita Builder - render/element-extras
 *
 * Atributos personalizados, interacciones y efectos de movimiento de cada elemento.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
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
	// "CSS ID" del inspector (Avanzado): el editor lo aplicaba pero el
	// frontend no, asi que las anclas (#precios) no funcionaban publicadas.
	$css_id = isset( $el['style']['cssId'] ) ? preg_replace( '/[^a-zA-Z0-9_-]/', '', (string) $el['style']['cssId'] ) : '';
	if ( '' !== $css_id && ! preg_match( '/^\s*<[a-z0-9]+\b[^>]*\sid=/i', $html ) ) {
		$html = velocita_builder_inject_html_attributes( $html, ' id="' . esc_attr( $css_id ) . '"' );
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
