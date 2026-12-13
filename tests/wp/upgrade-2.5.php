<?php
/**
 * Upgrade 2.3/2.4 -> 2.5 en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas/desechable:
 *   wp --user=1 eval-file tests/wp/upgrade-2.5.php
 *
 * Simula datos de una version anterior (opciones `velocita_*`, meta
 * `_velocita_*`, CPT, indice, licencia y job de CSS), ejecuta la ruta actual de
 * activacion/instalacion del plugin y comprueba que:
 *   - no se pierden datos ni claves legacy (salvo migraciones documentadas);
 *   - se crea la tabla de rate limits;
 *   - el indice se reconstruye y una peticion publica no lo hace en linea;
 *   - licencia/actualizaciones no llaman a la red sin configurar;
 *   - el lote de regeneracion de CSS no produce fatal;
 *   - el flag `velocity_legacy_keys` no se activa solo.
 *
 * Guarda y restaura las opciones originales del staging. La tabla de rate
 * limits se renombra temporalmente para probar su creacion y se restaura con
 * sus filas. No ejecutar en produccion.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/upgrade-2.5.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_up_ok']   = 0;
$GLOBALS['vb_up_fail'] = array();

/**
 * Comprueba una condicion.
 *
 * @param string $name Nombre.
 * @param bool   $cond Condicion.
 * @param string $info Informacion extra.
 * @return void
 */
function vb_up_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_up_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_up_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/**
 * Guarda una opcion distinguiendo "no existe" de false/null.
 *
 * @param string $name Nombre.
 * @return array{exists:bool,value:mixed}
 */
function vb_up_option_backup( $name ) {
	$sentinel = '__vb_up_missing__';
	$value    = get_option( $name, $sentinel );
	return array(
		'exists' => $value !== $sentinel,
		'value'  => $value,
	);
}

/**
 * Restaura una opcion guardada.
 *
 * @param string $name   Nombre.
 * @param array  $backup Backup.
 * @return void
 */
function vb_up_option_restore( $name, $backup ) {
	if ( ! empty( $backup['exists'] ) ) {
		update_option( $name, $backup['value'], false );
	} else {
		delete_option( $name );
	}
}

/**
 * Existencia real de una tabla.
 *
 * @param string $table Nombre completo.
 * @return bool
 */
function vb_up_table_exists( $table ) {
	global $wpdb;
	return $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) ) === $table;
}

/**
 * Snapshot de los eventos cron indicados.
 *
 * @param array $hooks Hooks.
 * @return array<string,object|null>
 */
function vb_up_cron_snapshot( $hooks ) {
	$snapshot = array();
	foreach ( $hooks as $hook ) {
		$event            = wp_get_scheduled_event( $hook );
		$snapshot[ $hook ] = $event ? $event : null;
	}
	return $snapshot;
}

/**
 * Limpia los hooks indicados.
 *
 * @param array $hooks Hooks.
 * @return void
 */
function vb_up_cron_clear( $hooks ) {
	foreach ( $hooks as $hook ) {
		wp_clear_scheduled_hook( $hook );
	}
}

/**
 * Restaura los eventos futuros del snapshot.
 *
 * @param array $snapshot Snapshot.
 * @return void
 */
function vb_up_cron_restore( $snapshot ) {
	foreach ( $snapshot as $hook => $event ) {
		wp_clear_scheduled_hook( $hook );
		if ( ! is_object( $event ) || empty( $event->timestamp ) ) {
			continue;
		}
		if ( (int) $event->timestamp <= time() ) {
			continue; // Un evento ya vencido no se reprograma.
		}
		$args = isset( $event->args ) && is_array( $event->args ) ? $event->args : array();
		if ( ! empty( $event->schedule ) ) {
			wp_schedule_event( (int) $event->timestamp, (string) $event->schedule, $hook, $args );
		} else {
			wp_schedule_single_event( (int) $event->timestamp, $hook, $args );
		}
	}
}

