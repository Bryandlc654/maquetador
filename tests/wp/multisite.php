<?php
/**
 * Tests de integracion multisite + RTL (P2-05) y 2.5 en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas multisite con el plugin activo en red:
 *   wp plugin activate <slug> --network
 *   wp eval-file tests/wp/multisite.php --user=<id-admin>
 *
 * Cubre: hooks/RTL, activacion en red, creacion de un subsitio, tabla de rate
 * limits y opciones/indice aislados por sitio, y desinstalacion en dry-run
 * recorriendo toda la red sin borrar datos. El subsitio creado se elimina al
 * final; si la red ya tiene otros sitios se usa uno existente como fallback.
 * Si no hay multisite, las pruebas de aislamiento se omiten limpiamente
 * (exit 0); las comprobaciones de hooks/RTL siempre corren.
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

$GLOBALS['vb_ms_ok']            = 0;
$GLOBALS['vb_ms_fail']          = array();
$GLOBALS['vb_ms_warnings']      = array();
$GLOBALS['vb_ms_notes']         = array();
$GLOBALS['vb_ms_created_site']  = 0;

/**
 * Existencia real de una tabla para el blog actual (sin cache estatica).
 *
 * @param string $table Nombre completo.
 * @return bool
 */
function vb_ms_table_exists( $table ) {
	global $wpdb;
	return $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) ) === $table;
}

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
$plugin    = plugin_basename( VELOCITY_BUILDER_DIR . 'velocity-builder.php' );
$site_a    = (int) get_current_blog_id();
$site_b    = 0;
$test_key  = 'velocita_ms_test_option';
$unique    = 'vb-' . strtolower( wp_generate_password( 8, false, false ) );
$marker_role = array( 'editor' => array( 'builder' => false ), '__vb_ms' => $unique );
$marker_idx  = array( 'v' => 999, '__vb_ms' => $unique, 'form' => array(), 'loop_grid' => array() );
$action    = 'vb_ms_' . strtolower( wp_generate_password( 8, false, false ) );
$backups   = array();
$audit_blog = 0;
$rl_bucket  = 'vb-ms-rl-' . strtolower( wp_generate_password( 8, false, false ) );
$rl_blog    = 0;
$probe_key  = 'velocita_ms_uninstall_probe';
$probe_post = 0;

