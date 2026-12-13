<?php
/**
 * Velocity Builder - core/rate-limit
 *
 * Rate limiting atomico sobre tabla propia. Sustituye los transients, que no
 * eran atomicos (dos peticiones simultaneas podian leer el mismo contador) y
 * no permitian limpiar ventanas caducadas de forma fiable.
 *
 * Contrato publico (usado por formularios y por MCP):
 *   velocita_builder_rate_limit_consume( $key, $max, $period )
 *   velocita_builder_rate_limit_consume_key( $key, $max, $period )
 *     => array( 'allowed' => bool, 'count' => int, 'retry_after' => int )
 *
 * Una llamada consume SIEMPRE un intento (tambien cuando supera el limite),
 * igual que el antiguo transient, para que el cliente no pueda sondear.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Nombre de la tabla de contadores. */
function velocita_builder_rate_limits_table() {
	global $wpdb;
	return $wpdb->prefix . 'velocity_rate_limits';
}

/** Esquema de la tabla (dbDelta es idempotente). */
function velocita_builder_rate_limits_schema() {
	global $wpdb;
	$table   = velocita_builder_rate_limits_table();
	$charset = $wpdb->get_charset_collate();
	return "CREATE TABLE {$table} (
		bucket varchar(191) NOT NULL,
		`count` int unsigned NOT NULL DEFAULT 0,
		expires datetime NOT NULL,
		PRIMARY KEY  (bucket),
		KEY expires (expires)
	) {$charset};";
}

/**
 * Crea la tabla si falta. Pensada para el hook de activacion y para una
 * comprobacion lazy en `init`.
 *
 * @return bool True si la tabla esta disponible.
 */
function velocita_builder_maybe_create_rate_limits_table() {
	static $ready = null;
	if ( null !== $ready ) {
		return $ready;
	}
	if ( ! function_exists( 'dbDelta' ) ) {
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	}
	dbDelta( velocita_builder_rate_limits_schema() );
	$ready = velocita_builder_rate_limits_table_exists();
	return $ready;
}

/**
 * Comprueba la existencia real de la tabla (sin cachear resultados negativos
 * entre peticiones: si el hosting la crea despues, se empieza a usar).
 */
function velocita_builder_rate_limits_table_exists() {
	static $exists = null;
	if ( true === $exists ) {
		return true;
	}
	global $wpdb;
	$table  = velocita_builder_rate_limits_table();
	$found  = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) );
	$exists = ( $found === $table );
	return $exists;
}

/** Instalacion explicita (para el hook de activacion del plugin). */
function velocita_builder_rate_limits_install() {
	velocita_builder_maybe_create_rate_limits_table();
	velocita_builder_schedule_rate_limits_cleanup();
}

/**
 * Normaliza una clave a bucket varchar(191). Se usa md5 cuando la clave es
 * larga para no truncar dos claves distintas al mismo bucket.
 */
function velocita_builder_rate_limit_bucket( $key ) {
	$key = (string) $key;
	if ( '' === $key ) {
		return '';
	}
	if ( strlen( $key ) > 160 ) {
		$key = substr( $key, 0, 32 ) . ':' . md5( $key );
	}
	return substr( $key, 0, 191 );
}

/**
 * Consume un intento de forma atomica.
 *
 * SQL: INSERT ... ON DUPLICATE KEY UPDATE count = IF(expires <= UTC_TIMESTAMP(), 1, count+1)
 * de modo que el incremento y el reinicio de ventana ocurren en una sola
 * sentencia, sin carrera entre peticiones concurrentes.
 *
 * @param string $key    Clave logica (IP, accion+usuario, etc.).
 * @param int    $max    Peticiones permitidas por ventana.
 * @param int    $period Duracion de la ventana en segundos.
 * @return array{allowed:bool,count:int,retry_after:int}
 */
