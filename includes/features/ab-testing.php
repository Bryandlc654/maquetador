<?php
/**
 * Velocity Builder - features/ab-testing
 *
 * P2-08: A/B testing minimo, opt-in y seguro.
 *
 * - Un experimento vive en el meta `_velocita_ab_experiment` de la pagina
 *   control (A):
 *   { enabled, variant_id, split (1-99 % para B), goal_url }
 * - La pagina que guarda el meta es el control. `variant_id` debe ser otra
 *   pagina publicada y editable por quien configura el experimento.
 * - Sin experimento valido no se toca ningun comportamiento: no hay cookies,
 *   redirecciones ni escrituras en base de datos.
 * - Asignacion: cookie `vb_ab_{control_id}` = a|b durante 30 dias. La cookie
 *   de conversion es `vb_ab_conv_{control_id}`.
 * - Metricas: tabla `{prefix}velocita_ab_stats` con incrementos atomicos.
 * - Privacidad: si el banner de consentimiento esta activo y la categoria
 *   `analytics` no fue aceptada, se sirve A sin cookie ni impresion.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_ab_meta_key() {
	return '_velocita_ab_experiment';
}

/**
 * Indice inverso interno: meta en la variante con el ID del control. Evita
 * consultar todas las paginas en cada visita para saber si una pagina es
 * variante. No forma parte del contrato publico del experimento.
 */
function velocita_ab_variant_meta_key() {
	return '_velocita_ab_variant_of';
}

function velocita_ab_table_name() {
	global $wpdb;
	return $wpdb->prefix . 'velocita_ab_stats';
}

function velocita_ab_conv_cookie_name( $control_id ) {
	return 'vb_ab_conv_' . (int) $control_id;
}

function velocita_ab_cookie_name( $control_id ) {
	return 'vb_ab_' . (int) $control_id;
}

function velocita_ab_default_experiment() {
	return array(
		'enabled'    => false,
		'variant_id' => 0,
		'split'      => 50,
		'goal_url'   => '',
	);
}

/* -------------------------------------------------------------------------
   Normalizacion y validacion
   ------------------------------------------------------------------------- */

function velocita_ab_hosts_match( $host, $site_host ) {
	$normalize = function ( $value ) {
		return preg_replace( '/^www\./i', '', strtolower( trim( (string) $value ) ) );
	};
	$host      = $normalize( $host );
	$site_host = $normalize( $site_host );
	return '' !== $host && $host === $site_host;
}

/**
 * URL objetivo: ruta del propio sitio o URL http(s) del mismo dominio. Cualquier
 * otro valor (javascript:, otro host, caracteres de control) se descarta.
 */
function velocita_ab_sanitize_goal_url( $value ) {
	$value = trim( (string) $value );
	if ( '' === $value || strlen( $value ) > 2048 ) {
		return '';
	}
	if ( preg_match( '/[\x00-\x20\x7F<>"\']/', $value ) ) {
		return '';
	}
	if ( preg_match( '#^(javascript|data|vbscript|file):#i', $value ) ) {
		return '';
	}
	if ( 0 === strpos( $value, '//' ) ) {
		return '';
	}

	if ( '/' === $value[0] ) {
		if ( false !== strpos( $value, '\\' ) ) {
			return '';
		}
		return esc_url_raw( home_url( $value ), array( 'http', 'https' ) );
	}

	$parts = wp_parse_url( $value );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return '';
	}
	if ( isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
		return '';
	}
	if ( ! in_array( strtolower( (string) $parts['scheme'] ), array( 'http', 'https' ), true ) ) {
		return '';
	}
	$site_host = (string) wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	if ( ! velocita_ab_hosts_match( $parts['host'], $site_host ) ) {
		return '';
	}
	return esc_url_raw( $value, array( 'http', 'https' ) );
}

/**
 * Devuelve siempre la forma completa del experimento. Acepta el array ya
 * decodificado o el JSON guardado en el meta.
 */
function velocita_ab_normalize_experiment( $raw ) {
	if ( is_string( $raw ) ) {
		$raw = velocita_builder_decode_json_value( $raw );
	}
	if ( ! is_array( $raw ) ) {
		$raw = array();
	}

	$split = isset( $raw['split'] ) ? intval( $raw['split'] ) : 50;
	$split = max( 1, min( 99, $split ) );

	return array(
		'enabled'    => ! empty( $raw['enabled'] ),
		'variant_id' => max( 0, intval( isset( $raw['variant_id'] ) ? $raw['variant_id'] : 0 ) ),
		'split'      => $split,
		'goal_url'   => velocita_ab_sanitize_goal_url( isset( $raw['goal_url'] ) ? $raw['goal_url'] : '' ),
	);
}