global $wpdb;

$suffix      = strtolower( wp_generate_password( 8, false, false ) );
$form_id     = 'vb-up-form-' . $suffix;
$loop_id     = 'vb-up-loop-' . $suffix;
$audit_action = 'vb_up_audit_' . $suffix;
$bucket      = 'vb-up-rl-' . $suffix;

$option_names = array(
	'velocita_role_permissions',
	'velocita_variables',
	'velocita_design_system',
	VELOCITY_ELEMENT_INDEX_OPTION,
	'velocita_audit_db_version',
	'velocita_rewrite_version',
	'_velocita_audit_logs',
	'velocity_license',
	'velocity_license_update',
	'velocita_license',
	VELOCITY_LEGACY_KEYS_FLAG,
	VELOCITY_LEGACY_KEYS_LOCK,
	VELOCITY_ELEMENT_INDEX_STATE,
	VELOCITY_ELEMENT_INDEX_LOCK,
	'velocita_rate_limits_cleanup',
	'velocita_css_regen_job',
	'velocita_css_regen_lock',
);
$option_backups = array();
foreach ( $option_names as $name ) {
	$option_backups[ $name ] = vb_up_option_backup( $name );
}

$cron_hooks = array( VELOCITY_ELEMENT_INDEX_EVENT, VELOCITY_LICENSE_CRON, 'velocita_rate_limits_cleanup', 'velocita_builder_audit_purge' );
$cron_backup = vb_up_cron_snapshot( $cron_hooks );
vb_up_cron_clear( $cron_hooks );

// Desactivar el dual-write legacy ANTES de sembrar claves `velocita_*`: si el
// staging tenia el flag activo, cada update habria escrito tambien su clave
// `velocity_*` canonica. El flag original se restaura en `finally`.
delete_option( VELOCITY_LEGACY_KEYS_FLAG );
delete_option( VELOCITY_LEGACY_KEYS_LOCK );

$rate_table   = velocita_builder_rate_limits_table();
$rate_existed = vb_up_table_exists( $rate_table );
$rate_backup  = '';
$rate_renamed = false;
if ( $rate_existed ) {
	$rate_backup = $rate_table . '_vbup_' . $suffix;
	$wpdb->query( "RENAME TABLE `{$rate_table}` TO `{$rate_backup}`" );
	$rate_renamed = vb_up_table_exists( $rate_backup ) && ! vb_up_table_exists( $rate_table );
}

$audit_table   = velocita_builder_audit_table();
$audit_existed = vb_up_table_exists( $audit_table );

$test_posts = array();

// Aislamiento de licencia: tienda/item vacios y HTTP interceptado. Asi el
// staging no hace peticiones reales ni depende de su configuracion.
$store_filter = static function () {
	return '';
};
$item_filter = static function () {
	return '';
};
$http_filter = static function () {
	$GLOBALS['vb_up_http_calls'] = isset( $GLOBALS['vb_up_http_calls'] ) ? $GLOBALS['vb_up_http_calls'] + 1 : 1;
	return new WP_Error( 'vb_up_http_blocked', 'HTTP bloqueado por el test de upgrade.' );
};
$public_filter = static function () {
	return false;
};
$GLOBALS['vb_up_http_calls'] = 0;

add_filter( 'velocita_license_store_url', $store_filter );
add_filter( 'velocita_license_item_id', $item_filter );
add_filter( 'pre_http_request', $http_filter, 10, 3 );

