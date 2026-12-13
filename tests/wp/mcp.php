<?php
/**
 * Tests de integracion del MCP de Velocity Builder (Fase 1).
 *
 * Ejecutar solo en un sitio de pruebas:
 *   wp eval-file tests/wp/mcp.php --user=<id-admin>
 *
 * Requiere WordPress 6.9+ con la Abilities API. No necesita que el adaptador
 * MCP este activo: las abilities se prueban directamente con wp_get_ability().
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/mcp.php --user=<admin>\n" );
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

$GLOBALS['vb_mcp_ok']      = 0;
$GLOBALS['vb_mcp_fail']    = array();
$GLOBALS['vb_mcp_created'] = array();
$GLOBALS['vb_mcp_users']   = array();

function vb_mcp_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_mcp_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_mcp_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

function vb_mcp_exec( $name, $input = null ) {
	$ability = wp_get_ability( $name );
	if ( ! $ability ) {
		return new WP_Error( 'missing_ability', 'Ability not registered: ' . $name );
	}
	if ( null === $input ) {
		$schema = method_exists( $ability, 'get_input_schema' ) ? $ability->get_input_schema() : array();
		return empty( $schema ) ? $ability->execute() : $ability->execute( array() );
	}
	return $ability->execute( $input );
}

function vb_mcp_status( $result ) {
	if ( ! is_wp_error( $result ) ) {
		return 0;
	}
	$data = $result->get_error_data();
	return is_array( $data ) && isset( $data['status'] ) ? (int) $data['status'] : 0;
}

$admin_id = get_current_user_id();
$doc_id   = 0;
$deny_publish = null;

try {
	delete_option( 'velocita_mcp_enabled' );
	delete_option( 'velocita_mcp_read_only' );
	delete_option( 'velocita_mcp_allow_publish' );
	delete_transient( 'velocita_mcp_rl_' . $admin_id . '_' . (int) floor( time() / 60 ) );
	update_option( 'velocita_mcp_enabled', '1', false );
	update_option( 'velocita_mcp_read_only', '0', false );

	do_action( 'wp_abilities_api_categories_init' );
	do_action( 'wp_abilities_api_init' );

	WP_CLI::log( 'Registro y lectura' );
	$site_ability = wp_get_ability( 'velocita/get-site-info' );
	vb_mcp_t( 'ability get-site-info registrada', is_object( $site_ability ) );

	$site = vb_mcp_exec( 'velocita/get-site-info' );
	vb_mcp_t( 'site-info ejecuta', ! is_wp_error( $site ) && ! empty( $site['mcp']['enabled'] ), is_wp_error( $site ) ? $site->get_error_message() : '' );
	vb_mcp_t( 'site-info incluye capabilities', ! is_wp_error( $site ) && isset( $site['capabilities']['builder'] ) );

	$widgets = vb_mcp_exec( 'velocita/list-widgets' );
	vb_mcp_t( 'list-widgets devuelve tipos', ! is_wp_error( $widgets ) && ! empty( $widgets['types'] ) && $widgets['count'] >= 90 );

	$schemas = vb_mcp_exec( 'velocita/list-widget-schemas' );
	vb_mcp_t( 'list-widget-schemas 93', ! is_wp_error( $schemas ) && 93 === (int) $schemas['count'] && 93 === count( $schemas['widgets'] ) );
	vb_mcp_t( 'list-widget-schemas schemaVersion 2', ! is_wp_error( $schemas ) && 2 === (int) $schemas['schemaVersion'] );
	vb_mcp_t( 'list-widget-schemas entradas schemaVersion 2', ! is_wp_error( $schemas ) && ! empty( $schemas['widgets'] ) && 2 === (int) $schemas['widgets'][0]['schemaVersion'] );
	$woo_requires = false;
	if ( ! is_wp_error( $schemas ) ) {
		foreach ( $schemas['widgets'] as $widget ) {
			if ( isset( $widget['group'] ) && 'WooCommerce' === $widget['group'] && isset( $widget['requires'] ) && 'woocommerce' === $widget['requires'] ) {
				$woo_requires = true;
				break;
			}
		}
	}
	vb_mcp_t( 'list-widget-schemas requires woocommerce', $woo_requires );
	$heading_schema = vb_mcp_exec( 'velocita/get-widget-schema', array( 'type' => 'heading' ) );
	vb_mcp_t( 'get-widget-schema heading defaultContent', ! is_wp_error( $heading_schema ) && 'heading' === $heading_schema['type'] && isset( $heading_schema['defaultContent']['text'] ) && 'Titulo' === $heading_schema['defaultContent']['text'] );
	vb_mcp_t( 'get-widget-schema heading schemaVersion 2', ! is_wp_error( $heading_schema ) && 2 === (int) $heading_schema['schemaVersion'] );
	vb_mcp_t( 'get-widget-schema heading contentSchema text string', ! is_wp_error( $heading_schema ) && isset( $heading_schema['contentSchema']['properties']['text']['type'] ) && 'string' === $heading_schema['contentSchema']['properties']['text']['type'] );
	vb_mcp_t( 'get-widget-schema heading requires', ! is_wp_error( $heading_schema ) && isset( $heading_schema['requires'] ) && '' === $heading_schema['requires'] );
	vb_mcp_t( 'get-widget-schema heading controlHints text', ! is_wp_error( $heading_schema ) && isset( $heading_schema['controlHints']['text']['control'] ) && 'text' === $heading_schema['controlHints']['text']['control'] );
	$tracker_schema = vb_mcp_exec( 'velocita/get-widget-schema', array( 'type' => 'progress_tracker' ) );
	vb_mcp_t( 'get-widget-schema controlHints enum', ! is_wp_error( $tracker_schema ) && isset( $tracker_schema['controlHints']['orientation']['enum'] ) && in_array( 'vertical', $tracker_schema['controlHints']['orientation']['enum'], true ) );
	vb_mcp_t( 'get-widget-schema controlHints min/max', ! is_wp_error( $tracker_schema ) && isset( $tracker_schema['controlHints']['activeStep']['minimum'] ) && 1 === (int) $tracker_schema['controlHints']['activeStep']['minimum'] );
	$list_has_hints = false;
	if ( ! is_wp_error( $schemas ) ) {
		foreach ( $schemas['widgets'] as $widget ) {
			if ( isset( $widget['controlHints'] ) ) {
				$list_has_hints = true;
				break;
			}
		}
	}
	vb_mcp_t( 'list-widget-schemas omite controlHints', ! $list_has_hints );
	$bad_schema = vb_mcp_exec( 'velocita/get-widget-schema', array( 'type' => 'no_existe' ) );
	vb_mcp_t( 'get-widget-schema invalido 404', is_wp_error( $bad_schema ) && 404 === vb_mcp_status( $bad_schema ) && 'velocita_mcp_widget_not_found' === $bad_schema->get_error_code() );

	WP_CLI::log( 'validate-document' );
	$valid_tree = vb_mcp_exec( 'velocita/validate-document', array(
		'elements' => array(
			array(
				'id'       => 'val-sec',
				'type'     => 'section',
				'content'  => array(),
				'children' => array(
					array( 'id' => 'val-h1', 'type' => 'heading', 'content' => array( 'text' => 'Hola' ) ),
				),
			),
		),
	) );
	vb_mcp_t( 'validate-document valido', ! is_wp_error( $valid_tree ) && true === $valid_tree['valid'] && 2 === (int) $valid_tree['count'] && 2 === (int) $valid_tree['maxDepth'] && array() === $valid_tree['errors'] );
	$invalid_tree = vb_mcp_exec( 'velocita/validate-document', array(
		'elements' => array(
			array( 'id' => 'dup', 'type' => 'heading', 'content' => array() ),
			array( 'id' => 'dup', 'type' => 'no_existe', 'content' => array() ),
		),
	) );
	vb_mcp_t( 'validate-document invalido', ! is_wp_error( $invalid_tree ) && false === $invalid_tree['valid'] && ! empty( $invalid_tree['errors'] ) );
	$invalid_codes = ! is_wp_error( $invalid_tree ) ? array_column( $invalid_tree['errors'], 'code' ) : array();
	vb_mcp_t( 'validate-document errores con code/path', in_array( 'duplicate_id', $invalid_codes, true ) && in_array( 'unknown_type', $invalid_codes, true ) && isset( $invalid_tree['errors'][0]['path'], $invalid_tree['errors'][0]['message'] ) );
	$strict_tree = vb_mcp_exec( 'velocita/validate-document', array(
		'elements' => array( array( 'id' => 'warn', 'type' => 'heading', 'content' => 'no-objeto' ) ),
		'strict'   => true,
	) );
	vb_mcp_t( 'validate-document strict convierte warnings', ! is_wp_error( $strict_tree ) && false === $strict_tree['valid'] && ! empty( $strict_tree['errors'] ) && 'content_not_array' === $strict_tree['errors'][0]['code'] );
	$bad_validate = vb_mcp_exec( 'velocita/validate-document', array( 'elements' => 'no-json' ) );
	vb_mcp_t( 'validate-document input invalido', is_wp_error( $bad_validate ) );

	$design = vb_mcp_exec( 'velocita/get-design-system' );
	vb_mcp_t( 'get-design-system', ! is_wp_error( $design ) && isset( $design['design_system'], $design['breakpoints'] ) );

	WP_CLI::log( 'Crear y actualizar documento' );
	$elements = array(
		array(
			'id'       => 'mcp-sec',
			'type'     => 'section',
			'content'  => array(),
			'style'    => array(),
			'children' => array(
				array( 'id' => 'mcp-h1', 'type' => 'heading', 'content' => array( 'text' => 'Hola MCP' ), 'style' => array() ),
			),
		),
	);
	$create = vb_mcp_exec( 'velocita/create-document', array(
		'title'    => 'VB MCP TEST',
		'type'     => 'page',
		'status'   => 'draft',
		'elements' => $elements,
	) );
	vb_mcp_t( 'create-document devuelve documento', ! is_wp_error( $create ) && ! empty( $create['id'] ), is_wp_error( $create ) ? $create->get_error_message() : '' );
	$doc_id = ! is_wp_error( $create ) && ! empty( $create['id'] ) ? (int) $create['id'] : 0;
	if ( $doc_id > 0 ) {
		$GLOBALS['vb_mcp_created'][] = $doc_id;
	}
	vb_mcp_t( 'create-document queda en draft', $doc_id > 0 && 'draft' === get_post_status( $doc_id ) );
	vb_mcp_t( 'create-document guarda elementos', 2 === velocita_builder_count_elements( velocita_mcp_get_elements( $doc_id ) ) );

	$get = vb_mcp_exec( 'velocita/get-document', array( 'id' => $doc_id ) );
	vb_mcp_t( 'get-document devuelve modified/edit_url', ! is_wp_error( $get ) && ! empty( $get['modified'] ) && false !== strpos( $get['edit_url'], 'velocita_post_id=' ) );
	$modified = ! is_wp_error( $get ) ? $get['modified'] : '';

	$update = vb_mcp_exec( 'velocita/update-document', array(
		'id'                => $doc_id,
		'expected_modified' => $modified,
		'title'             => 'VB MCP TEST 2',
	) );
	vb_mcp_t( 'update-document cambia titulo', ! is_wp_error( $update ) && 'VB MCP TEST 2' === get_the_title( $doc_id ), is_wp_error( $update ) ? $update->get_error_message() : '' );

	$conflict = vb_mcp_exec( 'velocita/update-document', array(
		'id'                => $doc_id,
		'expected_modified' => '2000-01-01T00:00:00+00:00',
		'title'             => 'No debe aplicarse',
	) );
	vb_mcp_t( 'conflicto 409', 409 === vb_mcp_status( $conflict ) );

	WP_CLI::log( 'manage-elements' );
	$insert = vb_mcp_exec( 'velocita/manage-elements', array(
		'document_id' => $doc_id,
		'operation'   => 'insert',
		'parent_id'   => 'mcp-sec',
		'index'       => 1,
		'element'     => array( 'id' => 'mcp-h2', 'type' => 'heading', 'content' => array( 'text' => 'Dos' ), 'style' => array() ),
	) );
	vb_mcp_t( 'insert devuelve changed_ids', ! is_wp_error( $insert ) && in_array( 'mcp-h2', $insert['changed_ids'], true ), is_wp_error( $insert ) ? $insert->get_error_message() : '' );

	$patch = vb_mcp_exec( 'velocita/manage-elements', array(
		'document_id' => $doc_id,
		'operation'   => 'update',
		'element_id'  => 'mcp-h2',
		'element'     => array( 'content' => array( 'text' => 'Dos actualizado' ) ),
	) );
	$read = vb_mcp_exec( 'velocita/get-document', array( 'id' => $doc_id ) );
	$path = ! is_wp_error( $read ) ? velocita_mcp_find_element_path( $read['elements'], 'mcp-h2' ) : null;
	vb_mcp_t( 'update elemento aplica merge', null !== $path && 'Dos actualizado' === $path['element']['content']['text'] );

	$move = vb_mcp_exec( 'velocita/manage-elements', array(
		'document_id' => $doc_id,
		'operation'   => 'move',
		'element_id'  => 'mcp-h2',
		'parent_id'   => 0,
		'index'       => 0,
	) );
	$read = vb_mcp_exec( 'velocita/get-document', array( 'id' => $doc_id ) );
	vb_mcp_t( 'move coloca el elemento en root', ! is_wp_error( $read ) && isset( $read['elements'][0]['id'] ) && 'mcp-h2' === $read['elements'][0]['id'] );

	$remove = vb_mcp_exec( 'velocita/manage-elements', array(
		'document_id' => $doc_id,
		'operation'   => 'remove',
		'element_id'  => 'mcp-h2',
	) );
	vb_mcp_t( 'remove elimina el elemento', ! is_wp_error( $remove ) && 2 === (int) $remove['elements_count'], is_wp_error( $remove ) ? $remove->get_error_message() : wp_json_encode( $remove ) );

	WP_CLI::log( 'Read-only y permisos' );
	update_option( 'velocita_mcp_read_only', '1', false );
	$blocked = vb_mcp_exec( 'velocita/update-document', array( 'id' => $doc_id, 'title' => 'Bloqueado' ) );
	vb_mcp_t( 'read-only bloquea writes', is_wp_error( $blocked ) && in_array( $blocked->get_error_code(), array( 'ability_invalid_permissions', 'velocita_mcp_read_only' ), true ), is_wp_error( $blocked ) ? $blocked->get_error_code() : 'no-error' );
	update_option( 'velocita_mcp_read_only', '0', false );

	$sub_id = wp_insert_user( array(
		'user_login' => 'vb_mcp_sub_' . strtolower( wp_generate_password( 6, false, false ) ),
		'user_pass'  => wp_generate_password( 20, true, true ),
		'role'       => 'subscriber',
	) );
	if ( is_wp_error( $sub_id ) || ! $sub_id ) {
		$sub_id = 0;
	} else {
		$GLOBALS['vb_mcp_users'][] = $sub_id;
	}
	if ( $sub_id ) {
		wp_set_current_user( $sub_id );
		$sub_read = vb_mcp_exec( 'velocita/get-site-info' );
		vb_mcp_t( 'subscriber sin permiso', is_wp_error( $sub_read ) && in_array( $sub_read->get_error_code(), array( 'ability_invalid_permissions', 'velocita_mcp_disabled' ), true ), is_wp_error( $sub_read ) ? $sub_read->get_error_code() : 'no-error' );
		wp_set_current_user( $admin_id );
	}

	update_option( 'velocita_mcp_allow_publish', '1', false );
	$deny_publish = function ( $allcaps, $caps, $args, $user ) {
		if ( in_array( 'publish_pages', (array) $caps, true ) ) {
			$allcaps['publish_pages'] = false;
		}
		return $allcaps;
	};
	add_filter( 'user_has_cap', $deny_publish, 10, 4 );
	$no_publish = vb_mcp_exec( 'velocita/publish-document', array( 'id' => $doc_id, 'status' => 'publish' ) );
	vb_mcp_t( 'publish sin capacidad bloqueado', is_wp_error( $no_publish ) && 'publish' !== get_post_status( $doc_id ), is_wp_error( $no_publish ) ? $no_publish->get_error_code() : 'no-error' );
	remove_filter( 'user_has_cap', $deny_publish, 10 );
	$deny_publish = null;

	$publish = vb_mcp_exec( 'velocita/publish-document', array( 'id' => $doc_id, 'status' => 'publish' ) );
	vb_mcp_t( 'publish con capacidad', ! is_wp_error( $publish ) && 'publish' === get_post_status( $doc_id ) );

	$preview = vb_mcp_exec( 'velocita/create-preview-link', array( 'id' => $doc_id ) );
	vb_mcp_t( 'preview link devuelve url', ! is_wp_error( $preview ) && ! empty( $preview['url'] ) );

	$list = vb_mcp_exec( 'velocita/list-documents', array( 'type' => 'page', 'per_page' => 5 ) );
	vb_mcp_t( 'list-documents filtra paginas', ! is_wp_error( $list ) && $list['total'] >= 1 );
	$list_invalid = vb_mcp_exec( 'velocita/list-documents', array( 'type' => 'page', 'per_page' => 0, 'page' => 0 ) );
	vb_mcp_t( 'list-documents rechaza page/per_page 0', is_wp_error( $list_invalid ) );
	$list_max = vb_mcp_exec( 'velocita/list-documents', array( 'per_page' => 500 ) );
	vb_mcp_t( 'list-documents rechaza per_page >100', is_wp_error( $list_max ) );
	$list_small = vb_mcp_exec( 'velocita/list-documents', array( 'type' => 'page', 'per_page' => 1, 'page' => 1 ) );
	vb_mcp_t( 'list-documents pagina 1 con 1 item', ! is_wp_error( $list_small ) && 1 === (int) $list_small['page'] && 1 === (int) $list_small['per_page'] && count( $list_small['documents'] ) <= 1 );
	$list_full = vb_mcp_exec( 'velocita/list-documents', array( 'per_page' => 100 ) );
	vb_mcp_t( 'list-documents per_page 100', ! is_wp_error( $list_full ) && 100 === (int) $list_full['per_page'] && isset( $list_full['total'] ) && $list_full['total'] >= count( $list_full['documents'] ) );

} catch ( Throwable $e ) {
	$GLOBALS['vb_mcp_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	if ( null !== $deny_publish ) {
		remove_filter( 'user_has_cap', $deny_publish, 10 );
	}

	foreach ( array_unique( $GLOBALS['vb_mcp_created'] ) as $id ) {
		if ( $id > 0 ) {
			wp_delete_post( $id, true );
		}
	}
	if ( ! function_exists( 'wp_delete_user' ) ) {
		require_once ABSPATH . 'wp-admin/includes/user.php';
	}
	foreach ( array_unique( $GLOBALS['vb_mcp_users'] ) as $user_id ) {
		if ( $user_id > 0 && $user_id !== $admin_id ) {
			wp_delete_user( $user_id );
		}
	}

	update_option( 'velocita_mcp_enabled', '0', false );
	update_option( 'velocita_mcp_read_only', '1', false );
	update_option( 'velocita_mcp_allow_publish', '0', false );
	delete_transient( 'velocita_mcp_app_password_' . $admin_id );
	wp_set_current_user( $admin_id );
}

$fail = count( $GLOBALS['vb_mcp_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_mcp_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
