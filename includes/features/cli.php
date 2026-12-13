<?php
/**
 * Velocity Builder - features/cli
 *
 * Comandos WP-CLI de mantenimiento. No se cargan fuera de WP-CLI.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
	return;
}

/**
 * Extrae un data URI de imagen en partes utilizables.
 *
 * @param string $value Valor completo.
 * @return array{ext:string,mime:string,binary:string}|null
 */
function velocita_builder_parse_image_data_uri( $value ) {
	if ( ! is_string( $value ) || 0 !== stripos( $value, 'data:image/' ) ) {
		return null;
	}
	if ( ! preg_match( '#^data:image/(png|jpe?g|gif|webp|avif);base64,([A-Za-z0-9+/=\r\n]+)$#s', $value, $m ) ) {
		return null;
	}
	$binary = base64_decode( preg_replace( '/\s+/', '', $m[2] ), true );
	if ( false === $binary || '' === $binary ) {
		return null;
	}
	$ext = strtolower( $m[1] );
	if ( 'jpeg' === $ext ) {
		$ext = 'jpg';
	}
	$mimes = array(
		'png'  => 'image/png',
		'jpg'  => 'image/jpeg',
		'gif'  => 'image/gif',
		'webp' => 'image/webp',
		'avif' => 'image/avif',
	);
	return array(
		'ext'    => $ext,
		'mime'   => $mimes[ $ext ] ?? 'image/' . $ext,
		'binary' => $binary,
	);
}

/**
 * Sube un data URI a la biblioteca de medios y devuelve la URL.
 *
 * @param string $data_uri Data URI.
 * @param int    $post_id  Post de origen (para el titulo).
 * @param string $label    Etiqueta opcional.
 * @param array  $cache    Cache hash => URL.
 * @return string
 */
function velocita_builder_upload_data_uri( $data_uri, $post_id = 0, $label = '', &$cache = array() ) {
	$parsed = velocita_builder_parse_image_data_uri( $data_uri );
	if ( ! $parsed ) {
		return '';
	}
	$hash = md5( $parsed['binary'] );
	if ( isset( $cache[ $hash ] ) ) {
		return $cache[ $hash ];
	}

	require_once ABSPATH . 'wp-admin/includes/image.php';

	$filename = 'velocita-media-' . ( $post_id > 0 ? (int) $post_id : 'global' ) . '-' . substr( $hash, 0, 12 ) . '.' . $parsed['ext'];
	$upload   = wp_upload_bits( $filename, null, $parsed['binary'] );
	if ( ! empty( $upload['error'] ) || empty( $upload['file'] ) ) {
		return '';
	}

	$attachment_id = wp_insert_attachment(
		array(
			'post_mime_type' => $parsed['mime'],
			'post_title'     => $label !== '' ? sanitize_text_field( $label ) : sanitize_file_name( $filename ),
			'post_status'    => 'inherit',
			'post_parent'    => $post_id > 0 ? (int) $post_id : 0,
		),
		$upload['file'],
		$post_id > 0 ? (int) $post_id : 0,
		true
	);
	if ( is_wp_error( $attachment_id ) || ! $attachment_id ) {
		return '';
	}

	$metadata = wp_generate_attachment_metadata( $attachment_id, $upload['file'] );
	if ( is_array( $metadata ) ) {
		wp_update_attachment_metadata( $attachment_id, $metadata );
	}
	update_post_meta( $attachment_id, '_wp_attachment_image_alt', $label !== '' ? sanitize_text_field( $label ) : '' );

	$url               = wp_get_attachment_url( $attachment_id );
	$cache[ $hash ]    = $url ?: '';
	return $cache[ $hash ];
}

/**
 * Recorre un arbol de elementos y sustituye data URI por URLs de medios.
 *
 * @param array  $elements Elementos.
 * @param int    $post_id  Post.
 * @param array  $cache    Cache.
 * @param int    $count    Contador.
 * @return array
 */
function velocita_builder_migrate_elements_data_uris( $elements, $post_id, &$cache, &$count ) {
	if ( ! is_array( $elements ) ) {
		return $elements;
	}
	foreach ( $elements as $key => $value ) {
		if ( is_array( $value ) ) {
			$elements[ $key ] = velocita_builder_migrate_elements_data_uris( $value, $post_id, $cache, $count );
			continue;
		}
		if ( ! is_string( $value ) || 0 !== stripos( $value, 'data:image/' ) ) {
			continue;
		}
		$label = '';
		if ( is_array( $elements ) && isset( $elements['alt'] ) && is_string( $elements['alt'] ) ) {
			$label = $elements['alt'];
		}
		$url = velocita_builder_upload_data_uri( $value, $post_id, $label, $cache );
		if ( '' !== $url ) {
			$elements[ $key ] = $url;
			$count++;
		}
	}
	return $elements;
}

