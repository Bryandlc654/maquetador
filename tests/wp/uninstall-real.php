<?php
/**
 * Desinstalacion REAL de Velocity Builder en un WordPress desechable.
 *
 * Ejecutar SOLO en un sitio/entorno efimero. Borra de verdad todos los datos
 * del plugin (opciones, meta, CPT, tablas, uploads y cron), no solo datos de
 * prueba. El guard `VB_ALLOW_UNINSTALL=1` es obligatorio:
 *
 *   VB_ALLOW_UNINSTALL=1 wp --user=1 eval-file tests/wp/uninstall-real.php
 *
 * Dentro de wp-env la variable debe entrar al contenedor:
 *
 *   npx @wordpress/env@10.0.0 run cli env VB_ALLOW_UNINSTALL=1 \
 *     wp --user=1 eval-file wp-content/plugins/<slug>/tests/wp/uninstall-real.php
 *
 * Sin la variable el script llama a WP_CLI::error antes de crear o tocar nada.
 * No restaura datos: el job de CI usa un wp-env desechable.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: VB_ALLOW_UNINSTALL=1 wp eval-file tests/wp/uninstall-real.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}

// Guard obligatorio. Debe ser lo primero que puede detener la ejecucion: no se
// crea ningun dato de prueba antes de esta comprobacion.
if ( '1' !== getenv( 'VB_ALLOW_UNINSTALL' ) ) {
	WP_CLI::error(
		'Bloqueado: este test BORRA todos los datos del plugin. ' .
		'Define VB_ALLOW_UNINSTALL=1 solo en un entorno desechable.'
	);
}

if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! function_exists( 'velocita_builder_uninstall_data' ) ) {
	WP_CLI::error( 'La rutina velocita_builder_uninstall_data() no esta disponible.' );
}
if ( function_exists( 'velocita_builder_keep_data_on_uninstall' ) && velocita_builder_keep_data_on_uninstall() ) {
	WP_CLI::error( 'VELOCITY_KEEP_DATA_ON_UNINSTALL=true impide una desinstalacion real; retiralo para este test.' );
}

$GLOBALS['vb_ur_ok']   = 0;
$GLOBALS['vb_ur_fail'] = array();

/**
 * Comprueba una condicion.
 *
 * @param string $name Nombre.
 * @param bool   $cond Condicion.
 * @param string $info Informacion extra.
 * @return void
 */
function vb_ur_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_ur_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_ur_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/**
 * Indica si una opcion existe realmente (sin confundir false/null).
 *
 * @param string $name Nombre.
 * @return bool
 */
function vb_ur_option_exists( $name ) {
	$sentinel = '__vb_ur_missing__';
	return get_option( $name, $sentinel ) !== $sentinel;
}

/**
 * Comprueba la existencia de una tabla sin cache.
 *
 * @param string $table Nombre completo.
 * @return bool
 */
function vb_ur_table_exists( $table ) {
	global $wpdb;
	return $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) ) === $table;
}

global $wpdb;

$suffix        = strtolower( wp_generate_password( 8, false, false ) );
$option_legacy = 'velocita_test_uninstall_option_' . $suffix;
$option_new    = 'velocity_test_uninstall_option_' . $suffix;
$transient_a   = 'velocita_test_uninstall_transient_' . $suffix;
$transient_b   = 'velocity_test_uninstall_transient_' . $suffix;
$control_opt   = 'vb_uninstall_control_option_' . $suffix;
$control_value = 'control-' . $suffix;
$control_meta  = '_vb_uninstall_control_meta_' . $suffix;
$table         = $wpdb->prefix . 'velocity_test_uninstall_' . $suffix;
$cron_hook     = 'velocita_builder_audit_purge';
$cron_args     = array( 'vb-uninstall-' . $suffix );
$control_cron  = 'vb_uninstall_control_cron_' . $suffix;
$cpt_types     = function_exists( 'velocita_builder_uninstall_post_types' )
	? velocita_builder_uninstall_post_types()
	: array( 'velocita_layout', 'velocita_template', 'velocita_loop_item', 'velocita_global', 'velocita_popup', 'velocita_component' );