function velocita_builder_rate_limit_consume( $key, $max = 40, $period = 60 ) {
	global $wpdb;

	$bucket = velocita_builder_rate_limit_bucket( $key );
	$max    = max( 1, (int) $max );
	$period = max( 1, (int) $period );

	if ( '' === $bucket ) {
		return array(
			'allowed'     => true,
			'count'       => 0,
			'retry_after' => 0,
		);
	}

	$table = velocita_builder_rate_limits_table();
	if ( ! velocita_builder_rate_limits_table_exists() && ! velocita_builder_maybe_create_rate_limits_table() ) {
		return velocita_builder_rate_limit_consume_fallback( $bucket, $max, $period );
	}

	$sql = $wpdb->prepare(
		"INSERT INTO {$table} (bucket, `count`, expires)
		VALUES (%s, 1, DATE_ADD(UTC_TIMESTAMP(), INTERVAL %d SECOND))
		ON DUPLICATE KEY UPDATE
			`count` = IF(expires <= UTC_TIMESTAMP(), 1, `count` + 1),
			expires = IF(expires <= UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL %d SECOND), expires)",
		$bucket,
		$period,
		$period
	);
	$ok  = $wpdb->query( $sql );
	if ( false === $ok ) {
		// Tabla corrupta/permisos: no romper el formulario.
		return velocita_builder_rate_limit_consume_fallback( $bucket, $max, $period );
	}

	$row = $wpdb->get_row(
		$wpdb->prepare(
			"SELECT `count`, GREATEST(0, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), expires)) AS retry_after
		FROM {$table} WHERE bucket = %s",
			$bucket
		)
	);
	if ( ! $row ) {
		return array(
			'allowed'     => true,
			'count'       => 1,
			'retry_after' => 0,
		);
	}

	$count       = (int) $row->count;
	$retry_after = (int) $row->retry_after;
	return array(
		'allowed'     => $count <= $max,
		'count'       => $count,
		'retry_after' => $count <= $max ? 0 : $retry_after,
	);
}

/**
 * Variante por clave para integraciones externas (p. ej. MCP). Contrato
 * identico a velocita_builder_rate_limit_consume(); se expone con nombre
 * propio para que abilities.php pueda llamarla sin acoplarse a la firma de
 * formularios.
 */
function velocita_builder_rate_limit_consume_key( $key, $max = 40, $period = 60 ) {
	return velocita_builder_rate_limit_consume( $key, $max, $period );
}

/**
 * Fallback seguro si la tabla no se puede crear: transients con ventana fija.
 * Menos atomico, pero nunca produce un error fatal.
 */
function velocita_builder_rate_limit_consume_fallback( $bucket, $max, $period ) {
	$transient = 'velocita_rl_fallback_' . md5( $bucket );
	$now       = time();
	$state     = get_transient( $transient );
	if ( ! is_array( $state ) || empty( $state['expires'] ) || (int) $state['expires'] <= $now ) {
		$state = array(
			'count'   => 0,
			'expires' => $now + $period,
		);
	}
	$state['count'] = (int) $state['count'] + 1;
	set_transient( $transient, $state, max( 1, (int) $state['expires'] - $now ) );

	return array(
		'allowed'     => (int) $state['count'] <= $max,
		'count'       => (int) $state['count'],
		'retry_after' => (int) $state['count'] <= $max ? 0 : max( 0, (int) $state['expires'] - $now ),
	);
}

/** Reinicia un bucket (util para tests y para la ventana de formularios). */
function velocita_builder_rate_limit_reset( $key ) {
	global $wpdb;
	$bucket = velocita_builder_rate_limit_bucket( $key );
	if ( '' === $bucket ) {
		return false;
	}
	delete_transient( 'velocita_rl_fallback_' . md5( $bucket ) );
	if ( ! velocita_builder_rate_limits_table_exists() ) {
		return false;
	}
	$table = velocita_builder_rate_limits_table();
	return false !== $wpdb->delete( $table, array( 'bucket' => $bucket ), array( '%s' ) );
}

/**
 * Limpieza diaria de ventanas caducadas.
 */
function velocita_builder_schedule_rate_limits_cleanup() {
	if ( ! wp_next_scheduled( 'velocita_rate_limits_cleanup' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'velocita_rate_limits_cleanup' );
	}
}
add_action( 'init', 'velocita_builder_schedule_rate_limits_cleanup', 6 );

function velocita_builder_run_rate_limits_cleanup() {
	global $wpdb;
	if ( ! velocita_builder_rate_limits_table_exists() ) {
		return 0;
	}
	$table   = velocita_builder_rate_limits_table();
	$deleted = $wpdb->query( "DELETE FROM {$table} WHERE expires < UTC_TIMESTAMP()" );
	return (int) $deleted;
}
add_action( 'velocita_rate_limits_cleanup', 'velocita_builder_run_rate_limits_cleanup' );

// Creacion en activacion (el lazy de consume()/init cubre el resto de casos y
// los subsitios de una red). No requiere tocar el archivo principal.
if ( function_exists( 'register_activation_hook' ) ) {
	register_activation_hook( dirname( __DIR__, 2 ) . '/velocity-builder.php', 'velocita_builder_rate_limits_install' );
}
