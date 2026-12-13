<?php
/**
 * Velocity Builder - features/licensing
 *
 * Cliente de licencias y actualizaciones compatible con EDD Software
 * Licensing. Toda la configuracion vive en constantes de wp-config.php; el
 * plugin no incluye credenciales ni URLs de tienda reales.
 *
 * Endpoints (POST):
 *   {store}/edd-sl/activate
 *   {store}/edd-sl/deactivate
 *   {store}/edd-sl/check
 *   {store}/edd-sl/get_version
 *
 * Sin VELOCITY_LICENSE_STORE_URL el plugin funciona en modo "no configurado":
 * no se llama a ninguna API y no se inyectan actualizaciones.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! defined( 'VELOCITY_LICENSE_STORE_URL' ) ) {
	define( 'VELOCITY_LICENSE_STORE_URL', '' );
}
if ( ! defined( 'VELOCITY_LICENSE_ITEM_ID' ) ) {
	define( 'VELOCITY_LICENSE_ITEM_ID', '' );
}
if ( ! defined( 'VELOCITY_LICENSE_ITEM_NAME' ) ) {
	define( 'VELOCITY_LICENSE_ITEM_NAME', 'Velocity Builder' );
}
if ( ! defined( 'VELOCITY_LICENSE_DEV_MODE' ) ) {
	define( 'VELOCITY_LICENSE_DEV_MODE', false );
}
if ( ! defined( 'VELOCITY_LICENSE_RENEW_URL' ) ) {
	define( 'VELOCITY_LICENSE_RENEW_URL', '' );
}
if ( ! defined( 'VELOCITY_LICENSE_API_BASE' ) ) {
	define( 'VELOCITY_LICENSE_API_BASE', '' );
}

const VELOCITY_LICENSE_OPTION      = 'velocity_license';
const VELOCITY_LICENSE_CACHE       = 'velocity_license_update';
const VELOCITY_LICENSE_CRON        = 'velocity_license_daily_check';
const VELOCITY_LICENSE_PLUGIN_SLUG = 'velocity-builder/velocity-builder.php';

/**
 * Estructura por defecto de la opcion velocity_license.
 *
 * @return array
 */
function velocita_license_defaults() {
	return array(
		'key'            => '',
		'status'         => 'inactive',
		'expires'        => '',
		'activated_at'   => '',
		'last_check'     => '',
		'last_error'     => '',
		'customer_email' => '',
	);
}

/**
 * Datos normalizados de la licencia.
 *
 * @return array
 */
function velocita_license_get_data() {
	$stored = get_option( VELOCITY_LICENSE_OPTION, array() );
	if ( ! is_array( $stored ) ) {
		$stored = array();
	}
	return array_merge( velocita_license_defaults(), array_intersect_key( $stored, velocita_license_defaults() ) );
}

/**
 * Guarda los datos de licencia sin autoload (no se leen en cada request).
 *
 * @param array $data Datos.
 * @return array
 */
function velocita_license_save_data( array $data ) {
	$data = array_merge( velocita_license_defaults(), array_intersect_key( $data, velocita_license_defaults() ) );
	update_option( VELOCITY_LICENSE_OPTION, $data, false );
	return $data;
}

/**
 * URL de la tienda. Cadena vacia = modo no configurado.
 *
 * @return string
 */
function velocita_license_store_url() {
	$url = defined( 'VELOCITY_LICENSE_STORE_URL' ) ? (string) VELOCITY_LICENSE_STORE_URL : '';
	$url = (string) apply_filters( 'velocita_license_store_url', $url );
	return untrailingslashit( trim( $url ) );
}

/**
 * Base del endpoint EDD. Por defecto la raiz de la tienda; VELOCITY_LICENSE_API_BASE
 * o el filtro permiten tiendas con una ruta propia.
 *
 * @return string
 */
function velocita_license_api_base() {
	$base = defined( 'VELOCITY_LICENSE_API_BASE' ) ? (string) VELOCITY_LICENSE_API_BASE : '';
	/**
	 * Permite definir una base de API propia. Vacia usa {store}/.
	 *
	 * @param string $base Base.
	 */
	$base = trim( (string) apply_filters( 'velocita_license_api_base', $base ) );
	if ( '' === $base ) {
		return velocita_license_store_url() . '/';
	}
	return $base;
}

/**
 * Mapa de acciones internas a las acciones estandar de EDD Software Licensing.
 *
 * @param string $action Accion interna o estandar.
 * @return string Accion estandar, o cadena vacia si no es valida.
 */
function velocita_license_edd_action( $action ) {
	$action = sanitize_key( (string) $action );
	$map    = array(
		'activate'           => 'activate_license',
		'deactivate'         => 'deactivate_license',
		'check'              => 'check_license',
		'get_version'        => 'get_version',
		'activate_license'   => 'activate_license',
		'deactivate_license' => 'deactivate_license',
		'check_license'      => 'check_license',
	);
	return isset( $map[ $action ] ) ? $map[ $action ] : '';
}

/**
 * ID del producto en la tienda.
 *
 * @return string
 */
function velocita_license_item_id() {
	$id = defined( 'VELOCITY_LICENSE_ITEM_ID' ) ? (string) VELOCITY_LICENSE_ITEM_ID : '';
	return (string) apply_filters( 'velocita_license_item_id', trim( $id ) );
}

/**
 * Nombre comercial del producto.
 *
 * @return string
 */
function velocita_license_item_name() {
	$name = defined( 'VELOCITY_LICENSE_ITEM_NAME' ) ? (string) VELOCITY_LICENSE_ITEM_NAME : 'Velocity Builder';
	return (string) apply_filters( 'velocita_license_item_name', trim( $name ) );
}

/**
 * Modo desarrollo/staging. Permite tienda sin HTTPS y entornos locales.
 *
 * @return bool
 */
function velocita_license_dev_mode() {
	// La constante se define arriba si no venia de wp-config.php.
	$dev = (bool) constant( 'VELOCITY_LICENSE_DEV_MODE' );
	if ( ! $dev && function_exists( 'wp_get_environment_type' ) ) {
		$dev = in_array( wp_get_environment_type(), array( 'local', 'development' ), true );
	}
	return (bool) apply_filters( 'velocita_license_dev_mode', $dev );
}

