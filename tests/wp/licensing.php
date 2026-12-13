<?php
/**
 * Tests de integracion del cliente de licencias (2.5) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/licensing.php --user=<id-admin>
 *
 * No hay credenciales reales: todas las peticiones se interceptan con
 * pre_http_request. El test guarda y restaura la opcion velocity_license para
 * no alterar una licencia real del staging.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/licensing.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_lic_ok']   = 0;
$GLOBALS['vb_lic_fail'] = array();

/**
 * Comprueba una condicion.
 *
 * @param string $name Nombre.
 * @param bool   $cond Condicion.
 * @param string $info Informacion.
 * @return void
 */
function vb_lic_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_lic_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_lic_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/**
 * Limpia filtros y opciones de prueba.
 *
 * @return void
 */
function vb_lic_reset() {
	remove_all_filters( 'pre_http_request' );
	remove_all_filters( 'velocita_license_store_url' );
	remove_all_filters( 'velocita_license_item_id' );
	remove_all_filters( 'velocita_license_dev_mode' );
	remove_all_filters( 'velocita_license_grace_days' );
	remove_all_filters( 'velocita_license_renew_url' );
	remove_all_filters( 'velocita_license_update_max_bytes' );
	remove_all_filters( 'velocita_license_api_base' );
	remove_all_filters( 'velocita_builder_resolved_host_ips' );
	delete_option( 'velocity_license' );
	delete_option( 'velocity_license_update' );
	unset( $GLOBALS['vb_lic_last_request'] );
	unset( $GLOBALS['vb_lic_requests'] );
	unset( $GLOBALS['velocita_license_temp_files'] );
}

/**
 * Configura tienda e item de prueba via filtros.
 *
 * @param string $store URL.
 * @param bool   $dev   Modo desarrollo.
 * @return void
 */
function vb_lic_configure( $store = 'https://licenses.test', $dev = false ) {
	add_filter( 'velocita_license_store_url', function () use ( $store ) {
		return $store;
	} );
	add_filter( 'velocita_license_item_id', function () {
		return '42';
	} );
	add_filter( 'velocita_license_dev_mode', $dev ? '__return_true' : '__return_false' );
}

/**
 * Intercepta una peticion HTTP y devuelve un JSON fijo.
 *
 * @param mixed $body Cuerpo.
 * @param int   $code Codigo HTTP.
 * @return void
 */
function vb_lic_mock_http( $body, $code = 200 ) {
	add_filter( 'pre_http_request', function ( $pre, $args, $url ) use ( $body, $code ) {
		$GLOBALS['vb_lic_last_request'] = array( 'url' => $url, 'args' => $args );
		return array(
			'headers'  => array( 'content-type' => 'application/json' ),
			'body'     => wp_json_encode( $body ),
			'response' => array( 'code' => $code, 'message' => 'OK' ),
			'cookies'  => array(),
			'filename' => null,
		);
	}, 10, 3 );
}

/**
 * Intercepta una descarga y devuelve un ZIP simulado.
 *
 * @param string $body Contenido binario.
 * @param int    $code Codigo HTTP.
 * @return void
 */
function vb_lic_mock_zip( $body, $code = 200 ) {
	add_filter( 'pre_http_request', function ( $pre, $args, $url ) use ( $body, $code ) {
		$GLOBALS['vb_lic_last_request'] = array( 'url' => $url, 'args' => $args );
		return array(
			'headers'  => array(
				'content-type'   => 'application/zip',
				'content-length' => (string) strlen( $body ),
			),
			'body'     => $body,
			'response' => array( 'code' => $code, 'message' => 'OK' ),
			'cookies'  => array(),
			'filename' => null,
		);
	}, 10, 3 );
}

/**
 * Simula un fallo de red.
 *
 * @param string $code    Codigo del WP_Error.
 * @param string $message Mensaje.
 * @return void
 */
function vb_lic_mock_http_error( $code = 'http_request_failed', $message = 'cURL error 28: Operation timed out after 15001 milliseconds' ) {
	add_filter( 'pre_http_request', function () use ( $code, $message ) {
		return new WP_Error( $code, $message );
	}, 10, 3 );
}

/**
 * Responde en cola y registra todas las peticiones (para probar el fallback).
 *
 * @param array $responses Lista de array{code:int,body:array}.
 * @return void
 */
