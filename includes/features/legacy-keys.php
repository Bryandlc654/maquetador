<?php
/**
 * Velocity Builder - features/legacy-keys
 *
 * Migrador no destructivo de claves legacy `velocita_*` / `_velocita_*` a
 * `velocity_*` / `_velocity_*` para opciones y post meta.
 *
 * Reglas de diseno:
 * - La migracion COPIA las claves antiguas y las conserva. El plugin sigue
 *   leyendo las claves legacy.
 * - Mientras el flag `velocity_legacy_keys` esta activo, cada escritura en una
 *   clave legacy se replica en su equivalente nueva (dual-write).
 * - No se registran filtros de lectura (`pre_option_*`) para evitar problemas
 *   con opciones autoload ya cacheadas.
 * - Solo el rollback elimina claves nuevas, nunca claves antiguas que no
 *   figuren en el backup.
 *
 * Nada se ejecuta automaticamente en la activacion del plugin.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! defined( 'VELOCITY_LEGACY_KEYS_VERSION' ) ) {
	define( 'VELOCITY_LEGACY_KEYS_VERSION', '2.3.0' );
}
if ( ! defined( 'VELOCITY_LEGACY_KEYS_FLAG' ) ) {
	define( 'VELOCITY_LEGACY_KEYS_FLAG', 'velocity_legacy_keys' );
}
if ( ! defined( 'VELOCITY_LEGACY_KEYS_LOCK' ) ) {
	define( 'VELOCITY_LEGACY_KEYS_LOCK', 'velocity_legacy_keys_lock' );
}

/* -------------------------------------------------------------------------
	Registro de claves
	------------------------------------------------------------------------- */

/**
 * Mapa de opciones legacy => nuevas.
 *
 * @return array<string,string>
 */
function velocita_legacy_keys_option_map() {
	$suffixes = array(
		'ab_db_version',
		'ac_api_key',
		'ac_api_url',
		'audit_db_version',
		'breakpoints',
		'brevo_api_key',
		'convertkit_api_key',
		'design_kit_backup',
		'design_system',
		'disabled_widgets',
		'element_index',
		'forms_last_migration',
		'forms_retention_days',
		'global_classes',
		'global_post_type_migrated',
		'hidden_widgets_roles',
		'mailchimp_api_key',
		'mcp_allow_publish',
		'mcp_enabled',
		'mcp_read_only',
		'recaptcha_secret_key',
		'recaptcha_site_key',
		'rewrite_version',
		'role_permissions',
		'submissions_db_version',
		'variables',
	);

	$map = array();
	foreach ( $suffixes as $suffix ) {
		$map[ 'velocita_' . $suffix ] = 'velocity_' . $suffix;
	}

	// Opcion heredada con guion bajo inicial.
	$map['_velocita_audit_logs'] = '_velocity_audit_logs';

	return $map;
}

/**
 * Mapa de post meta legacy => nueva.
 *
 * @return array<string,string>
 */
function velocita_legacy_keys_meta_map() {
	$suffixes = array(
		'ab_experiment',
		'ab_variant_of',
		'css_path',
		'custom_meta',
		'element_count',
		'elements_json',
		'global_element',
		'hide_title',
		'page_custom_css',
		'page_custom_js_body',
		'page_custom_js_head',
		'page_layout',
		'popup_animation',
		'popup_auto_close',
		'popup_delay',
		'popup_enabled',
		'popup_frequency',
		'popup_pages',
		'popup_scroll',
		'popup_trigger',
		'popup_triggers',
		'seo_canonical',
		'seo_description',
		'seo_image',
		'seo_noindex',
		'seo_title',
		'template_category',
		'template_conditions',
		'template_description',
		'template_kind',
		'template_tags',
		'template_type',
	);

	$map = array();
	foreach ( $suffixes as $suffix ) {
		$map[ '_velocita_' . $suffix ] = '_velocity_' . $suffix;
	}

	return $map;
}

/**
 * Normaliza un mapa y descarta pares invalidos, duplicados o que no sigan la
 * regla exacta de sustitucion de prefijo conservando el sufijo.
 *
 * @param mixed  $map  Mapa propuesto.
 * @param string $kind `options` o `meta`.
 * @return array<string,string>
 */
function velocita_legacy_keys_normalize_map( $map, $kind ) {
	$clean   = array();
	$targets = array();

	foreach ( (array) $map as $old => $new ) {
		if ( ! is_string( $old ) || ! is_string( $new ) ) {
			continue;
		}
		$old = trim( $old );
		$new = trim( $new );
		if ( '' === $old || '' === $new || $old === $new ) {
			continue;
		}

		$legacy_prefix = 0 === strpos( $old, '_velocita_' ) ? '_velocita_' : 'velocita_';
		if ( 0 !== strpos( $old, $legacy_prefix ) ) {
			continue;
		}
		$canonical_prefix = '_velocita_' === $legacy_prefix ? '_velocity_' : 'velocity_';
		if ( 0 !== strpos( $new, $canonical_prefix ) ) {
			continue;
		}
		if ( 'meta' === $kind && '_velocita_' !== $legacy_prefix ) {
			continue;
		}

		// Mismo sufijo: velocidad_foo => velocity_foo.
		$old_suffix = substr( $old, strlen( $legacy_prefix ) );
		$new_suffix = substr( $new, strlen( $canonical_prefix ) );
		if ( '' === $old_suffix || $old_suffix !== $new_suffix ) {
			continue;
		}

		if ( isset( $targets[ $new ] ) ) {
			continue;
		}

		$clean[ $old ]   = $new;
		$targets[ $new ] = true;
	}

	return $clean;
}

/**
 * Registro completo. El filtro `velocita_legacy_keys_registry` permite a los
 * tests y a extensiones anadir claves propias; se valida antes de usarlo.
 *
 * @return array{version:string,options:array<string,string>,meta:array<string,string>}
 */
function velocita_legacy_keys_registry() {
	$registry = array(
		'version' => VELOCITY_LEGACY_KEYS_VERSION,
		'options' => velocita_legacy_keys_option_map(),
		'meta'    => velocita_legacy_keys_meta_map(),
	);

	$filtered = apply_filters( 'velocita_legacy_keys_registry', $registry );
	if ( ! is_array( $filtered ) ) {
		$filtered = $registry;
	}

	$version = isset( $filtered['version'] ) ? (string) $filtered['version'] : VELOCITY_LEGACY_KEYS_VERSION;

	return array(
		'version' => '' !== $version ? $version : VELOCITY_LEGACY_KEYS_VERSION,
		'options' => velocita_legacy_keys_normalize_map( $filtered['options'] ?? array(), 'options' ),
		'meta'    => velocita_legacy_keys_normalize_map( $filtered['meta'] ?? array(), 'meta' ),
	);
}

/**
 * Indica si una clave puede pertenecer al mapa legacy (filtro rapido).
 *
 * @param string $key Nombre de opcion o meta.
 * @return bool
 */
function velocita_legacy_keys_maybe_legacy_key( $key ) {
	return is_string( $key ) && ( 0 === strpos( $key, 'velocita_' ) || 0 === strpos( $key, '_velocita_' ) );
}

/* -------------------------------------------------------------------------
	Flag, lock y utilidades
	------------------------------------------------------------------------- */

/**
 * Flag actual, o array vacio si no existe.
 *
 * @return array
 */
function velocita_legacy_keys_flag() {
	$flag = get_option( VELOCITY_LEGACY_KEYS_FLAG, array() );
	return is_array( $flag ) ? $flag : array();
}

/**
 * El flag existe y no esta explicitamente desactivado.
 *
 * @return bool
 */
function velocita_legacy_keys_is_active() {
	$flag = get_option( VELOCITY_LEGACY_KEYS_FLAG, null );
	if ( ! is_array( $flag ) ) {
		return false;
	}
	return ! ( array_key_exists( 'active', $flag ) && false === $flag['active'] );
}

/**
 * Informacion del flag sin exponer datos sensibles.
 *
 * @return array
 */
function velocita_legacy_keys_flag_info() {
	$flag = get_option( VELOCITY_LEGACY_KEYS_FLAG, null );
	if ( ! is_array( $flag ) ) {
		return array(
			'present' => false,
			'active'  => false,
		);
	}

	$scope = isset( $flag['scope'] ) && is_array( $flag['scope'] ) ? array_values( array_map( 'strval', $flag['scope'] ) ) : array();

	return array(
		'present'     => true,
		'active'      => velocita_legacy_keys_is_active(),
		'version'     => isset( $flag['version'] ) ? (string) $flag['version'] : '',
		'migrated_at' => isset( $flag['migrated_at'] ) ? (string) $flag['migrated_at'] : '',
		'scope'       => $scope,
	);
}

/**
 * TTL del lock en segundos.
 *
 * @return int
 */
function velocita_legacy_keys_lock_ttl() {
	return 15 * MINUTE_IN_SECONDS;
}

/**
 * Estado del lock.
 *
 * @return array
 */
function velocita_legacy_keys_lock_info() {
	$lock = get_option( VELOCITY_LEGACY_KEYS_LOCK, null );
	if ( ! is_array( $lock ) || empty( $lock['time'] ) ) {
		return array( 'locked' => false );
	}

	$age = max( 0, time() - (int) $lock['time'] );
	$ttl = velocita_legacy_keys_lock_ttl();

	return array(
		'locked'     => true,
		'age'        => $age,
		'expires_in' => max( 0, $ttl - $age ),
		'expired'    => $age > $ttl,
		'command'    => isset( $lock['command'] ) ? (string) $lock['command'] : '',
	);
}

/**
 * Limpia todas las caches de una opcion.
 *
 * @param string $name Nombre.
 * @return void
 */
function velocita_legacy_keys_clear_option_cache( $name ) {
	wp_cache_delete( $name, 'options' );
	wp_cache_delete( 'alloptions', 'options' );
	wp_cache_delete( 'notoptions', 'options' );
}

