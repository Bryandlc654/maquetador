<?php
/**
 * Velocita Builder - revisions-motion
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   VERSION HISTORY (WordPress Revisions) — 100%
   ========================================================================== */

// Limit revisions to last 15 per page
function velocita_builder_limit_revisions( $num, $post ) {
	return 15;
}
add_filter( 'wp_revisions_to_keep', 'velocita_builder_limit_revisions', 10, 2 );

// Clean up revision meta on revision delete
function velocita_builder_delete_revision_meta( $revision_id ) {
	delete_post_meta( $revision_id, '_velocita_elements_json' );
	delete_post_meta( $revision_id, '_velocita_element_count' );
}
add_action( 'delete_post', 'velocita_builder_delete_revision_meta' );

// Add "Revisions" button in admin bar for Velocita pages
function velocita_builder_admin_bar_revisions( $wp_admin_bar ) {
	if ( is_admin() || ! is_singular( array( 'page', 'post' ) ) ) return;
	$post_id = get_the_ID();
	$elements = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $elements ) ) return;
	$revisions = wp_get_post_revisions( $post_id );
	if ( count( $revisions ) <= 1 ) return;
	$wp_admin_bar->add_node( array(
		'id'    => 'velocita-revisions',
		'title' => 'Historial (' . count( $revisions ) . ' revisiones)',
		'href'  => admin_url( 'revision.php?revision=' . array_key_first( $revisions ) ),
		'meta'  => array( 'title' => 'Ver historial de cambios de Velocita' ),
	) );
}
add_action( 'admin_bar_menu', 'velocita_builder_admin_bar_revisions', 100 );


/* ==========================================================================
   MOTION EFFECTS � Sticky + Parallax + Scroll Animations
   ========================================================================== */

// Add motion data attributes to elements
function velocita_builder_add_motion_attrs( $html, $el ) {
	return velocita_builder_inject_html_attributes( $html, velocita_builder_motion_attributes_html( $el ) );
}
add_filter( 'velocita_render_element_html', 'velocita_builder_add_motion_attrs', 20, 2 );

// Inject lightweight Intersection Observer for scroll animations + sticky + parallax + entrance
function velocita_builder_motion_script() {
	if ( is_admin() ) return;
	if ( ! velocita_builder_context_has_motion() ) return;
	echo '<script>(function(){/* P1-11: el motor vive en assets/motion.js */})();</script>';
}


/* ==========================================================================
   DYNAMIC BINDING � ACF Integration
   ========================================================================== */

