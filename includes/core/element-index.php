<?php
/**
 * Velocity Builder - core/element-index
 *
 * Indice cacheado de formularios y loops para los endpoints publicos.
 *
 * Escalabilidad (2.4): ninguna peticion publica reconstruye el indice en
 * linea. Si falta o esta obsoleto se sirve un indice vacio valido y se
 * programa una reconstruccion por lotes en segundo plano protegida por un
 * lock atomico. Al guardar contenido el indice se actualiza de forma
 * incremental (solo las entradas de ese post).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const VELOCITY_ELEMENT_INDEX_OPTION   = 'velocita_element_index';

const VELOCITY_ELEMENT_INDEX_VERSION  = 1;

const VELOCITY_ELEMENT_INDEX_LOCK     = 'velocita_element_index_lock';

const VELOCITY_ELEMENT_INDEX_STATE    = 'velocita_element_index_rebuild_state';

const VELOCITY_ELEMENT_INDEX_EVENT    = 'velocita_builder_rebuild_element_index_event';

/** Un lock mas antiguo que esto se considera abandonado (segundos). */
const VELOCITY_ELEMENT_INDEX_LOCK_TTL = 900;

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

/** Indice vacio con la forma valida que esperan los consumidores. */
function velocita_builder_empty_element_index() {
	return array(
		'v'         => VELOCITY_ELEMENT_INDEX_VERSION,
		'form'      => array(),
		'loop_grid' => array(),
	);
}

/**
 * Normaliza un indice leido de la option. Devuelve null si no existe o si la
 * version no coincide (equivale a "hay que reconstruir").
 */
function velocita_builder_normalize_element_index( $index ) {
	if ( ! is_array( $index ) || ( isset( $index['v'] ) ? (int) $index['v'] : 0 ) !== VELOCITY_ELEMENT_INDEX_VERSION ) {
		return null;
	}
	$index['form']      = isset( $index['form'] ) && is_array( $index['form'] ) ? $index['form'] : array();
	$index['loop_grid'] = isset( $index['loop_grid'] ) && is_array( $index['loop_grid'] ) ? $index['loop_grid'] : array();
	return $index;
}

/**
 * Meta key que corresponde al post type del post, o '' si no es una fuente
 * indexada.
 */
function velocita_builder_element_index_source_meta_key( $post_id ) {
	$sources   = velocita_builder_element_index_sources();
	$post_type = get_post_type( $post_id );
	return ( $post_type && isset( $sources[ $post_type ] ) ) ? $sources[ $post_type ] : '';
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

/* -------------------------------------------------------------------------
   Contexto: cuando se puede reconstruir en linea
   ------------------------------------------------------------------------- */

/**
 * Solo administracion, CLI y cron pueden pagar una reconstruccion sincrona.
 * Una peticion anonima del frontend (incluido REST publico) nunca lo hace:
 * el filtro permite a los tests simular ese contexto.
 */
function velocita_builder_element_index_allow_sync_rebuild() {
	$allow = false;
	if ( defined( 'WP_CLI' ) && WP_CLI ) {
		$allow = true;
	} elseif ( function_exists( 'wp_doing_cron' ) && wp_doing_cron() ) {
		$allow = true;
	} elseif ( function_exists( 'is_admin' ) && is_admin() ) {
		$allow = true;
	}
	return (bool) apply_filters( 'velocita_builder_element_index_allow_sync_rebuild', $allow );
}

/* -------------------------------------------------------------------------
   Lock y programacion del evento
   ------------------------------------------------------------------------- */

/**
 * Lock atomico con add_option(): solo un proceso puede crearlo. Un lock mas
 * antiguo que VELOCITY_ELEMENT_INDEX_LOCK_TTL se reemplaza para no bloquear
 * el sitio si un proceso murio a medias.
 */
function velocita_builder_acquire_element_index_lock() {
	$locked_at = time();
	if ( add_option( VELOCITY_ELEMENT_INDEX_LOCK, $locked_at, '', false ) ) {
		return true;
	}
	$existing = (int) get_option( VELOCITY_ELEMENT_INDEX_LOCK, 0 );
	if ( $existing > 0 && ( $locked_at - $existing ) < VELOCITY_ELEMENT_INDEX_LOCK_TTL ) {
		return false;
	}
	update_option( VELOCITY_ELEMENT_INDEX_LOCK, $locked_at, false );
	return true;
}

function velocita_builder_release_element_index_lock() {
	delete_option( VELOCITY_ELEMENT_INDEX_LOCK );
}

/**
 * Programa una reconstruccion en segundo plano si no hay una pendiente ni un
 * lock vigente. Devuelve true solo si programo el evento.
 */
function velocita_builder_schedule_element_index_rebuild() {
	if ( wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ) ) {
		return false;
	}
	if ( ! velocita_builder_acquire_element_index_lock() ) {
		return false;
	}
	$scheduled = wp_schedule_single_event( time() + 1, VELOCITY_ELEMENT_INDEX_EVENT );
	if ( false === $scheduled || is_wp_error( $scheduled ) ) {
		velocita_builder_release_element_index_lock();
		return false;
	}
	return true;
}