/**
 * Adquiere el lock de migracion. Devuelve el token o WP_Error.
 *
 * @param string $command Comando que lo solicita.
 * @return string|WP_Error
 */
function velocita_legacy_keys_acquire_lock( $command ) {
	$token   = wp_generate_password( 24, false, false );
	$payload = array(
		'token'   => $token,
		'time'    => time(),
		'pid'     => function_exists( 'getmypid' ) ? (int) getmypid() : 0,
		'command' => (string) $command,
	);

	if ( add_option( VELOCITY_LEGACY_KEYS_LOCK, $payload, '', 'no' ) ) {
		return $token;
	}

	$current = get_option( VELOCITY_LEGACY_KEYS_LOCK, null );
	if ( ! is_array( $current ) || empty( $current['time'] ) || ( time() - (int) $current['time'] ) <= velocita_legacy_keys_lock_ttl() ) {
		$info = velocita_legacy_keys_lock_info();
		$wait = isset( $info['expires_in'] ) ? (int) $info['expires_in'] : velocita_legacy_keys_lock_ttl();
		return new WP_Error(
			'velocity_legacy_keys_locked',
			sprintf( 'Hay otra migracion en curso (expira en %d s).', $wait )
		);
	}

	// Lock caducado: se borra solo si conserva exactamente el valor leido.
	global $wpdb;
	$serialized = maybe_serialize( $current );
	$wpdb->query(
		$wpdb->prepare(
			"DELETE FROM {$wpdb->options} WHERE option_name = %s AND option_value = %s",
			VELOCITY_LEGACY_KEYS_LOCK,
			$serialized
		)
	);
	velocita_legacy_keys_clear_option_cache( VELOCITY_LEGACY_KEYS_LOCK );

	if ( add_option( VELOCITY_LEGACY_KEYS_LOCK, $payload, '', 'no' ) ) {
		return $token;
	}

	return new WP_Error( 'velocity_legacy_keys_locked', 'No se pudo adquirir el lock de migracion.' );
}

/**
 * Libera el lock solo si sigue siendo nuestro.
 *
 * @param string $token Token devuelto al adquirirlo.
 * @return void
 */
function velocita_legacy_keys_release_lock( $token ) {
	$current = get_option( VELOCITY_LEGACY_KEYS_LOCK, null );
	if ( ! is_array( $current ) || empty( $current['token'] ) || ! hash_equals( (string) $current['token'], (string) $token ) ) {
		return;
	}
	delete_option( VELOCITY_LEGACY_KEYS_LOCK );
}

/**
 * Normaliza el alcance solicitado. Devuelve null si es invalido.
 *
 * @param mixed $scope null, string "options,meta" o array.
 * @return array<int,string>|null
 */
function velocita_legacy_keys_parse_scope( $scope = null ) {
	$valid = array( 'options', 'meta' );

	if ( null === $scope || '' === $scope || array() === $scope ) {
		return $valid;
	}

	$parts = is_array( $scope ) ? $scope : explode( ',', (string) $scope );
	$clean = array();

	foreach ( $parts as $part ) {
		$part = strtolower( trim( (string) $part ) );
		if ( '' === $part ) {
			continue;
		}
		if ( ! in_array( $part, $valid, true ) ) {
			return null;
		}
		$clean[ $part ] = true;
	}

	if ( array() === $clean ) {
		return null;
	}

	return array_values( array_intersect( $valid, array_keys( $clean ) ) );
}

/**
 * Codifica a JSON tolerando bytes invalidos sin abortar el backup.
 *
 * @param mixed $value Valor.
 * @return string
 */
