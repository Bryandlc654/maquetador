<?php
/**
 * Velocity Builder - features/site-health
 *
 * Tests de Site Health para la carpeta privada de archivos de formularios
 * (uploads/velocita-private). En Apache el .htaccess bloquea el acceso
 * directo; en Nginx se ignora, por lo que hay que avisar y recomendar una
 * regla de servidor (los archivos solo deberian servirse por PHP desde el
 * admin, con capability y nonce).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Ruta absoluta de la carpeta privada de subidas. */
function velocita_builder_private_uploads_dir() {
	$uploads = wp_upload_dir( null, false );
	return trailingslashit( $uploads['basedir'] ) . 'velocita-private';
}

/**
 * Test 1: en Nginx, .htaccess no protege nada. Si la carpeta privada existe,
 * se marca "recommended" y se explica como bloquearla.
 */
function velocita_builder_site_health_private_uploads_server() {
	$dir      = velocita_builder_private_uploads_dir();
	$exists   = is_dir( $dir );
	$server   = isset( $_SERVER['SERVER_SOFTWARE'] ) ? strtolower( sanitize_text_field( wp_unslash( (string) $_SERVER['SERVER_SOFTWARE'] ) ) ) : '';
	$is_nginx = false !== strpos( $server, 'nginx' );

	$result = array(
		'label'       => __( 'Los archivos de formularios están en una carpeta privada', 'velocity-builder' ),
		'status'      => 'good',
		'badge'       => array(
			'label' => __( 'Seguridad', 'velocity-builder' ),
			'color' => 'blue',
		),
		'description' => '<p>' . esc_html__( 'Velocity guarda los adjuntos de los formularios en uploads/velocita-private y solo los sirve por PHP a administradores autenticados.', 'velocity-builder' ) . '</p>',
		'test'        => 'velocita_private_uploads_server',
	);

	if ( $exists && $is_nginx ) {
		$result['status']      = 'recommended';
		$result['badge']       = array(
			'label' => __( 'Recomendación', 'velocity-builder' ),
			'color' => 'orange',
		);
		$result['description'] = '<p>' . esc_html__( 'Detectado Nginx: el archivo .htaccess de la carpeta privada no se aplica en Nginx, así que los adjuntos podrían descargarse directamente por URL. Añade una regla "location ~ ^/wp-content/uploads/velocita-private/ { deny all; }" (o equivalente) en la configuración del servidor. Los archivos siguen descargándose por PHP desde Envíos de formularios, con permiso y nonce.', 'velocity-builder' ) . '</p>';
		$result['actions']     = '<p><a href="' . esc_url( admin_url( 'admin.php?page=velocity-form-submissions' ) ) . '">' . esc_html__( 'Ver envíos de formularios', 'velocity-builder' ) . '</a></p>';
	}

	return $result;
}

/**
 * Test 2: comprueba que .htaccess e index.php existen en la carpeta privada.
 */
function velocita_builder_site_health_private_uploads_guard_files() {
	$dir      = velocita_builder_private_uploads_dir();
	$exists   = is_dir( $dir );
	$htaccess = $exists && file_exists( $dir . '/.htaccess' );
	$index    = $exists && file_exists( $dir . '/index.php' );
	$ok       = ! $exists || ( $htaccess && $index );

	$result = array(
		'label'       => __( 'La carpeta privada de formularios tiene sus archivos de protección', 'velocity-builder' ),
		'status'      => $ok ? 'good' : 'recommended',
		'badge'       => array(
			'label' => $ok ? __( 'Seguridad', 'velocity-builder' ) : __( 'Recomendación', 'velocity-builder' ),
			'color' => $ok ? 'blue' : 'orange',
		),
		'description' => $ok
			? '<p>' . esc_html__( 'Existen .htaccess (deny from all) e index.php en uploads/velocita-private. En Apache el acceso directo queda bloqueado.', 'velocity-builder' ) . '</p>'
			: '<p>' . esc_html__( 'Falta .htaccess o index.php en uploads/velocita-private. Se recrean al recibir el próximo envío con adjuntos, o puedes crearlos manualmente con un DENY. En Nginx estos archivos no se aplican: revisa la regla del servidor.', 'velocity-builder' ) . '</p>',
		'actions'     => $ok ? '' : '<p><a href="' . esc_url( admin_url( 'admin.php?page=velocity-form-submissions' ) ) . '">' . esc_html__( 'Ver envíos de formularios', 'velocity-builder' ) . '</a></p>',
		'test'        => 'velocita_private_uploads_guard_files',
	);

	return $result;
}

/** Registra los tests en Site Health. */
function velocita_builder_register_site_health_tests( $tests ) {
	$tests['direct']['velocita_private_uploads_server']      = array(
		'label' => __( 'Velocity: protección de archivos privados de formularios', 'velocity-builder' ),
		'test'  => 'velocita_builder_site_health_private_uploads_server',
	);
	$tests['direct']['velocita_private_uploads_guard_files'] = array(
		'label' => __( 'Velocity: archivos de protección de la carpeta privada', 'velocity-builder' ),
		'test'  => 'velocita_builder_site_health_private_uploads_guard_files',
	);
	return $tests;
}
add_filter( 'site_status_tests', 'velocita_builder_register_site_health_tests' );