function vb_lic_mock_queue( $responses ) {
	$GLOBALS['vb_lic_requests'] = array();
	add_filter( 'pre_http_request', function ( $pre, $args, $url ) use ( &$responses ) {
		$GLOBALS['vb_lic_requests'][]   = array( 'url' => $url, 'args' => $args );
		$GLOBALS['vb_lic_last_request'] = array( 'url' => $url, 'args' => $args );
		$next                           = array_shift( $responses );
		$code                           = isset( $next['code'] ) ? (int) $next['code'] : 200;
		$body                           = isset( $next['body'] ) ? $next['body'] : array( 'success' => true, 'license' => 'valid' );
		return array(
			'headers'  => array( 'content-type' => 'application/json' ),
			'body'     => wp_json_encode( $body ),
			'response' => array( 'code' => $code, 'message' => 'OK' ),
			'cookies'  => array(),
			'filename' => null,
		);
	}, 10, 3 );
}

/**
 * Guarda una licencia de prueba.
 *
 * @param array $args Campos.
 * @return void
 */
function vb_lic_set_license( $args ) {
	update_option( 'velocity_license', array_merge( velocita_license_defaults(), $args ), false );
}

/**
 * Guarda la cache de actualizacion de prueba.
 *
 * @param array $args Campos.
 * @return void
 */
function vb_lic_set_update( $args = array() ) {
	$base = array(
		'fetched'       => time(),
		'new_version'   => '99.0.0',
		'package'       => 'https://licenses.test/velocity-builder.zip',
		'download_link' => 'https://licenses.test/velocity-builder.zip',
		'tested'        => '7.0',
		'requires'      => '6.0',
	);
	update_option( 'velocity_license_update', array_merge( $base, $args ), false );
}

/**
 * Permite resolver cualquier host a una IP publica en tests sin red.
 *
 * @return void
 */
function vb_lic_allow_public_host() {
	add_filter( 'velocita_builder_resolved_host_ips', function () {
		return array( '93.184.216.34' );
	} );
}

$vb_lic_original_license = get_option( 'velocity_license', null );
$vb_lic_original_update  = get_option( 'velocity_license_update', null );
$vb_lic_admin            = get_current_user_id();
$vb_lic_key              = 'VB-TEST-1234-5678-9012';

WP_CLI::log( 'Licencias: no configurado' );
vb_lic_reset();
add_filter( 'velocita_license_store_url', '__return_empty_string' );
add_filter( 'velocita_license_item_id', '__return_empty_string' );
vb_lic_t( 'sin tienda is_configured false', false === velocita_license_is_configured() );
$vb_lic_error = velocita_license_activate( $vb_lic_key );
vb_lic_t( 'activar sin configurar devuelve WP_Error', is_wp_error( $vb_lic_error ) && 'not_configured' === $vb_lic_error->get_error_code() );
vb_lic_t( 'check sin configurar devuelve WP_Error', is_wp_error( velocita_license_check( true ) ) );
$vb_lic_transient = new stdClass();
$vb_lic_transient->response = array();
$vb_lic_out = apply_filters( 'pre_set_site_transient_update_plugins', $vb_lic_transient );
vb_lic_t( 'sin licencia no inyecta actualizacion', empty( $vb_lic_out->response ) );

WP_CLI::log( 'Licencias: HTTPS y dev mode' );
vb_lic_reset();
add_filter( 'velocita_license_dev_mode', '__return_false' );
vb_lic_t( 'HTTP rechazado sin dev mode', is_wp_error( velocita_license_validate_store_url( 'http://licenses.test' ) ) );
add_filter( 'velocita_license_dev_mode', '__return_true' );
vb_lic_t( 'HTTP permitido en dev mode', true === velocita_license_validate_store_url( 'http://licenses.test' ) );