set_error_handler( function ( $errno, $errstr, $errfile, $errline ) {
	if ( ! ( error_reporting() & $errno ) ) {
		return false;
	}
	$levels = E_WARNING | E_NOTICE | E_DEPRECATED | E_USER_WARNING | E_USER_NOTICE;
	if ( ( $errno & $levels ) && false !== strpos( $errfile, 'velocity-builder' ) ) {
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
	$editor_src = (string) file_get_contents( VELOCITY_BUILDER_DIR . 'includes/editor/app.php' );
	vb_ms_t( 'config is_rtl', false !== strpos( $editor_src, "'is_rtl'" ) && false !== strpos( $editor_src, 'is_rtl()' ) );
	vb_ms_t( 'contenedor dir/lang', false !== strpos( $editor_src, 'dir="' ) && false !== strpos( $editor_src, 'lang="' ) );
	vb_ms_t( 'enqueue RTL conectado', false !== has_action( 'wp_enqueue_scripts', 'velocita_builder_enqueue_rtl_assets' ) );
	vb_ms_t( 'hoja RTL existe', file_exists( VELOCITY_BUILDER_DIR . 'assets/velocity-rtl.css' ) );
	$rtl_css = file_exists( VELOCITY_BUILDER_DIR . 'assets/velocity-rtl.css' ) ? (string) file_get_contents( VELOCITY_BUILDER_DIR . 'assets/velocity-rtl.css' ) : '';
	vb_ms_t( 'hoja RTL usa [dir=rtl]', false !== strpos( $rtl_css, '[dir="rtl"]' ) );
	$admin_css = file_exists( VELOCITY_BUILDER_DIR . 'assets/admin-ui.css' ) ? (string) file_get_contents( VELOCITY_BUILDER_DIR . 'assets/admin-ui.css' ) : '';
	vb_ms_t( 'admin RTL y propiedades logicas', false !== strpos( $admin_css, ':root[dir="rtl"]' ) && false !== strpos( $admin_css, 'border-inline-start' ) );

	if ( ! is_multisite() ) {
		WP_CLI::log( 'SKIP: no es multisite; se omiten las pruebas de aislamiento.' );
	} else {
		WP_CLI::log( 'Activacion en red' );
		$network_plugins = (array) get_site_option( 'active_sitewide_plugins', array() );
		vb_ms_t( 'plugin activo en toda la red', velocita_builder_is_network_active() );
		vb_ms_t( 'plugin en active_sitewide_plugins', isset( $network_plugins[ $plugin ] ), $plugin );

		WP_CLI::log( 'Creacion de subsitio' );
		$network = function_exists( 'get_network' ) ? get_network() : null;
		if ( $network && function_exists( 'wpmu_create_blog' ) ) {
			$new_slug = 'vb-ms-' . strtolower( wp_generate_password( 6, false, false ) );
			$domain   = $network->domain;
			$path     = trailingslashit( $network->path ) . $new_slug . '/';
			if ( function_exists( 'is_subdomain_install' ) && is_subdomain_install() ) {
				$domain = $new_slug . '.' . $network->domain;
				$path   = '/';
			}
			$new_site = wpmu_create_blog( $domain, $path, 'VB MS ' . $new_slug, $admin_id, array(), (int) $network->id );
			if ( is_wp_error( $new_site ) ) {
				WP_CLI::warning( 'No se pudo crear el subsitio: ' . $new_site->get_error_message() );
			} elseif ( $new_site ) {
				$site_b                        = (int) $new_site;
				$GLOBALS['vb_ms_created_site'] = $site_b;
			}
		}
		vb_ms_t( 'subsitio de prueba creado', $GLOBALS['vb_ms_created_site'] > 0, (string) $GLOBALS['vb_ms_created_site'] );
		vb_ms_t( 'subsitio visible en la red', $GLOBALS['vb_ms_created_site'] > 0 && (bool) get_site( $GLOBALS['vb_ms_created_site'] ) );

		if ( ! $site_b ) {
			// Fallback: usar otro sitio existente si la creacion no fue posible.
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

			WP_CLI::log( 'Rate limits por sitio' );
			$rl_a = vb_ms_blog( $site_a, 'velocita_builder_rate_limits_table' );
			$rl_b = vb_ms_blog( $site_b, 'velocita_builder_rate_limits_table' );
			vb_ms_t( 'tabla rate limit con prefijo por sitio', $rl_a === $prefix_a . 'velocity_rate_limits' && $rl_b === $prefix_b . 'velocity_rate_limits', $rl_a . ' / ' . $rl_b );
			$rl_exists_a = $rl_a && vb_ms_blog( $site_a, function () use ( $rl_a ) { return vb_ms_table_exists( $rl_a ); } );
			$rl_exists_b = $rl_b && vb_ms_blog( $site_b, function () use ( $rl_b ) { return vb_ms_table_exists( $rl_b ); } );
			vb_ms_t( 'cada sitio tiene su tabla rate limit', $rl_exists_a && $rl_exists_b, ( $rl_exists_a ? 'a:si' : 'a:no' ) . ' ' . ( $rl_exists_b ? 'b:si' : 'b:no' ) );

			$rl_blog  = $site_b;
			$inserted = vb_ms_blog( $site_b, function () use ( $rl_bucket ) {
				global $wpdb;
				return $wpdb->insert(
					velocita_builder_rate_limits_table(),
					array(
						'bucket'  => $rl_bucket,
						'count'   => 1,
						'expires' => gmdate( 'Y-m-d H:i:s', time() + 60 ),
					),
					array( '%s', '%d', '%s' )
				);
			} );
			$rl_count_b = vb_ms_blog( $site_b, function () use ( $rl_bucket ) {
				global $wpdb;
				return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . velocita_builder_rate_limits_table() . ' WHERE bucket = %s', $rl_bucket ) );
			} );
			$rl_count_a = vb_ms_blog( $site_a, function () use ( $rl_bucket ) {
				global $wpdb;
				return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . velocita_builder_rate_limits_table() . ' WHERE bucket = %s', $rl_bucket ) );
			} );
			vb_ms_t( 'contadores rate limit aislados', 1 === (int) $inserted && 1 === $rl_count_b && 0 === $rl_count_a, "b={$rl_count_b} a={$rl_count_a}" );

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

			$backups['idx_a'] = vb_ms_option_backup( $site_a, VELOCITY_ELEMENT_INDEX_OPTION );
			$backups['idx_b'] = vb_ms_option_backup( $site_b, VELOCITY_ELEMENT_INDEX_OPTION );
			vb_ms_blog( $site_b, function () use ( $marker_idx ) { update_option( VELOCITY_ELEMENT_INDEX_OPTION, $marker_idx, false ); } );
			$idx_a = vb_ms_blog( $site_a, function () { return get_option( VELOCITY_ELEMENT_INDEX_OPTION, array() ); } );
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

			WP_CLI::log( 'Desinstalacion en red (solo dry-run)' );
			$backups['probe_a'] = vb_ms_option_backup( $site_a, $probe_key );
			$backups['probe_b'] = vb_ms_option_backup( $site_b, $probe_key );
			vb_ms_blog( $site_a, function () use ( $probe_key, $unique ) { update_option( $probe_key, $unique, false ); } );
			vb_ms_blog( $site_b, function () use ( $probe_key, $unique ) { update_option( $probe_key, $unique, false ); } );
			$probe_post = vb_ms_blog( $site_b, function () use ( $unique ) {
				return wp_insert_post(
					array(
						'post_type'   => 'velocita_layout',
						'post_status' => 'draft',
						'post_title'  => 'VB MS uninstall probe ' . $unique,
					),
					true
				);
			} );
			if ( is_wp_error( $probe_post ) ) {
				$probe_post = 0;
			}

			$net_counts = velocita_builder_uninstall_data( true );
			vb_ms_t( 'dry_run marcado', ! empty( $net_counts['dry_run'] ) );
			vb_ms_t( 'recorre al menos 2 sitios', (int) $net_counts['sites'] >= 2, (string) $net_counts['sites'] );
			vb_ms_t( 'cuenta opciones de prueba', (int) $net_counts['options'] >= 2, (string) $net_counts['options'] );
			vb_ms_t( 'dry-run conserva opcion en A', vb_ms_blog( $site_a, function () use ( $probe_key, $unique ) { return $unique === get_option( $probe_key, null ); } ) );
			vb_ms_t( 'dry-run conserva opcion en B', vb_ms_blog( $site_b, function () use ( $probe_key, $unique ) { return $unique === get_option( $probe_key, null ); } ) );
			vb_ms_t( 'dry-run conserva post del plugin', $probe_post > 0 && (bool) vb_ms_blog( $site_b, function () use ( $probe_post ) { return get_post( $probe_post ); } ) );
			vb_ms_t( 'dry-run conserva tabla rate limit', $rl_b && vb_ms_blog( $site_b, function () use ( $rl_b ) { return vb_ms_table_exists( $rl_b ); } ) );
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
		vb_ms_option_restore( $blog_id, VELOCITY_ELEMENT_INDEX_OPTION, $backups[ 'idx_' . ( $blog_id === $site_a ? 'a' : 'b' ) ] ?? null );
		vb_ms_option_restore( $blog_id, $probe_key, $backups[ 'probe_' . ( $blog_id === $site_a ? 'a' : 'b' ) ] ?? null );
	}

	if ( $audit_blog ) {
		vb_ms_blog( $audit_blog, function () use ( $action ) {
			global $wpdb;
			$wpdb->delete( velocita_builder_audit_table(), array( 'action' => $action ), array( '%s' ) );
		} );
	}

	if ( $rl_blog && $rl_bucket ) {
		vb_ms_blog( $rl_blog, function () use ( $rl_bucket ) {
			global $wpdb;
			$wpdb->delete( velocita_builder_rate_limits_table(), array( 'bucket' => $rl_bucket ), array( '%s' ) );
		} );
	}

	if ( $probe_post ) {
		vb_ms_blog( $site_b, function () use ( $probe_post ) {
			wp_delete_post( (int) $probe_post, true );
		} );
	}

	if ( ! empty( $GLOBALS['vb_ms_created_site'] ) ) {
		$created_site = (int) $GLOBALS['vb_ms_created_site'];
		$deleted      = false;
		if ( function_exists( 'wp_delete_site' ) ) {
			$deleted = wp_delete_site( $created_site );
		} elseif ( function_exists( 'wpmu_delete_blog' ) ) {
			$deleted = wpmu_delete_blog( $created_site, true );
		}
		if ( is_wp_error( $deleted ) || false === $deleted ) {
			WP_CLI::warning( 'No se pudo eliminar el subsitio de prueba ' . $created_site . '; el entorno es desechable.' );
		}
	}

	restore_error_handler();
}

$fail = count( $GLOBALS['vb_ms_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_ms_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
