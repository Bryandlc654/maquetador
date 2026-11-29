<?php
/**
 * Tests de integracion de la Etapa 2B (landing pages) en un WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/landing.php --user=<id-admin>
 *
 * Comprueba la MECANICA de Page Settings, no el tema: persistencia de
 * layout/hide_title via save_page, body classes, filtro the_title y
 * template_include para canvas / full_width / default. El tema puede no
 * imprimir H1; por eso se prueba el filtro y la plantilla, no el HTML final.
 * Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/landing.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Landing_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_Landing_Die(); }; } );

$GLOBALS['vb_lnd_ok']      = 0;
$GLOBALS['vb_lnd_fail']    = array();
$GLOBALS['vb_lnd_created'] = array();
$GLOBALS['vb_lnd_permissions_touched'] = false;
$GLOBALS['vb_lnd_permissions_backup']  = null;
$admin_id      = get_current_user_id();
$author_id     = 0;
$query_backup  = array( $GLOBALS['wp_query'] ?? null, $GLOBALS['wp_the_query'] ?? null );

function vb_lnd_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_lnd_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_lnd_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}
/** Llama a un handler AJAX con $_POST como lo deja WordPress (con barras). */
function vb_lnd_ajax( $fn, array $post, $nonce_action = 'velocita_builder_action', $nonce_field = 'nonce' ) {
	$_POST = $_REQUEST = wp_slash( array_merge( array( $nonce_field => wp_create_nonce( $nonce_action ) ), $post ) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Landing_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}
function vb_lnd_fixture( $type, $status, $title, $elements ) {
	$id = wp_insert_post( array( 'post_type' => $type, 'post_status' => $status, 'post_title' => $title ) );
	if ( is_wp_error( $id ) || ! $id ) {
		throw new Exception( 'No se pudo crear el fixture ' . $type . ': ' . ( is_wp_error( $id ) ? $id->get_error_message() : 'id 0' ) );
	}
	update_post_meta( $id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	$GLOBALS['vb_lnd_created'][] = $id;
	return $id;
}
function vb_lnd_reset_auth_limits() {
	foreach ( array( 'save_page', 'autosave', 'rest_autosave' ) as $action ) {
		delete_transient( 'velocita_rl_' . $action . '_' . get_current_user_id() );
	}
}
/**
 * Monta una consulta principal falsa con la pagina como objeto consultado.
 * Restaura $wp_query/$wp_the_query al salir, incluso si el callback falla.
 */
function vb_lnd_with_page( $id, callable $fn ) {
	$post = get_post( $id );
	if ( ! $post instanceof WP_Post ) {
		throw new Exception( 'No existe la pagina ' . $id );
	}
	$backup_query     = $GLOBALS['wp_query'] ?? null;
	$backup_the_query = $GLOBALS['wp_the_query'] ?? null;

	$query                    = new WP_Query();
	$query->queried_object    = $post;
	$query->queried_object_id = (int) $id;
	$query->is_page           = true;
	$query->is_singular       = true;
	$query->in_the_loop       = true;

	$GLOBALS['wp_query']     = $query;
	$GLOBALS['wp_the_query'] = $query;

	try {
		return $fn();
	} finally {
		$GLOBALS['wp_query']     = $backup_query;
		$GLOBALS['wp_the_query'] = $backup_the_query;
	}
}
function vb_lnd_body_classes( $id ) {
	return vb_lnd_with_page( $id, function () {
		return velocita_builder_page_settings_body_class( array() );
	} );
}
function vb_lnd_filtered_title( $id ) {
	return vb_lnd_with_page( $id, function () use ( $id ) {
		return apply_filters( 'the_title', 'Titulo', $id );
	} );
}
function vb_lnd_template_for( $id, $incoming = 'theme.php' ) {
	return vb_lnd_with_page( $id, function () use ( $incoming ) {
		return velocita_builder_override_template( $incoming );
	} );
}
function vb_lnd_save( $pid, $elements, $layout, $hide ) {
	vb_lnd_reset_auth_limits();
	return vb_lnd_ajax( 'velocita_builder_ajax_save_page', array(
		'post_id'     => (string) $pid,
		'title'       => 'VB LANDING TEST',
		'status'      => 'draft',
		'page_layout' => $layout,
		'hide_title'  => $hide ? '1' : '0',
		'elements'    => wp_json_encode( $elements ),
	) );
}

try {
	$initial = array(
		array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Landing' ), 'style' => array() ),
	);
	$pid = vb_lnd_fixture( 'page', 'draft', 'VB LANDING TEST', $initial );

	WP_CLI::log( 'Layout canvas + hide_title' );
	$r = vb_lnd_save( $pid, $initial, 'canvas', true );
	vb_lnd_t( 'save_page canvas responde success', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_lnd_t( 'meta layout canvas persistido', 'canvas' === get_post_meta( $pid, '_velocita_page_layout', true ) );
	vb_lnd_t( 'meta hide_title=1 persistido', '1' === get_post_meta( $pid, '_velocita_hide_title', true ) );

	$classes = vb_lnd_body_classes( $pid );
	vb_lnd_t( 'body class canvas', in_array( 'velocita-layout-canvas', $classes, true ), implode( ' ', $classes ) );
	vb_lnd_t( 'body class hide-title presente', in_array( 'velocita-hide-title', $classes, true ), implode( ' ', $classes ) );
	$title = vb_lnd_filtered_title( $pid );
	vb_lnd_t( 'the_title vacio con hide_title=1', '' === $title, var_export( $title, true ) );
	$tpl = vb_lnd_template_for( $pid );
	vb_lnd_t( 'canvas usa template-velocita.php', VELOCITA_BUILDER_DIR . 'template-velocita.php' === $tpl, $tpl );

	WP_CLI::log( 'Layout full_width sin hide_title' );
	$r = vb_lnd_save( $pid, $initial, 'full_width', false );
	vb_lnd_t( 'save_page full_width responde success', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_lnd_t( 'meta layout full_width persistido', 'full_width' === get_post_meta( $pid, '_velocita_page_layout', true ) );
	$hide_meta = get_post_meta( $pid, '_velocita_hide_title', true );
	vb_lnd_t( 'meta hide_title borrado', '' === $hide_meta, var_export( $hide_meta, true ) );

	$classes = vb_lnd_body_classes( $pid );
	vb_lnd_t( 'body class full_width', in_array( 'velocita-layout-full_width', $classes, true ), implode( ' ', $classes ) );
	vb_lnd_t( 'body class sin hide-title', ! in_array( 'velocita-hide-title', $classes, true ), implode( ' ', $classes ) );
	$title = vb_lnd_filtered_title( $pid );
	vb_lnd_t( 'the_title visible con hide_title=0', 'Titulo' === $title, var_export( $title, true ) );
	$tpl = vb_lnd_template_for( $pid );
	vb_lnd_t( 'full_width usa template-velocita-page-full.php', VELOCITA_BUILDER_DIR . 'template-velocita-page-full.php' === $tpl, $tpl );

	WP_CLI::log( 'Layout invalido -> default' );
	$r = vb_lnd_save( $pid, $initial, 'grid', false );
	vb_lnd_t( 'save_page layout invalido responde success', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_lnd_t( 'layout invalido normalizado a default', 'default' === get_post_meta( $pid, '_velocita_page_layout', true ) );

	$classes = vb_lnd_body_classes( $pid );
	vb_lnd_t( 'body class default', in_array( 'velocita-layout-default', $classes, true ), implode( ' ', $classes ) );
	vb_lnd_t( 'default sin hide-title', ! in_array( 'velocita-hide-title', $classes, true ), implode( ' ', $classes ) );
	$title = vb_lnd_filtered_title( $pid );
	vb_lnd_t( 'the_title visible en default', 'Titulo' === $title, var_export( $title, true ) );

	$tpl = vb_lnd_template_for( $pid, 'theme.php' );
	$default_ok = ( 'theme.php' === $tpl )
		|| ( VELOCITA_BUILDER_DIR . 'template-velocita-full.php' === $tpl )
		|| ( VELOCITA_BUILDER_DIR . 'template-velocita.php' === $tpl );
	vb_lnd_t( 'default conserva el template (o wrapper del Theme Builder)', $default_ok, $tpl );
	if ( 'theme.php' !== $tpl ) {
		WP_CLI::log( '  info Theme Builder activo: default -> ' . $tpl );
	}

	WP_CLI::log( 'Permisos: autor sin edit_post' );
	$author_id = wp_insert_user( array(
		'user_login' => 'vb_landing_author_' . wp_generate_password( 12, false, false ),
		'user_pass'  => wp_generate_password( 20, false ),
		'user_email' => 'vb-landing-' . wp_generate_password( 12, false, false ) . '@example.test',
		'role'       => 'author',
	) );
	if ( is_wp_error( $author_id ) ) {
		throw new Exception( 'No se pudo crear el usuario autor: ' . $author_id->get_error_message() );
	}

	$layout_before = get_post_meta( $pid, '_velocita_page_layout', true );
	$hide_before   = get_post_meta( $pid, '_velocita_hide_title', true );

	$permissions_backup = $GLOBALS['velocita_role_permissions_cache'] ?? null;
	$GLOBALS['vb_lnd_permissions_backup']  = $permissions_backup;
	$GLOBALS['vb_lnd_permissions_touched'] = true;
	$GLOBALS['velocita_role_permissions_cache'] = array(
		'author' => array(
			'builder'   => true,
			'design'    => false,
			'advanced'  => false,
			'code'      => false,
			'templates' => false,
			'export'    => false,
			'import'    => false,
		),
	);

	wp_set_current_user( $author_id );
	vb_lnd_reset_auth_limits();
	$r = vb_lnd_ajax( 'velocita_builder_ajax_save_page', array(
		'post_id'     => (string) $pid,
		'title'       => 'VB LANDING TEST',
		'status'      => 'draft',
		'page_layout' => 'canvas',
		'hide_title'  => '1',
		'elements'    => wp_json_encode( $initial ),
	) );
	wp_set_current_user( $admin_id );
	if ( null === $permissions_backup ) {
		unset( $GLOBALS['velocita_role_permissions_cache'] );
	} else {
		$GLOBALS['velocita_role_permissions_cache'] = $permissions_backup;
	}
	$GLOBALS['vb_lnd_permissions_touched'] = false;

	vb_lnd_t( 'autor sin edit_post no guarda ajustes', empty( $r['success'] ), wp_json_encode( $r ) );
	vb_lnd_t( 'autor no cambia layout', get_post_meta( $pid, '_velocita_page_layout', true ) === $layout_before );
	vb_lnd_t( 'autor no cambia hide_title', get_post_meta( $pid, '_velocita_hide_title', true ) === $hide_before );
} catch ( Throwable $e ) {
	$GLOBALS['vb_lnd_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );
	$GLOBALS['wp_query']     = $query_backup[0];
	$GLOBALS['wp_the_query'] = $query_backup[1];

	if ( $GLOBALS['vb_lnd_permissions_touched'] ) {
		$backup = $GLOBALS['vb_lnd_permissions_backup'];
		if ( null === $backup ) {
			unset( $GLOBALS['velocita_role_permissions_cache'] );
		} else {
			$GLOBALS['velocita_role_permissions_cache'] = $backup;
		}
	}

	foreach ( array_unique( $GLOBALS['vb_lnd_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $rv ) {
			wp_delete_post_revision( $rv->ID );
		}
		wp_delete_post( $id, true );
	}

	if ( $author_id > 0 && ! is_wp_error( $author_id ) ) {
		if ( ! function_exists( 'wp_delete_user' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		wp_delete_user( $author_id );
	}

	global $wpdb;
	$ids = array_values( array_unique( array_map( 'intval', $GLOBALS['vb_lnd_created'] ) ) );
	if ( $ids ) {
		$audit_table = velocita_builder_audit_table();
		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $audit_table ) ) ) === $audit_table ) {
			$placeholders = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
			$wpdb->query( $wpdb->prepare( "DELETE FROM {$audit_table} WHERE post_id IN ({$placeholders})", $ids ) );
		}
	}

	foreach ( array( 'save_page', 'autosave', 'rest_autosave' ) as $action ) {
		delete_transient( 'velocita_rl_' . $action . '_' . $admin_id );
		if ( $author_id > 0 && ! is_wp_error( $author_id ) ) {
			delete_transient( 'velocita_rl_' . $action . '_' . $author_id );
		}
	}

	WP_CLI::log( sprintf(
		'Limpieza: %d posts temporales, %d usuario temporal y auditoria de la prueba',
		count( array_unique( $GLOBALS['vb_lnd_created'] ) ),
		( $author_id > 0 && ! is_wp_error( $author_id ) ) ? 1 : 0
	) );
}

$fail = count( $GLOBALS['vb_lnd_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_lnd_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