function velocita_ab_get_experiment( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return velocita_ab_default_experiment();
	}
	$raw = get_post_meta( $post_id, velocita_ab_meta_key(), true );
	if ( '' === $raw || null === $raw || false === $raw ) {
		return velocita_ab_default_experiment();
	}
	return velocita_ab_normalize_experiment( $raw );
}

/**
 * Guarda el experimento saneado. Si la variante no es una pagina publicada y
 * editable, el experimento queda desactivado. Si no queda nada configurado se
 * borra el meta para no ensuciar paginas sin experimento.
 */
function velocita_ab_save_experiment( $post_id, $raw ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		return false;
	}

	$control = get_post( $post_id );
	if ( ! $control instanceof WP_Post || 'page' !== $control->post_type ) {
		return false;
	}

	$experiment = velocita_ab_normalize_experiment( $raw );
	$previous   = velocita_ab_get_experiment( $post_id );
	$previous_variant = (int) $previous['variant_id'];

	if ( ! empty( $experiment['enabled'] ) ) {
		$variant_id = (int) $experiment['variant_id'];
		$variant    = $variant_id > 0 ? get_post( $variant_id ) : null;
		$valid      = $variant instanceof WP_Post
			&& 'page' === $variant->post_type
			&& 'publish' === $variant->post_status
			&& (int) $variant->ID !== $post_id
			&& current_user_can( 'edit_post', $variant->ID );

		if ( ! $valid ) {
			$experiment['enabled']    = false;
			$experiment['variant_id'] = 0;
		}
	}

	if ( empty( $experiment['enabled'] ) && 0 === (int) $experiment['variant_id'] && '' === $experiment['goal_url'] ) {
		delete_post_meta( $post_id, velocita_ab_meta_key() );
	} else {
		update_post_meta( $post_id, velocita_ab_meta_key(), wp_slash( wp_json_encode( $experiment ) ) );
	}

	// Mantener el indice inverso solo cuando el experimento es ejecutable.
	$new_variant = ! empty( $experiment['enabled'] ) ? (int) $experiment['variant_id'] : 0;
	if ( $previous_variant > 0 && $previous_variant !== $new_variant ) {
		if ( (int) get_post_meta( $previous_variant, velocita_ab_variant_meta_key(), true ) === $post_id ) {
			delete_post_meta( $previous_variant, velocita_ab_variant_meta_key() );
		}
	}
	if ( $new_variant > 0 ) {
		update_post_meta( $new_variant, velocita_ab_variant_meta_key(), $post_id );
	}

	return $experiment;
}

function velocita_ab_experiment_is_runnable( $control_id, $experiment ) {
	$control_id = (int) $control_id;
	if ( $control_id <= 0 || ! is_array( $experiment ) || empty( $experiment['enabled'] ) ) {
		return false;
	}

	$variant_id = isset( $experiment['variant_id'] ) ? (int) $experiment['variant_id'] : 0;
	if ( $variant_id <= 0 || $variant_id === $control_id ) {
		return false;
	}

	$control = get_post( $control_id );
	if ( ! $control instanceof WP_Post || 'page' !== $control->post_type || 'publish' !== $control->post_status ) {
		return false;
	}

	$variant = get_post( $variant_id );
	return $variant instanceof WP_Post
		&& 'page' === $variant->post_type
		&& 'publish' === $variant->post_status
		&& (int) $variant->ID !== $control_id;
}

/* -------------------------------------------------------------------------
   Instalacion y metricas
   ------------------------------------------------------------------------- */

function velocita_ab_table_exists() {
	global $wpdb;
	$table = velocita_ab_table_name();
	$found = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
	return $found === $table;
}

function velocita_ab_maybe_install_table() {
	if ( '1' === (string) get_option( 'velocita_ab_db_version', '' ) ) {
		return;
	}

	global $wpdb;
	if ( ! function_exists( 'dbDelta' ) ) {
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	}

	$table   = velocita_ab_table_name();
	$charset = $wpdb->get_charset_collate();
	$sql     = "CREATE TABLE {$table} (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		experiment_id bigint(20) unsigned NOT NULL DEFAULT 0,
		bucket varchar(1) NOT NULL DEFAULT 'a',
		impressions bigint(20) unsigned NOT NULL DEFAULT 0,
		conversions bigint(20) unsigned NOT NULL DEFAULT 0,
		PRIMARY KEY  (id),
		UNIQUE KEY experiment_bucket (experiment_id,bucket)
	) {$charset};";

	dbDelta( $sql );
	update_option( 'velocita_ab_db_version', '1', false );
}

/**
 * Incremento atomico. Una sola consulta evita condiciones de carrera entre
 * visitas simultaneas y no escribe ninguna option por visita.
 */