WP_CLI::log( 'Licencias: activacion correcta' );
vb_lic_reset();
vb_lic_configure( 'http://licenses.test', true );
vb_lic_mock_http(
	array(
		'success'  => true,
		'license'  => 'valid',
		'expires'  => gmdate( 'Y-m-d', time() + 30 * DAY_IN_SECONDS ),
		'item_name'=> 'Velocity Builder',
	)
);
$vb_lic_result = velocita_license_activate( $vb_lic_key );
vb_lic_t( 'activate devuelve array', is_array( $vb_lic_result ) );
vb_lic_t( 'status active (valid normalizado)', is_array( $vb_lic_result ) && 'active' === $vb_lic_result['status'] );
vb_lic_t( 'is_active true', velocita_license_is_active() );
vb_lic_t( 'endpoint activate en la raiz', ! empty( $GLOBALS['vb_lic_last_request']['url'] ) && 'http://licenses.test/' === $GLOBALS['vb_lic_last_request']['url'] );
vb_lic_t( 'body con edd_action estandar', isset( $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] ) && 'activate_license' === $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] );
vb_lic_t( 'no usa /edd-sl/activate', ! empty( $GLOBALS['vb_lic_last_request']['url'] ) && false === strpos( $GLOBALS['vb_lic_last_request']['url'], '/edd-sl/activate' ) );
vb_lic_t( 'body con url del sitio', isset( $GLOBALS['vb_lic_last_request']['args']['body']['url'] ) );
$vb_lic_mask = velocita_license_masked_key();
vb_lic_t( 'mascara sin clave completa', false === strpos( $vb_lic_mask, $vb_lic_key ) );
vb_lic_t( 'mascara contiene ****', false !== strpos( $vb_lic_mask, '****' ) );
vb_lic_t( 'mascara conserva extremos', 0 === strpos( $vb_lic_mask, 'VB-T' ) && '-9012' === substr( $vb_lic_mask, -5 ) );

WP_CLI::log( 'Licencias: activacion con error' );
vb_lic_reset();
vb_lic_configure( 'http://licenses.test', true );
vb_lic_mock_http( array( 'success' => false, 'license' => 'invalid', 'error' => 'Invalid license key' ) );
$vb_lic_error = velocita_license_activate( 'CLAVE-INVALIDA' );
vb_lic_t( 'activacion invalida devuelve WP_Error', is_wp_error( $vb_lic_error ) && 'activation_failed' === $vb_lic_error->get_error_code() );
vb_lic_t( 'estado persistido invalid', 'invalid' === velocita_license_get_data()['status'] );
vb_lic_t( 'is_active false tras error', false === velocita_license_is_active() );
vb_lic_t( 'error usa la raiz', isset( $GLOBALS['vb_lic_last_request']['url'] ) && 'http://licenses.test/' === $GLOBALS['vb_lic_last_request']['url'] );
vb_lic_t( 'error usa activate_license', isset( $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] ) && 'activate_license' === $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] );

WP_CLI::log( 'Licencias: expiracion' );
vb_lic_reset();
update_option( 'velocity_license', array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d', time() - DAY_IN_SECONDS ),
	'last_check' => gmdate( 'Y-m-d H:i:s', time() - 2 * DAY_IN_SECONDS ),
), false );
vb_lic_t( 'licencia expirada no esta activa', false === velocita_license_is_active() );
update_option( 'velocity_license', array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d', time() + DAY_IN_SECONDS ),
	'last_check' => gmdate( 'Y-m-d H:i:s', time() - 2 * DAY_IN_SECONDS ),
), false );
vb_lic_t( 'licencia vigente esta activa', velocita_license_is_active() );

WP_CLI::log( 'Licencias: check' );
vb_lic_configure( 'https://licenses.test', false );
vb_lic_mock_http( array( 'success' => true, 'license' => 'expired', 'expires' => gmdate( 'Y-m-d', time() - DAY_IN_SECONDS ) ) );
$vb_lic_checked = velocita_license_check( true );
vb_lic_t( 'check devuelve array', is_array( $vb_lic_checked ) );
vb_lic_t( 'check guarda expired', is_array( $vb_lic_checked ) && 'expired' === $vb_lic_checked['status'] );
vb_lic_t( 'check actualiza last_check', is_array( $vb_lic_checked ) && '' !== $vb_lic_checked['last_check'] );

WP_CLI::log( 'Licencias: actualizaciones solo con licencia activa' );
vb_lic_reset();
update_option( 'velocity_license_update', array(
	'fetched'       => time(),
	'new_version'   => '99.0.0',
	'package'       => 'https://licenses.test/velocity-builder.zip',
	'download_link' => 'https://licenses.test/velocity-builder.zip',
	'tested'        => '7.0',
	'requires'      => '6.0',
), false );
update_option( 'velocity_license', array(
	'key'      => $vb_lic_key,
	'status'   => 'inactive',
	'expires'  => '',
	'last_check' => '',
), false );
$vb_lic_transient = new stdClass();
$vb_lic_transient->response = array();
$vb_lic_out = apply_filters( 'pre_set_site_transient_update_plugins', $vb_lic_transient );
vb_lic_t( 'inactiva no inyecta response', empty( $vb_lic_out->response ) );
vb_lic_t( 'inactiva rechaza auto-update', false === apply_filters( 'auto_update_plugin', true, (object) array( 'plugin' => 'velocity-builder/velocity-builder.php' ) ) );

