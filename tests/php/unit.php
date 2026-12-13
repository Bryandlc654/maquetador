<?php
/**
 * Tests unitarios de PHP (sin WordPress). Ejecutar: npm run test:php
 * Cada bloque cubre un fallo real ya corregido para que no reaparezca.
 */
require __DIR__ . '/bootstrap.php';
if ( ! function_exists( 'sanitize_html_class' ) ) {
	function sanitize_html_class( $class, $fallback = '' ) {
		$class = preg_replace( '/[^A-Za-z0-9_-]/', '', (string) $class );
		return '' !== $class ? $class : $fallback;
	}
}
require VB_ROOT . '/includes/features/seo.php';
require VB_ROOT . '/includes/features/ab-testing.php';
require VB_ROOT . '/includes/features/breakpoints.php';
require VB_ROOT . '/includes/features/forms.php';
require VB_ROOT . '/includes/features/woocommerce.php';
require VB_ROOT . '/includes/editor/app.php';
require VB_ROOT . '/includes/editor/ajax-pages.php';
require VB_ROOT . '/includes/editor/ajax-templates.php';

/* ---------- JSON guardado ---------- */
vb_test( 'decode: JSON corrupto devuelve [] (antes: recursion infinita)', function () {
	vb_eq( array(), velocita_builder_decode_json_value( '{"a":' ) );
} );
vb_test( 'decode: valido con acentos escapados', function () {
	vb_eq( array( array( 't' => 'página' ) ), velocita_builder_decode_json_value( '[{"t":"página"}]' ) );
} );
vb_test( 'decode: con barras de mas', function () {
	vb_eq( array( array( 'a' => 'b' ) ), velocita_builder_decode_json_value( '[{\"a\":\"b\"}]' ) );
} );
vb_test( 'decode: vacio y arrays', function () {
	vb_eq( array(), velocita_builder_decode_json_value( '' ) );
	vb_eq( array( 1 ), velocita_builder_decode_json_value( array( 1 ) ) );
} );

/* ---------- URLs ---------- */
vb_test( 'url: esquemas peligrosos eliminados', function () {
	foreach ( array( 'javascript:alert(1)', " JaVa\tScRiPt:x", 'javascript&colon;x', 'vbscript:x', 'data:text/html;base64,xx' ) as $bad ) {
		vb_eq( '', velocita_builder_sanitize_url_value( $bad ), $bad );
	}
} );
vb_test( 'url: valores legitimos intactos', function () {
	foreach ( array( 'https://a.com/x?y=1', '{post_url}', '#contacto', '/tienda', 'tel:+51999', 'mailto:a@b.c', 'data:image/png;base64,xx' ) as $ok ) {
		vb_eq( $ok, velocita_builder_sanitize_url_value( $ok ), $ok );
	}
} );
vb_test( 'url: data URI gigante se descarta (evita HTML de MB)', function () {
	$large = 'data:image/png;base64,' . str_repeat( 'A', 70000 );
	vb_eq( '', velocita_builder_sanitize_url_value( $large ) );
	$small = 'data:image/png;base64,' . str_repeat( 'A', 1000 );
	vb_eq( $small, velocita_builder_sanitize_url_value( $small ) );
} );

/* ---------- Sanitizacion segun el autor (vbTrusted) ---------- */
$els = array(
	array( 'id' => 'hb', 'type' => 'html_block', 'content' => array( 'html' => '<div>x</div><script>1</script>' ), 'style' => array( 'customCss' => 'background:url(a.png);position:fixed;' ) ),
	array( 'id' => 'bt', 'type' => 'button', 'content' => array( 'text' => 'Ir', 'linkUrl' => 'javascript:x', 'items' => array( array( 'url' => 'vbscript:x' ) ) ), 'style' => array( 'color' => 'red;}body{x:1' ),
		'customAttributes' => array( array( 'name' => 'data-ok', 'value' => '1' ), array( 'name' => 'onclick', 'value' => 'x' ), array( 'name' => 'data-vb-x', 'value' => '1' ) ) ),
);
vb_test( 'autor sin unfiltered_html: todo saneado y vbTrusted=false', function () use ( $els ) {
	vb_test_set_caps( array() );
	$out = velocita_builder_sanitize_elements( $els );
	vb_eq( false, $out[0]['vbTrusted'] );
	vb_true( false === strpos( $out[0]['content']['html'], '<script' ), 'script no eliminado' );
	vb_true( false === strpos( $out[0]['style']['customCss'], 'url(' ), 'url() no eliminado' );
	vb_true( false !== strpos( $out[0]['style']['customCss'], 'position: relative' ), 'position:fixed no neutralizado' );
	vb_eq( '', $out[1]['content']['linkUrl'] );
	vb_eq( '', $out[1]['content']['items'][0]['url'] );
	vb_eq( 'red;bodyx:1', $out[1]['style']['color'] );
	vb_eq( array( array( 'name' => 'data-ok', 'value' => '1' ) ), $out[1]['customAttributes'] );
} );
vb_test( 'autor con unfiltered_html: conserva script y url() del CSS', function () use ( $els ) {
	vb_test_set_caps( array( 'unfiltered_html' ) );
	$out = velocita_builder_sanitize_elements( $els );
	vb_eq( true, $out[0]['vbTrusted'] );
	vb_true( false !== strpos( $out[0]['content']['html'], '<script>1</script>' ) );
	vb_true( false !== strpos( $out[0]['style']['customCss'], 'url(a.png)' ) );
	vb_eq( '', $out[1]['content']['linkUrl'], 'javascript: se elimina siempre' );
	vb_test_set_caps( array() );
} );
vb_test( 'vbTrusted enviado por el cliente se sobrescribe', function () {
	vb_test_set_caps( array() );
	$out = velocita_builder_sanitize_elements( array( array( 'id' => 'a', 'type' => 'html_block', 'vbTrusted' => true, 'content' => array( 'html' => '<script>1</script>' ) ) ) );
	vb_eq( false, $out[0]['vbTrusted'] );
} );

/* ---------- iframes ---------- */
vb_test( 'iframe: sandbox del autor reemplazado por el del servidor', function () {
	$k = velocita_builder_kses( '<iframe src="https://www.youtube.com/embed/x" sandbox="allow-top-navigation"></iframe>', false );
	vb_true( false === strpos( $k, 'allow-top-navigation' ), $k );
	vb_eq( 1, substr_count( $k, 'sandbox=' ) );
	vb_true( false !== strpos( $k, 'allow-same-origin' ), 'YouTube necesita allow-same-origin' );
} );
vb_test( 'iframe: mismo sitio sin allow-same-origin', function () {
	$k = velocita_builder_kses( '<iframe src="https://example.com/pagina"></iframe>', false );
	vb_true( false !== strpos( $k, 'sandbox=' ) && false === strpos( $k, 'allow-same-origin' ), $k );
} );
vb_test( 'iframe: dominio no permitido -> about:blank', function () {
	vb_true( false !== strpos( velocita_builder_kses( '<iframe src="https://evil.test/x"></iframe>', false ), 'about:blank' ) );
} );
vb_test( 'iframe: autor confiable sin cambios', function () {
	$k = velocita_builder_kses( '<iframe src="https://evil.test/x"></iframe>', true );
	vb_true( false !== strpos( $k, 'evil.test' ) && false === strpos( $k, 'sandbox' ), $k );
} );
vb_test( 'is_same_site_url', function () {
	vb_eq( true, velocita_builder_is_same_site_url( '/ruta' ) );
	vb_eq( true, velocita_builder_is_same_site_url( 'https://cdn.example.com/x' ) );
	vb_eq( false, velocita_builder_is_same_site_url( 'https://example.com.evil.test/' ) );
	vb_eq( false, velocita_builder_is_same_site_url( '//youtube.com/x' ) );
} );

/* ---------- Google Maps ---------- */
vb_test( 'maps: enlaces y direcciones -> URL de insercion', function () {
	$cases = array(
		'https://maps.google.com/?q=New+York' => 'https://maps.google.com/maps?q=New%20York&output=embed',
		'Av. Larco 123, Lima'                 => 'https://maps.google.com/maps?q=Av.%20Larco%20123%2C%20Lima&output=embed',
		'https://www.google.com/maps/place/Parque+Kennedy/@-12.1,-77.0,17z' => 'https://maps.google.com/maps?q=Parque%20Kennedy&output=embed',
		'https://www.google.com/maps/@-12.1211,-77.0297,15z' => 'https://maps.google.com/maps?q=-12.1211%2C-77.0297&output=embed',
		'https://www.google.com/maps/embed?pb=xyz' => 'https://www.google.com/maps/embed?pb=xyz',
		''                                    => '',
	);
	foreach ( $cases as $in => $exp ) {
		vb_eq( $exp, velocita_builder_maps_embed_url( $in ), $in );
	}
} );

