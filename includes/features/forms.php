<?php
/**
 * Velocity Builder - features/forms
 *
 * Formularios: envio publico, archivos privados, integraciones y pantalla de envios.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// AJAX: Process form submission
function velocita_builder_submissions_table() {
	global $wpdb;
	return $wpdb->prefix . 'velocita_form_submissions';
}

function velocita_builder_maybe_create_submissions_table() {
	if ( '1' === get_option( 'velocita_submissions_db_version' ) ) {
		return;
	}
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$table   = velocita_builder_submissions_table();
	$charset = $wpdb->get_charset_collate();
	$sql     = "CREATE TABLE {$table} (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		form_id varchar(80) NOT NULL DEFAULT '',
		post_id bigint(20) unsigned NOT NULL DEFAULT 0,
		form_name varchar(190) NOT NULL DEFAULT '',
		data longtext NULL,
		files longtext NULL,
		email varchar(190) NOT NULL DEFAULT '',
		ip varchar(64) NOT NULL DEFAULT '',
		user_agent varchar(255) NOT NULL DEFAULT '',
		status varchar(20) NOT NULL DEFAULT 'new',
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY form_id (form_id),
		KEY created_at (created_at)
	) {$charset};";
	dbDelta( $sql );
	update_option( 'velocita_submissions_db_version', '1', false );
}

add_action( 'init', 'velocita_builder_maybe_create_submissions_table', 5 );

function velocita_builder_form_field_types() {
	return array( 'text', 'email', 'tel', 'textarea', 'select', 'radio', 'checkbox', 'date', 'number', 'file', 'hidden' );
}

function velocita_builder_sanitize_form_fields( $input ) {
	$allowed = velocita_builder_form_field_types();
	$fields  = array();
	$names   = array();
	if ( ! is_array( $input ) ) {
		return $fields;
	}

	foreach ( $input as $index => $field ) {
		if ( ! is_array( $field ) ) {
			continue;
		}
		$type = isset( $field['type'] ) ? sanitize_key( $field['type'] ) : 'text';
		if ( ! in_array( $type, $allowed, true ) ) {
			$type = 'text';
		}
		$label = isset( $field['label'] ) ? sanitize_text_field( $field['label'] ) : '';
		$name  = isset( $field['name'] ) ? sanitize_key( $field['name'] ) : '';
		if ( $name === '' ) {
			$name = 'campo_' . ( $index + 1 );
		}
		while ( isset( $names[ $name ] ) ) {
			$name .= '_2';
		}
		$names[ $name ] = true;

		$options = array();
		if ( isset( $field['options'] ) && is_array( $field['options'] ) ) {
			foreach ( $field['options'] as $option ) {
				$option = sanitize_text_field( $option );
				if ( $option !== '' ) {
					$options[] = $option;
				}
			}
		}

		$width = isset( $field['width'] ) ? (string) $field['width'] : '100';
		if ( ! in_array( $width, array( '100', '50', '33' ), true ) ) {
			$width = '100';
		}
		$step = isset( $field['step'] ) ? max( 1, min( 6, intval( $field['step'] ) ) ) : 1;

		$fields[] = array(
			'id'           => isset( $field['id'] ) ? sanitize_key( $field['id'] ) : 'f-' . ( $index + 1 ),
			'type'         => $type,
			'label'        => $label !== '' ? $label : ucfirst( $name ),
			'name'         => $name,
			'placeholder'  => isset( $field['placeholder'] ) ? sanitize_text_field( $field['placeholder'] ) : '',
			'required'     => ! empty( $field['required'] ),
			'width'        => $width,
			'options'      => $options,
			'defaultValue' => isset( $field['defaultValue'] ) ? sanitize_text_field( $field['defaultValue'] ) : '',
			'accept'       => isset( $field['accept'] ) ? sanitize_text_field( $field['accept'] ) : '',
			'help'         => isset( $field['help'] ) ? sanitize_text_field( $field['help'] ) : '',
			'step'         => $step,
		);
	}

	return $fields;
}

function velocita_builder_insert_submission( $form_id, $post_id, $form_name, $data, $files, $email ) {
	global $wpdb;
	$table = velocita_builder_submissions_table();
	$wpdb->insert(
		$table,
		array(
			'form_id'    => substr( (string) $form_id, 0, 80 ),
			'post_id'    => intval( $post_id ),
			'form_name'  => substr( (string) $form_name, 0, 190 ),
			'data'       => wp_json_encode( $data ),
			'files'      => wp_json_encode( $files ),
			'email'      => substr( (string) $email, 0, 190 ),
			'ip'         => velocita_builder_client_ip(),
			'user_agent' => isset( $_SERVER['HTTP_USER_AGENT'] ) ? substr( sanitize_text_field( $_SERVER['HTTP_USER_AGENT'] ), 0, 255 ) : '',
			'status'     => 'new',
			'created_at' => current_time( 'mysql' ),
		),
		array( '%s', '%d', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s' )
	);
	return (int) $wpdb->insert_id;
}

function velocita_builder_submission_value_label( $field, $value ) {
	$label = isset( $field['label'] ) ? $field['label'] : ( isset( $field['name'] ) ? $field['name'] : '' );
	return $label;
}

/**
 * Carpeta privada para archivos subidos en formularios:
 * uploads/velocita-private/forms/AAAA/MM, protegida con .htaccess.
 */
function velocita_builder_private_upload_dir( $dirs ) {
	$base   = trailingslashit( $dirs['basedir'] ) . 'velocita-private';
	$subdir = '/forms/' . gmdate( 'Y/m' );
	velocita_builder_protect_private_dir( $base );
	$dirs['subdir'] = '/velocita-private' . $subdir;
	$dirs['path']   = $base . $subdir;
	$dirs['url']    = trailingslashit( $dirs['baseurl'] ) . 'velocita-private' . $subdir;
	return $dirs;
}

function velocita_builder_protect_private_dir( $base ) {
	if ( ! wp_mkdir_p( $base ) ) {
		return;
	}
	if ( ! file_exists( $base . '/.htaccess' ) ) {
		@file_put_contents( $base . '/.htaccess', "# Velocity: acceso directo bloqueado\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n" );
	}
	if ( ! file_exists( $base . '/index.php' ) ) {
		@file_put_contents( $base . '/index.php', "<?php // Silence is golden.\n" );
	}
}

/**
 * Ruta absoluta de un archivo de envio, solo si esta dentro de la carpeta
 * privada (evita path traversal con datos manipulados en la BD).
 */
function velocita_builder_submission_file_abspath( $file ) {
	if ( ! is_array( $file ) || empty( $file['path'] ) ) {
		return '';
	}
	$uploads = trailingslashit( wp_upload_dir( null, false )['basedir'] );
	$base    = wp_normalize_path( $uploads . 'velocita-private/' );
	$real    = realpath( $uploads . $file['path'] );
	$abs     = $real ? wp_normalize_path( $real ) : '';
	return ( '' !== $abs && 0 === strpos( $abs, $base ) && is_file( $abs ) ) ? $abs : '';
}

/**
 * Descarga protegida desde el admin: admin-post.php?action=velocita_submission_file
 */
function velocita_builder_download_submission_file() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Permisos insuficientes.', 'velocity-builder' ), 403 );
	}
	$sub_id = isset( $_GET['sub'] ) ? intval( $_GET['sub'] ) : 0;
	$field  = isset( $_GET['field'] ) ? sanitize_text_field( wp_unslash( $_GET['field'] ) ) : '';
	check_admin_referer( 'velocita_submission_file_' . $sub_id . '_' . $field );
	global $wpdb;
	$table = velocita_builder_submissions_table();
	$row   = $wpdb->get_row( $wpdb->prepare( "SELECT files FROM {$table} WHERE id = %d", $sub_id ) );
	$files = $row ? json_decode( (string) $row->files, true ) : array();
	$file  = is_array( $files ) && isset( $files[ $field ] ) ? $files[ $field ] : null;
	$abs   = velocita_builder_submission_file_abspath( $file );
	if ( '' === $abs ) {
		wp_die( esc_html__( 'Archivo no encontrado.', 'velocity-builder' ), 404 );
	}
	$type = wp_check_filetype( $abs );
	nocache_headers();
	header( 'Content-Type: ' . ( $type['type'] ? $type['type'] : 'application/octet-stream' ) );
	header( 'Content-Disposition: attachment; filename="' . str_replace( '"', '', sanitize_file_name( $file['name'] ?? basename( $abs ) ) ) . '"' );
	header( 'Content-Length: ' . filesize( $abs ) );
	header( 'X-Content-Type-Options: nosniff' );
	readfile( $abs );
	exit;
}

add_action( 'admin_post_velocita_submission_file', 'velocita_builder_download_submission_file' );

/* -------------------------------------------------------------------------
   Privacidad de envios: borrado individual, retencion y migracion de archivos
   ------------------------------------------------------------------------- */

/**
 * Ruta absoluta de un archivo publico antiguo (URL en uploads). Devuelve ''
 * si la URL no esta dentro de uploads o intenta salir de esa carpeta.
 */
function velocita_builder_public_submission_file_abspath( $file ) {
	if ( ! is_string( $file ) || '' === $file ) {
		return '';
	}
	$uploads      = wp_upload_dir( null, false );
	$basedir      = trailingslashit( $uploads['basedir'] );
	$baseurl_path = (string) wp_parse_url( trailingslashit( $uploads['baseurl'] ), PHP_URL_PATH );
	$url_path     = (string) wp_parse_url( $file, PHP_URL_PATH );
	if ( '' === $url_path || '' === $baseurl_path || 0 !== strpos( $url_path, $baseurl_path ) ) {
		return '';
	}
	$relative = ltrim( substr( $url_path, strlen( $baseurl_path ) ), '/' );
	if ( '' === $relative ) {
		return '';
	}
	$real_base = realpath( $basedir );
	$real      = realpath( $basedir . $relative );
	if ( ! $real || ! $real_base || ! is_file( $real ) ) {
		return '';
	}
	$real_base_norm = trailingslashit( wp_normalize_path( $real_base ) );
	if ( 0 !== strpos( wp_normalize_path( $real ), $real_base_norm ) ) {
		return '';
	}
	return $real;
}

/**
 * Borra los archivos asociados a un envio. Acepta archivos privados (array con
 * path) y URLs publicas antiguas (string) siempre que esten dentro de uploads.
 */
function velocita_builder_delete_submission_files( $files ) {
	if ( is_string( $files ) ) {
		$files = json_decode( $files, true );
	}
	if ( ! is_array( $files ) ) {
		return 0;
	}
	$deleted = 0;
	foreach ( $files as $file ) {
		$abs = '';
		if ( is_array( $file ) ) {
			$abs = velocita_builder_submission_file_abspath( $file );
		} elseif ( is_string( $file ) ) {
			// Envios antiguos: URL publica dentro de uploads.
			$abs = velocita_builder_public_submission_file_abspath( $file );
		}
		if ( '' !== $abs && is_file( $abs ) ) {
			if ( @unlink( $abs ) ) {
				$deleted++;
			}
		}
	}
	return $deleted;
}

/**
 * Borra un envio (fila + archivos privados). No borra nada si el id no existe.
 */
