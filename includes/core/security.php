<?php
/**
 * Velocity Builder - core/security
 *
 * IP real del visitante tras proxies de confianza, limites de peticiones y validacion de URLs externas.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Rangos de IP que nunca deben ser destino de una peticion saliente. Se
 * comprueban ademas del filtro FILTER_FLAG_NO_PRIV_RANGE|NO_RES_RANGE porque
 * ese filtro no cubre todos los casos (IPv6 link-local, IPv4-mapped, etc.).
 */
function velocita_builder_blocked_ip_ranges() {
	return array(
		// IPv4
		'0.0.0.0/8',
		'10.0.0.0/8',
		'100.64.0.0/10',
		'127.0.0.0/8',
		'169.254.0.0/16',
		'172.16.0.0/12',
		'192.0.0.0/24',
		'192.0.2.0/24',
		'192.168.0.0/16',
		'198.18.0.0/15',
		'198.51.100.0/24',
		'203.0.113.0/24',
		'224.0.0.0/4',
		'240.0.0.0/4',
		// IPv6
		'::/128',
		'::1/128',
		'::ffff:0:0/96',   // IPv4-mapped
		'64:ff9b::/96',    // NAT64
		'100::/64',        // discard-only
		'2001:db8::/32',   // documentacion
		'fc00::/7',        // unique local
		'fe80::/10',       // link-local
		'ff00::/8',        // multicast
	);
}

/**
 * Normaliza una IP (quita corchetes, convierte IPv4-mapped a IPv4).
 * Devuelve '' si no es una IP valida.
 */
function velocita_builder_normalize_ip( $ip ) {
	$ip = trim( (string) $ip, " \t\n\r\0\x0B[]" );
	if ( '' === $ip || ! filter_var( $ip, FILTER_VALIDATE_IP ) ) {
		return '';
	}
	$bin = @inet_pton( $ip );
	// ::ffff:192.168.1.1 (IPv4-mapped): se valida como la IPv4 embebida.
	if ( $bin && 16 === strlen( $bin ) && "\0\0\0\0\0\0\0\0\0\0\xff\xff" === substr( $bin, 0, 12 ) ) {
		$v4 = @inet_ntop( substr( $bin, 12 ) );
		if ( $v4 ) {
			return $v4;
		}
	}
	return $ip;
}

/** IP publica y enrutable (ni privada, ni loopback, ni reservada, ni link-local). */
function velocita_builder_ip_is_public( $ip ) {
	$ip = velocita_builder_normalize_ip( $ip );
	if ( '' === $ip ) {
		return false;
	}
	if ( false === filter_var( $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) ) {
		return false;
	}
	foreach ( velocita_builder_blocked_ip_ranges() as $range ) {
		if ( velocita_builder_ip_in_cidr( $ip, $range ) ) {
			return false;
		}
	}
	return true;
}

/** Hosts que nunca se resuelven: nombres locales o de metadatos de nube. */
function velocita_builder_host_is_blocked( $host ) {
	$host = strtolower( trim( (string) $host, " \t\n\r\0\x0B.[]" ) );
	if ( '' === $host ) {
		return true;
	}
	$blocked = array( 'localhost', 'localhost.localdomain', 'metadata', 'metadata.google.internal', 'instance-data' );
	if ( in_array( $host, $blocked, true ) ) {
		return true;
	}
	foreach ( array( '.localhost', '.local', '.internal', '.home.arpa', '.lan', '.intranet', '.localdomain' ) as $suffix ) {
		if ( strlen( $host ) > strlen( $suffix ) && substr( $host, -strlen( $suffix ) ) === $suffix ) {
			return true;
		}
	}
	// IP literal: se valida despues, aqui solo se descartan formas raras.
	if ( filter_var( $host, FILTER_VALIDATE_IP ) ) {
		return false;
	}
	// Etiqueta unica sin punto (resuelve por search domain interno).
	if ( false === strpos( $host, '.' ) ) {
		return true;
	}
	return false;
}

/**
 * Resuelve A y AAAA de un host y devuelve todas sus IPs.
 * gethostbyname() solo devuelve una IPv4; aqui se necesitan tambien AAAA.
 */
