<?php
/**
 * Renderiza TODOS los widgets registrados en varios escenarios y falla si
 * aparece cualquier error, excepcion o warning de PHP del plugin.
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/widgets.php --user=<id-admin>
 *
 * Si WooCommerce esta activo crea un producto temporal (y lo borra) para
 * probar tambien los widgets de producto con datos reales.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/widgets.php --user=<admin>\n" );
}

$GLOBALS['vb_errs'] = array();
$GLOBALS['vb_assert_fails'] = array();
$GLOBALS['vb_ctx']  = '';
function vb_w( $name, $cond, $info = '' ) {
	if ( $cond ) {
		return;
	}
	$GLOBALS['vb_assert_fails'][] = $name . ( $info ? ' -- ' . $info : '' );
}
set_error_handler( function ( $no, $msg, $file, $line ) {
	if ( false === strpos( wp_normalize_path( $file ), '/velocita-builder/' ) ) {
		return false;
	}
	$GLOBALS['vb_errs'][ basename( $file ) . ':' . $line . ' ' . $msg ][] = $GLOBALS['vb_ctx'];
	return true;
} );

$created = array();
$product_id = 0;
if ( class_exists( 'WC_Product_Simple' ) ) {
	$p = new WC_Product_Simple();
	$p->set_name( 'VB TEST PRODUCT' );
	$p->set_status( 'publish' );
	$p->set_regular_price( '49.90' );
	$p->set_sale_price( '39.90' );
	$p->set_manage_stock( true );
	$p->set_stock_quantity( 5 );
	$product_id = $p->save();
}
$page_id  = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'VB WIDGETS PAGE' ) );
$post_id  = wp_insert_post( array( 'post_type' => 'post', 'post_status' => 'publish', 'post_title' => 'VB WIDGETS POST', 'post_content' => 'Contenido' ) );
$created  = array( $page_id, $post_id );

$child = array( 'id' => 'ch1', 'type' => 'heading', 'content' => array( 'text' => 'Hijo' ), 'style' => array() );
$style_full = array(
	'paddingTop' => '20px', 'backgroundColor' => '#ffffff', 'textColor' => '#111111', 'fontSize' => '16px', 'textAlign' => 'center',
	'borderRadius' => '8px', 'borderWidth' => '1px', 'borderColor' => '#e2e8f0', 'borderStyle' => 'solid', 'width' => '100%',
	'display' => 'flex', 'gap' => '16px', 'htmlTag' => 'section', 'responsive' => array( 'mobile' => array( 'fontSize' => '12px', 'borderColor' => '#000' ) ),
);
$content_full = array(
	'text' => 'Texto', 'label' => 'Saber mas', 'linkUrl' => '#', 'url' => 'https://example.com/img.jpg', 'subtext' => 'A, B, C',
	'statValue' => '75', 'statSuffix' => '%', 'alt' => 'img', 'queryLimit' => 3, 'queryPostType' => 'post', 'loopColumns' => '3',
	'paginationType' => 'load_more', 'html' => '<p>HTML</p>', 'menuLayout' => 'horizontal', 'productId' => $product_id,
	'tabTitles' => array( 'Tab 1', 'Tab 2' ), 'tabContents' => array( 'Uno', 'Dos' ),
	'formFields' => array( array( 'id' => 'f1', 'type' => 'text', 'label' => 'Nombre', 'name' => 'nombre', 'width' => '100', 'step' => 1 ) ),
);
$empty_strings = function ( $a ) { return array_map( function ( $v ) { return is_array( $v ) ? array() : ''; }, $a ); };
$scenarios = array(
	'vacio'          => array( 'content' => array(), 'style' => array(), 'children' => array() ),
	'por_defecto'    => array( 'content' => $content_full, 'style' => $style_full, 'children' => array( $child ) ),
	'strings_vacios' => array( 'content' => $empty_strings( $content_full ), 'style' => $empty_strings( $style_full ), 'children' => array() ),
);
$contexts = array( 'pagina' => $page_id, 'entrada' => $post_id );
if ( $product_id ) {
	$contexts['producto'] = $product_id;
}

$types = array_keys( $GLOBALS['velocita_widget_registry'] );
sort( $types );
$fatal = array();
$runs  = 0;
try {
	foreach ( $types as $type ) {
		foreach ( $scenarios as $sname => $sc ) {
			foreach ( $contexts as $cname => $ctx_id ) {
				if ( 'por_defecto' !== $sname && 'pagina' !== $cname ) {
					continue;
				}
				$GLOBALS['vb_ctx'] = "$type/$sname/$cname";
				$GLOBALS['post']   = get_post( $ctx_id );
				setup_postdata( $GLOBALS['post'] );
				unset( $GLOBALS['product'] );
				$el = array( 'id' => 'el-' . $type, 'type' => $type ) + $sc;
				$runs++;
				try {
					ob_start();
					velocita_builder_render_element( $el, $ctx_id, 0 );
					velocita_builder_generate_css_from_elements( array( $el ), $ctx_id );
					ob_end_clean();
				} catch ( Throwable $e ) {
					while ( ob_get_level() > 1 ) {
						ob_end_clean();
					}
					$fatal[] = "$type/$sname/$cname: " . get_class( $e ) . ': ' . $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine();
				}
				wp_reset_postdata();
			}
		}
	}

	WP_CLI::log( 'P1-19: catalogo nuevo' );
	$GLOBALS['vb_ctx'] = 'p119/testimonial_carousel';
	$tc = velocita_builder_render_element( array(
		'id'      => 'tc1',
		'type'    => 'testimonial_carousel',
		'content' => array(
			'items'    => array(
				array( 'text' => '<script>alert(1)</script> Cita con "comillas" y R & D', 'author' => 'A <b>B</b>', 'role' => 'R & D', 'rating' => 4, 'imageUrl' => 'javascript:alert(1)' ),
				array( 'text' => 'Segundo testimonio', 'author' => 'Cliente Dos', 'role' => 'Gerente', 'rating' => 5, 'imageUrl' => '' ),
			),
			'autoplay' => false,
			'showDots' => true,
		),
		'style'   => array(),
	), $page_id, 0 );
	vb_w( 'testimonial: sin script', false === strpos( $tc, '<script>' ), $tc );
	vb_w( 'testimonial: texto escapado', false !== strpos( $tc, '&quot;' ) && false !== strpos( $tc, '&amp;' ), $tc );
	vb_w( 'testimonial: estrellas', false !== strpos( $tc, '★★★★☆' ), $tc );
	vb_w( 'testimonial: aria carrusel', false !== strpos( $tc, 'aria-roledescription="carrusel"' ) && false !== strpos( $tc, 'data-carousel-prev' ), $tc );
	vb_w( 'testimonial: URL javascript descartada', false === strpos( $tc, 'javascript:' ), $tc );
	$tc_default = velocita_builder_render_element( array( 'id' => 'tc2', 'type' => 'testimonial_carousel', 'content' => array(), 'style' => array() ), $page_id, 0 );
	vb_w( 'testimonial: ejemplos por defecto', false !== strpos( $tc_default, 'Excelente servicio' ) && false !== strpos( $tc_default, 'Testimonio 1 de 3' ), $tc_default );

	$GLOBALS['vb_ctx'] = 'p119/progress_tracker';
	$pt = velocita_builder_render_element( array(
		'id'      => 'pt1',
		'type'    => 'progress_tracker',
		'content' => array(
			'steps'       => array(
				array( 'label' => 'Uno', 'description' => 'Primer paso' ),
				array( 'label' => 'Dos', 'description' => 'Segundo paso' ),
				array( 'label' => 'Tres', 'description' => 'Tercer paso' ),
			),
			'activeStep'  => 2,
			'orientation' => 'horizontal',
		),
		'style'   => array(),
	), $page_id, 0 );
	vb_w( 'progress: paso activo', false !== strpos( $pt, 'aria-current="step"' ) && false !== strpos( $pt, 'is-active' ), $pt );
	vb_w( 'progress: completado', false !== strpos( $pt, 'is-completed' ), $pt );
	vb_w( 'progress: etiquetas', false !== strpos( $pt, 'Uno' ) && false !== strpos( $pt, 'Tres' ), $pt );
	$pt_default = velocita_builder_render_element( array( 'id' => 'pt2', 'type' => 'progress_tracker', 'content' => array(), 'style' => array() ), $page_id, 0 );
	vb_w( 'progress: ejemplos por defecto', false !== strpos( $pt_default, 'Descubre' ) && false !== strpos( $pt_default, 'Publica' ), $pt_default );

	$sitemap_child = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'VB SITEMAP CHILD', 'post_parent' => $page_id ) );
	if ( ! is_wp_error( $sitemap_child ) ) {
		$created[] = $sitemap_child;
	}
	$sitemap_hidden = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'VB SITEMAP HIDDEN' ) );
	if ( ! is_wp_error( $sitemap_hidden ) ) {
		$created[] = $sitemap_hidden;
		update_post_meta( $sitemap_hidden, '_velocita_seo_noindex', '1' );
	}

	$GLOBALS['vb_ctx'] = 'p119/sitemap';
	$sm = velocita_builder_render_element( array(
		'id'      => 'sm1',
		'type'    => 'sitemap',
		'content' => array( 'postType' => 'page', 'showPosts' => true, 'orderBy' => 'title', 'depth' => 0 ),
		'style'   => array(),
	), $page_id, 0 );
	vb_w( 'sitemap: paginas y posts', false !== strpos( $sm, 'VB WIDGETS PAGE' ) && false !== strpos( $sm, 'VB SITEMAP CHILD' ) && false !== strpos( $sm, 'VB WIDGETS POST' ), $sm );
	vb_w( 'sitemap: noindex excluido', false === strpos( $sm, 'VB SITEMAP HIDDEN' ), $sm );
	vb_w( 'sitemap: accesible', false !== strpos( $sm, '<nav' ) && false !== strpos( $sm, 'aria-label="Mapa del sitio"' ), $sm );
	$sm_depth = velocita_builder_render_element( array(
		'id'      => 'sm2',
		'type'    => 'sitemap',
		'content' => array( 'postType' => 'page', 'showPosts' => false, 'orderBy' => 'title', 'depth' => 1 ),
		'style'   => array(),
	), $page_id, 0 );
	vb_w( 'sitemap: profundidad 1', false !== strpos( $sm_depth, 'VB WIDGETS PAGE' ) && false === strpos( $sm_depth, 'VB SITEMAP CHILD' ), $sm_depth );
	$sm_default = velocita_builder_render_element( array( 'id' => 'sm3', 'type' => 'sitemap', 'content' => array(), 'style' => array() ), $page_id, 0 );
	vb_w( 'sitemap: defecto con paginas reales', false !== strpos( $sm_default, 'VB WIDGETS PAGE' ) && false !== strpos( $sm_default, '<nav' ), $sm_default );

	$GLOBALS['vb_ctx'] = 'p119/site_title';
	$st = velocita_builder_render_element( array(
		'id'      => 'st1',
		'type'    => 'site_title',
		'content' => array( 'level' => 'h1', 'linkHome' => true ),
		'style'   => array(),
	), $page_id, 0 );
	vb_w( 'site title: h1 enlazado', false !== strpos( $st, '<h1' ) && false !== strpos( $st, '<a href="' . esc_url( home_url( '/' ) ) . '"' ), $st );
	vb_w( 'site title: nombre del sitio', false !== strpos( $st, esc_html( get_bloginfo( 'name' ) ) ), $st );
	$st_plain = velocita_builder_render_element( array( 'id' => 'st2', 'type' => 'site_title', 'content' => array( 'level' => 'h3', 'linkHome' => false ), 'style' => array() ), $page_id, 0 );
	vb_w( 'site title: h3 sin enlace', false !== strpos( $st_plain, '<h3' ) && false === strpos( $st_plain, '<a ' ), $st_plain );
	vb_w( 'P1-19: sin warnings nuevos', empty( $GLOBALS['vb_errs'] ), wp_json_encode( $GLOBALS['vb_errs'] ) );
} finally {
	restore_error_handler();
	foreach ( $created as $id ) {
		wp_delete_post( $id, true );
	}
	if ( $product_id && ( $prod = wc_get_product( $product_id ) ) ) {
		$prod->delete( true );
	}
}

WP_CLI::log( sprintf( '%d widgets, %d renders%s', count( $types ), $runs, $product_id ? ' (con producto de WooCommerce)' : '' ) );
foreach ( $fatal as $f ) {
	WP_CLI::log( "  FATAL $f" );
}
foreach ( $GLOBALS['vb_errs'] as $k => $ctxs ) {
	WP_CLI::log( "  WARN  $k  en: " . implode( ', ', array_slice( array_unique( $ctxs ), 0, 5 ) ) );
}
foreach ( $GLOBALS['vb_assert_fails'] as $fail ) {
	WP_CLI::log( "  FAIL  $fail" );
}
$bad = count( $fatal ) + count( $GLOBALS['vb_errs'] ) + count( $GLOBALS['vb_assert_fails'] );
WP_CLI::log( sprintf( "\nResultado: %d errores fatales, %d warnings, %d asserts fallidos", count( $fatal ), count( $GLOBALS['vb_errs'] ), count( $GLOBALS['vb_assert_fails'] ) ) );
if ( $bad ) {
	WP_CLI::halt( 1 );
}