function velocita_builder_delete_submission( $submission_id ) {
	global $wpdb;
	$submission_id = intval( $submission_id );
	if ( $submission_id <= 0 ) {
		return false;
	}
	$table = velocita_builder_submissions_table();
	$row   = $wpdb->get_row( $wpdb->prepare( "SELECT id, files FROM {$table} WHERE id = %d", $submission_id ) );
	if ( ! $row ) {
		return false;
	}
	velocita_builder_delete_submission_files( $row->files );
	$wpdb->delete( $table, array( 'id' => $submission_id ), array( '%d' ) );
	return true;
}

/**
 * admin-post: borrado individual desde la pantalla de envios.
 */
function velocita_builder_handle_delete_submission() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Permisos insuficientes.', 'velocity-builder' ), 403 );
	}
	$submission_id = isset( $_GET['sub'] ) ? intval( $_GET['sub'] ) : 0;
	check_admin_referer( 'velocita_delete_submission_' . $submission_id );

	$deleted = velocita_builder_delete_submission( $submission_id );
	if ( $deleted ) {
		velocita_builder_log_audit( 'delete_form_submission', 0, 'Envio #' . $submission_id );
	}
	wp_safe_redirect( add_query_arg(
		array(
			'page'         => 'velocity-form-submissions',
			'vb_notice'    => $deleted ? 'deleted' : 'not_found',
		),
		admin_url( 'admin.php' )
	) );
	exit;
}
add_action( 'admin_post_velocita_delete_submission', 'velocita_builder_handle_delete_submission' );

/**
 * Dias de retencion de envios. Filtro/opcion, por defecto 365.
 */
function velocita_builder_forms_retention_days() {
	$days = (int) apply_filters( 'velocita_forms_retention_days', get_option( 'velocita_forms_retention_days', 365 ) );
	return max( 1, min( 3650, $days ) );
}

function velocita_builder_schedule_forms_purge() {
	if ( ! wp_next_scheduled( 'velocita_builder_forms_purge' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'velocita_builder_forms_purge' );
	}
}
add_action( 'init', 'velocita_builder_schedule_forms_purge', 6 );

/**
 * Purga diaria de envios antiguos. Se hace por lotes para no bloquear cron ni
 * cargar todos los envios en memoria.
 */
function velocita_builder_run_forms_purge() {
	global $wpdb;
	$table = velocita_builder_submissions_table();
	$cutoff = gmdate( 'Y-m-d H:i:s', current_time( 'timestamp' ) - velocita_builder_forms_retention_days() * DAY_IN_SECONDS );
	$total  = 0;

	do {
		$rows = $wpdb->get_results( $wpdb->prepare(
			"SELECT id, files FROM {$table} WHERE created_at < %s ORDER BY id ASC LIMIT 200",
			$cutoff
		) );
		if ( empty( $rows ) ) {
			break;
		}
		foreach ( $rows as $row ) {
			velocita_builder_delete_submission_files( $row->files );
			if ( $wpdb->delete( $table, array( 'id' => intval( $row->id ) ), array( '%d' ) ) ) {
				$total++;
			}
		}
	} while ( count( $rows ) === 200 );

	if ( $total > 0 ) {
		velocita_builder_log_audit( 'purge_form_submissions', 0, $total . ' envios' );
	}
	return $total;
}
add_action( 'velocita_builder_forms_purge', 'velocita_builder_run_forms_purge' );

/**
 * Migra archivos de envios antiguos guardados como URL publica a la carpeta
 * privada. No borra datos: solo mueve archivos existentes y actualiza el JSON.
 * Los que ya no existen se contabilizan y quedan como estan.
 */
function velocita_builder_handle_migrate_submission_files() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Permisos insuficientes.', 'velocity-builder' ), 403 );
	}
	check_admin_referer( 'velocita_migrate_submission_files' );

	global $wpdb;
	$table   = velocita_builder_submissions_table();
	$uploads = wp_upload_dir( null, false );
	$basedir = trailingslashit( $uploads['basedir'] );
	$baseurl = trailingslashit( $uploads['baseurl'] );
	$baseurl_path = (string) wp_parse_url( $baseurl, PHP_URL_PATH );
	$real_basedir = realpath( $basedir );
	$moved = $missing = $skipped = 0;

	$rows = $wpdb->get_results( "SELECT id, files FROM {$table} WHERE files LIKE '%http%' ORDER BY id ASC LIMIT 200" );
	foreach ( (array) $rows as $row ) {
		$files = json_decode( (string) $row->files, true );
		if ( ! is_array( $files ) ) {
			continue;
		}
		$changed = false;
		foreach ( $files as $field_name => $file ) {
			if ( ! is_string( $file ) || '' === $file ) {
				continue;
			}
			$url_path = (string) wp_parse_url( $file, PHP_URL_PATH );
			if ( '' === $url_path || '' === $baseurl_path || 0 !== strpos( $url_path, $baseurl_path ) ) {
				$skipped++;
				continue;
			}
			$relative = ltrim( substr( $url_path, strlen( $baseurl_path ) ), '/' );
			$source   = $basedir . $relative;
			$real     = realpath( $source );
			$real_base_check = $real_basedir ? trailingslashit( wp_normalize_path( $real_basedir ) ) : '';
			if ( ! $real || '' === $real_base_check || 0 !== strpos( wp_normalize_path( $real ), $real_base_check ) || ! is_file( $real ) ) {
				$missing++;
				continue;
			}
			$target_dir = $basedir . 'velocita-private/forms/' . gmdate( 'Y/m', (int) filemtime( $real ) );
			if ( ! wp_mkdir_p( $target_dir ) ) {
				$skipped++;
				continue;
			}
			$filename = wp_unique_filename( $target_dir, sanitize_file_name( basename( $real ) ) );
			$target   = trailingslashit( $target_dir ) . $filename;
			$ok       = @rename( $real, $target );
			if ( ! $ok ) {
				$ok = @copy( $real, $target );
				if ( $ok ) {
					@unlink( $real );
				}
			}
			if ( ! $ok ) {
				$skipped++;
				continue;
			}
			$files[ $field_name ] = array(
				'path' => ltrim( str_replace( wp_normalize_path( $basedir ), '', wp_normalize_path( $target ) ), '/' ),
				'name' => sanitize_file_name( basename( $relative ) ),
			);
			$moved++;
			$changed = true;
		}
		if ( $changed ) {
			$wpdb->update( $table, array( 'files' => wp_json_encode( $files ) ), array( 'id' => intval( $row->id ) ), array( '%s' ), array( '%d' ) );
		}
	}

	update_option( 'velocita_forms_last_migration', array(
		'time'    => current_time( 'mysql' ),
		'moved'   => $moved,
		'missing' => $missing,
		'skipped' => $skipped,
	), false );
	velocita_builder_log_audit( 'migrate_form_files', 0, $moved . ' archivos movidos, ' . $missing . ' no encontrados' );

	wp_safe_redirect( add_query_arg(
		array(
			'page'      => 'velocity-form-submissions',
			'vb_notice' => 'migrated',
			'moved'     => $moved,
			'missing'   => $missing,
		),
		admin_url( 'admin.php' )
	) );
	exit;
}
add_action( 'admin_post_velocita_migrate_submission_files', 'velocita_builder_handle_migrate_submission_files' );

/* -------------------------------------------------------------------------
   Exportacion CSV y derechos del interesado (DSAR)
   ------------------------------------------------------------------------- */

/**
 * Neutraliza celdas que una hoja de calculo podria interpretar como formula
 * (CSV injection). El contenido se conserva, solo se antepone un apostrofo.
 */
function velocita_builder_csv_cell( $value ) {
	$value = (string) $value;
	if ( '' !== $value && preg_match( '/^[=+\-@\t\r]/', $value ) ) {
		return "'" . $value;
	}
	return $value;
}

/** Valores visibles de un envio: prefiere `data.values` y cae al JSON completo. */
function velocita_builder_submission_values( $row ) {
	$data = is_object( $row ) && isset( $row->data ) ? json_decode( (string) $row->data, true ) : array();
	if ( ! is_array( $data ) ) {
		return array();
	}
	if ( isset( $data['values'] ) && is_array( $data['values'] ) ) {
		return $data['values'];
	}
	return $data;
}

/**
 * Fila CSV de un envio. Columnas estables:
 * id, formulario, pagina, email, fecha, IP, user agent, valores JSON.
 */
function velocita_builder_submission_csv_row( $row ) {
	$post_id = isset( $row->post_id ) ? (int) $row->post_id : 0;
	$page    = '';
	if ( $post_id > 0 ) {
		$title = get_the_title( $post_id );
		$page  = '#' . $post_id . ( '' !== (string) $title ? ' ' . $title : '' );
	}

	$form_name = isset( $row->form_name ) && '' !== (string) $row->form_name
		? (string) $row->form_name
		: ( isset( $row->form_id ) ? (string) $row->form_id : '' );

	$values = velocita_builder_submission_values( $row );

	return array(
		velocita_builder_csv_cell( isset( $row->id ) ? (int) $row->id : 0 ),
		velocita_builder_csv_cell( $form_name ),
		velocita_builder_csv_cell( $page ),
		velocita_builder_csv_cell( isset( $row->email ) ? $row->email : '' ),
		velocita_builder_csv_cell( isset( $row->created_at ) ? $row->created_at : '' ),
		velocita_builder_csv_cell( isset( $row->ip ) ? $row->ip : '' ),
		velocita_builder_csv_cell( isset( $row->user_agent ) ? $row->user_agent : '' ),
		velocita_builder_csv_cell( wp_json_encode( $values, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) ),
	);
}

/** Envios de un email, comparando sin distinguir mayusculas. */
function velocita_builder_submissions_by_email( $email, $limit = 200, $offset = 0 ) {
	$email = is_scalar( $email ) ? sanitize_email( (string) $email ) : '';
	if ( '' === $email || ! is_email( $email ) ) {
		return array();
	}
	global $wpdb;
	$table  = velocita_builder_submissions_table();
	$limit  = max( 1, min( 500, (int) $limit ) );
	$offset = max( 0, (int) $offset );
	return $wpdb->get_results( $wpdb->prepare(
		"SELECT * FROM {$table} WHERE LOWER(email) = %s ORDER BY id ASC LIMIT %d OFFSET %d",
		strtolower( $email ),
		$limit,
		$offset
	) );
}

/**
 * Borra solo archivos privados (velocita-private). A diferencia del borrado
 * individual, ignora a proposito las URLs publicas antiguas.
 */
function velocita_builder_delete_submission_files_private_only( $files ) {
	if ( is_string( $files ) ) {
		$files = json_decode( $files, true );
	}
	if ( ! is_array( $files ) ) {
		return 0;
	}

	$deleted = 0;
	foreach ( $files as $file ) {
		if ( ! is_array( $file ) ) {
			continue;
		}
		$abs = velocita_builder_submission_file_abspath( $file );
		if ( '' !== $abs && is_file( $abs ) && @unlink( $abs ) ) {
			$deleted++;
		}
	}
	return $deleted;
}

/** Borra todos los envios de un email (filas y archivos privados). */
function velocita_builder_delete_submissions_by_email( $email ) {
	$email = is_scalar( $email ) ? sanitize_email( (string) $email ) : '';
	if ( '' === $email || ! is_email( $email ) ) {
		return 0;
	}

	global $wpdb;
	$table = velocita_builder_submissions_table();
	$total = 0;

	do {
		$rows = $wpdb->get_results( $wpdb->prepare(
			"SELECT id, files FROM {$table} WHERE LOWER(email) = %s ORDER BY id ASC LIMIT 200",
			strtolower( $email )
		) );
		if ( empty( $rows ) ) {
			break;
		}
		$deleted_now = 0;
		foreach ( $rows as $row ) {
			velocita_builder_delete_submission_files_private_only( $row->files );
			if ( $wpdb->delete( $table, array( 'id' => (int) $row->id ), array( '%d' ) ) ) {
				$deleted_now++;
			}
		}
		$total += $deleted_now;
		if ( 0 === $deleted_now ) {
			break; // evita un bucle infinito si la base de datos rechaza el borrado
		}
	} while ( count( $rows ) === 200 );

	return $total;
}