function velocita_ab_increment( $experiment_id, $bucket, $impressions = 0, $conversions = 0 ) {
	$experiment_id = (int) $experiment_id;
	$bucket        = strtolower( (string) $bucket );
	$impressions   = max( 0, (int) $impressions );
	$conversions   = max( 0, (int) $conversions );

	if ( $experiment_id <= 0 || ! in_array( $bucket, array( 'a', 'b' ), true ) ) {
		return false;
	}
	if ( 0 === $impressions && 0 === $conversions ) {
		return false;
	}

	global $wpdb;
	$table = velocita_ab_table_name();
	$sql   = $wpdb->prepare(
		"INSERT INTO {$table} (experiment_id, bucket, impressions, conversions) VALUES (%d, %s, %d, %d)
		 ON DUPLICATE KEY UPDATE impressions = impressions + %d, conversions = conversions + %d",
		$experiment_id,
		$bucket,
		$impressions,
		$conversions,
		$impressions,
		$conversions
	);

	return false !== $wpdb->query( $sql );
}

function velocita_ab_get_stats( $experiment_id ) {
	$experiment_id = (int) $experiment_id;
	$stats         = array(
		'a' => array( 'impressions' => 0, 'conversions' => 0 ),
		'b' => array( 'impressions' => 0, 'conversions' => 0 ),
	);

	if ( $experiment_id <= 0 ) {
		return $stats;
	}

	global $wpdb;
	$table = velocita_ab_table_name();
	$rows  = $wpdb->get_results(
		$wpdb->prepare( "SELECT bucket, impressions, conversions FROM {$table} WHERE experiment_id = %d", $experiment_id ),
		ARRAY_A
	);

	if ( is_array( $rows ) ) {
		foreach ( $rows as $row ) {
			$bucket = isset( $row['bucket'] ) ? strtolower( (string) $row['bucket'] ) : '';
			if ( ! isset( $stats[ $bucket ] ) ) {
				continue;
			}
			$stats[ $bucket ] = array(
				'impressions' => max( 0, (int) $row['impressions'] ),
				'conversions' => max( 0, (int) $row['conversions'] ),
			);
		}
	}

	return $stats;
}

function velocita_ab_reset_stats( $experiment_id ) {
	$experiment_id = (int) $experiment_id;
	if ( $experiment_id <= 0 ) {
		return false;
	}
	global $wpdb;
	$table = velocita_ab_table_name();
	return false !== $wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE experiment_id = %d", $experiment_id ) );
}

/**
 * Un experimento sigue vigente si la pagina control existe (fuera de la
 * papelera) y conserva configuracion: variante o URL objetivo. Un experimento
 * pausado (enabled=false) tambien conserva sus metricas para poder reanudarlo.
 */
function velocita_ab_experiment_is_configured( $control_id ) {
	$control_id = (int) $control_id;
	if ( $control_id <= 0 ) {
		return false;
	}

	$control = get_post( $control_id );
	if ( ! $control instanceof WP_Post || 'page' !== $control->post_type || 'trash' === $control->post_status ) {
		return false;
	}

	$experiment = velocita_ab_get_experiment( $control_id );
	return (int) $experiment['variant_id'] > 0 || '' !== (string) $experiment['goal_url'];
}

/**
 * Limpieza diaria: borra las metricas cuyo experiment_id ya no existe o ya no
 * tiene configuracion en la pagina control. Las filas de experimentos activos
 * (o pausados con configuracion) no se tocan.
 */
function velocita_ab_run_stats_cleanup() {
	if ( ! velocita_ab_table_exists() ) {
		return 0;
	}

	global $wpdb;
	$table = velocita_ab_table_name();
	$ids   = $wpdb->get_col( "SELECT DISTINCT experiment_id FROM {$table}" );
	if ( ! is_array( $ids ) ) {
		return 0;
	}

	$deleted = 0;
	foreach ( $ids as $experiment_id ) {
		$experiment_id = (int) $experiment_id;
		if ( velocita_ab_experiment_is_configured( $experiment_id ) ) {
			continue;
		}
		$deleted += (int) $wpdb->query(
			$wpdb->prepare( "DELETE FROM {$table} WHERE experiment_id = %d", $experiment_id )
		);
	}

	if ( $deleted > 0 && function_exists( 'velocita_builder_log_audit' ) ) {
		velocita_builder_log_audit( 'cleanup_ab_stats', 0, $deleted . ' filas de metricas' );
	}
	return $deleted;
}

function velocita_ab_schedule_stats_cleanup() {
	if ( ! wp_next_scheduled( 'velocita_builder_ab_stats_cleanup' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'velocita_builder_ab_stats_cleanup' );
	}
}

/**
 * Al enviar una pagina a la papelera o borrarla: fuera metricas del control y
 * el indice inverso de la variante. No se borra el meta del experimento para
 * que se pueda restaurar la pagina sin perder la configuracion.
 */