function velocita_legacy_keys_json( $value ) {
	$json = wp_json_encode( $value );
	if ( false === $json ) {
		$json = json_encode( $value, JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
	}
	return false === $json ? 'null' : $json;
}

/**
 * Ejecuta wpdb::prepare con una lista variable de valores.
 *
 * @param string $sql    SQL con placeholders.
 * @param array  $values Valores.
 * @return string
 */
function velocita_legacy_keys_prepare_list( $sql, array $values ) {
	global $wpdb;
	return call_user_func_array( array( $wpdb, 'prepare' ), array_merge( array( $sql ), array_values( $values ) ) );
}

/* -------------------------------------------------------------------------
	Consultas de inventario
	------------------------------------------------------------------------- */

/**
 * Existe una opcion (sin cargarla en memoria).
 *
 * @param string $name Nombre.
 * @return bool
 */
function velocita_legacy_keys_option_exists( $name ) {
	global $wpdb;
	return null !== $wpdb->get_var(
		$wpdb->prepare( "SELECT option_name FROM {$wpdb->options} WHERE option_name = %s LIMIT 1", $name )
	);
}

/**
 * Filas de opciones por nombre: option_name => {autoload}. No carga valores
 * para que status/plan nunca tengan secretos en memoria.
 *
 * @param array<int,string> $names Nombres.
 * @return array<string,array>
 */
function velocita_legacy_keys_option_rows( array $names ) {
	global $wpdb;
	$names = array_values( array_unique( array_filter( array_map( 'strval', $names ) ) ) );
	if ( array() === $names ) {
		return array();
	}

	$placeholders = implode( ',', array_fill( 0, count( $names ), '%s' ) );
	$rows         = $wpdb->get_results(
		velocita_legacy_keys_prepare_list(
			"SELECT option_name, autoload FROM {$wpdb->options} WHERE option_name IN ({$placeholders})",
			$names
		),
		ARRAY_A
	);

	$out = array();
	foreach ( (array) $rows as $row ) {
		$out[ $row['option_name'] ] = $row;
	}
	return $out;
}

/**
 * Contadores de post meta por clave.
 *
 * @param array<int,string> $keys Claves.
 * @return array<string,array{rows:int,posts:int}>
 */
function velocita_legacy_keys_meta_counts( array $keys ) {
	global $wpdb;
	$keys = array_values( array_unique( array_filter( array_map( 'strval', $keys ) ) ) );
	if ( array() === $keys ) {
		return array();
	}

	$placeholders = implode( ',', array_fill( 0, count( $keys ), '%s' ) );
	$rows         = $wpdb->get_results(
		velocita_legacy_keys_prepare_list(
			"SELECT meta_key, COUNT(*) AS rows_count, COUNT(DISTINCT post_id) AS posts_count
			 FROM {$wpdb->postmeta}
			 WHERE meta_key IN ({$placeholders})
			 GROUP BY meta_key",
			$keys
		),
		ARRAY_A
	);

	$out = array();
	foreach ( (array) $rows as $row ) {
		$out[ $row['meta_key'] ] = array(
			'rows'  => (int) $row['rows_count'],
			'posts' => (int) $row['posts_count'],
		);
	}
	return $out;
}

/**
 * Posts que ya tienen una clave nueva.
 *
 * @param array<int,int> $post_ids IDs.
 * @param string         $key      Clave nueva.
 * @return array<int,bool>
 */
function velocita_legacy_keys_meta_posts_with_key( array $post_ids, $key ) {
	global $wpdb;
	$post_ids = array_values( array_unique( array_filter( array_map( 'intval', $post_ids ) ) ) );
	if ( array() === $post_ids ) {
		return array();
	}

	$placeholders = implode( ',', array_fill( 0, count( $post_ids ), '%d' ) );
	$params       = array_merge( array( $key ), $post_ids );
	$ids          = $wpdb->get_col(
		velocita_legacy_keys_prepare_list(
			"SELECT DISTINCT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND post_id IN ({$placeholders})",
			$params
		)
	);

	$out = array();
	foreach ( (array) $ids as $id ) {
		$out[ (int) $id ] = true;
	}
	return $out;
}

/**
 * Numero de posts que tienen la clave antigua y la nueva.
 *
 * @param string $old Clave antigua.
 * @param string $new Clave nueva.
 * @return int
 */
function velocita_legacy_keys_meta_overlap_posts( $old, $new ) {
	global $wpdb;
	return (int) $wpdb->get_var(
		$wpdb->prepare(
			"SELECT COUNT(DISTINCT o.post_id)
			 FROM {$wpdb->postmeta} o
			 INNER JOIN {$wpdb->postmeta} n ON n.post_id = o.post_id AND n.meta_key = %s
			 WHERE o.meta_key = %s",
			$new,
			$old
		)
	);
}

/**
 * Tablas con prefijo `{prefix}velocita_` (informativas, no se migran).
 *
 * @return array<int,string>
 */
function velocita_legacy_keys_list_tables() {
	global $wpdb;
	$like   = $wpdb->esc_like( $wpdb->prefix . 'velocita_' ) . '%';
	$tables = $wpdb->get_col( $wpdb->prepare( 'SHOW TABLES LIKE %s', $like ) );
	$tables = array_map( 'strval', (array) $tables );
	sort( $tables );
	return $tables;
}

/**
 * CPTs `velocita_*` registrados o presentes en la base de datos.
 *
 * @return array<int,string>
 */
function velocita_legacy_keys_list_post_types() {
	global $wpdb;
	$like = $wpdb->esc_like( 'velocita_' ) . '%';
	$db   = $wpdb->get_col(
		$wpdb->prepare( "SELECT DISTINCT post_type FROM {$wpdb->posts} WHERE post_type LIKE %s ORDER BY post_type", $like )
	);

	$registered = array();
	foreach ( get_post_types( array(), 'names' ) as $post_type ) {
		if ( 0 === strpos( (string) $post_type, 'velocita_' ) ) {
			$registered[] = (string) $post_type;
		}
	}

	$all = array_values( array_unique( array_merge( $registered, array_map( 'strval', (array) $db ) ) ) );
	sort( $all );
	return $all;
}

/* -------------------------------------------------------------------------
	Inventario para status / plan (solo lectura)
	------------------------------------------------------------------------- */

/**
 * Inventario completo sin escribir nada.
 *
 * @return array
 */
function velocita_legacy_keys_status_data() {
	$registry = velocita_legacy_keys_registry();

	$option_names = array_merge( array_keys( $registry['options'] ), array_values( $registry['options'] ) );
	$option_rows  = velocita_legacy_keys_option_rows( $option_names );

	$options = array();
	foreach ( $registry['options'] as $old => $new ) {
		$old_row   = $option_rows[ $old ] ?? null;
		$new_row   = $option_rows[ $new ] ?? null;
		$options[] = array(
			'legacy'          => $old,
			'new'             => $new,
			'legacy_present'  => null !== $old_row,
			'new_present'     => null !== $new_row,
			'legacy_autoload' => null !== $old_row ? (string) $old_row['autoload'] : '',
			'new_autoload'    => null !== $new_row ? (string) $new_row['autoload'] : '',
		);
	}

	$meta_old_counts = velocita_legacy_keys_meta_counts( array_keys( $registry['meta'] ) );
	$meta_new_counts = velocita_legacy_keys_meta_counts( array_values( $registry['meta'] ) );
	$meta            = array();
	foreach ( $registry['meta'] as $old => $new ) {
		$old_counts = $meta_old_counts[ $old ] ?? array(
			'rows'  => 0,
			'posts' => 0,
		);
		$new_counts = $meta_new_counts[ $new ] ?? array(
			'rows'  => 0,
			'posts' => 0,
		);
		$meta[]     = array(
			'legacy'       => $old,
			'new'          => $new,
			'legacy_rows'  => (int) $old_counts['rows'],
			'legacy_posts' => (int) $old_counts['posts'],
			'new_rows'     => (int) $new_counts['rows'],
			'new_posts'    => (int) $new_counts['posts'],
		);
	}

	$options_legacy  = 0;
	$options_new     = 0;
	$options_pending = 0;
	foreach ( $options as $item ) {
		if ( $item['legacy_present'] ) {
			++$options_legacy;
		}
		if ( $item['new_present'] ) {
			++$options_new;
		}
		if ( $item['legacy_present'] && ! $item['new_present'] ) {
			++$options_pending;
		}
	}

	$meta_legacy_rows  = 0;
	$meta_new_rows     = 0;
	$meta_legacy_posts = 0;
	$meta_new_posts    = 0;
	foreach ( $meta as $item ) {
		$meta_legacy_rows  += $item['legacy_rows'];
		$meta_new_rows     += $item['new_rows'];
		$meta_legacy_posts += $item['legacy_posts'];
		$meta_new_posts    += $item['new_posts'];
	}

	return array(
		'flag'       => velocita_legacy_keys_flag_info(),
		'lock'       => velocita_legacy_keys_lock_info(),
		'backup'     => velocita_legacy_keys_latest_backup(),
		'options'    => $options,
		'meta'       => $meta,
		'counts'     => array(
			'options_legacy'    => $options_legacy,
			'options_new'       => $options_new,
			'options_pending'   => $options_pending,
			'meta_legacy_rows'  => $meta_legacy_rows,
			'meta_new_rows'     => $meta_new_rows,
			'meta_legacy_posts' => $meta_legacy_posts,
			'meta_new_posts'    => $meta_new_posts,
		),
		'tables'     => velocita_legacy_keys_list_tables(),
		'post_types' => velocita_legacy_keys_list_post_types(),
	);
}

/**
 * Plan de trabajo con contadores, sin escribir nada.
 *
 * @param mixed $scope Alcance.
 * @return array|WP_Error
 */
function velocita_legacy_keys_plan_data( $scope = null ) {
	$scope = velocita_legacy_keys_parse_scope( $scope );
	if ( null === $scope ) {
		return new WP_Error( 'velocity_legacy_keys_scope', 'Alcance no valido. Usa options, meta o options,meta.' );
	}

	$registry = velocita_legacy_keys_registry();
	$options  = array();
	$meta     = array();
	$totals   = array(
		'options_pending'    => 0,
		'options_skipped'    => 0,
		'options_missing'    => 0,
		'meta_pending_posts' => 0,
		'meta_skipped_posts' => 0,
		'meta_legacy_rows'   => 0,
	);

	if ( in_array( 'options', $scope, true ) ) {
		$rows = velocita_legacy_keys_option_rows( array_merge( array_keys( $registry['options'] ), array_values( $registry['options'] ) ) );
		foreach ( $registry['options'] as $old => $new ) {
			$old_present = isset( $rows[ $old ] );
			$new_present = isset( $rows[ $new ] );
			if ( ! $old_present ) {
				$state = 'sin-origen';
				++$totals['options_missing'];
			} elseif ( $new_present ) {
				$state = 'omitir';
				++$totals['options_skipped'];
			} else {
				$state = 'copiar';
				++$totals['options_pending'];
			}
			$options[] = array(
				'legacy'         => $old,
				'new'            => $new,
				'legacy_present' => $old_present,
				'new_present'    => $new_present,
				'action'         => $state,
			);
		}
	}

	if ( in_array( 'meta', $scope, true ) ) {
		$old_counts = velocita_legacy_keys_meta_counts( array_keys( $registry['meta'] ) );
		$new_counts = velocita_legacy_keys_meta_counts( array_values( $registry['meta'] ) );
		foreach ( $registry['meta'] as $old => $new ) {
			$old_stat = $old_counts[ $old ] ?? array(
				'rows'  => 0,
				'posts' => 0,
			);
			$new_stat = $new_counts[ $new ] ?? array(
				'rows'  => 0,
				'posts' => 0,
			);
			$overlap  = $old_stat['posts'] > 0 ? velocita_legacy_keys_meta_overlap_posts( $old, $new ) : 0;
			$pending  = max( 0, (int) $old_stat['posts'] - $overlap );
			$skipped  = (int) $new_stat['posts'] - $overlap;
			$skipped  = max( 0, $skipped );

			$totals['meta_pending_posts'] += $pending;
			$totals['meta_skipped_posts'] += $skipped;
			$totals['meta_legacy_rows']   += (int) $old_stat['rows'];

			$meta[] = array(
				'legacy'        => $old,
				'new'           => $new,
				'legacy_rows'   => (int) $old_stat['rows'],
				'legacy_posts'  => (int) $old_stat['posts'],
				'new_rows'      => (int) $new_stat['rows'],
				'new_posts'     => (int) $new_stat['posts'],
				'overlap_posts' => (int) $overlap,
				'pending_posts' => (int) $pending,
				'action'        => $pending > 0 ? 'copiar' : ( (int) $old_stat['rows'] > 0 ? 'omitir' : 'sin-origen' ),
			);
		}
	}

	return array(
		'scope'   => $scope,
		'options' => $options,
		'meta'    => $meta,
		'totals'  => $totals,
	);
}

/* -------------------------------------------------------------------------
	Copia exacta por SQL y dual-write
	------------------------------------------------------------------------- */

/**
 * Copia una opcion antigua a la nueva con INSERT ... SELECT.
 *
 * @param string $old       Clave antigua.
 * @param string $new       Clave nueva.
 * @param bool   $overwrite Sobrescribir si la nueva existe.
 * @return bool
 */
function velocita_legacy_keys_copy_option( $old, $new, $overwrite = false ) {
	global $wpdb;

	if ( $overwrite ) {
		$sql = $wpdb->prepare(
			"INSERT INTO {$wpdb->options} (option_name, option_value, autoload)
			 SELECT %s, option_value, autoload FROM {$wpdb->options} WHERE option_name = %s
			 ON DUPLICATE KEY UPDATE option_value = VALUES(option_value), autoload = VALUES(autoload)",
			$new,
			$old
		);
	} else {
		// Sin ON DUPLICATE: si la clave nueva apareciera entre la comprobacion y
		// la copia, preferimos fallar antes que sobrescribir datos ajenos.
		$sql = $wpdb->prepare(
			"INSERT INTO {$wpdb->options} (option_name, option_value, autoload)
			 SELECT %s, option_value, autoload FROM {$wpdb->options} WHERE option_name = %s",
			$new,
			$old
		);
	}

	$result = $wpdb->query( $sql );
	velocita_legacy_keys_clear_option_cache( $new );

	return false !== $result;
}

/**
 * Sustituye por completo el meta nuevo de un post.
 *
 * @param int    $post_id    Post.
 * @param string $new_key    Clave nueva.
 * @param string $meta_value Valor crudo de la base de datos.
 * @return bool
 */
function velocita_legacy_keys_replace_meta( $post_id, $new_key, $meta_value ) {
	global $wpdb;

	$post_id = (int) $post_id;
	$deleted = $wpdb->delete(
		$wpdb->postmeta,
		array(
			'post_id'  => $post_id,
			'meta_key' => $new_key,
		),
		array( '%d', '%s' )
	);
	if ( false === $deleted ) {
		return false;
	}

	$inserted = $wpdb->insert(
		$wpdb->postmeta,
		array(
			'post_id'    => $post_id,
			'meta_key'   => $new_key,
			'meta_value' => (string) $meta_value,
		),
		array( '%d', '%s', '%s' )
	);

	wp_cache_delete( $post_id, 'post_meta' );

	return false !== $inserted;
}

/**
 * Borra la opcion nueva asociada y limpia cache.
 *
 * @param string $old Clave antigua.
 * @return void
 */
function velocita_legacy_keys_delete_option_new( $old ) {
	global $wpdb;
	$registry = velocita_legacy_keys_registry();
	$new      = $registry['options'][ $old ] ?? '';
	if ( '' === $new ) {
		return;
	}
	$wpdb->delete(
		$wpdb->options,
		array( 'option_name' => $new ),
		array( '%s' )
	);
	velocita_legacy_keys_clear_option_cache( $new );
}

/**
 * Borra el meta nuevo de un post para una clave antigua.
 *
 * @param int    $post_id Post.
 * @param string $old     Clave antigua.
 * @return void
 */
function velocita_legacy_keys_delete_meta_new( $post_id, $old ) {
	global $wpdb;
	$registry = velocita_legacy_keys_registry();
	$new      = $registry['meta'][ $old ] ?? '';
	if ( '' === $new ) {
		return;
	}
	$wpdb->delete(
		$wpdb->postmeta,
		array(
			'post_id'  => (int) $post_id,
			'meta_key' => $new,
		),
		array( '%d', '%s' )
	);
	wp_cache_delete( (int) $post_id, 'post_meta' );
}

/**
 * Dual-write de opciones: added_option / updated_option.
 *
 * @param string $option Nombre.
 * @return void
 */
function velocita_legacy_keys_sync_option( $option ) {
	if ( ! velocita_legacy_keys_maybe_legacy_key( $option ) || ! velocita_legacy_keys_is_active() ) {
		return;
	}
	$registry = velocita_legacy_keys_registry();
	$new      = $registry['options'][ $option ] ?? '';
	if ( '' === $new ) {
		return;
	}
	velocita_legacy_keys_copy_option( $option, $new, true );
}

/**
 * Escribe todos los valores nuevos de un post/clave (reemplaza los previos).
 *
 * Se usa en la copia dual para reflejar meta multivalor sin perder filas.
 *
 * @param int    $post_id  Post.
 * @param string $new_key  Clave nueva.
 * @param array  $values   Valores crudos en orden.
 * @return bool
 */
function velocita_legacy_keys_write_meta_values( $post_id, $new_key, array $values ) {
	global $wpdb;

	$post_id = (int) $post_id;
	$deleted = $wpdb->delete(
		$wpdb->postmeta,
		array(
			'post_id'  => $post_id,
			'meta_key' => $new_key,
		),
		array( '%d', '%s' )
	);
	if ( false === $deleted ) {
		return false;
	}

	foreach ( $values as $meta_value ) {
		$inserted = $wpdb->insert(
			$wpdb->postmeta,
			array(
				'post_id'    => $post_id,
				'meta_key'   => $new_key,
				'meta_value' => (string) $meta_value,
			),
			array( '%d', '%s', '%s' )
		);
		if ( false === $inserted ) {
			wp_cache_delete( $post_id, 'post_meta' );
			return false;
		}
	}

	wp_cache_delete( $post_id, 'post_meta' );
	return true;
}

/**
 * Anade un valor al meta nuevo sin borrar los anteriores.
 *
 * @param int    $post_id    Post.
 * @param string $new_key    Clave nueva.
 * @param string $meta_value Valor crudo.
 * @return bool
 */
function velocita_legacy_keys_append_meta( $post_id, $new_key, $meta_value ) {
	global $wpdb;

	$inserted = $wpdb->insert(
		$wpdb->postmeta,
		array(
			'post_id'    => (int) $post_id,
			'meta_key'   => $new_key,
			'meta_value' => (string) $meta_value,
		),
		array( '%d', '%s', '%s' )
	);
	wp_cache_delete( (int) $post_id, 'post_meta' );

	return false !== $inserted;
}

/**
 * Dual-write de meta: added_post_meta / updated_post_meta.
 *
 * Replica todos los valores actuales de la clave antigua, no solo el ultimo,
 * para conservar meta multivalor (`add_post_meta` sin `$unique`).
 *
 * @param int    $meta_id   ID del meta (no usado; se relee por post/clave).
 * @param int    $object_id Post.
 * @param string $meta_key  Clave.
 * @return void
 */
function velocita_legacy_keys_sync_meta( $meta_id, $object_id, $meta_key ) {
	if ( ! velocita_legacy_keys_maybe_legacy_key( $meta_key ) || ! velocita_legacy_keys_is_active() ) {
		return;
	}
	$registry = velocita_legacy_keys_registry();
	$new      = $registry['meta'][ $meta_key ] ?? '';
	if ( '' === $new ) {
		return;
	}

	global $wpdb;
	$values = $wpdb->get_col(
		$wpdb->prepare(
			"SELECT meta_value FROM {$wpdb->postmeta}
			 WHERE post_id = %d AND meta_key = %s
			 ORDER BY meta_id ASC",
			(int) $object_id,
			$meta_key
		)
	);

	velocita_legacy_keys_write_meta_values( (int) $object_id, $new, is_array( $values ) ? $values : array() );
}

/**
 * Callback de added_option.
 *
 * @param string $option Nombre.
 * @param mixed  $value  Valor.
 * @return void
 */
function velocita_legacy_keys_added_option( $option, $value ) {
	velocita_legacy_keys_sync_option( $option );
}

/**
 * Callback de updated_option.
 *
 * @param string $option    Nombre.
 * @param mixed  $old_value Valor anterior.
 * @param mixed  $value     Valor actual.
 * @return void
 */
function velocita_legacy_keys_updated_option( $option, $old_value, $value ) {
	velocita_legacy_keys_sync_option( $option );
}

/**
 * Callback de deleted_option.
 *
 * @param string $option Nombre.
 * @return void
 */
function velocita_legacy_keys_deleted_option( $option ) {
	if ( ! velocita_legacy_keys_maybe_legacy_key( $option ) || ! velocita_legacy_keys_is_active() ) {
		return;
	}
	velocita_legacy_keys_delete_option_new( $option );
}

/**
 * Callback de added_post_meta.
 *
 * @param int    $meta_id   ID.
 * @param int    $object_id Post.
 * @param string $meta_key  Clave.
 * @param mixed  $meta_value Valor.
 * @return void
 */
function velocita_legacy_keys_added_post_meta( $meta_id, $object_id, $meta_key, $meta_value ) {
	velocita_legacy_keys_sync_meta( $meta_id, $object_id, $meta_key );
}

/**
 * Callback de updated_post_meta.
 *
 * @param int    $meta_id   ID.
 * @param int    $object_id Post.
 * @param string $meta_key  Clave.
 * @param mixed  $meta_value Valor.
 * @return void
 */
function velocita_legacy_keys_updated_post_meta( $meta_id, $object_id, $meta_key, $meta_value ) {
	velocita_legacy_keys_sync_meta( $meta_id, $object_id, $meta_key );
}

/**
 * Callback de deleted_post_meta.
 *
 * @param array  $meta_ids  IDs.
 * @param int    $object_id Post.
 * @param string $meta_key  Clave.
 * @param mixed  $meta_value Valor.
 * @return void
 */
function velocita_legacy_keys_deleted_post_meta( $meta_ids, $object_id, $meta_key, $meta_value ) {
	if ( ! velocita_legacy_keys_maybe_legacy_key( $meta_key ) || ! velocita_legacy_keys_is_active() ) {
		return;
	}
	// Tras borrar una fila pueden quedar otras: re-sincroniza el estado real.
	velocita_legacy_keys_sync_meta( 0, (int) $object_id, $meta_key );
}

add_action( 'added_option', 'velocita_legacy_keys_added_option', 10, 2 );
add_action( 'updated_option', 'velocita_legacy_keys_updated_option', 10, 3 );
add_action( 'deleted_option', 'velocita_legacy_keys_deleted_option', 10, 1 );
add_action( 'added_post_meta', 'velocita_legacy_keys_added_post_meta', 10, 4 );
add_action( 'updated_post_meta', 'velocita_legacy_keys_updated_post_meta', 10, 4 );
add_action( 'deleted_post_meta', 'velocita_legacy_keys_deleted_post_meta', 10, 4 );

/* -------------------------------------------------------------------------
	Backups
	------------------------------------------------------------------------- */

/**
 * Directorio de backups. Solo lo crea si $create es true.
 *
 * @param bool $create Crear directorio y proteccion.
 * @return string Ruta normalizada o ''.
 */
function velocita_legacy_keys_backup_dir( $create = false ) {
	$uploads = wp_upload_dir( null, false );
	if ( ! empty( $uploads['error'] ) || empty( $uploads['basedir'] ) ) {
		return '';
	}

	$base = wp_normalize_path( trailingslashit( $uploads['basedir'] ) . 'velocita-private' );
	$dir  = $base . '/backups';

	if ( $create ) {
		if ( function_exists( 'velocita_builder_protect_private_dir' ) ) {
			velocita_builder_protect_private_dir( $base );
		}
		if ( ! wp_mkdir_p( $dir ) ) {
			return '';
		}
		if ( function_exists( 'velocita_builder_protect_private_dir' ) ) {
			velocita_builder_protect_private_dir( $dir );
		}
	}

	return wp_normalize_path( $dir );
}

/**
 * Backups existentes, del mas reciente al mas antiguo.
 *
 * @return array<int,string>
 */
function velocita_legacy_keys_backup_files() {
	$dir = velocita_legacy_keys_backup_dir( false );
	if ( '' === $dir || ! is_dir( $dir ) ) {
		return array();
	}

	$files = glob( $dir . '/legacy-keys-*.json' );
	if ( empty( $files ) ) {
		return array();
	}

	usort(
		$files,
		static function ( $a, $b ) {
			return strcmp( basename( $b ), basename( $a ) );
		}
	);

	return array_values( $files );
}

/**
 * Ruta del backup valido mas reciente.
 *
 * @return string
 */
function velocita_legacy_keys_latest_backup() {
	foreach ( velocita_legacy_keys_backup_files() as $file ) {
		$real = realpath( $file );
		if ( ! $real || ! is_file( $real ) || ! is_readable( $real ) || filesize( $real ) < 16 ) {
			continue;
		}
		if ( ! preg_match( '/^legacy-keys-\d{8}-\d{6}(?:-\d+)?\.json$/', basename( $real ) ) ) {
			continue;
		}

		$handle = @fopen( $real, 'rb' );
		if ( ! $handle ) {
			continue;
		}
		$head = fread( $handle, 512 );
		fclose( $handle );
		if ( false === $head || false === strpos( $head, '"version"' ) ) {
			continue;
		}

		return wp_normalize_path( $real );
	}

	return '';
}

/**
 * Resuelve y valida la ruta de un backup para rollback.
 *
 * @param string $path Ruta opcional.
 * @return string|WP_Error
 */
function velocita_legacy_keys_resolve_backup_path( $path = '' ) {
	if ( '' === $path || null === $path ) {
		$latest = velocita_legacy_keys_latest_backup();
		if ( '' === $latest ) {
			return new WP_Error( 'velocity_legacy_keys_no_backup', 'No hay backups validos en el directorio de backups.' );
		}
		return $latest;
	}

	$real = realpath( (string) $path );
	if ( ! $real || ! is_file( $real ) || ! is_readable( $real ) ) {
		return new WP_Error( 'velocity_legacy_keys_backup_missing', 'El backup no existe o no es legible: ' . $path );
	}
	if ( ! preg_match( '/\.json$/i', $real ) ) {
		return new WP_Error( 'velocity_legacy_keys_backup_type', 'El backup debe ser un archivo .json.' );
	}

	return wp_normalize_path( $real );
}

/**
 * Lee y valida la estructura minima de un backup.
 *
 * @param string $path Ruta resuelta.
 * @return array|WP_Error
 */
function velocita_legacy_keys_read_backup( $path ) {
	$raw = @file_get_contents( $path );
	if ( false === $raw ) {
		return new WP_Error( 'velocity_legacy_keys_backup_read', 'No se pudo leer el backup.' );
	}
	$data = json_decode( $raw, true );
	if ( ! is_array( $data ) ) {
		return new WP_Error( 'velocity_legacy_keys_backup_json', 'El backup no contiene JSON valido.' );
	}
	if ( empty( $data['version'] ) || ! isset( $data['options'] ) || ! is_array( $data['options'] ) ) {
		return new WP_Error( 'velocity_legacy_keys_backup_structure', 'El backup no tiene la estructura esperada.' );
	}
	if ( isset( $data['meta'] ) && ! is_array( $data['meta'] ) ) {
		return new WP_Error( 'velocity_legacy_keys_backup_structure', 'La seccion meta del backup no es valida.' );
	}
	return $data;
}

/**
 * Genera post IDs que se copiarian para una clave (streaming).
 *
 * @param string $old   Clave antigua.
 * @param string $new   Clave nueva.
 * @param bool   $force Sobrescribir aunque exista la nueva.
 * @param int    $batch Tamano de lote.
 * @return Generator<int,int>
 */
function velocita_legacy_keys_planned_meta_post_ids( $old, $new, $force, $batch = 200 ) {
	global $wpdb;
	$batch = max( 1, (int) $batch );
	$last  = 0;

	while ( true ) {
		if ( $force ) {
			$sql = $wpdb->prepare(
				"SELECT DISTINCT post_id FROM {$wpdb->postmeta}
				 WHERE meta_key = %s AND post_id > %d
				 ORDER BY post_id ASC LIMIT %d",
				$old,
				$last,
				$batch
			);
		} else {
			$sql = $wpdb->prepare(
				"SELECT DISTINCT o.post_id FROM {$wpdb->postmeta} o
				 LEFT JOIN {$wpdb->postmeta} n ON n.post_id = o.post_id AND n.meta_key = %s
				 WHERE o.meta_key = %s AND n.meta_id IS NULL AND o.post_id > %d
				 ORDER BY o.post_id ASC LIMIT %d",
				$new,
				$old,
				$last,
				$batch
			);
		}

		$ids = $wpdb->get_col( $sql );
		if ( empty( $ids ) ) {
			break;
		}

		foreach ( $ids as $id ) {
			$last = (int) $id;
			yield $last;
		}

		if ( count( $ids ) < $batch ) {
			break;
		}
	}
}

/**
 * Crea un backup JSON atomico de las claves del alcance.
 *
 * @param mixed $scope Alcance.
 * @param bool  $force Si la migracion sobrescribira claves nuevas.
 * @param int   $batch Tamano de lote para meta.
 * @return string|WP_Error Ruta del backup.
 */
function velocita_legacy_keys_create_backup( $scope, $force = false, $batch = 200 ) {
	global $wpdb;

	$batch = max( 1, min( 2000, (int) $batch ) );
	$scope = velocita_legacy_keys_parse_scope( $scope );
	if ( null === $scope ) {
		return new WP_Error( 'velocity_legacy_keys_scope', 'Alcance no valido.' );
	}

	$dir = velocita_legacy_keys_backup_dir( true );
	if ( '' === $dir ) {
		return new WP_Error( 'velocity_legacy_keys_backup_dir', 'No se pudo crear el directorio de backups.' );
	}

	$registry    = velocita_legacy_keys_registry();
	$option_keys = in_array( 'options', $scope, true ) ? array_keys( $registry['options'] ) : array();
	$meta_keys   = in_array( 'meta', $scope, true ) ? array_keys( $registry['meta'] ) : array();

	$present_options = array();
	foreach ( $option_keys as $old ) {
		$row = $wpdb->get_row(
			$wpdb->prepare( "SELECT option_value, autoload FROM {$wpdb->options} WHERE option_name = %s", $old ),
			ARRAY_A
		);
		if ( null !== $row ) {
			$present_options[ $old ] = $row;
		}
	}

	$meta_rows = 0;
	if ( array() !== $meta_keys ) {
		$placeholders = implode( ',', array_fill( 0, count( $meta_keys ), '%s' ) );
		$meta_rows    = (int) $wpdb->get_var(
			velocita_legacy_keys_prepare_list(
				"SELECT COUNT(*) FROM {$wpdb->postmeta} WHERE meta_key IN ({$placeholders})",
				$meta_keys
			)
		);
	}

	$counts = array(
		'options'   => count( $present_options ),
		'meta_rows' => $meta_rows,
		'meta_keys' => count( $meta_keys ),
	);

	$stamp = gmdate( 'Ymd-His' );
	$file  = $dir . '/legacy-keys-' . $stamp . '.json';
	$index = 2;
	while ( file_exists( $file ) ) {
		$file = $dir . '/legacy-keys-' . $stamp . '-' . $index . '.json';
		++$index;
	}

	$tmp = $dir . '/.legacy-keys-' . wp_generate_password( 16, false, false ) . '.tmp';
	$fp  = @fopen( $tmp, 'wb' );
	if ( ! $fp ) {
		return new WP_Error( 'velocity_legacy_keys_backup_write', 'No se pudo abrir el archivo temporal del backup.' );
	}
	@chmod( $tmp, 0600 );

	$failed = false;
	$write  = static function ( $chunk ) use ( $fp, &$failed ) {
		if ( $failed || '' === $chunk ) {
			return;
		}
		$length  = strlen( $chunk );
		$written = 0;
		while ( $written < $length ) {
			$bytes = fwrite( $fp, substr( $chunk, $written ) );
			if ( false === $bytes || 0 === $bytes ) {
				$failed = true;
				return;
			}
			$written += $bytes;
		}
	};

	$write( '{"version":' . velocita_legacy_keys_json( VELOCITY_LEGACY_KEYS_VERSION ) );
	$write( ',"site_url":' . velocita_legacy_keys_json( home_url( '/' ) ) );
	$write( ',"created":' . velocita_legacy_keys_json( gmdate( 'c' ) ) );
	$write( ',"counts":' . velocita_legacy_keys_json( $counts ) );
	$write( ',"options":{' );

	$first = true;
	foreach ( $present_options as $old => $row ) {
		$write(
			( $first ? '' : ',' ) . velocita_legacy_keys_json( $old ) . ':{"value":'
			. velocita_legacy_keys_json( (string) $row['option_value'] )
			. ',"autoload":' . velocita_legacy_keys_json( (string) $row['autoload'] ) . '}'
		);
		$first = false;
	}

	$write( '},"meta":[' );

	$first = true;
	foreach ( $meta_keys as $old ) {
		$last_id = 0;
		do {
			$rows = $wpdb->get_results(
				$wpdb->prepare(
					"SELECT meta_id, post_id, meta_value FROM {$wpdb->postmeta}
					 WHERE meta_key = %s AND meta_id > %d
					 ORDER BY meta_id ASC LIMIT %d",
					$old,
					$last_id,
					$batch
				),
				ARRAY_A
			);
			if ( empty( $rows ) ) {
				break;
			}
			foreach ( $rows as $row ) {
				$last_id = (int) $row['meta_id'];
				$write(
					( $first ? '' : ',' )
					. '{"post_id":' . (int) $row['post_id']
					. ',"meta_key":' . velocita_legacy_keys_json( $old )
					. ',"meta_value":' . velocita_legacy_keys_json( (string) $row['meta_value'] ) . '}'
				);
				$first = false;
			}
		} while ( count( $rows ) === $batch );
	}

	$write( '],"written":{"options":[' );

	$first = true;
	foreach ( $option_keys as $old ) {
		if ( ! isset( $present_options[ $old ] ) ) {
			continue;
		}
		$new = $registry['options'][ $old ];
		if ( $force || ! velocita_legacy_keys_option_exists( $new ) ) {
			$write( ( $first ? '' : ',' ) . velocita_legacy_keys_json( $old ) );
			$first = false;
		}
	}

	$write( '],"meta":{' );

	$first_key = true;
	foreach ( $meta_keys as $old ) {
		$new      = $registry['meta'][ $old ];
		$first_id = true;
		$has_ids  = false;

		foreach ( velocita_legacy_keys_planned_meta_post_ids( $old, $new, $force, $batch ) as $post_id ) {
			if ( ! $has_ids ) {
				$write( ( $first_key ? '' : ',' ) . velocita_legacy_keys_json( $old ) . ':[' );
				$first_key = false;
				$has_ids   = true;
			}
			$write( ( $first_id ? '' : ',' ) . (int) $post_id );
			$first_id = false;
		}

		if ( $has_ids ) {
			$write( ']' );
		}
	}

	$write( '}}}' );

	$ok = ! $failed && fflush( $fp );
	if ( ! fclose( $fp ) ) {
		$ok = false;
	}

	if ( ! $ok || ! @rename( $tmp, $file ) ) {
		@unlink( $tmp );
		return new WP_Error( 'velocity_legacy_keys_backup_write', 'No se pudo escribir el backup de forma atomica.' );
	}

	@chmod( $file, 0600 );

	/**
	 * Numero de backups a conservar tras crear uno nuevo. Los tests pueden
	 * elevarlo para no rotar backups reales del sitio.
	 *
	 * @param int $keep Numero de backups.
	 */
	$keep = (int) apply_filters( 'velocita_legacy_keys_backup_keep', 10 );
	velocita_legacy_keys_rotate_backups( max( 1, $keep ) );

	return wp_normalize_path( $file );
}

/**
 * Conserva los ultimos N backups y elimina los mas antiguos.
 *
 * @param int $keep Numero a conservar.
 * @return array{deleted:int,kept:int}
 */
function velocita_legacy_keys_rotate_backups( $keep = 10 ) {
	$keep    = max( 1, (int) $keep );
	$files   = velocita_legacy_keys_backup_files();
	$kept    = 0;
	$deleted = 0;

	foreach ( $files as $file ) {
		if ( $kept < $keep ) {
			++$kept;
			continue;
		}
		$real = realpath( $file );
		if ( $real && is_file( $real ) && @unlink( $real ) ) {
			++$deleted;
		}
	}

	return array(
		'deleted' => $deleted,
		'kept'    => $kept,
	);
}

/* -------------------------------------------------------------------------
	Migracion de meta por lotes
	------------------------------------------------------------------------- */

/**
 * Copia una clave de post meta en lotes sin cargar valores grandes de golpe.
 *
 * @param string $old   Clave antigua.
 * @param string $new   Clave nueva.
 * @param int    $batch Tamano de lote.
 * @param bool   $force Sobrescribir.
 * @param bool   $dry   Simulacion.
 * @return array|WP_Error
 */
function velocita_legacy_keys_migrate_meta_key( $old, $new, $batch, $force, $dry ) {
	global $wpdb;

	$batch = max( 1, (int) $batch );
	$stats = array(
		'rows'          => 0,
		'copied'        => 0,
		'posts'         => 0,
		'skipped_posts' => 0,
		'failed'        => 0,
		'errors'        => array(),
	);

	$last_id      = 0;
	$copied_posts = array();
	$skipped      = array();

	do {
		$rows = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT meta_id, post_id, meta_value FROM {$wpdb->postmeta}
				 WHERE meta_key = %s AND meta_id > %d
				 ORDER BY meta_id ASC LIMIT %d",
				$old,
				$last_id,
				$batch
			),
			ARRAY_A
		);

		if ( empty( $rows ) ) {
			break;
		}

		$existing = array();
		if ( ! $force ) {
			$post_ids = array_values( array_unique( array_map( 'intval', array_column( $rows, 'post_id' ) ) ) );
			$existing = velocita_legacy_keys_meta_posts_with_key( $post_ids, $new );
		}

		foreach ( $rows as $row ) {
			$last_id = (int) $row['meta_id'];
			$post_id = (int) $row['post_id'];
			++$stats['rows'];

			if ( ! $force && isset( $existing[ $post_id ] ) && ! isset( $copied_posts[ $post_id ] ) ) {
				$skipped[ $post_id ] = true;
				continue;
			}

			if ( $dry ) {
				++$stats['copied'];
				$copied_posts[ $post_id ] = true;
				continue;
			}

			// La primera fila de un post reemplaza el meta nuevo; las siguientes
			// se anaden para no perder valores multiples de add_post_meta().
			$ok = empty( $copied_posts[ $post_id ] )
				? velocita_legacy_keys_replace_meta( $post_id, $new, $row['meta_value'] )
				: velocita_legacy_keys_append_meta( $post_id, $new, $row['meta_value'] );

			if ( $ok ) {
				++$stats['copied'];
				$copied_posts[ $post_id ] = true;
			} else {
				++$stats['failed'];
				$stats['errors'][] = sprintf( 'No se pudo copiar el meta %s en el post %d.', $old, $post_id );
			}
		}
	} while ( count( $rows ) === $batch );

	$stats['posts']         = count( $copied_posts );
	$stats['skipped_posts'] = count( array_diff_key( $skipped, $copied_posts ) );

	return $stats;
}

