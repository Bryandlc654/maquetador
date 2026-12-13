<?php
/**
 * Tests de i18n y RTL de Velocity Builder dentro de un WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/i18n.php --user=<id-admin>
 *
 * Comprueba, sin tocar la configuracion global del sitio (usa
 * switch_to_locale/restore_previous_locale):
 *   1. El .mo de en_US existe, tiene cabecera y WordPress lo carga.
 *   2. determine_locale() en_US devuelve al menos 10 cadenas traducidas.
 *   3. El diccionario del editor (JSON) tiene al menos 10 textos.
 *   4. Con locale ar, is_rtl() y la direccion del editor son "rtl".
 *
 * No traduce a arabe: solo valida la infraestructura RTL.
 * Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/i18n.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}

$GLOBALS['vb_i18n_ok']   = 0;
$GLOBALS['vb_i18n_fail'] = array();

function vb_i18n_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_i18n_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_i18n_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Cambia de locale durante el callback y restaura el anterior siempre. */
function vb_i18n_with_locale( $locale, callable $fn ) {
	if ( ! function_exists( 'switch_to_locale' ) ) {
		return $fn();
	}
	$switched = switch_to_locale( $locale );
	try {
		return $fn( $switched );
	} finally {
		if ( $switched && function_exists( 'restore_previous_locale' ) ) {
			restore_previous_locale();
		}
	}
}

$plugin_dir = defined( 'VELOCITY_BUILDER_DIR' ) ? VELOCITY_BUILDER_DIR : WP_PLUGIN_DIR . '/velocity-builder/';
$languages  = rtrim( $plugin_dir, '/\\' ) . '/languages/';
$mo_file    = $languages . 'velocity-builder-en_US.mo';
$po_file    = $languages . 'velocity-builder-en_US.po';
$json_file  = $languages . 'velocity-builder-en_US.json';

/* ---------- 1. Archivos y cabecera del .mo ---------- */
vb_i18n_t( 'existe velocity-builder-en_US.po', is_readable( $po_file ), $po_file );
vb_i18n_t( 'existe velocity-builder-en_US.json', is_readable( $json_file ), $json_file );
vb_i18n_t( 'existe velocity-builder-en_US.mo', is_readable( $mo_file ), $mo_file );

if ( is_readable( $mo_file ) ) {
	$raw = (string) file_get_contents( $mo_file );
	$magic_ok = strlen( $raw ) >= 28 && unpack( 'V', substr( $raw, 0, 4 ) )[1] === 0x950412de;
	$count    = $magic_ok ? unpack( 'V', substr( $raw, 8, 4 ) )[1] : 0;
	$header_ok = $magic_ok && false !== strpos( $raw, 'Content-Type:' );
	vb_i18n_t( '.mo con magic gettext valido', $magic_ok );
	vb_i18n_t( '.mo con entradas', $count > 1000, "entradas: $count" );
	vb_i18n_t( '.mo con cabecera Content-Type', $header_ok );
}

/* ---------- 2. Carga del textdomain y traduccion en_US ---------- */
$sample = array(
	'Guardar'          => 'Save',
	'Añadir elemento'  => 'Add element',
	'Eliminar'         => 'Delete',
	'Cancelar'         => 'Cancel',
	'Buscar'           => 'Search',
	'Vista previa'     => 'Preview',
	'Administrar'      => 'Manage',
	'Activo'           => 'Active',
	'Altura'           => 'Height',
	'Ancho'            => 'Width',
	'Aleatorio'        => 'Random',
	'Agregar'          => 'Add',
	'Duplicar'         => 'Duplicate',
	'Cerrar'           => 'Close',
	'Editar'           => 'Edit',
);