function velocita_ab_cleanup_post( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return;
	}

	$post = get_post( $post_id );
	if ( ! $post instanceof WP_Post || 'page' !== $post->post_type ) {
		return;
	}

	$experiment = velocita_ab_get_experiment( $post_id );
	$variant_id = (int) $experiment['variant_id'];
	if ( $variant_id > 0
		&& (int) get_post_meta( $variant_id, velocita_ab_variant_meta_key(), true ) === $post_id ) {
		delete_post_meta( $variant_id, velocita_ab_variant_meta_key() );
	}

	velocita_ab_reset_stats( $post_id );

	if ( (int) get_post_meta( $post_id, velocita_ab_variant_meta_key(), true ) > 0 ) {
		delete_post_meta( $post_id, velocita_ab_variant_meta_key() );
	}
}

/**
 * Al restaurar el control desde la papelera se reconstruye el indice inverso
 * de la variante (se perdio al limpiar la papelera).
 */
function velocita_ab_restore_post_links( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return;
	}

	$experiment = velocita_ab_get_experiment( $post_id );
	$variant_id = (int) $experiment['variant_id'];
	if ( $variant_id <= 0 || $variant_id === $post_id ) {
		return;
	}

	$variant = get_post( $variant_id );
	if ( $variant instanceof WP_Post && 'page' === $variant->post_type && 'publish' === $variant->post_status ) {
		update_post_meta( $variant_id, velocita_ab_variant_meta_key(), $post_id );
	}
}

/* -------------------------------------------------------------------------
   Cookies, consentimiento y asignacion
   ------------------------------------------------------------------------- */

function velocita_ab_set_cookie( $name, $value ) {
	$name  = (string) $name;
	$value = (string) $value;
	if ( '' === $name || '' === $value ) {
		return;
	}

	// WP-CLI no tiene cabeceras HTTP; se conserva la cookie en memoria para
	// que los tests y los comandos de QA puedan inspeccionarla.
	if ( defined( 'WP_CLI' ) && WP_CLI ) {
		$_COOKIE[ $name ] = $value;
		return;
	}
	if ( headers_sent() ) {
		$_COOKIE[ $name ] = $value;
		return;
	}

	$expires = time() + ( 30 * 24 * 60 * 60 );
	$secure  = function_exists( 'is_ssl' ) ? (bool) is_ssl() : false;
	if ( PHP_VERSION_ID >= 70300 ) {
		setcookie(
			$name,
			$value,
			array(
				'expires'  => $expires,
				'path'     => '/',
				'secure'   => $secure,
				'httponly' => true,
				'samesite' => 'Lax',
			)
		);
	} else {
		setcookie( $name, $value, $expires, '/', '', $secure, true );
	}
	$_COOKIE[ $name ] = $value;
}

/**
 * Solo exige consentimiento si el banner esta activo. Con el banner apagado no
 * hay forma de aceptar `analytics`, asi que el modulo no se bloquea a si mismo.
 */
function velocita_ab_has_analytics_consent() {
	$consent = true;
	if ( function_exists( 'velocita_builder_cookie_consent_settings' ) && function_exists( 'velocita_builder_cookie_consent_read_cookie' ) ) {
		$settings = velocita_builder_cookie_consent_settings();
		if ( ! empty( $settings['enabled'] ) ) {
			$cookie  = velocita_builder_cookie_consent_read_cookie();
			$consent = is_array( $cookie ) && ! empty( $cookie['analytics'] );
		}
	}
	return (bool) apply_filters( 'velocita_ab_has_analytics_consent', $consent );
}

function velocita_ab_visitor_is_editor() {
	return (bool) apply_filters( 'velocita_ab_visitor_is_editor', current_user_can( 'edit_posts' ) );
}

/* -------------------------------------------------------------------------
   Compatibilidad con cache y muestreo de impresiones
   ------------------------------------------------------------------------- */

/**
 * Decide si esta visita escribe una impresion. Por defecto 100 (todas).
 * Un valor menor reduce escrituras en base de datos; las impresiones quedan
 * subestimadas de forma proporcional (documentado para el operador).
 */
function velocita_ab_should_record_impression() {
	$sampling = (int) apply_filters( 'velocita_ab_impression_sampling', 100 );
	$sampling = max( 0, min( 100, $sampling ) );

	if ( 100 === $sampling ) {
		return true;
	}
	if ( 0 === $sampling ) {
		return false;
	}
	return wp_rand( 1, 100 ) <= $sampling;
}

/**
 * Cabeceras que debe llevar cualquier respuesta con experimento (control o
 * variante). Funcion pura: la usan el envio real y los tests.
 *
 * @param string $bucket     'a'|'b' (o 'control'|'variant').
 * @param int    $control_id ID del experimento/pagina control.
 * @return array<string,string>
 */
function velocita_ab_cache_headers_for_bucket( $bucket, $control_id ) {
	$bucket = in_array( strtolower( (string) $bucket ), array( 'b', 'variant' ), true ) ? 'variant' : 'control';

	return array(
		'Cache-Control'            => 'private, no-cache, no-store, must-revalidate',
		'Pragma'                   => 'no-cache',
		'Vary'                     => 'Cookie',
		'X-Velocity-AB'            => $bucket,
		'X-Velocity-AB-Experiment' => (string) (int) $control_id,
	);
}