/* -------------------------------------------------------------------------
	Migracion principal
	------------------------------------------------------------------------- */

/**
 * Migra opciones y meta segun el alcance.
 *
 * @param array $args dry_run, scope, force, batch.
 * @return array|WP_Error
 */
function velocita_legacy_keys_migrate( $args = array() ) {
	$args = array_merge(
		array(
			'dry_run' => false,
			'scope'   => null,
			'force'   => false,
			'batch'   => 200,
		),
		is_array( $args ) ? $args : array()
	);

	$scope = velocita_legacy_keys_parse_scope( $args['scope'] );
	if ( null === $scope ) {
		return new WP_Error( 'velocity_legacy_keys_scope', 'Alcance no valido. Usa options, meta o options,meta.' );
	}

	$dry   = ! empty( $args['dry_run'] );
	$force = ! empty( $args['force'] );
	$batch = max( 1, min( 2000, (int) $args['batch'] ) );

	$registry = velocita_legacy_keys_registry();
	$result   = array(
		'dry_run' => $dry,
		'scope'   => $scope,
		'force'   => $force,
		'batch'   => $batch,
		'backup'  => '',
		'options' => array(
			'copied'  => 0,
			'skipped' => 0,
			'missing' => 0,
			'failed'  => 0,
			'keys'    => array(),
		),
		'meta'    => array(
			'rows'          => 0,
			'copied'        => 0,
			'posts'         => 0,
			'skipped_posts' => 0,
			'failed'        => 0,
			'keys'          => array(),
		),
		'errors'  => array(),
		'flag'    => false,
	);

	$lock_token = null;
	if ( ! $dry ) {
		$lock_token = velocita_legacy_keys_acquire_lock( 'migrate' );
		if ( is_wp_error( $lock_token ) ) {
			return $lock_token;
		}
	}

	try {
		if ( ! $dry ) {
			$backup = velocita_legacy_keys_create_backup( $scope, $force, $batch );
			if ( is_wp_error( $backup ) ) {
				return $backup;
			}
			$result['backup'] = $backup;
		}

		if ( in_array( 'options', $scope, true ) ) {
			foreach ( $registry['options'] as $old => $new ) {
				if ( ! velocita_legacy_keys_option_exists( $old ) ) {
					++$result['options']['missing'];
					continue;
				}

				$new_exists = velocita_legacy_keys_option_exists( $new );
				if ( ! $force && $new_exists ) {
					++$result['options']['skipped'];
					continue;
				}

				if ( $dry ) {
					++$result['options']['copied'];
					$result['options']['keys'][] = $old;
					continue;
				}

				if ( velocita_legacy_keys_copy_option( $old, $new, $force ) ) {
					++$result['options']['copied'];
					$result['options']['keys'][] = $old;
				} else {
					++$result['options']['failed'];
					$result['errors'][] = 'No se pudo copiar la opcion ' . $old . '.';
				}
			}
		}

		if ( in_array( 'meta', $scope, true ) ) {
			foreach ( $registry['meta'] as $old => $new ) {
				$stats = velocita_legacy_keys_migrate_meta_key( $old, $new, $batch, $force, $dry );
				if ( is_wp_error( $stats ) ) {
					++$result['meta']['failed'];
					$result['errors'][] = $stats->get_error_message();
					continue;
				}

				$result['meta']['rows']          += $stats['rows'];
				$result['meta']['copied']        += $stats['copied'];
				$result['meta']['posts']         += $stats['posts'];
				$result['meta']['skipped_posts'] += $stats['skipped_posts'];
				$result['meta']['failed']        += $stats['failed'];

				if ( $stats['copied'] > 0 ) {
					$result['meta']['keys'][] = $old;
				}
				foreach ( $stats['errors'] as $error ) {
					$result['errors'][] = $error;
				}
			}
		}

		if ( ! $dry ) {
			$flag = array(
				'version'     => VELOCITY_LEGACY_KEYS_VERSION,
				'active'      => true,
				'migrated_at' => gmdate( 'c' ),
				'scope'       => $scope,
				'options'     => array(
					'count' => $result['options']['copied'],
					'keys'  => $result['options']['keys'],
				),
				'meta'        => array(
					'rows'  => $result['meta']['copied'],
					'posts' => $result['meta']['posts'],
					'keys'  => $result['meta']['keys'],
				),
			);
			update_option( VELOCITY_LEGACY_KEYS_FLAG, $flag, false );
			$result['flag'] = velocita_legacy_keys_is_active();
		}
	} finally {
		if ( null !== $lock_token && ! is_wp_error( $lock_token ) ) {
			velocita_legacy_keys_release_lock( $lock_token );
		}
	}

	return $result;
}

