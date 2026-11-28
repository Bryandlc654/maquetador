<?php
/**
 * Velocita Builder - global-classes
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   P0-04 GLOBAL CLASSES
   ========================================================================== */

/**
 * Propiedades que una clase global puede controlar. Debe coincidir con
 * CLASS_STYLE_KEYS de src/store/classesStore.ts.
 */
function velocita_builder_class_style_keys() {
	return array(
		'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
		'marginTop', 'marginBottom', 'marginLeft', 'marginRight',
		'textAlign', 'backgroundColor', 'textColor', 'borderRadius',
		'fontSize', 'fontWeight', 'borderWidth', 'borderColor', 'borderStyle',
		'maxWidth', 'fontFamily', 'lineHeight', 'letterSpacing', 'textTransform',
		'textDecoration', 'opacity', 'boxShadow', 'backgroundImage',
		'backgroundPosition', 'backgroundAttachment', 'backgroundRepeat',
		'backgroundSize', 'backgroundOverlay', 'borderRadiusTopLeft',
		'borderRadiusTopRight', 'borderRadiusBottomRight', 'borderRadiusBottomLeft',
		'textShadow', 'gap', 'width', 'height', 'minWidth', 'minHeight',
		'maxHeight', 'objectFit', 'aspectRatio',
	);
}

function velocita_builder_sanitize_class_id( $value ) {
	$value = strtolower( (string) $value );
	$value = preg_replace( '/[^a-z0-9-]+/', '-', $value );
	$value = trim( (string) $value, '-' );
	return substr( $value, 0, 60 );
}

function velocita_builder_sanitize_class_styles( $input ) {
	$allowed = array_flip( velocita_builder_class_style_keys() );
	$clean   = array();
	if ( ! is_array( $input ) ) {
		return $clean;
	}

	$enum_map = array(
		'textAlign'      => array( 'left', 'center', 'right', 'justify' ),
		'textTransform'  => array( 'none', 'uppercase', 'lowercase', 'capitalize' ),
		'textDecoration' => array( 'none', 'underline', 'line-through' ),
		'borderStyle'    => array( 'solid', 'dashed', 'dotted', 'none' ),
		'objectFit'      => array( 'cover', 'contain', 'fill', 'none', 'scale-down' ),
	);

	foreach ( $input as $key => $value ) {
		if ( ! isset( $allowed[ $key ] ) ) {
			continue;
		}
		if ( is_numeric( $value ) ) {
			$value = (string) $value;
		}
		if ( ! is_string( $value ) || $value === '' ) {
			continue;
		}

		if ( isset( $enum_map[ $key ] ) ) {
			if ( ! in_array( $value, $enum_map[ $key ], true ) ) {
				continue;
			}
		} elseif ( 'fontWeight' === $key ) {
			if ( ! preg_match( '/^[1-9]00$/', $value ) ) {
				continue;
			}
		} elseif ( 'opacity' === $key ) {
			if ( ! is_numeric( $value ) || (float) $value < 0 || (float) $value > 1 ) {
				continue;
			}
		} elseif ( 'backgroundImage' === $key ) {
			$is_gradient = ( strpos( $value, 'linear-gradient' ) === 0 || strpos( $value, 'radial-gradient' ) === 0 || strpos( $value, 'conic-gradient' ) === 0 || strpos( $value, 'repeating-' ) === 0 );
			if ( ! $is_gradient && ! preg_match( '#^https?://#i', $value ) ) {
				continue;
			}
		}

		$value = velocita_builder_css_value( $value );
		if ( $value === '' ) {
			continue;
		}
		$clean[ $key ] = substr( $value, 0, 240 );
	}

	return $clean;
}

function velocita_builder_sanitize_global_classes( $input ) {
	$incoming = is_array( $input ) ? $input : array();
	$classes  = array();
	$seen     = array();

	foreach ( $incoming as $item ) {
		if ( ! is_array( $item ) ) {
			continue;
		}
		$id   = velocita_builder_sanitize_class_id( $item['id'] ?? '' );
		$name = isset( $item['name'] ) ? sanitize_text_field( $item['name'] ) : $id;
		if ( $id === '' ) {
			$id = velocita_builder_sanitize_class_id( $name );
		}
		if ( $id === '' ) {
			continue;
		}
		while ( isset( $seen[ $id ] ) ) {
			$id .= '-2';
		}
		$seen[ $id ] = true;

		$responsive = is_array( $item['responsive'] ?? null ) ? $item['responsive'] : array();

		$classes[] = array(
			'id'         => $id,
			'name'       => $name !== '' ? substr( $name, 0, 80 ) : $id,
			'styles'     => velocita_builder_sanitize_class_styles( $item['styles'] ?? array() ),
			'hover'      => velocita_builder_sanitize_class_styles( $item['hover'] ?? array() ),
			'active'     => velocita_builder_sanitize_class_styles( $item['active'] ?? array() ),
			'focus'      => velocita_builder_sanitize_class_styles( $item['focus'] ?? array() ),
			'visited'    => velocita_builder_sanitize_class_styles( $item['visited'] ?? array() ),
			'checked'    => velocita_builder_sanitize_class_styles( $item['checked'] ?? array() ),
			'responsive' => array(
				'tablet' => velocita_builder_sanitize_class_styles( $responsive['tablet'] ?? array() ),
				'mobile' => velocita_builder_sanitize_class_styles( $responsive['mobile'] ?? array() ),
			),
		);
	}

	return $classes;
}