/**
 * Emite CSV a la respuesta. Sin filtro se exporta todo; con email, solo las
 * filas de ese interesado. No escribe archivos ni expone URLs publicas.
 */
function velocita_builder_stream_submissions_csv( $email = '' ) {
	$email = is_scalar( $email ) ? sanitize_email( (string) $email ) : '';
	if ( '' !== $email && ! is_email( $email ) ) {
		return false;
	}

	nocache_headers();
	header( 'Content-Type: text/csv; charset=utf-8' );
	header( 'Content-Disposition: attachment; filename="velocity-envios.csv"' );
	header( 'X-Content-Type-Options: nosniff' );
	header( 'Referrer-Policy: no-referrer' );

	$output = fopen( 'php://output', 'w' );
	if ( false === $output ) {
		return false;
	}

	// BOM para que Excel respete UTF-8; el escape vacio evita el aviso de
	// PHP 8.4 sobre el parametro por defecto.
	fwrite( $output, "\xEF\xBB\xBF" );
	fputcsv( $output, array( 'id', 'formulario', 'pagina', 'email', 'fecha', 'ip', 'user_agent', 'valores' ), ',', '"', '' );

	global $wpdb;
	$table = velocita_builder_submissions_table();
	$batch = 200;
	$offset = 0;

	do {
		if ( '' !== $email ) {
			$rows = $wpdb->get_results( $wpdb->prepare(
				"SELECT * FROM {$table} WHERE LOWER(email) = %s ORDER BY id ASC LIMIT %d OFFSET %d",
				strtolower( $email ),
				$batch,
				$offset
			) );
		} else {
			$rows = $wpdb->get_results( $wpdb->prepare(
				"SELECT * FROM {$table} ORDER BY id ASC LIMIT %d OFFSET %d",
				$batch,
				$offset
			) );
		}

		foreach ( (array) $rows as $row ) {
			fputcsv( $output, velocita_builder_submission_csv_row( $row ), ',', '"', '' );
		}
		$offset += $batch;
	} while ( count( (array) $rows ) === $batch );

	fclose( $output );
	return true;
}

/**
 * admin-post: exportacion CSV de todos los envios o de un email (DSAR).
 * Exige manage_options y nonce; no genera archivos publicos.
 */
function velocita_builder_handle_export_submissions() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Permisos insuficientes.', 'velocity-builder' ), '', array( 'response' => 403 ) );
	}

	$nonce = isset( $_REQUEST['_wpnonce'] ) && is_string( $_REQUEST['_wpnonce'] )
		? sanitize_text_field( wp_unslash( $_REQUEST['_wpnonce'] ) )
		: '';
	if ( ! wp_verify_nonce( $nonce, 'velocita_export_submissions' ) ) {
		wp_die( esc_html__( 'Nonce invalido.', 'velocity-builder' ), '', array( 'response' => 403 ) );
	}

	$email = isset( $_REQUEST['email'] ) && is_string( $_REQUEST['email'] )
		? sanitize_email( wp_unslash( $_REQUEST['email'] ) )
		: '';
	if ( '' !== $email && ! is_email( $email ) ) {
		wp_die( esc_html__( 'Email no valido.', 'velocity-builder' ), '', array( 'response' => 400 ) );
	}

	velocita_builder_log_audit(
		'export_form_submissions',
		0,
		'' !== $email ? 'DSAR por email' : 'Todos los envios'
	);
	velocita_builder_stream_submissions_csv( $email );
	exit;
}
add_action( 'admin_post_velocita_export_submissions', 'velocita_builder_handle_export_submissions' );

/**
 * admin-post: borrado por email (DSAR) con confirmacion explicita. Solo borra
 * archivos dentro de velocita-private; las URLs publicas antiguas no se tocan.
 */
function velocita_builder_handle_delete_submissions_email() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Permisos insuficientes.', 'velocity-builder' ), '', array( 'response' => 403 ) );
	}
	if ( ! isset( $_SERVER['REQUEST_METHOD'] ) || 'POST' !== strtoupper( (string) $_SERVER['REQUEST_METHOD'] ) ) {
		wp_die( esc_html__( 'Metodo no permitido.', 'velocity-builder' ), '', array( 'response' => 405 ) );
	}
	check_admin_referer( 'velocita_delete_submissions_email' );

	$email    = isset( $_POST['email'] ) && is_string( $_POST['email'] )
		? sanitize_email( wp_unslash( $_POST['email'] ) )
		: '';
	$redirect = admin_url( 'admin.php?page=velocity-form-submissions' );

	if ( '' === $email || ! is_email( $email ) ) {
		wp_safe_redirect( add_query_arg( 'vb_notice', 'dsar_invalid_email', $redirect ) );
		exit;
	}
	if ( empty( $_POST['velocita_confirm'] ) ) {
		wp_safe_redirect( add_query_arg( 'vb_notice', 'dsar_confirm', $redirect ) );
		exit;
	}

	$deleted = velocita_builder_delete_submissions_by_email( $email );
	velocita_builder_log_audit( 'delete_form_submissions_email', 0, $deleted . ' envios' );

	wp_safe_redirect( add_query_arg(
		array(
			'vb_notice' => 'dsar_deleted',
			'count'     => $deleted,
		),
		$redirect
	) );
	exit;
}
add_action( 'admin_post_velocita_delete_submissions_email', 'velocita_builder_handle_delete_submissions_email' );