/**
 * Estado del indice para `wp velocity index status` y tests. Solo lectura.
 *
 * @return array
 */
function velocita_builder_element_index_status() {
	$raw   = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
	$index = velocita_builder_normalize_element_index( $raw );
	$lock  = (int) get_option( VELOCITY_ELEMENT_INDEX_LOCK, 0 );
	$now   = time();

	return array(
		'exists'       => null !== $index,
		'version'      => is_array( $raw ) && isset( $raw['v'] ) ? (int) $raw['v'] : 0,
		'form'         => null !== $index ? count( $index['form'] ) : 0,
		'loop_grid'    => null !== $index ? count( $index['loop_grid'] ) : 0,
		'scheduled'    => (bool) wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ),
		'rebuilding'   => is_array( get_option( VELOCITY_ELEMENT_INDEX_STATE ) ),
		'locked'       => $lock > 0,
		'lock_age'     => $lock > 0 ? max( 0, $now - $lock ) : 0,
		'lock_stale'   => $lock > 0 && ( $now - $lock ) >= VELOCITY_ELEMENT_INDEX_LOCK_TTL,
		'lock_ttl'     => VELOCITY_ELEMENT_INDEX_LOCK_TTL,
	);
}

/* -------------------------------------------------------------------------
   Reconstruccion por lotes
   ------------------------------------------------------------------------- */

/**
 * Procesa un tramo de la reconstruccion y devuelve el estado parcial.
 *
 * @param array|null $state       Estado de una llamada anterior (opcional).
 * @param int        $max_batches Maximo de lotes de 200 posts en esta llamada.
 * @param int        $time_limit  Segundos maximos de trabajo.
 * @return array{done:bool,state:array,index:array,processed:int}
 */
function velocita_builder_rebuild_element_index_step( $state = null, $max_batches = 8, $time_limit = 15 ) {
	$sources     = velocita_builder_element_index_sources();
	$source_keys = array_keys( $sources );
	$max_batches = max( 1, (int) $max_batches );
	$time_limit  = max( 1, (int) $time_limit );

	if ( ! is_array( $state ) || ! isset( $state['index'] ) || ! is_array( $state['index'] ) ) {
		$state = array(
			'source_pos' => 0,
			'paged'      => 1,
			'index'      => velocita_builder_empty_element_index(),
			'processed'  => 0,
		);
	} else {
		$normalized = velocita_builder_normalize_element_index( $state['index'] );
		if ( null === $normalized ) {
			$state['source_pos'] = 0;
			$state['paged']      = 1;
			$state['index']      = velocita_builder_empty_element_index();
			$state['processed']  = 0;
		} else {
			$state['index'] = $normalized;
		}
	}

	$start   = microtime( true );
	$batches = 0;

	while ( $state['source_pos'] < count( $source_keys ) ) {
		if ( $batches >= $max_batches || ( microtime( true ) - $start ) >= $time_limit ) {
			break;
		}
		$post_type = $source_keys[ $state['source_pos'] ];
		$meta_key  = $sources[ $post_type ];
		$ids       = get_posts( array(
			'post_type'        => $post_type,
			'post_status'      => 'publish',
			'posts_per_page'   => 200,
			'paged'            => (int) $state['paged'],
			'fields'           => 'ids',
			'meta_key'         => $meta_key,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'no_found_rows'    => true,
			'suppress_filters' => true,
			'cache_results'    => false,
		) );

		foreach ( $ids as $id ) {
			$raw = (string) get_post_meta( $id, $meta_key, true );
			// Descarte barato antes de decodificar el JSON.
			if ( false === strpos( $raw, '"form"' ) && false === strpos( $raw, '"loop_grid"' ) ) {
				$state['processed']++;
				continue;
			}
			velocita_builder_collect_indexed_elements(
				velocita_builder_decode_json_value( $raw ),
				$id,
				$meta_key,
				$state['index']
			);
			$state['processed']++;
		}

		$batches++;
		if ( count( $ids ) === 200 && (int) $state['paged'] < 500 ) {
			$state['paged']++;
		} else {
			$state['source_pos']++;
			$state['paged'] = 1;
		}
	}

	return array(
		'done'      => $state['source_pos'] >= count( $source_keys ),
		'state'     => $state,
		'index'     => $state['index'],
		'processed' => (int) $state['processed'],
	);
}

