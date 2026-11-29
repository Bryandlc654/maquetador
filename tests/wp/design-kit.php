<?php
/**
 * Tests de integracion de la Etapa 2C (Design kit) en WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (restaura las opciones al terminar):
 *   wp eval-file tests/wp/design-kit.php --user=<id-admin>
 *
 * Comprueba export con/sin permiso, import valido con preview sin escrituras,
 * estrategia copia sin IDs duplicados, remapeo de var(--vb-*), estrategia
 * sobrescribir, validacion (JSON/esquema/version/tamano/tipos), rollback ante
 * un fallo de guardado, permisos de import y auditoria.
 * Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/design-kit.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Design_Kit_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_Design_Kit_Die(); }; } );

$GLOBALS['vb_dk_ok']      = 0;
$GLOBALS['vb_dk_fail']    = array();
$GLOBALS['vb_dk_users']   = array();

function vb_dk_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_dk_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_dk_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Llama a un handler AJAX con $_POST como lo deja WordPress (con barras). */
function vb_dk_ajax( $fn, array $post ) {
	$_POST = $_REQUEST = wp_slash( array_merge(
		array( 'nonce' => wp_create_nonce( 'velocita_builder_action' ) ),
		$post
	) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Design_Kit_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}

function vb_dk_reset_rate_limit( $user_id = null ) {
	$user_id = $user_id ? $user_id : get_current_user_id();
	delete_transient( 'velocita_rl_import_design_kit_' . $user_id );
}

function vb_dk_option_snapshot( $name ) {
	$sentinel = '__vb_dk_missing__';
	$value    = get_option( $name, $sentinel );
	return array(
		'exists' => $sentinel !== $value,
		'value'  => $sentinel === $value ? null : $value,
	);
}

function vb_dk_restore_snapshot( $name, $snapshot ) {
	if ( ! empty( $snapshot['exists'] ) ) {
		update_option( $name, $snapshot['value'], false );
	} else {
		delete_option( $name );
	}
}

function vb_dk_clear_caches() {
	unset(
		$GLOBALS['velocita_global_classes_cache'],
		$GLOBALS['velocita_global_classes_css_cache'],
		$GLOBALS['velocita_variables_cache'],
		$GLOBALS['velocita_role_permissions_cache']
	);
	if ( function_exists( 'velocita_builder_reset_design_system_cache' ) ) {
		velocita_builder_reset_design_system_cache();
	}
}

function vb_dk_option_unchanged( $before, $after, $label ) {
	vb_dk_t( $label, $before === $after, 'la opcion cambio durante una operacion sin escritura' );
}

function vb_dk_ids( $items ) {
	return array_map( function ( $item ) { return (string) ( $item['id'] ?? '' ); }, (array) $items );
}

$admin_id          = get_current_user_id();
$author_id         = 0;
$editor_id         = 0;
$rollback_filter   = null;
$audit_start       = 0;

$originals = array(
	'velocita_design_system'      => vb_dk_option_snapshot( 'velocita_design_system' ),
	'velocita_global_classes'     => vb_dk_option_snapshot( 'velocita_global_classes' ),
	'velocita_variables'          => vb_dk_option_snapshot( 'velocita_variables' ),
	'velocita_breakpoints'        => vb_dk_option_snapshot( 'velocita_breakpoints' ),
	'velocita_design_kit_backup'  => vb_dk_option_snapshot( 'velocita_design_kit_backup' ),
	'velocita_role_permissions'   => vb_dk_option_snapshot( 'velocita_role_permissions' ),
);

global $wpdb;
$audit_table = $wpdb->prefix . 'velocita_audit_log';
$audit_start = (int) $wpdb->get_var( "SELECT MAX(id) FROM {$audit_table}" );

try {
	// -----------------------------------------------------------------------
	// Fixtures: design system, clases y variables conocidos.
	// -----------------------------------------------------------------------
	$design = velocita_builder_design_system_defaults();
	$design['colors'][0]['value'] = '#101010';
	$design['site']['tabletBreakpoint'] = '900';
	update_option( 'velocita_design_system', wp_json_encode( velocita_builder_sanitize_design_system( $design, $design ) ), false );
	update_option( 'velocita_global_classes', wp_json_encode( array(
		array( 'id' => 'cta', 'name' => 'CTA', 'styles' => array( 'backgroundColor' => '#101010' ) ),
		array( 'id' => 'hero', 'name' => 'Hero', 'styles' => array( 'paddingTop' => '20px' ) ),
	) ), false );
	update_option( 'velocita_variables', wp_json_encode( array(
		array( 'id' => 'brand', 'name' => 'Marca', 'type' => 'color', 'value' => '#101010' ),
		array( 'id' => 'space', 'name' => 'Space', 'type' => 'spacing', 'value' => '1rem' ),
	) ), false );
	vb_dk_clear_caches();

	// -----------------------------------------------------------------------
	// Export con permiso.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Export con permiso' );
	$r = vb_dk_ajax( 'velocita_builder_ajax_export_design_kit', array() );
	vb_dk_t( 'admin exporta el design kit', ! empty( $r['success'] ), wp_json_encode( $r ) );

	$kit = $r['data']['kit'] ?? array();
	vb_dk_t( 'esquema velocita-design-kit', 'velocita-design-kit' === ( $kit['schema'] ?? '' ), wp_json_encode( $kit['schema'] ?? null ) );
	vb_dk_t( 'version 1', 1 === ( $kit['version'] ?? 0 ) );
	vb_dk_t( 'manifiesto con origen', ! empty( $kit['manifest']['origin'] ) && false !== strpos( $kit['manifest']['origin'], 'http' ), wp_json_encode( $kit['manifest'] ?? null ) );
	vb_dk_t( 'manifiesto con fecha', ! empty( $kit['manifest']['generatedAt'] ) );
	vb_dk_t( 'manifiesto con hash sha256', isset( $kit['manifest']['hash'] ) && 64 === strlen( $kit['manifest']['hash'] ), wp_json_encode( $kit['manifest']['hash'] ?? null ) );
	vb_dk_t( 'manifiesto con conteos', isset( $kit['manifest']['counts']['classes'], $kit['manifest']['counts']['variables'] ) );
	vb_dk_t( 'hash estable al reexportar', ( function () use ( $kit ) {
		$again = vb_dk_ajax( 'velocita_builder_ajax_export_design_kit', array() );
		return ( $again['data']['kit']['manifest']['hash'] ?? '' ) === ( $kit['manifest']['hash'] ?? '' );
	} )() );

	vb_dk_t( 'no incluye paginas', ! array_key_exists( 'pages', $kit ) );
	vb_dk_t( 'no incluye plantillas', ! array_key_exists( 'templates', $kit ) );
	vb_dk_t( 'no incluye componentes', ! array_key_exists( 'components', $kit ) );
	vb_dk_t( 'no incluye fuentes personalizadas', ! array_key_exists( 'customFonts', $kit['designSystem'] ?? array() ) );
	vb_dk_t( 'no incluye iconos personalizados', ! array_key_exists( 'customIcons', $kit['designSystem'] ?? array() ) );
	vb_dk_t( 'no incluye CSS global', ! array_key_exists( 'globalCss', $kit['designSystem']['site'] ?? array() ) );
	vb_dk_t( 'no incluye JS global', ! array_key_exists( 'globalJsHead', $kit['designSystem']['site'] ?? array() ) );
	vb_dk_t( 'no incluye logo/favicon', ! array_key_exists( 'logoId', $kit['designSystem']['site'] ?? array() ) && ! array_key_exists( 'faviconId', $kit['designSystem']['site'] ?? array() ) );
	vb_dk_t( 'clases exportadas', 2 === count( $kit['classes'] ?? array() ), wp_json_encode( $kit['classes'] ?? null ) );
	vb_dk_t( 'variables exportadas', 2 === count( $kit['variables'] ?? array() ) );

	// -----------------------------------------------------------------------
	// Export sin permiso.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Export sin permiso' );
	$author_id = wp_insert_user( array(
		'user_login' => 'vb_design_kit_' . wp_generate_password( 12, false, false ),
		'user_pass'  => wp_generate_password( 20, false ),
		'user_email' => 'vb-design-kit-' . wp_generate_password( 12, false, false ) . '@example.test',
		'role'       => 'author',
	) );
	if ( is_wp_error( $author_id ) ) {
		throw new Exception( 'No se pudo crear el usuario autor: ' . $author_id->get_error_message() );
	}
	$GLOBALS['vb_dk_users'][] = $author_id;

	wp_set_current_user( $author_id );
	$r = vb_dk_ajax( 'velocita_builder_ajax_export_design_kit', array() );
	wp_set_current_user( $admin_id );
	vb_dk_t( 'autor sin permisos no exporta', empty( $r['success'] ), wp_json_encode( $r ) );

	// -----------------------------------------------------------------------
	// Preview de un kit modificado sin escribir nada.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Preview sin escrituras' );
	$mutated = $kit;
	$mutated['designSystem']['colors'][0]['value'] = '#202020';
	$mutated['variables'][0]['value'] = '#303030';
	$mutated['classes'][0]['styles']['backgroundColor'] = '#404040';
	$mutated['variables'][] = array( 'id' => 'brand2', 'name' => 'Marca 2', 'type' => 'color', 'value' => 'var(--vb-brand)' );
	$mutated['classes'][]   = array( 'id' => 'kit-card', 'name' => 'Kit Card', 'styles' => array( 'backgroundColor' => 'var(--vb-brand)' ) );
	$mutated['manifest']['counts'] = velocita_builder_design_kit_counts(
		velocita_builder_design_kit_portable_design( $mutated['designSystem'] ),
		velocita_builder_sanitize_global_classes( $mutated['classes'] ),
		velocita_builder_sanitize_variables( $mutated['variables'] )
	);
	$mutated_raw = wp_json_encode( $mutated );

	$before_preview = array(
		'design'    => get_option( 'velocita_design_system' ),
		'classes'   => get_option( 'velocita_global_classes' ),
		'variables' => get_option( 'velocita_variables' ),
	);
	vb_dk_reset_rate_limit();
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'preview',
		'kit'        => $mutated_raw,
		'strategies' => wp_json_encode( array( 'designSystem' => 'copy', 'classes' => 'copy', 'variables' => 'copy' ) ),
	) );
	vb_dk_t( 'preview valido responde', ! empty( $r['success'] ), wp_json_encode( $r ) );
	$preview = $r['data'] ?? array();
	vb_dk_t( 'preview detecta cambios', ! empty( $preview['hasChanges'] ) );
	vb_dk_t( 'preview no esta vacio', empty( $preview['empty'] ) );
	vb_dk_t( 'preview cuenta color copiado', intval( $preview['sections']['designSystem']['counts']['copied'] ?? 0 ) >= 1, wp_json_encode( $preview['sections']['designSystem'] ?? null ) );
	vb_dk_t( 'preview cuenta clase copiada', 1 === intval( $preview['sections']['classes']['counts']['copied'] ?? 0 ), wp_json_encode( $preview['sections']['classes'] ?? null ) );
	vb_dk_t( 'preview cuenta variable copiada', 1 === intval( $preview['sections']['variables']['counts']['copied'] ?? 0 ), wp_json_encode( $preview['sections']['variables'] ?? null ) );
	vb_dk_option_unchanged( $before_preview['design'], get_option( 'velocita_design_system' ), 'preview no escribe el design system' );
	vb_dk_option_unchanged( $before_preview['classes'], get_option( 'velocita_global_classes' ), 'preview no escribe las clases' );
	vb_dk_option_unchanged( $before_preview['variables'], get_option( 'velocita_variables' ), 'preview no escribe las variables' );

	// Kit vacio: nada que importar.
	$empty_kit = array(
		'schema'       => 'velocita-design-kit',
		'version'      => 1,
		'manifest'     => array( 'schema' => 'velocita-design-kit', 'version' => 1 ),
		'designSystem' => array(),
		'classes'      => array(),
		'variables'    => array(),
	);
	vb_dk_reset_rate_limit();
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'preview',
		'kit'        => wp_json_encode( $empty_kit ),
		'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
	) );
	vb_dk_t( 'kit vacio responde', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_dk_t( 'kit vacio no tiene cambios', empty( $r['data']['hasChanges'] ) && ! empty( $r['data']['empty'] ), wp_json_encode( $r['data'] ?? null ) );

	// -----------------------------------------------------------------------
	// Aplicar copia: IDs unicos y referencias internas remapeadas.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Aplicar con estrategia copia' );
	vb_dk_reset_rate_limit();
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'apply',
		'kit'        => $mutated_raw,
		'strategies' => wp_json_encode( array( 'designSystem' => 'copy', 'classes' => 'copy', 'variables' => 'copy' ) ),
	) );
	vb_dk_t( 'aplicar copia responde', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_dk_t( 'aplicar copia deja backup', ! empty( $r['data']['backup'] ) );
	vb_dk_clear_caches();

	$classes   = velocita_builder_get_global_classes();
	$variables = velocita_builder_get_variables();
	$final     = velocita_builder_get_design_system();
	$class_ids = vb_dk_ids( $classes );
	$var_ids   = vb_dk_ids( $variables );
	$color_keys = array_map( function ( $color ) { return $color['key']; }, $final['colors'] );

	vb_dk_t( 'clase copiada con sufijo', in_array( 'cta-copy-2', $class_ids, true ), wp_json_encode( $class_ids ) );
	vb_dk_t( 'clase original intacta', in_array( 'cta', $class_ids, true ) );
	vb_dk_t( 'variable copiada con sufijo', in_array( 'brand-copy-2', $var_ids, true ), wp_json_encode( $var_ids ) );
	vb_dk_t( 'variable original intacta', in_array( 'brand', $var_ids, true ) );
	vb_dk_t( 'sin IDs duplicados en clases', count( $class_ids ) === count( array_unique( $class_ids ) ), wp_json_encode( $class_ids ) );
	vb_dk_t( 'sin IDs duplicados en variables', count( $var_ids ) === count( array_unique( $var_ids ) ), wp_json_encode( $var_ids ) );

	$kit_card = null;
	foreach ( $classes as $class ) {
		if ( 'kit-card' === $class['id'] ) {
			$kit_card = $class;
		}
	}
	$brand2 = null;
	foreach ( $variables as $variable ) {
		if ( 'brand2' === $variable['id'] ) {
			$brand2 = $variable;
		}
	}
	vb_dk_t( 'var(--vb-*) remapeada en clase', 'var(--vb-brand-copy-2)' === ( $kit_card['styles']['backgroundColor'] ?? '' ), wp_json_encode( $kit_card ) );
	vb_dk_t( 'var(--vb-*) remapeada en variable', 'var(--vb-brand-copy-2)' === ( $brand2['value'] ?? '' ), wp_json_encode( $brand2 ) );

	vb_dk_t( 'token copiado con sufijo', in_array( 'primary-copy-2', $color_keys, true ), wp_json_encode( $color_keys ) );
	vb_dk_t( 'token original intacto', in_array( 'primary', $color_keys, true ) );
	vb_dk_t( 'theme style apunta a la copia', 'primary-copy-2' === ( $final['themeStyle']['buttons']['backgroundColorToken'] ?? '' ), wp_json_encode( $final['themeStyle']['buttons'] ?? null ) );

	$audit_rows = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$audit_table} WHERE id > %d AND action = %s", $audit_start, 'import_design_kit' ) );
	vb_dk_t( 'import queda en auditoria', $audit_rows > 0, 'filas=' . $audit_rows );

	// -----------------------------------------------------------------------
	// Sobrescribir: el kit manda y elimina lo que no trae.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Sobrescribir' );
	vb_dk_reset_rate_limit();
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'preview',
		'kit'        => $mutated_raw,
		'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
	) );
	vb_dk_t( 'preview overwrite detecta cambios', ! empty( $r['data']['hasChanges'] ), wp_json_encode( $r ) );
	vb_dk_t( 'preview overwrite cuenta eliminados', intval( $r['data']['sections']['classes']['counts']['removed'] ?? 0 ) >= 1, wp_json_encode( $r['data']['sections']['classes'] ?? null ) );

	vb_dk_reset_rate_limit();
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'apply',
		'kit'        => $mutated_raw,
		'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
	) );
	vb_dk_t( 'aplicar overwrite responde', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_dk_clear_caches();

	$classes   = velocita_builder_get_global_classes();
	$variables = velocita_builder_get_variables();
	$final     = velocita_builder_get_design_system();
	$class_ids = vb_dk_ids( $classes );
	$var_ids   = vb_dk_ids( $variables );
	$color_keys = array_map( function ( $color ) { return $color['key']; }, $final['colors'] );

	vb_dk_t( 'overwrite elimina clase copiada', ! in_array( 'cta-copy-2', $class_ids, true ), wp_json_encode( $class_ids ) );
	// `hero` viene en el kit: overwrite debe conservarlo. La eliminación de
	// clases ajenas al kit ya se comprueba con `cta-copy-2` y con removed.
	vb_dk_t( 'overwrite aplica clase del kit', in_array( 'kit-card', $class_ids, true ) && in_array( 'hero', $class_ids, true ), wp_json_encode( $class_ids ) );
	vb_dk_t( 'overwrite elimina variable copiada', ! in_array( 'brand-copy-2', $var_ids, true ), wp_json_encode( $var_ids ) );
	vb_dk_t( 'overwrite aplica variable del kit', '#303030' === ( function () use ( $variables ) {
		foreach ( $variables as $variable ) {
			if ( 'brand' === $variable['id'] ) {
				return $variable['value'];
			}
		}
		return '';
	} )() );
	vb_dk_t( 'overwrite elimina token copiado', ! in_array( 'primary-copy-2', $color_keys, true ), wp_json_encode( $color_keys ) );
	vb_dk_t( 'overwrite aplica token del kit', '#202020' === ( $final['colors'][0]['value'] ?? '' ), wp_json_encode( $final['colors'][0] ?? null ) );

	// Reexportar el estado actual y previsualizar overwrite: todo igual.
	$r = vb_dk_ajax( 'velocita_builder_ajax_export_design_kit', array() );
	$current_kit = $r['data']['kit'] ?? array();
	vb_dk_reset_rate_limit();
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'preview',
		'kit'        => wp_json_encode( $current_kit ),
		'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
	) );
	vb_dk_t( 'todo igual deja Aplicar desactivado', empty( $r['data']['hasChanges'] ), wp_json_encode( $r['data'] ?? null ) );

	// -----------------------------------------------------------------------
	// Validacion: JSON, esquema, version, tamano y tipos.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Validacion' );
	$before_invalid = array(
		'design'    => get_option( 'velocita_design_system' ),
		'classes'   => get_option( 'velocita_global_classes' ),
		'variables' => get_option( 'velocita_variables' ),
	);
	$cases = array(
		'json invalido'      => array( '{bad', 'vb_design_kit_json' ),
		'esquema invalido'   => array( wp_json_encode( array_merge( $current_kit, array( 'schema' => 'otro' ) ) ), 'vb_design_kit_schema' ),
		'version invalida'   => array( wp_json_encode( array_merge( $current_kit, array( 'version' => 2 ) ) ), 'vb_design_kit_version' ),
		'tipos invalidos'    => array( wp_json_encode( array_merge( $current_kit, array( 'classes' => 'no-es-lista' ) ) ), 'vb_design_kit_types' ),
		'tamano excedido'    => array( str_repeat( 'a', 5 * 1024 * 1024 + 10 ), 'vb_design_kit_too_large' ),
	);
	foreach ( $cases as $label => $case ) {
		vb_dk_reset_rate_limit();
		$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
			'mode'       => 'apply',
			'kit'        => $case[0],
			'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
		) );
		vb_dk_t( $label . ' se rechaza', empty( $r['success'] ) && $case[1] === ( $r['data']['code'] ?? '' ), wp_json_encode( $r ) );
	}
	vb_dk_option_unchanged( $before_invalid['design'], get_option( 'velocita_design_system' ), 'entradas invalidas no escriben el design system' );
	vb_dk_option_unchanged( $before_invalid['classes'], get_option( 'velocita_global_classes' ), 'entradas invalidas no escriben las clases' );
	vb_dk_option_unchanged( $before_invalid['variables'], get_option( 'velocita_variables' ), 'entradas invalidas no escriben las variables' );

	// -----------------------------------------------------------------------
	// Permisos de import: sin import y sin design.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Permisos de import' );
	$before_permissions = array(
		'design'    => get_option( 'velocita_design_system' ),
		'classes'   => get_option( 'velocita_global_classes' ),
		'variables' => get_option( 'velocita_variables' ),
	);
	wp_set_current_user( $author_id );
	vb_dk_reset_rate_limit( $author_id );
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'apply',
		'kit'        => wp_json_encode( $current_kit ),
		'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
	) );
	wp_set_current_user( $admin_id );
	vb_dk_t( 'autor sin import no importa', empty( $r['success'] ), wp_json_encode( $r ) );
	vb_dk_option_unchanged( $before_permissions['design'], get_option( 'velocita_design_system' ), 'el rechazo no escribe el design system' );
	vb_dk_option_unchanged( $before_permissions['classes'], get_option( 'velocita_global_classes' ), 'el rechazo no escribe las clases' );
	vb_dk_option_unchanged( $before_permissions['variables'], get_option( 'velocita_variables' ), 'el rechazo no escribe las variables' );

	// Editor con import concedido pero sin design (no tiene edit_theme_options).
	$editor_id = wp_insert_user( array(
		'user_login' => 'vb_design_kit_editor_' . wp_generate_password( 12, false, false ),
		'user_pass'  => wp_generate_password( 20, false ),
		'user_email' => 'vb-design-kit-editor-' . wp_generate_password( 12, false, false ) . '@example.test',
		'role'       => 'editor',
	) );
	if ( is_wp_error( $editor_id ) ) {
		throw new Exception( 'No se pudo crear el usuario editor: ' . $editor_id->get_error_message() );
	}
	$GLOBALS['vb_dk_users'][] = $editor_id;

	update_option( 'velocita_role_permissions', array(
		'editor' => array( 'builder' => true, 'import' => true, 'templates' => true ),
	), false );
	unset( $GLOBALS['velocita_role_permissions_cache'] );
	wp_set_current_user( $editor_id );
	vb_dk_reset_rate_limit( $editor_id );
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'apply',
		'kit'        => wp_json_encode( $current_kit ),
		'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
	) );
	wp_set_current_user( $admin_id );
	vb_dk_t( 'editor con import pero sin design no importa', empty( $r['success'] ), wp_json_encode( $r ) );
	vb_dk_t( 'el rechazo explica el permiso de diseno', false !== strpos( (string) ( $r['data']['message'] ?? '' ), 'diseno' ), wp_json_encode( $r['data']['message'] ?? null ) );
	vb_dk_option_unchanged( $before_permissions['design'], get_option( 'velocita_design_system' ), 'sin design no escribe el design system' );

	// Editor con export concedido pero sin design: tampoco puede exportar.
	update_option( 'velocita_role_permissions', array(
		'editor' => array( 'builder' => true, 'export' => true, 'templates' => true ),
	), false );
	unset( $GLOBALS['velocita_role_permissions_cache'] );
	wp_set_current_user( $editor_id );
	$r = vb_dk_ajax( 'velocita_builder_ajax_export_design_kit', array() );
	wp_set_current_user( $admin_id );
	vb_dk_t( 'editor con export pero sin design no exporta', empty( $r['success'] ), wp_json_encode( $r ) );

	vb_dk_restore_snapshot( 'velocita_role_permissions', $originals['velocita_role_permissions'] );
	unset( $GLOBALS['velocita_role_permissions_cache'] );

	// -----------------------------------------------------------------------
	// Rollback completo ante un fallo de guardado.
	// -----------------------------------------------------------------------
	WP_CLI::log( 'Rollback' );
	vb_dk_clear_caches();
	$before_rollback = array(
		'velocita_design_system'  => vb_dk_option_snapshot( 'velocita_design_system' ),
		'velocita_global_classes' => vb_dk_option_snapshot( 'velocita_global_classes' ),
		'velocita_variables'      => vb_dk_option_snapshot( 'velocita_variables' ),
		'velocita_breakpoints'    => vb_dk_option_snapshot( 'velocita_breakpoints' ),
	);

	$rollback_kit = $current_kit;
	$rollback_kit['designSystem']['colors'][0]['value'] = '#909090';
	$rollback_kit['classes'][0]['styles']['backgroundColor'] = '#909090';
	$rollback_kit['variables'][0]['value'] = '#909090';

	$fail_once = true;
	$rollback_filter = function ( $value, $old_value ) use ( &$fail_once ) {
		if ( $fail_once ) {
			$fail_once = false;
			throw new Exception( 'fallo simulado de guardado' );
		}
		return $value;
	};
	add_filter( 'pre_update_option_velocita_variables', $rollback_filter, 10, 2 );

	vb_dk_reset_rate_limit();
	$r = vb_dk_ajax( 'velocita_builder_ajax_import_design_kit', array(
		'mode'       => 'apply',
		'kit'        => wp_json_encode( $rollback_kit ),
		'strategies' => wp_json_encode( array( 'designSystem' => 'overwrite', 'classes' => 'overwrite', 'variables' => 'overwrite' ) ),
	) );
	remove_filter( 'pre_update_option_velocita_variables', $rollback_filter, 10 );
	$rollback_filter = null;

	vb_dk_t( 'el fallo devuelve error de rollback', empty( $r['success'] ) && 'vb_design_kit_rollback' === ( $r['data']['code'] ?? '' ), wp_json_encode( $r ) );
	foreach ( $before_rollback as $name => $snapshot ) {
		$after = vb_dk_option_snapshot( $name );
		vb_dk_t( 'rollback restaura ' . $name, $snapshot === $after, wp_json_encode( array( 'before' => $snapshot, 'after' => $after ) ) );
	}
} catch ( Throwable $e ) {
	$GLOBALS['vb_dk_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );

	if ( $rollback_filter ) {
		remove_filter( 'pre_update_option_velocita_variables', $rollback_filter, 10 );
	}

	foreach ( $originals as $name => $snapshot ) {
		vb_dk_restore_snapshot( $name, $snapshot );
	}
	vb_dk_clear_caches();

	// Limpia la auditoria generada por este test.
	if ( $audit_start >= 0 ) {
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$audit_table} WHERE id > %d", $audit_start ) );
	}

	foreach ( array_unique( $GLOBALS['vb_dk_users'] ) as $user_id ) {
		if ( $user_id > 0 && ! is_wp_error( $user_id ) ) {
			if ( ! function_exists( 'wp_delete_user' ) ) {
				require_once ABSPATH . 'wp-admin/includes/user.php';
			}
			wp_delete_user( $user_id );
		}
	}

	foreach ( array( $admin_id, $author_id, $editor_id ) as $user_id ) {
		if ( $user_id > 0 && ! is_wp_error( $user_id ) ) {
			delete_transient( 'velocita_rl_import_design_kit_' . $user_id );
		}
	}

	WP_CLI::log( 'Limpieza: opciones restauradas, auditoria y usuarios temporales eliminados' );
}

$fail = count( $GLOBALS['vb_dk_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_dk_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
