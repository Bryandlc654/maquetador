<?php
/**
 * Velocita Builder - core/security
 *
 * IP real del visitante tras proxies de confianza, limites de peticiones y validacion de URLs externas.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Helper: Validar URL externa previniendo SSRF hacia IPs privadas/redes internas
function velocita_builder_validate_external_url( $url ) {
	if ( empty( $url ) ) return false;
	$validated = wp_http_validate_url( $url );
	if ( ! $validated ) return false;

	$host = strtolower( (string) parse_url( $validated, PHP_URL_HOST ) );
	if ( empty( $host ) || $host === 'localhost' || $host === '127.0.0.1' || $host === '::1' ) {
		return false;
	}

	$ip = gethostbyname( $host );
	if ( $ip && $ip !== $host ) {
		if ( filter_var( $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) === false ) {
			return false;
		}
	}

	return $validated;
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
 * Devuelve true si se supero el limite (y NO incrementa el contador).
 */
function velocita_builder_rate_limit_exceeded( $action = 'builder_action', $max_requests = 40, $period_seconds = 60 ) {
	$user_id = get_current_user_id();
	if ( $user_id <= 0 ) {
		return false;
	}

	$key     = 'velocita_rl_' . $action . '_' . $user_id;
	$current = (int) get_transient( $key );

	if ( $current >= $max_requests ) {
		return true;
	}

	set_transient( $key, $current + 1, $period_seconds );
	return false;
}

// Helper: Rate limiting para peticiones AJAX de administración
function velocita_builder_check_authenticated_rate_limit( $action = 'builder_action', $max_requests = 40, $period_seconds = 60 ) {
	if ( velocita_builder_rate_limit_exceeded( $action, $max_requests, $period_seconds ) ) {
		wp_send_json_error( array( 'message' => __( 'Límite de solicitudes de edición excedido. Por favor espera un minuto.', 'velocita-builder' ) ), 429 );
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