/**
 * Reconstruccion completa (administracion, CLI, upgrade). Se mantiene para
 * usos explicitos; el frontend publico no la llama nunca.
 */
function velocita_builder_rebuild_element_index() {
	$state = get_option( VELOCITY_ELEMENT_INDEX_STATE );
	$state = is_array( $state ) ? $state : null;
	$index = velocita_builder_empty_element_index();
	$done  = false;

	for ( $guard = 0; $guard < 500; $guard++ ) {
		$step  = velocita_builder_rebuild_element_index_step( $state, 50, 20 );
		$state = $step['state'];
		$index = $step['index'];
		if ( $step['done'] ) {
			$done = true;
			break;
		}
	}

	update_option( VELOCITY_ELEMENT_INDEX_OPTION, $index, false );
	unset( $GLOBALS['velocita_element_index'] );

	if ( $done ) {
		delete_option( VELOCITY_ELEMENT_INDEX_STATE );
	} else {
		// Contenido enorme: guardar lo hecho y dejar que el evento termine.
		update_option( VELOCITY_ELEMENT_INDEX_STATE, $state, false );
		velocita_builder_schedule_element_index_rebuild();
	}

	return $index;
}

/**
 * Handler del evento programado: procesa lotes, guarda progreso, se
 * reprograma si queda trabajo y libera el lock al terminar.
 */
function velocita_builder_run_element_index_rebuild_event() {
	$state = get_option( VELOCITY_ELEMENT_INDEX_STATE );
	$step  = velocita_builder_rebuild_element_index_step( is_array( $state ) ? $state : null, 8, 15 );

	if ( $step['done'] ) {
		update_option( VELOCITY_ELEMENT_INDEX_OPTION, $step['index'], false );
		delete_option( VELOCITY_ELEMENT_INDEX_STATE );
		velocita_builder_release_element_index_lock();
		unset( $GLOBALS['velocita_element_index'] );
		return;
	}

	// Guardar progreso y mantener el lock fresco para que no expire.
	update_option( VELOCITY_ELEMENT_INDEX_STATE, $step['state'], false );
	update_option( VELOCITY_ELEMENT_INDEX_LOCK, time(), false );
	if ( ! wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ) ) {
		wp_schedule_single_event( time() + 1, VELOCITY_ELEMENT_INDEX_EVENT );
	}
}

add_action( VELOCITY_ELEMENT_INDEX_EVENT, 'velocita_builder_run_element_index_rebuild_event' );

/* -------------------------------------------------------------------------
   Lectura
   ------------------------------------------------------------------------- */