/**
 * Migra imagenes base64 existentes a la biblioteca de medios.
 *
 * ## OPTIONS
 *
 * [--dry-run]
 * : Solo muestra lo que haria.
 *
 * [--post_id=<id>]
 * : Limita la migracion a un post.
 *
 * ## EXAMPLES
 *
 *     wp velocity migrate-media --dry-run
 *     wp velocity migrate-media
 */
function velocita_builder_cli_migrate_media( $args, $assoc_args ) {
	$dry_run = ! empty( $assoc_args['dry-run'] );
	$post_id = isset( $assoc_args['post_id'] ) ? (int) $assoc_args['post_id'] : 0;

	global $wpdb;
	$where = $post_id > 0 ? $wpdb->prepare( 'AND post_id = %d', $post_id ) : '';
	$rows  = $wpdb->get_results(
		"SELECT post_id, meta_value FROM {$wpdb->postmeta} WHERE meta_key = '_velocita_elements_json' {$where}"
	);

	$cache    = array();
	$migrated = 0;
	$posts    = 0;
	foreach ( $rows as $row ) {
		$raw = (string) $row->meta_value;
		if ( false === stripos( $raw, 'data:image' ) ) {
			continue;
		}
		$elements = json_decode( $raw, true );
		if ( ! is_array( $elements ) ) {
			WP_CLI::warning( 'JSON invalido en post ' . (int) $row->post_id );
			continue;
		}
		$count    = 0;
		$migrated_elements = $dry_run
			? $elements
			: velocita_builder_migrate_elements_data_uris( $elements, (int) $row->post_id, $cache, $count );
		if ( $dry_run ) {
			// En el JSON guardado los slashes pueden venir escapados (\/).
			$count = preg_match_all( '#data:image\\\\?/[a-z0-9.+-]+;base64,#i', $raw );
		}
		if ( $count <= 0 ) {
			continue;
		}
		$posts++;
		$migrated += $count;
		WP_CLI::log( sprintf( 'Post %d: %d imagen(es)%s', (int) $row->post_id, $count, $dry_run ? ' (dry-run)' : '' ) );
		if ( ! $dry_run ) {
			update_post_meta( (int) $row->post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $migrated_elements, JSON_UNESCAPED_UNICODE ) ) );
			if ( function_exists( 'velocita_builder_save_css_file' ) ) {
				velocita_builder_save_css_file( (int) $row->post_id, $migrated_elements );
			}
		}
	}

	WP_CLI::success( sprintf( '%d imagen(es) en %d post(s)%s.', $migrated, $posts, $dry_run ? ' (sin cambios)' : '' ) );
}

WP_CLI::add_command( 'velocity migrate-media', 'velocita_builder_cli_migrate_media' );
// Alias legacy para instalaciones que ya usaban el comando anterior.
WP_CLI::add_command( 'velocita migrate-media', 'velocita_builder_cli_migrate_media' );

/* -------------------------------------------------------------------------
   Indice de elementos (2.4)
   ------------------------------------------------------------------------- */

/**
 * Reconstruye el indice de formularios/loops por lotes.
 *
 * ## EXAMPLES
 *
 *     wp velocity index rebuild
 *     wp velocita index rebuild
 */
function velocita_builder_cli_index_rebuild() {
	if ( ! velocita_builder_acquire_element_index_lock() ) {
		WP_CLI::warning( 'Otra reconstruccion del indice esta en curso (lock vigente). Intentalo mas tarde.' );
		WP_CLI::halt( 1 );
	}

	$state     = null;
	$index     = velocita_builder_empty_element_index();
	$processed = 0;
	$done      = false;

	for ( $step = 0; $step < 500; $step++ ) {
		$result    = velocita_builder_rebuild_element_index_step( $state, 10, 15 );
		$state     = $result['state'];
		$index     = $result['index'];
		$processed = $result['processed'];

		// Mantener el lock fresco mientras dure la reconstruccion.
		update_option( VELOCITY_ELEMENT_INDEX_LOCK, time(), false );

		if ( $result['done'] ) {
			$done = true;
			break;
		}
		WP_CLI::log( sprintf( '  %d posts procesados...', (int) $processed ) );
	}

	update_option( VELOCITY_ELEMENT_INDEX_OPTION, $index, false );
	unset( $GLOBALS['velocita_element_index'] );

	if ( ! $done ) {
		// Contenido enorme: guardar el avance y dejar que el evento termine.
		update_option( VELOCITY_ELEMENT_INDEX_STATE, $state, false );
		wp_schedule_single_event( time() + 1, VELOCITY_ELEMENT_INDEX_EVENT );
		WP_CLI::warning( 'Reconstruccion parcial guardada; el resto continua en segundo plano.' );
		return;
	}

	delete_option( VELOCITY_ELEMENT_INDEX_STATE );
	velocita_builder_release_element_index_lock();

	WP_CLI::success( sprintf(
		'Indice reconstruido: %d formularios, %d loops (%d posts procesados).',
		count( $index['form'] ),
		count( $index['loop_grid'] ),
		(int) $processed
	) );
}