// Extended resolve_text with ACF support
function velocita_builder_resolve_dynamic_text( $text, $field_key, $post_id, $db = array() ) {
	if ( empty( $field_key ) ) return $text;

	if ( $field_key === 'post_title' ) { $p = get_post( $post_id ); return $p ? $p->post_title : $text; }
	if ( $field_key === 'post_author' ) { $p = get_post( $post_id ); $aid = $p ? $p->post_author : 0; return $aid ? get_the_author_meta( 'display_name', $aid ) : $text; }
	if ( $field_key === 'post_date' ) return get_the_date( '', $post_id ) ?: $text;
	if ( $field_key === 'post_excerpt' ) { $excerpt = get_the_excerpt( $post_id ); return $excerpt ? wp_strip_all_tags( $excerpt ) : $text; }
	if ( $field_key === 'post_featured_image' ) { $img = get_the_post_thumbnail_url( $post_id, 'full' ); return $img ?: $text; }
	if ( $field_key === 'post_categories' ) { $cats = get_the_category_list( ', ', '', $post_id ); return $cats ? wp_strip_all_tags( $cats ) : $text; }
	if ( $field_key === 'post_tags' ) { $tags = get_the_tag_list( '', ', ', $post_id ); return $tags ? wp_strip_all_tags( $tags ) : $text; }
	if ( $field_key === 'site_title' ) return get_bloginfo( 'name' ) ?: $text;
	if ( $field_key === 'site_tagline' ) return get_bloginfo( 'description' ) ?: $text;
	if ( $field_key === 'current_year' ) return date( 'Y' );

	if ( $field_key === 'woo_price' && function_exists( 'wc_get_product' ) ) {
		$pid = ! empty( $db['fallbackValue'] ) ? intval( $db['fallbackValue'] ) : $post_id;
		$product = wc_get_product( $pid );
		return $product ? $product->get_price_html() : $text;
	}
	if ( $field_key === 'woo_title' && function_exists( 'wc_get_product' ) ) {
		$pid = ! empty( $db['fallbackValue'] ) ? intval( $db['fallbackValue'] ) : $post_id;
		$product = wc_get_product( $pid );
		return $product ? $product->get_name() : $text;
	}
	if ( function_exists( 'wc_get_product' ) && in_array( $field_key, array( 'woo_sku', 'woo_rating', 'woo_stock', 'woo_stock_qty', 'woo_short_description', 'woo_categories' ), true ) ) {
		$product = velocita_get_current_product( $post_id );
		if ( $product instanceof WC_Product ) {
			if ( 'woo_sku' === $field_key ) return $product->get_sku() ?: $text;
			if ( 'woo_rating' === $field_key ) return (string) $product->get_average_rating();
			if ( 'woo_stock' === $field_key ) return $product->is_in_stock() ? __( 'En stock', 'velocita-builder' ) : __( 'Agotado', 'velocita-builder' );
			if ( 'woo_stock_qty' === $field_key ) return null !== $product->get_stock_quantity() ? (string) $product->get_stock_quantity() : $text;
			if ( 'woo_short_description' === $field_key ) return wp_strip_all_tags( $product->get_short_description() ) ?: $text;
			if ( 'woo_categories' === $field_key ) return wp_strip_all_tags( wc_get_product_category_list( $product->get_id(), ', ' ) ) ?: $text;
		}
		return $text;
	}

	if ( function_exists( 'get_field' ) ) {
		$acf_name = ! empty( $db['acfFieldName'] ) ? $db['acfFieldName'] : ( ! empty( $db['fallbackValue'] ) ? $db['fallbackValue'] : '' );
		if ( ( $field_key === 'acf_text' || $field_key === 'acf_image' || $field_key === 'acf_url' ) && $acf_name ) {
			$value = get_field( $acf_name, $post_id );
			if ( $value ) {
				if ( is_array( $value ) ) return esc_url( $value['url'] ?? '' ) ?: $text;
				return ( $field_key === 'acf_url' ? esc_url( (string) $value ) : esc_html( (string) $value ) ) ?: $text;
			}
		}
	}
	if ( $field_key === 'custom_meta' ) {
		$meta = get_post_meta( $post_id, '_velocita_custom_meta', true );
		return $meta ?: ( ! empty( $db['fallbackValue'] ) ? $db['fallbackValue'] : $text );
	}
	return $text;
}

// Override the element renderer resolve_text function
function velocita_builder_update_resolve_text() {
	// Hook into the renderer to use our extended resolver
	add_filter( 'velocita_render_element_html', function( $html, $el ) {
		// This is handled inside each widget renderer via $resolve_text callback
		return $html;
	}, 1, 2 );
}

/**
 * P1-13: resuelve etiquetas inline tipo {post_title} o {product_price}.
 * Se aplica al texto de los widgets y a las etiquetas de botones.
 */