function velocita_builder_resolve_host_ips( $host ) {
	static $cache = array();
	$host = strtolower( trim( (string) $host, " \t\n\r\0\x0B[]" ) );
	if ( '' === $host ) {
		return array();
	}
	if ( isset( $cache[ $host ] ) ) {
		return $cache[ $host ];
	}
	if ( filter_var( $host, FILTER_VALIDATE_IP ) ) {
		return $cache[ $host ] = array( $host );
	}

	$ips = array();
	if ( function_exists( 'dns_get_record' ) ) {
		$records = @dns_get_record( $host, DNS_A | DNS_AAAA );
		if ( is_array( $records ) ) {
			foreach ( $records as $record ) {
				if ( ! empty( $record['ip'] ) ) {
					$ips[] = (string) $record['ip'];
				}
				if ( ! empty( $record['ipv6'] ) ) {
					$ips[] = (string) $record['ipv6'];
				}
			}
		}
	}
	if ( empty( $ips ) && function_exists( 'gethostbynamel' ) ) {
		$list = @gethostbynamel( $host );
		if ( is_array( $list ) ) {
			$ips = $list;
		}
	}
	$ips = array_values( array_unique( array_filter( array_map( 'velocita_builder_normalize_ip', $ips ) ) ) );
	/**
	 * Permite sustituir la resolucion DNS (tests sin red, resolvers propios).
	 * Debe devolver una lista de IPs; se valida cada una igualmente.
	 */
	$ips = (array) apply_filters( 'velocita_builder_resolved_host_ips', $ips, $host );
	$ips = array_values( array_unique( array_filter( array_map( 'velocita_builder_normalize_ip', $ips ) ) ) );
	return $cache[ $host ] = $ips;
}

/**
 * Valida una URL externa previniendo SSRF.
 *
 * Exige http/https, host no vacio, bloquea localhost/*.local/*.internal y
 * hosts de metadatos, resuelve A y AAAA y rechaza si CUALQUIER IP resuelta es
 * privada, loopback, link-local, reservada o no publica (incluido IPv6).
 *
 * @return string|false URL validada (la original) o false.
 */
function velocita_builder_validate_external_url( $url ) {
	if ( ! is_string( $url ) ) {
		return false;
	}
	$url = trim( $url );
	if ( '' === $url || preg_match( '/[\x00-\x1f\x7f]/', $url ) ) {
		return false;
	}
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return false;
	}
	if ( ! in_array( strtolower( (string) $parts['scheme'] ), array( 'http', 'https' ), true ) ) {
		return false;
	}
	// Credenciales embebidas (https://user:pass@host) permiten confusion de host.
	if ( ! empty( $parts['user'] ) || ! empty( $parts['pass'] ) ) {
		return false;
	}
	$host = strtolower( trim( (string) $parts['host'], '[]' ) );
	if ( '' === $host || velocita_builder_host_is_blocked( $host ) ) {
		return false;
	}

	$ips = velocita_builder_resolve_host_ips( $host );
	if ( empty( $ips ) ) {
		// Sin resolucion no se puede garantizar que el destino sea publico.
		return false;
	}
	foreach ( $ips as $ip ) {
		if ( ! velocita_builder_ip_is_public( $ip ) ) {
			return false;
		}
	}

	return $url;
}

/**
 * Peticion POST saliente endurecida.
 *
 * Valida la URL y usa wp_safe_remote_post con reject_unsafe_urls, sin seguir
 * redirecciones, timeout maximo de 15 s y limite de respuesta.
 *
 * @return array|WP_Error
 */
function velocita_builder_safe_remote_post( $url, $args = array() ) {
	return velocita_builder_safe_remote_request( 'POST', $url, $args );
}

/** Peticion GET saliente endurecida. Mismo contrato que la version POST. */
function velocita_builder_safe_remote_get( $url, $args = array() ) {
	return velocita_builder_safe_remote_request( 'GET', $url, $args );
}

/**
 * Implementacion comun de las peticiones salientes seguras.
 */
function velocita_builder_safe_remote_request( $method, $url, $args = array() ) {
	$validated = velocita_builder_validate_external_url( $url );
	if ( ! $validated ) {
		return new WP_Error(
			'velocity_unsafe_url',
			__( 'La URL de destino no es segura o no se pudo validar.', 'velocity-builder' ),
			array( 'status' => 400 )
		);
	}

	$args = is_array( $args ) ? $args : array();

	// Timeout: se respeta uno menor, nunca se supera 15 s.
	$timeout = isset( $args['timeout'] ) ? (int) $args['timeout'] : 10;
	if ( $timeout <= 0 ) {
		$timeout = 10;
	}
	$args['timeout'] = min( 15, $timeout );

	$args['reject_unsafe_urls'] = true;
	$args['redirection']        = 0;
	if ( empty( $args['limit_response_size'] ) ) {
		$args['limit_response_size'] = 1024 * 1024; // 1 MB
	}

	if ( 'GET' === $method ) {
		return wp_safe_remote_get( $validated, $args );
	}
	return wp_safe_remote_post( $validated, $args );
}

/**
 * True si una constante esta definida y es truthy. Lectura dinamica para no
 * acoplar el analisis estatico a constantes de wp-config.php.
 */
function velocita_builder_constant_enabled( $constant ) {
	if ( ! defined( $constant ) ) {
		return false;
	}
	return (bool) constant( $constant );
}

