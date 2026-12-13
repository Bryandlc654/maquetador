<?php
/**
 * Tests de integracion del cliente de licencias (2.4) en WordPress real.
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
	delete_option( 'velocity_license' );
	delete_option( 'velocity_license_update' );
	unset( $GLOBALS['vb_lic_last_request'] );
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
	if ( $dev ) {
		add_filter( 'velocita_license_dev_mode', '__return_true' );
	}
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
vb_lic_t( 'endpoint activate', ! empty( $GLOBALS['vb_lic_last_request']['url'] ) && false !== strpos( $GLOBALS['vb_lic_last_request']['url'], '/edd-sl/activate' ) );
vb_lic_t( 'body con edd_action', isset( $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] ) && 'activate' === $GLOBALS['vb_lic_last_request']['args']['body']['edd_action'] );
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