/**
 * Comprueba si hay tienda e item configurados.
 *
 * @return bool
 */
function velocita_license_is_configured() {
	return '' !== velocita_license_store_url() && '' !== velocita_license_item_id();
}

/**
 * Clave de licencia: constante primero (wp-config) y opcion despues.
 *
 * @return string
 */
function velocita_license_get_key() {
	if ( defined( 'VELOCITY_LICENSE_KEY' ) ) {
		$constant = trim( (string) VELOCITY_LICENSE_KEY );
		if ( '' !== $constant ) {
			return $constant;
		}
	}
	$data = velocita_license_get_data();
	return trim( (string) $data['key'] );
}

/**
 * Enmascara un valor de clave.
 *
 * @param string $key Clave.
 * @return string
 */
function velocita_license_mask_value( $key ) {
	$key = (string) $key;
	if ( '' === $key ) {
		return '';
	}
	$length = strlen( $key );
	if ( $length <= 8 ) {
		return str_repeat( '*', max( 4, $length ) );
	}
	return substr( $key, 0, 4 ) . '-****-' . substr( $key, -4 );
}

/**
 * Clave enmascarada para mostrar en el admin. Nunca devuelve la clave completa.
 *
 * @return string
 */
function velocita_license_masked_key() {
	return velocita_license_mask_value( velocita_license_get_key() );
}

/**
 * Dias de gracia tras la expiracion. Por defecto 0 para conservar la
 * semantica historica: una licencia caducada no esta activa.
 *
 * @return int
 */
function velocita_license_grace_days() {
	/**
	 * Periodo de gracia, en dias, durante el que una licencia caducada sigue
	 * recibiendo actualizaciones. 0 lo desactiva.
	 *
	 * @param int $days Dias de gracia.
	 */
	$days = (int) apply_filters( 'velocita_license_grace_days', 0 );
	return max( 0, $days );
}

/**
 * Marca temporal de expiracion, o null si es vitalicia o no tiene fecha.
 *
 * @return int|null
 */
function velocita_license_expiry_timestamp() {
	$data    = velocita_license_get_data();
	$expires = trim( (string) $data['expires'] );
	if ( '' === $expires || 'lifetime' === strtolower( $expires ) ) {
		return null;
	}
	$timestamp = strtotime( $expires );
	return $timestamp ? $timestamp : null;
}

/**
 * Dias restantes hasta la expiracion. Negativo si ya caduco; null si es
 * vitalicia o no tiene fecha.
 *
 * @return int|null
 */
function velocita_license_days_left() {
	$timestamp = velocita_license_expiry_timestamp();
	if ( null === $timestamp ) {
		return null;
	}
	return (int) floor( ( $timestamp - time() ) / DAY_IN_SECONDS );
}

/**
 * Estado efectivo: active, grace, expired o el estado guardado.
 *
 * @return string
 */
function velocita_license_effective_status() {
	$data   = velocita_license_get_data();
	$status = (string) $data['status'];
	if ( ! in_array( $status, array( 'active', 'expired' ), true ) ) {
		return $status;
	}
	$timestamp = velocita_license_expiry_timestamp();
	if ( null === $timestamp ) {
		return 'active' === $status ? 'active' : 'expired';
	}
	if ( $timestamp >= time() ) {
		return 'active' === $status ? 'active' : 'expired';
	}
	$grace_days = velocita_license_grace_days();
	if ( $grace_days > 0 ) {
		$overdue_days = (int) ceil( ( time() - $timestamp ) / DAY_IN_SECONDS );
		if ( $overdue_days <= $grace_days ) {
			return 'grace';
		}
	}
	return 'expired';
}

/**
 * Estado efectivo: activo, en gracia, expirado o inactivo.
 *
 * @return bool
 */
function velocita_license_is_active() {
	$status = velocita_license_effective_status();
	if ( ! in_array( $status, array( 'active', 'grace' ), true ) ) {
		return false;
	}
	return '' !== velocita_license_get_key();
}

/**
 * Etiqueta traducida para un estado de licencia.
 *
 * @param string $status Estado.
 * @return string
 */
function velocita_license_status_label( $status ) {
	$status = sanitize_key( (string) $status );
	$labels = array(
		'active'             => __( 'Activa', 'velocity-builder' ),
		'grace'              => __( 'En periodo de gracia', 'velocity-builder' ),
		'expired'            => __( 'Caducada', 'velocity-builder' ),
		'revoked'            => __( 'Revocada', 'velocity-builder' ),
		'disabled'           => __( 'Deshabilitada', 'velocity-builder' ),
		'site_inactive'      => __( 'Inactiva en este sitio', 'velocity-builder' ),
		'item_name_mismatch' => __( 'Licencia de otro producto', 'velocity-builder' ),
		'missing'            => __( 'Clave no encontrada', 'velocity-builder' ),
		'invalid'            => __( 'No valida', 'velocity-builder' ),
		'inactive'           => __( 'Inactiva', 'velocity-builder' ),
	);
	return isset( $labels[ $status ] ) ? $labels[ $status ] : $status;
}

/**
 * Mensaje claro en espanol para los estados devueltos por la tienda.
 *
 * @param string $status   Estado.
 * @param string $fallback Mensaje de la tienda, si lo hay.
 * @return string
 */
