<?php
/**
 * Tests de integracion multisite + RTL (P2-05) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/multisite.php --user=<id-admin>
 *
 * Si no hay multisite o solo existe un sitio, las pruebas de aislamiento se
 * omiten limpiamente (exit 0); las comprobaciones de hooks/RTL siempre corren.
 * Restaura siempre el blog actual y los options que modifica.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/multisite.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_ms_ok']       = 0;
$GLOBALS['vb_ms_fail']     = array();
$GLOBALS['vb_ms_warnings'] = array();
$GLOBALS['vb_ms_notes']    = array();

function vb_ms_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_ms_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_ms_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Ejecuta un callback en otro blog y restaura siempre el original. */
function vb_ms_blog( $blog_id, $callback ) {
	if ( ! switch_to_blog( (int) $blog_id ) ) {
		return null;
	}
	try {
		return call_user_func( $callback );
	} finally {
		restore_current_blog();
	}
}

/** Devuelve [existe, valor] sin ambiguedad con null/false. */
function vb_ms_option_backup( $blog_id, $key ) {
	return vb_ms_blog( $blog_id, function () use ( $key ) {
		$missing = '__vb_ms_missing__';
		$value   = get_option( $key, $missing );
		return array( $value !== $missing, $value );
	} );
}

function vb_ms_option_restore( $blog_id, $key, $backup ) {
	if ( ! is_array( $backup ) ) {
		return;
	}
	vb_ms_blog( $blog_id, function () use ( $key, $backup ) {
		if ( ! empty( $backup[0] ) ) {
			update_option( $key, $backup[1], false );
		} else {
			delete_option( $key );
		}
	} );
}

$admin_id  = get_current_user_id();
$plugin    = plugin_basename( VELOCITA_BUILDER_DIR . 'velocita-builder.php' );
$site_a    = (int) get_current_blog_id();
$site_b    = 0;
$test_key  = 'velocita_ms_test_option';
$unique    = 'vb-' . strtolower( wp_generate_password( 8, false, false ) );
$marker_role = array( 'editor' => array( 'builder' => false ), '__vb_ms' => $unique );
$marker_idx  = array( 'v' => 999, '__vb_ms' => $unique, 'form' => array(), 'loop_grid' => array() );
$action    = 'vb_ms_' . strtolower( wp_generate_password( 8, false, false ) );
$backups   = array();
$audit_blog = 0;

set_error_handler( function ( $errno, $errstr, $errfile, $errline ) {
	if ( ! ( error_reporting() & $errno ) ) {
		return false;
	}
	$levels = E_WARNING | E_NOTICE | E_DEPRECATED | E_USER_WARNING | E_USER_NOTICE;
	if ( ( $errno & $levels ) && false !== strpos( $errfile, 'velocita-builder' ) ) {
		$GLOBALS['vb_ms_warnings'][] = basename( $errfile ) . ':' . $errline . ' ' . $errstr;
		return true;
	}
	return false;
} );