update_option( 'velocity_license', array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d', time() + 30 * DAY_IN_SECONDS ),
	'last_check' => gmdate( 'Y-m-d H:i:s' ),
), false );
$vb_lic_transient = new stdClass();
$vb_lic_transient->response = array();
$vb_lic_out = apply_filters( 'pre_set_site_transient_update_plugins', $vb_lic_transient );
$vb_lic_item = isset( $vb_lic_out->response['velocity-builder/velocity-builder.php'] ) ? $vb_lic_out->response['velocity-builder/velocity-builder.php'] : null;
vb_lic_t( 'activa inyecta response', is_object( $vb_lic_item ) );
vb_lic_t( 'item con new_version', is_object( $vb_lic_item ) && '99.0.0' === $vb_lic_item->new_version );
vb_lic_t( 'item con package', is_object( $vb_lic_item ) && ! empty( $vb_lic_item->package ) );
vb_lic_t( 'item con url/tested/requires', is_object( $vb_lic_item ) && ! empty( $vb_lic_item->url ) && '7.0' === $vb_lic_item->tested && '6.0' === $vb_lic_item->requires );
vb_lic_t( 'activa permite auto-update', true === apply_filters( 'auto_update_plugin', true, (object) array( 'plugin' => 'velocity-builder/velocity-builder.php' ) ) );

WP_CLI::log( 'Licencias: checksum y cache de actualizacion' );
vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
	'last_check' => gmdate( 'Y-m-d H:i:s', time() - 2 * DAY_IN_SECONDS ),
) );
$vb_lic_sha = hash( 'sha256', "PK\x03\x04velocity-builder-test-package" );
vb_lic_mock_http( array(
	'success'   => true,
	'license'   => 'valid',
	'new_version' => '99.0.1',
	'package'   => 'https://updates.velocity.example/vb.zip',
	'checksum'  => $vb_lic_sha,
	'sha256'    => $vb_lic_sha,
	'signature' => 'firma-test',
) );
velocita_license_get_update_data( true );
$vb_lic_cached = get_option( 'velocity_license_update', array() );
vb_lic_t( 'get_version usa la raiz', isset( $GLOBALS['vb_lic_last_request']['url'] ) && 'https://licenses.test/' === $GLOBALS['vb_lic_last_request']['url'] );
vb_lic_t( 'get_version usa accion estandar', isset( $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] ) && 'get_version' === $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] );
vb_lic_t( 'get_version guarda checksum', is_array( $vb_lic_cached ) && $vb_lic_sha === $vb_lic_cached['checksum'] );
vb_lic_t( 'get_version guarda sha256', is_array( $vb_lic_cached ) && $vb_lic_sha === $vb_lic_cached['sha256'] );
vb_lic_t( 'get_version guarda signature', is_array( $vb_lic_cached ) && 'firma-test' === $vb_lic_cached['signature'] );

