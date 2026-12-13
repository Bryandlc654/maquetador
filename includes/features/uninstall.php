<?php
/**
 * Velocity Builder - features/uninstall
 *
 * Limpieza completa y opcional (dry-run) de los datos del plugin. Se carga
 * desde uninstall.php sin arrancar el plugin, y tambien desde el bootstrap
 * para que CLI/tests puedan reutilizarla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Respeta VELOCITY_KEEP_DATA_ON_UNINSTALL=true.
 *
 * @return bool
 */
function velocita_builder_keep_data_on_uninstall() {
	return defined( 'VELOCITY_KEEP_DATA_ON_UNINSTALL' ) && true === (bool) VELOCITY_KEEP_DATA_ON_UNINSTALL;
}

/**
 * Tipos de contenido propios del plugin.
 *
 * @return array
 */
function velocita_builder_uninstall_post_types() {
	return array(
		'velocita_layout',
		'velocita_template',
		'velocita_loop_item',
		'velocita_global',
		'velocita_popup',
		'velocita_component',
	);
}

/**
 * Tablas propias (sin prefijo).
 *
 * @return array
 */
function velocita_builder_uninstall_tables() {
	return array(
		'velocita_audit_log',
		'velocita_ab_stats',
		'velocita_form_submissions',
		'velocity_rate_limits',
	);
}

/**
 * Eventos cron propios.
 *
 * @return array
 */
function velocita_builder_uninstall_cron_events() {
	return array(
		'velocita_builder_forms_purge',
		'velocita_builder_audit_purge',
		'velocita_builder_ab_stats_cleanup',
		'velocita_builder_rebuild_element_index_event',
		'velocita_license_daily_check',
		'velocita_rate_limits_cleanup',
		'velocita_process_form_integrations',
	);
}

/**
 * Patrones de opciones/transients que pertenecen al plugin.
 *
 * @return array
 */
function velocita_builder_uninstall_option_prefixes() {
	return array(
		'velocita_',
		'velocity_',
		'_transient_velocita_',
		'_transient_velocity_',
		'_transient_timeout_velocita_',
		'_transient_timeout_velocity_',
		'_site_transient_velocita_',
		'_site_transient_velocity_',
		'_site_transient_timeout_velocita_',
		'_site_transient_timeout_velocity_',
	);
}

/**
 * Borra recursivamente un directorio sin seguir enlaces simbolicos.
 *
 * @param string $path    Ruta.
 * @param bool   $dry_run Solo contar.
 * @param int    $files   Contador de archivos.
 * @param int    $dirs    Contador de directorios.
 * @return void
 */