/* ---------- IP del visitante ---------- */
vb_test( 'ip_in_cidr v4/v6 y bordes', function () {
	vb_eq( true, velocita_builder_ip_in_cidr( '104.23.255.255', '104.16.0.0/13' ) );
	vb_eq( false, velocita_builder_ip_in_cidr( '104.24.0.0', '104.16.0.0/13' ) );
	vb_eq( true, velocita_builder_ip_in_cidr( '2606:4700:10::1', '2606:4700::/32' ) );
	vb_eq( false, velocita_builder_ip_in_cidr( '1.2.3.4', '2606:4700::/32' ) );
} );
vb_test( 'client_ip: cabeceras solo desde proxy de confianza', function () {
	$set = function ( $s ) { $_SERVER = $s; return velocita_builder_client_ip(); };
	vb_eq( '190.1.1.1', $set( array( 'REMOTE_ADDR' => '190.1.1.1', 'HTTP_X_FORWARDED_FOR' => '6.6.6.6' ) ), 'XFF falsificado' );
	vb_eq( '190.1.1.1', $set( array( 'REMOTE_ADDR' => '190.1.1.1', 'HTTP_CF_CONNECTING_IP' => '6.6.6.6' ) ), 'CF falsificado' );
	vb_eq( '190.1.1.2', $set( array( 'REMOTE_ADDR' => '162.158.1.1', 'HTTP_CF_CONNECTING_IP' => '190.1.1.2' ) ), 'Cloudflare' );
	vb_eq( '190.1.1.3', $set( array( 'REMOTE_ADDR' => '104.16.1.1', 'HTTP_X_FORWARDED_FOR' => '6.6.6.6, 190.1.1.3, 172.64.0.9' ) ), 'cadena XFF' );
	vb_eq( '0.0.0.0', $set( array() ) );
} );

/* ---------- Localizacion de elementos (load more / formularios) ---------- */
$tree = array( array( 'id' => 'S', 'type' => 'section', 'children' => array(
	array( 'id' => 'LoopA', 'type' => 'loop_grid', 'content' => array( 'q' => 1 ) ),
	array( 'id' => 'f-1', 'type' => 'form', 'content' => array( 'x' => 1 ) ),
) ) );
vb_test( 'find_loop_by_key usa el id saneado y solo loop_grid', function () use ( $tree ) {
	vb_eq( array( 'q' => 1 ), velocita_builder_find_loop_by_key( $tree, 'loopa' )['content'] );
	vb_eq( null, velocita_builder_find_loop_by_key( $tree, 's' ) );
} );
vb_test( 'indice: recoge solo form y loop_grid', function () use ( $tree ) {
	$index = array();
	velocita_builder_collect_indexed_elements( $tree, 7, '_velocita_elements_json', $index );
	vb_eq( array( 'loopa' => array( 7, '_velocita_elements_json' ) ), $index['loop_grid'] );
	vb_eq( array( 'f-1' => array( 7, '_velocita_elements_json' ) ), $index['form'] );
	vb_eq( false, isset( $index['section'] ) );
} );
vb_test( 'indice: widget global (un solo elemento)', function () {
	$index = array();
	velocita_builder_collect_indexed_elements( array( 'id' => 'G', 'type' => 'form', 'content' => array() ), 9, '_velocita_global_element', $index );
	vb_eq( array( 9, '_velocita_global_element' ), $index['form']['G'] );
} );

/* ---------- Render de widgets ---------- */
velocita_init_widgets();
vb_test( 'section: htmlTag malicioso no llega al HTML', function () {
	$render = $GLOBALS['velocita_widget_registry']['section'];
	$html   = $render( array( 'id' => 's', 'type' => 'section', 'content' => array(), 'style' => array( 'htmlTag' => 'img src=x onerror=alert(1)' ) ), '', 'vb-el-s', null, 0 );
	vb_true( false === stripos( $html, 'onerror' ) && 0 === strpos( $html, '<section' ), $html );
} );
vb_test( 'divider: sin estilo en linea en el <hr> (antes anulaba la linea)', function () {
	$render = $GLOBALS['velocita_widget_registry']['divider'];
	$html   = $render( array( 'id' => 'd', 'type' => 'divider', 'content' => array(), 'style' => array() ), '', 'vb-el-d', null, 0 );
	vb_true( false !== strpos( $html, '<hr />' ), $html );
} );
vb_test( 'html_block: no confiable pasa por kses aunque lo vea un admin', function () {
	vb_test_set_caps( array( 'unfiltered_html' ) );
	$render = $GLOBALS['velocita_widget_registry']['html_block'];
	$html   = $render( array( 'id' => 'h', 'type' => 'html_block', 'content' => array( 'html' => '<script>1</script><p>ok</p>' ), 'vbTrusted' => false ), '', 'vb-el-h', null, 0 );
	vb_test_set_caps( array() );
	vb_true( false === strpos( $html, '<script' ) && false !== strpos( $html, '<p>ok</p>' ), $html );
} );

/* ---------- Guardado: payload de elementos ---------- */
vb_test( 'decode_elements_payload: acepta listas y rechaza corruptos/objetos', function () {
	vb_eq( array(), velocita_builder_decode_elements_payload( '[]' ) );
	vb_eq( array( array( 'id' => 'a' ) ), velocita_builder_decode_elements_payload( '[{"id":"a"}]' ) );
	vb_eq( array( array( 'id' => 'a' ) ), velocita_builder_decode_elements_payload( array( array( 'id' => 'a' ) ) ) );
	vb_eq( null, velocita_builder_decode_elements_payload( '{"a":' ) );
	vb_eq( null, velocita_builder_decode_elements_payload( 'null' ) );
	vb_eq( null, velocita_builder_decode_elements_payload( '' ) );
	vb_eq( null, velocita_builder_decode_elements_payload( '{"id":"a"}' ) );
} );

/* ---------- Redirect seguro de formularios ---------- */
vb_test( 'safe_redirect: rutas relativas y http(s), bloquea redirects abiertos', function () {
	vb_eq( true, velocita_builder_is_safe_redirect_url( '/gracias' ) );
	vb_eq( true, velocita_builder_is_safe_redirect_url( 'https://example.com/gracias' ) );
	vb_eq( true, velocita_builder_is_safe_redirect_url( 'http://example.com' ) );
	vb_eq( false, velocita_builder_is_safe_redirect_url( '//evil.com' ) );
	vb_eq( false, velocita_builder_is_safe_redirect_url( '/\\evil.com' ) );
	vb_eq( false, velocita_builder_is_safe_redirect_url( 'javascript:alert(1)' ) );
	vb_eq( false, velocita_builder_is_safe_redirect_url( 'data:text/html,<script>1</script>' ) );
	vb_eq( false, velocita_builder_is_safe_redirect_url( 'https://example.com\\@evil.com' ) );
	vb_eq( false, velocita_builder_is_safe_redirect_url( '' ) );
} );

/* ---------- Guardado: payload de elementos (casos limite) ---------- */
vb_test( 'decode_elements_payload: anidados y unicode intactos', function () {
	$json = '[{"id":"s","type":"section","content":{"text":"ñandú 😀 \"comillas\""},"children":[{"id":"c","type":"heading","content":{"text":"hijo"}}]}]';
	$out  = velocita_builder_decode_elements_payload( $json );
	vb_true( is_array( $out ) && 1 === count( $out ) );
	vb_eq( 'ñandú 😀 "comillas"', $out[0]['content']['text'] );
	vb_eq( 'c', $out[0]['children'][0]['id'] );
	vb_eq( 'hijo', $out[0]['children'][0]['content']['text'] );
} );
vb_test( 'decode_elements_payload: listas con tipos mixtos se aceptan', function () {
	vb_eq( array( 'a', 1, true, null ), velocita_builder_decode_elements_payload( '["a",1,true,null]' ) );
	vb_eq( array( 1, 2, 3 ), velocita_builder_decode_elements_payload( '[1,2,3]' ) );
	vb_eq( array(), velocita_builder_decode_elements_payload( '  []  ' ), 'espacios alrededor' );
} );
vb_test( 'decode_elements_payload: escalares JSON y JSON roto no son listas', function () {
	foreach ( array( 'true', 'false', '123', '3.14', '"texto"', '"[]"', '[{"id":"a"},]', '[{"id":"a"}] extra' ) as $bad ) {
		vb_eq( null, velocita_builder_decode_elements_payload( $bad ), $bad );
	}
} );
vb_test( 'decode_elements_payload: arrays con claves no secuenciales se rechazan', function () {
	vb_eq( null, velocita_builder_decode_elements_payload( array( 'id' => 'a' ) ) );
	vb_eq( null, velocita_builder_decode_elements_payload( array( 1 => 'a' ) ) );
	vb_eq( array( array( 'id' => 'a' ) ), velocita_builder_decode_elements_payload( array( array( 'id' => 'a' ) ) ) );
} );