function velocita_builder_get_element_index() {
	if ( isset( $GLOBALS['velocita_element_index'] ) && is_array( $GLOBALS['velocita_element_index'] ) ) {
		return $GLOBALS['velocita_element_index'];
	}

	$index = velocita_builder_normalize_element_index( get_option( VELOCITY_ELEMENT_INDEX_OPTION ) );

	if ( null === $index ) {
		if ( velocita_builder_element_index_allow_sync_rebuild() ) {
			$index = velocita_builder_rebuild_element_index();
		} else {
			// Peticion publica: nunca reconstruir en linea. Se sirve un indice
			// vacio valido y se rellena en segundo plano.
			velocita_builder_schedule_element_index_rebuild();
			$index = velocita_builder_empty_element_index();
		}
	}

	$GLOBALS['velocita_element_index'] = $index;
	return $index;
}

/**
 * Invalida el indice completo. Se conserva para CLI/upgrade; los guardados
 * normales usan la actualizacion incremental.
 */
function velocita_builder_invalidate_element_index() {
	unset( $GLOBALS['velocita_element_index'] );
	delete_option( VELOCITY_ELEMENT_INDEX_OPTION );
}

/* -------------------------------------------------------------------------
   Actualizacion incremental
   ------------------------------------------------------------------------- */

/** Quita del indice todas las entradas de un post, sin reconstruirlo. */
function velocita_builder_remove_post_from_index( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return false;
	}

	$index = velocita_builder_normalize_element_index( get_option( VELOCITY_ELEMENT_INDEX_OPTION ) );
	if ( null === $index ) {
		return false; // Sin indice: se rellena en segundo plano, no se crea aqui.
	}

	$changed = false;
	foreach ( velocita_builder_indexed_element_types() as $type ) {
		foreach ( (array) $index[ $type ] as $key => $entry ) {
			if ( isset( $entry[0] ) && (int) $entry[0] === $post_id ) {
				unset( $index[ $type ][ $key ] );
				$changed = true;
			}
		}
	}

	if ( $changed ) {
		update_option( VELOCITY_ELEMENT_INDEX_OPTION, $index, false );
		unset( $GLOBALS['velocita_element_index'] );
	}
	return $changed;
}

/**
 * Sincroniza las entradas de un solo post. Si el indice no existe no se crea
 * en esta peticion: se programa la reconstruccion completa en segundo plano.
 *
 * @param int         $post_id    Post.
 * @param string      $meta_key   Meta que cambio.
 * @param string|null $meta_value Valor nuevo (null: leer de la base de datos).
 * @return bool
 */
function velocita_builder_sync_index_for_post( $post_id, $meta_key, $meta_value = null ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return false;
	}
	if ( velocita_builder_element_index_source_meta_key( $post_id ) !== $meta_key ) {
		return false;
	}

	$index = velocita_builder_normalize_element_index( get_option( VELOCITY_ELEMENT_INDEX_OPTION ) );
	if ( null === $index ) {
		velocita_builder_schedule_element_index_rebuild();
		return false;
	}

	// Quitar solo las entradas de este post y re-añadir las actuales.
	foreach ( velocita_builder_indexed_element_types() as $type ) {
		foreach ( (array) $index[ $type ] as $key => $entry ) {
			if ( isset( $entry[0] ) && (int) $entry[0] === $post_id ) {
				unset( $index[ $type ][ $key ] );
			}
		}
	}

	if ( 'publish' === get_post_status( $post_id ) ) {
		if ( null === $meta_value ) {
			$meta_value = get_post_meta( $post_id, $meta_key, true );
		}
		$elements = velocita_builder_decode_json_value( (string) $meta_value );
		if ( is_array( $elements ) ) {
			velocita_builder_collect_indexed_elements( $elements, $post_id, $meta_key, $index );
		}
	}

	update_option( VELOCITY_ELEMENT_INDEX_OPTION, $index, false );
	unset( $GLOBALS['velocita_element_index'] );
	return true;
}

/* -------------------------------------------------------------------------
   Busqueda y recuento
   ------------------------------------------------------------------------- */

/**
 * Devuelve el elemento indexado (array completo) o null.
 *
 * Degradacion documentada: si la entrada no esta, NO se reconstruye el indice
 * en linea (una peticion publica jamas paga ese coste). El formulario/loop se
 * sirve sin configuracion hasta que termina la reconstruccion programada o un
 * operador ejecuta `wp velocity index rebuild`. Una entrada obsoleta (post ya
 * no publicado o elemento borrado) se descarta del indice al detectarse.
 */
