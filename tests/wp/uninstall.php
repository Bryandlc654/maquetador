<?php
/**
 * Tests de la rutina de desinstalacion (2.4).
 *
 * Ejecutar SOLO en un sitio de staging:
 *   wp eval-file tests/wp/uninstall.php --user=<id-admin> -- --dry-run
 *
 * Siempre trabaja en modo dry-run: crea datos velocity_test_uninstall_* y
 * comprueba que NO se borran. Nunca llama a velocita_builder_uninstall_data(false)
 * sobre datos reales. La limpieza final elimina solo esos datos de prueba.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/uninstall.php --user=<admin> -- --dry-run\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$vb_un_args = isset( $GLOBALS['argv'] ) && is_array( $GLOBALS['argv'] ) ? $GLOBALS['argv'] : array();
if ( in_array( '--execute', $vb_un_args, true ) ) {
	WP_CLI::error( 'Este test no admite --execute: solo prueba el dry-run.' );
}

$GLOBALS['vb_un_ok']   = 0;
$GLOBALS['vb_un_fail'] = array();

/**
 * Comprueba una condicion.
 *
 * @param string $name Nombre.
 * @param bool   $cond Condicion.
 * @param string $info Informacion.
 * @return void
 */
function vb_un_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_un_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_un_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

WP_CLI::log( 'Desinstalacion: guard estatico' );
$vb_un_file = dirname( __DIR__, 2 ) . '/uninstall.php';
if ( ! is_readable( $vb_un_file ) && defined( 'WP_PLUGIN_DIR' ) ) {
	foreach ( array( 'velocity-builder', 'maquetador' ) as $vb_un_slug ) {
		$vb_un_candidate = trailingslashit( WP_PLUGIN_DIR ) . $vb_un_slug . '/uninstall.php';
		if ( is_readable( $vb_un_candidate ) ) {
			$vb_un_file = $vb_un_candidate;
			break;
		}
	}
}
$vb_un_src  = is_readable( $vb_un_file ) ? (string) file_get_contents( $vb_un_file ) : '';
vb_un_t( 'uninstall.php existe', '' !== $vb_un_src );
vb_un_t( 'uninstall.php valida WP_UNINSTALL_PLUGIN', false !== strpos( $vb_un_src, 'WP_UNINSTALL_PLUGIN' ) );
vb_un_t( 'uninstall.php llama a la limpieza', false !== strpos( $vb_un_src, 'velocita_builder_uninstall_data' ) );
vb_un_t( 'funcion de limpieza disponible', function_exists( 'velocita_builder_uninstall_data' ) );

WP_CLI::log( 'Desinstalacion: inventario' );
$vb_un_post_types = velocita_builder_uninstall_post_types();
$vb_un_expected   = array( 'velocita_layout', 'velocita_template', 'velocita_loop_item', 'velocita_global', 'velocita_popup', 'velocita_component' );
vb_un_t( 'CPT esperados', $vb_un_expected === $vb_un_post_types );
$vb_un_tables = velocita_builder_uninstall_tables();
vb_un_t( 'tabla audit_log', in_array( 'velocita_audit_log', $vb_un_tables, true ) );
vb_un_t( 'tabla ab_stats', in_array( 'velocita_ab_stats', $vb_un_tables, true ) );
vb_un_t( 'tabla form_submissions', in_array( 'velocita_form_submissions', $vb_un_tables, true ) );
vb_un_t( 'tabla rate_limits', in_array( 'velocity_rate_limits', $vb_un_tables, true ) );
$vb_un_cron = velocita_builder_uninstall_cron_events();
foreach ( array( 'velocita_builder_forms_purge', 'velocita_builder_audit_purge', 'velocita_builder_ab_stats_cleanup', 'velocita_builder_rebuild_element_index_event', 'velocita_license_daily_check', 'velocita_rate_limits_cleanup', 'velocita_process_form_integrations' ) as $vb_un_event ) {
	vb_un_t( 'cron ' . $vb_un_event, in_array( $vb_un_event, $vb_un_cron, true ) );
}

WP_CLI::log( 'Desinstalacion: datos de prueba' );
global $wpdb;
$vb_un_option    = 'velocity_test_uninstall_option';
$vb_un_transient = 'velocita_test_uninstall_transient';
$vb_un_meta_a    = '_velocita_test_uninstall_meta';
$vb_un_meta_b    = '_velocity_test_uninstall_meta';
$vb_un_table     = $wpdb->prefix . 'velocity_test_uninstall_table';
$vb_un_post      = 0;
$vb_un_dir       = '';
$vb_un_file_path = '';
$vb_un_created_uploads = false;

update_option( $vb_un_option, 'probe', false );
set_transient( $vb_un_transient, 'probe', HOUR_IN_SECONDS );

$vb_un_post = wp_insert_post( array(
	'post_type'   => 'velocita_component',
	'post_title'  => 'velocity_test_uninstall_post',
	'post_status' => 'draft',
) );
if ( is_wp_error( $vb_un_post ) ) {
	$vb_un_post = 0;
}
if ( $vb_un_post ) {
	update_post_meta( $vb_un_post, $vb_un_meta_a, '1' );
	update_post_meta( $vb_un_post, $vb_un_meta_b, '1' );
}