function velocita_license_status_message( $status, $fallback = '' ) {
	$status   = sanitize_key( (string) $status );
	$messages = array(
		'revoked'            => __( 'La licencia ha sido revocada. Contacta con la tienda o renueva tu licencia.', 'velocity-builder' ),
		'expired'            => __( 'La licencia ha caducado. Renueva para seguir recibiendo actualizaciones.', 'velocity-builder' ),
		'disabled'           => __( 'La licencia esta deshabilitada en la tienda.', 'velocity-builder' ),
		'site_inactive'      => __( 'La licencia no esta activa para este sitio. Reactívala o revisa el limite de sitios.', 'velocity-builder' ),
		'item_name_mismatch' => __( 'La licencia pertenece a otro producto y no es valida para Velocity Builder.', 'velocity-builder' ),
		'missing'            => __( 'La tienda no reconoce esta clave de licencia.', 'velocity-builder' ),
		'invalid'            => __( 'La clave de licencia no es valida.', 'velocity-builder' ),
		'inactive'           => __( 'La licencia no esta activa.', 'velocity-builder' ),
		'grace'              => __( 'La licencia ha caducado y esta en periodo de gracia.', 'velocity-builder' ),
	);
	if ( isset( $messages[ $status ] ) ) {
		return $messages[ $status ];
	}
	if ( '' !== (string) $fallback ) {
		return (string) $fallback;
	}
	return sprintf(
		/* translators: %s: estado de licencia. */
		__( 'Estado de licencia: %s.', 'velocity-builder' ),
		$status
	);
}

/**
 * Traduce errores de red de WordPress sin exponer detalles internos.
 *
 * @param WP_Error $error Error.
 * @return string
 */
function velocita_license_error_message( $error ) {
	if ( ! is_wp_error( $error ) ) {
		return '';
	}
	$code    = (string) $error->get_error_code();
	$message = strtolower( (string) $error->get_error_message() );
	if ( 'http_request_failed' === $code ) {
		if ( false !== strpos( $message, 'timed out' ) || false !== strpos( $message, 'timeout' ) ) {
			return __( 'La tienda de licencias tardo demasiado en responder. Se conserva el ultimo estado valido.', 'velocity-builder' );
		}
		return __( 'No se pudo conectar con la tienda de licencias. Se conserva el ultimo estado valido.', 'velocity-builder' );
	}
	if ( 'bad_response' === $code ) {
		return __( 'La tienda de licencias devolvio un error HTTP. Se conserva el ultimo estado valido.', 'velocity-builder' );
	}
	if ( 'invalid_response' === $code ) {
		return __( 'La tienda de licencias devolvio una respuesta no valida. Se conserva el ultimo estado valido.', 'velocity-builder' );
	}
	return (string) $error->get_error_message();
}

/**
 * URL de renovacion. Vacia si no se define; nunca se inventa.
 *
 * @return string
 */
function velocita_license_renew_url() {
	$url = defined( 'VELOCITY_LICENSE_RENEW_URL' ) ? (string) VELOCITY_LICENSE_RENEW_URL : '';
	/**
	 * Permite definir la URL de renovacion sin tocar wp-config.php.
	 *
	 * @param string $url URL.
	 */
	$url = trim( (string) apply_filters( 'velocita_license_renew_url', $url ) );
	if ( '' === $url ) {
		return '';
	}
	$url   = esc_url_raw( $url );
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return '';
	}
	$scheme = strtolower( (string) $parts['scheme'] );
	$host   = strtolower( (string) $parts['host'] );
	$local  = in_array( $host, array( 'localhost', '127.0.0.1', '::1' ), true );
	if ( ! in_array( $scheme, array( 'http', 'https' ), true ) ) {
		return '';
	}
	if ( 'https' !== $scheme && ! velocita_license_dev_mode() && ! $local ) {
		return '';
	}
	return $url;
}

/**
 * Valida la URL de la tienda para peticiones salientes.
 *
 * @param string $url URL.
 * @return true|WP_Error
 */
function velocita_license_validate_store_url( $url ) {
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['host'] ) || empty( $parts['scheme'] ) ) {
		return new WP_Error( 'invalid_store_url', __( 'La URL de la tienda de licencias no es valida.', 'velocity-builder' ) );
	}
	$scheme = strtolower( (string) $parts['scheme'] );
	$host   = strtolower( (string) $parts['host'] );
	$local  = in_array( $host, array( 'localhost', '127.0.0.1', '::1' ), true );
	if ( ! in_array( $scheme, array( 'http', 'https' ), true ) ) {
		return new WP_Error( 'invalid_store_url', __( 'La tienda de licencias debe usar HTTP o HTTPS.', 'velocity-builder' ) );
	}
	if ( 'https' !== $scheme && ! velocita_license_dev_mode() && ! $local ) {
		return new WP_Error( 'insecure_store_url', __( 'La tienda de licencias debe usar HTTPS. Activa VELOCITY_LICENSE_DEV_MODE solo en desarrollo.', 'velocity-builder' ) );
	}
	return true;
}

/**
 * Normaliza un hash hexadecimal (sha256 de 64 o checksum legacy de 32).
 *
 * @param mixed $value Valor.
 * @return string
 */
function velocita_license_normalize_hash( $value ) {
	$value = (string) $value;
	$value = (string) preg_replace( '/^\s*(sha256|sha1|md5)\s*[:=]\s*/i', '', $value );
	$hash  = strtolower( (string) preg_replace( '/[^a-fA-F0-9]/', '', $value ) );
	return in_array( strlen( $hash ), array( 32, 64 ), true ) ? $hash : '';
}

/**
 * Infiere un estado conocido a partir del texto de error de la tienda.
 *
 * @param string $text Texto.
 * @return string Estado o cadena vacia.
 */
function velocita_license_infer_status( $text ) {
	$normalized = strtolower( (string) $text );
	$normalized = (string) preg_replace( '/[^a-z0-9]+/', '_', $normalized );
	foreach ( array( 'item_name_mismatch', 'site_inactive', 'revoked', 'expired', 'disabled', 'missing', 'invalid' ) as $status ) {
		if ( false !== strpos( $normalized, $status ) ) {
			return $status;
		}
	}
	return '';
}

/**
 * Normaliza la respuesta de EDD sin confiar en ningun campo.
 *
 * @param mixed $body Cuerpo decodificado.
 * @return array
 */