try {
	WP_CLI::log( 'Upgrade: datos de version anterior' );

	if ( ! post_type_exists( 'velocita_layout' ) && function_exists( 'velocita_builder_register_cpt' ) ) {
		velocita_builder_register_cpt();
	}

	$page_id = wp_insert_post(
		array(
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'VB upgrade page ' . $suffix,
		),
		true
	);
	if ( is_wp_error( $page_id ) || ! $page_id ) {
		throw new Exception( 'No se pudo crear la pagina de prueba.' );
	}
	$test_posts[] = (int) $page_id;

	$layout_id = wp_insert_post(
		array(
			'post_type'   => 'velocita_layout',
			'post_status' => 'publish',
			'post_title'  => 'VB upgrade layout ' . $suffix,
		),
		true
	);
	if ( is_wp_error( $layout_id ) || ! $layout_id ) {
		throw new Exception( 'No se pudo crear el layout de prueba.' );
	}
	$test_posts[] = (int) $layout_id;

	$elements = array(
		array(
			'id'       => 'sec-' . $suffix,
			'type'     => 'section',
			'children' => array(
				array(
					'id'      => $form_id,
					'type'    => 'form',
					'content' => array( 'fields' => array() ),
				),
				array(
					'id'      => $loop_id,
					'type'    => 'loop_grid',
					'content' => array( 'postType' => 'post' ),
				),
			),
		),
	);

	update_post_meta( $page_id, '_velocita_elements_json', wp_json_encode( $elements ) );
	update_post_meta( $page_id, '_velocita_page_layout', 'legacy-layout-' . $suffix );
	update_post_meta( $page_id, '_velocity_page_layout', 'new-layout-' . $suffix );
	update_post_meta( $page_id, '_velocita_custom_meta', 'legacy-custom-' . $suffix );
	update_post_meta( $page_id, '_velocity_custom_meta', 'new-custom-' . $suffix );
	update_post_meta( $layout_id, '_velocita_elements_json', wp_json_encode( array( array( 'id' => 'sec-layout-' . $suffix, 'type' => 'section' ) ) ) );
	update_post_meta( $layout_id, '_velocita_template_type', 'legacy-template-' . $suffix );
	update_post_meta( $layout_id, '_velocity_template_type', 'new-template-' . $suffix );

	$role_value    = array( 'editor' => array( 'builder' => true ), '__vb_up' => $suffix );
	$vars_value    = array( '--vb-up' => '#123456', '__vb_up' => $suffix );
	$design_value  = array( 'version' => 2, 'palette' => array( 'primary' => '#000000' ), '__vb_up' => $suffix );
	$legacy_index  = array( 'v' => 0, 'form' => array(), 'loop_grid' => array() );
	$license_value = array(
		'key'            => 'VB-UP-TEST-' . $suffix,
		'status'         => 'inactive',
		'expires'        => '',
		'activated_at'   => '',
		'last_check'     => '',
		'customer_email' => '',
	);

	update_option( 'velocita_role_permissions', $role_value, false );
	update_option( 'velocita_variables', $vars_value, false );
	update_option( 'velocita_design_system', $design_value, false );
	update_option( VELOCITY_ELEMENT_INDEX_OPTION, $legacy_index, false );
	update_option( 'velocita_audit_db_version', '0', false );
	update_option(
		'_velocita_audit_logs',
		array(
			array(
				'timestamp'  => current_time( 'mysql' ),
				'user_id'    => 0,
				'user_login' => 'legacy',
				'action'     => $audit_action,
				'post_id'    => 0,
				'details'    => 'legacy audit ' . $suffix,
				'ip'         => '127.0.0.1',
			),
		),
		false
	);
	update_option( 'velocita_rewrite_version', '0', false );
	update_option( 'velocita_license', array( 'key' => 'VB-LEGACY-' . $suffix, 'status' => 'inactive' ), false );
	update_option( 'velocity_license', $license_value, false );
	delete_option( 'velocity_license_update' );

	$css_job = array(
		'id'          => 'legacy-job-' . $suffix,
		'offset'      => 0,
		'total'       => 1,
		'processed'   => 0,
		'status'      => 'queued',
		'started'     => time(),
		'updated'     => time(),
		'batch_size'  => 10,
		'regenerated' => 0,
	);
	update_option( 'velocita_css_regen_job', $css_job, false );
	update_option( 'velocita_css_regen_lock', time(), false );

	WP_CLI::log( 'Upgrade: activacion/instalacion actual' );
	if ( ! function_exists( 'velocita_builder_activate' ) ) {
		throw new Exception( 'No esta disponible velocita_builder_activate().' );
	}
	velocita_builder_activate( false );

	WP_CLI::log( 'Upgrade: conservacion de datos' );
	vb_up_t( 'opcion legacy role_permissions intacta', get_option( 'velocita_role_permissions' ) === $role_value );
	vb_up_t( 'opcion legacy variables intacta', get_option( 'velocita_variables' ) === $vars_value );
	vb_up_t( 'opcion legacy design_system intacta', get_option( 'velocita_design_system' ) === $design_value );
	vb_up_t( 'indice legacy conservado antes del rebuild', get_option( VELOCITY_ELEMENT_INDEX_OPTION ) === $legacy_index );
	vb_up_t( 'licencia actual conservada', get_option( 'velocity_license' ) === $license_value );
	$legacy_license = get_option( 'velocita_license' );
	vb_up_t( 'opcion legacy de licencia conservada', is_array( $legacy_license ) && 'VB-LEGACY-' . $suffix === ( $legacy_license['key'] ?? '' ) );
	vb_up_t( 'job de CSS legacy conservado', get_option( 'velocita_css_regen_job' ) === $css_job );
	vb_up_t( 'lock de CSS legacy conservado', false !== get_option( 'velocita_css_regen_lock', false ) );

	vb_up_t( 'post de pagina conservado', 'page' === get_post_type( $page_id ) );
	vb_up_t( 'CPT layout conservado', 'velocita_layout' === get_post_type( $layout_id ) );
	vb_up_t( 'meta legacy elements_json intacta', is_string( get_post_meta( $page_id, '_velocita_elements_json', true ) ) && '' !== get_post_meta( $page_id, '_velocita_elements_json', true ) );
	vb_up_t( 'meta legacy page_layout intacta', 'legacy-layout-' . $suffix === get_post_meta( $page_id, '_velocita_page_layout', true ) );
	vb_up_t( 'meta nueva page_layout intacta', 'new-layout-' . $suffix === get_post_meta( $page_id, '_velocity_page_layout', true ) );
	vb_up_t( 'meta legacy custom intacta', 'legacy-custom-' . $suffix === get_post_meta( $page_id, '_velocita_custom_meta', true ) );
	vb_up_t( 'meta nueva custom intacta', 'new-custom-' . $suffix === get_post_meta( $page_id, '_velocity_custom_meta', true ) );
	vb_up_t( 'meta legacy del CPT intacta', 'legacy-template-' . $suffix === get_post_meta( $layout_id, '_velocita_template_type', true ) );

	$audit_count = vb_up_table_exists( $audit_table )
		? (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$audit_table} WHERE action = %s", $audit_action ) )
		: 0;
	vb_up_t( 'auditoria legacy migrada a tabla', 1 === $audit_count, (string) $audit_count );
	vb_up_t( 'opcion legacy de auditoria consumida', ! vb_up_option_backup( '_velocita_audit_logs' )['exists'] );
	vb_up_t( 'version de auditoria actualizada', VELOCITY_AUDIT_DB_VERSION === get_option( 'velocita_audit_db_version' ) );
	vb_up_t( 'version de rewrite actualizada', VELOCITY_REWRITE_VERSION === get_option( 'velocita_rewrite_version' ) );

	WP_CLI::log( 'Upgrade: tabla de rate limits' );
	vb_up_t( 'tabla rate limit aislada antes del upgrade', ! $rate_existed || $rate_renamed );
	vb_up_t( 'tabla velocity_rate_limits creada', vb_up_table_exists( $rate_table ), $rate_table );
	$rate_columns = vb_up_table_exists( $rate_table ) ? $wpdb->get_col( "SHOW COLUMNS FROM `{$rate_table}`" ) : array();
	vb_up_t( 'columnas bucket/count/expires', in_array( 'bucket', $rate_columns, true ) && in_array( 'count', $rate_columns, true ) && in_array( 'expires', $rate_columns, true ), implode( ',', $rate_columns ) );
	$rate_result = velocita_builder_rate_limit_consume( $bucket, 2, 60 );
	vb_up_t( 'rate limit consume sin fatal', is_array( $rate_result ) && ! empty( $rate_result['allowed'] ) && 1 === (int) $rate_result['count'] );
	velocita_builder_rate_limit_reset( $bucket );
	vb_up_t( 'limpieza de rate limits programada', false !== wp_next_scheduled( 'velocita_rate_limits_cleanup' ) );

	WP_CLI::log( 'Upgrade: indice de elementos' );
	delete_option( VELOCITY_ELEMENT_INDEX_STATE );
	delete_option( VELOCITY_ELEMENT_INDEX_LOCK );
	wp_clear_scheduled_hook( VELOCITY_ELEMENT_INDEX_EVENT );
	unset( $GLOBALS['velocita_element_index'] );

	$rebuilt = velocita_builder_rebuild_element_index();
	$index   = get_option( VELOCITY_ELEMENT_INDEX_OPTION );
	vb_up_t( 'indice reconstruido con version actual', is_array( $index ) && VELOCITY_ELEMENT_INDEX_VERSION === (int) ( $index['v'] ?? 0 ) );
	vb_up_t( 'indice contiene el formulario', is_array( $index ) && isset( $index['form'][ $form_id ][0] ) && (int) $index['form'][ $form_id ][0] === (int) $page_id );
	vb_up_t( 'indice contiene el loop', is_array( $index ) && isset( $index['loop_grid'][ $loop_id ][0] ) && (int) $index['loop_grid'][ $loop_id ][0] === (int) $page_id );
	vb_up_t( 'rebuild devuelve indice', is_array( $rebuilt ) && ! empty( $rebuilt['form'] ) );

	// Simular una peticion publica sin indice: no debe reconstruir en linea.
	wp_clear_scheduled_hook( VELOCITY_ELEMENT_INDEX_EVENT );
	delete_option( VELOCITY_ELEMENT_INDEX_STATE );
	delete_option( VELOCITY_ELEMENT_INDEX_LOCK );
	delete_option( VELOCITY_ELEMENT_INDEX_OPTION );
	unset( $GLOBALS['velocita_element_index'] );
	add_filter( 'velocita_builder_element_index_allow_sync_rebuild', $public_filter );
	$public_index = velocita_builder_get_element_index();
	remove_filter( 'velocita_builder_element_index_allow_sync_rebuild', $public_filter );

	vb_up_t( 'peticion publica no crea el indice', ! vb_up_option_backup( VELOCITY_ELEMENT_INDEX_OPTION )['exists'] );
	vb_up_t( 'peticion publica sirve indice vacio', is_array( $public_index ) && empty( $public_index['form'] ) && empty( $public_index['loop_grid'] ) );
	vb_up_t( 'peticion publica programa el evento', false !== wp_next_scheduled( VELOCITY_ELEMENT_INDEX_EVENT ) );
	vb_up_t( 'peticion publica toma el lock', false !== get_option( VELOCITY_ELEMENT_INDEX_LOCK, false ) );

	WP_CLI::log( 'Upgrade: licencia y actualizaciones sin red' );
	vb_up_t( 'licencia no configurada', false === velocita_license_is_configured() );
	$check = velocita_license_check( true );
	vb_up_t( 'check sin configurar devuelve WP_Error', is_wp_error( $check ) && 'not_configured' === $check->get_error_code() );
	$update_data = velocita_license_get_update_data( true );
	vb_up_t( 'sin datos de actualizacion', is_array( $update_data ) && empty( $update_data ) );
	$transient = new stdClass();
	$transient->response = array();
	$injected = apply_filters( 'pre_set_site_transient_update_plugins', $transient );
	vb_up_t( 'no inyecta actualizacion sin licencia', is_object( $injected ) && empty( $injected->response ) );
	$api = apply_filters( 'plugins_api', false, 'plugin_information', (object) array( 'slug' => 'velocity-builder' ) );
	vb_up_t( 'plugins_api sin respuesta', false === $api );
	$auto = apply_filters( 'auto_update_plugin', true, (object) array( 'plugin' => 'velocity-builder/velocity-builder.php' ) );
	vb_up_t( 'auto-update bloqueado sin licencia', false === $auto );
	velocita_license_maybe_schedule_cron();
	velocita_license_run_daily_check();
	vb_up_t( 'sin cron de licencia', false === wp_next_scheduled( VELOCITY_LICENSE_CRON ) );
	vb_up_t( 'ninguna peticion HTTP', 0 === (int) $GLOBALS['vb_up_http_calls'], (string) $GLOBALS['vb_up_http_calls'] );

	WP_CLI::log( 'Upgrade: CSS y flag legacy' );
	$batch = velocita_builder_regenerate_css_batch( 0, 5 );
	vb_up_t(
		'regenerate_css_batch sin fatal',
		is_array( $batch )
			&& array_key_exists( 'processed', $batch )
			&& array_key_exists( 'total', $batch )
			&& array_key_exists( 'done', $batch )
			&& array_key_exists( 'regenerated', $batch )
			&& array_key_exists( 'deleted', $batch )
	);
	vb_up_t( 'flag velocity_legacy_keys inactivo', ! velocita_legacy_keys_is_active() );
	vb_up_t( 'flag velocity_legacy_keys no se crea solo', ! vb_up_option_backup( VELOCITY_LEGACY_KEYS_FLAG )['exists'] );
} catch ( Throwable $e ) {
	$GLOBALS['vb_up_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	remove_filter( 'velocita_license_store_url', $store_filter );
	remove_filter( 'velocita_license_item_id', $item_filter );
	remove_filter( 'pre_http_request', $http_filter, 10 );
	remove_filter( 'velocita_builder_element_index_allow_sync_rebuild', $public_filter );

	foreach ( array_unique( $test_posts ) as $post_id ) {
		wp_delete_post( (int) $post_id, true );
	}

	// Restaurar la tabla de rate limits original (con sus filas) o dejarla
	// ausente si no existia antes del test.
	if ( $rate_existed && '' !== $rate_backup && vb_up_table_exists( $rate_backup ) ) {
		$wpdb->query( "DROP TABLE IF EXISTS `{$rate_table}`" );
		$wpdb->query( "RENAME TABLE `{$rate_backup}` TO `{$rate_table}`" );
	} elseif ( ! $rate_existed ) {
		$wpdb->query( "DROP TABLE IF EXISTS `{$rate_table}`" );
	}

	if ( vb_up_table_exists( $audit_table ) ) {
		$wpdb->delete( $audit_table, array( 'action' => $audit_action ), array( '%s' ) );
		if ( ! $audit_existed ) {
			$wpdb->query( "DROP TABLE IF EXISTS `{$audit_table}`" );
		}
	}

	wp_clear_scheduled_hook( VELOCITY_ELEMENT_INDEX_EVENT );
	delete_option( VELOCITY_ELEMENT_INDEX_STATE );
	delete_option( VELOCITY_ELEMENT_INDEX_LOCK );
	unset( $GLOBALS['velocita_element_index'] );

	foreach ( $option_backups as $name => $backup ) {
		vb_up_option_restore( $name, $backup );
	}
	vb_up_cron_restore( $cron_backup );
}

$fail = count( $GLOBALS['vb_up_fail'] );
WP_CLI::log( '' );
WP_CLI::log( sprintf( 'Upgrade 2.5: %d ok, %d fallos.', $GLOBALS['vb_up_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::error( 'Fallos: ' . implode( ', ', $GLOBALS['vb_up_fail'] ) );
}
WP_CLI::success( 'Upgrade 2.5 OK' );