function velocita_builder_find_indexed_element( $type, $key ) {
	if ( '' === (string) $key || ! in_array( $type, velocita_builder_indexed_element_types(), true ) ) {
		return null;
	}

	$index = velocita_builder_get_element_index();
	if ( empty( $index[ $type ][ $key ] ) ) {
		return null; // Sin entrada: se rellena en segundo plano, nunca aqui.
	}

	list( $post_id, $meta_key ) = $index[ $type ][ $key ];
	$post_id  = (int) $post_id;
	$meta_key = (string) $meta_key;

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

	// Entrada obsoleta: se descarta sin reconstruir todo el indice.
	velocita_builder_remove_post_from_index( $post_id );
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

/**
 * Recuento de elementos de un post sin decodificar el JSON en cada listado.
 *
 * `_velocita_element_count` se mantiene al guardar/restaurar elementos (misma
 * familia de hooks que actualiza el indice). En contenido antiguo se calcula
 * una sola vez y queda cacheado en post meta.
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

/* -------------------------------------------------------------------------
   Hooks de mantenimiento incremental del indice
   ------------------------------------------------------------------------- */

/**
 * Guardado/creacion de metadatos: actualiza solo las entradas de ese post.
 * Nunca invalida ni reconstruye el indice completo.
 */
function velocita_builder_maybe_update_index_on_meta( $meta_id, $object_id, $meta_key, $meta_value ) {
	if ( ! in_array( $meta_key, array( '_velocita_elements_json', '_velocita_global_element' ), true ) ) {
		return;
	}
	if ( function_exists( 'wp_is_post_revision' ) && wp_is_post_revision( $object_id ) ) {
		return;
	}
	velocita_builder_sync_index_for_post( (int) $object_id, $meta_key, $meta_value );
}

add_action( 'added_post_meta', 'velocita_builder_maybe_update_index_on_meta', 10, 4 );
add_action( 'updated_post_meta', 'velocita_builder_maybe_update_index_on_meta', 10, 4 );

/** Borrado del meta de elementos: se quitan las entradas de ese post. */
function velocita_builder_maybe_remove_index_on_meta_delete( $meta_ids, $object_id, $meta_key, $meta_value ) {
	if ( ! in_array( $meta_key, array( '_velocita_elements_json', '_velocita_global_element' ), true ) ) {
		return;
	}
	if ( velocita_builder_element_index_source_meta_key( $object_id ) !== $meta_key ) {
		return; // Revisiones, adjuntos u otros posts no indexados.
	}
	velocita_builder_remove_post_from_index( (int) $object_id );
}

add_action( 'deleted_post_meta', 'velocita_builder_maybe_remove_index_on_meta_delete', 10, 4 );

/** Cambio de estado: publicar añade; despublicar/papelera quita. */
function velocita_builder_maybe_sync_index_on_status( $new_status, $old_status, $post ) {
	if ( $new_status === $old_status || ! $post instanceof WP_Post ) {
		return;
	}
	$sources = velocita_builder_element_index_sources();
	if ( ! isset( $sources[ $post->post_type ] ) ) {
		return;
	}
	if ( 'publish' === $new_status ) {
		velocita_builder_sync_index_for_post( (int) $post->ID, $sources[ $post->post_type ], null );
	} else {
		velocita_builder_remove_post_from_index( (int) $post->ID );
	}
}

add_action( 'transition_post_status', 'velocita_builder_maybe_sync_index_on_status', 10, 3 );

/** Borrado definitivo: se quitan las entradas de ese post. */
function velocita_builder_maybe_remove_index_on_delete( $post_id, $post = null ) {
	$sources   = velocita_builder_element_index_sources();
	$post_type = $post instanceof WP_Post ? $post->post_type : get_post_type( $post_id );
	if ( $post_type && ! isset( $sources[ $post_type ] ) ) {
		return; // Tipo conocido y no indexado (revision, adjunto...).
	}
	velocita_builder_remove_post_from_index( (int) $post_id );
}

add_action( 'deleted_post', 'velocita_builder_maybe_remove_index_on_delete', 10, 2 );