function velocita_builder_get_global_classes() {
	if ( isset( $GLOBALS['velocita_global_classes_cache'] ) ) {
		return $GLOBALS['velocita_global_classes_cache'];
	}

	$stored = get_option( 'velocita_global_classes', '' );
	if ( empty( $stored ) ) {
		$GLOBALS['velocita_global_classes_cache'] = array();
		return array();
	}

	$decoded = json_decode( $stored, true );
	$GLOBALS['velocita_global_classes_cache'] = velocita_builder_sanitize_global_classes( is_array( $decoded ) ? $decoded : array() );
	return $GLOBALS['velocita_global_classes_cache'];
}

/**
 * CSS de las clases globales. Se emite una sola vez por clase.
 */
function velocita_builder_class_typography_styles( $styles ) {
	$keys = array_flip(
		array( 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform', 'textDecoration', 'textColor', 'textShadow' )
	);
	return array_intersect_key( is_array( $styles ) ? $styles : array(), $keys );
}

/**
 * P1-09: selectores reales de un estado. Focus, visited y checked tambien
 * apuntan a controles internos para que funcionen en widgets compuestos.
 */
function velocita_builder_pseudo_state_selectors( $selector, $state ) {
	$state = ltrim( (string) $state, ':' );
	if ( '' === $state || 'normal' === $state ) {
		return array( $selector );
	}
	if ( 'hover' === $state ) {
		return array( $selector . ':hover' );
	}
	if ( 'active' === $state ) {
		return array( $selector . ':active' );
	}
	if ( 'focus' === $state ) {
		return array(
			$selector . ':focus',
			$selector . ':focus-visible',
			$selector . ':focus-within',
			$selector . ' a:focus',
			$selector . ' button:focus',
			$selector . ' input:focus',
			$selector . ' textarea:focus',
			$selector . ' select:focus',
		);
	}
	if ( 'visited' === $state ) {
		return array( $selector . ':visited', $selector . ' a:visited' );
	}
	if ( 'checked' === $state ) {
		return array(
			$selector . ':checked',
			$selector . ' input:checked',
			$selector . ' input:checked + label',
			$selector . ' label:has(> input:checked)',
		);
	}
	return array( $selector . ':' . sanitize_html_class( $state ) );
}

/**
 * Reglas de una clase: caja en el elemento + tipografia tambien en tags
 * internos (h1-h6, p, a...) para poder ganar al Theme Style.
 */
function velocita_builder_class_css_rules( $selector, $styles, $state = '' ) {
	if ( ! is_array( $styles ) || empty( $styles ) ) {
		return '';
	}
	$selectors = velocita_builder_pseudo_state_selectors( $selector, $state );
	$out       = '';

	$base = velocita_builder_style_to_css( $styles );
	if ( $base !== '' ) {
		$out .= implode( ',', $selectors ) . '{' . $base . '}' . "\n";
	}

	$typo = velocita_builder_style_to_css( velocita_builder_class_typography_styles( $styles ) );
	if ( $typo !== '' ) {
		$tags = array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'a', 'span', 'blockquote' );
		$descendant_selectors = array();
		foreach ( $selectors as $state_selector ) {
			foreach ( $tags as $tag ) {
				$descendant_selectors[] = $state_selector . ' ' . $tag;
			}
		}
		$out .= implode( ',', $descendant_selectors ) . '{' . $typo . '}' . "\n";
	}

	return $out;
}

function velocita_builder_global_classes_css() {
	if ( isset( $GLOBALS['velocita_global_classes_css_cache'] ) ) {
		return $GLOBALS['velocita_global_classes_css_cache'];
	}

	$classes = velocita_builder_get_global_classes();
	$bps     = velocita_get_breakpoint_widths();
	$tw      = isset( $bps['tablet'] ) ? intval( $bps['tablet'] ) : 1024;
	$mw      = isset( $bps['mobile'] ) ? intval( $bps['mobile'] ) : 768;
	$out     = '';

	foreach ( $classes as $class ) {
		$selector = '.vb-class-' . $class['id'];

		$out .= velocita_builder_class_css_rules( $selector, $class['styles'] );
		$out .= velocita_builder_class_css_rules( $selector, $class['hover'], ':hover' );
		$out .= velocita_builder_class_css_rules( $selector, $class['active'], ':active' );
		$out .= velocita_builder_class_css_rules( $selector, $class['focus'] ?? array(), ':focus' );
		$out .= velocita_builder_class_css_rules( $selector, $class['visited'] ?? array(), ':visited' );
		$out .= velocita_builder_class_css_rules( $selector, $class['checked'] ?? array(), ':checked' );

		$tablet = velocita_builder_class_css_rules( $selector, $class['responsive']['tablet'] );
		if ( $tablet !== '' ) {
			$out .= '@media(max-width:' . $tw . 'px){' . $tablet . '}' . "\n";
		}

		$mobile = velocita_builder_class_css_rules( $selector, $class['responsive']['mobile'] );
		if ( $mobile !== '' ) {
			$out .= '@media(max-width:' . $mw . 'px){' . $mobile . '}' . "\n";
		}
	}

	$GLOBALS['velocita_global_classes_css_cache'] = $out;
	return $out;
}