/** Une valores Vary sin duplicados (comparacion case-insensitive). */
function velocita_ab_merge_vary_values( $values ) {
	$out = array();
	foreach ( (array) $values as $value ) {
		foreach ( explode( ',', (string) $value ) as $part ) {
			$part = trim( $part );
			if ( '' === $part ) {
				continue;
			}
			$key = strtolower( $part );
			if ( 'cookie' === $key ) {
				$part = 'Cookie';
			}
			if ( ! isset( $out[ $key ] ) ) {
				$out[ $key ] = $part;
			}
		}
	}
	return implode( ', ', array_values( $out ) );
}

/** Valores Vary ya enviados por otros plugins en esta respuesta. */
function velocita_ab_sent_vary_values() {
	$values = array();
	if ( function_exists( 'headers_list' ) ) {
		foreach ( (array) headers_list() as $header ) {
			if ( 0 === stripos( (string) $header, 'vary:' ) ) {
				$values[] = trim( substr( (string) $header, 5 ) );
			}
		}
	}
	return $values;
}

/**
 * Envia las cabeceras del experimento. `Vary` se fusiona con lo que ya
 * enviaron otros plugins para no duplicarlo.
 */
function velocita_ab_send_cache_headers( $bucket, $control_id ) {
	if ( headers_sent() ) {
		return false;
	}

	foreach ( velocita_ab_cache_headers_for_bucket( $bucket, $control_id ) as $name => $value ) {
		if ( 'Vary' === $name ) {
			$merged = velocita_ab_merge_vary_values( array_merge( velocita_ab_sent_vary_values(), array( $value ) ) );
			header( 'Vary: ' . $merged, true );
			continue;
		}
		header( $name . ': ' . $value, true );
	}

	return true;
}

/**
 * Desactiva la cache de pagina para esta respuesta. Debe ejecutarse antes de
 * que el plugin de cache guarde la salida (`send_headers`).
 */
function velocita_ab_disable_page_cache() {
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	if ( function_exists( 'nocache_headers' ) ) {
		nocache_headers();
	}
}

/** Cabeceras de la redireccion 302 a la variante: nunca cacheable. */
function velocita_ab_redirect_cache_headers() {
	return array(
		'Cache-Control' => 'no-store, no-cache, must-revalidate, private',
		'Pragma'        => 'no-cache',
		'Vary'          => 'Cookie',
	);
}

function velocita_ab_bucket_from_roll( $roll, $split ) {
	$roll  = (int) $roll;
	$split = max( 1, min( 99, (int) $split ) );
	return $roll <= $split ? 'b' : 'a';
}

function velocita_ab_random_bucket( $split ) {
	return velocita_ab_bucket_from_roll( wp_rand( 1, 100 ), $split );
}

/**
 * Filtro de QA: devolver 'a' o 'b' fuerza el bucket. Cualquier otro valor se
 * ignora y se usa la cookie o el reparto aleatorio.
 */
function velocita_ab_force_bucket( $control_id, $experiment ) {
	$forced = apply_filters( 'velocita_ab_force_bucket', '', (int) $control_id, $experiment );
	$forced = is_string( $forced ) ? strtolower( trim( $forced ) ) : '';
	return in_array( $forced, array( 'a', 'b' ), true ) ? $forced : '';
}

/**
 * Decide el bucket de una visita. Devuelve null si el experimento no es
 * ejecutable. No redirige ni imprime: eso lo hace `velocita_ab_template_redirect`.
 */
function velocita_ab_decide_for_visitor( $control_id, $experiment ) {
	$control_id = (int) $control_id;
	if ( ! velocita_ab_experiment_is_runnable( $control_id, $experiment ) ) {
		return null;
	}

	// Los editores ven siempre A y no reciben cookie.
	if ( velocita_ab_visitor_is_editor() ) {
		return array( 'bucket' => 'a', 'redirect' => '', 'assigned' => false );
	}

	// Sin consentimiento de analitica no se asigna cookie ni se cuenta.
	if ( ! velocita_ab_has_analytics_consent() ) {
		return array( 'bucket' => 'a', 'redirect' => '', 'assigned' => false );
	}

	$cookie_name = velocita_ab_cookie_name( $control_id );
	$bucket      = velocita_ab_force_bucket( $control_id, $experiment );
	$assigned    = false;

	if ( '' === $bucket ) {
		$cookie = isset( $_COOKIE[ $cookie_name ] ) && is_string( $_COOKIE[ $cookie_name ] )
			? strtolower( trim( $_COOKIE[ $cookie_name ] ) )
			: '';
		if ( in_array( $cookie, array( 'a', 'b' ), true ) ) {
			$bucket = $cookie;
		}
	}

	if ( '' === $bucket ) {
		$bucket = velocita_ab_random_bucket( isset( $experiment['split'] ) ? (int) $experiment['split'] : 50 );
		velocita_ab_set_cookie( $cookie_name, $bucket );
		if ( velocita_ab_should_record_impression() ) {
			velocita_ab_increment( $control_id, $bucket, 1, 0 );
		}
		$assigned = true;
	} elseif ( ! isset( $_COOKIE[ $cookie_name ] ) || strtolower( (string) $_COOKIE[ $cookie_name ] ) !== $bucket ) {
		velocita_ab_set_cookie( $cookie_name, $bucket );
		if ( velocita_ab_should_record_impression() ) {
			velocita_ab_increment( $control_id, $bucket, 1, 0 );
		}
		$assigned = true;
	}

	$redirect = 'b' === $bucket
		? (string) get_permalink( (int) $experiment['variant_id'] )
		: '';

	return array(
		'bucket'   => $bucket,
		'redirect' => $redirect,
		'assigned' => $assigned,
	);
}