$created_posts = array();
$control_post  = 0;
$uploads_root  = '';
$uploads_dir   = '';
$uploads_file  = '';

if ( is_multisite() ) {
	WP_CLI::log( 'AVISO: red multisite; la desinstalacion recorre y borra datos de todos los sitios.' );
}

WP_CLI::log( 'Desinstalacion real: datos de prueba' );

update_option( $option_legacy, 'legacy-' . $suffix, false );
update_option( $option_new, 'new-' . $suffix, false );
set_transient( $transient_a, 'transient-' . $suffix, HOUR_IN_SECONDS );
set_transient( $transient_b, 'transient-' . $suffix, HOUR_IN_SECONDS );

update_option( $control_opt, $control_value, false );
$control_post = wp_insert_post(
	array(
		'post_type'   => 'page',
		'post_status' => 'draft',
		'post_title'  => 'VB uninstall control ' . $suffix,
	),
	true
);
if ( is_wp_error( $control_post ) ) {
	WP_CLI::error( 'No se pudo crear el post de control: ' . $control_post->get_error_message() );
}
update_post_meta( $control_post, $control_meta, 'control-meta-' . $suffix );

foreach ( $cpt_types as $cpt ) {
	$post_id = wp_insert_post(
		array(
			'post_type'   => $cpt,
			'post_status' => 'draft',
			'post_title'  => 'VB uninstall ' . $cpt . ' ' . $suffix,
		),
		true
	);
	if ( is_wp_error( $post_id ) || ! $post_id ) {
		WP_CLI::error( 'No se pudo crear el post de prueba para ' . $cpt . '.' );
	}
	$created_posts[ $cpt ] = (int) $post_id;
	update_post_meta( $post_id, '_velocita_test_uninstall_meta', 'legacy-meta-' . $suffix );
	update_post_meta( $post_id, '_velocity_test_uninstall_meta', 'new-meta-' . $suffix );
}

$wpdb->query( "CREATE TABLE IF NOT EXISTS `{$table}` ( id bigint(20) unsigned NOT NULL AUTO_INCREMENT, PRIMARY KEY (id) )" );

$uploads      = wp_upload_dir();
$uploads_root = trailingslashit( $uploads['basedir'] ) . 'velocita';
if ( ! is_dir( $uploads_root ) ) {
	wp_mkdir_p( $uploads_root );
}
$uploads_dir  = $uploads_root . '/vb-uninstall-real-' . $suffix;
$uploads_file = $uploads_dir . '/probe.txt';
wp_mkdir_p( $uploads_dir );
file_put_contents( $uploads_file, 'probe-' . $suffix );

wp_schedule_single_event( time() + HOUR_IN_SECONDS, $cron_hook, $cron_args );
wp_schedule_single_event( time() + HOUR_IN_SECONDS, $control_cron, array( 'control-' . $suffix ) );

WP_CLI::log( 'Desinstalacion real: comprobacion previa' );
vb_ur_t( 'opcion velocita_* creada', vb_ur_option_exists( $option_legacy ) );
vb_ur_t( 'opcion velocity_* creada', vb_ur_option_exists( $option_new ) );
vb_ur_t( 'transient velocita_* creado', false !== get_transient( $transient_a ) );
vb_ur_t( 'transient velocity_* creado', false !== get_transient( $transient_b ) );
vb_ur_t( 'post de control creado', $control_post > 0 && 'page' === get_post_type( $control_post ) );
vb_ur_t( 'opcion de control creada', vb_ur_option_exists( $control_opt ) );
vb_ur_t( 'un post por CPT', count( $created_posts ) === count( $cpt_types ), implode( ',', array_keys( $created_posts ) ) );