/**
 * Propiedades controladas por las clases asignadas (globales + local).
 */
function velocita_builder_class_controlled_keys( $style ) {
	$keys = array();
	if ( ! is_array( $style ) ) {
		return $keys;
	}

	$assigned = isset( $style['classes'] ) && is_array( $style['classes'] ) ? $style['classes'] : array();
	foreach ( $assigned as $class_id ) {
		$class_id = velocita_builder_sanitize_class_id( $class_id );
		foreach ( velocita_builder_get_global_classes() as $class ) {
			if ( $class['id'] !== $class_id ) {
				continue;
			}
			foreach ( array_keys( $class['styles'] ) as $key ) {
				$keys[ $key ] = true;
			}
		}
	}

	if ( ! empty( $style['localClass']['styles'] ) && is_array( $style['localClass']['styles'] ) ) {
		foreach ( array_keys( $style['localClass']['styles'] ) as $key ) {
			$keys[ $key ] = true;
		}
	}

	return $keys;
}

/**
 * Devuelve el estilo que debe emitirse para un elemento, omitiendo las
 * propiedades que controla una clase salvo que existan sobrescrituras locales.
 */
function velocita_builder_filtered_element_style( $style ) {
	if ( ! is_array( $style ) ) {
		return array();
	}

	$controlled = velocita_builder_class_controlled_keys( $style );
	if ( empty( $controlled ) ) {
		return $style;
	}

	$overrides = isset( $style['localOverrides'] ) && is_array( $style['localOverrides'] )
		? array_flip( array_map( 'strval', $style['localOverrides'] ) )
		: array();

	$filtered = $style;
	foreach ( array_keys( $controlled ) as $key ) {
		if ( isset( $overrides[ $key ] ) ) {
			continue;
		}
		unset( $filtered[ $key ] );
	}

	return $filtered;
}

/**
 * Estilos resueltos de las clases asignadas (para descendientes internos como
 * el <a> de un boton, donde la clase del wrapper no se hereda).
 */
function velocita_builder_merged_class_styles( $style ) {
	$merged = array();
	if ( ! is_array( $style ) ) {
		return $merged;
	}

	$assigned = isset( $style['classes'] ) && is_array( $style['classes'] ) ? $style['classes'] : array();
	$assigned = array_flip( array_map( 'velocita_builder_sanitize_class_id', $assigned ) );
	// Se respeta el orden del manager (prioridad), no el orden del elemento.
	foreach ( velocita_builder_get_global_classes() as $class ) {
		if ( isset( $assigned[ $class['id'] ] ) ) {
			$merged = array_merge( $merged, $class['styles'] );
		}
	}

	if ( ! empty( $style['localClass']['styles'] ) && is_array( $style['localClass']['styles'] ) ) {
		$merged = array_merge( $merged, velocita_builder_sanitize_class_styles( $style['localClass']['styles'] ) );
	}

	return $merged;
}

/**
 * Estilo interno (clases + estilo local filtrado). Las sobrescrituras locales
 * se aplican despues para mantener la prioridad.
 */
function velocita_builder_inner_element_style( $style ) {
	return array_merge(
		velocita_builder_merged_class_styles( $style ),
		velocita_builder_filtered_element_style( $style )
	);
}

function velocita_builder_sanitize_class_ids( $ids ) {
	if ( ! is_array( $ids ) ) {
		return array();
	}
	$clean = array();
	foreach ( $ids as $id ) {
		$id = velocita_builder_sanitize_class_id( $id );
		if ( $id !== '' && ! in_array( $id, $clean, true ) ) {
			$clean[] = $id;
		}
	}
	return $clean;
}

/**
 * Regenera el CSS cacheado de las paginas que tengan elementos, para que el
 * filtrado por clases (prioridad) quede consistente tras editar clases.
 */
function velocita_builder_regenerate_all_css() {
	$ids = get_posts(
		array(
			'post_type'        => array( 'page', 'post', 'velocita_layout' ),
			'post_status'      => 'any',
			'numberposts'      => 200,
			'fields'           => 'ids',
			'meta_key'         => '_velocita_elements_json',
			'suppress_filters' => true,
		)
	);

	foreach ( $ids as $post_id ) {
		$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
		if ( empty( $elements_json ) ) {
			continue;
		}
		$elements = velocita_builder_decode_json_value( $elements_json );
		if ( is_array( $elements ) && ! empty( $elements ) ) {
			velocita_builder_save_css_file( $post_id, $elements );
		}
	}
}

