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
 * Estado efectivo: activo, expirado o inactivo.
 *
 * @return bool
 */
function velocita_license_is_active() {
	$data = velocita_license_get_data();
	if ( 'active' !== (string) $data['status'] ) {
		return false;
	}
	$expires = trim( (string) $data['expires'] );
	if ( '' !== $expires && 'lifetime' !== strtolower( $expires ) ) {
		$timestamp = strtotime( $expires );
		if ( $timestamp && $timestamp < time() ) {
			return false;
		}
	}
	return '' !== velocita_license_get_key();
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
 * Normaliza la respuesta de EDD sin confiar en ningun campo.
 *
 * @param mixed $body Cuerpo decodificado.
 * @return array
 */
function velocita_license_sanitize_response( $body ) {
	$out = array(
		'success'        => false,
		'status'         => 'inactive',
		'expires'        => '',
		'new_version'    => '',
		'download_link'  => '',
		'package'        => '',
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
	$out['status'] = sanitize_key( strtolower( (string) $status ) );
	if ( 'valid' === $out['status'] ) {
		// EDD Software Licensing devuelve "valid" en activate/check.
		$out['status'] = 'active';
	}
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
	if ( isset( $body['error'] ) ) {
		$out['error'] = sanitize_text_field( (string) $body['error'] );
	} elseif ( isset( $body['msg'] ) ) {
		$out['error'] = sanitize_text_field( (string) $body['msg'] );
	}

	return $out;
}

/**
 * POST autenticado contra EDD Software Licensing.
 *
 * @param string $action  activate|deactivate|check|get_version.
 * @param string $license Clave a enviar.
 * @param array  $extra   Campos adicionales.
 * @return array|WP_Error
 */
function velocita_license_request( $action, $license = '', $extra = array() ) {
	$action = sanitize_key( (string) $action );
	if ( ! in_array( $action, array( 'activate', 'deactivate', 'check', 'get_version' ), true ) ) {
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

	$license = trim( (string) $license );
	if ( '' === $license && 'activate' !== $action ) {
		return new WP_Error( 'missing_key', __( 'Falta la clave de licencia.', 'velocity-builder' ) );
	}

	$body = array_merge(
		array(
			'edd_action'  => $action,
			'item_id'     => velocita_license_item_id(),
			'item_name'   => velocita_license_item_name(),
			'license'     => $license,
			'url'         => home_url( '/' ),
			'environment' => home_url( '/' ),
		),
		is_array( $extra ) ? $extra : array()
	);

	$response = wp_safe_remote_post(
		$store . '/edd-sl/' . $action,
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
	if ( $code < 200 || $code >= 300 ) {
		return new WP_Error( 'bad_response', __( 'La tienda de licencias respondio con un error HTTP.', 'velocity-builder' ) );
	}

	$decoded = json_decode( (string) wp_remote_retrieve_body( $response ), true );
	if ( ! is_array( $decoded ) ) {
		return new WP_Error( 'invalid_response', __( 'La respuesta de la tienda no es JSON valido.', 'velocity-builder' ) );
	}

	return velocita_license_sanitize_response( $decoded );
}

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
		return $result;
	}

	$now                  = current_time( 'mysql', true );
	$data                 = velocita_license_get_data();
	$data['key']          = $key;
	$data['status']       = $result['status'];
	$data['expires']      = $result['expires'];
	$data['last_check']   = $now;
	$data['activated_at'] = 'active' === $result['status'] ? $now : (string) $data['activated_at'];
	if ( '' !== $result['customer_email'] ) {
		$data['customer_email'] = $result['customer_email'];
	}
	$data = velocita_license_save_data( $data );

	if ( ! $result['success'] || 'active' !== $result['status'] ) {
		$message = '' !== $result['error']
			? $result['error']
			: sprintf(
				/* translators: %s: estado devuelto por la tienda. */
				__( 'La licencia no se pudo activar (estado: %s).', 'velocity-builder' ),
				$result['status']
			);
		// La tienda nunca debe devolver la clave, pero se redacta por si acaso.
		$message = str_replace( $key, velocita_license_mask_value( $key ), $message );
		return new WP_Error( 'activation_failed', $message );
	}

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

	$data               = velocita_license_get_data();
	$data['status']     = 'inactive';
	$data['last_check'] = current_time( 'mysql', true );
	$data               = velocita_license_save_data( $data );

	velocita_license_unschedule_cron();
	do_action( 'velocita_license_deactivated', $data );
	do_action( 'velocita_license_status_changed', 'inactive', $data );

	return $data;
}

/**
 * Consulta el estado de la licencia. Throttle de 12 h salvo $force.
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
		return $result;
	}

	$data['status']     = $result['status'];
	$data['expires']    = $result['expires'];
	$data['last_check'] = current_time( 'mysql', true );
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