/* -------------------------------------------------------------------------
	Rollback
	------------------------------------------------------------------------- */

/**
 * Restaura opciones/meta antiguos desde un backup y elimina las claves nuevas
 * que creo la migracion. No toca claves antiguas fuera del backup.
 *
 * @param string $backup_path Ruta del backup; vacio = ultimo.
 * @param bool   $dry_run     Simulacion sin escrituras.
 * @return array|WP_Error
 */
function velocita_legacy_keys_rollback( $backup_path = '', $dry_run = false ) {
	$resolved = velocita_legacy_keys_resolve_backup_path( $backup_path );
	if ( is_wp_error( $resolved ) ) {
		return $resolved;
	}

	$data = velocita_legacy_keys_read_backup( $resolved );
	if ( is_wp_error( $data ) ) {
		return $data;
	}

	$registry       = velocita_legacy_keys_registry();
	$backup_options = isset( $data['options'] ) && is_array( $data['options'] ) ? $data['options'] : array();
	$backup_meta    = isset( $data['meta'] ) && is_array( $data['meta'] ) ? $data['meta'] : array();
	$has_written    = isset( $data['written'] ) && is_array( $data['written'] );
	$dry            = ! empty( $dry_run );

	// Agrupa el meta del backup por clave antigua y post.
	$meta_groups = array();
	foreach ( $backup_meta as $row ) {
		if ( ! is_array( $row ) ) {
			continue;
		}
		$post_id = isset( $row['post_id'] ) ? (int) $row['post_id'] : 0;
		$key     = isset( $row['meta_key'] ) ? (string) $row['meta_key'] : '';
		if ( $post_id <= 0 || '' === $key || ! isset( $registry['meta'][ $key ] ) ) {
			continue;
		}
		$meta_groups[ $key ][ $post_id ][] = isset( $row['meta_value'] ) ? (string) $row['meta_value'] : '';
	}

	$result = array(
		'backup'              => $resolved,
		'dry_run'             => $dry,
		'options_restored'    => 0,
		'meta_rows_restored'  => 0,
		'new_options_deleted' => 0,
		'new_meta_deleted'    => 0,
		'flag_removed'        => false,
		'errors'              => array(),
	);

	$lock_token = null;
	if ( ! $dry ) {
		$lock_token = velocita_legacy_keys_acquire_lock( 'rollback' );
		if ( is_wp_error( $lock_token ) ) {
			return $lock_token;
		}
	}

	try {
		// 1) Restaurar opciones antiguas desde el backup.
		foreach ( $backup_options as $old => $entry ) {
			$old = (string) $old;
			if ( ! isset( $registry['options'][ $old ] ) || ! is_array( $entry ) || ! array_key_exists( 'value', $entry ) ) {
				continue;
			}

			$value    = (string) $entry['value'];
			$autoload = isset( $entry['autoload'] ) && is_string( $entry['autoload'] ) ? $entry['autoload'] : 'yes';

			if ( $dry ) {
				++$result['options_restored'];
				continue;
			}

			global $wpdb;
			$ok = $wpdb->query(
				$wpdb->prepare(
					"INSERT INTO {$wpdb->options} (option_name, option_value, autoload)
					 VALUES (%s, %s, %s)
					 ON DUPLICATE KEY UPDATE option_value = VALUES(option_value), autoload = VALUES(autoload)",
					$old,
					$value,
					$autoload
				)
			);
			velocita_legacy_keys_clear_option_cache( $old );

			if ( false === $ok ) {
				$result['errors'][] = 'No se pudo restaurar la opcion ' . $old . '.';
			} else {
				++$result['options_restored'];
			}
		}

		// 2) Restaurar meta antiguo. Solo se reemplazan pares (post, clave)
		// presentes en el backup: nunca se borran claves antiguas ajenas.
		foreach ( $meta_groups as $old => $posts ) {
			foreach ( $posts as $post_id => $values ) {
				if ( $dry ) {
					$result['meta_rows_restored'] += count( $values );
					continue;
				}

				global $wpdb;
				$wpdb->delete(
					$wpdb->postmeta,
					array(
						'post_id'  => (int) $post_id,
						'meta_key' => $old,
					),
					array( '%d', '%s' )
				);

				$inserted = 0;
				foreach ( $values as $value ) {
					$ok = $wpdb->insert(
						$wpdb->postmeta,
						array(
							'post_id'    => (int) $post_id,
							'meta_key'   => $old,
							'meta_value' => (string) $value,
						),
						array( '%d', '%s', '%s' )
					);
					if ( false !== $ok ) {
						++$inserted;
					}
				}

				wp_cache_delete( (int) $post_id, 'post_meta' );
				$result['meta_rows_restored'] += $inserted;
			}
		}

		// 3) Eliminar las claves nuevas que copio la migracion.
		$written_options = array();
		if ( $has_written && isset( $data['written']['options'] ) && is_array( $data['written']['options'] ) ) {
			foreach ( $data['written']['options'] as $old ) {
				if ( isset( $registry['options'][ (string) $old ] ) ) {
					$written_options[ (string) $old ] = true;
				}
			}
		} elseif ( ! $has_written ) {
			foreach ( array_keys( $backup_options ) as $old ) {
				if ( isset( $registry['options'][ (string) $old ] ) ) {
					$written_options[ (string) $old ] = true;
				}
			}
		}

		foreach ( array_keys( $written_options ) as $old ) {
			if ( ! $dry ) {
				velocita_legacy_keys_delete_option_new( $old );
			}
			++$result['new_options_deleted'];
		}

		$written_meta = array();
		if ( $has_written && isset( $data['written']['meta'] ) && is_array( $data['written']['meta'] ) ) {
			foreach ( $data['written']['meta'] as $old => $post_ids ) {
				$old = (string) $old;
				if ( ! isset( $registry['meta'][ $old ] ) || ! is_array( $post_ids ) ) {
					continue;
				}
				foreach ( $post_ids as $post_id ) {
					if ( (int) $post_id > 0 ) {
						$written_meta[ $old ][ (int) $post_id ] = true;
					}
				}
			}
		} elseif ( ! $has_written ) {
			foreach ( $meta_groups as $old => $posts ) {
				foreach ( array_keys( $posts ) as $post_id ) {
					$written_meta[ $old ][ (int) $post_id ] = true;
				}
			}
		}

		foreach ( $written_meta as $old => $posts ) {
			foreach ( array_keys( $posts ) as $post_id ) {
				if ( ! $dry ) {
					velocita_legacy_keys_delete_meta_new( (int) $post_id, $old );
				}
				++$result['new_meta_deleted'];
			}
		}

		// 4) Eliminar el flag de migracion.
		if ( ! $dry ) {
			delete_option( VELOCITY_LEGACY_KEYS_FLAG );
			$result['flag_removed'] = ! velocita_legacy_keys_is_active();
		} else {
			$result['flag_removed'] = velocita_legacy_keys_is_active();
		}
	} finally {
		if ( null !== $lock_token && ! is_wp_error( $lock_token ) ) {
			velocita_legacy_keys_release_lock( $lock_token );
		}
	}

	return $result;
}