// AJAX: Process form submission
function velocita_builder_submit_form() {
	check_ajax_referer( 'velocita_form_action', 'vb_form_nonce' );

	// 1. Anti-Spam Honeypot Check
	if ( ! empty( $_POST['vb_hp_check'] ) ) {
		// Trap silencioso para bots
		wp_send_json_success( array( 'message' => __( 'Formulario enviado correctamente.', 'velocity-builder' ) ) );
	}

	// 2. IP Rate Limiting (Máx 5 envíos por minuto por IP)
	$ip       = velocita_builder_client_ip();
	$rl_key   = 'velocita_form_rl_' . md5( $ip );
	// Ventana fija de 60 s desde el primer envio (set_transient renovaba el
	// plazo en cada intento y alargaba el bloqueo indefinidamente).
	$rl       = get_transient( $rl_key );
	$rl       = is_array( $rl ) ? $rl : array( 'count' => 0, 'start' => time() );
	$rl_count = (int) $rl['count'];
	if ( $rl_count >= 5 ) {
		wp_send_json_error( array( 'message' => __( 'Demasiados envíos desde tu IP. Por favor espera un minuto antes de reintentar.', 'velocity-builder' ) ), 429 );
	}
	set_transient( $rl_key, array( 'count' => $rl_count + 1, 'start' => (int) $rl['start'] ), max( 1, 60 - ( time() - (int) $rl['start'] ) ) );

	$element_id = isset( $_POST['vb_element_id'] ) ? sanitize_text_field( wp_unslash( $_POST['vb_element_id'] ) ) : '';
	$post_id    = isset( $_POST['vb_post_id'] ) ? intval( $_POST['vb_post_id'] ) : 0;

	// Find element config (pagina actual o plantilla/header/footer con el formulario).
	$config = velocita_builder_find_form_config( $element_id, $post_id );
	if ( empty( $config ) ) {
		// Formulario inexistente o no publicado: no guardar ni enviar emails.
		wp_send_json_error( array( 'message' => __( 'Este formulario no está disponible.', 'velocity-builder' ) ), 404 );
	}

	$fields = velocita_builder_sanitize_form_fields( isset( $config['formFields'] ) ? $config['formFields'] : array() );

	// P0-08: reCAPTCHA v3 (solo si hay claves configuradas).
	$recaptcha_enabled = ! isset( $config['formRecaptcha'] ) || false !== $config['formRecaptcha'];
	$recaptcha_secret  = get_option( 'velocita_recaptcha_secret_key', '' );
	$recaptcha_site    = get_option( 'velocita_recaptcha_site_key', '' );
	if ( $recaptcha_enabled && $recaptcha_secret !== '' && $recaptcha_site !== '' ) {
		$token = isset( $_POST['vb_recaptcha'] ) ? sanitize_text_field( wp_unslash( $_POST['vb_recaptcha'] ) ) : '';
		if ( $token === '' ) {
			wp_send_json_error( array( 'message' => __( 'No se pudo verificar el captcha. Recarga la pagina e intenta de nuevo.', 'velocity-builder' ) ) );
		}
		$verify = wp_remote_post(
			'https://www.google.com/recaptcha/api/siteverify',
			array(
				'body'    => array(
					'secret'   => $recaptcha_secret,
					'response' => $token,
					'remoteip' => $ip,
				),
				'timeout' => 8,
			)
		);
		// Falla cerrado: si Google no responde (timeout, error HTTP, JSON
		// invalido) el envio se rechaza en vez de saltarse la verificacion.
		if ( is_wp_error( $verify ) || 200 !== (int) wp_remote_retrieve_response_code( $verify ) ) {
			wp_send_json_error( array( 'message' => __( 'No se pudo verificar el captcha en este momento. Intenta de nuevo en unos segundos.', 'velocity-builder' ) ) );
		}
		$verify_body = json_decode( wp_remote_retrieve_body( $verify ), true );
		if ( ! is_array( $verify_body ) || empty( $verify_body['success'] ) || ( isset( $verify_body['score'] ) && floatval( $verify_body['score'] ) < 0.4 ) ) {
			wp_send_json_error( array( 'message' => __( 'La verificacion anti-spam ha fallado. Intenta de nuevo.', 'velocity-builder' ) ) );
		}
		// El token debe ser de esta accion (evita reutilizar tokens de otros formularios/sitios).
		if ( isset( $verify_body['action'] ) && 'velocita_form' !== $verify_body['action'] ) {
			wp_send_json_error( array( 'message' => __( 'La verificacion anti-spam ha fallado. Intenta de nuevo.', 'velocity-builder' ) ) );
		}
	}

	// Archivos (si hay campos de tipo file).
	$files_data = array();
	if ( ! empty( $_FILES ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		$max_mb = isset( $config['formMaxFileSize'] ) ? max( 1, intval( $config['formMaxFileSize'] ) ) : 5;
		foreach ( $fields as $field ) {
			if ( 'file' !== $field['type'] ) {
				continue;
			}
			$key = 'vb_field_' . $field['name'];
			if ( empty( $_FILES[ $key ] ) || ! isset( $_FILES[ $key ]['error'] ) || UPLOAD_ERR_NO_FILE === $_FILES[ $key ]['error'] ) {
				continue;
			}
			if ( UPLOAD_ERR_OK !== $_FILES[ $key ]['error'] ) {
				wp_send_json_error( array( 'message' => __( 'No se pudo subir el archivo. Intenta de nuevo.', 'velocity-builder' ) ) );
			}
			if ( $_FILES[ $key ]['size'] > $max_mb * 1024 * 1024 ) {
				wp_send_json_error( array( 'message' => sprintf( /* translators: %d: tamano maximo en MB */ __( 'El archivo supera el limite de %d MB.', 'velocity-builder' ), $max_mb ) ) );
			}
			// Privacidad: los archivos de visitantes (CV, documentos...) van a una
			// carpeta protegida con nombre aleatorio y solo se descargan desde el admin.
			add_filter( 'upload_dir', 'velocita_builder_private_upload_dir' );
			$original_name = sanitize_file_name( wp_unslash( (string) $_FILES[ $key ]['name'] ) );
			$upload = wp_handle_upload(
				$_FILES[ $key ],
				array(
					'test_form'                => false,
					'unique_filename_callback' => function ( $dir, $name, $ext ) {
						return strtolower( wp_generate_password( 32, false, false ) ) . strtolower( $ext );
					},
					'mimes'     => array(
						'jpg|jpeg|jpe' => 'image/jpeg',
						'png'          => 'image/png',
						'gif'          => 'image/gif',
						'webp'         => 'image/webp',
						'pdf'          => 'application/pdf',
						'doc'          => 'application/msword',
						'docx'         => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
						'xls'          => 'application/vnd.ms-excel',
						'xlsx'         => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
					),
				)
			);
			remove_filter( 'upload_dir', 'velocita_builder_private_upload_dir' );
			if ( isset( $upload['error'] ) ) {
				wp_send_json_error( array( 'message' => sanitize_text_field( $upload['error'] ) ) );
			}
			$uploads_base = trailingslashit( wp_upload_dir( null, false )['basedir'] );
			$files_data[ $field['name'] ] = array(
				'path' => ltrim( str_replace( wp_normalize_path( $uploads_base ), '', wp_normalize_path( $upload['file'] ) ), '/' ),
				'name' => $original_name,
			);
		}
	}

	$form_data    = array();
	$display_data = array();

	if ( ! empty( $fields ) ) {
		foreach ( $fields as $field ) {
			$key   = 'vb_field_' . $field['name'];
			$value = '';
			if ( isset( $_POST[ $key ] ) ) {
				$raw = wp_unslash( $_POST[ $key ] );
				if ( is_array( $raw ) ) {
					$value = implode( ', ', array_map( 'sanitize_text_field', $raw ) );
				} else {
					$value = sanitize_textarea_field( $raw );
				}
			}
			if ( isset( $files_data[ $field['name'] ] ) ) {
				// Solo el nombre: la URL del archivo ya no es publica.
				$value = $files_data[ $field['name'] ]['name'] . ' (adjunto)';
			}

			if ( ! empty( $field['required'] ) && '' === $value && 'hidden' !== $field['type'] ) {
				wp_send_json_error( array( 'message' => sprintf( /* translators: %s: nombre del campo */ __( 'El campo "%s" es obligatorio.', 'velocity-builder' ), $field['label'] ) ) );
			}
			if ( $value !== '' ) {
				if ( 'email' === $field['type'] && ! is_email( $value ) ) {
					wp_send_json_error( array( 'message' => __( 'El email introducido no es valido.', 'velocity-builder' ) ) );
				}
				if ( 'tel' === $field['type'] && ! preg_match( '/^[0-9+()\-\s.]{6,30}$/', $value ) ) {
					wp_send_json_error( array( 'message' => __( 'El telefono no es valido.', 'velocity-builder' ) ) );
				}
				if ( 'number' === $field['type'] && ! is_numeric( $value ) ) {
					wp_send_json_error( array( 'message' => sprintf( /* translators: %s: nombre del campo */ __( 'El campo "%s" debe ser numerico.', 'velocity-builder' ), $field['label'] ) ) );
				}
			}

			$form_data[ $field['name'] ]    = $value;
			$display_data[ $field['label'] ] = $value;
		}
	} else {
		foreach ( $_POST as $key => $value ) {
			if ( strpos( $key, 'vb_field_' ) === 0 ) {
				$form_data[ substr( $key, 9 ) ] = sanitize_text_field( wp_unslash( $value ) );
			}
		}
		$display_data = $form_data;
	}

	if ( empty( $form_data ) ) {
		wp_send_json_error( array( 'message' => __( 'No hay datos del formulario.', 'velocity-builder' ) ) );
	}

	$form_email = '';
	foreach ( $fields as $field ) {
		if ( 'email' === $field['type'] && ! empty( $form_data[ $field['name'] ] ) ) {
			$form_email = sanitize_email( $form_data[ $field['name'] ] );
			break;
		}
	}
	if ( ! $form_email ) {
		$form_email = isset( $form_data['email'] ) ? sanitize_email( $form_data['email'] ) : ( isset( $form_data['correo'] ) ? sanitize_email( $form_data['correo'] ) : '' );
	}

	// Guardar submission en WordPress.
	$form_name = isset( $config['text'] ) ? sanitize_text_field( $config['text'] ) : 'Formulario';
	$submission_id = velocita_builder_insert_submission( $element_id, $post_id, $form_name, array( 'fields' => $fields, 'values' => $display_data, 'raw' => $form_data ), $files_data, $form_email );

	// 3. Webhook (Zapier/Make) con prevención SSRF
	$webhook_url = ! empty( $config['webhookUrl'] ) ? esc_url_raw( $config['webhookUrl'] ) : '';
	if ( $webhook_url && velocita_builder_validate_external_url( $webhook_url ) ) {
		wp_remote_post( $webhook_url, array( 'body' => $form_data, 'timeout' => 10 ) );
	}

	// Email notification
	$email_to = ! empty( $config['emailTo'] ) ? sanitize_email( $config['emailTo'] ) : get_option( 'admin_email' );
	if ( $email_to ) {
		$subject = ! empty( $config['emailSubject'] ) ? sanitize_text_field( $config['emailSubject'] ) : 'Nuevo formulario de ' . get_bloginfo( 'name' );
		$body = '';
		foreach ( $display_data as $k => $v ) { $body .= $k . ': ' . $v . "\n"; }
		$attachments = array();
		foreach ( $files_data as $file ) {
			$abs = velocita_builder_submission_file_abspath( $file );
			if ( $abs ) {
				$attachments[] = $abs;
			}
		}
		if ( $attachments ) {
			$body .= "\nLos archivos van adjuntos. Tambien puedes descargarlos en: " . admin_url( 'admin.php?page=velocity-form-submissions' ) . "\n";
		}
		wp_mail( $email_to, $subject, $body, '', $attachments );
	}

	// Email de confirmacion al usuario.
	if ( $form_email && ( ! isset( $config['formConfirmation']['enabled'] ) || false !== $config['formConfirmation']['enabled'] ) ) {
		$confirmation = isset( $config['formConfirmation'] ) && is_array( $config['formConfirmation'] ) ? $config['formConfirmation'] : array();
		$name_value = '';
		foreach ( $fields as $field ) {
			if ( in_array( $field['type'], array( 'text' ), true ) && ! empty( $form_data[ $field['name'] ] ) ) {
				$name_value = $form_data[ $field['name'] ];
				break;
			}
		}
		$subject = ! empty( $confirmation['subject'] ) ? sanitize_text_field( $confirmation['subject'] ) : 'Hemos recibido tu mensaje';
		$message = ! empty( $confirmation['message'] ) ? wp_kses_post( $confirmation['message'] ) : 'Hola {name}, gracias por contactar con ' . get_bloginfo( 'name' ) . '.';
		$message = str_replace(
			array( '{name}', '{email}', '{site}' ),
			array( $name_value, $form_email, get_bloginfo( 'name' ) ),
			$message
		);
		wp_mail( $form_email, $subject, wp_strip_all_tags( $message ) );
	}

	// Mailchimp integration
	$mc_api   = get_option( 'velocita_mailchimp_api_key', '' );
	$mc_list  = ! empty( $config['mailchimpList'] ) ? sanitize_text_field( $config['mailchimpList'] ) : '';
	$form_email = isset( $form_data['email'] ) ? $form_data['email'] : ( isset( $form_data['correo'] ) ? $form_data['correo'] : '' );

	if ( $mc_api && $mc_list && $form_email ) {
		$dc = explode( '-', $mc_api ); $dc = end( $dc );
		wp_remote_post( 'https://' . $dc . '.api.mailchimp.com/3.0/lists/' . $mc_list . '/members', array(
			'headers' => array( 'Authorization' => 'apikey ' . $mc_api, 'Content-Type' => 'application/json' ),
			'body'    => json_encode( array( 'email_address' => $form_email, 'status' => 'subscribed', 'merge_fields' => array( 'FNAME' => $form_data['nombre'] ?? '', 'LNAME' => $form_data['apellido'] ?? '' ) ) ),
			'timeout' => 10,
		) );
	}

	// ConvertKit integration
	$ck_api     = get_option( 'velocita_convertkit_api_key', '' );
	$ck_form_id = ! empty( $config['convertkitFormId'] ) ? sanitize_text_field( $config['convertkitFormId'] ) : '';
	if ( $ck_api && $ck_form_id && $form_email ) {
		wp_remote_post( 'https://api.convertkit.com/v3/forms/' . rawurlencode( $ck_form_id ) . '/subscribe', array(
			'headers' => array( 'Content-Type' => 'application/json' ),
			'body'    => json_encode( array(
				'api_key'    => $ck_api,
				'email'      => $form_email,
				'first_name' => $form_data['nombre'] ?? '',
			) ),
			'timeout' => 10,
		) );
	}

	// ActiveCampaign integration
	$ac_url     = rtrim( get_option( 'velocita_ac_api_url', '' ), '/' );
	$ac_key     = get_option( 'velocita_ac_api_key', '' );
	$ac_list_id = ! empty( $config['activecampaignListId'] ) ? intval( $config['activecampaignListId'] ) : 0;
	if ( $ac_url && $ac_key && $form_email ) {
		$contact_res = wp_remote_post( $ac_url . '/api/3/contacts', array(
			'headers' => array( 'Api-Token' => $ac_key, 'Content-Type' => 'application/json' ),
			'body'    => json_encode( array(
				'contact' => array(
					'email'     => $form_email,
					'firstName' => $form_data['nombre'] ?? '',
					'lastName'  => $form_data['apellido'] ?? '',
				),
			) ),
			'timeout' => 10,
		) );
		if ( $ac_list_id > 0 && ! is_wp_error( $contact_res ) ) {
			$c_body = json_decode( wp_remote_retrieve_body( $contact_res ), true );
			$cid    = $c_body['contact']['id'] ?? 0;
			if ( $cid ) {
				wp_remote_post( $ac_url . '/api/3/contactLists', array(
					'headers' => array( 'Api-Token' => $ac_key, 'Content-Type' => 'application/json' ),
					'body'    => json_encode( array(
						'contactList' => array(
							'list'    => $ac_list_id,
							'contact' => $cid,
							'status'  => 1,
						),
					) ),
					'timeout' => 10,
				) );
			}
		}
	}

	// Brevo (Sendinblue) integration
	$brevo_key     = get_option( 'velocita_brevo_api_key', '' );
	$brevo_list_id = ! empty( $config['brevoListId'] ) ? intval( $config['brevoListId'] ) : 0;
	if ( $brevo_key && $form_email ) {
		$brevo_body = array(
			'email'         => $form_email,
			'updateEnabled' => true,
			'attributes'    => array(
				'FIRSTNAME' => $form_data['nombre'] ?? '',
				'LASTNAME'  => $form_data['apellido'] ?? '',
			),
		);
		if ( $brevo_list_id > 0 ) {
			$brevo_body['listIds'] = array( $brevo_list_id );
		}
		wp_remote_post( 'https://api.brevo.com/v3/contacts', array(
			'headers' => array( 'api-key' => $brevo_key, 'Content-Type' => 'application/json' ),
			'body'    => json_encode( $brevo_body ),
			'timeout' => 10,
		) );
	}

	// 4. Redirect URL seguro
	$redirect_raw = ! empty( $config['redirectUrl'] ) ? esc_url_raw( $config['redirectUrl'] ) : '';
	$redirect     = velocita_builder_is_safe_redirect_url( $redirect_raw ) ? $redirect_raw : '';

	$success_message = ! empty( $config['formSuccessMessage'] ) ? sanitize_text_field( $config['formSuccessMessage'] ) : 'Formulario enviado correctamente.';
	$popup = array( 'enabled' => false, 'title' => '', 'message' => '' );
	if ( isset( $config['formPopup']['enabled'] ) && false !== $config['formPopup']['enabled'] ) {
		$popup = array(
			'enabled' => true,
			'title'   => ! empty( $config['formPopup']['title'] ) ? sanitize_text_field( $config['formPopup']['title'] ) : 'Mensaje enviado',
			'message' => ! empty( $config['formPopup']['message'] ) ? sanitize_text_field( $config['formPopup']['message'] ) : $success_message,
		);
	}

	wp_send_json_success(
		array(
			'message'       => $success_message,
			'redirect'      => $redirect,
			'popup'         => $popup,
			'submission_id' => $submission_id,
		)
	);
}

add_action( 'wp_ajax_velocita_submit_form', 'velocita_builder_submit_form' );

add_action( 'wp_ajax_nopriv_velocita_submit_form', 'velocita_builder_submit_form' );

function velocita_builder_find_form_config( $element_id, $post_id ) {
	// Endpoint publico: solo formularios de contenido publicado (o visible para
	// el usuario actual). Un borrador no debe aceptar envios ni disparar emails.
	$post = $post_id > 0 ? get_post( $post_id ) : null;
	$meta = ( $post && ( is_post_publicly_viewable( $post ) || current_user_can( 'read_post', $post_id ) ) )
		? get_post_meta( $post_id, '_velocita_elements_json', true )
		: '';
	if ( ! empty( $meta ) ) {
		$parsed = velocita_builder_decode_json_value( $meta );
		$found  = is_array( $parsed ) ? velocita_builder_find_element( $parsed, $element_id ) : null;
		// Solo elementos de tipo formulario (antes valia cualquier id: un
		// encabezado pasaba como "configuracion" y disparaba emails vacios).
		if ( $found && 'form' === ( $found['type'] ?? '' ) && isset( $found['content'] ) && is_array( $found['content'] ) ) {
			return $found['content'];
		}
	}

	// Formularios en plantillas (header/footer/popups/componentes): indice
	// cacheado en lugar de decodificar cientos de posts por peticion.
	$indexed = velocita_builder_find_indexed_element( 'form', (string) $element_id );
	if ( $indexed && isset( $indexed['content'] ) && is_array( $indexed['content'] ) ) {
		return $indexed['content'];
	}

	return array();
}

// Mailchimp settings page
function velocita_builder_mailchimp_settings() {
	add_options_page( __( 'Velocity Forms', 'velocity-builder' ), __( 'Velocity Forms', 'velocity-builder' ), 'manage_options', 'velocity-forms', function() {
		$notice = '';
		if ( isset( $_POST['velocita_mailchimp_api_key'] ) && wp_verify_nonce( $_POST['_wpnonce'], 'velocita_forms_save' ) ) {
			update_option( 'velocita_mailchimp_api_key', sanitize_text_field( wp_unslash( $_POST['velocita_mailchimp_api_key'] ) ) );
			$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Configuración guardada.</p></div>';
		}
		$api_key = get_option( 'velocita_mailchimp_api_key', '' );
		echo '<main class="wrap velocita-admin">';
		echo '<header class="vb-page-header"><span class="vb-eyebrow">Velocity Builder</span><h1>Velocity Forms</h1><p class="vb-page-desc">Clave de Mailchimp usada por los formularios. Para el resto de integraciones, usa Integraciones CRM.</p></header>';
		echo $notice;
		echo '<form method="post"><div class="vb-card"><div class="vb-card-header"><span class="vb-card-icon dashicons dashicons-email-alt" aria-hidden="true"></span><div class="vb-card-heading"><h2>Mailchimp</h2><p>Clave de API para la integración de formularios.</p></div></div><div class="vb-card-body">';
		echo '<div class="vb-form-grid"><div class="vb-field"><label class="vb-label" for="vb-forms-mailchimp">Mailchimp API Key</label><input id="vb-forms-mailchimp" type="text" name="velocita_mailchimp_api_key" value="' . esc_attr( $api_key ) . '" class="regular-text" placeholder="xxxxxxxx-usXX" autocomplete="off" /><p class="vb-help">Se usa para sincronizar los envíos con Mailchimp.</p></div></div>';
		echo '</div></div>';
		wp_nonce_field( 'velocita_forms_save' );
		echo '<div class="vb-actions"><input type="submit" class="button button-primary" value="Guardar"></div></form></main>';
	} );
}

add_action( 'admin_menu', 'velocita_builder_mailchimp_settings' );

// Localize AJAX URL + nonce for frontend forms
function velocita_builder_refresh_nonce() {
	$ip  = velocita_builder_client_ip();
	$key = 'velocita_refresh_nonce_rl_' . md5( $ip );
	$rl  = get_transient( $key );
	$rl  = is_array( $rl ) ? $rl : array( 'count' => 0, 'start' => time() );
	if ( (int) $rl['count'] >= 60 ) {
		wp_send_json_error( array( 'message' => __( 'Demasiadas solicitudes. Espera un minuto.', 'velocity-builder' ) ), 429 );
	}
	set_transient( $key, array( 'count' => (int) $rl['count'] + 1, 'start' => (int) $rl['start'] ), max( 1, 60 - ( time() - (int) $rl['start'] ) ) );

	wp_send_json_success( array(
		'nonces' => array(
			'velocita_form_action' => wp_create_nonce( 'velocita_form_action' ),
			'velocita_load_more'   => wp_create_nonce( 'velocita_load_more' ),
		),
	) );
}
add_action( 'wp_ajax_velocita_refresh_nonce', 'velocita_builder_refresh_nonce' );
add_action( 'wp_ajax_nopriv_velocita_refresh_nonce', 'velocita_builder_refresh_nonce' );

function velocita_builder_form_script() {
	if ( is_admin() ) return;
	// Only load the form handler when a Form widget can actually render.
	if ( ! velocita_builder_context_has_widget( 'form' ) ) return;

	$site_key = get_option( 'velocita_recaptcha_site_key', '' );
	if ( $site_key !== '' ) {
		wp_enqueue_script(
			'velocita-recaptcha',
			'https://www.google.com/recaptcha/api.js?render=' . rawurlencode( $site_key ),
			array(),
			null,
			true
		);
	}

	wp_register_script( 'velocity-forms', false );
	wp_enqueue_script( 'velocity-forms' );
	wp_add_inline_script( 'velocity-forms', '
		(function(){
			var ajax="' . esc_js( admin_url( 'admin-ajax.php' ) ) . '";
			function fieldName(el){return el.name||"";}
			function showStep(form,index){
				var steps=form.querySelectorAll(".vb-form-step");
				if(!steps.length)return;
				index=Math.max(0,Math.min(steps.length-1,index));
				for(var i=0;i<steps.length;i++){
					steps[i].style.display=i===index?"block":"none";
					steps[i].classList.toggle("is-active",i===index);
				}
				form.setAttribute("data-current-step",String(index));
				var focus=steps[index].querySelector("input:not([type=hidden]),select,textarea");
				if(focus){try{focus.focus({preventScroll:true});}catch(e){}}
			}
			function validateStep(step){
				if(!step)return true;
				var fields=step.querySelectorAll("input,select,textarea");
				for(var i=0;i<fields.length;i++){
					var field=fields[i];
					if(field.type==="hidden"||field.disabled)continue;
					if(!field.checkValidity()){field.reportValidity();return false;}
				}
				return true;
			}
			function setMessage(form,text,type){
				var box=form.querySelector(".vb-form-message");
				if(!box)return;
				box.textContent=text||"";
				box.style.color=type==="error"?"#dc2626":(type==="success"?"#15803d":"#475569");
			}
			function closePopup(){
				var popup=document.querySelector(".vb-form-popup-overlay");
				if(popup)popup.remove();
				document.documentElement.classList.remove("vb-form-no-scroll");
			}
			function openPopup(config,fallbackMessage){
				if(!config||!config.enabled)return false;
				closePopup();
				var overlay=document.createElement("div");
				overlay.className="vb-form-popup-overlay";
				overlay.style.cssText="position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:999999;display:flex;align-items:center;justify-content:center;padding:20px";
				var box=document.createElement("div");
				box.style.cssText="background:#fff;border-radius:16px;max-width:420px;width:100%;padding:28px;box-shadow:0 30px 80px rgba(15,23,42,.35);text-align:center;font-family:inherit";
				var title=document.createElement("h3");
				title.style.cssText="margin:0 0 8px;font-size:20px;color:#0f172a";
				title.textContent=config.title||"Mensaje enviado";
				var message=document.createElement("p");
				message.style.cssText="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569";
				message.textContent=config.message||fallbackMessage||"";
				var button=document.createElement("button");
				button.type="button";
				button.textContent="Cerrar";
				button.style.cssText="background:#4f46e5;color:#fff;border:0;border-radius:8px;padding:10px 20px;font-weight:600;cursor:pointer";
				button.addEventListener("click",closePopup);
				box.appendChild(title);box.appendChild(message);box.appendChild(button);
				overlay.appendChild(box);
				overlay.addEventListener("click",function(event){if(event.target===overlay)closePopup();});
				document.body.appendChild(overlay);
				document.documentElement.classList.add("vb-form-no-scroll");
				button.focus();
				return true;
			}
			document.addEventListener("keydown",function(event){if(event.key==="Escape")closePopup();});
			document.addEventListener("click",function(event){
				var next=event.target.closest(".vb-form-next");
				var prev=event.target.closest(".vb-form-prev");
				if(!next&&!prev)return;
				event.preventDefault();
				var form=(next||prev).closest(".vb-form");
				if(!form)return;
				var current=parseInt(form.getAttribute("data-current-step")||"0",10);
				var steps=form.querySelectorAll(".vb-form-step");
				if(next && !validateStep(steps[current]))return;
				showStep(form,current+(next?1:-1));
			});
			document.addEventListener("submit",function(event){
				var form=event.target.closest("form.vb-form");
				if(!form)return;
				event.preventDefault();

				// Validar todos los pasos antes de enviar.
				var steps=form.querySelectorAll(".vb-form-step");
				for(var i=0;i<steps.length;i++){
					if(!validateStep(steps[i])){showStep(form,i);return;}
				}

				var button=form.querySelector("button[type=submit]");
				var original=button?button.textContent:"Enviar";
				if(button){button.disabled=true;button.textContent="Enviando...";}
				setMessage(form,"","");
				var refreshing=null;
				function refreshNonces(){
					if(refreshing)return refreshing;
					var data=new FormData();
					data.append("action","velocita_refresh_nonce");
					refreshing=fetch(ajax,{method:"POST",body:data,credentials:"same-origin"})
						.then(function(response){return response.text();})
						.then(function(text){
							var body=null;
							try{body=JSON.parse(text);}catch(e){}
							if(body&&body.success&&body.data&&body.data.nonces){
								var nonce=body.data.nonces.velocita_form_action||"";
								var input=form.querySelector("input[name=\"vb_form_nonce\"]");
								if(nonce&&input)input.value=nonce;
								return true;
							}
							return false;
						})
						.catch(function(){return false;})
						.then(function(ok){refreshing=null;return ok;});
					return refreshing;
				}
				function send(extra,retried){
					var data=new FormData(form);
					data.append("action","velocita_submit_form");
					if(extra)data.append("vb_recaptcha",extra);
					return fetch(ajax,{method:"POST",body:data,credentials:"same-origin"})
						.then(function(response){
							return response.text().then(function(text){
								var body=null;
								try{body=JSON.parse(text);}catch(e){}
								return {status:response.status,body:body};
							});
						})
						.then(function(result){
							var body=result.body||{};
							var nonceFailed=!result.body||result.status===403;
							if(!retried&&nonceFailed){
								return refreshNonces().then(function(ok){
									if(ok)return send(extra,true);
									return result;
								});
							}
							if(!body.success){
								setMessage(form,(body.data&&body.data.message)||"No se pudo enviar el formulario.","error");
								return result;
							}
							var payload=body.data||{};
							form.reset();
							showStep(form,0);
							if(payload.redirect){window.location.href=payload.redirect;return result;}
							var popup=null;
							try{popup=JSON.parse(form.getAttribute("data-popup")||"null");}catch(e){}
							if(!openPopup(popup,payload.message)){
								setMessage(form,payload.message||"Formulario enviado correctamente.","success");
							}
							return result;
						});
				}
				function dispatch(extra){
					return refreshNonces().then(function(){return send(extra,false);})
						.catch(function(){setMessage(form,"Error de conexion. Intenta de nuevo.","error");})
						.finally(function(){if(button){button.disabled=false;button.textContent=original;}});
				}

				if(form.getAttribute("data-recaptcha")&&window.grecaptcha&&form.getAttribute("data-sitekey")){
					var key=form.getAttribute("data-sitekey");
					try{
						grecaptcha.ready(function(){
							grecaptcha.execute(key,{action:"velocita_form"}).then(function(token){dispatch(token);}).catch(function(){dispatch("");});
						});
					}catch(e){dispatch("");}
				}else{
					dispatch("");
				}
			},true);
		})();
	' );
}

add_action( 'wp_enqueue_scripts', 'velocita_builder_form_script' );

function velocita_builder_render_form_widget( $el, $children_html, $base_class, $resolve_text, $post_id ) {
	$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
	$el_id   = isset( $el['id'] ) ? sanitize_html_class( $el['id'] ) : 'form';
	$title   = isset( $content['text'] ) ? esc_html( $content['text'] ) : 'Formulario';
	$desc    = isset( $content['subtext'] ) ? wp_kses_post( $content['subtext'] ) : '';
	$fields  = velocita_builder_sanitize_form_fields( isset( $content['formFields'] ) ? $content['formFields'] : array() );

	if ( empty( $fields ) ) {
		$fields = array(
			array( 'id' => 'f-nombre', 'type' => 'text', 'label' => __( 'Nombre', 'velocity-builder' ), 'name' => 'nombre', 'placeholder' => '', 'required' => true, 'width' => '50', 'options' => array(), 'defaultValue' => '', 'accept' => '', 'help' => '', 'step' => 1 ),
			array( 'id' => 'f-email', 'type' => 'email', 'label' => __( 'Email', 'velocity-builder' ), 'name' => 'email', 'placeholder' => '', 'required' => true, 'width' => '50', 'options' => array(), 'defaultValue' => '', 'accept' => '', 'help' => '', 'step' => 1 ),
			array( 'id' => 'f-telefono', 'type' => 'tel', 'label' => __( 'Telefono', 'velocity-builder' ), 'name' => 'telefono', 'placeholder' => '', 'required' => false, 'width' => '50', 'options' => array(), 'defaultValue' => '', 'accept' => '', 'help' => '', 'step' => 1 ),
			array( 'id' => 'f-mensaje', 'type' => 'textarea', 'label' => __( 'Mensaje', 'velocity-builder' ), 'name' => 'mensaje', 'placeholder' => '', 'required' => true, 'width' => '100', 'options' => array(), 'defaultValue' => '', 'accept' => '', 'help' => '', 'step' => 1 ),
		);
	}

	$max_step = 1;
	foreach ( $fields as $field ) {
		$max_step = max( $max_step, intval( $field['step'] ) );
	}
	$step_configs = isset( $content['formSteps'] ) && is_array( $content['formSteps'] ) ? $content['formSteps'] : array();
	$step_count   = max( 1, min( 6, max( $max_step, count( $step_configs ), ! empty( $content['steps'] ) ? intval( $content['steps'] ) : 1 ) ) );
	$submit_label = ! empty( $content['formSubmitLabel'] ) ? $content['formSubmitLabel'] : ( ! empty( $content['label'] ) ? $content['label'] : 'Enviar' );
	$success      = ! empty( $content['formSuccessMessage'] ) ? $content['formSuccessMessage'] : 'Formulario enviado correctamente.';
	$redirect_raw = ! empty( $content['redirectUrl'] ) ? esc_url_raw( $content['redirectUrl'] ) : '';
	$redirect     = velocita_builder_is_safe_redirect_url( $redirect_raw ) ? $redirect_raw : '';
	$honeypot     = ! isset( $content['formHoneypot'] ) || false !== $content['formHoneypot'];
	$site_key     = get_option( 'velocita_recaptcha_site_key', '' );
	$recaptcha    = ( ! isset( $content['formRecaptcha'] ) || false !== $content['formRecaptcha'] ) && $site_key !== '';
	$popup        = array(
		'enabled' => isset( $content['formPopup']['enabled'] ) && false !== $content['formPopup']['enabled'],
		'title'   => isset( $content['formPopup']['title'] ) ? $content['formPopup']['title'] : 'Mensaje enviado',
		'message' => isset( $content['formPopup']['message'] ) ? $content['formPopup']['message'] : $success,
	);

	$form_id = 'vb-form-' . $el_id;
	$html    = '<div class="' . esc_attr( $base_class ) . '">';
	if ( ! empty( $content['text'] ) ) {
		$html .= '<h3 style="font-size:20px;font-weight:700;margin:0 0 6px 0">' . $title . '</h3>';
	}
	if ( $desc !== '' ) {
		$html .= '<p style="font-size:13px;color:#64748b;margin:0 0 16px 0">' . $desc . '</p>';
	}

	$html .= '<form id="' . esc_attr( $form_id ) . '" class="vb-form" method="post" enctype="multipart/form-data" data-vb-form data-current-step="0" data-steps="' . $step_count . '" data-success="' . esc_attr( $success ) . '" data-redirect="' . esc_attr( $redirect ) . '" data-popup="' . esc_attr( wp_json_encode( $popup ) ) . '" aria-describedby="' . esc_attr( $form_id ) . '-message"' . ( $recaptcha ? ' data-recaptcha="1" data-sitekey="' . esc_attr( $site_key ) . '"' : '' ) . '>';
	$html .= '<input type="hidden" name="action" value="velocita_submit_form">';
	$html .= '<input type="hidden" name="vb_element_id" value="' . esc_attr( $el_id ) . '">';
	$html .= '<input type="hidden" name="vb_post_id" value="' . intval( $post_id ) . '">';
	$html .= wp_nonce_field( 'velocita_form_action', 'vb_form_nonce', true, false );
	if ( $honeypot ) {
		$html .= '<input type="text" name="vb_hp_check" value="" tabindex="-1" autocomplete="off" style="position:absolute !important;left:-9999px !important;width:1px;height:1px;opacity:0" aria-hidden="true">';
	}

	for ( $step = 1; $step <= $step_count; $step++ ) {
		$step_fields = array_values( array_filter( $fields, function( $field ) use ( $step ) { return intval( $field['step'] ) === $step; } ) );
		$config      = isset( $step_configs[ $step - 1 ] ) && is_array( $step_configs[ $step - 1 ] ) ? $step_configs[ $step - 1 ] : array();
		$html .= '<div class="vb-form-step' . ( 1 === $step ? ' is-active' : '' ) . '" data-step="' . $step . '"' . ( 1 === $step ? '' : ' style="display:none"' ) . '>';
		if ( $step_count > 1 ) {
			$html .= '<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;margin-bottom:4px"><span>Paso ' . $step . ' de ' . $step_count . '</span><span>' . esc_html( isset( $config['title'] ) ? $config['title'] : '' ) . '</span></div><div style="height:5px;background:#e2e8f0;border-radius:999px;overflow:hidden"><div style="height:100%;width:' . round( ( $step / $step_count ) * 100 ) . '%;background:#6366f1"></div></div></div>';
		}
		if ( ! empty( $config['description'] ) ) {
			$html .= '<p style="font-size:11px;color:#64748b;margin:0 0 12px">' . esc_html( $config['description'] ) . '</p>';
		}
		$html .= '<div class="vb-form-grid" style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:10px 12px">';
		foreach ( $step_fields as $field ) {
			$html .= velocita_builder_render_form_field( $field );
		}
		$html .= '</div>';

		if ( $step_count > 1 ) {
			$html .= '<div style="display:flex;gap:8px;margin-top:14px">';
			if ( $step > 1 ) {
				$html .= '<button type="button" class="vb-form-prev" style="padding:9px 16px;background:#e2e8f0;color:#334155;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer">Anterior</button>';
			}
			if ( $step < $step_count ) {
				$html .= '<button type="button" class="vb-form-next" style="margin-inline-start:auto;padding:9px 16px;background:#4338ca;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer">Siguiente</button>';
			}
			$html .= '</div>';
		}

		if ( $step === $step_count ) {
			$html .= '<button type="submit" class="vb-form-submit" style="width:100%;margin-top:14px;padding:11px;background:#4338ca;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer">' . esc_html( $submit_label ) . '</button>';
			$html .= '<div id="' . esc_attr( $form_id ) . '-message" class="vb-form-message" role="status" aria-live="polite" aria-atomic="true" style="margin-top:10px;font-size:12px"></div>';
		}
		$html .= '</div>';
	}

	$html .= '</form></div>';
	return $html;
}

/**
 * Id DOM estable y unico para un campo de formulario (sin cambiar el name).
 */
function velocita_builder_form_field_dom_id( $name, $field_key = '' ) {
	// Preferimos el id estable del campo (f-nombre) para no duplicar ids si
	// hay dos formularios con el mismo nombre en la misma pagina.
	$slug = sanitize_html_class( '' !== (string) $field_key ? (string) $field_key : (string) $name );
	if ( '' === $slug ) {
		$slug = 'campo';
	}
	return 'vb-field-' . $slug;
}

function velocita_builder_render_form_field( $field ) {
	$type        = isset( $field['type'] ) ? $field['type'] : 'text';
	$label       = isset( $field['label'] ) ? $field['label'] : '';
	$name        = isset( $field['name'] ) ? $field['name'] : 'campo';
	$input_name  = 'vb_field_' . $name;
	$required    = ! empty( $field['required'] );
	$placeholder = isset( $field['placeholder'] ) ? $field['placeholder'] : '';
	$options     = isset( $field['options'] ) && is_array( $field['options'] ) ? $field['options'] : array();
	$width       = isset( $field['width'] ) ? $field['width'] : '100';
	$span        = '50' === $width ? 6 : ( '33' === $width ? 4 : 12 );
	$help        = isset( $field['help'] ) ? $field['help'] : '';
	$default     = isset( $field['defaultValue'] ) ? $field['defaultValue'] : '';
	$accept      = isset( $field['accept'] ) ? $field['accept'] : '';
	$req         = $required ? ' required' : '';
	$req_mark    = $required ? '<span style="color:#ef4444"> *</span>' : '';
	$field_id    = velocita_builder_form_field_dom_id( $name, isset( $field['id'] ) ? $field['id'] : '' );
	$help_id     = $field_id . '-help';
	$help_attr   = $help !== '' ? ' aria-describedby="' . esc_attr( $help_id ) . '"' : '';
	$help_html   = $help !== '' ? '<p id="' . esc_attr( $help_id ) . '" style="font-size:10px;color:#94a3b8;margin:4px 0 0">' . esc_html( $help ) . '</p>' : '';
	$input_style = 'width:100%;padding:9px 12px;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;box-sizing:border-box;background:#fff;color:#0f172a';
	$label_style = 'font-size:12px;font-weight:600;display:block;margin-bottom:4px;color:#475569';

	$html = '<div class="vb-form-field" data-field="' . esc_attr( $name ) . '" data-type="' . esc_attr( $type ) . '" style="grid-column:span ' . $span . '">';

	if ( 'hidden' === $type ) {
		$html .= '<input type="hidden" id="' . esc_attr( $field_id ) . '" name="' . esc_attr( $input_name ) . '" value="' . esc_attr( $default ) . '">';
		$html .= '</div>';
		return $html;
	}

	if ( 'checkbox' === $type ) {
		$html .= '<label for="' . esc_attr( $field_id ) . '" style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:#334155;padding-top:4px">';
		$html .= '<input type="checkbox" id="' . esc_attr( $field_id ) . '" name="' . esc_attr( $input_name ) . '" value="1"' . ( $required ? ' required' : '' ) . $help_attr . ' style="margin-top:2px">';
		$html .= '<span>' . esc_html( $label ) . $req_mark . '</span></label>';
		if ( $help ) {
			$html .= $help_html;
		}
		$html .= '</div>';
		return $html;
	}

	if ( 'radio' === $type ) {
		$html .= '<fieldset class="vb-form-options" style="border:0;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:12px"';
		$html .= $help_attr . '>';
		$html .= '<legend style="' . esc_attr( $label_style ) . 'padding:0">' . esc_html( $label ) . $req_mark . '</legend>';
		foreach ( $options as $option_index => $option ) {
			$option_id = $field_id . '-' . ( intval( $option_index ) + 1 );
			$html .= '<label for="' . esc_attr( $option_id ) . '" style="display:flex;align-items:center;gap:5px;font-size:12px;color:#334155"><input type="radio" id="' . esc_attr( $option_id ) . '" name="' . esc_attr( $input_name ) . '" value="' . esc_attr( $option ) . '"' . ( $default === $option ? ' checked' : '' ) . $req . '> ' . esc_html( $option ) . '</label>';
		}
		$html .= '</fieldset>';
		if ( $help ) {
			$html .= $help_html;
		}
		$html .= '</div>';
		return $html;
	}

	$html .= '<label for="' . esc_attr( $field_id ) . '" style="' . esc_attr( $label_style ) . '">' . esc_html( $label ) . $req_mark . '</label>';

	if ( 'textarea' === $type ) {
		$html .= '<textarea id="' . esc_attr( $field_id ) . '" name="' . esc_attr( $input_name ) . '" placeholder="' . esc_attr( $placeholder ) . '"' . $req . $help_attr . ' style="' . esc_attr( $input_style ) . ';min-height:90px;resize:vertical">' . esc_textarea( $default ) . '</textarea>';
	} elseif ( 'select' === $type ) {
		$html .= '<select id="' . esc_attr( $field_id ) . '" name="' . esc_attr( $input_name ) . '"' . $req . $help_attr . ' style="' . esc_attr( $input_style ) . '">';
		$html .= '<option value="">' . esc_html( $placeholder !== '' ? $placeholder : 'Selecciona...' ) . '</option>';
		foreach ( $options as $option ) {
			$html .= '<option value="' . esc_attr( $option ) . '"' . selected( $default, $option, false ) . '>' . esc_html( $option ) . '</option>';
		}
		$html .= '</select>';
	} elseif ( 'file' === $type ) {
		$html .= '<input type="file" id="' . esc_attr( $field_id ) . '" name="' . esc_attr( $input_name ) . '"' . ( $accept !== '' ? ' accept="' . esc_attr( $accept ) . '"' : '' ) . $req . $help_attr . ' style="' . esc_attr( $input_style ) . ';padding:7px">';
	} else {
		$input_type = in_array( $type, array( 'email', 'tel', 'date', 'number' ), true ) ? $type : 'text';
		$html .= '<input type="' . esc_attr( $input_type ) . '" id="' . esc_attr( $field_id ) . '" name="' . esc_attr( $input_name ) . '" value="' . esc_attr( $default ) . '" placeholder="' . esc_attr( $placeholder ) . '"' . $req . $help_attr . ' style="' . esc_attr( $input_style ) . '">';
	}

	if ( $help ) {
		$html .= $help_html;
	}
	$html .= '</div>';
	return $html;
}

// Multi-step form support: update form renderer
function velocita_builder_update_form_renderer() {
	// Re-register form widget con campos configurables y multi-step real.
	if ( isset( $GLOBALS['velocita_widget_registry']['form'] ) ) {
		$GLOBALS['velocita_widget_registry']['form'] = 'velocita_builder_render_form_widget';
	}
}

add_action( 'init', 'velocita_builder_update_form_renderer', 30 );

function velocita_builder_submissions_menu() {
	add_submenu_page(
		'velocity-builder',
		__( 'Envíos de formularios', 'velocity-builder' ),
		__( 'Formularios', 'velocity-builder' ),
		'manage_options',
		'velocity-form-submissions',
		'velocita_builder_render_submissions_page'
	);
}

add_action( 'admin_menu', 'velocita_builder_submissions_menu', 24 );

function velocita_builder_render_submissions_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	global $wpdb;
	$table    = velocita_builder_submissions_table();
	$per_page = 30;
	$total    = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$table}" );
	$pages    = max( 1, (int) ceil( $total / $per_page ) );
	$paged    = isset( $_GET['paged'] ) ? intval( $_GET['paged'] ) : 1;
	$paged    = max( 1, min( $pages, $paged ) );
	$offset   = ( $paged - 1 ) * $per_page;
	$rows     = $wpdb->get_results( $wpdb->prepare(
		"SELECT * FROM {$table} ORDER BY id DESC LIMIT %d OFFSET %d",
		$per_page,
		$offset
	) );

	$notice = '';
	if ( isset( $_GET['vb_notice'] ) ) {
		$type = sanitize_key( wp_unslash( $_GET['vb_notice'] ) );
		if ( 'deleted' === $type ) {
			$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Envío eliminado junto con sus archivos privados.</p></div>';
		} elseif ( 'not_found' === $type ) {
			$notice = '<div class="notice notice-warning is-dismissible" role="status" aria-live="polite"><p>El envío ya no existe.</p></div>';
		} elseif ( 'migrated' === $type ) {
			$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Migración completada: ' . intval( $_GET['moved'] ?? 0 ) . ' archivos movidos, ' . intval( $_GET['missing'] ?? 0 ) . ' no encontrados.</p></div>';
		} elseif ( 'dsar_deleted' === $type ) {
			$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Envíos eliminados: ' . intval( $_GET['count'] ?? 0 ) . '. Solo se borraron los archivos de la carpeta privada.</p></div>';
		} elseif ( 'dsar_confirm' === $type ) {
			$notice = '<div class="notice notice-warning is-dismissible" role="status" aria-live="polite"><p>Marca la casilla de confirmación para borrar los envíos del email.</p></div>';
		} elseif ( 'dsar_invalid_email' === $type ) {
			$notice = '<div class="notice notice-warning is-dismissible" role="status" aria-live="polite"><p>El email indicado no es válido.</p></div>';
		}
	}

	$migrate_url = wp_nonce_url(
		admin_url( 'admin-post.php?action=velocita_migrate_submission_files' ),
		'velocita_migrate_submission_files'
	);
	$export_url = wp_nonce_url(
		admin_url( 'admin-post.php?action=velocita_export_submissions' ),
		'velocita_export_submissions'
	);

	echo '<main class="wrap velocita-admin">';
	echo '<header class="vb-page-header"><span class="vb-eyebrow">Velocity Builder</span><h1>Envíos de formularios</h1><p class="vb-page-desc">Registro de envíos guardados en la base de datos de WordPress. Retención: ' . intval( velocita_builder_forms_retention_days() ) . ' días.</p></header>';
	echo $notice;
	echo '<div class="vb-actions" style="margin-bottom:12px"><a class="button" href="' . esc_url( $migrate_url ) . '" onclick="return confirm(\'¿Mover los archivos públicos antiguos a la carpeta privada? No se borrará ningún envío.\');">Migrar archivos públicos antiguos</a> <a class="button" href="' . esc_url( $export_url ) . '">Exportar todos los envíos (CSV)</a></div>';

	$admin_post_url = admin_url( 'admin-post.php' );
	echo '<div class="vb-card vb-dsar-card"><div class="vb-card-header"><span class="vb-card-icon dashicons dashicons-privacy" aria-hidden="true"></span><div class="vb-card-heading"><h2>Privacidad y derechos del interesado</h2><p>Exporta o elimina los envíos asociados a un email. La exportación descarga un CSV privado; el borrado elimina filas y archivos de <code>velocita-private</code>.</p></div></div><div class="vb-card-body">';
	echo '<div class="vb-dsar-grid">';
	echo '<form method="get" action="' . esc_url( $admin_post_url ) . '" class="vb-dsar-form"><input type="hidden" name="action" value="velocita_export_submissions" />';
	wp_nonce_field( 'velocita_export_submissions' );
	echo '<label class="vb-label" for="vb-dsar-export-email">Exportar envíos de un email</label><input type="email" id="vb-dsar-export-email" name="email" class="regular-text" autocomplete="email" required /><button type="submit" class="button">Exportar CSV del email</button></form>';

	echo '<form method="post" action="' . esc_url( $admin_post_url ) . '" class="vb-dsar-form" onsubmit="return confirm(\'¿Eliminar todos los envíos de este email y sus archivos privados? Esta acción no se puede deshacer.\');"><input type="hidden" name="action" value="velocita_delete_submissions_email" />';
	wp_nonce_field( 'velocita_delete_submissions_email' );
	echo '<label class="vb-label" for="vb-dsar-delete-email">Eliminar envíos de un email</label><input type="email" id="vb-dsar-delete-email" name="email" class="regular-text" autocomplete="email" required />';
	echo '<label class="vb-dsar-confirm"><input type="checkbox" name="velocita_confirm" value="1" required /> Confirmo el borrado de los envíos de este email.</label>';
	echo '<button type="submit" class="button button-link-delete">Eliminar envíos del email</button></form>';
	echo '</div></div></div>';

	if ( empty( $rows ) ) {
		echo '<div class="vb-empty"><span class="vb-empty-icon" aria-hidden="true">&#9993;</span><h2>Aún no hay envíos registrados</h2><p>Cuando un formulario reciba su primer envío aparecerá aquí con sus campos, archivos y datos de contacto.</p></div></main>';
		return;
	}

	echo '<div class="vb-card"><div class="vb-card-header"><span class="vb-card-icon dashicons dashicons-feedback" aria-hidden="true"></span><div class="vb-card-heading"><h2>Envíos recibidos</h2><p>Página ' . intval( $paged ) . ' de ' . intval( $pages ) . '. Total: ' . intval( $total ) . '.</p></div><span class="vb-badge is-neutral">' . esc_html( $total ) . '</span></div><div class="vb-card-body"><div class="vb-table-wrap"><table class="vb-sub-table widefat striped"><caption class="screen-reader-text">Envíos de formularios</caption><thead><tr><th scope="col">#</th><th scope="col">Formulario</th><th scope="col">Página</th><th scope="col">Email</th><th scope="col">Fecha</th><th scope="col">Detalle</th></tr></thead><tbody>';
	foreach ( $rows as $row ) {
		$data = json_decode( $row->data, true );
		$values = isset( $data['values'] ) && is_array( $data['values'] ) ? $data['values'] : array();
		$files  = json_decode( $row->files, true );
		$delete_url = wp_nonce_url(
			admin_url( 'admin-post.php?action=velocita_delete_submission&sub=' . intval( $row->id ) ),
			'velocita_delete_submission_' . intval( $row->id )
		);
		echo '<tr>';
		echo '<td>' . intval( $row->id ) . '</td>';
		echo '<td>' . esc_html( $row->form_name ? $row->form_name : $row->form_id ) . '</td>';
		echo '<td>' . ( $row->post_id ? '<a href="' . esc_url( get_edit_post_link( $row->post_id ) ) . '">#' . intval( $row->post_id ) . '</a>' : '-' ) . '</td>';
		echo '<td>' . esc_html( $row->email ) . '</td>';
		echo '<td class="vb-mono">' . esc_html( $row->created_at ) . '</td>';
		echo '<td><details><summary>Ver datos</summary><dl class="vb-sub-values">';
		foreach ( $values as $label => $value ) {
			echo '<dt>' . esc_html( $label ) . '</dt><dd>' . nl2br( esc_html( $value ) ) . '</dd>';
		}
		if ( is_array( $files ) ) {
			foreach ( $files as $file_name => $file ) {
				if ( is_array( $file ) ) {
					// Archivo privado: descarga protegida (permiso + nonce).
					$dl = wp_nonce_url( admin_url( 'admin-post.php?action=velocita_submission_file&sub=' . intval( $row->id ) . '&field=' . rawurlencode( $file_name ) ), 'velocita_submission_file_' . intval( $row->id ) . '_' . $file_name );
					echo '<dt>Archivo (' . esc_html( $file_name ) . ')</dt><dd class="vb-sub-files"><a href="' . esc_url( $dl ) . '">' . esc_html( $file['name'] ?? 'Descargar' ) . '</a></dd>';
				} else {
					// Envios antiguos: URL publica en uploads.
					echo '<dt>Archivo (' . esc_html( $file_name ) . ')</dt><dd class="vb-sub-files"><a href="' . esc_url( $file ) . '" target="_blank" rel="noopener">' . esc_html( $file ) . '</a> <em>(público)</em></dd>';
				}
			}
		}
		echo '</dl><p class="vb-sub-meta">IP: ' . esc_html( $row->ip ) . ' · ' . esc_html( $row->user_agent ) . '</p>';
		echo '<p><a class="button button-link-delete" href="' . esc_url( $delete_url ) . '" onclick="return confirm(\'¿Eliminar este envío y sus archivos privados? Esta acción no se puede deshacer.\');">Eliminar envío</a></p>';
		echo '</details></td>';
		echo '</tr>';
	}
	echo '</tbody></table></div></div></div>';

	if ( $pages > 1 ) {
		$base = admin_url( 'admin.php?page=velocity-form-submissions' );
		echo '<nav class="vb-actions" aria-label="Paginación de envíos" style="margin-top:14px">';
		if ( $paged > 1 ) {
			echo '<a class="button" href="' . esc_url( add_query_arg( 'paged', $paged - 1, $base ) ) . '">« Anterior</a> ';
		}
		$start = max( 1, $paged - 2 );
		$end   = min( $pages, $paged + 2 );
		for ( $i = $start; $i <= $end; $i++ ) {
			if ( $i === $paged ) {
				echo '<span class="button button-primary" aria-current="page">' . intval( $i ) . '</span> ';
			} else {
				echo '<a class="button" href="' . esc_url( add_query_arg( 'paged', $i, $base ) ) . '">' . intval( $i ) . '</a> ';
			}
		}
		if ( $paged < $pages ) {
			echo '<a class="button" href="' . esc_url( add_query_arg( 'paged', $paged + 1, $base ) ) . '">Siguiente »</a>';
		}
		echo '</nav>';
	}

	echo '</main>';
}