/**
 * Devuelve la URL si es https, o si es http solo en desarrollo local
 * (VELOCITY_LICENSE_DEV_MODE o WP_DEBUG + host local). Si no, ''.
 */
function velocita_builder_require_https_url( $url ) {
	$url = trim( (string) $url );
	if ( '' === $url ) {
		return '';
	}
	$scheme = strtolower( (string) wp_parse_url( $url, PHP_URL_SCHEME ) );
	if ( 'https' === $scheme ) {
		return $url;
	}
	if ( 'http' !== $scheme ) {
		return '';
	}
	$dev = velocita_builder_constant_enabled( 'VELOCITY_LICENSE_DEV_MODE' ) || velocita_builder_constant_enabled( 'WP_DEBUG' );
	if ( ! $dev ) {
		return '';
	}
	$host = strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) );
	if ( in_array( $host, array( 'localhost', '127.0.0.1', '::1', '[::1]' ), true ) ) {
		return $url;
	}
	return '';
}

/**
 * Mapa opcion => constante para los secretos de integraciones. La constante
 * (definida en wp-config.php) tiene prioridad sobre la opcion.
 */
function velocita_builder_secret_constants() {
	return array(
		'velocita_mailchimp_api_key'      => 'VELOCITY_MAILCHIMP_API_KEY',
		'velocita_convertkit_api_key'     => 'VELOCITY_CONVERTKIT_API_KEY',
		'velocita_brevo_api_key'          => 'VELOCITY_BREVO_API_KEY',
		'velocita_ac_api_url'             => 'VELOCITY_ACTIVECAMPAIGN_API_URL',
		'velocita_ac_api_key'             => 'VELOCITY_ACTIVECAMPAIGN_API_KEY',
		'velocita_recaptcha_site_key'     => 'VELOCITY_RECAPTCHA_SITE_KEY',
		'velocita_recaptcha_secret_key'   => 'VELOCITY_RECAPTCHA_SECRET_KEY',
	);
}

/**
 * Lee un secreto: constante primero, luego opcion, luego valor por defecto.
 * Nunca se cachea ni se registra el valor.
 */
function velocita_builder_secret( $option, $constant = '', $default = '' ) {
	$constants = velocita_builder_secret_constants();
	if ( '' === (string) $constant && isset( $constants[ $option ] ) ) {
		$constant = $constants[ $option ];
	}
	if ( '' !== (string) $constant && defined( $constant ) ) {
		$value = constant( $constant );
		if ( is_scalar( $value ) && '' !== trim( (string) $value ) ) {
			return trim( (string) $value );
		}
	}
	$value = get_option( $option, $default );
	return is_scalar( $value ) ? (string) $value : (string) $default;
}

/** True si el secreto de una opcion viene de una constante de wp-config.php. */
function velocita_builder_secret_is_constant( $option ) {
	$constants = velocita_builder_secret_constants();
	return isset( $constants[ $option ] ) && defined( $constants[ $option ] );
}

/**
 * Valida una URL de redireccion para formularios.
 *
 * Permite rutas relativas a la raiz ("/gracias") y URLs absolutas http(s),
 * pero bloquea redirects abiertos como "//evil.com", "/\\evil.com" y esquemas
 * peligrosos (javascript:, data:, etc.).
 */
function velocita_builder_is_safe_redirect_url( $url ) {
	$url = trim( (string) $url );
	if ( '' === $url || false !== strpos( $url, '\\' ) ) {
		return false;
	}
	if ( '/' === $url[0] ) {
		return ! ( isset( $url[1] ) && '/' === $url[1] );
	}
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return false;
	}
	return in_array( strtolower( $parts['scheme'] ), array( 'http', 'https' ), true );
}

// velocita_builder_log_audit() vive en includes/audit-log.php (tabla propia).

/**
 * Comprueba y consume una peticion del rate limit del usuario actual.
 * Devuelve true si se supero el limite.
 *
 * El contador real es atomico (tabla velocity_rate_limits). El transient del
 * mismo nombre se conserva como testigo de ventana: al desaparecer (expira o
 * se borra en un test) reinicia el bucket. Cuando la tabla no esta disponible,
 * velocita_builder_rate_limit_consume() cae a transients sin error fatal.
 */
function velocita_builder_rate_limit_exceeded( $action = 'builder_action', $max_requests = 40, $period_seconds = 60 ) {
	$user_id = get_current_user_id();
	if ( $user_id <= 0 ) {
		return false;
	}

	$key = 'velocita_rl_' . $action . '_' . $user_id;
	if ( false === get_transient( $key ) ) {
		velocita_builder_rate_limit_reset( $key );
	}
	$result = velocita_builder_rate_limit_consume_key( $key, $max_requests, $period_seconds );
	set_transient( $key, 1, max( 1, (int) $period_seconds ) );

	return empty( $result['allowed'] );
}

