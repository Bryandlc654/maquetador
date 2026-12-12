<?php
/**
 * Velocita Builder - core/element-index
 *
 * Indice cacheado de formularios y loops para los endpoints publicos.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const VELOCITA_ELEMENT_INDEX_OPTION  = 'velocita_element_index';

const VELOCITA_ELEMENT_INDEX_VERSION = 1;

/** Tipos de elemento indexados. */
function velocita_builder_indexed_element_types() {
	return array( 'form', 'loop_grid' );
}

/** Fuentes publicadas: post type => meta key con los elementos. */
function velocita_builder_element_index_sources() {
	return array(
		'page'                   => '_velocita_elements_json',
		'post'                   => '_velocita_elements_json',
		'velocita_layout'        => '_velocita_elements_json',
		'velocita_popup'         => '_velocita_elements_json',
		'velocita_template'      => '_velocita_elements_json',
		'velocita_loop_item'     => '_velocita_elements_json',
		'velocita_component'     => '_velocita_elements_json',
		'velocita_global'        => '_velocita_global_element',
	);
}

function velocita_builder_collect_indexed_elements( $elements, $post_id, $meta_key, &$index ) {
	if ( ! is_array( $elements ) ) {
		return;
	}
	if ( isset( $elements['type'] ) && ! isset( $elements[0] ) ) {
		$elements = array( $elements ); // widget global: un solo elemento
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		$type = isset( $el['type'] ) ? (string) $el['type'] : '';
		if ( isset( $el['id'] ) && in_array( $type, velocita_builder_indexed_element_types(), true ) ) {
			// Formularios se buscan por id literal; loops por id saneado (data-loop-id).
			$key = 'loop_grid' === $type ? sanitize_key( (string) $el['id'] ) : (string) $el['id'];
			if ( '' !== $key && ! isset( $index[ $type ][ $key ] ) ) {
				$index[ $type ][ $key ] = array( (int) $post_id, $meta_key );
			}
		}
		if ( ! empty( $el['children'] ) ) {
			velocita_builder_collect_indexed_elements( $el['children'], $post_id, $meta_key, $index );
		}
	}
}

function velocita_builder_rebuild_element_index() {
	$index = array( 'v' => VELOCITA_ELEMENT_INDEX_VERSION, 'form' => array(), 'loop_grid' => array() );
	foreach ( velocita_builder_element_index_sources() as $post_type => $meta_key ) {
		$paged = 1;
		do {
			$ids = get_posts( array(
				'post_type'        => $post_type,
				'post_status'      => 'publish',
				'posts_per_page'   => 200,
				'paged'            => $paged,
				'fields'           => 'ids',
				'meta_key'         => $meta_key,
				'orderby'          => 'ID',
				'order'            => 'ASC',
				'no_found_rows'    => true,
				'suppress_filters' => true,
			) );
			foreach ( $ids as $id ) {
				$raw = (string) get_post_meta( $id, $meta_key, true );
				// Descarte barato antes de decodificar el JSON.
				if ( false === strpos( $raw, '"form"' ) && false === strpos( $raw, '"loop_grid"' ) ) {
					continue;
				}
				velocita_builder_collect_indexed_elements( velocita_builder_decode_json_value( $raw ), $id, $meta_key, $index );
			}
			$paged++;
		} while ( count( $ids ) === 200 && $paged <= 50 );
	}
	update_option( VELOCITA_ELEMENT_INDEX_OPTION, $index, false );
	return $index;
}

function velocita_builder_get_element_index() {
	if ( isset( $GLOBALS['velocita_element_index'] ) ) {
		return $GLOBALS['velocita_element_index'];
	}
	$index = get_option( VELOCITA_ELEMENT_INDEX_OPTION );
	if ( ! is_array( $index ) || ( $index['v'] ?? 0 ) !== VELOCITA_ELEMENT_INDEX_VERSION ) {
		$index = velocita_builder_rebuild_element_index();
	}
	$GLOBALS['velocita_element_index'] = $index;
	return $index;
}

function velocita_builder_invalidate_element_index() {
	unset( $GLOBALS['velocita_element_index'] );
	delete_option( VELOCITA_ELEMENT_INDEX_OPTION );
}

/**
 * Recuento de elementos de un post sin decodificar el JSON en cada listado.
 *
 * `_velocita_element_count` se mantiene al guardar/restaurar elementos (misma
 * familia de hooks que invalida el indice). En contenido antiguo se calcula una
 * sola vez y queda cacheado en post meta.
 */
