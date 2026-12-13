<?php
/**
 * Tests del MCP v3 (16 tools, validate-document y controlHints).
 *
 * Ejecutar solo en un sitio de pruebas:
 *   wp eval-file tests/wp/mcp-v3.php --user=<id-admin>
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/mcp-v3.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! function_exists( 'wp_get_ability' ) ) {
	WP_CLI::error( 'La Abilities API no esta disponible (requiere WordPress 6.9+).' );
}

$GLOBALS['vb_v3_ok']   = 0;
$GLOBALS['vb_v3_fail'] = array();

function vb_v3_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_v3_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_v3_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

try {
	delete_option( 'velocita_mcp_enabled' );
	delete_option( 'velocita_mcp_read_only' );
	delete_option( 'velocita_mcp_allow_publish' );
	update_option( 'velocita_mcp_enabled', '1', false );
	update_option( 'velocita_mcp_read_only', '0', false );

	do_action( 'wp_abilities_api_categories_init' );
	do_action( 'wp_abilities_api_init' );

	WP_CLI::log( 'Arbol de elementos' );
	$allowed = array( 'section', 'heading' );
	$valid   = velocita_mcp_inspect_element_tree(
		array(
			array( 'id' => 'sec', 'type' => 'section', 'content' => array(), 'children' => array(
				array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Hola' ) ),
			) ),
		),
		$allowed
	);
	vb_v3_t( 'inspect valido', true === $valid['valid'] && 2 === $valid['count'] && 2 === $valid['maxDepth'] && array() === $valid['errors'] && array() === $valid['warnings'] );

	$invalid = velocita_mcp_inspect_element_tree(
		array(
			array( 'id' => 'dup', 'type' => 'heading', 'content' => array() ),
			array( 'id' => 'dup', 'type' => 'video', 'content' => array() ),
		),
		$allowed
	);
	$codes = array_column( $invalid['errors'], 'code' );
	vb_v3_t( 'inspect duplicado y tipo desconocido', false === $invalid['valid'] && in_array( 'duplicate_id', $codes, true ) && in_array( 'unknown_type', $codes, true ) );
	vb_v3_t( 'inspect path estable', isset( $invalid['errors'][0]['path'] ) && '[1]' === $invalid['errors'][0]['path'] );

	$warn = velocita_mcp_inspect_element_tree( array( array( 'id' => 'x', 'type' => 'heading', 'content' => 'no-objeto' ) ), $allowed );
	vb_v3_t( 'inspect warning no estricto', true === $warn['valid'] && 'content_not_array' === $warn['warnings'][0]['code'] );
	$strict = velocita_mcp_inspect_element_tree( array( array( 'id' => 'x', 'type' => 'heading', 'content' => 'no-objeto' ) ), $allowed, 10, 2000, true );
	vb_v3_t( 'inspect strict convierte warnings', false === $strict['valid'] && 'content_not_array' === $strict['errors'][0]['code'] );

	vb_v3_t( 'inspect no-array', 'not_array' === velocita_mcp_inspect_element_tree( 'nope', $allowed )['errors'][0]['code'] );
	vb_v3_t( 'inspect depth', 'depth' === velocita_mcp_inspect_element_tree( array( array( 'id' => 'a', 'type' => 'section', 'children' => array( array( 'id' => 'b', 'type' => 'section', 'children' => array( array( 'id' => 'c', 'type' => 'heading' ) ) ) ) ) ), $allowed, 2 )['errors'][0]['code'] );

	WP_CLI::log( 'controlHints' );
	$hints = velocita_mcp_normalize_control_hints( array(
		'orientation' => array( 'control' => 'select', 'type' => 'string', 'enum' => array( 'horizontal', 'vertical' ), 'responsive' => false ),
		'depth'       => array( 'control' => 'number', 'type' => 'integer', 'minimum' => 0, 'maximum' => 10, 'responsive' => false ),
		'url'         => array( 'control' => 'url', 'type' => 'string', 'format' => 'uri', 'desconocido' => 'x' ),
		''            => array( 'control' => 'text' ),
		'roto'        => 'no-array',
	) );
	vb_v3_t( 'controlHints conserva enum/min/max/format', isset( $hints['orientation']['enum'], $hints['depth']['minimum'], $hints['depth']['maximum'], $hints['url']['format'] ) );
	vb_v3_t( 'controlHints descarta claves desconocidas', ! isset( $hints['url']['desconocido'] ) && ! isset( $hints['roto'] ) && ! isset( $hints[''] ) );
	vb_v3_t( 'controlHints vacio es objeto', velocita_mcp_normalize_control_hints( array() ) instanceof stdClass );

	$heading_ability = wp_get_ability( 'velocita/get-widget-schema' );
	$heading = $heading_ability ? $heading_ability->execute( array( 'type' => 'heading' ) ) : null;
	vb_v3_t( 'get-widget-schema heading controlHints', ! is_wp_error( $heading ) && 'text' === $heading['controlHints']['text']['control'] );
	$soundcloud_ability = wp_get_ability( 'velocita/get-widget-schema' );
	$soundcloud = $soundcloud_ability ? $soundcloud_ability->execute( array( 'type' => 'soundcloud' ) ) : null;
	vb_v3_t( 'get-widget-schema height enum', ! is_wp_error( $soundcloud ) && array( 166, 300, 450 ) === $soundcloud['controlHints']['height']['enum'] );

	$list_ability = wp_get_ability( 'velocita/list-widget-schemas' );
	$list = $list_ability ? $list_ability->execute() : null;
	vb_v3_t( 'list-widget-schemas sin controlHints', ! is_wp_error( $list ) && ! isset( $list['widgets'][0]['controlHints'] ) );
	vb_v3_t( 'catalogo schemaVersion 2', 2 === (int) velocita_mcp_widget_catalog_version() );

	WP_CLI::log( 'validate-document ability' );
	$ability = wp_get_ability( 'velocita/validate-document' );
	vb_v3_t( 'ability validate-document registrada', is_object( $ability ) );
	$result = is_object( $ability ) ? $ability->execute( array( 'elements' => array( array( 'id' => 'a', 'type' => 'heading', 'content' => array() ) ) ) ) : null;
	vb_v3_t( 'validate-document valido', ! is_wp_error( $result ) && true === $result['valid'] && 1 === $result['count'] && 1 === $result['maxDepth'] );
	$bad = is_object( $ability ) ? $ability->execute( array( 'elements' => array( array( 'id' => 'a', 'type' => 'heading' ), array( 'id' => 'a', 'type' => 'heading' ) ) ) ) : null;
	vb_v3_t( 'validate-document invalido', ! is_wp_error( $bad ) && false === $bad['valid'] && 'duplicate_id' === $bad['errors'][0]['code'] );

} catch ( Throwable $e ) {
	$GLOBALS['vb_v3_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	update_option( 'velocita_mcp_enabled', '0', false );
	update_option( 'velocita_mcp_read_only', '1', false );
	update_option( 'velocita_mcp_allow_publish', '0', false );
}

$fail = count( $GLOBALS['vb_v3_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_v3_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