try {
	WP_CLI::log( 'Activacion, hooks y RTL' );
	vb_ms_t( 'activation hook registrado', false !== has_action( 'activate_' . $plugin ) );
	vb_ms_t( 'deactivation hook registrado', false !== has_action( 'deactivate_' . $plugin ) );
	vb_ms_t( 'wp_initialize_site conectado', false !== has_action( 'wp_initialize_site', 'velocita_builder_initialize_new_site' ) );
	vb_ms_t( 'switch_blog invalida caches', false !== has_action( 'switch_blog', 'velocita_builder_reset_site_caches' ) );
	vb_ms_t( 'flush rewrite por sitio', false !== has_action( 'init', 'velocita_builder_maybe_flush_rewrite_rules' ) );
	vb_ms_t( 'direccion del editor', velocita_builder_editor_direction() === ( is_rtl() ? 'rtl' : 'ltr' ) );
	$editor_src = (string) file_get_contents( VELOCITA_BUILDER_DIR . 'includes/editor/app.php' );
	vb_ms_t( 'config is_rtl', false !== strpos( $editor_src, "'is_rtl'" ) && false !== strpos( $editor_src, 'is_rtl()' ) );
	vb_ms_t( 'contenedor dir/lang', false !== strpos( $editor_src, 'dir="' ) && false !== strpos( $editor_src, 'lang="' ) );
	vb_ms_t( 'enqueue RTL conectado', false !== has_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_rtl_assets' ) );
	vb_ms_t( 'hoja RTL existe', file_exists( VELOCITA_BUILDER_DIR . 'assets/velocita-rtl.css' ) );
	$rtl_css = file_exists( VELOCITA_BUILDER_DIR . 'assets/velocita-rtl.css' ) ? (string) file_get_contents( VELOCITA_BUILDER_DIR . 'assets/velocita-rtl.css' ) : '';
	vb_ms_t( 'hoja RTL usa [dir=rtl]', false !== strpos( $rtl_css, '[dir="rtl"]' ) );
	$admin_css = file_exists( VELOCITA_BUILDER_DIR . 'assets/admin-ui.css' ) ? (string) file_get_contents( VELOCITA_BUILDER_DIR . 'assets/admin-ui.css' ) : '';
	vb_ms_t( 'admin RTL y propiedades logicas', false !== strpos( $admin_css, ':root[dir="rtl"]' ) && false !== strpos( $admin_css, 'border-inline-start' ) );

	if ( ! is_multisite() ) {
		WP_CLI::log( 'SKIP: no es multisite; se omiten las pruebas de aislamiento.' );
	} else {
		$sites = get_sites( array(
			'number'  => 20,
			'orderby' => 'id',
			'order'   => 'ASC',
			'fields'  => 'ids',
		) );
		$ids = array_map( 'intval', (array) $sites );
		foreach ( $ids as $id ) {
			if ( $id !== $site_a ) {
				$site_b = $id;
				break;
			}
		}

		if ( ! $site_b ) {
			WP_CLI::log( 'SKIP: la red necesita al menos 2 sitios; se omiten las pruebas de aislamiento.' );
		} else {
			WP_CLI::log( "Aislamiento entre sitios {$site_a} y {$site_b}" );

			$prefix_a = vb_ms_blog( $site_a, function () { global $wpdb; return $wpdb->prefix; } );
			$prefix_b = vb_ms_blog( $site_b, function () { global $wpdb; return $wpdb->prefix; } );
			$audit_a  = vb_ms_blog( $site_a, 'velocita_builder_audit_table' );
			$audit_b  = vb_ms_blog( $site_b, 'velocita_builder_audit_table' );
			vb_ms_t( 'prefijos por sitio', $prefix_a && $prefix_b && $prefix_a !== $prefix_b );
			vb_ms_t( 'tabla de auditoria con prefijo del sitio', $audit_a === $prefix_a . 'velocita_audit_log' && $audit_b === $prefix_b . 'velocita_audit_log', $audit_a . ' / ' . $audit_b );

			$backups['test_a'] = vb_ms_option_backup( $site_a, $test_key );
			$backups['test_b'] = vb_ms_option_backup( $site_b, $test_key );
			vb_ms_blog( $site_a, function () use ( $test_key, $unique ) { update_option( $test_key, $unique, false ); } );
			$val_b = vb_ms_blog( $site_b, function () use ( $test_key ) { return get_option( $test_key, null ); } );
			vb_ms_t( 'opciones aisladas por sitio', $val_b !== $unique );

			$backups['role_a'] = vb_ms_option_backup( $site_a, 'velocita_role_permissions' );
			$backups['role_b'] = vb_ms_option_backup( $site_b, 'velocita_role_permissions' );
			vb_ms_blog( $site_b, function () use ( $marker_role ) { update_option( 'velocita_role_permissions', $marker_role, false ); } );
			$role_a = vb_ms_blog( $site_a, function () { return get_option( 'velocita_role_permissions', array() ); } );
			vb_ms_t( 'roles/permisos aislados', ! is_array( $role_a ) || ! isset( $role_a['__vb_ms'] ) || $role_a['__vb_ms'] !== $unique );

			$backups['idx_a'] = vb_ms_option_backup( $site_a, VELOCITA_ELEMENT_INDEX_OPTION );
			$backups['idx_b'] = vb_ms_option_backup( $site_b, VELOCITA_ELEMENT_INDEX_OPTION );
			vb_ms_blog( $site_b, function () use ( $marker_idx ) { update_option( VELOCITA_ELEMENT_INDEX_OPTION, $marker_idx, false ); } );
			$idx_a = vb_ms_blog( $site_a, function () { return get_option( VELOCITA_ELEMENT_INDEX_OPTION, array() ); } );
			vb_ms_t( 'indice de elementos aislado', ! is_array( $idx_a ) || ! isset( $idx_a['__vb_ms'] ) || $idx_a['__vb_ms'] !== $unique );

			$audit_blog = $site_b;
			$counts     = vb_ms_blog( $site_b, function () use ( $action ) {
				velocita_builder_maybe_create_audit_table();
				velocita_builder_log_audit( $action, 0, 'multisite test' );
				global $wpdb;
				return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . velocita_builder_audit_table() . ' WHERE action = %s', $action ) );
			} );
			$count_a = vb_ms_blog( $site_a, function () use ( $action ) {
				velocita_builder_maybe_create_audit_table();
				global $wpdb;
				return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . velocita_builder_audit_table() . ' WHERE action = %s', $action ) );
			} );
			vb_ms_t( 'auditoria aislada por sitio', 1 === $counts && 0 === $count_a, "b={$counts} a={$count_a}" );

			$upload_a = vb_ms_blog( $site_a, function () { return wp_upload_dir( null, false, true ); } );
			$upload_b = vb_ms_blog( $site_b, function () { return wp_upload_dir( null, false, true ); } );
			vb_ms_t( 'uploads y CSS por sitio', is_array( $upload_a ) && is_array( $upload_b ) && $upload_a['basedir'] !== $upload_b['basedir'] && $upload_a['baseurl'] !== $upload_b['baseurl'] );
		}
	}

	vb_ms_t( 'sin warnings del plugin', empty( $GLOBALS['vb_ms_warnings'] ), implode( ' | ', array_slice( $GLOBALS['vb_ms_warnings'], 0, 3 ) ) );
} catch ( Throwable $e ) {
	$GLOBALS['vb_ms_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	if ( function_exists( 'ms_is_switched' ) && ms_is_switched() ) {
		restore_current_blog();
	}
	wp_set_current_user( $admin_id );

	foreach ( array( $site_a, $site_b ) as $blog_id ) {
		if ( ! $blog_id ) {
			continue;
		}
		vb_ms_option_restore( $blog_id, $test_key, $backups[ 'test_' . ( $blog_id === $site_a ? 'a' : 'b' ) ] ?? null );
		vb_ms_option_restore( $blog_id, 'velocita_role_permissions', $backups[ 'role_' . ( $blog_id === $site_a ? 'a' : 'b' ) ] ?? null );
		vb_ms_option_restore( $blog_id, VELOCITA_ELEMENT_INDEX_OPTION, $backups[ 'idx_' . ( $blog_id === $site_a ? 'a' : 'b' ) ] ?? null );
	}

	if ( $audit_blog ) {
		vb_ms_blog( $audit_blog, function () use ( $action ) {
			global $wpdb;
			$wpdb->delete( velocita_builder_audit_table(), array( 'action' => $action ), array( '%s' ) );
		} );
	}

	restore_error_handler();
}

$fail = count( $GLOBALS['vb_ms_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_ms_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