function velocita_builder_get_element_count_for_post( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return 0;
	}
	$stored = get_post_meta( $post_id, '_velocita_element_count', true );
	if ( is_numeric( $stored ) ) {
		return max( 0, (int) $stored );
	}
	$raw = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $raw ) ) {
		update_post_meta( $post_id, '_velocita_element_count', 0 );
		return 0;
	}
	$elements = velocita_builder_decode_json_value( $raw );
	$count    = is_array( $elements ) ? velocita_builder_count_elements( $elements ) : 0;
	update_post_meta( $post_id, '_velocita_element_count', $count );
	return $count;
}

function velocita_builder_maybe_update_element_count( $meta_id, $object_id, $meta_key, $meta_value ) {
	if ( '_velocita_elements_json' !== $meta_key ) {
		return;
	}
	$elements = velocita_builder_decode_json_value( $meta_value );
	$count    = is_array( $elements ) ? velocita_builder_count_elements( $elements ) : 0;
	update_post_meta( (int) $object_id, '_velocita_element_count', $count );
}

add_action( 'added_post_meta', 'velocita_builder_maybe_update_element_count', 10, 4 );
add_action( 'updated_post_meta', 'velocita_builder_maybe_update_element_count', 10, 4 );

function velocita_builder_maybe_delete_element_count( $meta_id, $object_id, $meta_key ) {
	if ( '_velocita_elements_json' === $meta_key ) {
		delete_post_meta( (int) $object_id, '_velocita_element_count' );
	}
}

add_action( 'deleted_post_meta', 'velocita_builder_maybe_delete_element_count', 10, 3 );

/**
 * Devuelve el elemento indexado (array completo) o null. Comprueba que el
 * post siga publicado y que el elemento siga ahi; si el indice estaba
 * desactualizado se reconstruye una sola vez.
 */
function velocita_builder_find_indexed_element( $type, $key ) {
	if ( '' === (string) $key || ! in_array( $type, velocita_builder_indexed_element_types(), true ) ) {
		return null;
	}
	for ( $attempt = 0; $attempt < 2; $attempt++ ) {
		$index = velocita_builder_get_element_index();
		if ( empty( $index[ $type ][ $key ] ) ) {
			return null; // Indice completo: si no esta, no existe en contenido publicado.
		}
		list( $post_id, $meta_key ) = $index[ $type ][ $key ];
		if ( 'publish' === get_post_status( $post_id ) ) {
			$elements = velocita_builder_decode_json_value( (string) get_post_meta( $post_id, $meta_key, true ) );
			if ( isset( $elements['type'] ) && ! isset( $elements[0] ) ) {
				$elements = array( $elements );
			}
			$found = velocita_builder_find_element_by_index_key( $elements, $type, $key );
			if ( $found ) {
				return $found;
			}
		}
		velocita_builder_invalidate_element_index(); // Indice obsoleto: reconstruir y reintentar.
	}
	return null;
}

function velocita_builder_find_element_by_index_key( $elements, $type, $key ) {
	foreach ( (array) $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( isset( $el['id'], $el['type'] ) && $type === $el['type'] ) {
			$el_key = 'loop_grid' === $type ? sanitize_key( (string) $el['id'] ) : (string) $el['id'];
			if ( $el_key === $key ) {
				return $el;
			}
		}
		if ( ! empty( $el['children'] ) ) {
			$found = velocita_builder_find_element_by_index_key( $el['children'], $type, $key );
			if ( $found ) {
				return $found;
			}
		}
	}
	return null;
}

/* Invalidacion: cualquier cambio en el contenido del builder o en el estado
   de un post que lo contenga. Reconstruir es barato y solo ocurre tras editar. */
function velocita_builder_maybe_invalidate_index_on_meta( $meta_id, $object_id, $meta_key ) {
	if ( in_array( $meta_key, array( '_velocita_elements_json', '_velocita_global_element' ), true ) ) {
		velocita_builder_invalidate_element_index();
	}
}

add_action( 'added_post_meta', 'velocita_builder_maybe_invalidate_index_on_meta', 10, 3 );

add_action( 'updated_post_meta', 'velocita_builder_maybe_invalidate_index_on_meta', 10, 3 );

add_action( 'deleted_post_meta', 'velocita_builder_maybe_invalidate_index_on_meta', 10, 3 );

function velocita_builder_maybe_invalidate_index_on_status( $new_status, $old_status, $post ) {
	if ( $new_status !== $old_status && $post instanceof WP_Post && isset( velocita_builder_element_index_sources()[ $post->post_type ] ) ) {
		velocita_builder_invalidate_element_index();
	}
}

add_action( 'transition_post_status', 'velocita_builder_maybe_invalidate_index_on_status', 10, 3 );

function velocita_builder_maybe_invalidate_index_on_delete( $post_id ) {
	$type = get_post_type( $post_id );
	if ( $type && isset( velocita_builder_element_index_sources()[ $type ] ) ) {
		velocita_builder_invalidate_element_index();
	}
}

add_action( 'deleted_post', 'velocita_builder_maybe_invalidate_index_on_delete' );