function velocita_builder_uninstall_delete_dir( $path, $dry_run, &$files, &$dirs ) {
	if ( is_link( $path ) ) {
		if ( ! $dry_run ) {
			@unlink( $path ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}
		++$files;
		return;
	}
	if ( ! is_dir( $path ) ) {
		return;
	}

	$items = @scandir( $path ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
	if ( ! is_array( $items ) ) {
		return;
	}
	foreach ( $items as $item ) {
		if ( '.' === $item || '..' === $item ) {
			continue;
		}
		$child = $path . DIRECTORY_SEPARATOR . $item;
		if ( is_link( $child ) ) {
			// Nunca se recorre el destino de un symlink.
			if ( ! $dry_run ) {
				@unlink( $child ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
			}
			++$files;
			continue;
		}
		if ( is_dir( $child ) ) {
			velocita_builder_uninstall_delete_dir( $child, $dry_run, $files, $dirs );
			continue;
		}
		if ( ! $dry_run ) {
			@unlink( $child ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}
		++$files;
	}

	if ( ! $dry_run ) {
		@rmdir( $path ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
	}
	++$dirs;
}

/**
 * Limpia los datos de un sitio (ya seleccionado con switch_to_blog).
 *
 * @param bool  $dry_run Solo contar.
 * @param array $counts  Contadores acumulados.
 * @return void
 */
function velocita_builder_uninstall_clean_site( $dry_run, array &$counts ) {
	global $wpdb;

	// 1. Opciones y transients del sitio.
	$conditions = array();
	foreach ( velocita_builder_uninstall_option_prefixes() as $prefix ) {
		$conditions[] = $wpdb->prepare( 'option_name LIKE %s', $wpdb->esc_like( $prefix ) . '%' );
	}
	if ( $conditions ) {
		$sql  = "SELECT option_name FROM {$wpdb->options} WHERE " . implode( ' OR ', $conditions );
		$rows = $wpdb->get_col( $sql );
		foreach ( (array) $rows as $name ) {
			$is_transient = ( false !== strpos( (string) $name, '_transient_' ) );
			if ( ! $dry_run ) {
				delete_option( $name );
			}
			if ( $is_transient ) {
				++$counts['transients'];
			} else {
				++$counts['options'];
			}
		}
	}

	// 2. Post meta del plugin (solo claves propias).
	$meta_conditions      = array(
		$wpdb->prepare( 'meta_key LIKE %s', $wpdb->esc_like( '_velocita_' ) . '%' ),
		$wpdb->prepare( 'meta_key LIKE %s', $wpdb->esc_like( '_velocity_' ) . '%' ),
	);
	$meta_sql             = "SELECT COUNT(*) FROM {$wpdb->postmeta} WHERE " . implode( ' OR ', $meta_conditions );
	$counts['post_meta'] += (int) $wpdb->get_var( $meta_sql );
	if ( ! $dry_run ) {
		$wpdb->query( "DELETE FROM {$wpdb->postmeta} WHERE " . implode( ' OR ', $meta_conditions ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
	}

	// 3. Posts de CPT propios (revisiones incluidas via wp_delete_post).
	$post_types       = velocita_builder_uninstall_post_types();
	$placeholders     = implode( ',', array_fill( 0, count( $post_types ), '%s' ) );
	$ids              = $wpdb->get_col(
		$wpdb->prepare(
			"SELECT ID FROM {$wpdb->posts} WHERE post_type IN ({$placeholders})",
			$post_types
		)
	);
	$ids              = array_map( 'intval', (array) $ids );
	$counts['posts'] += count( $ids );
	if ( $ids ) {
		$id_placeholders      = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
		$counts['revisions'] += (int) $wpdb->get_var(
			$wpdb->prepare(
				"SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_type = 'revision' AND post_parent IN ({$id_placeholders})",
				$ids
			)
		);
	}
	if ( ! $dry_run ) {
		foreach ( $ids as $id ) {
			wp_delete_post( $id, true );
		}
	}

	// 4. Tablas propias del sitio (conocidas y futuras con prefijo del plugin).
	$site_tables = array();
	foreach ( velocita_builder_uninstall_tables() as $suffix ) {
		$site_tables[] = $wpdb->prefix . $suffix;
	}
	foreach ( array( 'velocita_', 'velocity_' ) as $table_prefix ) {
		$found_tables = $wpdb->get_col(
			$wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $wpdb->prefix . $table_prefix ) . '%' )
		);
		foreach ( (array) $found_tables as $found_table ) {
			$site_tables[] = (string) $found_table;
		}
	}
	foreach ( array_unique( $site_tables ) as $table ) {
		$found = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
		if ( $table !== $found ) {
			continue;
		}
		if ( ! in_array( $table, $counts['table_names'], true ) ) {
			$counts['table_names'][] = $table;
			++$counts['tables'];
		}
		if ( ! $dry_run ) {
			$wpdb->query( "DROP TABLE IF EXISTS `{$table}`" ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		}
	}

	// 5. Directorios de uploads del sitio.
	$uploads = wp_upload_dir();
	if ( ! empty( $uploads['basedir'] ) ) {
		$base = trailingslashit( wp_normalize_path( $uploads['basedir'] ) );
		foreach ( array( 'velocita', 'velocita-private' ) as $folder ) {
			$path    = wp_normalize_path( $uploads['basedir'] . '/' . $folder );
			$compare = trailingslashit( $path );
			if ( 0 !== strpos( $compare, $base ) ) {
				continue;
			}
			if ( ! is_dir( $path ) && ! is_link( $path ) ) {
				continue;
			}
			++$counts['directories'];
			velocita_builder_uninstall_delete_dir( $path, $dry_run, $counts['files'], $counts['directory_count'] );
		}
	}

	// 6. Eventos cron del sitio.
	$cron = _get_cron_array();
	foreach ( velocita_builder_uninstall_cron_events() as $event ) {
		$occurrences = 0;
		if ( is_array( $cron ) ) {
			foreach ( $cron as $timestamp => $hooks ) {
				if ( isset( $hooks[ $event ] ) ) {
					$occurrences += count( (array) $hooks[ $event ] );
				}
			}
		}
		$counts['cron'] += $occurrences;
		if ( ! $dry_run ) {
			// `wp_clear_scheduled_hook($event)` sin argumentos NO elimina los
			// eventos que tienen args en WordPress. Se recorren y desprograman
			// uno a uno con sus argumentos reales.
			if ( is_array( $cron ) ) {
				foreach ( $cron as $timestamp => $hooks ) {
					if ( empty( $hooks[ $event ] ) ) {
						continue;
					}
					foreach ( (array) $hooks[ $event ] as $hook_data ) {
						$args = isset( $hook_data['args'] ) ? (array) $hook_data['args'] : array();
						wp_unschedule_event( $timestamp, $event, $args );
					}
				}
			}
			wp_clear_scheduled_hook( $event );
		}
	}

	++$counts['sites'];
}

/**
 * Limpia todos los datos del plugin.
 *
 * @param bool $dry_run Si es true solo cuenta, no borra nada.
 * @return array Contadores e inventario.
 */
function velocita_builder_uninstall_data( $dry_run = false ) {
	$dry_run = (bool) $dry_run;
	$counts  = array(
		'dry_run'         => $dry_run,
		'skipped'         => false,
		'sites'           => 0,
		'options'         => 0,
		'transients'      => 0,
		'post_meta'       => 0,
		'posts'           => 0,
		'revisions'       => 0,
		'tables'          => 0,
		'files'           => 0,
		'directories'     => 0,
		'directory_count' => 0,
		'cron'            => 0,
		'table_names'     => array(),
		'post_types'      => velocita_builder_uninstall_post_types(),
		'cron_events'     => velocita_builder_uninstall_cron_events(),
	);

	if ( velocita_builder_keep_data_on_uninstall() ) {
		$counts['skipped'] = true;
		if ( ! $dry_run ) {
			return $counts;
		}
	}

	$site_ids = array();
	if ( is_multisite() && function_exists( 'get_sites' ) ) {
		$site_ids = get_sites(
			array(
				'fields' => 'ids',
				'number' => 0,
			)
		);
	}
	if ( empty( $site_ids ) ) {
		$site_ids = array( get_current_blog_id() );
	}

	foreach ( $site_ids as $site_id ) {
		$site_id = (int) $site_id;
		if ( $site_id <= 0 ) {
			continue;
		}
		$switched = false;
		if ( is_multisite() && get_current_blog_id() !== $site_id ) {
			$switched = switch_to_blog( $site_id );
			if ( ! $switched ) {
				continue;
			}
		}
		try {
			velocita_builder_uninstall_clean_site( $dry_run, $counts );
		} finally {
			if ( $switched ) {
				restore_current_blog();
			}
		}
	}

	// Transients de red (solo multisite) almacenados en sitemeta.
	if ( is_multisite() ) {
		global $wpdb;
		$conditions = array(
			$wpdb->prepare( 'meta_key LIKE %s', $wpdb->esc_like( '_site_transient_velocita_' ) . '%' ),
			$wpdb->prepare( 'meta_key LIKE %s', $wpdb->esc_like( '_site_transient_velocity_' ) . '%' ),
			$wpdb->prepare( 'meta_key LIKE %s', $wpdb->esc_like( '_site_transient_timeout_velocita_' ) . '%' ),
			$wpdb->prepare( 'meta_key LIKE %s', $wpdb->esc_like( '_site_transient_timeout_velocity_' ) . '%' ),
		);
		$names      = $wpdb->get_col( "SELECT meta_key FROM {$wpdb->sitemeta} WHERE " . implode( ' OR ', $conditions ) );
		foreach ( (array) $names as $name ) {
			if ( ! $dry_run ) {
				delete_site_option( $name );
			}
			++$counts['transients'];
		}
	}

	return $counts;
}