$translated = vb_i18n_with_locale( 'en_US', function ( $switched = false ) use ( $plugin_dir, $sample ) {
	$loaded = false;
	if ( function_exists( 'unload_textdomain' ) ) {
		unload_textdomain( 'velocity-builder' );
	}
	if ( function_exists( 'load_plugin_textdomain' ) ) {
		$rel    = dirname( plugin_basename( rtrim( $plugin_dir, '/\\' ) . '/velocity-builder.php' ) ) . '/languages';
		$loaded = load_plugin_textdomain( 'velocity-builder', false, $rel );
		if ( ! $loaded ) {
			// Fallback: carpeta del plugin relativa a WP_PLUGIN_DIR.
			$loaded = load_plugin_textdomain( 'velocity-builder', false, plugin_basename( rtrim( $plugin_dir, '/\\' ) ) . '/languages' );
		}
		if ( ! $loaded && function_exists( 'is_textdomain_loaded' ) ) {
			$loaded = is_textdomain_loaded( 'velocity-builder' );
		}
	}
	$count = 0;
	$seen  = array();
	foreach ( $sample as $es => $expected ) {
		$value = __( $es, 'velocity-builder' );
		$seen[ $es ] = $value;
		if ( '' !== $value && $value !== $es ) {
			$count++;
		}
	}
	return array( 'switched' => (bool) $switched || 'en_US' === determine_locale(), 'loaded' => (bool) $loaded, 'count' => $count, 'seen' => $seen );
} );

vb_i18n_t( 'switch_to_locale(en_US) funciona', $translated['switched'] );
vb_i18n_t( 'load_plugin_textdomain encuentra el .mo', $translated['loaded'] );
vb_i18n_t(
	'determine_locale en_US traduce al menos 10 cadenas',
	$translated['count'] >= 10,
	'traducidas: ' . $translated['count'] . '/' . count( $sample )
);
foreach ( $translated['seen'] as $es => $value ) {
	if ( $value === $es && isset( $sample[ $es ] ) && '' !== $sample[ $es ] ) {
		WP_CLI::log( "  info: sin traducir en el .mo: $es" );
	}
}

/* ---------- 3. Diccionario del editor ---------- */
if ( ! function_exists( 'velocita_builder_editor_translations' ) && is_readable( $plugin_dir . 'includes/editor/app.php' ) ) {
	require_once $plugin_dir . 'includes/editor/app.php';
}
$editor = vb_i18n_with_locale( 'en_US', function () {
	if ( ! function_exists( 'velocita_builder_editor_translations' ) ) {
		return array();
	}
	return velocita_builder_editor_translations();
} );
vb_i18n_t( 'el editor recibe al menos 10 traducciones', is_array( $editor ) && count( $editor ) >= 10, 'textos: ' . ( is_array( $editor ) ? count( $editor ) : 0 ) );
vb_i18n_t(
	'el editor traduce "Guardar"',
	is_array( $editor ) && isset( $editor['Guardar'] ) && '' !== $editor['Guardar']
);

/* ---------- 4. RTL con locale ar ---------- */
$rtl = vb_i18n_with_locale( 'ar', function ( $switched = false ) {
	$direction = function_exists( 'velocita_builder_editor_direction' ) ? velocita_builder_editor_direction() : null;
	return array( 'switched' => (bool) $switched || 'ar' === determine_locale(), 'is_rtl' => is_rtl(), 'editor' => $direction );
} );

if ( ! $rtl['switched'] ) {
	WP_CLI::warning( 'El locale ar no esta disponible en este WordPress; no se puede validar RTL.' );
} else {
	vb_i18n_t( 'con locale ar is_rtl() es true', $rtl['is_rtl'] );
	vb_i18n_t( 'con locale ar la direccion del editor es rtl', 'rtl' === $rtl['editor'], (string) $rtl['editor'] );
}

/* ---------- Resultado ---------- */
WP_CLI::log( '' );
if ( empty( $GLOBALS['vb_i18n_fail'] ) ) {
	WP_CLI::success( "i18n/RTL: {$GLOBALS['vb_i18n_ok']} comprobaciones OK" );
} else {
	WP_CLI::error( 'Fallos: ' . implode( ' | ', $GLOBALS['vb_i18n_fail'] ) );
}