$all_meta_ok = true;
foreach ( $created_posts as $post_id ) {
	if ( 'legacy-meta-' . $suffix !== get_post_meta( $post_id, '_velocita_test_uninstall_meta', true )
		|| 'new-meta-' . $suffix !== get_post_meta( $post_id, '_velocity_test_uninstall_meta', true ) ) {
		$all_meta_ok = false;
	}
}
vb_ur_t( 'meta legacy y nueva creadas', $all_meta_ok );
vb_ur_t( 'tabla de prueba creada', vb_ur_table_exists( $table ), $table );
vb_ur_t( 'directorio de prueba creado', is_dir( $uploads_dir ) && file_exists( $uploads_file ) );
vb_ur_t( 'cron propio programado', false !== wp_next_scheduled( $cron_hook, $cron_args ) );
vb_ur_t( 'cron ajeno programado', false !== wp_next_scheduled( $control_cron, array( 'control-' . $suffix ) ) );

WP_CLI::log( 'Desinstalacion real: borrado' );
$counts = velocita_builder_uninstall_data( false );

vb_ur_t( 'ejecutado sin dry-run', empty( $counts['dry_run'] ) );
vb_ur_t( 'no omitido por KEEP_DATA', empty( $counts['skipped'] ) );
vb_ur_t( 'al menos un sitio procesado', (int) $counts['sites'] >= 1 );
vb_ur_t( 'posts contados', (int) $counts['posts'] >= count( $created_posts ), (string) $counts['posts'] );
vb_ur_t( 'tabla de prueba inventariada', in_array( $table, (array) $counts['table_names'], true ) );

WP_CLI::log( 'Desinstalacion real: verificacion' );
vb_ur_t( 'opcion velocita_* eliminada', ! vb_ur_option_exists( $option_legacy ) );
vb_ur_t( 'opcion velocity_* eliminada', ! vb_ur_option_exists( $option_new ) );
vb_ur_t( 'transient velocita_* eliminado', false === get_transient( $transient_a ) );
vb_ur_t( 'transient velocity_* eliminado', false === get_transient( $transient_b ) );

$posts_gone = true;
$meta_gone  = true;
foreach ( $created_posts as $post_id ) {
	if ( get_post( $post_id ) ) {
		$posts_gone = false;
	}
	if ( '' !== (string) get_post_meta( $post_id, '_velocita_test_uninstall_meta', true ) ) {
		$meta_gone = false;
	}
}
vb_ur_t( 'posts de CPT eliminados', $posts_gone );
vb_ur_t( 'meta legacy eliminada', $meta_gone );
vb_ur_t( 'tabla de prueba eliminada', ! vb_ur_table_exists( $table ) );
vb_ur_t( 'directorio uploads eliminado', ! is_dir( $uploads_dir ) && ! file_exists( $uploads_file ) );
vb_ur_t( 'cron propio eliminado', false === wp_next_scheduled( $cron_hook, $cron_args ) );

$control_post_ok = $control_post > 0 && 'page' === get_post_type( $control_post );
vb_ur_t( 'post de control conservado', $control_post_ok );
vb_ur_t( 'meta de control conservada', $control_post_ok && 'control-meta-' . $suffix === get_post_meta( $control_post, $control_meta, true ) );
vb_ur_t( 'opcion de control conservada', vb_ur_option_exists( $control_opt ) && $control_value === get_option( $control_opt ) );
vb_ur_t( 'cron ajeno conservado', false !== wp_next_scheduled( $control_cron, array( 'control-' . $suffix ) ) );

$fail = count( $GLOBALS['vb_ur_fail'] );
WP_CLI::log( '' );
WP_CLI::log( sprintf( 'Desinstalacion real: %d ok, %d fallos.', $GLOBALS['vb_ur_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::error( 'Fallos: ' . implode( ', ', $GLOBALS['vb_ur_fail'] ) );
}
WP_CLI::success( 'Desinstalacion real completada (entorno desechable).' );
