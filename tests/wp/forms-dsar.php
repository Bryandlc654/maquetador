<?php
/**
 * Tests de integracion de exportacion CSV y DSAR de formularios en WordPress.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/forms-dsar.php --user=<id-admin>
 *
 * Cubre: busqueda por email sin distinguir mayusculas, columnas del CSV,
 * exportacion filtrada, borrado por email, borrado de archivos privados y
 * conservacion de archivos publicos antiguos (fuera de velocita-private).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/forms-dsar.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_dsar_ok']      = 0;
$GLOBALS['vb_dsar_fail']    = array();
$GLOBALS['vb_dsar_rows']    = array();
$GLOBALS['vb_dsar_files']   = array();
$GLOBALS['vb_dsar_dirs']    = array();

function vb_dsar_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_dsar_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_dsar_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

// Los handlers admin_post terminan en wp_die/exit. Se intercepta wp_die para
// comprobar nonce y capability sin terminar el proceso.
class VB_DSAR_Die extends Exception {}
$GLOBALS['vb_dsar_die_handler'] = function () {
	throw new VB_DSAR_Die();
};
$GLOBALS['vb_dsar_die_filter'] = function () {
	return $GLOBALS['vb_dsar_die_handler'];
};
add_filter( 'wp_die_handler', $GLOBALS['vb_dsar_die_filter'] );
add_filter( 'wp_die_cli_handler', $GLOBALS['vb_dsar_die_filter'] );
add_filter( 'wp_die_ajax_handler', $GLOBALS['vb_dsar_die_filter'] );

global $wpdb;
$admin_id = get_current_user_id();
$table    = velocita_builder_submissions_table();
$page     = 0;
$token    = strtolower( wp_generate_password( 8, false, false ) );
$email_a  = 'dsar.' . $token . '@example.com';
$email_b  = 'otro.' . $token . '@example.com';

try {
	velocita_builder_maybe_create_submissions_table();

	$page = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB DSAR ' . $token,
		'post_name'   => 'vb-dsar-' . $token,
	) );
	if ( ! $page || is_wp_error( $page ) ) {
		throw new Exception( 'No se pudo crear la pagina de prueba.' );
	}

	$id1 = velocita_builder_insert_submission(
		'form-dsar',
		$page,
		'Formulario DSAR',
		array( 'values' => array( 'Email' => $email_a, 'Mensaje' => 'Hola' ) ),
		array(),
		$email_a
	);
	// Mismo email con distinta capitalizacion: la busqueda debe encontrarlo.
	$id2 = velocita_builder_insert_submission(
		'form-dsar',
		$page,
		'Formulario DSAR',
		array( 'values' => array( 'Email' => $email_a ) ),
		array(),
		strtoupper( $email_a )
	);
	$id3 = velocita_builder_insert_submission(
		'form-dsar',
		$page,
		'Formulario DSAR',
		array( 'values' => array( 'Email' => $email_b ) ),
		array(),
		$email_b
	);
	foreach ( array( $id1, $id2, $id3 ) as $row_id ) {
		if ( $row_id > 0 ) {
			$GLOBALS['vb_dsar_rows'][] = $row_id;
		}
	}
	vb_dsar_t( 'envios de prueba insertados', $id1 > 0 && $id2 > 0 && $id3 > 0 );

	$rows_a = velocita_builder_submissions_by_email( $email_a );
	vb_dsar_t( 'busqueda por email sin distinguir mayusculas', 2 === count( $rows_a ), 'encontrados ' . count( $rows_a ) );
	vb_dsar_t( 'busqueda no mezcla otros emails', 1 === count( velocita_builder_submissions_by_email( $email_b ) ) );
	vb_dsar_t( 'email invalido no devuelve filas', 0 === count( velocita_builder_submissions_by_email( 'no-es-email' ) ) );

	$csv = velocita_builder_submission_csv_row( $rows_a[0] );
	vb_dsar_t( 'fila CSV con 8 columnas', 8 === count( $csv ), wp_json_encode( array_keys( $csv ) ) );
	vb_dsar_t( 'columna id correcta', (int) $rows_a[0]->id === (int) $csv[0] );
	vb_dsar_t( 'columna pagina incluye el ID', 0 === strpos( (string) $csv[2], '#' . $page ) );
	vb_dsar_t( 'columna valores es JSON valido', is_array( json_decode( (string) $csv[7], true ) ), (string) $csv[7] );

	ob_start();
	$exported = velocita_builder_stream_submissions_csv( $email_a );
	$output   = (string) ob_get_clean();
	vb_dsar_t( 'exportacion filtrada devuelve true', true === $exported );
	vb_dsar_t( 'CSV incluye cabecera', false !== strpos( $output, 'id,formulario,pagina,email,fecha,ip,user_agent,valores' ) );
	vb_dsar_t( 'CSV incluye el email solicitado', false !== strpos( $output, $email_a ) );
	vb_dsar_t( 'CSV excluye otros emails', false === strpos( $output, $email_b ) );

	// Archivos: uno privado (borrable) y uno publico antiguo (intocable).
	$uploads  = wp_upload_dir( null, false );
	$basedir  = trailingslashit( $uploads['basedir'] );
	$baseurl  = trailingslashit( $uploads['baseurl'] );

	$private_rel = 'velocita-private/forms/dsar-' . $token;
	$private_dir = $basedir . $private_rel;
	wp_mkdir_p( $private_dir );
	$private_abs = $private_dir . '/privado.txt';
	file_put_contents( $private_abs, 'privado' );
	$GLOBALS['vb_dsar_files'][] = $private_abs;
	$GLOBALS['vb_dsar_dirs'][]  = $private_dir;

	$public_rel = 'dsar-public-' . $token;
	$public_dir = $basedir . $public_rel;
	wp_mkdir_p( $public_dir );
	$public_abs = $public_dir . '/publico.txt';
	file_put_contents( $public_abs, 'publico' );
	$GLOBALS['vb_dsar_files'][] = $public_abs;
	$GLOBALS['vb_dsar_dirs'][]  = $public_dir;

	$id4 = velocita_builder_insert_submission(
		'form-dsar',
		$page,
		'Formulario DSAR',
		array( 'values' => array( 'Email' => $email_a, 'Adjunto' => 'privado.txt (adjunto)' ) ),
		array(
			'adjunto' => array(
				'path' => $private_rel . '/privado.txt',
				'name' => 'privado.txt',
			),
			'antiguo' => $baseurl . $public_rel . '/publico.txt',
		),
		$email_a
	);
	if ( $id4 > 0 ) {
		$GLOBALS['vb_dsar_rows'][] = $id4;
	}
	vb_dsar_t( 'envio con archivos insertado', $id4 > 0 );
	vb_dsar_t( 'archivo privado existe antes del borrado', is_file( $private_abs ) );

	$deleted = velocita_builder_delete_submissions_by_email( $email_a );
	vb_dsar_t( 'borrado por email elimina sus filas', $deleted >= 3, 'borrados ' . $deleted );
	vb_dsar_t( 'ya no quedan envios de ese email', 0 === count( velocita_builder_submissions_by_email( $email_a ) ) );
	vb_dsar_t( 'archivo privado eliminado', ! is_file( $private_abs ) );
	vb_dsar_t( 'archivo publico antiguo intacto', is_file( $public_abs ) );
	vb_dsar_t( 'otros emails conservan sus envios', 1 === count( velocita_builder_submissions_by_email( $email_b ) ) );
	vb_dsar_t( 'email invalido no borra nada', 0 === velocita_builder_delete_submissions_by_email( 'no-es-email' ) );

	// Seguridad de los handlers admin-post.
	$deny_manage = function ( $caps, $cap ) {
		if ( 'manage_options' === $cap ) {
			$caps[] = 'do_not_allow';
		}
		return $caps;
	};
	add_filter( 'map_meta_cap', $deny_manage, 10, 2 );
	$_REQUEST = array(
		'_wpnonce' => wp_create_nonce( 'velocita_export_submissions' ),
		'email'    => $email_a,
	);
	$denied = false;
	try {
		velocita_builder_handle_export_submissions();
	} catch ( VB_DSAR_Die $e ) {
		$denied = true;
	}
	remove_filter( 'map_meta_cap', $deny_manage, 10 );
	vb_dsar_t( 'export rechaza sin manage_options', $denied );

	$_REQUEST = array(
		'_wpnonce' => 'nonce-invalido',
		'email'    => $email_a,
	);
	$bad_nonce = false;
	try {
		velocita_builder_handle_export_submissions();
	} catch ( VB_DSAR_Die $e ) {
		$bad_nonce = true;
	}
	vb_dsar_t( 'export rechaza nonce invalido', $bad_nonce );

	$_SERVER['REQUEST_METHOD'] = 'POST';
	$_POST = array(
		'_wpnonce'         => 'nonce-invalido',
		'email'            => $email_a,
		'velocita_confirm' => '1',
	);
	$bad_delete_nonce = false;
	try {
		velocita_builder_handle_delete_submissions_email();
	} catch ( VB_DSAR_Die $e ) {
		$bad_delete_nonce = true;
	}
	vb_dsar_t( 'borrado rechaza nonce invalido', $bad_delete_nonce );

	vb_dsar_t( 'admin_post de exportacion registrado', false !== has_action( 'admin_post_velocita_export_submissions' ) );
	vb_dsar_t( 'admin_post de borrado DSAR registrado', false !== has_action( 'admin_post_velocita_delete_submissions_email' ) );

} catch ( Throwable $e ) {
	$GLOBALS['vb_dsar_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	foreach ( array_unique( $GLOBALS['vb_dsar_rows'] ) as $row_id ) {
		$wpdb->delete( $table, array( 'id' => (int) $row_id ), array( '%d' ) );
	}
	foreach ( array_unique( $GLOBALS['vb_dsar_files'] ) as $file ) {
		if ( is_file( $file ) ) {
			@unlink( $file );
		}
	}
	foreach ( array_reverse( array_unique( $GLOBALS['vb_dsar_dirs'] ) ) as $dir ) {
		if ( is_dir( $dir ) ) {
			@rmdir( $dir );
		}
	}
	// Limpia cualquier fila restante del email de prueba.
	velocita_builder_delete_submissions_by_email( $email_a );
	if ( $page > 0 ) {
		wp_delete_post( $page, true );
	}
	remove_filter( 'wp_die_handler', $GLOBALS['vb_dsar_die_filter'] );
	remove_filter( 'wp_die_cli_handler', $GLOBALS['vb_dsar_die_filter'] );
	remove_filter( 'wp_die_ajax_handler', $GLOBALS['vb_dsar_die_filter'] );
	$_REQUEST = array();
	$_POST    = array();
	wp_set_current_user( $admin_id );
}

$fail = count( $GLOBALS['vb_dsar_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_dsar_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