/* -------------------------------------------------------------------------
   Conversiones y deteccion de variantes
   ------------------------------------------------------------------------- */

function velocita_ab_current_url() {
	$scheme = ( function_exists( 'is_ssl' ) && is_ssl() ) ? 'https' : 'http';
	$host   = isset( $_SERVER['HTTP_HOST'] )
		? sanitize_text_field( wp_unslash( $_SERVER['HTTP_HOST'] ) )
		: (string) wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	$uri    = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : '/';
	return $scheme . '://' . $host . $uri;
}

/** Ruta normalizada, sin dominio ni query, sin barra final duplicada. */
function velocita_ab_normalize_path( $url ) {
	$parts = wp_parse_url( (string) $url );
	if ( ! is_array( $parts ) ) {
		return '';
	}
	$path = isset( $parts['path'] ) ? (string) $parts['path'] : '/';
	$path = '/' . trim( str_replace( '\\', '/', $path ), '/' );
	if ( '/' === $path ) {
		$path = '/';
	}
	return $path;
}

function velocita_ab_urls_match( $goal_url, $current_url ) {
	$goal  = wp_parse_url( (string) $goal_url );
	$curr  = wp_parse_url( (string) $current_url );
	if ( ! is_array( $goal ) || ! is_array( $curr ) ) {
		return false;
	}

	$goal_host = isset( $goal['host'] ) ? preg_replace( '/^www\./i', '', strtolower( (string) $goal['host'] ) ) : '';
	$curr_host = isset( $curr['host'] ) ? preg_replace( '/^www\./i', '', strtolower( (string) $curr['host'] ) ) : '';
	if ( '' !== $goal_host && '' !== $curr_host && $goal_host !== $curr_host ) {
		return false;
	}

	$goal_path = velocita_ab_normalize_path( $goal_url );
	$curr_path = velocita_ab_normalize_path( $current_url );
	if ( '' === $goal_path || $goal_path !== $curr_path ) {
		return false;
	}

	// Si la meta incluye query, debe coincidir; si no, basta la ruta.
	$goal_query = isset( $goal['query'] ) ? (string) $goal['query'] : '';
	if ( '' === $goal_query ) {
		return true;
	}
	$curr_query = isset( $curr['query'] ) ? (string) $curr['query'] : '';
	return $goal_query === $curr_query;
}

/**
 * Cuenta una conversion por cookie y experimento. La cookie
 * `vb_ab_conv_{control}` evita dobles conteos.
 */
function velocita_ab_maybe_count_conversion() {
	if ( empty( $_COOKIE ) || ! is_array( $_COOKIE ) ) {
		return;
	}
	if ( velocita_ab_visitor_is_editor() || ! velocita_ab_has_analytics_consent() ) {
		return;
	}

	$current = velocita_ab_current_url();

	foreach ( $_COOKIE as $name => $value ) {
		$name = (string) $name;
		if ( 0 !== strpos( $name, 'vb_ab_' ) || 0 === strpos( $name, 'vb_ab_conv_' ) ) {
			continue;
		}
		$control_id = (int) substr( $name, 6 );
		if ( $control_id <= 0 ) {
			continue;
		}

		$bucket = is_string( $value ) ? strtolower( trim( $value ) ) : '';
		if ( ! in_array( $bucket, array( 'a', 'b' ), true ) ) {
			continue;
		}

		$experiment = velocita_ab_get_experiment( $control_id );
		if ( empty( $experiment['enabled'] ) || '' === $experiment['goal_url'] ) {
			continue;
		}
		if ( ! velocita_ab_experiment_is_runnable( $control_id, $experiment ) ) {
			continue;
		}
		if ( ! velocita_ab_urls_match( $experiment['goal_url'], $current ) ) {
			continue;
		}

		$conversion_cookie = velocita_ab_conv_cookie_name( $control_id );
		if ( ! empty( $_COOKIE[ $conversion_cookie ] ) ) {
			continue;
		}

		velocita_ab_increment( $control_id, $bucket, 0, 1 );
		velocita_ab_set_cookie( $conversion_cookie, '1' );
	}
}

