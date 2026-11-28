<?php
/**
 * Velocita Builder - variables
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   P0-05 GLOBAL VARIABLES (--vb-*)
   ========================================================================== */

function velocita_builder_variable_types() {
	return array( 'color', 'font', 'spacing', 'radius', 'shadow' );
}

function velocita_builder_sanitize_variable_id( $value ) {
	$value = strtolower( (string) $value );
	$value = preg_replace( '/[^a-z0-9-]+/', '-', $value );
	return substr( trim( (string) $value, '-' ), 0, 60 );
}

function velocita_builder_sanitize_variable_value( $type, $value ) {
	$value = str_replace( array( '<', '>', '{', '}', ';' ), '', (string) $value );
	$value = trim( $value );
	$value = substr( $value, 0, 240 );
	if ( $value === '' ) {
		return '';
	}

	if ( 'color' === $type ) {
		if ( preg_match( '/^#([0-9a-fA-F]{3,8})$/', $value ) ) {
			return $value;
		}
		if ( preg_match( '/^(rgb|rgba|hsl|hsla)\([^\)]*\)$/i', $value ) ) {
			return $value;
		}
		if ( preg_match( '/^var\(--[a-z0-9-]+\)$/i', $value ) ) {
			return $value;
		}
		$lower = strtolower( $value );
		return ( 'transparent' === $lower || 'currentcolor' === $lower ) ? $lower : '';
	}

	if ( 'font' === $type ) {
		return $value;
	}

	if ( 'spacing' === $type || 'radius' === $type ) {
		if ( preg_match( '/^-?\d*\.?\d+(px|rem|em|%|vw|vh|vmin|vmax|ch|ex|pt)?$/i', $value ) ) {
			return $value;
		}
		if ( preg_match( '/^(calc|min|max|clamp)\([^\)]*\)$/i', $value ) ) {
			return $value;
		}
		if ( preg_match( '/^var\(--[a-z0-9-]+\)$/i', $value ) ) {
			return $value;
		}
		return '';
	}

	return $value;
}

function velocita_builder_sanitize_variables( $input ) {
	$incoming  = is_array( $input ) ? $input : array();
	$variables = array();
	$seen      = array();
	$types     = velocita_builder_variable_types();

	foreach ( $incoming as $item ) {
		if ( ! is_array( $item ) ) {
			continue;
		}
		$type = isset( $item['type'] ) ? sanitize_key( $item['type'] ) : '';
		if ( ! in_array( $type, $types, true ) ) {
			continue;
		}
		$id   = velocita_builder_sanitize_variable_id( $item['id'] ?? '' );
		$name = isset( $item['name'] ) ? sanitize_text_field( $item['name'] ) : $id;
		if ( $id === '' ) {
			$id = velocita_builder_sanitize_variable_id( $name );
		}
		if ( $id === '' ) {
			continue;
		}
		while ( isset( $seen[ $id ] ) ) {
			$id .= '-2';
		}
		$value = velocita_builder_sanitize_variable_value( $type, $item['value'] ?? '' );
		if ( $value === '' ) {
			continue;
		}
		$seen[ $id ] = true;
		$variables[] = array(
			'id'    => $id,
			'name'  => $name !== '' ? substr( $name, 0, 80 ) : $id,
			'type'  => $type,
			'value' => $value,
		);
	}

	return $variables;
}

function velocita_builder_get_variables() {
	if ( isset( $GLOBALS['velocita_variables_cache'] ) ) {
		return $GLOBALS['velocita_variables_cache'];
	}

	$stored = get_option( 'velocita_variables', '' );
	if ( empty( $stored ) ) {
		$GLOBALS['velocita_variables_cache'] = array();
		return array();
	}

	$decoded = json_decode( $stored, true );
	$GLOBALS['velocita_variables_cache'] = velocita_builder_sanitize_variables( is_array( $decoded ) ? $decoded : array() );
	return $GLOBALS['velocita_variables_cache'];
}

/** Mapa CSS `--vb-{id}` => valor. */
function velocita_builder_variables_map() {
	$map = array();
	foreach ( velocita_builder_get_variables() as $variable ) {
		$map[ '--vb-' . $variable['id'] ] = $variable['value'];
	}
	return $map;
}