/* -------------------------------------------------------------------------
	WP-CLI
	------------------------------------------------------------------------- */

if ( defined( 'WP_CLI' ) && WP_CLI ) {

	/**
	 * Migra de forma segura las claves legacy velocita_* a velocity_*.
	 *
	 * Copia opciones y post meta, conserva las claves antiguas y activa el
	 * dual-write. No se ejecuta nada automaticamente en la activacion.
	 *
	 * ## EXAMPLES
	 *
	 *     wp velocity keys status
	 *     wp velocity keys plan --scope=options,meta
	 *     wp velocity keys migrate --dry-run
	 *     wp velocity keys migrate --scope=options --batch=500
	 *     wp velocity keys rollback --backup=/ruta/legacy-keys-20260101-120000.json
	 *     wp velocity keys cleanup --keep=10
	 */
	class Velocity_Legacy_Keys_Command {

		/**
		 * Inventario de claves sin escribir nada.
		 *
		 * ## OPTIONS
		 *
		 * [--format=<format>]
		 * : table o json.
		 * ---
		 * default: table
		 * options:
		 *   - table
		 *   - json
		 * ---
		 *
		 * ## EXAMPLES
		 *
		 *     wp velocity keys status
		 *     wp velocity keys status --format=json
		 *
		 * @param array $args       Argumentos posicionales.
		 * @param array $assoc_args Opciones.
		 * @return void
		 */
		public function status( $args, $assoc_args ) {
			$format = isset( $assoc_args['format'] ) ? strtolower( (string) $assoc_args['format'] ) : 'table';
			if ( ! in_array( $format, array( 'table', 'json' ), true ) ) {
				WP_CLI::error( 'Formato no valido. Usa table o json.' );
			}

			$data = velocita_legacy_keys_status_data();

			if ( 'json' === $format ) {
				WP_CLI::line( wp_json_encode( $data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) );
				return;
			}

			$this->print_flag_and_backup( $data );

			WP_CLI::log( 'Opciones (' . count( $data['options'] ) . '):' );
			$rows = array();
			foreach ( $data['options'] as $item ) {
				$rows[] = array(
					'legacy' => $item['legacy'],
					'nueva'  => $item['new'],
					'old'    => $item['legacy_present'] ? 'si' : 'no',
					'new'    => $item['new_present'] ? 'si' : 'no',
				);
			}
			\WP_CLI\Utils\format_items( 'table', $rows, array( 'legacy', 'nueva', 'old', 'new' ) );

			WP_CLI::log( 'Post meta (' . count( $data['meta'] ) . ' claves):' );
			$rows = array();
			foreach ( $data['meta'] as $item ) {
				$rows[] = array(
					'legacy'    => $item['legacy'],
					'nueva'     => $item['new'],
					'old_filas' => (string) $item['legacy_rows'],
					'new_filas' => (string) $item['new_rows'],
				);
			}
			\WP_CLI\Utils\format_items( 'table', $rows, array( 'legacy', 'nueva', 'old_filas', 'new_filas' ) );

			WP_CLI::log( 'Tablas ' . $GLOBALS['wpdb']->prefix . 'velocita_* (informativas, no se migran): ' . ( $data['tables'] ? implode( ', ', $data['tables'] ) : '(ninguna)' ) );
			WP_CLI::log( 'CPT velocita_* (informativos, no se migran): ' . ( $data['post_types'] ? implode( ', ', $data['post_types'] ) : '(ninguno)' ) );
		}

		/**
		 * Muestra que haria la migracion, sin escribir nada.
		 *
		 * ## OPTIONS
		 *
		 * [--scope=<scope>]
		 * : options, meta u options,meta.
		 * ---
		 * default: options,meta
		 * ---
		 *
		 * [--format=<format>]
		 * : table o json.
		 * ---
		 * default: table
		 * options:
		 *   - table
		 *   - json
		 * ---
		 *
		 * ## EXAMPLES
		 *
		 *     wp velocity keys plan
		 *     wp velocity keys plan --scope=options --format=json
		 *
		 * @param array $args       Argumentos posicionales.
		 * @param array $assoc_args Opciones.
		 * @return void
		 */
		public function plan( $args, $assoc_args ) {
			$scope = velocita_legacy_keys_parse_scope( $assoc_args['scope'] ?? null );
			if ( null === $scope ) {
				WP_CLI::error( 'Alcance no valido. Usa options, meta o options,meta.' );
			}

			$format = isset( $assoc_args['format'] ) ? strtolower( (string) $assoc_args['format'] ) : 'table';
			if ( ! in_array( $format, array( 'table', 'json' ), true ) ) {
				WP_CLI::error( 'Formato no valido. Usa table o json.' );
			}

			$data = velocita_legacy_keys_plan_data( $scope );
			if ( is_wp_error( $data ) ) {
				WP_CLI::error( $data->get_error_message() );
			}

			if ( 'json' === $format ) {
				WP_CLI::line( wp_json_encode( $data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) );
				return;
			}

			WP_CLI::log( 'Alcance: ' . implode( ', ', $data['scope'] ) );

			if ( $data['options'] ) {
				$rows = array();
				foreach ( $data['options'] as $item ) {
					$rows[] = array(
						'legacy' => $item['legacy'],
						'nueva'  => $item['new'],
						'old'    => $item['legacy_present'] ? 'si' : 'no',
						'new'    => $item['new_present'] ? 'si' : 'no',
						'accion' => $item['action'],
					);
				}
				\WP_CLI\Utils\format_items( 'table', $rows, array( 'legacy', 'nueva', 'old', 'new', 'accion' ) );
			}

			if ( $data['meta'] ) {
				$rows = array();
				foreach ( $data['meta'] as $item ) {
					$rows[] = array(
						'legacy'     => $item['legacy'],
						'nueva'      => $item['new'],
						'old_filas'  => (string) $item['legacy_rows'],
						'new_filas'  => (string) $item['new_rows'],
						'pendientes' => (string) $item['pending_posts'],
						'accion'     => $item['action'],
					);
				}
				\WP_CLI\Utils\format_items( 'table', $rows, array( 'legacy', 'nueva', 'old_filas', 'new_filas', 'pendientes', 'accion' ) );
			}

			$totals = $data['totals'];
			WP_CLI::log(
				sprintf(
					'Totales: %d opciones pendientes, %d omitidas, %d sin origen; %d posts meta pendientes, %d omitidos; %d filas meta old.',
					$totals['options_pending'],
					$totals['options_skipped'],
					$totals['options_missing'],
					$totals['meta_pending_posts'],
					$totals['meta_skipped_posts'],
					$totals['meta_legacy_rows']
				)
			);
		}

		/**
		 * Copia las claves legacy a las nuevas y activa el dual-write.
		 *
		 * ## OPTIONS
		 *
		 * [--dry-run]
		 * : Simula sin escribir ni crear backup.
		 *
		 * [--scope=<scope>]
		 * : options, meta u options,meta.
		 * ---
		 * default: options,meta
		 * ---
		 *
		 * [--force]
		 * : Sobrescribe claves nuevas existentes.
		 *
		 * [--batch=<n>]
		 * : Filas de meta por lote.
		 * ---
		 * default: 200
		 * ---
		 *
		 * ## EXAMPLES
		 *
		 *     wp velocity keys migrate --dry-run
		 *     wp velocity keys migrate --scope=options --force
		 *
		 * @param array $args       Argumentos posicionales.
		 * @param array $assoc_args Opciones.
		 * @return void
		 */
		public function migrate( $args, $assoc_args ) {
			$scope = velocita_legacy_keys_parse_scope( $assoc_args['scope'] ?? null );
			if ( null === $scope ) {
				WP_CLI::error( 'Alcance no valido. Usa options, meta o options,meta.' );
			}

			$batch = isset( $assoc_args['batch'] ) ? (int) $assoc_args['batch'] : 200;
			if ( $batch < 1 ) {
				WP_CLI::error( '--batch debe ser un entero mayor que 0.' );
			}
			if ( $batch > 1000 ) {
				WP_CLI::warning( '--batch limitado a 1000 filas para no agotar memoria.' );
				$batch = 1000;
			}

			$result = velocita_legacy_keys_migrate(
				array(
					'dry_run' => ! empty( $assoc_args['dry-run'] ),
					'scope'   => $scope,
					'force'   => ! empty( $assoc_args['force'] ),
					'batch'   => $batch,
				)
			);

			if ( is_wp_error( $result ) ) {
				WP_CLI::error( $result->get_error_message() );
			}

			if ( $result['dry_run'] ) {
				WP_CLI::log( 'Dry-run: no se escribe nada ni se crea backup.' );
			} else {
				WP_CLI::log( 'Backup: ' . $result['backup'] );
			}

			WP_CLI::log(
				sprintf(
					'Opciones: %d copiadas, %d omitidas, %d sin origen, %d fallidas.',
					$result['options']['copied'],
					$result['options']['skipped'],
					$result['options']['missing'],
					$result['options']['failed']
				)
			);
			WP_CLI::log(
				sprintf(
					'Meta: %d filas copiadas en %d posts, %d posts omitidos, %d fallidas (leidas %d).',
					$result['meta']['copied'],
					$result['meta']['posts'],
					$result['meta']['skipped_posts'],
					$result['meta']['failed'],
					$result['meta']['rows']
				)
			);

			if ( ! empty( $result['errors'] ) ) {
				foreach ( array_slice( $result['errors'], 0, 10 ) as $error ) {
					WP_CLI::warning( $error );
				}
				WP_CLI::halt( 1 );
			}

			if ( $result['dry_run'] ) {
				WP_CLI::success( 'Simulacion completada.' );
			} else {
				WP_CLI::success( 'Migracion completada. Flag velocity_legacy_keys activo.' );
			}
		}

		/**
		 * Restaura las claves antiguas desde un backup y elimina las nuevas.
		 *
		 * ## OPTIONS
		 *
		 * [--backup=<ruta>]
		 * : Ruta absoluta del backup JSON. Por defecto, el ultimo.
		 *
		 * [--dry-run]
		 * : Simula sin escribir nada.
		 *
		 * ## EXAMPLES
		 *
		 *     wp velocity keys rollback --dry-run
		 *     wp velocity keys rollback --backup=/ruta/legacy-keys-20260101-120000.json
		 *
		 * @param array $args       Argumentos posicionales.
		 * @param array $assoc_args Opciones.
		 * @return void
		 */
		public function rollback( $args, $assoc_args ) {
			$result = velocita_legacy_keys_rollback(
				isset( $assoc_args['backup'] ) ? (string) $assoc_args['backup'] : '',
				! empty( $assoc_args['dry-run'] )
			);

			if ( is_wp_error( $result ) ) {
				WP_CLI::error( $result->get_error_message() );
			}

			WP_CLI::log( 'Backup: ' . $result['backup'] );
			if ( $result['dry_run'] ) {
				WP_CLI::log( 'Dry-run: no se escribe nada.' );
			}
			WP_CLI::log(
				sprintf(
					'Opciones restauradas: %d; filas meta restauradas: %d.',
					$result['options_restored'],
					$result['meta_rows_restored']
				)
			);
			WP_CLI::log(
				sprintf(
					'Claves nuevas eliminadas: %d opciones, %d pares de meta.',
					$result['new_options_deleted'],
					$result['new_meta_deleted']
				)
			);

			if ( ! empty( $result['errors'] ) ) {
				foreach ( $result['errors'] as $error ) {
					WP_CLI::warning( $error );
				}
				WP_CLI::halt( 1 );
			}

			if ( $result['dry_run'] ) {
				WP_CLI::success( 'Simulacion de rollback completada.' );
			} else {
				WP_CLI::success( 'Rollback completado. Flag velocity_legacy_keys eliminado.' );
			}
		}

		/**
		 * Rota los backups conservando los mas recientes.
		 *
		 * ## OPTIONS
		 *
		 * [--keep=<n>]
		 * : Backups a conservar.
		 * ---
		 * default: 10
		 * ---
		 *
		 * ## EXAMPLES
		 *
		 *     wp velocity keys cleanup
		 *     wp velocity keys cleanup --keep=5
		 *
		 * @param array $args       Argumentos posicionales.
		 * @param array $assoc_args Opciones.
		 * @return void
		 */
		public function cleanup( $args, $assoc_args ) {
			$keep = isset( $assoc_args['keep'] ) ? (int) $assoc_args['keep'] : 10;
			if ( $keep < 1 ) {
				WP_CLI::error( '--keep debe ser un entero mayor que 0.' );
			}

			$result = velocita_legacy_keys_rotate_backups( $keep );
			WP_CLI::success( sprintf( '%d backups conservados, %d eliminados.', $result['kept'], $result['deleted'] ) );
		}

		/**
		 * Imprime flag, lock y ultimo backup.
		 *
		 * @param array $data Datos de status.
		 * @return void
		 */
		private function print_flag_and_backup( $data ) {
			$flag = $data['flag'];
			if ( ! $flag['present'] ) {
				WP_CLI::log( 'Flag velocity_legacy_keys: no existe (migracion inactiva).' );
			} elseif ( $flag['active'] ) {
				WP_CLI::log(
					sprintf(
						'Flag velocity_legacy_keys: ACTIVO (version %s, migrado %s, alcance %s).',
						$flag['version'],
						$flag['migrated_at'],
						$flag['scope'] ? implode( ',', $flag['scope'] ) : '?'
					)
				);
			} else {
				WP_CLI::log( 'Flag velocity_legacy_keys: presente pero desactivado.' );
			}

			$lock = $data['lock'];
			if ( ! empty( $lock['locked'] ) ) {
				WP_CLI::log(
					sprintf(
						'Lock: ocupado por "%s" (expira en %d s%s).',
						$lock['command'],
						$lock['expires_in'],
						$lock['expired'] ? ', caducado' : ''
					)
				);
			} else {
				WP_CLI::log( 'Lock: libre.' );
			}

			WP_CLI::log( 'Ultimo backup: ' . ( '' !== $data['backup'] ? $data['backup'] : '(ninguno)' ) );
		}
	}

	WP_CLI::add_command( 'velocity keys', 'Velocity_Legacy_Keys_Command' );
	// Alias legacy para instalaciones que aun usan velocita.
	WP_CLI::add_command( 'velocita keys', 'Velocity_Legacy_Keys_Command' );
}
