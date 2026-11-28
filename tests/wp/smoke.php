<?php
/**
 * Tests de integracion de Velocita Builder dentro de un WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/smoke.php --user=<id-admin>
 *
 * Llama a los handlers AJAX reales. No envia correos (pre_wp_mail).
 * Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/smoke.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Smoke_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_Smoke_Die(); }; } );
add_filter( 'pre_wp_mail', '__return_true' );

$GLOBALS['vb_ok'] = 0;
$GLOBALS['vb_fail'] = array();
$GLOBALS['vb_created'] = array();
$admin_id = get_current_user_id();

function vb_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}
/** Llama a un handler AJAX con $_POST como lo deja WordPress (con barras). */
function vb_ajax( $fn, array $post, $nonce_action = 'velocita_builder_action', $nonce_field = 'nonce' ) {
	$_POST = $_REQUEST = wp_slash( array_merge( array( $nonce_field => wp_create_nonce( $nonce_action ) ), $post ) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Smoke_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}
function vb_els( $id ) {
	return velocita_builder_decode_json_value( get_post_meta( $id, '_velocita_elements_json', true ) );
}
function vb_fixture( $type, $status, $title, $elements, $meta_key = '_velocita_elements_json' ) {
	$id = wp_insert_post( array( 'post_type' => $type, 'post_status' => $status, 'post_title' => $title ) );
	update_post_meta( $id, $meta_key, wp_slash( wp_json_encode( $elements ) ) );
	$GLOBALS['vb_created'][] = $id;
	return $id;
}
function vb_reset_rate_limit() {
	delete_transient( 'velocita_form_rl_' . md5( velocita_builder_client_ip() ) );
}

try {
	WP_CLI::log( 'Guardar, revisiones y duplicar' );
	$els = array(
		array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Página "con comillas" ñandú' ), 'style' => array() ),
		array( 'id' => 'hb', 'type' => 'html_block', 'content' => array( 'html' => '<div>x</div><script>window.vbok=1</script>' ), 'style' => array( 'customCss' => 'background:url(a.png);' ) ),
		array( 'id' => 'sec', 'type' => 'section', 'content' => array(), 'style' => array( 'htmlTag' => 'img src=x onerror=alert(1)' ), 'children' => array() ),
		array( 'id' => 'bt', 'type' => 'button', 'content' => array( 'text' => 'Ir', 'linkUrl' => 'javascript:alert(1)', 'items' => array( array( 'url' => '{post_url}' ) ) ), 'style' => array() ),
	);
	$r   = vb_ajax( 'velocita_builder_ajax_save_page', array( 'post_id' => '', 'title' => 'VB SMOKE', 'status' => 'draft', 'elements' => wp_json_encode( $els ) ) );
	$pid = intval( $r['data']['post_id'] ?? 0 );
	if ( $pid ) {
		$GLOBALS['vb_created'][] = $pid;
	}
	vb_t( 'save_page crea la pagina', $pid > 0, wp_json_encode( $r ) );
	$saved = vb_els( $pid );
	vb_t( 'acentos y comillas intactos', ( $saved[0]['content']['text'] ?? '' ) === 'Página "con comillas" ñandú' );
	vb_t( 'admin: vbTrusted y <script> conservado', ! empty( $saved[1]['vbTrusted'] ) && false !== strpos( $saved[1]['content']['html'], '<script>' ) );
	vb_t( 'javascript: eliminado, {post_url} conservado', '' === ( $saved[3]['content']['linkUrl'] ?? 'x' ) && '{post_url}' === ( $saved[3]['content']['items'][0]['url'] ?? '' ) );
	vb_t( 'htmlTag malicioso no se renderiza', false === stripos( velocita_builder_render_elements( $saved, $pid ), 'onerror' ) );

	$revs = wp_get_post_revisions( $pid );
	$rev1 = $revs ? reset( $revs ) : null;
	vb_t( 'revision con datos del builder', $rev1 && '' !== get_metadata( 'post', $rev1->ID, '_velocita_elements_json', true ) );
	$els2 = $els;
	$els2[0]['content']['text'] = 'Versión 2';
	vb_ajax( 'velocita_builder_ajax_save_page', array( 'post_id' => (string) $pid, 'title' => 'VB SMOKE', 'status' => 'draft', 'elements' => wp_json_encode( $els2 ) ) );
	$list = vb_ajax( 'velocita_builder_ajax_get_revisions', array( 'post_id' => $pid ) )['data']['revisions'] ?? array();
	vb_t( 'dos revisiones distintas', 2 === count( $list ) && ( $list[0]['elements'][0]['content']['text'] ?? 'a' ) !== ( $list[1]['elements'][0]['content']['text'] ?? 'a' ) );
	vb_t( 'el meta de la pagina no se duplica', 1 === count( get_post_meta( $pid, '_velocita_elements_json', false ) ) );
	$old = end( $list );
	vb_ajax( 'velocita_builder_ajax_restore_revision', array( 'post_id' => $pid, 'revision_id' => $old['id'] ?? 0 ) );
	vb_t( 'restaurar devuelve la version 1', ( vb_els( $pid )[0]['content']['text'] ?? '' ) === 'Página "con comillas" ñandú' );
	for ( $i = 0; $i < 18; $i++ ) {
		wp_update_post( array( 'ID' => $pid, 'post_title' => 'VB SMOKE ' . $i ) );
	}
	vb_t( 'purgar revisiones fuera del builder conserva los elementos', ! empty( vb_els( $pid ) ) );
	vb_t( 'revisiones limitadas', count( wp_get_post_revisions( $pid ) ) <= 15 );
	$dup = intval( vb_ajax( 'velocita_builder_ajax_duplicate_page', array( 'post_id' => $pid ) )['data']['page']['id'] ?? 0 );
	if ( $dup ) {
		$GLOBALS['vb_created'][] = $dup;
	}
	vb_t( 'duplicado identico', $dup && vb_els( $dup ) === vb_els( $pid ) );

	WP_CLI::log( 'Permisos y confianza por autor' );
	$strip = function ( $caps ) { $caps['unfiltered_html'] = false; return $caps; };
	add_filter( 'user_has_cap', $strip );
	$u = velocita_builder_sanitize_elements( $els );
	vb_t( 'autor sin unfiltered_html: script y url() eliminados', empty( $u[1]['vbTrusted'] ) && false === strpos( $u[1]['content']['html'], '<script' ) && false === strpos( $u[1]['style']['customCss'], 'url(' ) );
	vb_t( 'permiso code exige unfiltered_html', ! velocita_builder_user_can( 'code' ) );
	remove_filter( 'user_has_cap', $strip );
	vb_t( 'render no confiable igual aunque lo vea un admin', false === strpos( velocita_builder_render_elements( array( $u[1] ), $pid ), '<script' ) );

	WP_CLI::log( 'Endpoints publicos (como visitante)' );
	$loop      = array( 'id' => 'LoopSmoke', 'type' => 'loop_grid', 'content' => array( 'queryPostType' => 'post', 'queryLimit' => 1, 'paginationType' => 'load_more' ), 'style' => array(), 'children' => array() );
	$form      = array( 'id' => 'form-smoke', 'type' => 'form', 'content' => array( 'text' => 'F', 'emailTo' => 'test@example.com', 'formRecaptcha' => false, 'formFields' => array( array( 'id' => 'a', 'type' => 'text', 'label' => 'Nombre', 'name' => 'nombre', 'required' => true, 'width' => '100', 'step' => 1 ) ) ), 'style' => array() );
	$page      = vb_fixture( 'page', 'publish', 'VB SMOKE PAGE', array( array( 'id' => 'titulo', 'type' => 'heading', 'content' => array( 'text' => 'x' ), 'style' => array() ) ) );
	$layout    = vb_fixture( 'velocita_layout', 'publish', 'VB SMOKE LAYOUT', array( array( 'id' => 's', 'type' => 'section', 'content' => array(), 'style' => array(), 'children' => array( $loop, $form ) ) ) );
	$draft     = vb_fixture( 'velocita_layout', 'draft', 'VB SMOKE DRAFT', array( array( 'id' => 'LoopDraft', 'type' => 'loop_grid', 'content' => array(), 'style' => array() ), array( 'id' => 'form-draft', 'type' => 'form', 'content' => $form['content'], 'style' => array() ) ) );

	wp_set_current_user( 0 );
	$lm = function ( $loop_id, $extra = array() ) use ( $page ) {
		return vb_ajax( 'velocita_builder_ajax_load_more_posts', array_merge( array( 'post_id' => $page, 'loop_id' => $loop_id, 'page' => 1 ), $extra ), 'velocita_load_more' );
	};
	vb_t( 'load_more: loop guardado en layout (indice)', ! empty( $lm( 'loopsmoke' )['success'] ) );
	vb_t( 'load_more: loop inventado rechazado (ignora query del cliente)', empty( $lm( 'no-existe', array( 'query' => '{"queryPostType":"page"}', 'children' => '[]', 'template_id' => '1' ) )['success'] ) );
	vb_t( 'load_more: loop de un borrador rechazado', empty( $lm( 'loopdraft' )['success'] ) );

	$sub = function ( $element_id ) use ( $page ) {
		vb_reset_rate_limit();
		return vb_ajax( 'velocita_builder_submit_form', array( 'vb_element_id' => $element_id, 'vb_post_id' => $page, 'vb_field_nombre' => 'x' ), 'velocita_form_action', 'vb_form_nonce' );
	};
	vb_t( 'formulario en layout publicado aceptado', ! empty( $sub( 'form-smoke' )['success'] ) );
	vb_t( 'formulario en borrador rechazado', empty( $sub( 'form-draft' )['success'] ) );
	vb_t( 'id de un elemento que no es formulario rechazado', empty( $sub( 'titulo' )['success'] ) );

	// reCAPTCHA falla cerrado
	add_filter( 'pre_option_velocita_recaptcha_secret_key', function () { return 'secret'; } );
	add_filter( 'pre_option_velocita_recaptcha_site_key', function () { return 'site'; } );
	$form_rc = $form;
	$form_rc['id'] = 'form-rc';
	$form_rc['content']['formRecaptcha'] = true;
	update_post_meta( $layout, '_velocita_elements_json', wp_slash( wp_json_encode( array( array( 'id' => 's', 'type' => 'section', 'content' => array(), 'style' => array(), 'children' => array( $loop, $form, $form_rc ) ) ) ) ) );
	$google = function ( $response ) {
		remove_all_filters( 'pre_http_request' );
		add_filter( 'pre_http_request', function ( $pre, $args, $url ) use ( $response ) { return false !== strpos( $url, 'recaptcha' ) ? $response : $pre; }, 10, 3 );
	};
	$sub_rc = function () use ( $page ) {
		vb_reset_rate_limit();
		return vb_ajax( 'velocita_builder_submit_form', array( 'vb_element_id' => 'form-rc', 'vb_post_id' => $page, 'vb_field_nombre' => 'x', 'vb_recaptcha' => 'token' ), 'velocita_form_action', 'vb_form_nonce' );
	};
	$ok_body = function ( $b ) { return array( 'headers' => array(), 'body' => wp_json_encode( $b ), 'response' => array( 'code' => 200, 'message' => 'OK' ), 'cookies' => array() ); };
	$google( new WP_Error( 'http_request_failed', 'timeout' ) );
	vb_t( 'reCAPTCHA: Google sin respuesta -> rechazado', empty( $sub_rc()['success'] ) );
	$google( $ok_body( array( 'success' => true, 'score' => 0.9, 'action' => 'login' ) ) );
	vb_t( 'reCAPTCHA: token de otra accion -> rechazado', empty( $sub_rc()['success'] ) );
	$google( $ok_body( array( 'success' => true, 'score' => 0.9, 'action' => 'velocita_form' ) ) );
	vb_t( 'reCAPTCHA: token valido -> aceptado', ! empty( $sub_rc()['success'] ) );
	remove_all_filters( 'pre_http_request' );

	wp_set_current_user( $admin_id );
	wp_trash_post( $layout );
	wp_set_current_user( 0 );
	vb_t( 'layout en la papelera: su loop ya no se encuentra', empty( $lm( 'loopsmoke' )['success'] ) );
	wp_set_current_user( $admin_id );

	WP_CLI::log( 'iframes y Maps' );
	$k = velocita_builder_kses( '<iframe src="https://www.youtube.com/embed/x" sandbox="allow-top-navigation"></iframe>', false );
	vb_t( 'iframe: sandbox del autor reemplazado', false === strpos( $k, 'allow-top-navigation' ) && 1 === substr_count( $k, 'sandbox=' ) );
	$k = velocita_builder_kses( '<iframe src="' . home_url( '/x/' ) . '"></iframe>', false );
	vb_t( 'iframe del propio sitio sin allow-same-origin', false === strpos( $k, 'allow-same-origin' ) );
	$maps = velocita_builder_render_element( array( 'id' => 'm', 'type' => 'google_maps', 'content' => array( 'url' => 'https://evil.example/' ), 'style' => array(), 'vbTrusted' => false ), $page, 0 );
	vb_t( 'Maps: dominio no permitido no genera iframe', false === strpos( $maps, '<iframe' ) );
} catch ( Throwable $e ) {
	$GLOBALS['vb_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );
	foreach ( array_unique( $GLOBALS['vb_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $rv ) {
			wp_delete_post_revision( $rv->ID );
		}
		wp_delete_post( $id, true );
	}
	global $wpdb;
	$wpdb->query( "DELETE FROM " . velocita_builder_submissions_table() . " WHERE form_id IN ('form-smoke','form-rc','form-draft')" );
	WP_CLI::log( 'Limpieza: ' . count( array_unique( $GLOBALS['vb_created'] ) ) . ' posts temporales borrados' );
}

$fail = count( $GLOBALS['vb_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
