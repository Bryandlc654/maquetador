<?php
/**
 * Tests de integracion del migrador de claves legacy (2.3) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/legacy-keys.php --user=<id-admin>
 *
 * Cubre: registro y prefijos, status/plan sin escrituras, dry-run, migracion
 * con backup, conservacion de claves antiguas, dual-write de opciones y meta,
 * idempotencia, --force, rollback y limpieza.
 *
 * Usa un filtro para limitar el registro a claves velocita_test_* /
 * _velocita_test_*: ningun dato real del plugin se migra ni se modifica.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/legacy-keys.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_lk_ok']   = 0;
$GLOBALS['vb_lk_fail'] = array();

/**
 * Comprueba una condicion y anota el resultado.
 *
 * @param string $name Nombre.
 * @param bool   $cond Condicion.
 * @param string $info Informacion extra.
 * @return void
 */
function vb_lk_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_lk_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_lk_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/**
 * Valor crudo de una opcion.
 *
 * @param string $name Nombre.
 * @return string|null
 */
function vb_lk_option_raw( $name ) {
	global $wpdb;
	return $wpdb->get_var(
		$wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $name )
	);
}

/**
 * Valor crudo de un post meta.
 *
 * @param int    $post_id Post.
 * @param string $key     Clave.
 * @return string|null
 */
function vb_lk_meta_raw( $post_id, $key ) {
	global $wpdb;
	return $wpdb->get_var(
		$wpdb->prepare(
			"SELECT meta_value FROM {$wpdb->postmeta} WHERE post_id = %d AND meta_key = %s ORDER BY meta_id ASC LIMIT 1",
			(int) $post_id,
			$key
		)
	);
}

/**
 * Numero de filas de un post meta.
 *
 * @param int    $post_id Post.
 * @param string $key     Clave.
 * @return int
 */
function vb_lk_meta_count( $post_id, $key ) {
	global $wpdb;
	return (int) $wpdb->get_var(
		$wpdb->prepare(
			"SELECT COUNT(*) FROM {$wpdb->postmeta} WHERE post_id = %d AND meta_key = %s",
			(int) $post_id,
			$key
		)
	);
}

/**
 * Backups presentes en el directorio.
 *
 * @return array<int,string>
 */
function vb_lk_backup_files() {
	$dir = velocita_legacy_keys_backup_dir( false );
	if ( '' === $dir || ! is_dir( $dir ) ) {
		return array();
	}
	$files = glob( $dir . '/legacy-keys-*.json' );
	return empty( $files ) ? array() : array_values( $files );
}

/**
 * Borra una opcion con cache.
 *
 * @param string $name Nombre.
 * @return void
 */
function vb_lk_delete_option( $name ) {
	global $wpdb;
	$wpdb->delete( $wpdb->options, array( 'option_name' => $name ), array( '%s' ) );
	velocita_legacy_keys_clear_option_cache( $name );
}

$test_option_alpha     = 'velocita_test_option_alpha';
$test_option_beta      = 'velocita_test_option_beta';
$test_option_alpha_new = 'velocity_test_option_alpha';
$test_option_beta_new  = 'velocity_test_option_beta';
$test_meta_alpha       = '_velocita_test_meta_alpha';
$test_meta_beta        = '_velocita_test_meta_beta';
$test_meta_alpha_new   = '_velocity_test_meta_alpha';
$test_meta_beta_new    = '_velocity_test_meta_beta';

$original_flag = get_option( VELOCITY_LEGACY_KEYS_FLAG, null );
$original_lock = get_option( VELOCITY_LEGACY_KEYS_LOCK, null );
$backups_before = vb_lk_backup_files();

$test_keep_filter = static function ( $keep ) {
	// Evita que la rotacion borre backups reales del sitio durante el test.
	return 1000;
};

$test_registry_filter = static function ( $registry ) use (
	$test_option_alpha,
	$test_option_beta,
	$test_option_alpha_new,
	$test_option_beta_new,
	$test_meta_alpha,
	$test_meta_beta,
	$test_meta_alpha_new,
	$test_meta_beta_new
) {
	$registry['options'] = array(
		$test_option_alpha => $test_option_alpha_new,
		$test_option_beta  => $test_option_beta_new,
	);
	$registry['meta']    = array(
		$test_meta_alpha => $test_meta_alpha_new,
		$test_meta_beta  => $test_meta_beta_new,
	);
	return $registry;
};