// Helper: Rate limiting para peticiones AJAX de administración
function velocita_builder_check_authenticated_rate_limit( $action = 'builder_action', $max_requests = 40, $period_seconds = 60 ) {
	if ( velocita_builder_rate_limit_exceeded( $action, $max_requests, $period_seconds ) ) {
		wp_send_json_error( array( 'message' => __( 'Límite de solicitudes de edición excedido. Por favor espera un minuto.', 'velocity-builder' ) ), 429 );
	}
}

/**
 * Comprueba si una IP (v4 o v6) pertenece a un rango CIDR.
 */
function velocita_builder_ip_in_cidr( $ip, $cidr ) {
	if ( false === strpos( $cidr, '/' ) ) {
		$cidr .= ( false !== strpos( $cidr, ':' ) ) ? '/128' : '/32';
	}
	list( $subnet, $bits ) = explode( '/', $cidr, 2 );
	$ip_bin     = @inet_pton( $ip );
	$subnet_bin = @inet_pton( $subnet );
	if ( false === $ip_bin || false === $subnet_bin || strlen( $ip_bin ) !== strlen( $subnet_bin ) ) {
		return false;
	}
	$bits  = (int) $bits;
	$bytes = intdiv( $bits, 8 );
	if ( substr( $ip_bin, 0, $bytes ) !== substr( $subnet_bin, 0, $bytes ) ) {
		return false;
	}
	$rem = $bits % 8;
	if ( 0 === $rem ) {
		return true;
	}
	$mask = chr( ( 0xFF << ( 8 - $rem ) ) & 0xFF );
	return ( $ip_bin[ $bytes ] & $mask ) === ( $subnet_bin[ $bytes ] & $mask );
}

/**
 * Proxies cuyas cabeceras de IP se aceptan. Por defecto los rangos oficiales
 * de Cloudflare (https://www.cloudflare.com/ips/). Para otro proxy/balanceador:
 * add_filter( 'velocita_trusted_proxies', fn( $r ) => array_merge( $r, array( '10.0.0.0/8' ) ) );
 */
function velocita_builder_trusted_proxies() {
	$cloudflare = array(
		'173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
		'108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
		'162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
		'2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
		'2a06:98c0::/29', '2c0f:f248::/32',
	);
	return (array) apply_filters( 'velocita_trusted_proxies', $cloudflare );
}

function velocita_builder_is_trusted_proxy( $ip ) {
	foreach ( velocita_builder_trusted_proxies() as $range ) {
		if ( velocita_builder_ip_in_cidr( $ip, trim( (string) $range ) ) ) {
			return true;
		}
	}
	return false;
}

/**
 * IP real del visitante. Las cabeceras CF-Connecting-IP / X-Forwarded-For
 * solo se aceptan si la conexion viene de un proxy de confianza; si no,
 * cualquiera podria falsificarlas para saltarse el limite de envios.
 * En X-Forwarded-For se toma la primera IP desde la derecha que no sea proxy.
 */
function velocita_builder_client_ip() {
	static $cache = array();
	$cache_key = ( $_SERVER['REMOTE_ADDR'] ?? '' ) . '|' . ( $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '' ) . '|' . ( $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '' );
	if ( isset( $cache[ $cache_key ] ) ) {
		return $cache[ $cache_key ];
	}
	$remote = isset( $_SERVER['REMOTE_ADDR'] ) ? trim( (string) $_SERVER['REMOTE_ADDR'] ) : '';
	$ip     = filter_var( $remote, FILTER_VALIDATE_IP ) ? $remote : '0.0.0.0';

	if ( '0.0.0.0' !== $ip && velocita_builder_is_trusted_proxy( $ip ) ) {
		$cf = isset( $_SERVER['HTTP_CF_CONNECTING_IP'] ) ? trim( (string) $_SERVER['HTTP_CF_CONNECTING_IP'] ) : '';
		if ( filter_var( $cf, FILTER_VALIDATE_IP ) ) {
			$ip = $cf;
		} elseif ( ! empty( $_SERVER['HTTP_X_FORWARDED_FOR'] ) ) {
			$chain = array_reverse( array_map( 'trim', explode( ',', (string) $_SERVER['HTTP_X_FORWARDED_FOR'] ) ) );
			foreach ( $chain as $hop ) {
				if ( ! filter_var( $hop, FILTER_VALIDATE_IP ) ) {
					break;
				}
				$ip = $hop;
				if ( ! velocita_builder_is_trusted_proxy( $hop ) ) {
					break;
				}
			}
		}
	}
	$cache[ $cache_key ] = (string) apply_filters( 'velocita_client_ip', $ip );
	return $cache[ $cache_key ];
}