function velocita_builder_crm_settings_menu() {
	add_submenu_page(
		'velocity-builder',
		__( 'Integraciones CRM', 'velocity-builder' ),
		__( 'Integraciones CRM', 'velocity-builder' ),
		'manage_options',
		'velocity-crm-settings',
		'velocita_builder_crm_settings_page'
	);
}

add_action( 'admin_menu', 'velocita_builder_crm_settings_menu', 25 );

function velocita_builder_crm_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) return;

	$notice = '';
	if ( isset( $_POST['velocita_save_crm'] ) && check_admin_referer( 'velocita_crm_settings_nonce' ) ) {
		update_option( 'velocita_mailchimp_api_key', sanitize_text_field( wp_unslash( $_POST['velocita_mailchimp_api_key'] ?? '' ) ), false );
		update_option( 'velocita_convertkit_api_key', sanitize_text_field( wp_unslash( $_POST['velocita_convertkit_api_key'] ?? '' ) ), false );
		update_option( 'velocita_ac_api_url', esc_url_raw( wp_unslash( $_POST['velocita_ac_api_url'] ?? '' ) ), false );
		update_option( 'velocita_ac_api_key', sanitize_text_field( wp_unslash( $_POST['velocita_ac_api_key'] ?? '' ) ), false );
		update_option( 'velocita_brevo_api_key', sanitize_text_field( wp_unslash( $_POST['velocita_brevo_api_key'] ?? '' ) ), false );
		update_option( 'velocita_recaptcha_site_key', sanitize_text_field( wp_unslash( $_POST['velocita_recaptcha_site_key'] ?? '' ) ), false );
		update_option( 'velocita_recaptcha_secret_key', sanitize_text_field( wp_unslash( $_POST['velocita_recaptcha_secret_key'] ?? '' ) ), false );
		$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Claves API de CRM guardadas correctamente.</p></div>';
	}

	$mc_key    = get_option( 'velocita_mailchimp_api_key', '' );
	$ck_key    = get_option( 'velocita_convertkit_api_key', '' );
	$ac_url    = get_option( 'velocita_ac_api_url', '' );
	$ac_key    = get_option( 'velocita_ac_api_key', '' );
	$brevo_key = get_option( 'velocita_brevo_api_key', '' );
	$rc_site   = get_option( 'velocita_recaptcha_site_key', '' );
	$rc_secret = get_option( 'velocita_recaptcha_secret_key', '' );

	echo '<main class="wrap velocita-admin">';
	echo '<header class="vb-page-header"><span class="vb-eyebrow">Velocity Builder</span><h1>Integraciones CRM y email marketing</h1><p class="vb-page-desc">Conecta los formularios con tu CRM, email marketing y reCAPTCHA. Las claves se guardan como opciones de WordPress.</p></header>';
	echo $notice;
	echo '<form method="post" action="">';
	wp_nonce_field( 'velocita_crm_settings_nonce' );

	echo '<div class="vb-card"><div class="vb-card-header"><span class="vb-card-icon dashicons dashicons-email" aria-hidden="true"></span><div class="vb-card-heading"><h2>Email marketing</h2><p>Claves de Mailchimp, ConvertKit y Brevo.</p></div></div><div class="vb-card-body">';
	echo '<div class="vb-form-grid">';
	echo '<div class="vb-field"><label class="vb-label" for="vb-mailchimp-key">Mailchimp API Key</label><input id="vb-mailchimp-key" type="text" name="velocita_mailchimp_api_key" value="' . esc_attr( $mc_key ) . '" class="regular-text" autocomplete="off"></div>';
	echo '<div class="vb-field"><label class="vb-label" for="vb-convertkit-key">ConvertKit API Key</label><input id="vb-convertkit-key" type="text" name="velocita_convertkit_api_key" value="' . esc_attr( $ck_key ) . '" class="regular-text" autocomplete="off"></div>';
	echo '<div class="vb-field"><label class="vb-label" for="vb-brevo-key">Brevo (Sendinblue) API Key</label><input id="vb-brevo-key" type="text" name="velocita_brevo_api_key" value="' . esc_attr( $brevo_key ) . '" class="regular-text" autocomplete="off"></div>';
	echo '</div></div></div>';

	echo '<div class="vb-card"><div class="vb-card-header"><span class="vb-card-icon dashicons dashicons-networking" aria-hidden="true"></span><div class="vb-card-heading"><h2>ActiveCampaign</h2><p>URL de la cuenta y clave de API.</p></div></div><div class="vb-card-body">';
	echo '<div class="vb-form-grid">';
	echo '<div class="vb-field"><label class="vb-label" for="vb-ac-url">ActiveCampaign API URL</label><input id="vb-ac-url" type="url" name="velocita_ac_api_url" value="' . esc_attr( $ac_url ) . '" class="regular-text" placeholder="https://cuenta.api-us1.com"></div>';
	echo '<div class="vb-field"><label class="vb-label" for="vb-ac-key">ActiveCampaign API Key</label><input id="vb-ac-key" type="text" name="velocita_ac_api_key" value="' . esc_attr( $ac_key ) . '" class="regular-text" autocomplete="off"></div>';
	echo '</div></div></div>';

	echo '<div class="vb-card"><div class="vb-card-header"><span class="vb-card-icon dashicons dashicons-shield-alt" aria-hidden="true"></span><div class="vb-card-heading"><h2>reCAPTCHA v3</h2><p>Protección de los formularios con reCAPTCHA activado.</p></div></div><div class="vb-card-body">';
	echo '<div class="vb-form-grid">';
	echo '<div class="vb-field"><label class="vb-label" for="vb-recaptcha-site">Site Key</label><input id="vb-recaptcha-site" type="text" name="velocita_recaptcha_site_key" value="' . esc_attr( $rc_site ) . '" class="regular-text" placeholder="6Le..." autocomplete="off"><p class="vb-help">Se usa en los formularios con reCAPTCHA activado.</p></div>';
	echo '<div class="vb-field"><label class="vb-label" for="vb-recaptcha-secret">Secret Key</label><input id="vb-recaptcha-secret" type="text" name="velocita_recaptcha_secret_key" value="' . esc_attr( $rc_secret ) . '" class="regular-text" placeholder="6Le..." autocomplete="off"><p class="vb-help">Verificación server-side en cada envío.</p></div>';
	echo '</div></div></div>';

	echo '<div class="vb-actions"><input type="submit" name="velocita_save_crm" class="button button-primary" value="Guardar ajustes CRM"></div>';
	echo '</form></main>';
}