/** Devuelve el ID del control si `$post_id` es la variante de un experimento. */
function velocita_ab_variant_control_id( $post_id ) {
	static $cache = array();
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		return 0;
	}
	if ( array_key_exists( $post_id, $cache ) ) {
		return $cache[ $post_id ];
	}

	$control_id = (int) get_post_meta( $post_id, velocita_ab_variant_meta_key(), true );
	if ( $control_id <= 0 || $control_id === $post_id ) {
		$cache[ $post_id ] = 0;
		return 0;
	}

	$experiment = velocita_ab_get_experiment( $control_id );
	$cache[ $post_id ] = ( velocita_ab_experiment_is_runnable( $control_id, $experiment )
		&& (int) $experiment['variant_id'] === $post_id ) ? $control_id : 0;

	return $cache[ $post_id ];
}

function velocita_ab_is_variant_page( $post_id ) {
	return velocita_ab_variant_control_id( $post_id ) > 0;
}

/* -------------------------------------------------------------------------
   SEO de la variante
   ------------------------------------------------------------------------- */

/** Peticion singular de una pagina (sin depender del post_type de la query). */
function velocita_ab_is_page_request() {
	if ( ! is_singular() ) {
		return false;
	}
	$post_id = (int) get_queried_object_id();
	return $post_id > 0 && 'page' === get_post_type( $post_id );
}

function velocita_ab_variant_robots( $robots ) {
	if ( ! velocita_ab_is_page_request() ) {
		return $robots;
	}
	$post_id = (int) get_queried_object_id();
	if ( $post_id <= 0 || ! velocita_ab_is_variant_page( $post_id ) ) {
		return $robots;
	}

	if ( ! is_array( $robots ) ) {
		return 'noindex, follow';
	}

	foreach ( array_keys( $robots ) as $key ) {
		$value = $robots[ $key ];
		if ( in_array( strtolower( (string) $key ), array( 'index', 'noindex' ), true )
			|| ( is_string( $value ) && in_array( strtolower( $value ), array( 'index', 'noindex' ), true ) ) ) {
			unset( $robots[ $key ] );
		}
	}
	$robots['noindex'] = 'noindex';
	if ( ! isset( $robots['follow'] ) && ! isset( $robots['nofollow'] ) ) {
		$robots['follow'] = 'follow';
	}
	return $robots;
}

/**
 * Canonical de la variante hacia el control. Si el usuario configuro un
 * canonical propio para la variante se respeta y no se duplica nada.
 */
function velocita_ab_variant_canonical( $value ) {
	if ( ! velocita_ab_is_page_request() ) {
		return $value;
	}
	$post_id = (int) get_queried_object_id();
	$control = velocita_ab_variant_control_id( $post_id );
	if ( ! $control ) {
		return $value;
	}
	if ( '' !== (string) get_post_meta( $post_id, '_velocita_seo_canonical', true ) ) {
		$own = (string) get_post_meta( $post_id, '_velocita_seo_canonical', true );
		return function_exists( 'velocita_builder_sanitize_seo_canonical' )
			? velocita_builder_sanitize_seo_canonical( $own )
			: esc_url_raw( $own );
	}
	$url = get_permalink( $control );
	return $url ? $url : $value;
}

/* -------------------------------------------------------------------------
   Frontend
   ------------------------------------------------------------------------- */

function velocita_ab_context_allowed() {
	if ( is_admin() ) {
		return false;
	}
	if ( function_exists( 'wp_doing_ajax' ) && wp_doing_ajax() ) {
		return false;
	}
	if ( function_exists( 'wp_doing_cron' ) && wp_doing_cron() ) {
		return false;
	}
	if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
		return false;
	}
	if ( defined( 'WP_CLI' ) && WP_CLI ) {
		return false;
	}
	if ( function_exists( 'is_feed' ) && is_feed() ) {
		return false;
	}
	if ( function_exists( 'is_preview' ) && is_preview() ) {
		return false;
	}
	if ( function_exists( 'is_404' ) && is_404() ) {
		return false;
	}
	return true;
}

/**
 * Resuelve una sola vez por peticion el experimento aplicable. Devuelve null
 * si la peticion no es una pagina control con experimento ejecutable. La
 * decision se cachea para no duplicar cookies ni impresiones entre
 * `send_headers` y `template_redirect`.
 *
 * @return array{control_id:int,experiment:array,decision:array}|null
 */
