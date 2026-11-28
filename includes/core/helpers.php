<?php
/**
 * Velocita Builder - core/helpers
 *
 * Utilidades compartidas: JSON guardado y busqueda en arboles de elementos.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Helper: find element by ID in tree
function velocita_builder_find_element( $elements, $id ) {
	foreach ( $elements as $el ) {
		if ( isset( $el['id'] ) && $el['id'] === $id ) return $el;
		if ( ! empty( $el['children'] ) ) { $found = velocita_builder_find_element( $el['children'], $id ); if ( $found ) return $found; }
	}
	return null;
}

/**
 * Decodes a JSON value stored in post meta. WordPress returns meta already
 * unslashed, but JSON unicode escapes (e.g. \u00ed) must survive until
 * json_decode. Try the raw value first and fall back to unslashing.
 */
function velocita_builder_decode_json_value( $raw ) {
	if ( is_array( $raw ) ) {
		return $raw;
	}
	$raw = (string) $raw;
	if ( '' === trim( $raw ) ) {
		return array();
	}
	$decoded = json_decode( $raw, true );
	if ( is_array( $decoded ) ) {
		return $decoded;
	}
	// Fallback para valores guardados con barras de mas (doble slash).
	// Nunca volver a llamar a esta funcion con el mismo valor: recursion infinita.
	$unslashed = wp_unslash( $raw );
	if ( $unslashed !== $raw ) {
		$decoded = json_decode( $unslashed, true );
		if ( is_array( $decoded ) ) {
			return $decoded;
		}
	}
	return array();
}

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
