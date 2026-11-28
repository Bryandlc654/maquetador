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
$GLOBALS['vb_ctx']  = '';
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
$bad = count( $fatal ) + count( $GLOBALS['vb_errs'] );
WP_CLI::log( sprintf( "\nResultado: %d errores fatales, %d warnings", count( $fatal ), count( $GLOBALS['vb_errs'] ) ) );
if ( $bad ) {
	WP_CLI::halt( 1 );
}