function velocita_license_sanitize_response( $body ) {
	$out = array(
		'success'        => false,
		'status'         => 'inactive',
		'has_status'     => false,
		'expires'        => '',
		'new_version'    => '',
		'download_link'  => '',
		'package'        => '',
		'checksum'       => '',
		'sha256'         => '',
		'signature'      => '',
		'customer_email' => '',
		'tested'         => '',
		'requires'       => '',
		'error'          => '',
	);
	if ( ! is_array( $body ) ) {
		return $out;
	}

	$out['success'] = ! empty( $body['success'] );

	$status  = '';
	$expires = '';
	if ( isset( $body['license'] ) && is_array( $body['license'] ) ) {
		$status  = isset( $body['license']['status'] ) ? $body['license']['status'] : '';
		$expires = isset( $body['license']['expires'] ) ? $body['license']['expires'] : '';
	} elseif ( isset( $body['license'] ) ) {
		$status = $body['license'];
	}
	if ( '' === (string) $status && isset( $body['status'] ) ) {
		$status = $body['status'];
	}

	if ( isset( $body['error'] ) ) {
		$out['error'] = sanitize_text_field( (string) $body['error'] );
	} elseif ( isset( $body['msg'] ) ) {
		$out['error'] = sanitize_text_field( (string) $body['msg'] );
	}

	$raw_status = sanitize_key( strtolower( (string) $status ) );
	if ( 'valid' === $raw_status ) {
		// EDD Software Licensing devuelve "valid" en activate/check.
		$raw_status = 'active';
	}
	$inferred = '';
	if ( '' === $raw_status && '' !== $out['error'] ) {
		$inferred = velocita_license_infer_status( $out['error'] );
	}
	$out['status']     = '' !== $raw_status ? $raw_status : $inferred;
	$out['has_status'] = ( '' !== $raw_status || '' !== $inferred || $out['success'] );
	if ( '' === $out['status'] ) {
		$out['status'] = $out['success'] ? 'active' : 'inactive';
	}

	if ( '' === (string) $expires && isset( $body['expires'] ) ) {
		$expires = $body['expires'];
	}
	$out['expires'] = sanitize_text_field( (string) $expires );

	foreach ( array( 'new_version', 'tested', 'requires' ) as $field ) {
		if ( isset( $body[ $field ] ) ) {
			$out[ $field ] = sanitize_text_field( (string) $body[ $field ] );
		}
	}
	foreach ( array( 'download_link', 'package' ) as $field ) {
		if ( isset( $body[ $field ] ) ) {
			$out[ $field ] = esc_url_raw( (string) $body[ $field ] );
		}
	}
	if ( '' === $out['package'] ) {
		$out['package'] = $out['download_link'];
	}
	if ( '' === $out['download_link'] ) {
		$out['download_link'] = $out['package'];
	}
	if ( isset( $body['customer_email'] ) ) {
		$out['customer_email'] = sanitize_email( (string) $body['customer_email'] );
	}

	$out['checksum'] = isset( $body['checksum'] ) ? velocita_license_normalize_hash( $body['checksum'] ) : '';
	if ( isset( $body['sha256'] ) ) {
		$sha256        = velocita_license_normalize_hash( $body['sha256'] );
		$out['sha256'] = 64 === strlen( $sha256 ) ? $sha256 : '';
	}
	if ( isset( $body['signature'] ) ) {
		$out['signature'] = substr( sanitize_text_field( (string) $body['signature'] ), 0, 512 );
	}

	return $out;
}

/**
 * Indica si la respuesta de la tienda es concluyente y puede sustituir al
 * estado guardado. Success o un estado explicito lo son; una respuesta vacia
 * con error generico se considera transitoria.
 *
 * @param array $result Respuesta normalizada.
 * @return bool
 */
function velocita_license_response_is_definitive( array $result ) {
	return ! empty( $result['success'] ) || ! empty( $result['has_status'] );
}

/**
 * POST autenticado contra EDD Software Licensing.
 *
 * @param string $action  activate|deactivate|check|get_version o accion EDD.
 * @param string $license Clave a enviar.
 * @param array  $extra   Campos adicionales.
 * @return array|WP_Error
 */
