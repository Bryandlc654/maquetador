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
 * Contrato del summary de paginas que viaja en velocita_wp_config.
 *
 * El editor pide el detalle bajo demanda; este whitelist evita que un cambio
 * futuro vuelva a colar `elements`, SEO, CSS/JS o cualquier campo pesado en el
 * payload inicial.
 */
function velocita_builder_page_summary_keys() {
	return array(
		'id',
		'title',
		'slug',
		'status',
		'type',
		'permalink',
		'modified',
		'elementCount',
		'template_type',
		'popup_enabled',
	);
}

function velocita_builder_filter_page_summary( array $page ) {
	return array_intersect_key( $page, array_flip( velocita_builder_page_summary_keys() ) );
}

/**
 * Meta imprescindible para construir el summary sin cargar el JSON de
 * elementos. `_velocita_ab_variant_of` se incluye para que el indice inverso
 * de A/B quede disponible si algun filtro lo consulta.
 */
function velocita_builder_summary_meta_keys() {
	return array(
		'_velocita_element_count',
		'_velocita_template_type',
		'_velocita_popup_enabled',
		'_velocita_ab_variant_of',
	);
}

/**
 * Convierte filas de `$wpdb->postmeta` en un mapa post_id => meta_key => value,
 * descartando cualquier clave que no pertenezca al summary. Funcion pura para
 * poder probarla sin WordPress.
 */
function velocita_builder_build_summary_meta_map( $rows ) {
	$allowed = array_flip( velocita_builder_summary_meta_keys() );
	$map     = array();

	if ( ! is_array( $rows ) ) {
		return $map;
	}

	foreach ( $rows as $row ) {
		if ( is_object( $row ) ) {
			$row = (array) $row;
		}
		if ( ! is_array( $row ) ) {
			continue;
		}

		$post_id = isset( $row['post_id'] ) ? (int) $row['post_id'] : 0;
		$key     = isset( $row['meta_key'] ) ? (string) $row['meta_key'] : '';
		if ( $post_id <= 0 || '' === $key || ! isset( $allowed[ $key ] ) ) {
			continue;
		}

		$map[ $post_id ][ $key ] = isset( $row['meta_value'] ) ? $row['meta_value'] : '';
	}

	return $map;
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

/**
 * Decodifica el payload de elementos que llega por AJAX/REST.
 *
 * Devuelve null cuando el JSON es invalido, esta vacio o no es una lista.
 * A diferencia de velocita_builder_decode_json_value(), no convierte errores
 * en []: un guardado corrupto debe rechazarse, no vaciar la pagina.
 *
 * @param mixed $raw JSON string o array ya decodificado.
 * @return array|null
 */
function velocita_builder_decode_elements_payload( $raw ) {
	if ( is_string( $raw ) ) {
		if ( '' === trim( $raw ) ) {
			return null;
		}
		$raw = json_decode( $raw, true );
		if ( JSON_ERROR_NONE !== json_last_error() ) {
			return null;
		}
	}
	if ( ! is_array( $raw ) ) {
		return null;
	}
	// Los elementos son una lista; un objeto JSON no es un arbol valido.
	if ( array() !== $raw && array_keys( $raw ) !== range( 0, count( $raw ) - 1 ) ) {
		return null;
	}
	return $raw;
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