$post_id = 0;

try {
	// Aislar el sitio: el flag y el lock originales se restauran al final.
	delete_option( VELOCITY_LEGACY_KEYS_FLAG );
	delete_option( VELOCITY_LEGACY_KEYS_LOCK );

	WP_CLI::log( 'Registro de claves' );
	$option_map = velocita_legacy_keys_option_map();
	$meta_map   = velocita_legacy_keys_meta_map();

	$required_options = array(
		'velocita_ab_db_version',
		'velocita_ac_api_key',
		'velocita_ac_api_url',
		'velocita_audit_db_version',
		'velocita_breakpoints',
		'velocita_brevo_api_key',
		'velocita_convertkit_api_key',
		'velocita_design_kit_backup',
		'velocita_design_system',
		'velocita_disabled_widgets',
		'velocita_element_index',
		'velocita_forms_last_migration',
		'velocita_forms_retention_days',
		'velocita_global_classes',
		'velocita_global_post_type_migrated',
		'velocita_hidden_widgets_roles',
		'velocita_mailchimp_api_key',
		'velocita_mcp_allow_publish',
		'velocita_mcp_enabled',
		'velocita_mcp_read_only',
		'velocita_recaptcha_secret_key',
		'velocita_recaptcha_site_key',
		'velocita_rewrite_version',
		'velocita_role_permissions',
		'velocita_submissions_db_version',
		'velocita_variables',
		'_velocita_audit_logs',
	);
	$required_meta = array(
		'_velocita_ab_experiment',
		'_velocita_ab_variant_of',
		'_velocita_css_path',
		'_velocita_custom_meta',
		'_velocita_element_count',
		'_velocita_elements_json',
		'_velocita_global_element',
		'_velocita_hide_title',
		'_velocita_page_custom_css',
		'_velocita_page_custom_js_body',
		'_velocita_page_custom_js_head',
		'_velocita_page_layout',
		'_velocita_popup_animation',
		'_velocita_popup_auto_close',
		'_velocita_popup_delay',
		'_velocita_popup_enabled',
		'_velocita_popup_frequency',
		'_velocita_popup_pages',
		'_velocita_popup_scroll',
		'_velocita_popup_trigger',
		'_velocita_popup_triggers',
		'_velocita_seo_canonical',
		'_velocita_seo_description',
		'_velocita_seo_image',
		'_velocita_seo_noindex',
		'_velocita_seo_title',
		'_velocita_template_category',
		'_velocita_template_conditions',
		'_velocita_template_description',
		'_velocita_template_kind',
		'_velocita_template_tags',
		'_velocita_template_type',
	);

	$missing_options = array_diff( $required_options, array_keys( $option_map ) );
	$missing_meta    = array_diff( $required_meta, array_keys( $meta_map ) );
	vb_lk_t( 'las 27 opciones legacy reales estan registradas', empty( $missing_options ), implode( ',', $missing_options ) );
	vb_lk_t( 'los 32 metas legacy reales estan registrados', empty( $missing_meta ), implode( ',', $missing_meta ) );

	$bad_option = array();
	foreach ( $option_map as $old => $new ) {
		if ( ! is_string( $new ) || $old === $new ) {
			$bad_option[] = $old;
			continue;
		}
		$old_prefix = '_velocita_' === substr( $old, 0, 10 ) ? '_velocita_' : 'velocita_';
		$new_prefix = '_velocita_' === $old_prefix ? '_velocity_' : 'velocity_';
		if ( 0 !== strpos( $new, $new_prefix ) || substr( $old, strlen( $old_prefix ) ) !== substr( $new, strlen( $new_prefix ) ) ) {
			$bad_option[] = $old;
		}
	}
	vb_lk_t( 'opciones nuevas usan velocity_ y conservan el sufijo', empty( $bad_option ), implode( ',', $bad_option ) );

	$bad_meta = array();
	foreach ( $meta_map as $old => $new ) {
		if ( ! is_string( $new ) || 0 !== strpos( $new, '_velocity_' ) || substr( $old, strlen( '_velocita_' ) ) !== substr( $new, strlen( '_velocity_' ) ) ) {
			$bad_meta[] = $old;
		}
	}
	vb_lk_t( 'metas nuevos usan _velocity_ y conservan el sufijo', empty( $bad_meta ), implode( ',', $bad_meta ) );

	vb_lk_t( 'sin destinos duplicados en opciones', count( array_unique( array_values( $option_map ) ) ) === count( $option_map ) );
	vb_lk_t( 'sin destinos duplicados en meta', count( array_unique( array_values( $meta_map ) ) ) === count( $meta_map ) );

	$base_registry = velocita_legacy_keys_registry();
	vb_lk_t( 'registro base con version 2.3.0', VELOCITY_LEGACY_KEYS_VERSION === $base_registry['version'] );
	vb_lk_t( 'registro base conserva las claves', count( $base_registry['options'] ) >= 27 && count( $base_registry['meta'] ) >= 32 );

	// A partir de aqui solo existen las claves de prueba.
	add_filter( 'velocita_legacy_keys_registry', $test_registry_filter );
	add_filter( 'velocita_legacy_keys_backup_keep', $test_keep_filter );
	$test_registry = velocita_legacy_keys_registry();
	vb_lk_t( 'filtro de registro aplicado', 2 === count( $test_registry['options'] ) && 2 === count( $test_registry['meta'] ) );

	WP_CLI::log( 'Contenido temporal' );
	$post_id = wp_insert_post(
		array(
			'post_type'   => 'page',
			'post_status' => 'draft',
			'post_title'  => 'VB LK TEST ' . strtoupper( wp_generate_password( 6, false, false ) ),
		)
	);
	if ( ! $post_id || is_wp_error( $post_id ) ) {
		throw new Exception( 'No se pudo crear la pagina de prueba.' );
	}

	// Se siembra alpha con autoload=no de forma determinista.
	$GLOBALS['wpdb']->query(
		$GLOBALS['wpdb']->prepare(
			"INSERT INTO {$GLOBALS['wpdb']->options} (option_name, option_value, autoload)
			 VALUES (%s, %s, %s)
			 ON DUPLICATE KEY UPDATE option_value = VALUES(option_value), autoload = VALUES(autoload)",
			$test_option_alpha,
			'valor-alpha',
			'no'
		)
	);
	velocita_legacy_keys_clear_option_cache( $test_option_alpha );
	update_option( $test_option_beta, 'valor-beta', true );
	update_post_meta( $post_id, $test_meta_alpha, 'meta-alpha' );
	update_post_meta( $post_id, $test_meta_beta, 'meta-beta' );

	vb_lk_t( 'flag inactivo antes de migrar', ! velocita_legacy_keys_is_active() );

	WP_CLI::log( 'Status y plan no escriben' );
	$status = velocita_legacy_keys_status_data();
	vb_lk_t( 'status ve las 2 opciones legacy', 2 === count( $status['options'] ) );
	vb_lk_t( 'status ve alpha legacy presente', true === $status['options'][0]['legacy_present'] );
	vb_lk_t( 'status no ve opciones nuevas', false === $status['options'][0]['new_present'] && false === $status['options'][1]['new_present'] );
	vb_lk_t( 'status ve las 2 claves meta', 2 === count( $status['meta'] ) );
	vb_lk_t( 'status no ve meta nuevo', 0 === $status['meta'][0]['new_rows'] && 0 === $status['meta'][1]['new_rows'] );

	$plan = velocita_legacy_keys_plan_data( array( 'options', 'meta' ) );
	vb_lk_t( 'plan sin error', ! is_wp_error( $plan ) );
	if ( ! is_wp_error( $plan ) ) {
		vb_lk_t( 'plan detecta 2 opciones pendientes', 2 === $plan['totals']['options_pending'] );
		vb_lk_t( 'plan detecta 2 posts meta pendientes', 2 === $plan['totals']['meta_pending_posts'] );
	}

	vb_lk_t( 'status/plan no crean flag', null === get_option( VELOCITY_LEGACY_KEYS_FLAG, null ) );
	vb_lk_t( 'status/plan no crean opciones nuevas', null === vb_lk_option_raw( $test_option_alpha_new ) && null === vb_lk_option_raw( $test_option_beta_new ) );
	vb_lk_t( 'status/plan no crean meta nuevo', 0 === vb_lk_meta_count( $post_id, $test_meta_alpha_new ) && 0 === vb_lk_meta_count( $post_id, $test_meta_beta_new ) );
	vb_lk_t( 'status/plan no crean backups', count( vb_lk_backup_files() ) === count( $backups_before ) );

	WP_CLI::log( 'Dry-run' );
	$dry = velocita_legacy_keys_migrate(
		array(
			'dry_run' => true,
			'scope'   => array( 'options', 'meta' ),
			'batch'   => 5,
		)
	);
	vb_lk_t( 'dry-run sin error', ! is_wp_error( $dry ), is_wp_error( $dry ) ? $dry->get_error_message() : '' );
	if ( ! is_wp_error( $dry ) ) {
		vb_lk_t( 'dry-run sin backup', '' === $dry['backup'] );
		vb_lk_t( 'dry-run sin flag', false === $dry['flag'] && ! velocita_legacy_keys_is_active() );
		vb_lk_t( 'dry-run cuenta opciones', 2 === $dry['options']['copied'] );
		vb_lk_t( 'dry-run cuenta meta', 2 === $dry['meta']['copied'] );
	}
	vb_lk_t( 'dry-run no escribe opciones nuevas', null === vb_lk_option_raw( $test_option_alpha_new ) );
	vb_lk_t( 'dry-run no escribe meta nuevo', 0 === vb_lk_meta_count( $post_id, $test_meta_alpha_new ) );
	vb_lk_t( 'dry-run no crea backups', count( vb_lk_backup_files() ) === count( $backups_before ) );

	WP_CLI::log( 'Lock de migracion' );
	$token = velocita_legacy_keys_acquire_lock( 'test' );
	vb_lk_t( 'lock adquirido', is_string( $token ) && '' !== $token );
	$second = velocita_legacy_keys_acquire_lock( 'test-2' );
	vb_lk_t( 'segundo lock rechazado', is_wp_error( $second ) );
	$blocked = velocita_legacy_keys_migrate( array( 'scope' => array( 'options', 'meta' ) ) );
	vb_lk_t( 'migracion bloqueada por lock', is_wp_error( $blocked ) );
	if ( is_string( $token ) ) {
		velocita_legacy_keys_release_lock( $token );
	}
	$lock_info = velocita_legacy_keys_lock_info();
	vb_lk_t( 'lock liberado', empty( $lock_info['locked'] ) );

	WP_CLI::log( 'Migracion' );
	$migrate = velocita_legacy_keys_migrate(
		array(
			'scope' => array( 'options', 'meta' ),
			'batch' => 5,
		)
	);
	vb_lk_t( 'migracion sin error', ! is_wp_error( $migrate ), is_wp_error( $migrate ) ? $migrate->get_error_message() : '' );
	if ( is_wp_error( $migrate ) ) {
		throw new Exception( $migrate->get_error_message() );
	}

	vb_lk_t( 'backup creado', '' !== $migrate['backup'] && is_file( $migrate['backup'] ) );
	vb_lk_t( 'ultimo backup coincide', wp_normalize_path( (string) realpath( $migrate['backup'] ) ) === velocita_legacy_keys_latest_backup() );
	vb_lk_t( 'flag activo tras migrar', velocita_legacy_keys_is_active() );
	vb_lk_t( 'opciones copiadas', 2 === $migrate['options']['copied'] );
	vb_lk_t( 'meta copiado', 2 === $migrate['meta']['copied'] );

	vb_lk_t( 'opcion nueva con valor exacto', 'valor-alpha' === vb_lk_option_raw( $test_option_alpha_new ) );
	vb_lk_t( 'opcion antigua se conserva', 'valor-alpha' === vb_lk_option_raw( $test_option_alpha ) );
	vb_lk_t( 'autoload copiado', 'no' === (string) $GLOBALS['wpdb']->get_var( $GLOBALS['wpdb']->prepare( "SELECT autoload FROM {$GLOBALS['wpdb']->options} WHERE option_name = %s", $test_option_alpha_new ) ) );
	vb_lk_t( 'meta nuevo con valor exacto', 'meta-alpha' === vb_lk_meta_raw( $post_id, $test_meta_alpha_new ) );
	vb_lk_t( 'meta antiguo se conserva', 'meta-alpha' === vb_lk_meta_raw( $post_id, $test_meta_alpha ) );

	$backup_json = json_decode( (string) file_get_contents( $migrate['backup'] ), true );
	vb_lk_t( 'backup con estructura', is_array( $backup_json ) && isset( $backup_json['version'], $backup_json['site_url'], $backup_json['created'], $backup_json['options'], $backup_json['meta'], $backup_json['counts'] ) );
	vb_lk_t( 'backup guarda valor crudo', is_array( $backup_json ) && 'valor-alpha' === ( $backup_json['options'][ $test_option_alpha ]['value'] ?? null ) );
	vb_lk_t( 'backup guarda meta crudo', is_array( $backup_json ) && 'meta-alpha' === ( $backup_json['meta'][0]['meta_value'] ?? null ) );
	vb_lk_t( 'backup registra lo escrito', is_array( $backup_json ) && in_array( $test_option_alpha, $backup_json['written']['options'] ?? array(), true ) );

	WP_CLI::log( 'Dual-write' );
	update_option( $test_option_alpha, 'valor-beta' );
	vb_lk_t( 'updated_option replica en new', 'valor-beta' === vb_lk_option_raw( $test_option_alpha_new ) );
	vb_lk_t( 'updated_option conserva old', 'valor-beta' === vb_lk_option_raw( $test_option_alpha ) );

	update_post_meta( $post_id, $test_meta_alpha, 'meta-beta' );
	vb_lk_t( 'updated_post_meta replica en new', 'meta-beta' === vb_lk_meta_raw( $post_id, $test_meta_alpha_new ) );
	vb_lk_t( 'updated_post_meta conserva old', 'meta-beta' === vb_lk_meta_raw( $post_id, $test_meta_alpha ) );

	delete_option( $test_option_beta );
	vb_lk_t( 'deleted_option borra new', null === vb_lk_option_raw( $test_option_beta_new ) );

	add_option( $test_option_beta, 'beta-recreado', '', 'no' );
	vb_lk_t( 'added_option replica en new', 'beta-recreado' === vb_lk_option_raw( $test_option_beta_new ) );

	delete_post_meta( $post_id, $test_meta_beta );
	vb_lk_t( 'deleted_post_meta borra new', 0 === vb_lk_meta_count( $post_id, $test_meta_beta_new ) );

	add_post_meta( $post_id, $test_meta_beta, 'meta-recreado' );
	vb_lk_t( 'added_post_meta replica en new', 'meta-recreado' === vb_lk_meta_raw( $post_id, $test_meta_beta_new ) );

	WP_CLI::log( 'Idempotencia y --force' );
	$GLOBALS['wpdb']->query( $GLOBALS['wpdb']->prepare( "UPDATE {$GLOBALS['wpdb']->options} SET option_value = %s WHERE option_name = %s", 'canonica-manual', $test_option_alpha_new ) );
	velocita_legacy_keys_clear_option_cache( $test_option_alpha_new );
	$no_force = velocita_legacy_keys_migrate( array( 'scope' => array( 'options', 'meta' ), 'batch' => 5 ) );
	vb_lk_t( 'sin --force no sobrescribe opcion', ! is_wp_error( $no_force ) && 'canonica-manual' === vb_lk_option_raw( $test_option_alpha_new ) );
	vb_lk_t( 'sin --force omite la opcion', ! is_wp_error( $no_force ) && $no_force['options']['skipped'] >= 1 );

	$force = velocita_legacy_keys_migrate( array( 'scope' => array( 'options', 'meta' ), 'force' => true, 'batch' => 5 ) );
	vb_lk_t( '--force sobrescribe opcion', ! is_wp_error( $force ) && 'valor-beta' === vb_lk_option_raw( $test_option_alpha_new ) );

	$GLOBALS['wpdb']->query( $GLOBALS['wpdb']->prepare( "UPDATE {$GLOBALS['wpdb']->postmeta} SET meta_value = %s WHERE post_id = %d AND meta_key = %s", 'meta-manual', $post_id, $test_meta_alpha_new ) );
	wp_cache_delete( $post_id, 'post_meta' );
	$no_force_meta = velocita_legacy_keys_migrate( array( 'scope' => array( 'meta' ), 'batch' => 5 ) );
	vb_lk_t( 'sin --force no sobrescribe meta', ! is_wp_error( $no_force_meta ) && 'meta-manual' === vb_lk_meta_raw( $post_id, $test_meta_alpha_new ) );

	$force_meta = velocita_legacy_keys_migrate( array( 'scope' => array( 'meta' ), 'force' => true, 'batch' => 5 ) );
	vb_lk_t( '--force sobrescribe meta', ! is_wp_error( $force_meta ) && 'meta-beta' === vb_lk_meta_raw( $post_id, $test_meta_alpha_new ) );

	WP_CLI::log( 'Meta multivalor' );
	add_post_meta( $post_id, $test_meta_alpha, 'meta-extra' );
	$multi_values = $GLOBALS['wpdb']->get_col(
		$GLOBALS['wpdb']->prepare(
			"SELECT meta_value FROM {$GLOBALS['wpdb']->postmeta} WHERE post_id = %d AND meta_key = %s ORDER BY meta_id ASC",
			$post_id,
			$test_meta_alpha_new
		)
	);
	vb_lk_t( 'dual-write conserva dos valores', 2 === count( $multi_values ) && array( 'meta-beta', 'meta-extra' ) === $multi_values );
	delete_post_meta( $post_id, $test_meta_alpha, 'meta-extra' );
	vb_lk_t( 'borrar un valor re-sincroniza new', 1 === vb_lk_meta_count( $post_id, $test_meta_alpha_new ) && 'meta-beta' === vb_lk_meta_raw( $post_id, $test_meta_alpha_new ) );

	$GLOBALS['wpdb']->query( $GLOBALS['wpdb']->prepare( "DELETE FROM {$GLOBALS['wpdb']->options} WHERE option_name = %s", $test_option_alpha_new ) );
	velocita_legacy_keys_clear_option_cache( $test_option_alpha_new );
	$GLOBALS['wpdb']->query( $GLOBALS['wpdb']->prepare( "DELETE FROM {$GLOBALS['wpdb']->postmeta} WHERE post_id = %d AND meta_key = %s", $post_id, $test_meta_alpha_new ) );
	wp_cache_delete( $post_id, 'post_meta' );

	$fill = velocita_legacy_keys_migrate( array( 'scope' => array( 'options', 'meta' ), 'batch' => 5 ) );
	vb_lk_t( 'completa una opcion que faltaba', ! is_wp_error( $fill ) && 'valor-beta' === vb_lk_option_raw( $test_option_alpha_new ) );
	vb_lk_t( 'completa un meta que faltaba', ! is_wp_error( $fill ) && 'meta-beta' === vb_lk_meta_raw( $post_id, $test_meta_alpha_new ) );

	WP_CLI::log( 'Rollback' );
	$dry_rollback = velocita_legacy_keys_rollback( $migrate['backup'], true );
	vb_lk_t( 'rollback dry-run sin error', ! is_wp_error( $dry_rollback ) );
	vb_lk_t( 'rollback dry-run no borra flag', velocita_legacy_keys_is_active() );
	vb_lk_t( 'rollback dry-run no borra new', 'valor-beta' === vb_lk_option_raw( $test_option_alpha_new ) );

	// Alterar old a proposito: el rollback debe restaurar el valor del backup.
	$GLOBALS['wpdb']->query( $GLOBALS['wpdb']->prepare( "UPDATE {$GLOBALS['wpdb']->options} SET option_value = %s WHERE option_name = %s", 'mutado', $test_option_alpha ) );
	velocita_legacy_keys_clear_option_cache( $test_option_alpha );
	$GLOBALS['wpdb']->query( $GLOBALS['wpdb']->prepare( "UPDATE {$GLOBALS['wpdb']->postmeta} SET meta_value = %s WHERE post_id = %d AND meta_key = %s", 'meta-mutado', $post_id, $test_meta_alpha ) );
	wp_cache_delete( $post_id, 'post_meta' );

	$rollback = velocita_legacy_keys_rollback( $migrate['backup'], false );
	vb_lk_t( 'rollback sin error', ! is_wp_error( $rollback ), is_wp_error( $rollback ) ? $rollback->get_error_message() : '' );
	if ( is_wp_error( $rollback ) ) {
		throw new Exception( $rollback->get_error_message() );
	}

	vb_lk_t( 'rollback elimina el flag', ! velocita_legacy_keys_is_active() && null === get_option( VELOCITY_LEGACY_KEYS_FLAG, null ) );
	vb_lk_t( 'rollback restaura la opcion old', 'valor-alpha' === vb_lk_option_raw( $test_option_alpha ) );
	vb_lk_t( 'rollback restaura una opcion old borrada', 'valor-beta' === vb_lk_option_raw( $test_option_beta ) );
	vb_lk_t( 'rollback restaura el meta old', 'meta-alpha' === vb_lk_meta_raw( $post_id, $test_meta_alpha ) );
	vb_lk_t( 'rollback restaura un meta old borrado', 'meta-beta' === vb_lk_meta_raw( $post_id, $test_meta_beta ) );
	vb_lk_t( 'rollback elimina las opciones new', null === vb_lk_option_raw( $test_option_alpha_new ) && null === vb_lk_option_raw( $test_option_beta_new ) );
	vb_lk_t( 'rollback elimina el meta new', 0 === vb_lk_meta_count( $post_id, $test_meta_alpha_new ) && 0 === vb_lk_meta_count( $post_id, $test_meta_beta_new ) );
	vb_lk_t( 'rollback informa contadores', $rollback['options_restored'] >= 2 && $rollback['meta_rows_restored'] >= 2 && $rollback['new_options_deleted'] >= 2 );

	WP_CLI::log( 'Rutas de backup' );
	$bad_path = __DIR__ . '/no-existe-' . wp_generate_password( 6, false, false ) . '.json';
	vb_lk_t( 'ruta inexistente rechazada', is_wp_error( velocita_legacy_keys_resolve_backup_path( $bad_path ) ) );
	$resolved = velocita_legacy_keys_resolve_backup_path( $migrate['backup'] );
	vb_lk_t( 'ruta valida resuelta con realpath', ! is_wp_error( $resolved ) && wp_normalize_path( (string) realpath( $migrate['backup'] ) ) === $resolved );
} catch ( Throwable $e ) {
	$GLOBALS['vb_lk_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	remove_filter( 'velocita_legacy_keys_registry', $test_registry_filter );
	remove_filter( 'velocita_legacy_keys_backup_keep', $test_keep_filter );

	// Limpieza de los datos de prueba.
	$test_options = array(
		$test_option_alpha,
		$test_option_beta,
		$test_option_alpha_new,
		$test_option_beta_new,
	);
	foreach ( $test_options as $name ) {
		vb_lk_delete_option( $name );
	}

	if ( $post_id > 0 ) {
		$test_meta = array( $test_meta_alpha, $test_meta_beta, $test_meta_alpha_new, $test_meta_beta_new );
		foreach ( $test_meta as $key ) {
			$GLOBALS['wpdb']->delete(
				$GLOBALS['wpdb']->postmeta,
				array(
					'post_id'  => $post_id,
					'meta_key' => $key,
				),
				array( '%d', '%s' )
			);
		}
		wp_cache_delete( $post_id, 'post_meta' );
		wp_delete_post( $post_id, true );
	}

	// Backups creados por el test.
	foreach ( vb_lk_backup_files() as $file ) {
		$normalized = wp_normalize_path( (string) realpath( $file ) );
		$known      = array_map( static function ( $path ) {
			return wp_normalize_path( (string) realpath( $path ) );
		}, $backups_before );
		if ( '' !== $normalized && ! in_array( $normalized, $known, true ) ) {
			@unlink( $file );
		}
	}

	// Restaurar flag y lock originales.
	delete_option( VELOCITY_LEGACY_KEYS_LOCK );
	if ( null !== $original_flag ) {
		update_option( VELOCITY_LEGACY_KEYS_FLAG, $original_flag, false );
	} else {
		delete_option( VELOCITY_LEGACY_KEYS_FLAG );
	}
	if ( null !== $original_lock ) {
		update_option( VELOCITY_LEGACY_KEYS_LOCK, $original_lock, false );
	}
}

$fail = count( $GLOBALS['vb_lk_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_lk_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