WP_CLI::log( 'Licencias: contrato EDD' );
vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_mock_http( array( 'success' => true, 'license' => 'valid', 'expires' => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ) ) );
velocita_license_check( true );
vb_lic_t( 'check_license usa la raiz', isset( $GLOBALS['vb_lic_last_request']['url'] ) && 'https://licenses.test/' === $GLOBALS['vb_lic_last_request']['url'] );
vb_lic_t( 'check_license usa accion estandar', isset( $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] ) && 'check_license' === $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] );
vb_lic_t( 'check_license no usa /edd-sl/check', isset( $GLOBALS['vb_lic_last_request']['url'] ) && false === strpos( $GLOBALS['vb_lic_last_request']['url'], '/edd-sl/check' ) );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_mock_http( array( 'success' => true, 'license' => 'deactivated' ) );
velocita_license_deactivate();
vb_lic_t( 'deactivate_license usa la raiz', isset( $GLOBALS['vb_lic_last_request']['url'] ) && 'https://licenses.test/' === $GLOBALS['vb_lic_last_request']['url'] );
vb_lic_t( 'deactivate_license usa accion estandar', isset( $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] ) && 'deactivate_license' === $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
add_filter( 'velocita_license_api_base', function () {
	return 'https://api.velocity.example/v1/';
} );
vb_lic_mock_http( array( 'success' => true, 'license' => 'valid' ) );
velocita_license_check( true );
vb_lic_t( 'API base configurable', isset( $GLOBALS['vb_lic_last_request']['url'] ) && 'https://api.velocity.example/v1/' === $GLOBALS['vb_lic_last_request']['url'] );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_mock_queue( array(
	array( 'code' => 404, 'body' => array() ),
	array( 'code' => 200, 'body' => array( 'success' => true, 'license' => 'valid', 'expires' => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ) ) ),
) );
$vb_lic_fallback = velocita_license_activate( 'CLAVE-FALLBACK-1234' );
$vb_lic_calls    = isset( $GLOBALS['vb_lic_requests'] ) ? $GLOBALS['vb_lic_requests'] : array();
vb_lic_t( 'fallback 404 activa la licencia', is_array( $vb_lic_fallback ) && 'active' === $vb_lic_fallback['status'] );
vb_lic_t( 'primer intento en la raiz', isset( $vb_lic_calls[0] ) && 'https://licenses.test/' === $vb_lic_calls[0]['url'] );
vb_lic_t( 'fallback en /edd-sl/activate_license', isset( $vb_lic_calls[1] ) && 'https://licenses.test/edd-sl/activate_license' === $vb_lic_calls[1]['url'] );
vb_lic_t( 'fallback mantiene edd_action', isset( $vb_lic_calls[1]['args']['body']['edd_action'] ) && 'activate_license' === $vb_lic_calls[1]['args']['body']['edd_action'] );
$vb_lic_legacy = false;
foreach ( $vb_lic_calls as $vb_lic_call ) {
	if ( isset( $vb_lic_call['url'] ) && 'https://licenses.test/edd-sl/activate' === $vb_lic_call['url'] ) {
		$vb_lic_legacy = true;
	}
}
vb_lic_t( 'nunca llama a /edd-sl/activate', false === $vb_lic_legacy );
vb_lic_t( 'fallback hace un solo reintento', 2 === count( $vb_lic_calls ) );

WP_CLI::log( 'Licencias: integridad del paquete' );
vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_allow_public_host();
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
$vb_lic_zip = "PK\x03\x04velocity-builder-test-package";
$vb_lic_sha = hash( 'sha256', $vb_lic_zip );
vb_lic_set_update( array(
	'package'       => 'https://updates.velocity.example/vb.zip',
	'download_link' => 'https://updates.velocity.example/vb.zip',
	'checksum'      => $vb_lic_sha,
	'sha256'        => $vb_lic_sha,
) );
vb_lic_mock_zip( $vb_lic_zip );
$vb_lic_path = apply_filters(
	'upgrader_pre_download',
	false,
	'https://updates.velocity.example/vb.zip',
	null,
	array( 'plugin' => 'velocity-builder/velocity-builder.php', 'type' => 'plugin' )
);
vb_lic_t( 'checksum correcto devuelve ruta', is_string( $vb_lic_path ) && is_file( $vb_lic_path ) );
vb_lic_t( 'temporal con sha256 correcto', is_string( $vb_lic_path ) && hash_file( 'sha256', $vb_lic_path ) === $vb_lic_sha );
velocita_license_cleanup_temp_files();
vb_lic_t( 'temporal limpiado tras upgrader', ! is_string( $vb_lic_path ) || ! file_exists( $vb_lic_path ) );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_allow_public_host();
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_set_update( array(
	'package'       => 'https://updates.velocity.example/vb.zip',
	'download_link' => 'https://updates.velocity.example/vb.zip',
	'checksum'      => str_repeat( '0', 64 ),
) );
vb_lic_mock_zip( $vb_lic_zip );
$vb_lic_result = apply_filters(
	'upgrader_pre_download',
	false,
	'https://updates.velocity.example/vb.zip',
	null,
	array( 'plugin' => 'velocity-builder/velocity-builder.php', 'type' => 'plugin' )
);
vb_lic_t( 'checksum incorrecto devuelve WP_Error', is_wp_error( $vb_lic_result ) && 'velocity_license_checksum' === $vb_lic_result->get_error_code() );
vb_lic_t( 'checksum incorrecto no deja temporales', empty( $GLOBALS['velocita_license_temp_files'] ) );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_allow_public_host();
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_set_update( array(
	'package'       => 'https://updates.velocity.example/vb.zip',
	'download_link' => 'https://updates.velocity.example/vb.zip',
) );
$vb_lic_result = apply_filters(
	'upgrader_pre_download',
	false,
	'https://updates.velocity.example/vb.zip',
	null,
	array( 'plugin' => 'velocity-builder/velocity-builder.php', 'type' => 'plugin' )
);
vb_lic_t( 'sin checksum mantiene la descarga normal', false === $vb_lic_result );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_set_update( array(
	'package'       => 'http://updates.velocity.example/vb.zip',
	'download_link' => 'http://updates.velocity.example/vb.zip',
) );
$vb_lic_result = apply_filters(
	'upgrader_pre_download',
	false,
	'http://updates.velocity.example/vb.zip',
	null,
	array( 'plugin' => 'velocity-builder/velocity-builder.php', 'type' => 'plugin' )
);
vb_lic_t( 'package HTTP rechazado sin dev mode', is_wp_error( $vb_lic_result ) && 'velocity_license_insecure_package' === $vb_lic_result->get_error_code() );

