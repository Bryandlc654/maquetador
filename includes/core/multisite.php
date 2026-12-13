<?php
/**
 * Velocity Builder - core/multisite
 *
 * Inicializacion por sitio, activacion/desactivacion y aislamiento de caches
 * cuando se cambia de blog. Las opciones, roles, indice de elementos, tabla de
 * auditoria y CSS viven en el sitio actual (wp_options / $wpdb->prefix /
 * wp_upload_dir), nunca en la red.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const VELOCITY_REWRITE_VERSION = '1';

/**
 * Comprueba si el plugin esta activo en toda la red sin cargar plugin.php.
 */
function velocita_builder_is_network_active() {
	if ( ! is_multisite() ) {
		return false;
	}
	$plugins = (array) get_site_option( 'active_sitewide_plugins', array() );
	return isset( $plugins[ plugin_basename( VELOCITY_BUILDER_DIR . 'velocity-builder.php' ) ] );
}

/**
 * Datos que cada sitio necesita en su primer uso. Idempotente.
 *
 * - Tabla de auditoria con el prefijo del sitio ($wpdb->prefix).
 * - Purga diaria programada en el cron del sitio.
 * - El indice de elementos y el CSS se crean de forma lazy en su primer uso.
 */
function velocita_builder_initialize_site_data() {
	if ( function_exists( 'velocita_builder_maybe_create_audit_table' ) ) {
		velocita_builder_maybe_create_audit_table();
	}
	if ( function_exists( 'velocita_builder_schedule_audit_purge' ) ) {
		velocita_builder_schedule_audit_purge();
	}
	if ( function_exists( 'velocita_builder_rate_limits_install' ) ) {
		velocita_builder_rate_limits_install();
	}
	if ( function_exists( 'velocita_license_schedule_cron' ) ) {
		velocita_license_schedule_cron();
	}
}

/**
 * Flush de rewrite rules una vez por sitio. Cubre la activacion en red y los
 * subsitios existentes, que no pasan por el activation hook.
 */
function velocita_builder_maybe_flush_rewrite_rules() {
	if ( VELOCITY_REWRITE_VERSION === get_option( 'velocita_rewrite_version' ) ) {
		return;
	}
	flush_rewrite_rules( false );
	update_option( 'velocita_rewrite_version', VELOCITY_REWRITE_VERSION, false );
}

add_action( 'init', 'velocita_builder_maybe_flush_rewrite_rules', 20 );

/**
 * Activacion.
 *
 * En activacion de red WordPress ejecuta el hook una sola vez en el sitio
 * actual. El resto de subsitios se inicializan de forma lazy en su primer
 * request (init -> tabla de auditoria + cron + rewrite) y los sitios nuevos
 * pasan por velocita_builder_initialize_new_site(). No se recorre la red con
 * switch_to_blog para no bloquear instalaciones grandes.
 */
function velocita_builder_activate( $network_wide = false ) {
	if ( function_exists( 'velocita_builder_register_cpt' ) && ! post_type_exists( 'velocita_layout' ) ) {
		velocita_builder_register_cpt();
	}
	velocita_builder_initialize_site_data();
	flush_rewrite_rules( false );
	update_option( 'velocita_rewrite_version', VELOCITY_REWRITE_VERSION, false );

	if ( $network_wide && is_multisite() ) {
		// Documentado: los subsitios existentes se inicializan lazy.
		do_action( 'velocita_builder_network_activated' );
	}
}

/**
 * Desactivacion: solo limpia lo del sitio actual. Los datos no se borran.
 * En desactivacion de red, los eventos de cron de otros subsitios quedan
 * inertes (sin callback cargado) y se limpian al desactivar por sitio.
 */
function velocita_builder_deactivate( $network_wide = false ) {
	wp_clear_scheduled_hook( 'velocita_builder_audit_purge' );
	wp_clear_scheduled_hook( 'velocita_license_daily_check' );
	wp_clear_scheduled_hook( 'velocita_rate_limits_cleanup' );
	flush_rewrite_rules( false );
	delete_option( 'velocita_rewrite_version' );
}

/**
 * Inicializa un sitio recien creado en la red (WP 5.1+).
 *
 * @param WP_Site $new_site Sitio nuevo.
 */
function velocita_builder_initialize_new_site( $new_site ) {
	if ( ! is_multisite() || ! velocita_builder_is_network_active() ) {
		return;
	}
	$blog_id = isset( $new_site->blog_id ) ? (int) $new_site->blog_id : 0;
	if ( $blog_id <= 0 || ! switch_to_blog( $blog_id ) ) {
		return;
	}
	try {
		// La tabla de auditoria y el cron se crean en el sitio nuevo. Las rewrite
		// rules se generan en su primer request (init) para no reutilizar el
		// objeto WP_Rewrite del blog anterior.
		velocita_builder_initialize_site_data();
	} finally {
		restore_current_blog();
	}
}

add_action( 'wp_initialize_site', 'velocita_builder_initialize_new_site', 20 );

/**
 * Al cambiar de blog se invalidan las caches en memoria que dependen de
 * opciones del sitio (design system, variables, clases, permisos, indice,
 * widgets globales). Evita fugas si otro codigo usa switch_to_blog.
 */
function velocita_builder_reset_site_caches() {
	unset(
		$GLOBALS['velocita_element_index'],
		$GLOBALS['velocita_role_permissions_cache'],
		$GLOBALS['velocita_variables_cache'],
		$GLOBALS['velocita_global_classes_cache'],
		$GLOBALS['velocita_global_classes_css_cache'],
		$GLOBALS['velocita_component_cache'],
		$GLOBALS['velocita_globals_map']
	);
	if ( function_exists( 'velocita_builder_reset_design_system_cache' ) ) {
		velocita_builder_reset_design_system_cache();
	}
}

add_action( 'switch_blog', 'velocita_builder_reset_site_caches', 10, 0 );
