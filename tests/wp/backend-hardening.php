<?php
/**
 * Tests de integracion del endurecimiento backend 1.10.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/backend-hardening.php --user=<id-admin>
 *
 * Cubre: plantillas privadas (REST/consulta/sitemap), precedencia de
 * condiciones catch-all vs especifica, borrado y purga de envios y conflicto
 * optimista 409 (AJAX y REST). Sale con codigo 1 si algo falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/backend-hardening.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}
if ( function_exists( 'wp_raise_memory_limit' ) ) {
	wp_raise_memory_limit( 'admin' );
}

class VB_BH_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_BH_Die(); }; } );
add_filter( 'pre_wp_mail', '__return_true' );

$GLOBALS['vb_bh_ok']      = 0;
$GLOBALS['vb_bh_fail']    = array();
$GLOBALS['vb_bh_created'] = array();
$GLOBALS['vb_bh_files']   = array();
$admin_id                 = get_current_user_id();

function vb_bh_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_bh_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_bh_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}
function vb_bh_ajax( $fn, array $post, $nonce_action = 'velocita_builder_action', $nonce_field = 'nonce' ) {
	$_POST = $_REQUEST = wp_slash( array_merge( array( $nonce_field => wp_create_nonce( $nonce_action ) ), $post ) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_BH_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}
function vb_bh_els( $id ) {
	return velocita_builder_decode_json_value( get_post_meta( $id, '_velocita_elements_json', true ) );
}
function vb_bh_fixture( $type, $status, $title, $elements, $args = array() ) {
	$args = array_merge( array( 'post_type' => $type, 'post_status' => $status, 'post_title' => $title ), $args );
	$id   = wp_insert_post( $args );
	if ( is_wp_error( $id ) || ! $id ) {
		throw new Exception( 'No se pudo crear el fixture ' . $type );
	}
	update_post_meta( $id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	$GLOBALS['vb_bh_created'][] = $id;
	return $id;
}
function vb_bh_layout( $title, $type, $conditions, $date ) {
	$id = vb_bh_fixture( 'velocita_layout', 'publish', $title, array( array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => $title ), 'style' => array() ) ), array(
		'post_date'     => $date,
		'post_date_gmt' => get_gmt_from_date( $date ),
	) );
	update_post_meta( $id, '_velocita_template_type', $type );
	update_post_meta( $id, '_velocita_template_conditions', wp_slash( wp_json_encode( $conditions ) ) );
	return $id;
}
function vb_bh_private_file( $name ) {
	$uploads = wp_upload_dir( null, false );
	$dir     = trailingslashit( $uploads['basedir'] ) . 'velocita-private/forms/2026/01';
	wp_mkdir_p( $dir );
	$abs = trailingslashit( $dir ) . $name;
	file_put_contents( $abs, 'vb test' );
	$GLOBALS['vb_bh_files'][] = $abs;
	return array(
		'abs'      => $abs,
		'relative' => 'velocita-private/forms/2026/01/' . $name,
	);
}
function vb_bh_reset_limits() {
	foreach ( array( 'save_page', 'autosave', 'rest_autosave', 'delete_page', 'list_pages', 'duplicate_page' ) as $action ) {
		delete_transient( 'velocita_rl_' . $action . '_' . get_current_user_id() );
	}
}

global $wpdb;
$table       = velocita_builder_submissions_table();
$audit_table = velocita_builder_audit_table();
$audit_max   = 0;
if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $audit_table ) ) ) === $audit_table ) {
	$audit_max = (int) $wpdb->get_var( "SELECT MAX(id) FROM {$audit_table}" );
}
$form_ids = array( 'vb-bh-delete', 'vb-bh-purge', 'vb-bh-public' );
$prev_404 = isset( $GLOBALS['wp_query']->is_404 ) ? $GLOBALS['wp_query']->is_404 : false;

try {
	WP_CLI::log( 'Plantillas privadas' );
	$layout = vb_bh_layout( 'VB BH LAYOUT', 'vb-bh-private', array(), gmdate( 'Y-m-d H:i:s', time() - 3600 ) );
	$object = get_post_type_object( 'velocita_layout' );
	vb_bh_t( 'public = false', false === $object->public );
	vb_bh_t( 'publicly_queryable = false', false === $object->publicly_queryable );
	vb_bh_t( 'exclude_from_search = true', true === $object->exclude_from_search );
	vb_bh_t( 'show_in_rest = false', false === $object->show_in_rest );
	vb_bh_t( 'show_ui se mantiene', true === $object->show_ui );

	$req = new WP_REST_Request( 'GET', '/wp/v2/velocita_layout' );
	$res = rest_do_request( $req );
	vb_bh_t( 'REST /wp/v2/velocita_layout no existe', 404 === $res->get_status(), 'status ' . $res->get_status() );

	$preview = (string) get_preview_post_link( $layout );
	vb_bh_t( 'get_preview_post_link devuelve URL para editores', '' !== $preview && false !== strpos( $preview, 'velocita_preview_layout=' . $layout ), $preview );

	$sitemap_types = apply_filters( 'wp_sitemaps_post_types', array(
		'velocita_layout' => $object,
		'page'            => get_post_type_object( 'page' ),
	) );
	vb_bh_t( 'sitemap: velocita_layout excluido', ! isset( $sitemap_types['velocita_layout'] ) );
	$sitemap_args = apply_filters( 'wp_sitemaps_posts_query_args', array( 'post_type' => 'velocita_layout' ), 'velocita_layout' );
	vb_bh_t( 'sitemap: consulta defensiva vacia', isset( $sitemap_args['post__in'] ) && array( 0 ) === $sitemap_args['post__in'] );

	WP_CLI::log( 'CPT de widgets globales' );
	vb_bh_t( 'velocita_global registrado (<= 20 caracteres)', post_type_exists( 'velocita_global' ) );
	vb_bh_t( 'velocita_global_widget ya no se registra', ! post_type_exists( 'velocita_global_widget' ) );
	$sources = velocita_builder_element_index_sources();
	vb_bh_t( 'indice usa velocita_global', isset( $sources['velocita_global'] ) && ! isset( $sources['velocita_global_widget'] ) );
	$global_id   = 'gbl-vb-bh';
	$global_post = vb_bh_fixture( 'velocita_global', 'publish', 'VB BH GLOBAL', array() );
	update_post_meta( $global_post, '_velocita_global_element', wp_slash( wp_json_encode( array(
		'id'       => 'g',
		'type'     => 'heading',
		'globalId' => $global_id,
		'content'  => array( 'text' => 'Global' ),
		'style'    => array(),
	) ) ) );
	unset( $GLOBALS['velocita_globals_map'] );
	$globals = velocita_builder_get_global_widgets_map();
	vb_bh_t( 'mapa de widgets globales lee velocita_global', isset( $globals[ $global_id ] ) );

	WP_CLI::log( 'Precedencia catch-all vs especifica' );
	// Limpia fixtures de ejecuciones anteriores que pudieran haber quedado si
	// un test aborto antes de su finally.
	foreach ( get_posts( array( 'post_type' => array( 'velocita_layout', 'page' ), 'post_status' => 'any', 's' => 'VB BH', 'numberposts' => -1, 'fields' => 'ids' ) ) as $stale_id ) {
		wp_delete_post( (int) $stale_id, true );
	}
	$type      = 'vb-bh-header-' . strtolower( wp_generate_password( 6, false, false ) );
	$catchall  = vb_bh_layout( 'VB BH CATCHALL', $type, array(), gmdate( 'Y-m-d H:i:s', time() - 7200 ) );
	$specific  = vb_bh_layout( 'VB BH SPECIFIC', $type, array( array( 'type' => 'include', 'rule' => '404' ) ), gmdate( 'Y-m-d H:i:s', time() - 3600 ) );
	$GLOBALS['wp_query']->is_404 = true;
	$found = velocita_builder_find_matching_template( $type );
	vb_bh_t( 'con condicion coincidente gana la especifica', $found && (int) $found->ID === (int) $specific, ( $found ? 'ID ' . $found->ID : 'null' ) . ' esperado ' . $specific . ' catchall ' . $catchall );
	$GLOBALS['wp_query']->is_404 = false;
	$found = velocita_builder_find_matching_template( $type );
	vb_bh_t( 'sin coincidencia se usa el catch-all', $found && (int) $found->ID === (int) $catchall, ( $found ? 'ID ' . $found->ID : 'null' ) . ' esperado ' . $catchall . ' especifico ' . $specific );

	WP_CLI::log( 'Borrado y purga de envios' );
	$private = vb_bh_private_file( 'vb-bh-delete.txt' );
	$sub_id  = velocita_builder_insert_submission( 'vb-bh-delete', 0, 'VB BH DELETE', array( 'values' => array( 'x' => 'y' ) ), array( 'archivo' => array( 'path' => $private['relative'], 'name' => 'vb-bh-delete.txt' ) ), 'vb-bh@example.test' );
	vb_bh_t( 'envio creado', $sub_id > 0 );
	vb_bh_t( 'archivo privado creado', is_file( $private['abs'] ) );
	$deleted = velocita_builder_delete_submission( $sub_id );
	vb_bh_t( 'borrado individual devuelve true', true === $deleted );
	vb_bh_t( 'fila eliminada', null === $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$table} WHERE id = %d", $sub_id ) ) );
	vb_bh_t( 'archivo privado eliminado', ! is_file( $private['abs'] ) );

	$uploads = wp_upload_dir( null, false );
	$public_dir = trailingslashit( $uploads['basedir'] ) . 'vb-bh-public';
	wp_mkdir_p( $public_dir );
	$public_abs = trailingslashit( $public_dir ) . 'old-public.txt';
	file_put_contents( $public_abs, 'vb public test' );
	$GLOBALS['vb_bh_files'][] = $public_abs;
	$public_url  = trailingslashit( $uploads['baseurl'] ) . 'vb-bh-public/old-public.txt';
	$sub_public  = velocita_builder_insert_submission( 'vb-bh-public', 0, 'VB BH PUBLIC', array( 'values' => array( 'x' => 'y' ) ), array( 'archivo' => $public_url ), 'vb-bh@example.test' );
	$deleted_pub = velocita_builder_delete_submission( $sub_public );
	vb_bh_t( 'borrado de envio con URL publica antigua', true === $deleted_pub );
	vb_bh_t( 'fila con URL publica eliminada', null === $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$table} WHERE id = %d", $sub_public ) ) );
	vb_bh_t( 'archivo publico antiguo eliminado', ! is_file( $public_abs ) );
	vb_bh_t( 'path traversal en URL publica rechazado', '' === velocita_builder_public_submission_file_abspath( $uploads['baseurl'] . '/../../wp-config.php' ) );
	vb_bh_t( 'URL externa rechazada', '' === velocita_builder_public_submission_file_abspath( 'https://evil.test/x.txt' ) );

	$private2 = vb_bh_private_file( 'vb-bh-purge.txt' );
	$old_id   = velocita_builder_insert_submission( 'vb-bh-purge', 0, 'VB BH PURGE', array( 'values' => array( 'x' => 'y' ) ), array( 'archivo' => array( 'path' => $private2['relative'], 'name' => 'vb-bh-purge.txt' ) ), 'vb-bh@example.test' );
	$wpdb->update( $table, array( 'created_at' => gmdate( 'Y-m-d H:i:s', current_time( 'timestamp' ) - 400 * DAY_IN_SECONDS ) ), array( 'id' => $old_id ), array( '%s' ), array( '%d' ) );
	$purged = velocita_builder_run_forms_purge();
	vb_bh_t( 'purga diaria elimina al menos un envio', $purged >= 1, 'purged ' . $purged );
	vb_bh_t( 'envio antiguo eliminado', null === $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$table} WHERE id = %d", $old_id ) ) );
	vb_bh_t( 'archivo del envio antiguo eliminado', ! is_file( $private2['abs'] ) );

	WP_CLI::log( 'Accesibilidad de campos de formulario' );
	$field_html = velocita_builder_render_form_field( array(
		'id' => 'f-email', 'type' => 'email', 'label' => 'Email', 'name' => 'email', 'required' => true,
	) );
	vb_bh_t( 'input tiene id estable', false !== strpos( $field_html, 'id="vb-field-f-email"' ) );
	vb_bh_t( 'label apunta al input', false !== strpos( $field_html, 'for="vb-field-f-email"' ) );
	$radio_html = velocita_builder_render_form_field( array(
		'id' => 'f-plan', 'type' => 'radio', 'label' => 'Plan', 'name' => 'plan', 'options' => array( 'A', 'B' ),
	) );
	vb_bh_t( 'radio usa fieldset y legend', false !== strpos( $radio_html, '<fieldset' ) && false !== strpos( $radio_html, '<legend' ) );
	vb_bh_t( 'cada radio tiene label asociado', 2 === preg_match_all( '/<label for="vb-field-f-plan-[0-9]+"/', $radio_html ) );

	WP_CLI::log( 'Conflicto de guardado 409' );	$original = array( array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Original' ), 'style' => array() ) );
	$page     = vb_bh_fixture( 'page', 'draft', 'VB BH CONFLICT', $original );
	$changed  = array( array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Cambiado' ), 'style' => array() ) );

	vb_bh_reset_limits();
	$r = vb_bh_ajax( 'velocita_builder_ajax_save_page', array(
		'post_id'           => (string) $page,
		'title'             => 'VB BH CONFLICT',
		'status'            => 'draft',
		'elements'          => wp_json_encode( $changed ),
		'expected_modified' => '2000-01-01T00:00:00+00:00',
	) );
	vb_bh_t( 'AJAX save_page responde conflicto', empty( $r['success'] ) && 'velocita_conflict' === ( $r['data']['code'] ?? '' ), wp_json_encode( $r ) );
	vb_bh_t( 'AJAX conflicto no escribe elementos', vb_bh_els( $page ) === $original );

	$req = new WP_REST_Request( 'POST', '/velocita/v1/page/' . $page );
	$req->set_header( 'Content-Type', 'application/json' );
	$req->set_body( wp_json_encode( array( 'elements' => $changed, 'expected_modified' => '2000-01-01T00:00:00+00:00' ) ) );
	$res  = rest_do_request( $req );
	$data = $res->get_data();
	$code = is_wp_error( $data ) ? $data->get_error_code() : ( is_array( $data ) ? ( $data['code'] ?? '' ) : '' );
	vb_bh_t( 'REST autosave devuelve 409', 409 === $res->get_status(), 'status ' . $res->get_status() );
	vb_bh_t( 'REST autosave codigo velocita_conflict', 'velocita_conflict' === $code, 'code ' . $code );
	vb_bh_t( 'REST conflicto no escribe elementos', vb_bh_els( $page ) === $original );

	vb_bh_reset_limits();
	$current = velocita_builder_post_modified_gmt( $page );
	$r = vb_bh_ajax( 'velocita_builder_ajax_save_page', array(
		'post_id'           => (string) $page,
		'title'             => 'VB BH CONFLICT',
		'status'            => 'draft',
		'elements'          => wp_json_encode( $changed ),
		'expected_modified' => $current,
	) );
	vb_bh_t( 'save_page con marca actual se acepta', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_bh_t( 'respuesta exitosa incluye modified', ! empty( $r['data']['modified'] ), wp_json_encode( $r['data'] ?? array() ) );
} catch ( Throwable $e ) {
	$GLOBALS['vb_bh_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	$GLOBALS['wp_query']->is_404 = $prev_404;
	wp_set_current_user( $admin_id );

	foreach ( array_unique( $GLOBALS['vb_bh_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $rv ) {
			wp_delete_post_revision( $rv->ID );
		}
		wp_delete_post( $id, true );
	}
	foreach ( array_unique( $GLOBALS['vb_bh_files'] ) as $file ) {
		if ( is_file( $file ) ) {
			@unlink( $file );
		}
	}
	foreach ( $form_ids as $form_id ) {
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE form_id = %s", $form_id ) );
	}
	if ( $audit_table && $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $audit_table ) ) ) === $audit_table ) {
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$audit_table} WHERE id > %d", $audit_max ) );
	}
	vb_bh_reset_limits();
	WP_CLI::log( 'Limpieza: ' . count( array_unique( $GLOBALS['vb_bh_created'] ) ) . ' posts temporales borrados' );
}

$fail = count( $GLOBALS['vb_bh_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_bh_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