WP_CLI::log( 'Licencias: expiracion y gracia' );
vb_lic_reset();
vb_lic_set_license( array(
	'key'     => $vb_lic_key,
	'status'  => 'active',
	'expires' => gmdate( 'Y-m-d H:i:s', time() - 2 * DAY_IN_SECONDS ),
) );
vb_lic_t( 'expirada sin gracia no esta activa', false === velocita_license_is_active() && 'expired' === velocita_license_effective_status() );
$vb_lic_days = velocita_license_days_left();
vb_lic_t( 'dias restantes negativos al caducar', is_int( $vb_lic_days ) && $vb_lic_days < 0 );
add_filter( 'velocita_license_grace_days', function () {
	return 5;
} );
vb_lic_t( 'gracia mantiene la licencia activa', true === velocita_license_is_active() && 'grace' === velocita_license_effective_status() );
vb_lic_t( 'estado grace visible', false !== strpos( velocita_license_status_label( 'grace' ), 'gracia' ) );
vb_lic_set_license( array(
	'key'     => $vb_lic_key,
	'status'  => 'expired',
	'expires' => gmdate( 'Y-m-d H:i:s', time() - 2 * DAY_IN_SECONDS ),
) );
vb_lic_t( 'gracia cubre el estado expired de la tienda', true === velocita_license_is_active() && 'grace' === velocita_license_effective_status() );

WP_CLI::log( 'Licencias: estados de la tienda' );
foreach ( array( 'revoked', 'expired', 'disabled', 'site_inactive', 'item_name_mismatch', 'missing' ) as $vb_lic_state ) {
	vb_lic_t( 'mensaje claro para ' . $vb_lic_state, '' !== velocita_license_status_message( $vb_lic_state ) );
}

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_mock_http( array( 'success' => false, 'license' => 'revoked' ) );
$vb_lic_checked = velocita_license_check( true );
vb_lic_t( 'revocada desactiva la licencia', is_array( $vb_lic_checked ) && 'revoked' === $vb_lic_checked['status'] && false === velocita_license_is_active() );
vb_lic_t( 'revocada con mensaje en espanol', is_array( $vb_lic_checked ) && false !== strpos( $vb_lic_checked['last_error'], 'revocada' ) );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_mock_http( array( 'success' => false, 'license' => 'site_inactive' ) );
$vb_lic_checked = velocita_license_check( true );
vb_lic_t( 'site_inactive desactiva la licencia', is_array( $vb_lic_checked ) && 'site_inactive' === $vb_lic_checked['status'] && false === velocita_license_is_active() );

WP_CLI::log( 'Licencias: errores transitorios' );
vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
$vb_lic_expires = gmdate( 'Y-m-d H:i:s', time() + 20 * DAY_IN_SECONDS );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => $vb_lic_expires,
) );
vb_lic_mock_http_error();
$vb_lic_result = velocita_license_check( true );
$vb_lic_after  = velocita_license_get_data();
vb_lic_t( 'timeout devuelve WP_Error', is_wp_error( $vb_lic_result ) );
vb_lic_t( 'timeout conserva el ultimo estado valido', 'active' === $vb_lic_after['status'] && $vb_lic_expires === $vb_lic_after['expires'] );
vb_lic_t( 'timeout marca last_error', '' !== (string) $vb_lic_after['last_error'] );

vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => $vb_lic_expires,
) );
vb_lic_mock_http( array( 'success' => false ) );
$vb_lic_checked = velocita_license_check( true );
$vb_lic_after   = velocita_license_get_data();
vb_lic_t( 'respuesta vacia conserva el ultimo estado valido', is_array( $vb_lic_checked ) && 'active' === $vb_lic_after['status'] && $vb_lic_expires === $vb_lic_after['expires'] );
vb_lic_t( 'respuesta vacia marca last_error', '' !== (string) $vb_lic_after['last_error'] );

WP_CLI::log( 'Licencias: desactivacion' );
vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 30 * DAY_IN_SECONDS ),
) );
vb_lic_set_update();
vb_lic_mock_http_error();
$vb_lic_deactivated = velocita_license_deactivate();
vb_lic_t( 'deactivate no bloquea si la API falla', is_array( $vb_lic_deactivated ) && 'inactive' === $vb_lic_deactivated['status'] );
vb_lic_t( 'deactivate limpia la cache de actualizacion', false === get_option( 'velocity_license_update', false ) );

WP_CLI::log( 'Licencias: dias restantes y renovacion' );
vb_lic_reset();
vb_lic_configure( 'https://licenses.test', false );
vb_lic_set_license( array(
	'key'      => $vb_lic_key,
	'status'   => 'active',
	'expires'  => gmdate( 'Y-m-d H:i:s', time() + 10 * DAY_IN_SECONDS ),
) );
$vb_lic_days = velocita_license_days_left();
vb_lic_t( 'dias restantes calculados', is_int( $vb_lic_days ) && $vb_lic_days >= 9 && $vb_lic_days <= 10 );
vb_lic_t( 'sin URL de renovacion no se inventa', '' === velocita_license_renew_url() );
add_filter( 'velocita_license_renew_url', function () {
	return 'https://updates.velocity.example/renovar';
} );
vb_lic_t( 'renovacion desde filtro', 'https://updates.velocity.example/renovar' === velocita_license_renew_url() );
ob_start();
velocita_license_render_page();
$vb_lic_html = ob_get_clean();
vb_lic_t( 'pantalla muestra expira en dias', false !== strpos( (string) $vb_lic_html, 'expira en' ) );
vb_lic_t( 'pantalla muestra enlace de renovacion', false !== strpos( (string) $vb_lic_html, 'Renovar licencia' ) && false !== strpos( (string) $vb_lic_html, 'updates.velocity.example/renovar' ) );
remove_all_filters( 'velocita_license_renew_url' );
add_filter( 'velocita_license_renew_url', function () {
	return 'http://updates.velocity.example/renovar';
} );
vb_lic_t( 'renovacion HTTP rechazada sin dev mode', '' === velocita_license_renew_url() );
vb_lic_set_license( array(
	'key'     => $vb_lic_key,
	'status'  => 'active',
	'expires' => 'lifetime',
) );
vb_lic_t( 'licencia vitalicia sin dias restantes', null === velocita_license_days_left() );

WP_CLI::log( 'Licencias: capability' );
wp_set_current_user( 0 );
ob_start();
velocita_license_render_page();
$vb_lic_html = ob_get_clean();
vb_lic_t( 'sin capability no renderiza', '' === trim( (string) $vb_lic_html ) );
wp_set_current_user( $vb_lic_admin );

// Restaurar el estado original del staging.
vb_lic_reset();
if ( null === $vb_lic_original_license ) {
	delete_option( 'velocity_license' );
} else {
	update_option( 'velocity_license', $vb_lic_original_license, false );
}
if ( null === $vb_lic_original_update ) {
	delete_option( 'velocity_license_update' );
} else {
	update_option( 'velocity_license_update', $vb_lic_original_update, false );
}

WP_CLI::log( '' );
WP_CLI::log( sprintf( 'Licencias: %d ok, %d fallos.', $GLOBALS['vb_lic_ok'], count( $GLOBALS['vb_lic_fail'] ) ) );
if ( $GLOBALS['vb_lic_fail'] ) {
	WP_CLI::error( 'Fallos: ' . implode( ', ', $GLOBALS['vb_lic_fail'] ) );
}
WP_CLI::success( 'Licencias OK' );