function velocita_license_request( $action, $license = '', $extra = array() ) {
	$edd_action = velocita_license_edd_action( $action );
	if ( '' === $edd_action ) {
		return new WP_Error( 'invalid_action', __( 'Accion de licencia no valida.', 'velocity-builder' ) );
	}
	if ( ! velocita_license_is_configured() ) {
		return new WP_Error( 'not_configured', __( 'La tienda de licencias no esta configurada.', 'velocity-builder' ) );
	}

	$store = velocita_license_store_url();
	$valid = velocita_license_validate_store_url( $store );
	if ( is_wp_error( $valid ) ) {
		return $valid;
	}

	$base  = velocita_license_api_base();
	$valid = velocita_license_validate_store_url( $base );
	if ( is_wp_error( $valid ) ) {
		return $valid;
	}

	$license = trim( (string) $license );
	if ( '' === $license && 'activate_license' !== $edd_action ) {
		return new WP_Error( 'missing_key', __( 'Falta la clave de licencia.', 'velocity-builder' ) );
	}

	$body = array_merge(
		array(
			'edd_action'  => $edd_action,
			'item_id'     => velocita_license_item_id(),
			'item_name'   => velocita_license_item_name(),
			'license'     => $license,
			'url'         => home_url( '/' ),
			'environment' => home_url( '/' ),
		),
		is_array( $extra ) ? $extra : array()
	);

	$fallback  = $store . '/edd-sl/' . $edd_action;
	$endpoints = array( $base );
	// Fallback documentado: un solo reintento si la raiz devuelve 404.
	if ( untrailingslashit( $base ) !== untrailingslashit( $fallback ) ) {
		$endpoints[] = $fallback;
	}

	foreach ( $endpoints as $index => $endpoint ) {
		$response = wp_safe_remote_post(
			$endpoint,
			array(
				'timeout'     => 15,
				'redirection' => 0,
				'headers'     => array( 'Accept' => 'application/json' ),
				'body'        => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$code = (int) wp_remote_retrieve_response_code( $response );
		if ( 404 === $code && 0 === $index && isset( $endpoints[1] ) ) {
			// Reintento unico en la ruta historica de EDD.
			continue;
		}
		if ( $code < 200 || $code >= 300 ) {
			return new WP_Error(
				'bad_response',
				sprintf(
					/* translators: %d: codigo HTTP. */
					__( 'La tienda de licencias respondio con un error HTTP (%d).', 'velocity-builder' ),
					$code
				)
			);
		}

		$decoded = json_decode( (string) wp_remote_retrieve_body( $response ), true );
		if ( ! is_array( $decoded ) ) {
			return new WP_Error( 'invalid_response', __( 'La respuesta de la tienda no es JSON valido.', 'velocity-builder' ) );
		}

		return velocita_license_sanitize_response( $decoded );
	}

	return new WP_Error( 'bad_response', __( 'La tienda de licencias no respondio al endpoint configurado.', 'velocity-builder' ) );
}

/**
 * Limite de descarga del paquete de actualizacion (64 MB por defecto).
 *
 * @return int
 */
function velocita_license_update_max_bytes() {
	/**
	 * Limite en bytes del ZIP de actualizacion.
	 *
	 * @param int $max Limite.
	 */
	$max = (int) apply_filters( 'velocita_license_update_max_bytes', 64 * MB_IN_BYTES );
	return $max > 0 ? $max : 64 * MB_IN_BYTES;
}

/**
 * Checksum esperado de la cache: sha256 (64) o checksum legacy (32/64).
 *
 * @param array $update Datos cacheados.
 * @return string
 */
function velocita_license_expected_checksum( array $update ) {
	if ( ! empty( $update['sha256'] ) ) {
		$sha256 = velocita_license_normalize_hash( $update['sha256'] );
		if ( 64 === strlen( $sha256 ) ) {
			return $sha256;
		}
	}
	if ( ! empty( $update['checksum'] ) ) {
		$checksum = velocita_license_normalize_hash( $update['checksum'] );
		if ( '' !== $checksum ) {
			return $checksum;
		}
	}
	return '';
}

/**
 * Comprueba el hash de un archivo descargado.
 *
 * @param string $file     Ruta.
 * @param string $expected Hash esperado.
 * @return bool
 */
function velocita_license_verify_file_hash( $file, $expected ) {
	$expected  = strtolower( (string) $expected );
	$algorithm = 64 === strlen( $expected ) ? 'sha256' : ( 32 === strlen( $expected ) ? 'md5' : '' );
	if ( '' === $algorithm || ! is_file( $file ) ) {
		return false;
	}
	$actual = hash_file( $algorithm, $file );
	return is_string( $actual ) && hash_equals( $expected, strtolower( $actual ) );
}

/**
 * Valida la URL del paquete de actualizacion antes de descargarlo.
 *
 * @param string $url URL.
 * @return true|WP_Error
 */
function velocita_license_validate_package_url( $url ) {
	$url = trim( (string) $url );
	if ( '' === $url ) {
		return new WP_Error( 'velocity_license_package_missing', __( 'La actualizacion no incluye una URL de paquete.', 'velocity-builder' ) );
	}
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return new WP_Error( 'velocity_license_invalid_package', __( 'La URL del paquete de actualizacion no es valida.', 'velocity-builder' ) );
	}
	$scheme = strtolower( (string) $parts['scheme'] );
	$host   = strtolower( (string) $parts['host'] );
	$local  = in_array( $host, array( 'localhost', '127.0.0.1', '::1' ), true );
	if ( ! in_array( $scheme, array( 'http', 'https' ), true ) ) {
		return new WP_Error( 'velocity_license_invalid_package', __( 'El paquete de actualizacion debe usar HTTP o HTTPS.', 'velocity-builder' ) );
	}
	if ( 'https' !== $scheme && ! velocita_license_dev_mode() && ! $local ) {
		return new WP_Error( 'velocity_license_insecure_package', __( 'El paquete de actualizacion debe usar HTTPS. Activa VELOCITY_LICENSE_DEV_MODE solo en desarrollo.', 'velocity-builder' ) );
	}
	// En produccion se exige un host publico para evitar SSRF hacia la red interna.
	if ( ! velocita_license_dev_mode() && function_exists( 'velocita_builder_validate_external_url' ) ) {
		$validated = velocita_builder_validate_external_url( $url );
		if ( false === $validated ) {
			return new WP_Error( 'velocity_license_unsafe_package', __( 'El host del paquete de actualizacion no es publico o no se pudo validar.', 'velocity-builder' ) );
		}
	}
	return true;
}

/**
 * Determina si la descarga corresponde a este plugin.
 *
 * @param string $package    URL.
 * @param array  $hook_extra Contexto del upgrader.
 * @return bool
 */
function velocita_license_is_plugin_update( $package, $hook_extra ) {
	if ( is_array( $hook_extra ) ) {
		$plugin = isset( $hook_extra['plugin'] ) ? (string) $hook_extra['plugin'] : '';
		$slug   = isset( $hook_extra['slug'] ) ? (string) $hook_extra['slug'] : '';
		if ( VELOCITY_LICENSE_PLUGIN_SLUG === $plugin ) {
			return true;
		}
		if ( in_array( $slug, array( 'velocity-builder', VELOCITY_LICENSE_PLUGIN_SLUG ), true ) ) {
			return true;
		}
	}
	$cached = get_option( VELOCITY_LICENSE_CACHE, array() );
	if ( ! is_array( $cached ) ) {
		return false;
	}
	$cached_package = ! empty( $cached['package'] ) ? (string) $cached['package'] : (string) ( $cached['download_link'] ?? '' );
	return '' !== $cached_package && $cached_package === (string) $package;
}

/**
 * Registra un temporal para limpiarlo al terminar el upgrader.
 *
 * @param string $path Ruta.
 * @return void
 */
function velocita_license_track_temp_file( $path ) {
	if ( ! isset( $GLOBALS['velocita_license_temp_files'] ) || ! is_array( $GLOBALS['velocita_license_temp_files'] ) ) {
		$GLOBALS['velocita_license_temp_files'] = array();
	}
	$GLOBALS['velocita_license_temp_files'][] = (string) $path;
}

/**
 * Elimina los temporales de actualizacion pendientes.
 *
 * @return void
 */
function velocita_license_cleanup_temp_files() {
	if ( empty( $GLOBALS['velocita_license_temp_files'] ) || ! is_array( $GLOBALS['velocita_license_temp_files'] ) ) {
		return;
	}
	foreach ( array_unique( $GLOBALS['velocita_license_temp_files'] ) as $file ) {
		if ( is_string( $file ) && '' !== $file && file_exists( $file ) ) {
			@unlink( $file ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}
	}
	$GLOBALS['velocita_license_temp_files'] = array();
}

/**
 * Callback de limpieza para los hooks del upgrader.
 *
 * @param mixed ...$args Argumentos del hook (no usados).
 * @return void
 */
function velocita_license_cleanup_temp_update( ...$args ) {
	unset( $args );
	velocita_license_cleanup_temp_files();
}
add_action( 'upgrader_process_complete', 'velocita_license_cleanup_temp_update', 10, 2 );
add_action( 'upgrader_post_install', 'velocita_license_cleanup_temp_update', 10, 3 );
add_action( 'shutdown', 'velocita_license_cleanup_temp_files' );

/**
 * Verifica el paquete antes de que WordPress lo instale.
 *
 * Si la tienda publica un checksum, el ZIP se descarga a un temporal, se
 * calcula su hash y solo se devuelve la ruta si coincide. Sin checksum se
 * mantiene la descarga normal, pero se valida HTTPS y host publico.
 *
 * @param false|string|WP_Error $reply      Respuesta previa.
 * @param string                $package    URL del paquete.
 * @param object|null           $upgrader   Upgrader (no usado).
 * @param array                 $hook_extra Contexto.
 * @return false|string|WP_Error
 */
function velocita_license_pre_download( $reply, $package, $upgrader = null, $hook_extra = array() ) {
	if ( is_wp_error( $reply ) ) {
		return $reply;
	}
	if ( false !== $reply ) {
		// Otro filtro ya resolvio la descarga: no se pisa.
		return $reply;
	}
	if ( ! velocita_license_is_plugin_update( $package, $hook_extra ) ) {
		return $reply;
	}

	$package = esc_url_raw( (string) $package );
	$valid   = velocita_license_validate_package_url( $package );
	if ( is_wp_error( $valid ) ) {
		return $valid;
	}
	if ( ! velocita_license_is_active() ) {
		return new WP_Error( 'velocity_license_inactive', __( 'La licencia no esta activa; no se descarga la actualizacion.', 'velocity-builder' ) );
	}

	$update   = get_option( VELOCITY_LICENSE_CACHE, array() );
	$update   = is_array( $update ) ? $update : array();
	$expected = velocita_license_expected_checksum( $update );
	if ( '' === $expected ) {
		// Sin checksum se conserva el comportamiento normal de WordPress.
		return $reply;
	}

	$cached_package = ! empty( $update['package'] ) ? (string) $update['package'] : (string) ( $update['download_link'] ?? '' );
	if ( '' !== $cached_package && esc_url_raw( $cached_package ) !== $package ) {
		return new WP_Error( 'velocity_license_package_mismatch', __( 'La URL del paquete no coincide con la publicada por la tienda.', 'velocity-builder' ) );
	}

	$max      = velocita_license_update_max_bytes();
	$response = wp_safe_remote_get(
		$package,
		array(
			'timeout'             => 30,
			'redirection'         => 0,
			'limit_response_size' => $max,
			'headers'             => array( 'Accept' => 'application/zip, application/octet-stream' ),
		)
	);
	if ( is_wp_error( $response ) ) {
		return new WP_Error( 'velocity_license_download', __( 'No se pudo descargar el paquete de actualizacion. Comprueba la conexion con la tienda.', 'velocity-builder' ) );
	}

	$code = (int) wp_remote_retrieve_response_code( $response );
	if ( $code < 200 || $code >= 300 ) {
		return new WP_Error(
			'velocity_license_download',
			sprintf(
				/* translators: %d: codigo HTTP. */
				__( 'La descarga del paquete devolvio un error HTTP (%d).', 'velocity-builder' ),
				$code
			)
		);
	}

	$content_length = (int) wp_remote_retrieve_header( $response, 'content-length' );
	if ( $content_length > $max ) {
		return new WP_Error( 'velocity_license_download', __( 'El paquete de actualizacion supera el limite permitido.', 'velocity-builder' ) );
	}

	$body = (string) wp_remote_retrieve_body( $response );
	if ( '' === $body ) {
		return new WP_Error( 'velocity_license_download', __( 'El paquete de actualizacion esta vacio.', 'velocity-builder' ) );
	}
	if ( strlen( $body ) > $max ) {
		return new WP_Error( 'velocity_license_download', __( 'El paquete de actualizacion supera el limite permitido.', 'velocity-builder' ) );
	}

	if ( ! function_exists( 'wp_tempnam' ) && defined( 'ABSPATH' ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
	}
	if ( ! function_exists( 'wp_tempnam' ) ) {
		return new WP_Error( 'velocity_license_download', __( 'No se pudo preparar un archivo temporal para la actualizacion.', 'velocity-builder' ) );
	}

	$tmp = wp_tempnam( 'velocity-builder-update.zip' );
	if ( ! $tmp ) {
		return new WP_Error( 'velocity_license_download', __( 'No se pudo crear el archivo temporal de la actualizacion.', 'velocity-builder' ) );
	}

	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
	$written = file_put_contents( $tmp, $body );
	if ( false === $written || strlen( $body ) !== (int) $written ) {
		@unlink( $tmp ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		return new WP_Error( 'velocity_license_download', __( 'No se pudo guardar el paquete de actualizacion.', 'velocity-builder' ) );
	}

	if ( ! velocita_license_verify_file_hash( $tmp, $expected ) ) {
		@unlink( $tmp ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		return new WP_Error( 'velocity_license_checksum', __( 'La verificacion de integridad del paquete ha fallado. No se ha instalado nada.', 'velocity-builder' ) );
	}

	velocita_license_track_temp_file( $tmp );
	return $tmp;
}
add_filter( 'upgrader_pre_download', 'velocita_license_pre_download', 10, 4 );

/**
 * Activa una clave y persiste el estado. La clave no se registra en logs.
 *
 * @param string $key Clave.
 * @return array|WP_Error
 */
function velocita_license_activate( $key ) {
	$key = trim( sanitize_text_field( (string) $key ) );
	if ( '' === $key ) {
		return new WP_Error( 'missing_key', __( 'Introduce una clave de licencia.', 'velocity-builder' ) );
	}
	if ( ! velocita_license_is_configured() ) {
		return new WP_Error( 'not_configured', __( 'La tienda de licencias no esta configurada.', 'velocity-builder' ) );
	}

	$result = velocita_license_request( 'activate', $key );
	if ( is_wp_error( $result ) ) {
		return new WP_Error( $result->get_error_code(), velocita_license_error_message( $result ) );
	}

	$now                  = current_time( 'mysql', true );
	$data                 = velocita_license_get_data();
	$data['key']          = $key;
	$data['status']       = $result['status'];
	$data['expires']      = $result['expires'];
	$data['last_check']   = $now;
	$data['last_error']   = '';
	$data['activated_at'] = 'active' === $result['status'] ? $now : (string) $data['activated_at'];
	if ( '' !== $result['customer_email'] ) {
		$data['customer_email'] = $result['customer_email'];
	}

	if ( ! $result['success'] || 'active' !== $result['status'] ) {
		$message = velocita_license_status_message( $result['status'], $result['error'] );
		// La tienda nunca debe devolver la clave, pero se redacta por si acaso.
		$message            = str_replace( $key, velocita_license_mask_value( $key ), $message );
		$data['last_error'] = $message;
		velocita_license_save_data( $data );
		return new WP_Error( 'activation_failed', $message, array( 'status' => $result['status'] ) );
	}

	velocita_license_save_data( $data );
	delete_option( VELOCITY_LICENSE_CACHE );
	delete_site_transient( 'update_plugins' );

	velocita_license_schedule_cron();
	do_action( 'velocita_license_activated', $data );
	do_action( 'velocita_license_status_changed', 'active', $data );

	return $data;
}

/**
 * Desactiva la licencia en la tienda (mejor esfuerzo) y en local.
 *
 * @return array
 */
function velocita_license_deactivate() {
	$key = velocita_license_get_key();
	if ( '' !== $key && velocita_license_is_configured() ) {
		// La desactivacion local no depende de que la tienda responda.
		velocita_license_request( 'deactivate', $key );
	}

	// Se limpia la cache de actualizacion aunque la API haya fallado.
	delete_option( VELOCITY_LICENSE_CACHE );
	delete_site_transient( 'update_plugins' );

	$data               = velocita_license_get_data();
	$data['status']     = 'inactive';
	$data['last_check'] = current_time( 'mysql', true );
	$data['last_error'] = '';
	$data               = velocita_license_save_data( $data );

	velocita_license_unschedule_cron();
	do_action( 'velocita_license_deactivated', $data );
	do_action( 'velocita_license_status_changed', 'inactive', $data );

	return $data;
}

/**
 * Consulta el estado de la licencia. Throttle de 12 h salvo $force.
 *
 * Nunca sustituye un estado valido por una respuesta vacia o un error
 * transitorio: en ese caso conserva los datos y marca last_error.
 *
 * @param bool $force Ignorar la cache.
 * @return array|WP_Error
 */
function velocita_license_check( $force = false ) {
	if ( ! velocita_license_is_configured() ) {
		return new WP_Error( 'not_configured', __( 'La tienda de licencias no esta configurada.', 'velocity-builder' ) );
	}
	$key = velocita_license_get_key();
	if ( '' === $key ) {
		return new WP_Error( 'missing_key', __( 'Falta la clave de licencia.', 'velocity-builder' ) );
	}

	$data = velocita_license_get_data();
	if ( ! $force && '' !== $data['last_check'] ) {
		$last = strtotime( $data['last_check'] );
		if ( $last && $last > ( time() - 12 * HOUR_IN_SECONDS ) ) {
			return $data;
		}
	}

	$result = velocita_license_request( 'check', $key );
	if ( is_wp_error( $result ) ) {
		$message            = velocita_license_error_message( $result );
		$data['last_error'] = $message;
		velocita_license_save_data( $data );
		return new WP_Error( $result->get_error_code(), $message );
	}

	if ( ! velocita_license_response_is_definitive( $result ) ) {
		$message            = '' !== (string) $result['error']
			? (string) $result['error']
			: __( 'La tienda devolvio una respuesta vacia o incompleta. Se conserva el ultimo estado valido.', 'velocity-builder' );
		$message            = str_replace( $key, velocita_license_mask_value( $key ), $message );
		$data['last_error'] = $message;
		velocita_license_save_data( $data );
		do_action( 'velocita_license_checked', $data, $result );
		return $data;
	}

	$data['status']     = $result['status'];
	$data['expires']    = $result['expires'];
	$data['last_check'] = current_time( 'mysql', true );
	$data['last_error'] = 'active' === $result['status']
		? ''
		: velocita_license_status_message( $result['status'], $result['error'] );
	$data['last_error'] = str_replace( $key, velocita_license_mask_value( $key ), (string) $data['last_error'] );
	if ( '' !== $result['customer_email'] ) {
		$data['customer_email'] = $result['customer_email'];
	}
	$data = velocita_license_save_data( $data );

	if ( velocita_license_is_active() ) {
		velocita_license_schedule_cron();
	} else {
		velocita_license_unschedule_cron();
	}

	do_action( 'velocita_license_checked', $data, $result );

	return $data;
}

/**
 * Datos de actualizacion cacheados 12 h. Nunca llama a la API si no hay
 * licencia activa y nunca se ejecuta en cada carga del admin: la cache la
 * rellena el cron diario o una comprobacion manual.
 *
 * @param bool $force Refrescar ahora.
 * @return array
 */
function velocita_license_get_update_data( $force = false ) {
	$cached = get_option( VELOCITY_LICENSE_CACHE, array() );
	if ( ! is_array( $cached ) ) {
		$cached = array();
	}
	if ( ! $force && ! empty( $cached['fetched'] ) && (int) $cached['fetched'] > ( time() - 12 * HOUR_IN_SECONDS ) ) {
		return $cached;
	}
	if ( ! velocita_license_is_active() ) {
		return array();
	}

	$result = velocita_license_request( 'get_version', velocita_license_get_key() );
	if ( is_wp_error( $result ) ) {
		return $cached;
	}

	$data = array(
		'fetched'       => time(),
		'new_version'   => $result['new_version'],
		'package'       => $result['package'],
		'download_link' => $result['download_link'],
		'checksum'      => $result['checksum'],
		'sha256'        => $result['sha256'],
		'signature'     => $result['signature'],
		'tested'        => $result['tested'],
		'requires'      => $result['requires'],
		'url'           => home_url( '/' ),
	);
	update_option( VELOCITY_LICENSE_CACHE, $data, false );
	return $data;
}

/**
 * Inyecta la actualizacion solo con licencia activa y datos cacheados.
 *
 * @param mixed $transient Transient de WordPress.
 * @return mixed
 */
function velocita_license_inject_update( $transient ) {
	if ( ! is_object( $transient ) || ! velocita_license_is_active() ) {
		return $transient;
	}
	$update = get_option( VELOCITY_LICENSE_CACHE, array() );
	if ( ! is_array( $update ) || empty( $update['new_version'] ) ) {
		return $transient;
	}
	if ( ! version_compare( (string) $update['new_version'], VELOCITY_BUILDER_VERSION, '>' ) ) {
		return $transient;
	}

	$item = (object) array(
		'id'          => 'velocity-builder',
		'slug'        => 'velocity-builder',
		'plugin'      => VELOCITY_LICENSE_PLUGIN_SLUG,
		'new_version' => sanitize_text_field( (string) $update['new_version'] ),
		'url'         => 'https://velocitybuilder.com',
		'package'     => esc_url_raw( (string) ( $update['package'] ? $update['package'] : $update['download_link'] ) ),
		'tested'      => sanitize_text_field( (string) ( $update['tested'] ?? '' ) ),
		'requires'    => sanitize_text_field( (string) ( $update['requires'] ?? '' ) ),
		'icons'       => array(),
		'banners'     => array(),
		'banners_rtl' => array(),
	);

	if ( ! isset( $transient->response ) || ! is_array( $transient->response ) ) {
		$transient->response = array();
	}
	$transient->response[ VELOCITY_LICENSE_PLUGIN_SLUG ] = $item;
	return $transient;
}
add_filter( 'pre_set_site_transient_update_plugins', 'velocita_license_inject_update' );

/**
 * Ficha del plugin para el modal de detalles de WordPress.
 *
 * @param mixed  $result Resultado.
 * @param string $action Accion.
 * @param object $args   Argumentos.
 * @return mixed
 */
function velocita_license_plugins_api( $result, $action, $args ) {
	if ( 'plugin_information' !== $action || empty( $args->slug ) || 'velocity-builder' !== $args->slug ) {
		return $result;
	}
	if ( ! velocita_license_is_active() ) {
		return $result;
	}
	$update = get_option( VELOCITY_LICENSE_CACHE, array() );
	if ( ! is_array( $update ) || empty( $update['new_version'] ) ) {
		return $result;
	}

	$info                = new stdClass();
	$info->name          = 'Velocity Builder';
	$info->slug          = 'velocity-builder';
	$info->version       = sanitize_text_field( (string) $update['new_version'] );
	$info->author        = 'Velocity Core Team';
	$info->homepage      = 'https://velocitybuilder.com';
	$info->requires      = sanitize_text_field( (string) ( $update['requires'] ?? '' ) );
	$info->tested        = sanitize_text_field( (string) ( $update['tested'] ?? '' ) );
	$info->download_link = esc_url_raw( (string) ( $update['download_link'] ? $update['download_link'] : $update['package'] ) );
	$info->package       = $info->download_link;
	$info->sections      = array(
		'description' => __( 'Constructor visual de paginas con frontend HTML/CSS generado en el servidor.', 'velocity-builder' ),
		'changelog'   => sprintf(
			/* translators: %s: version. */
			__( 'Version %s disponible para licencias activas.', 'velocity-builder' ),
			$info->version
		),
	);

	return $info;
}
add_filter( 'plugins_api', 'velocita_license_plugins_api', 10, 3 );

/**
 * Sin licencia activa no se activan las actualizaciones automaticas.
 *
 * @param bool   $update Estado.
 * @param object $item   Item de actualizacion.
 * @return bool
 */
function velocita_license_auto_update( $update, $item ) {
	if ( is_object( $item ) && ( ( isset( $item->plugin ) && VELOCITY_LICENSE_PLUGIN_SLUG === $item->plugin ) || ( isset( $item->slug ) && 'velocity-builder' === $item->slug ) ) ) {
		return velocita_license_is_active();
	}
	return $update;
}
add_filter( 'auto_update_plugin', 'velocita_license_auto_update', 10, 2 );

/**
 * Programa el cron diario si hay licencia configurada.
 *
 * @return void
 */
function velocita_license_schedule_cron() {
	if ( ! velocita_license_is_configured() ) {
		return;
	}
	if ( ! wp_next_scheduled( VELOCITY_LICENSE_CRON ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', VELOCITY_LICENSE_CRON );
	}
}

/**
 * Cancela el cron diario.
 *
 * @return void
 */
function velocita_license_unschedule_cron() {
	wp_clear_scheduled_hook( VELOCITY_LICENSE_CRON );
}

/**
 * Arranque: programa el cron una vez al dia, sin llamar a la API.
 *
 * @return void
 */
function velocita_license_maybe_schedule_cron() {
	if ( velocita_license_is_configured() ) {
		velocita_license_schedule_cron();
	}
}
add_action( 'init', 'velocita_license_maybe_schedule_cron', 30 );

/**
 * Tarea diaria: comprueba licencia y version. Unica via automatica de API.
 *
 * @return void
 */
function velocita_license_run_daily_check() {
	if ( ! velocita_license_is_configured() ) {
		velocita_license_unschedule_cron();
		return;
	}
	velocita_license_check( true );
	velocita_license_get_update_data( true );
}
add_action( VELOCITY_LICENSE_CRON, 'velocita_license_run_daily_check' );