function velocita_builder_resolve_inline_tags( $text, $post_id = 0 ) {
	$text = (string) $text;
	if ( '' === $text || false === strpos( $text, '{' ) ) {
		return $text;
	}

	$product = null;
	if ( function_exists( 'wc_get_product' ) ) {
		if ( $post_id > 0 && 'product' === get_post_type( $post_id ) ) {
			$product = wc_get_product( $post_id );
		}
		if ( ! $product && isset( $GLOBALS['product'] ) && $GLOBALS['product'] instanceof WC_Product ) {
			$product = $GLOBALS['product'];
		}
		if ( ! $product && function_exists( 'is_product' ) && is_product() ) {
			$product = wc_get_product( get_queried_object_id() );
		}
		if ( ! $product && function_exists( 'WC' ) && WC()->cart && ! WC()->cart->is_empty() ) {
			$cart_items = WC()->cart->get_cart();
			$first      = reset( $cart_items );
			if ( ! empty( $first['product_id'] ) ) {
				$product = wc_get_product( $first['product_id'] );
			}
		}
	}

	$cart = function_exists( 'WC' ) && WC()->cart ? WC()->cart : null;
	$post = $post_id > 0 ? get_post( $post_id ) : get_queried_object();

	$replacements = array(
		'post_title'      => $post instanceof WP_Post ? get_the_title( $post ) : '',
		'post_excerpt'    => $post instanceof WP_Post ? wp_strip_all_tags( get_the_excerpt( $post ) ) : '',
		'post_date'       => $post instanceof WP_Post ? get_the_date( '', $post ) : '',
		'post_author'     => $post instanceof WP_Post ? get_the_author_meta( 'display_name', $post->post_author ) : '',
		'post_id'         => $post instanceof WP_Post ? (string) $post->ID : '',
		'post_terms'      => $post instanceof WP_Post ? wp_strip_all_tags( get_the_category_list( ', ', '', $post->ID ) ) : '',
		'site_title'      => get_bloginfo( 'name' ),
		'site_tagline'    => get_bloginfo( 'description' ),
		'current_year'    => date( 'Y' ),
		'cart_count'      => $cart ? (string) $cart->get_cart_contents_count() : '0',
		'cart_subtotal'   => $cart ? wp_strip_all_tags( $cart->get_cart_subtotal() ) : '',
		'cart_total'      => $cart ? wp_strip_all_tags( $cart->get_total() ) : '',
		'shop_url'        => function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'shop' ) : home_url( '/' ),
		'cart_url'        => function_exists( 'wc_get_cart_url' ) ? wc_get_cart_url() : '',
		'checkout_url'    => function_exists( 'wc_get_checkout_url' ) ? wc_get_checkout_url() : '',
		'account_url'     => function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'myaccount' ) : '',
		'currency'        => function_exists( 'get_woocommerce_currency_symbol' ) ? get_woocommerce_currency_symbol() : '',
	);

	if ( $product instanceof WC_Product ) {
		$replacements['product_title']       = $product->get_name();
		$replacements['product_price']       = wp_strip_all_tags( $product->get_price_html() );
		$replacements['product_regular_price'] = wp_strip_all_tags( wc_price( $product->get_regular_price() ) );
		$replacements['product_sale_price']  = '' !== (string) $product->get_sale_price() ? wp_strip_all_tags( wc_price( $product->get_sale_price() ) ) : '';
		$replacements['product_sku']         = $product->get_sku();
		$replacements['product_rating']      = (string) $product->get_average_rating();
		$replacements['product_stock']       = $product->is_in_stock() ? __( 'En stock', 'velocita-builder' ) : __( 'Agotado', 'velocita-builder' );
		$replacements['product_stock_qty']   = null !== $product->get_stock_quantity() ? (string) $product->get_stock_quantity() : '';
		$replacements['product_short_description'] = wp_strip_all_tags( $product->get_short_description() );
		$replacements['product_description'] = wp_strip_all_tags( $product->get_description() );
		$replacements['product_categories']  = wp_strip_all_tags( wc_get_product_category_list( $product->get_id(), ', ' ) );
		$replacements['product_tags']        = wp_strip_all_tags( wc_get_product_tag_list( $product->get_id(), ', ' ) );
		$replacements['product_type']        = $product->get_type();
		$replacements['product_weight']      = $product->get_weight() ? wc_format_weight( $product->get_weight() ) : '';
		$replacements['product_dimensions']  = $product->has_dimensions() ? wc_format_dimensions( $product->get_dimensions( false ) ) : '';
		$image_id = $product->get_image_id();
		$replacements['product_image']       = $image_id ? (string) wp_get_attachment_image_url( $image_id, 'full' ) : '';
		$replacements['product_gallery']     = implode( ',', array_filter( array_map( function( $id ) {
			return wp_get_attachment_image_url( $id, 'full' );
		}, $product->get_gallery_image_ids() ) ) );
		$replacements['product_url']         = $product->get_permalink();
	}

	$replacements = array_filter(
		$replacements,
		function( $value ) {
			return null !== $value;
		}
	);

	return preg_replace_callback(
		'/\{([a-zA-Z0-9_:-]+)\}/',
		function( $matches ) use ( $replacements, $post ) {
			$tag = $matches[1];
			if ( isset( $replacements[ $tag ] ) ) {
				return (string) $replacements[ $tag ];
			}
			if ( 0 === strpos( $tag, 'custom_field:' ) && $post instanceof WP_Post ) {
				$meta_key = substr( $tag, strlen( 'custom_field:' ) );
				$value    = get_post_meta( $post->ID, $meta_key, true );
				return is_scalar( $value ) ? wp_strip_all_tags( (string) $value ) : '';
			}
			return $matches[0];
		},
		$text
	);
}