/* ---------- Redirect seguro de formularios (casos limite) ---------- */
vb_test( 'safe_redirect: normaliza espacios, mayusculas, query y unicode', function () {
	vb_eq( true, velocita_builder_is_safe_redirect_url( ' https://example.com/gracias ' ), 'espacios' );
	vb_eq( true, velocita_builder_is_safe_redirect_url( 'HTTPS://EXAMPLE.COM/X' ), 'mayusculas' );
	vb_eq( true, velocita_builder_is_safe_redirect_url( '/gracias?ok=1#fin' ), 'query y ancla' );
	vb_eq( true, velocita_builder_is_safe_redirect_url( '/gracias/ñandú' ), 'unicode' );
	vb_eq( true, velocita_builder_is_safe_redirect_url( 'https://example.com/a(b)' ), 'parentesis' );
} );
vb_test( 'safe_redirect: bloquea variantes de esquema/host peligrosas', function () {
	vb_eq( false, velocita_builder_is_safe_redirect_url( '///evil.com' ), 'triple slash' );
	vb_eq( false, velocita_builder_is_safe_redirect_url( 'ftp://example.com/x' ), 'ftp' );
	vb_eq( false, velocita_builder_is_safe_redirect_url( 'mailto:a@b.c' ), 'mailto' );
	vb_eq( false, velocita_builder_is_safe_redirect_url( '#ancla' ), 'solo ancla' );
	vb_eq( false, velocita_builder_is_safe_redirect_url( '?x=1' ), 'solo query' );
	vb_eq( false, velocita_builder_is_safe_redirect_url( 'https:/evil.com' ), 'sin host' );
	vb_eq( false, velocita_builder_is_safe_redirect_url( '\\\\evil.com' ), 'solo backslashes' );
} );

/* ---------- Etapa 2D: nuevos widgets ---------- */
vb_test( 'icon_list: lista semantica, texto escapado e icono en allow-list', function () {
	$render = $GLOBALS['velocita_widget_registry']['icon_list'];
	$html   = $render(
		array(
			'id'      => 'il',
			'type'    => 'icon_list',
			'content' => array( 'items' => array(
				array( 'icon' => 'check', 'text' => '<script>alert(1)</script>Seguro' ),
				array( 'icon' => 'javascript:x', 'text' => 'Otro item' ),
			) ),
			'style'   => array(),
		),
		'',
		'vb-el-il',
		null,
		0
	);
	vb_true( false !== strpos( $html, '<ul' ) && false !== strpos( $html, '</ul>' ), 'falta la lista semantica' );
	vb_eq( 2, substr_count( $html, 'vb-icon-list-item' ), 'items renderizados' );
	vb_true( false === strpos( $html, '<script' ), 'script no eliminado' );
	vb_true( false !== strpos( $html, 'Seguro' ) && false !== strpos( $html, 'Otro item' ), 'texto perdido' );
	vb_true( false === strpos( $html, 'alert(1)' ), 'contenido de script filtrado' );
	vb_true( false === strpos( $html, 'javascript' ), 'icono fuera de la allow-list' );
} );

vb_test( 'image_box: alt, lazy y URLs peligrosas neutralizadas', function () {
	$render = $GLOBALS['velocita_widget_registry']['image_box'];
	$html   = $render(
		array(
			'id'      => 'ib',
			'type'    => 'image_box',
			'content' => array(
				'url'     => 'javascript:alert(1)',
				'alt'     => 'Foto "x" <b>',
				'text'    => '<b>Titulo</b>',
				'subtext' => '<script>alert(1)</script>Descripcion',
				'linkUrl' => 'javascript:alert(2)',
			),
			'style'   => array(),
		),
		'',
		'vb-el-ib',
		null,
		0
	);
	vb_true( false === strpos( $html, 'javascript:' ), 'URL peligrosa impresa' );
	vb_true( false === strpos( $html, '<script' ), 'script impreso' );
	vb_true( false !== strpos( $html, 'Titulo' ) && false === strpos( $html, '<b>' ), 'titulo con HTML libre' );
	vb_true( false === strpos( $html, '<a ' ), 'enlace peligroso impreso' );

	$safe = $render(
		array(
			'id'      => 'ib2',
			'type'    => 'image_box',
			'content' => array( 'url' => 'https://example.com/i.jpg', 'alt' => 'Foto "x" <b>', 'text' => 'Titulo', 'linkUrl' => 'https://example.com/x' ),
			'style'   => array( 'linkTarget' => '_blank' ),
		),
		'',
		'vb-el-ib2',
		null,
		0
	);
	vb_true( false !== strpos( $safe, 'src="https://example.com/i.jpg"' ), 'imagen segura' );
	vb_true( false !== strpos( $safe, 'alt="Foto &quot;x&quot;"' ), 'alt no escapado' );
	vb_true( false !== strpos( $safe, 'loading="lazy"' ), 'falta lazy' );
	vb_true( false !== strpos( $safe, 'href="https://example.com/x"' ) && false !== strpos( $safe, 'rel="noopener noreferrer"' ), 'enlace seguro' );
} );

vb_test( 'animated_headline: clases de animacion y texto escapado', function () {
	$render = $GLOBALS['velocita_widget_registry']['animated_headline'];
	$html   = $render(
		array(
			'id'      => 'ah',
			'type'    => 'animated_headline',
			'content' => array( 'text' => '<script>x</script>Hola', 'subtext' => '<img src=x onerror=1>Resaltado', 'headlineAnimation' => 'underline' ),
			'style'   => array( 'htmlTag' => 'h2' ),
		),
		'',
		'vb-el-ah',
		null,
		0
	);
	vb_true( false !== strpos( $html, 'vb-animated-headline--underline' ), 'clase de animacion' );
	vb_true( false !== strpos( $html, '<h2' ) && false !== strpos( $html, '</h2>' ), 'tag por defecto' );
	vb_true( false === strpos( $html, '<script' ) && false === strpos( $html, '<img' ), 'HTML inyectado' );
	vb_true( false !== strpos( $html, 'Resaltado' ) && false === strpos( $html, 'onerror' ), 'resaltado no saneado' );
} );

vb_test( 'table_of_contents: lista semantica, niveles y anclas seguras', function () {
	$render = $GLOBALS['velocita_widget_registry']['table_of_contents'];
	$html   = $render(
		array(
			'id'      => 'toc',
			'type'    => 'table_of_contents',
			'content' => array( 'items' => array(
				array( 'text' => '<script>x</script>Intro', 'linkUrl' => 'javascript:alert(1)', 'level' => 1 ),
				array( 'text' => 'Sub seccion', 'linkUrl' => '#sub', 'level' => 2 ),
			) ),
			'style'   => array(),
		),
		'',
		'vb-el-toc',
		null,
		0
	);
	vb_true( false !== strpos( $html, '<nav' ) && false !== strpos( $html, '<ol' ), 'falta semantica nav/ol' );
	vb_true( false === strpos( $html, '<script' ) && false === strpos( $html, 'javascript:' ), 'XSS en TOC' );
	vb_true( false !== strpos( $html, 'href="#"' ), 'ancla invalida sin fallback' );
	vb_true( false !== strpos( $html, 'href="#sub"' ), 'ancla valida perdida' );
	vb_true( false !== strpos( $html, 'vb-toc-level-2' ) && false !== strpos( $html, 'padding-left:16px' ), 'jerarquia simple' );
} );

if ( ! function_exists( 'do_shortcode' ) ) {
	function do_shortcode( $content ) {
		return '<span class="vb-sc-executed">' . $content . '</span>';
	}
}
vb_test( 'shortcode: se ejecuta con do_shortcode y el HTML libre se rechaza', function () {
	$render = $GLOBALS['velocita_widget_registry']['shortcode'];
	$html   = $render(
		array( 'id' => 'sc', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]' ), 'style' => array() ),
		'',
		'vb-el-sc',
		null,
		0
	);
	vb_true( false !== strpos( $html, 'vb-sc-executed' ), 'shortcode no ejecutado' );
	vb_true( false !== strpos( $html, '[gallery]' ), 'shortcode alterado' );

	$bad = $render(
		array( 'id' => 'sc2', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]<script>alert(1)</script>' ), 'style' => array() ),
		'',
		'vb-el-sc2',
		null,
		0
	);
	vb_true( false === strpos( $bad, '<script' ), 'script impreso' );
	vb_true( false === strpos( $bad, 'vb-sc-executed' ), 'shortcode con HTML ejecutado' );
	vb_true( false !== strpos( $bad, 'vb-shortcode--empty' ), 'falta estado vacio' );
} );