/**
 * Muestra el estado del indice de elementos.
 *
 * ## EXAMPLES
 *
 *     wp velocity index status
 *     wp velocita index status
 */
function velocita_builder_cli_index_status() {
	$status = velocita_builder_element_index_status();

	WP_CLI::log( 'Indice: ' . ( $status['exists'] ? 'ok' : 'ausente u obsoleto (se reconstruye en segundo plano)' ) );
	WP_CLI::log( sprintf( 'Version: %d (esperada %d)', $status['version'], VELOCITY_ELEMENT_INDEX_VERSION ) );
	WP_CLI::log( sprintf( 'Entradas: %d formularios, %d loops', $status['form'], $status['loop_grid'] ) );
	WP_CLI::log( 'Reconstruccion programada: ' . ( $status['scheduled'] ? 'si' : 'no' ) );
	WP_CLI::log( 'Reconstruccion en progreso: ' . ( $status['rebuilding'] ? 'si' : 'no' ) );
	WP_CLI::log( sprintf( 'Lock: %s (edad %ss, TTL %ss)', $status['locked'] ? 'activo' : 'libre', $status['lock_age'], $status['lock_ttl'] ) );
}

WP_CLI::add_command( 'velocity index rebuild', 'velocita_builder_cli_index_rebuild' );
WP_CLI::add_command( 'velocity index status', 'velocita_builder_cli_index_status' );
WP_CLI::add_command( 'velocita index rebuild', 'velocita_builder_cli_index_rebuild' );
WP_CLI::add_command( 'velocita index status', 'velocita_builder_cli_index_status' );

/* -------------------------------------------------------------------------
   Regeneracion de CSS por lotes (2.4)
   ------------------------------------------------------------------------- */

/**
 * Muestra el estado del job de regeneracion de CSS.
 *
 * ## EXAMPLES
 *
 *     wp velocity css status
 */
function velocita_builder_cli_css_status() {
	$job = velocita_builder_get_css_regen_status();

	WP_CLI::log( 'Job: ' . ( '' !== $job['id'] ? $job['id'] : '(ninguno)' ) );
	WP_CLI::log( 'Estado: ' . $job['status'] );
	WP_CLI::log( sprintf( 'Progreso: %d/%d (%d%%)', $job['processed'], $job['total'], $job['progress'] ) );
	WP_CLI::log( sprintf( 'Hojas regeneradas: %d', $job['regenerated'] ) );
}

/**
 * Regenera todo el CSS cacheado por lotes hasta terminar.
 *
 * ## OPTIONS
 *
 * [--batch=<n>]
 * : Tamano de lote (1-200).
 *
 * ## EXAMPLES
 *
 *     wp velocity css regenerate
 *     wp velocity css regenerate --batch=100
 */
function velocita_builder_cli_css_regenerate( $args, $assoc_args ) {
	$batch = isset( $assoc_args['batch'] ) ? max( 1, min( 200, (int) $assoc_args['batch'] ) ) : 0;
	if ( $batch > 0 ) {
		add_filter( 'velocita_builder_css_regen_batch_size', function () use ( $batch ) {
			return $batch;
		} );
	}

	$job   = velocita_builder_start_css_regeneration();
	$guard = 0;
	while ( 'done' !== $job['status'] && $guard < 1000 ) {
		$job = velocita_builder_process_css_regen_job();
		WP_CLI::log( sprintf( '  %d/%d (%d%%)', $job['processed'], $job['total'], $job['progress'] ) );
		$guard++;
	}

	if ( 'done' === $job['status'] ) {
		WP_CLI::success( sprintf( 'CSS regenerado: %d hojas.', $job['regenerated'] ) );
		return;
	}
	WP_CLI::warning( 'El job no termino; consulta `wp velocity css status`.' );
}

WP_CLI::add_command( 'velocity css regenerate', 'velocita_builder_cli_css_regenerate' );
WP_CLI::add_command( 'velocity css status', 'velocita_builder_cli_css_status' );
WP_CLI::add_command( 'velocita css regenerate', 'velocita_builder_cli_css_regenerate' );
WP_CLI::add_command( 'velocita css status', 'velocita_builder_cli_css_status' );