function velocita_ab_resolve_request() {
	if ( array_key_exists( 'velocita_ab_resolved', $GLOBALS ) ) {
		return $GLOBALS['velocita_ab_resolved'];
	}
	$GLOBALS['velocita_ab_resolved'] = null;

	if ( ! velocita_ab_context_allowed() || ! velocita_ab_is_page_request() ) {
		return null;
	}

	$control_id = (int) get_queried_object_id();
	if ( $control_id <= 0 ) {
		return null;
	}

	// La variante nunca vuelve a ejecutar un experimento (evita bucles).
	if ( velocita_ab_is_variant_page( $control_id ) ) {
		return null;
	}

	$experiment = velocita_ab_get_experiment( $control_id );
	if ( ! velocita_ab_experiment_is_runnable( $control_id, $experiment ) ) {
		return null;
	}

	$decision = velocita_ab_decide_for_visitor( $control_id, $experiment );
	if ( ! is_array( $decision ) ) {
		return null;
	}

	$GLOBALS['velocita_ab_resolved'] = array(
		'control_id' => $control_id,
		'experiment' => $experiment,
		'decision'   => $decision,
	);

	return $GLOBALS['velocita_ab_resolved'];
}

/**
 * `send_headers`: marca la respuesta como no cacheable antes de que los
 * plugins de cache actuen, tanto si se sirve el control como si se redirige
 * a la variante. Tambien envia las cabeceras X-Velocity-AB.
 */
function velocita_ab_send_headers() {
	$resolved = velocita_ab_resolve_request();
	if ( ! $resolved ) {
		return;
	}

	velocita_ab_disable_page_cache();
	velocita_ab_send_cache_headers( $resolved['decision']['bucket'], $resolved['control_id'] );
}

/**
 * Punto de entrada testeable: devuelve la URL de redireccion o ''.
 */
function velocita_ab_handle_request() {
	if ( ! velocita_ab_context_allowed() ) {
		return '';
	}

	// Las conversiones se cuentan en cualquier URL del frontend, no solo en la
	// pagina control: el objetivo puede ser otra pagina o entrada.
	velocita_ab_maybe_count_conversion();

	$resolved = velocita_ab_resolve_request();
	if ( ! $resolved ) {
		return '';
	}

	return isset( $resolved['decision']['redirect'] ) ? (string) $resolved['decision']['redirect'] : '';
}

function velocita_ab_template_redirect() {
	if ( ! isset( $_SERVER['REQUEST_METHOD'] ) || 'GET' !== strtoupper( (string) $_SERVER['REQUEST_METHOD'] ) ) {
		return;
	}

	velocita_ab_maybe_count_conversion();

	$resolved = velocita_ab_resolve_request();
	if ( ! $resolved ) {
		return;
	}

	$control_id = (int) $resolved['control_id'];
	$bucket     = (string) $resolved['decision']['bucket'];

	// Idempotente: si send_headers ya se ejecuto, las cabeceras se reenvian
	// con los mismos valores (Vary no se duplica).
	velocita_ab_disable_page_cache();
	velocita_ab_send_cache_headers( $bucket, $control_id );

	$redirect = isset( $resolved['decision']['redirect'] ) ? (string) $resolved['decision']['redirect'] : '';
	if ( '' === $redirect ) {
		return; // Sirve el control (A) con las cabeceras anteriores.
	}

	// La redireccion 302 nunca se cachea.
	if ( ! headers_sent() ) {
		foreach ( velocita_ab_redirect_cache_headers() as $name => $value ) {
			header( $name . ': ' . $value, true );
		}
	}

	wp_safe_redirect( $redirect, 302 );
	exit;
}

/* -------------------------------------------------------------------------
   Admin: metricas por AJAX
   ------------------------------------------------------------------------- */

function velocita_builder_ajax_ab_stats() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'ab_stats', 60, 60 );

	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) || ! velocita_builder_user_can( 'builder', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para ver las metricas.', 'velocity-builder' ) ) );
	}

	wp_send_json_success(
		array(
			'stats'      => velocita_ab_get_stats( $post_id ),
			'experiment' => velocita_ab_get_experiment( $post_id ),
		)
	);
}

add_action( 'init', 'velocita_ab_maybe_install_table', 1 );
add_action( 'init', 'velocita_ab_schedule_stats_cleanup', 2 );
add_action( 'send_headers', 'velocita_ab_send_headers', 0 );
add_action( 'template_redirect', 'velocita_ab_template_redirect', 20 );
add_action( 'wp_ajax_velocita_ab_stats', 'velocita_builder_ajax_ab_stats' );
add_action( 'velocita_builder_ab_stats_cleanup', 'velocita_ab_run_stats_cleanup' );
add_action( 'trashed_post', 'velocita_ab_cleanup_post' );
add_action( 'before_delete_post', 'velocita_ab_cleanup_post' );
add_action( 'untrashed_post', 'velocita_ab_restore_post_links' );

add_filter( 'wp_robots', 'velocita_ab_variant_robots', 20 );
add_filter( 'get_canonical_url', 'velocita_ab_variant_canonical', 30 );