$wpdb->query( "CREATE TABLE IF NOT EXISTS `{$vb_un_table}` ( id bigint(20) unsigned NOT NULL AUTO_INCREMENT, PRIMARY KEY (id) )" );

$vb_un_uploads = wp_upload_dir();
$vb_un_root    = trailingslashit( $vb_un_uploads['basedir'] ) . 'velocita';
if ( ! is_dir( $vb_un_root ) ) {
	wp_mkdir_p( $vb_un_root );
	$vb_un_created_uploads = true;
}
$vb_un_dir = $vb_un_root . '/velocity_test_uninstall_dir';
wp_mkdir_p( $vb_un_dir );
$vb_un_file_path = $vb_un_dir . '/probe.txt';
file_put_contents( $vb_un_file_path, 'probe' );

vb_un_t( 'opcion de prueba creada', false !== get_option( $vb_un_option, false ) );
vb_un_t( 'transient de prueba creado', false !== get_transient( $vb_un_transient ) );
vb_un_t( 'post de prueba creado', $vb_un_post > 0 );
vb_un_t( 'meta de prueba creada', $vb_un_post && '1' === get_post_meta( $vb_un_post, $vb_un_meta_a, true ) );
vb_un_t( 'tabla de prueba creada', $vb_un_table === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $vb_un_table ) ) ) );
vb_un_t( 'archivo de prueba creado', file_exists( $vb_un_file_path ) );

WP_CLI::log( 'Desinstalacion: dry-run' );
$vb_un_counts = velocita_builder_uninstall_data( true );
vb_un_t( 'dry_run marcado', ! empty( $vb_un_counts['dry_run'] ) );
vb_un_t( 'opciones contadas', (int) $vb_un_counts['options'] >= 1 );
vb_un_t( 'transients contados', (int) $vb_un_counts['transients'] >= 1 );
vb_un_t( 'post meta contada', (int) $vb_un_counts['post_meta'] >= 2 );
vb_un_t( 'posts contados', (int) $vb_un_counts['posts'] >= 1 );
vb_un_t( 'tablas contadas', (int) $vb_un_counts['tables'] >= 1 );
vb_un_t( 'directorios contados', (int) $vb_un_counts['directories'] >= 1 );
vb_un_t( 'archivos contados', (int) $vb_un_counts['files'] >= 1 );
vb_un_t( 'tabla de prueba inventariada', in_array( $vb_un_table, (array) $vb_un_counts['table_names'], true ) );
vb_un_t( 'CPT en el resultado', $vb_un_expected === (array) $vb_un_counts['post_types'] );

vb_un_t( 'dry-run conserva la opcion', false !== get_option( $vb_un_option, false ) );
vb_un_t( 'dry-run conserva el transient', false !== get_transient( $vb_un_transient ) );
vb_un_t( 'dry-run conserva el post', $vb_un_post && 'velocita_component' === get_post_type( $vb_un_post ) );
vb_un_t( 'dry-run conserva el meta', $vb_un_post && '1' === get_post_meta( $vb_un_post, $vb_un_meta_a, true ) );
vb_un_t( 'dry-run conserva la tabla', $vb_un_table === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $vb_un_table ) ) ) );
vb_un_t( 'dry-run conserva el archivo', file_exists( $vb_un_file_path ) );

WP_CLI::log( 'Desinstalacion: limpieza de datos de prueba' );
delete_option( $vb_un_option );
delete_transient( $vb_un_transient );
if ( $vb_un_post ) {
	wp_delete_post( $vb_un_post, true );
}
$wpdb->query( "DROP TABLE IF EXISTS `{$vb_un_table}`" );
if ( $vb_un_file_path && file_exists( $vb_un_file_path ) ) {
	unlink( $vb_un_file_path );
}
if ( $vb_un_dir && is_dir( $vb_un_dir ) ) {
	rmdir( $vb_un_dir );
}
if ( $vb_un_created_uploads && is_dir( $vb_un_root ) ) {
	@rmdir( $vb_un_root );
}

vb_un_t( 'opcion de prueba eliminada', false === get_option( $vb_un_option, false ) );
vb_un_t( 'post de prueba eliminado', ! $vb_un_post || ! get_post( $vb_un_post ) );
vb_un_t( 'tabla de prueba eliminada', $vb_un_table !== $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $vb_un_table ) ) ) );
vb_un_t( 'archivo de prueba eliminado', ! file_exists( $vb_un_file_path ) );

WP_CLI::log( '' );
WP_CLI::log( sprintf( 'Desinstalacion: %d ok, %d fallos.', $GLOBALS['vb_un_ok'], count( $GLOBALS['vb_un_fail'] ) ) );
if ( $GLOBALS['vb_un_fail'] ) {
	WP_CLI::error( 'Fallos: ' . implode( ', ', $GLOBALS['vb_un_fail'] ) );
}
WP_CLI::success( 'Desinstalacion OK (dry-run, sin borrado real)' );