vb_test( 'shortcode: solo se guarda con unfiltered_html y sin HTML', function () {
	vb_test_set_caps( array() );
	$out = velocita_builder_sanitize_elements( array( array( 'id' => 's', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]' ) ) ) );
	vb_eq( '', $out[0]['content']['shortcode'], 'sin permiso se guarda vacio' );

	vb_test_set_caps( array( 'unfiltered_html' ) );
	$out = velocita_builder_sanitize_elements( array( array( 'id' => 's', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]' ) ) ) );
	vb_eq( '[gallery]', $out[0]['content']['shortcode'], 'shortcode valido perdido' );

	$out = velocita_builder_sanitize_elements( array( array( 'id' => 's', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]<script>x</script>' ) ) ) );
	vb_eq( '', $out[0]['content']['shortcode'], 'HTML libre aceptado' );
	vb_test_set_caps( array() );
} );

/* ---------- Shortcode: preservar sin permiso, bloquear nuevos ---------- */
vb_test( 'shortcode: sin code conserva el existente y rechaza nuevos/cambiados', function () {
	$previous = array(
		array( 'id' => 'sc1', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]' ), 'style' => array() ),
	);
	$incoming = array(
		array( 'id' => 'sc1', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]' ), 'style' => array() ),
		array( 'id' => 'sc2', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[contact-form-7]' ), 'style' => array() ),
		array( 'id' => 'sc3', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery]' ), 'style' => array() ),
	);
	$out = velocita_builder_sanitize_elements( $incoming, array( 'previous_elements' => $previous ) );
	vb_eq( '[gallery]', $out[0]['content']['shortcode'], 'existente preservado' );
	vb_eq( '', $out[1]['content']['shortcode'], 'nuevo bloqueado' );
	vb_eq( '', $out[2]['content']['shortcode'], 'id nuevo bloqueado' );

	$changed = array(
		array( 'id' => 'sc1', 'type' => 'shortcode', 'content' => array( 'shortcode' => '[gallery ids="1"]' ), 'style' => array() ),
	);
	$out2 = velocita_builder_sanitize_elements( $changed, array( 'previous_elements' => $previous ) );
	vb_eq( '', $out2[0]['content']['shortcode'], 'cambio bloqueado' );
});

/* ---------- Cookies (P2-04) ---------- */
if ( ! function_exists( '__' ) ) {
	function __( $text, $domain = null ) { return $text; }
}
if ( ! function_exists( 'esc_url_raw' ) ) {
	function esc_url_raw( $url, $protocols = null ) { return (string) $url; }
}

vb_test( 'cookies: defaults completos y desactivados', function () {
	$defaults = velocita_builder_design_system_defaults();
	$cookie   = $defaults['site']['cookieConsent'];
	vb_eq( false, $cookie['enabled'] );
	vb_eq( 'bottom', $cookie['position'] );
	vb_eq( 180, $cookie['expiryDays'] );
	vb_eq( true, $cookie['categories']['analytics'] );
	vb_eq( true, $cookie['categories']['marketing'] );
	vb_eq( '', $cookie['policyUrl'] );
	vb_true( '' !== $cookie['message'] && '' !== $cookie['acceptLabel'] && '' !== $cookie['rejectLabel'], 'textos por defecto vacios' );
} );

vb_test( 'cookies: sanea textos, categorias y limites', function () {
	$defaults = velocita_builder_design_system_defaults();
	$out      = velocita_builder_sanitize_cookie_consent_settings( array(
		'enabled'     => '1',
		'message'     => "<b>Hola</b>\n  mundo",
		'acceptLabel' => str_repeat( 'a', 100 ),
		'rejectLabel' => '',
		'policyLabel' => '<em>Privacidad</em>',
		'policyUrl'   => '/privacidad',
		'position'    => 'top',
		'categories'  => array( 'analytics' => true, 'marketing' => false ),
		'expiryDays'  => 5,
	), $defaults['site']['cookieConsent'] );
	vb_eq( true, $out['enabled'] );
	vb_eq( 'Hola mundo', $out['message'] );
	vb_eq( 60, strlen( $out['acceptLabel'] ), 'label sin recortar' );
	vb_eq( $defaults['site']['cookieConsent']['rejectLabel'], $out['rejectLabel'], 'label vacio no usa fallback' );
	vb_eq( 'Privacidad', $out['policyLabel'] );
	vb_eq( home_url( '/privacidad' ), $out['policyUrl'] );
	vb_eq( 'top', $out['position'] );
	vb_eq( false, $out['categories']['marketing'] );
	vb_eq( 30, $out['expiryDays'], 'expiry por debajo del minimo' );

	$out = velocita_builder_sanitize_cookie_consent_settings( array(
		'enabled'    => true,
		'position'   => 'side',
		'expiryDays' => 999,
	), $defaults['site']['cookieConsent'] );
	vb_eq( 'bottom', $out['position'], 'posicion invalida' );
	vb_eq( 365, $out['expiryDays'], 'expiry por encima del maximo' );
} );

vb_test( 'cookies: URL de politica http(s) o ruta del sitio', function () {
	vb_eq( 'https://legal.example/politica', velocita_builder_sanitize_consent_policy_url( 'https://legal.example/politica' ) );
	vb_eq( home_url( '/privacidad' ), velocita_builder_sanitize_consent_policy_url( '/privacidad' ) );
	foreach ( array( 'javascript:alert(1)', 'data:text/html,x', '//evil.example/x', '/\\evil', 'ftp://example.com/x', 'https://user:pass@example.com/x', '' ) as $bad ) {
		vb_eq( '', velocita_builder_sanitize_consent_policy_url( $bad ), $bad );
	}
} );

/* ---------- SEO: robots y metadatos de plugins ---------- */
vb_test( 'seo robots: noindex sobre mapa de directivas (AIOSEO/TSF)', function () {
	$out = velocita_builder_seo_robots_directives_with_noindex( array(
		'noindex'           => '',
		'nofollow'          => 'nofollow',
		'max-image-preview' => 'max-image-preview:large',
	) );
	vb_eq( 'noindex', $out['noindex'] );
	vb_eq( 'nofollow', $out['nofollow'], 'conserva el nofollow del plugin' );
	vb_eq( 'max-image-preview:large', $out['max-image-preview'] );
	vb_true( ! isset( $out['follow'] ), 'no agrega follow si ya hay nofollow' );
} );
vb_test( 'seo robots: noindex sin duplicar y follow por defecto', function () {
	$out = velocita_builder_seo_robots_directives_with_noindex( array( 'noindex' => '', 'follow' => 'follow' ) );
	vb_eq( array( 'follow' => 'follow', 'noindex' => 'noindex' ), $out );
} );
vb_test( 'seo og: mapa reemplaza solo valores configurados', function () {
	$tags = array( 'og:title' => 'Plugin', 'og:description' => 'Plugin', 'og:url' => 'https://plugin.test/x' );
	$out  = velocita_builder_seo_meta_map_replace( $tags, array( 'og:title' => 'Pagina', 'og:description' => '', 'og:url' => '' ) );
	vb_eq( 'Pagina', $out['og:title'] );
	vb_eq( 'Plugin', $out['og:description'], 'descripcion vacia conserva la del plugin' );
	vb_eq( 'https://plugin.test/x', $out['og:url'], 'canonical vacio conserva el del plugin' );
} );
vb_test( 'seo canonical: reemplaza href sin duplicar la etiqueta', function () {
	$tag = '<link rel="canonical" href="https://plugin.test/viejo" />';
	$out = velocita_builder_seo_set_tag_attribute( $tag, 'href', 'https://example.com/nuevo', true );
	vb_eq( '<link rel="canonical" href="https://example.com/nuevo" />', $out );
	vb_eq( 1, substr_count( $out, 'href=' ) );
} );
vb_test( 'seo canonical vacio: etiqueta del plugin intacta', function () {
	$tag = '<link rel="canonical" href="https://plugin.test/viejo">';
	vb_eq( $tag, velocita_builder_seo_set_tag_attribute( $tag, 'href', '', true ) );
} );
vb_test( 'seo title/description vacios: no sobrescriben al plugin', function () {
	vb_eq( array( 'og:title' => 'Plugin' ), velocita_builder_seo_meta_map_replace( array( 'og:title' => 'Plugin' ), array( 'og:title' => '' ) ) );
	vb_eq(
		'<meta property="og:title" content="Plugin">',
		velocita_builder_seo_set_tag_attribute( '<meta property="og:title" content="Plugin">', 'content', '' )
	);
} );
vb_test( 'seo meta: content se reemplaza y no se duplica', function () {
	$tag = '<meta property="og:title" content="Viejo" />';
	$out = velocita_builder_seo_set_tag_attribute( $tag, 'content', 'Nuevo' );
	vb_eq( '<meta property="og:title" content="Nuevo" />', $out );
	vb_eq( 1, substr_count( $out, 'content=' ) );
} );

/* ---------- 1.3: summary ligero de paginas ---------- */
vb_test( 'summary: whitelist sin elements, SEO ni codigo', function () {
	$page = array(
		'id'               => '12',
		'title'            => 'Titulo',
		'slug'             => 'titulo',
		'status'           => 'publish',
		'type'             => 'page',
		'permalink'        => 'https://example.com/titulo',
		'modified'         => '2026-11-29T00:00:00+00:00',
		'elementCount'     => 7,
		'template_type'    => 'header',
		'popup_enabled'    => true,
		'elements'         => array( array( 'id' => 'el-1' ) ),
		'seoTitle'         => 'SEO',
		'seoDescription'   => 'Descripcion',
		'customCss'        => 'body{color:red}',
		'customJsHead'     => 'alert(1)',
		'layout'           => 'canvas',
	);
	$summary = velocita_builder_filter_page_summary( $page );
	foreach ( array( 'elements', 'seoTitle', 'seoDescription', 'customCss', 'customJsHead', 'layout' ) as $forbidden ) {
		vb_true( ! array_key_exists( $forbidden, $summary ), "$forbidden no debe viajar en el summary" );
	}
	vb_eq( 7, $summary['elementCount'] );
	vb_eq( '12', $summary['id'] );
	$json = (string) json_encode( $summary );
	foreach ( array( 'elements', 'seoTitle', 'seoDescription', 'customCss', 'customJsHead' ) as $forbidden ) {
		vb_true( false === strpos( $json, '"' . $forbidden . '"' ), "$forbidden aparece serializado" );
	}
} );
vb_test( 'summary: contrato de claves estable', function () {
	$keys = velocita_builder_page_summary_keys();
	foreach ( array( 'id', 'title', 'slug', 'status', 'type', 'permalink', 'modified', 'elementCount' ) as $required ) {
		vb_true( in_array( $required, $keys, true ), "falta $required" );
	}
	vb_true( ! in_array( 'elements', $keys, true ), 'elements no debe estar permitido' );
} );
vb_test( 'summary meta: solo las claves ligeras', function () {
	$keys = velocita_builder_summary_meta_keys();
	foreach ( array( '_velocita_element_count', '_velocita_template_type', '_velocita_popup_enabled', '_velocita_ab_variant_of' ) as $required ) {
		vb_true( in_array( $required, $keys, true ), "falta $required" );
	}
	vb_true( ! in_array( '_velocita_elements_json', $keys, true ), 'el JSON pesado no debe precargarse' );
	vb_true( ! in_array( '_velocita_seo_description', $keys, true ), 'SEO no debe precargarse' );
} );
vb_test( 'summary meta: mapa filtra claves y normaliza ids', function () {
	$map = velocita_builder_build_summary_meta_map( array(
		array( 'post_id' => '10', 'meta_key' => '_velocita_element_count', 'meta_value' => '4' ),
		array( 'post_id' => 10, 'meta_key' => '_velocita_template_type', 'meta_value' => 'single' ),
		array( 'post_id' => 10, 'meta_key' => '_velocita_elements_json', 'meta_value' => '[{"id":"x"}]' ),
		(object) array( 'post_id' => 11, 'meta_key' => '_velocita_popup_enabled', 'meta_value' => '1' ),
		array( 'post_id' => 12, 'meta_key' => '_velocita_ab_variant_of', 'meta_value' => '10' ),
		array( 'post_id' => 0, 'meta_key' => '_velocita_element_count', 'meta_value' => '9' ),
		array( 'post_id' => 13, 'meta_key' => '_velocita_element_count' ),
		'no-es-fila',
	) );
	vb_eq( '4', $map[10]['_velocita_element_count'] );
	vb_eq( 'single', $map[10]['_velocita_template_type'] );
	vb_true( ! isset( $map[10]['_velocita_elements_json'] ), 'JSON filtrado' );
	vb_eq( '1', $map[11]['_velocita_popup_enabled'] );
	vb_eq( '10', $map[12]['_velocita_ab_variant_of'] );
	vb_true( ! isset( $map[0] ), 'post_id invalido descartado' );
	vb_eq( '', $map[13]['_velocita_element_count'] );
} );
vb_test( 'summary meta: fixture JSON pesado no entra en el mapa', function () {
	$map = velocita_builder_build_summary_meta_map( array(
		array( 'post_id' => 99, 'meta_key' => '_velocita_elements_json', 'meta_value' => str_repeat( 'x', 1024 * 1024 ) ),
		array( 'post_id' => 99, 'meta_key' => '_velocita_element_count', 'meta_value' => '12' ),
	) );
	vb_eq( 1, count( $map[99] ) );
	vb_eq( '12', $map[99]['_velocita_element_count'] );
} );

/* ---------- 1.4: defaults de widgets P1-19 ---------- */
vb_test( 'p119: testimonios y pasos de ejemplo', function () {
	vb_eq( 3, count( velocita_builder_p119_testimonial_defaults() ) );
	vb_eq( 3, count( velocita_builder_p119_progress_defaults() ) );
} );
vb_test( 'p119: estrellas 1-5 con recorte', function () {
	vb_eq( '★★★★★', velocita_builder_p119_rating_stars( 5 ) );
	vb_eq( '★☆☆☆☆', velocita_builder_p119_rating_stars( 1 ) );
	vb_eq( '★★★★★', velocita_builder_p119_rating_stars( 99 ) );
	vb_eq( '★☆☆☆☆', velocita_builder_p119_rating_stars( 0 ) );
} );

/* ---------- 1.5: A/B testing ---------- */
vb_test( 'ab: normaliza enabled/variant/split/goal', function () {
	$exp = velocita_ab_normalize_experiment( array(
		'enabled'    => '1',
		'variant_id' => '42',
		'split'      => 150,
		'goal_url'   => '/gracias',
	) );
	vb_eq( true, $exp['enabled'] );
	vb_eq( 42, $exp['variant_id'] );
	vb_eq( 99, $exp['split'] );
	vb_eq( 'https://example.com/gracias', $exp['goal_url'] );
} );
vb_test( 'ab: split fuera de rango y JSON corrupto', function () {
	vb_eq( 1, velocita_ab_normalize_experiment( array( 'split' => 0 ) )['split'] );
	vb_eq( 99, velocita_ab_normalize_experiment( array( 'split' => 200 ) )['split'] );
	vb_eq( 50, velocita_ab_normalize_experiment( array() )['split'] );
	$default = velocita_ab_normalize_experiment( '{"enabled":' );
	vb_eq( false, $default['enabled'] );
	vb_eq( 0, $default['variant_id'] );
	vb_eq( 50, $default['split'] );
	vb_eq( '', $default['goal_url'] );
} );
vb_test( 'ab: bucket deterministico por roll', function () {
	vb_eq( 'b', velocita_ab_bucket_from_roll( 1, 50 ) );
	vb_eq( 'b', velocita_ab_bucket_from_roll( 50, 50 ) );
	vb_eq( 'a', velocita_ab_bucket_from_roll( 51, 50 ) );
	vb_eq( 'a', velocita_ab_bucket_from_roll( 100, 99 ) );
	vb_eq( 'b', velocita_ab_bucket_from_roll( 1, 0 ) );
	vb_eq( 'a', velocita_ab_bucket_from_roll( 100, 150 ) );
} );
vb_test( 'ab: filtro fuerza bucket', function () {
	$GLOBALS['vb_ab_forced'] = 'b';
	add_filter( 'velocita_ab_force_bucket', function ( $value ) {
		return $GLOBALS['vb_ab_forced'];
	} );
	vb_eq( 'b', velocita_ab_force_bucket( 7, array( 'split' => 1 ) ) );
	$GLOBALS['vb_ab_forced'] = 'invalido';
	vb_eq( '', velocita_ab_force_bucket( 7, array( 'split' => 1 ) ) );
	$GLOBALS['vb_ab_forced'] = '';
} );
vb_test( 'ab: goal coincide por ruta y host', function () {
	vb_eq( true, velocita_ab_urls_match( 'https://example.com/gracias/', 'https://example.com/gracias' ) );
	vb_eq( true, velocita_ab_urls_match( 'https://www.example.com/gracias', 'https://example.com/gracias/' ) );
	vb_eq( true, velocita_ab_urls_match( 'https://example.com/gracias', 'https://example.com/gracias?utm=1' ) );
	vb_eq( true, velocita_ab_urls_match( 'https://example.com/gracias?x=1', 'https://example.com/gracias?x=1' ) );
	vb_eq( false, velocita_ab_urls_match( 'https://example.com/gracias?x=1', 'https://example.com/gracias?x=2' ) );
	vb_eq( false, velocita_ab_urls_match( 'https://example.com/gracias', 'https://example.com/otra' ) );
	vb_eq( false, velocita_ab_urls_match( 'https://otro.com/gracias', 'https://example.com/gracias' ) );
} );
vb_test( 'ab: goal rechaza esquemas y hosts externos', function () {
	vb_eq( '', velocita_ab_sanitize_goal_url( 'javascript:alert(1)' ) );
	vb_eq( '', velocita_ab_sanitize_goal_url( 'https://otro.com/x' ) );
	vb_eq( '', velocita_ab_sanitize_goal_url( '//otro.com/x' ) );
	vb_eq( 'https://example.com/gracias', velocita_ab_sanitize_goal_url( '/gracias' ) );
	vb_eq( 'https://example.com/x?y=1', velocita_ab_sanitize_goal_url( 'https://example.com/x?y=1' ) );
} );

/* ---------- 1.6: Price List, Hotspot y SoundCloud ---------- */
vb_test( 'p160: defaults de Price List y Hotspot', function () {
	vb_eq( 3, count( velocita_builder_p160_price_defaults() ) );
	$hotspot = velocita_builder_p160_hotspot_defaults();
	vb_eq( 3, count( $hotspot['items'] ) );
	vb_true( false !== strpos( $hotspot['imageUrl'], 'https://' ) );
} );
vb_test( 'p160: posiciones de hotspot recortadas', function () {
	vb_eq( 0.0, velocita_builder_p160_clamp_percent( -10 ) );
	vb_eq( 100.0, velocita_builder_p160_clamp_percent( 150 ) );
	vb_eq( 42.55, velocita_builder_p160_clamp_percent( '42.55' ) );
	vb_eq( 50.0, velocita_builder_p160_clamp_percent( 'abc' ) );
	vb_eq( 30.0, velocita_builder_p160_clamp_percent( null, 30 ) );
} );
vb_test( 'p160: SoundCloud solo https y hosts oficiales', function () {
	vb_eq( 'https://soundcloud.com/artista/tema', velocita_builder_p160_soundcloud_url( 'https://soundcloud.com/artista/tema' ) );
	vb_eq( 'https://on.soundcloud.com/abc', velocita_builder_p160_soundcloud_url( 'https://on.soundcloud.com/abc' ) );
	vb_eq( 'https://soundcloud.com/artista/tema', velocita_builder_p160_soundcloud_url( 'https://www.soundcloud.com/artista/tema?si=123' ) );
	foreach ( array( 'http://soundcloud.com/a', 'https://evil.com/a', 'https://soundcloud.com/', 'javascript:alert(1)', '', 'https://user:pass@soundcloud.com/a' ) as $bad ) {
		vb_eq( '', velocita_builder_p160_soundcloud_url( $bad ), $bad );
	}
} );
vb_test( 'p160: SoundCloud color y altura', function () {
	vb_eq( 'ff5500', velocita_builder_p160_soundcloud_color( '#FF5500' ) );
	vb_eq( 'ff5500', velocita_builder_p160_soundcloud_color( 'ff5500' ) );
	vb_eq( '', velocita_builder_p160_soundcloud_color( 'red' ) );
	vb_eq( 166, velocita_builder_p160_soundcloud_height( 999 ) );
	vb_eq( 300, velocita_builder_p160_soundcloud_height( '300' ) );
	vb_eq( 450, velocita_builder_p160_soundcloud_height( 450 ) );
} );
vb_test( 'p160: embed de SoundCloud escapado', function () {
	$embed = velocita_builder_p160_soundcloud_embed_url( 'https://soundcloud.com/artista/tema', '#ff5500' );
	vb_true( 0 === strpos( $embed, 'https://w.soundcloud.com/player/?url=' ), $embed );
	vb_true( false !== strpos( $embed, 'soundcloud.com%2Fartista%2Ftema' ), $embed );
	vb_true( false !== strpos( $embed, 'color=ff5500' ), $embed );
	vb_eq( '', velocita_builder_p160_soundcloud_embed_url( 'https://evil.com/a' ) );
} );

/* ---------- 1.7: helpers MCP ---------- */
vb_test( 'mcp: status permitido y publicacion con capacidad', function () {
	vb_eq( 'draft', velocita_mcp_normalize_status( '', true ) );
	vb_eq( 'publish', velocita_mcp_normalize_status( 'publish', true ) );
	vb_eq( 'pending', velocita_mcp_normalize_status( 'pending', false ) );
	vb_eq( false, velocita_mcp_normalize_status( 'publish', false ) );
	vb_eq( false, velocita_mcp_normalize_status( 'private', false ) );
	vb_eq( false, velocita_mcp_normalize_status( 'trash', true ) );
} );
vb_test( 'mcp: tipos de documento por capacidad', function () {
	vb_true( velocita_mcp_allowed_document_type( '', true, true, true ) );
	vb_true( velocita_mcp_allowed_document_type( 'post', true, true, true ) );
	vb_true( velocita_mcp_allowed_document_type( 'velocita_popup', true, true, true ) );
	vb_eq( false, velocita_mcp_allowed_document_type( 'page', false, true, true ) );
	vb_eq( false, velocita_mcp_allowed_document_type( 'post', true, false, true ) );
	vb_eq( false, velocita_mcp_allowed_document_type( 'attachment', true, true, true ) );
} );
vb_test( 'mcp: Basic auth codifica usuario:contraseña con espacios', function () {
	$value = velocita_mcp_basic_auth_value( ' admin@example.com ', 'abcd efgh ijkl mnop qrst uvwx' );
	vb_eq( 'admin@example.com:abcd efgh ijkl mnop qrst uvwx', base64_decode( $value ) );
} );
vb_test( 'mcp: conflicto optimista', function () {
	vb_true( ! velocita_mcp_has_conflict( '', '2026-01-01T00:00:00+00:00' ) );
	vb_true( ! velocita_mcp_has_conflict( '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00' ) );
	vb_true( velocita_mcp_has_conflict( '2026-01-01T00:00:00+00:00', '2026-01-02T00:00:00+00:00' ) );
} );
vb_test( 'mcp: merge de elemento conserva claves no enviadas', function () {
	$current = array(
		'id'      => 'el-1',
		'type'    => 'heading',
		'content' => array( 'text' => 'Hola', 'level' => 1 ),
		'style'   => array( 'color' => 'red' ),
		'children' => array(),
	);
	$merged = velocita_mcp_merge_element( $current, array(
		'content' => array( 'text' => 'Adios' ),
		'style'   => array( 'fontSize' => '20px' ),
		'extra'   => 'ok',
	) );
	vb_eq( 'Adios', $merged['content']['text'] );
	vb_eq( 1, $merged['content']['level'] );
	vb_eq( 'red', $merged['style']['color'] );
	vb_eq( '20px', $merged['style']['fontSize'] );
	vb_eq( 'ok', $merged['extra'] );
	vb_eq( null, velocita_mcp_merge_element( $current, array( 'id' => 'el-2' ) ) );
	vb_eq( null, velocita_mcp_merge_element( $current, array( 'type' => 'paragraph' ) ) );
	vb_eq( null, velocita_mcp_merge_element( $current, array( 'content' => 'no-array' ) ) );
} );
vb_test( 'mcp: insertar, actualizar, mover y quitar elementos', function () {
	$tree = array(
		array(
			'id'       => 'sec',
			'type'     => 'section',
			'content'  => array(),
			'style'    => array(),
			'children' => array(
				array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Uno' ), 'style' => array() ),
			),
		),
	);
	$tree = velocita_mcp_insert_element( $tree, array( 'id' => 'h2', 'type' => 'heading', 'content' => array( 'text' => 'Dos' ), 'style' => array() ), 'sec', 1 );
	vb_eq( 2, count( $tree[0]['children'] ) );
	$tree = velocita_mcp_update_element( $tree, 'h1', array( 'content' => array( 'text' => 'Actualizado' ) ) );
	vb_eq( 'Actualizado', $tree[0]['children'][0]['content']['text'] );
	$tree = velocita_mcp_move_element( $tree, 'h2', 0, 0 );
	vb_eq( 'h2', $tree[0]['id'] );
	vb_eq( 'sec', $tree[1]['id'] );
	vb_eq( 1, count( $tree[1]['children'] ) );
	$removed = null;
	$tree = velocita_mcp_remove_element( $tree, 'h1', $removed );
	vb_true( null !== $removed );
	vb_eq( 0, count( $tree[1]['children'] ) );
	vb_eq( null, velocita_mcp_move_element( $tree, 'sec', 'sec' ) );
} );
vb_test( 'mcp: duplicar genera ids nuevos', function () {
	$tree = array(
		array(
			'id'       => 'sec',
			'type'     => 'section',
			'content'  => array(),
			'style'    => array(),
			'children' => array(
				array( 'id' => 'h1', 'type' => 'heading', 'content' => array(), 'style' => array() ),
			),
		),
	);
	$new_ids = array();
	$tree = velocita_mcp_duplicate_element( $tree, 'sec', null, null, $new_ids );
	vb_eq( 2, count( $new_ids ) );
	vb_eq( 2, count( $tree ) );
	vb_true( ! in_array( 'sec', $new_ids, true ) && ! in_array( 'h1', $new_ids, true ) );
	vb_eq( 2, count( array_unique( $new_ids ) ) );
} );
vb_test( 'mcp: validacion de tipos, ids, profundidad y total', function () {
	$allowed = array( 'section', 'heading' );
	$valid = array(
		array( 'id' => 'sec', 'type' => 'section', 'children' => array( array( 'id' => 'h1', 'type' => 'heading' ) ) ),
	);
	vb_eq( true, velocita_mcp_validate_element_tree( $valid, $allowed ) );
	vb_eq( 'duplicate_id', velocita_mcp_validate_element_tree( array( array( 'id' => 'x', 'type' => 'heading' ), array( 'id' => 'x', 'type' => 'heading' ) ), $allowed ) );
	vb_eq( 'unknown_type', velocita_mcp_validate_element_tree( array( array( 'id' => 'x', 'type' => 'video' ) ), $allowed ) );
	vb_eq( 'missing_id', velocita_mcp_validate_element_tree( array( array( 'type' => 'heading' ) ), $allowed ) );
	vb_eq( 'total', velocita_mcp_validate_element_tree( array( array( 'id' => 'a', 'type' => 'heading' ), array( 'id' => 'b', 'type' => 'heading' ) ), $allowed, 10, 1 ) );
	vb_eq( 'depth', velocita_mcp_validate_element_tree( array( array( 'id' => 'a', 'type' => 'section', 'children' => array( array( 'id' => 'b', 'type' => 'heading', 'children' => array( array( 'id' => 'c', 'type' => 'heading' ) ) ) ) ) ), $allowed, 2 ) );
	vb_eq( 'not_array', velocita_mcp_validate_element_tree( 'nope', $allowed ) );
} );
vb_test( 'mcp server: mapeo de nombres de tools', function () {
	vb_eq( 'velocity-get-site-info', velocita_mcp_server_tool_name( 'velocita/get-site-info' ) );
	vb_eq( 'velocity-manage-elements', velocita_mcp_server_tool_name( 'velocita/manage-elements' ) );
	vb_eq( '', velocita_mcp_server_tool_name( 'otro/get-site-info' ) );
	vb_eq( 'velocita/get-site-info', velocita_mcp_server_ability_name( 'velocity-get-site-info' ) );
	vb_eq( 'velocita/get-site-info', velocita_mcp_server_ability_name( 'velocita-get-site-info' ) );
	vb_eq( 'velocita/manage-elements', velocita_mcp_server_ability_name( 'velocity-manage-elements' ) );
	vb_eq( '', velocita_mcp_server_ability_name( 'otro-get-site-info' ) );
} );
vb_test( 'mcp server: version de protocolo', function () {
	vb_eq( '2025-06-18', velocita_mcp_server_protocol_version( '2025-06-18' ) );
	vb_eq( '2025-03-26', velocita_mcp_server_protocol_version( '2025-03-26' ) );
	vb_eq( '2024-11-05', velocita_mcp_server_protocol_version( '2024-11-05' ) );
	vb_eq( '2025-06-18', velocita_mcp_server_protocol_version( '2020-01-01' ) );
	vb_eq( '2025-06-18', velocita_mcp_server_protocol_version( '' ) );
} );
vb_test( 'mcp server: respuesta y error JSON-RPC', function () {
	$result = velocita_mcp_server_jsonrpc_result( 7, array( 'ok' => true ) );
	vb_eq( '2.0', $result['jsonrpc'] );
	vb_eq( 7, $result['id'] );
	vb_eq( array( 'ok' => true ), $result['result'] );
	$error = velocita_mcp_server_jsonrpc_error( null, -32601, 'Method not found' );
	vb_eq( '2.0', $error['jsonrpc'] );
	vb_eq( null, $error['id'] );
	vb_eq( -32601, $error['error']['code'] );
	vb_eq( 'Method not found', $error['error']['message'] );
	vb_true( ! isset( $error['error']['data'] ) );
	$with_data = velocita_mcp_server_jsonrpc_error( 'x', -32002, 'Disabled', array( 'code' => 'mcp_disabled' ) );
	vb_eq( array( 'code' => 'mcp_disabled' ), $with_data['error']['data'] );
} );
vb_test( 'mcp security: tipos permitidos', function () {
	foreach ( array( 'page', 'post', 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ) as $type ) {
		vb_true( velocita_mcp_allowed_post_type( $type ), $type );
	}
	foreach ( array( 'revision', 'attachment', 'product', 'auto-draft', '' ) as $type ) {
		vb_eq( false, velocita_mcp_allowed_post_type( $type ), $type );
	}
	vb_true( velocita_mcp_allowed_document_type( 'velocita_layout', false, false, true ) );
	vb_true( velocita_mcp_allowed_document_type( 'velocita_loop_item', false, false, true ) );
	vb_eq( false, velocita_mcp_allowed_document_type( 'attachment', true, true, true ) );
} );
vb_test( 'mcp security: deteccion de codigo y vbTrusted', function () {
	$elements = array(
		array( 'id' => 'a', 'type' => 'section', 'children' => array(
			array( 'id' => 'b', 'type' => 'html_block', 'vbTrusted' => true, 'content' => array( 'html' => '<b>x</b>' ) ),
		) ),
	);
	vb_eq( true, velocita_mcp_elements_contain_code( $elements ) );
	$stripped = velocita_mcp_strip_trusted( $elements );
	vb_true( ! isset( $stripped[0]['children'][0]['vbTrusted'] ) );
	vb_eq( false, velocita_mcp_elements_contain_code( array( array( 'id' => 'x', 'type' => 'heading' ) ) ) );
	vb_eq( true, velocita_mcp_design_system_contains_code( array( 'site' => array( 'globalCss' => 'body{}' ) ) ) );
	vb_eq( false, velocita_mcp_design_system_contains_code( array( 'site' => array( 'globalCss' => '' ) ) ) );
} );
vb_test( 'mcp security: confirmacion, rate key y payload', function () {
	vb_eq( true, velocita_mcp_confirm_ok( true ) );
	vb_eq( true, velocita_mcp_confirm_ok( 1 ) );
	vb_eq( true, velocita_mcp_confirm_ok( '1' ) );
	vb_eq( false, velocita_mcp_confirm_ok( false ) );
	vb_eq( false, velocita_mcp_confirm_ok( 'true' ) );
	$key1 = velocita_mcp_rate_limit_key( 'read', 7, '127.0.0.1', 100 );
	$key2 = velocita_mcp_rate_limit_key( 'write', 7, '127.0.0.1', 100 );
	$key3 = velocita_mcp_rate_limit_key( 'read', 7, '10.0.0.1', 100 );
	vb_true( $key1 !== $key2 && $key1 !== $key3 );
	vb_eq( true, velocita_mcp_server_payload_too_large( str_repeat( 'x', 11 ), 10 ) );
	vb_eq( false, velocita_mcp_server_payload_too_large( '1234567890', 10 ) );
} );
vb_test( 'mcp server: Basic obligatorio', function () {
	vb_eq( false, velocita_mcp_server_has_basic_auth( array() ) );
	vb_eq( false, velocita_mcp_server_has_basic_auth( array( 'HTTP_AUTHORIZATION' => 'Bearer abc' ) ) );
	vb_eq( true, velocita_mcp_server_has_basic_auth( array( 'HTTP_AUTHORIZATION' => 'Basic YWRtaW46eA==' ) ) );
	vb_eq( true, velocita_mcp_server_has_basic_auth( array( 'REDIRECT_HTTP_AUTHORIZATION' => 'basic abc' ) ) );
} );
vb_test( 'mcp widget catalog: normaliza y filtra', function () {
	$out = velocita_mcp_normalize_widget_catalog( array(
		array( 'type' => 'heading', 'name' => 'Titulo', 'label' => 'Titulo', 'defaultContent' => array( 'text' => 'Titulo' ), 'structural' => false ),
		array( 'type' => 'section', 'structural' => 1 ),
		array( 'type' => '', 'name' => 'invalido' ),
		'no-es-fila',
	) );
	vb_eq( 2, count( $out ) );
	vb_eq( 'heading', $out[0]['type'] );
	vb_eq( 2, $out[0]['schemaVersion'] );
	vb_eq( 'Titulo', $out[0]['defaultContent']['text'] );
	vb_eq( 'object', $out[0]['contentSchema']['type'] );
	vb_true( $out[0]['contentSchema']['additionalProperties'] );
	vb_eq( 'section', $out[1]['type'] );
	vb_eq( true, $out[1]['structural'] );
	vb_eq( array(), (array) $out[1]['contentSchema']['properties'] );
} );
vb_test( 'mcp widget catalog: contentSchema y requires', function () {
	$schema = velocita_mcp_normalize_content_schema( array(
		'type'                 => 'object',
		'properties'           => array( 'text' => array( 'type' => 'string' ) ),
		'additionalProperties' => false,
		'required'             => array( 'text', '', 7 ),
		'extra'                => 'se descarta',
	) );
	vb_eq( 'object', $schema['type'] );
	vb_eq( 'string', $schema['properties']['text']['type'] );
	vb_eq( false, $schema['additionalProperties'] );
	vb_eq( array( 'text' ), $schema['required'] );
	vb_true( ! isset( $schema['extra'] ) );
	$default = velocita_mcp_normalize_content_schema( 'invalido' );
	vb_eq( 'object', $default['type'] );
	vb_eq( array(), (array) $default['properties'] );
	vb_eq( true, $default['additionalProperties'] );
	$out = velocita_mcp_normalize_widget_catalog( array(
		array( 'type' => 'add_to_cart', 'requires' => 'woocommerce', 'contentSchema' => array( 'type' => 'array' ) ),
	) );
	vb_eq( 'woocommerce', $out[0]['requires'] );
	vb_eq( 'object', $out[0]['contentSchema']['type'] );
	vb_eq( array(), (array) $out[0]['contentSchema']['properties'] );
} );
/* ---------- 1.10: breakpoints, conflictos y helpers puros ---------- */
vb_test( 'breakpoints: sanea name/label/width, ordena y recorta', function () {
	$out = velocita_builder_sanitize_breakpoints( array(
		array( 'name' => ' Tablet <script> ', 'label' => '<b>Tablet</b>', 'width' => '9999' ),
		array( 'name' => '', 'label' => '', 'width' => 100 ),
		array( 'name' => 'desktop', 'label' => 'Escritorio', 'width' => '1200', 'icon' => 'desktop' ),
		'no-es-fila',
	) );
	vb_eq( 3, count( $out ) );
	vb_eq( 'tabletscript', $out[0]['name'] );
	vb_eq( 'Tablet', $out[0]['label'], 'label sin HTML' );
	vb_eq( 3840, $out[0]['width'], 'tope superior' );
	vb_eq( 'desktop', $out[1]['name'] );
	vb_eq( 1200, $out[1]['width'] );
	vb_eq( 'custom-2', $out[2]['name'], 'slug por defecto' );
	vb_eq( 'Custom-2', $out[2]['label'], 'etiqueta por defecto' );
	vb_eq( 240, $out[2]['width'], 'tope inferior' );
} );
vb_test( 'breakpoints: ancho invalido usa 1024 y conserva icono', function () {
	$out = velocita_builder_sanitize_breakpoints( array(
		array( 'name' => 'custom', 'label' => 'Custom', 'width' => 0, 'icon' => 'Tablet' ),
	) );
	vb_eq( 1024, $out[0]['width'] );
	vb_eq( 'tablet', $out[0]['icon'] );
	vb_eq( array(), velocita_builder_sanitize_breakpoints( 'no-array' ) );
} );
vb_test( 'form field: id DOM estable sin cambiar el name', function () {
	vb_eq( 'vb-field-nombre', velocita_builder_form_field_dom_id( 'nombre' ) );
	vb_eq( 'vb-field-campo', velocita_builder_form_field_dom_id( '' ) );
	vb_eq( 'vb-field-datos_1', velocita_builder_form_field_dom_id( 'datos_1' ) );
} );
vb_test( 'csv: neutraliza formulas sin alterar texto normal', function () {
	vb_eq( "'=cmd|' /C calc'!A0", velocita_builder_csv_cell( '=cmd|\' /C calc\'!A0' ) );
	vb_eq( "'+1+1", velocita_builder_csv_cell( '+1+1' ) );
	vb_eq( "'-2", velocita_builder_csv_cell( '-2' ) );
	vb_eq( "'@SUM(A1)", velocita_builder_csv_cell( '@SUM(A1)' ) );
	vb_eq( "'\tDDE", velocita_builder_csv_cell( "\tDDE" ) );
	vb_eq( 'texto normal', velocita_builder_csv_cell( 'texto normal' ) );
	vb_eq( '', velocita_builder_csv_cell( '' ) );
	vb_eq( '0', velocita_builder_csv_cell( 0 ), 'entero 0' );
} );
vb_test( 'conflicto optimista: vacio no bloquea y compara instantes', function () {
	$current = '2026-01-01T00:00:00+00:00';
	vb_eq( false, velocita_builder_has_modified_conflict( '', $current ) );
	vb_eq( false, velocita_builder_has_modified_conflict( $current, $current ) );
	vb_eq( false, velocita_builder_has_modified_conflict( '2025-12-31T19:00:00-05:00', $current ), 'mismo instante, distinta zona' );
	vb_eq( true, velocita_builder_has_modified_conflict( '2026-01-02T00:00:00+00:00', $current ) );
	vb_eq( true, velocita_builder_has_modified_conflict( 'no-es-fecha', $current ) );
} );
vb_test( 'woo: lista de tipos Woo sin duplicados', function () {
	$types = velocita_builder_woo_widget_types();
	vb_true( in_array( 'product_grid', $types, true ) );
	vb_true( in_array( 'wc_product_title', $types, true ) );
	vb_true( in_array( 'wc_menu_cart', $types, true ) );
	vb_eq( count( $types ), count( array_unique( $types ) ) );
} );

/* ---------- 2.1: escala del editor ---------- */
vb_test( 'listado de paginas: args normalizados y acotados', function () {
	$out = velocita_builder_normalize_page_list_args( array(
		'paged'    => -4,
		'per_page' => 9999,
		'search'   => '  <b>Hola</b>  ',
		'type'     => 'Page <script>',
	) );
	vb_eq( 1, $out['paged'] );
	vb_eq( 200, $out['per_page'], 'per_page debe acotarse' );
	vb_eq( 'Hola', $out['search'], 'search sin HTML' );
	vb_eq( 'pagescript', $out['type'], 'type saneado' );

	$defaults = velocita_builder_normalize_page_list_args();
	vb_eq( 1, $defaults['paged'] );
	vb_eq( 100, $defaults['per_page'], 'el editor no debe pedir todo' );
	vb_eq( '', $defaults['search'] );
	vb_eq( '', $defaults['type'] );

	$zero = velocita_builder_normalize_page_list_args( array( 'per_page' => 0 ) );
	vb_eq( 100, $zero['per_page'], 'per_page 0 usa el valor seguro' );
} );
vb_test( 'plantillas: args de listado y detalle', function () {
	$out = velocita_builder_normalize_template_list_args( array(
		'paged'  => 0,
		'per_page' => 0,
		'id'     => '42',
		'detail' => '1',
		'search' => ' hero ',
	) );
	vb_eq( 1, $out['paged'] );
	vb_eq( 100, $out['per_page'] );
	vb_eq( 42, $out['id'] );
	vb_eq( true, $out['detail'] );
	vb_eq( 'hero', $out['search'] );
	vb_eq( false, velocita_builder_normalize_template_list_args( array() )['detail'] );
} );

$r = $GLOBALS['vb_test_results'];
foreach ( $r['fail'] as $f ) {
	echo "FAIL  $f\n";
}
echo sprintf( "\nTests PHP: %d OK, %d fallidos\n", $r['pass'], count( $r['fail'] ) );
exit( $r['fail'] ? 1 : 0 );
