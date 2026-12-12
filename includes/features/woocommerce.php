<?php
/**
 * Velocita Builder - features/woocommerce
 *
 * Widgets de WooCommerce.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Ejecuta una plantilla de WooCommerce con $product (y su post) como
 * globales y los restaura despues. Antes se hacia "global $product;" tras
 * resolver el producto, lo que SOBRESCRIBIA la variable local con el global
 * vacio: fuera de una pagina de producto las plantillas recibian null
 * (error fatal en la galeria, datos vacios o de otro producto en el resto).
 */
function velocita_builder_with_product( $product, $callback ) {
	$prev_product = isset( $GLOBALS['product'] ) ? $GLOBALS['product'] : null;
	$prev_post    = isset( $GLOBALS['post'] ) ? $GLOBALS['post'] : null;
	$GLOBALS['product'] = $product;
	$product_post = get_post( $product->get_id() );
	if ( $product_post ) {
		$GLOBALS['post'] = $product_post;
		setup_postdata( $product_post );
	}
	try {
		call_user_func( $callback );
	} finally {
		$GLOBALS['product'] = $prev_product;
		$GLOBALS['post']    = $prev_post;
		if ( $prev_post instanceof WP_Post ) {
			setup_postdata( $prev_post );
		}
	}
}

// Helper: Get active WC Product
if ( ! function_exists( 'velocita_get_current_product' ) ) {
	function velocita_get_current_product( $post_id = 0 ) {
		global $product;
		if ( $product instanceof WC_Product ) {
			return $product;
		}
		if ( $post_id > 0 ) {
			$p = wc_get_product( $post_id );
			if ( $p ) return $p;
		}
		$current_id = get_the_ID();
		if ( $current_id ) {
			$p = wc_get_product( $current_id );
			if ( $p ) return $p;
		}
		$recent = wc_get_products( array( 'limit' => 1, 'status' => 'publish' ) );
		if ( ! empty( $recent ) ) {
			return $recent[0];
		}
		return null;
	}
}

/**
 * Tipos de widget que solo existen con WooCommerce activo.
 */
function velocita_builder_woo_widget_types() {
	return array(
		'product_grid',
		'add_to_cart',
		'wc_product_title',
		'wc_product_price',
		'wc_product_rating',
		'wc_product_description',
		'wc_product_gallery',
		'wc_product_add_to_cart',
		'wc_product_meta',
		'wc_product_tabs',
		'wc_related_products',
		'wc_breadcrumbs',
		'wc_cart_page',
		'wc_checkout_page',
		'wc_mini_cart',
		'wc_notices',
		'wc_account_page',
		'wc_product_stock',
		'wc_product_additional_info',
		'wc_purchase_summary',
		'wc_menu_cart',
		'wc_product_categories',
		'wc_cross_sells',
		'wc_upsells',
	);
}

// Register WooCommerce widgets only if WC is active
function velocita_builder_register_woo_widgets() {
	if ( ! class_exists( 'WooCommerce' ) ) {
		// Sin WooCommerce los tipos siguen existiendo en paginas guardadas.
		// Registramos un render nulo para no imprimir "Elemento desconocido".
		foreach ( velocita_builder_woo_widget_types() as $woo_type ) {
			velocita_register_widget( $woo_type, function () {
				return '<!-- velocita: WooCommerce no disponible -->';
			} );
		}
		return;
	}

	// Product Grid / Product Archive
	velocita_register_widget( 'product_grid', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();

		// En la tienda o en archivos de producto usamos el loop principal de
		// WooCommerce para que la plantilla de archivo sea 100% editable.
		$is_product_archive = ( function_exists( 'is_shop' ) && is_shop() )
			|| ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() );
		if ( $is_product_archive && ( ! isset( $content['queryContext'] ) || 'custom' !== $content['queryContext'] ) ) {
			ob_start();
			echo '<div class="' . esc_attr( $base_class ) . ' vb-wc-product-archive">';
			if ( function_exists( 'woocommerce_product_loop' ) && woocommerce_product_loop() ) {
				woocommerce_product_loop_start();
				while ( have_posts() ) {
					the_post();
					wc_get_template_part( 'content', 'product' );
				}
				woocommerce_product_loop_end();
				do_action( 'woocommerce_after_shop_loop' );
			} else {
				echo '<p class="vb-wc-empty">' . esc_html__( 'No hay productos disponibles.', 'velocita-builder' ) . '</p>';
			}
			echo '</div>';
			return ob_get_clean();
		}

		$limit    = ! empty( $content['queryLimit'] ) ? intval( $content['queryLimit'] ) : 4;
		$products = wc_get_products( array( 'limit' => $limit, 'status' => 'publish' ) );
		if ( empty( $products ) ) {
			// Mismo mensaje que la vista de tienda, en lugar de un bloque vacio.
			return '<div class="' . esc_attr( $base_class ) . '"><p class="vb-wc-empty">' . esc_html__( 'No hay productos disponibles.', 'velocita-builder' ) . '</p></div>';
		}
		$html = '<div class="' . esc_attr( $base_class ) . '" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:24px">';
		foreach ( $products as $product ) {
			$html .= '<div class="vb-product-card" style="background:#fff;border-radius:8px;overflow:hidden;border:1px solid #e2e8f0">';
			$html .= '<a href="' . esc_url( $product->get_permalink() ) . '">' . $product->get_image( 'medium', array( 'style' => 'width:100%;height:200px;object-fit:cover' ) ) . '</a>';
			$html .= '<div style="padding:16px"><h3 style="font-size:14px;font-weight:600;margin:0 0 8px 0"><a href="' . esc_url( $product->get_permalink() ) . '" style="color:#1e293b;text-decoration:none">' . esc_html( $product->get_name() ) . '</a></h3>';
			$html .= '<span style="font-size:16px;font-weight:700;color:#6366f1">' . $product->get_price_html() . '</span></div>';
			$html .= '</div>';
		}
		$html .= '</div>';
		return $html;
	} );

	// Add to Cart Button (Simple)
	velocita_register_widget( 'add_to_cart', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) ? $el['content'] : array();
		// productId es el campo propio; queryLimit se mantiene solo como respaldo
		// para contenido antiguo que guardaba ahi el ID del producto.
		$product_id = ! empty( $content['productId'] ) ? intval( $content['productId'] ) : ( ! empty( $content['queryLimit'] ) ? intval( $content['queryLimit'] ) : 0 );
		if ( $product_id <= 0 ) {
			$product = velocita_get_current_product( $post_id );
			$product_id = $product ? $product->get_id() : 0;
		}
		if ( $product_id <= 0 ) return '<div class="' . esc_attr( $base_class ) . '"><p>Selecciona un producto en la pestaña Contenido</p></div>';
		$product = wc_get_product( $product_id );
		if ( ! $product ) return '<div class="' . esc_attr( $base_class ) . '"><p>Producto no encontrado</p></div>';
		return '<div class="' . esc_attr( $base_class ) . '"><a href="?add-to-cart=' . $product_id . '" class="vb-add-to-cart button alt" style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">' . esc_html( $product->add_to_cart_text() ) . '</a></div>';
	} );

	// WC Product Title
	velocita_register_widget( 'wc_product_title', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		$title = $product ? $product->get_name() : get_the_title( $post_id );
		return '<div class="' . esc_attr( $base_class ) . '"><h1 class="product_title entry-title">' . esc_html( $title ) . '</h1></div>';
	} );

	// WC Product Price
	velocita_register_widget( 'wc_product_price', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		$price_html = $product ? $product->get_price_html() : '<span class="price"><span class="amount">$29.99</span></span>';
		return '<div class="' . esc_attr( $base_class ) . '"><p class="price">' . $price_html . '</p></div>';
	} );

	// WC Product Rating
	velocita_register_widget( 'wc_product_rating', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_template_single_rating' ) ) {
			velocita_builder_with_product( $product, 'woocommerce_template_single_rating' );
		} else {
			echo '<div class="woocommerce-product-rating"><span class="star-rating">★★★★★</span> (12 valoraciones)</div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Description
	velocita_register_widget( 'wc_product_description', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		$desc = $product ? $product->get_description() : get_the_content( null, false, $post_id );
		return '<div class="' . esc_attr( $base_class ) . '"><div class="woocommerce-product-details__short-description">' . wp_kses_post( wpautop( $desc ) ) . '</div></div>';
	} );

	// WC Product Gallery
	velocita_register_widget( 'wc_product_gallery', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_show_product_images' ) ) {
			velocita_builder_with_product( $product, 'woocommerce_show_product_images' );
		} else {
			echo '<div class="woocommerce-product-gallery"><img src="https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800" style="width:100%;max-height:400px;object-fit:cover;border-radius:12px;" /></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Add to Cart (Full Form with variations & quantity)
	velocita_register_widget( 'wc_product_add_to_cart', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_template_single_add_to_cart' ) ) {
			velocita_builder_with_product( $product, 'woocommerce_template_single_add_to_cart' );
		} else {
			echo '<form class="cart"><button type="button" class="single_add_to_cart_button button alt" style="padding:12px 24px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-weight:700">Añadir al carrito</button></form>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Meta
	velocita_register_widget( 'wc_product_meta', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_template_single_meta' ) ) {
			velocita_builder_with_product( $product, 'woocommerce_template_single_meta' );
		} else {
			echo '<div class="product_meta"><span>SKU: VEL-001</span> | <span>Categoría: General</span></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Product Tabs
	velocita_register_widget( 'wc_product_tabs', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_output_product_data_tabs' ) ) {
			velocita_builder_with_product( $product, 'woocommerce_output_product_data_tabs' );
		} else {
			echo '<div class="woocommerce-tabs"><ul class="tabs"><li><a href="#">Descripción</a></li></ul><div class="panel">Detalles del producto</div></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Related Products
	velocita_register_widget( 'wc_related_products', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'woocommerce_related_products' ) ) {
			velocita_builder_with_product( $product, function () { woocommerce_related_products( array( 'posts_per_page' => 4, 'columns' => 4 ) ); } );
		} else {
			echo '<div class="related products"><h2>Productos relacionados</h2></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Breadcrumbs
	velocita_register_widget( 'wc_breadcrumbs', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( function_exists( 'woocommerce_breadcrumb' ) ) {
			woocommerce_breadcrumb();
		} else {
			echo '<nav class="woocommerce-breadcrumb">Inicio / Tienda / Producto</nav>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Cart Page
	velocita_register_widget( 'wc_cart_page', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( shortcode_exists( 'woocommerce_cart' ) ) {
			echo do_shortcode( '[woocommerce_cart]' );
		} else {
			echo '<div class="woocommerce-cart-preview"><p>Página de Carrito WooCommerce (Shortcode [woocommerce_cart])</p></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Checkout Page
	velocita_register_widget( 'wc_checkout_page', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( shortcode_exists( 'woocommerce_checkout' ) ) {
			echo do_shortcode( '[woocommerce_checkout]' );
		} else {
			echo '<div class="woocommerce-checkout-preview"><p>Página de Checkout WooCommerce (Shortcode [woocommerce_checkout])</p></div>';
		}
		$html = ob_get_clean();
		return '<div class="' . esc_attr( $base_class ) . '">' . $html . '</div>';
	} );

	// WC Off-Canvas Mini-Cart Drawer
	velocita_register_widget( 'wc_mini_cart', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content       = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$show_badge    = ! isset( $content['showBadge'] ) || ! empty( $content['showBadge'] );
		$show_subtotal = ! isset( $content['showSubtotal'] ) || ! empty( $content['showSubtotal'] );
		$position      = ! empty( $content['drawerPosition'] ) ? $content['drawerPosition'] : 'right';

		$count    = function_exists( 'WC' ) && WC()->cart ? WC()->cart->get_cart_contents_count() : 0;
		$subtotal = function_exists( 'WC' ) && WC()->cart ? WC()->cart->get_cart_subtotal() : '$0.00';

		ob_start();
		echo '<div class="' . esc_attr( $base_class ) . ' velocita-mini-cart-wrapper">';
		echo '<button type="button" class="velocita-mini-cart-toggle" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;background:#1e293b;color:#fff;border:none;border-radius:8px;font-weight:600;font-size:13px;cursor:pointer;position:relative;">';
		echo '<span class="velocita-cart-icon">🛍️</span>';
		if ( $show_subtotal ) {
			echo '<span class="velocita-cart-subtotal">' . $subtotal . '</span>';
		}
		if ( $show_badge ) {
			echo '<span class="velocita-cart-badge" style="position:absolute;top:-6px;inset-inline-end:-6px;background:#ef4444;color:#fff;border-radius:9999px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800">' . $count . '</span>';
		}
		echo '</button>';

		// Off-Canvas Drawer Markup
		$drawer_pos_style = $position === 'left' ? 'left:0;right:auto;transform:translateX(-100%)' : 'right:0;left:auto;transform:translateX(100%)';
		echo '<div class="velocita-mini-cart-drawer" style="position:fixed;top:0;bottom:0;width:380px;max-width:90vw;background:#fff;z-index:999999;box-shadow:0 10px 40px rgba(0,0,0,0.2);transition:transform 0.3s ease;' . $drawer_pos_style . '">';
		echo '<div style="padding:16px 20px;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:between;border-bottom:1px solid #1e293b">';
		echo '<h3 style="margin:0;font-size:15px;font-weight:700">Carrito de Compras</h3>';
		echo '<button type="button" class="velocita-mini-cart-close" style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer">&times;</button>';
		echo '</div>';
		echo '<div class="velocita-mini-cart-content" style="padding:20px;height:calc(100% - 60px);overflow-y:auto">';
		if ( function_exists( 'woocommerce_mini_cart' ) ) {
			woocommerce_mini_cart();
		} else {
			echo '<p style="text-align:center;color:#64748b;font-size:13px">Tu carrito está vacío.</p>';
		}
		echo '</div>';
		echo '</div>';

		// Drawer Overlay Backdrop
		echo '<div class="velocita-mini-cart-overlay" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,0.6);z-index:999998;backdrop-filter:blur(2px)"></div>';

		echo '</div>';
		return ob_get_clean();
	} );

	// WC Notices
	velocita_register_widget( 'wc_notices', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( function_exists( 'woocommerce_output_all_notices' ) ) {
			woocommerce_output_all_notices();
		} elseif ( function_exists( 'wc_print_notices' ) ) {
			wc_print_notices();
		} else {
			echo '<div class="woocommerce-info">No hay avisos de WooCommerce disponibles.</div>';
		}
		return '<div class="' . esc_attr( $base_class ) . '">' . ob_get_clean() . '</div>';
	} );

	// WC My Account
	velocita_register_widget( 'wc_account_page', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		ob_start();
		if ( shortcode_exists( 'woocommerce_my_account' ) ) {
			echo do_shortcode( '[woocommerce_my_account]' );
		} else {
			echo '<div class="woocommerce-account-preview"><p>Mi Cuenta de WooCommerce (Shortcode [woocommerce_my_account])</p></div>';
		}
		return '<div class="' . esc_attr( $base_class ) . ' woocommerce-account-wrapper">' . ob_get_clean() . '</div>';
	} );

	// WC Product Stock
	velocita_register_widget( 'wc_product_stock', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$product = velocita_get_current_product( $post_id );
		$html    = '';
		if ( $product ) {
			if ( function_exists( 'wc_get_stock_html' ) ) {
				$html = wc_get_stock_html( $product );
			}
			if ( '' === $html ) {
				$html = $product->is_in_stock()
					? '<p class="stock in-stock">' . esc_html__( 'En stock', 'velocita-builder' ) . '</p>'
					: '<p class="stock out-of-stock">' . esc_html__( 'Agotado', 'velocita-builder' ) . '</p>';
			}
			if ( ! isset( $content['stockShowQuantity'] ) || ! empty( $content['stockShowQuantity'] ) ) {
				if ( $product->managing_stock() ) {
					$qty = $product->get_stock_quantity();
					if ( null !== $qty ) {
						$html .= '<span class="vb-stock-quantity">' . esc_html( sprintf( __( '%s unidades disponibles', 'velocita-builder' ), $qty ) ) . '</span>';
					}
				}
			}
		} else {
			$html = '<p class="stock in-stock">' . esc_html__( 'En stock', 'velocita-builder' ) . '</p>';
		}
		return '<div class="' . esc_attr( $base_class ) . ' vb-product-stock">' . $html . '</div>';
	} );

	// WC Additional Information
	velocita_register_widget( 'wc_product_additional_info', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$product = velocita_get_current_product( $post_id );
		ob_start();
		if ( $product && function_exists( 'wc_display_product_attributes' ) ) {
			wc_display_product_attributes( $product );
		} else {
			echo '<p class="vb-wc-empty">' . esc_html__( 'No hay información adicional disponible.', 'velocita-builder' ) . '</p>';
		}
		$html = ob_get_clean();
		if ( '' === trim( wp_strip_all_tags( $html ) ) ) {
			$html = '<p class="vb-wc-empty">' . esc_html__( 'No hay información adicional disponible.', 'velocita-builder' ) . '</p>';
		}
		return '<div class="' . esc_attr( $base_class ) . ' woocommerce-product-attributes-wrapper">' . $html . '</div>';
	} );

	// WC Purchase Summary (cart totals or checkout review)
	velocita_register_widget( 'wc_purchase_summary', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$context = ! empty( $content['summaryContext'] ) ? $content['summaryContext'] : 'auto';
		if ( 'auto' === $context ) {
			$context = ( function_exists( 'is_checkout' ) && is_checkout() ) ? 'checkout' : 'cart';
		}
		ob_start();
		if ( 'checkout' === $context ) {
			global $checkout;
			if ( ! isset( $checkout ) && function_exists( 'WC' ) && WC()->checkout() ) {
				$checkout = WC()->checkout();
			}
			if ( function_exists( 'woocommerce_order_review' ) ) {
				woocommerce_order_review();
			}
		}
		if ( 'cart' === $context && function_exists( 'woocommerce_cart_totals' ) ) {
			woocommerce_cart_totals();
		}
		$html = ob_get_clean();
		if ( '' === trim( $html ) ) {
			$html = '<p class="vb-wc-empty">' . esc_html__( 'Añade productos para ver el resumen de compra.', 'velocita-builder' ) . '</p>';
		}
		return '<div class="' . esc_attr( $base_class ) . ' woocommerce-purchase-summary">' . $html . '</div>';
	} );

	// WC Menu Cart
	velocita_register_widget( 'wc_menu_cart', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content       = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$show_count    = ! isset( $content['menuCartShowCount'] ) || ! empty( $content['menuCartShowCount'] );
		$show_subtotal = ! isset( $content['menuCartShowSubtotal'] ) || ! empty( $content['menuCartShowSubtotal'] );
		$count         = function_exists( 'WC' ) && WC()->cart ? WC()->cart->get_cart_contents_count() : 0;
		$subtotal      = function_exists( 'WC' ) && WC()->cart ? WC()->cart->get_cart_subtotal() : '';
		$cart_url      = function_exists( 'wc_get_cart_url' ) ? wc_get_cart_url() : '#';
		$icon          = ! empty( $content['cartIcon'] ) ? $content['cartIcon'] : 'shopping-cart';
		$svg           = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';
		if ( 'shopping-bag' === $icon ) {
			$svg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
		} elseif ( 'basket' === $icon ) {
			$svg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 11 4-7"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.6-7.4"/><path d="M9 11v6"/><path d="M15 11v6"/></svg>';
		}
		$html  = '<div class="' . esc_attr( $base_class ) . ' velocita-menu-cart-wrapper">';
		$html .= '<a class="velocita-menu-cart" href="' . esc_url( $cart_url ) . '" aria-label="' . esc_attr__( 'Ver carrito', 'velocita-builder' ) . '">';
		$html .= '<span class="velocita-menu-cart-icon">' . $svg . '</span>';
		if ( $show_subtotal ) {
			$html .= '<span class="velocita-menu-cart-subtotal">' . $subtotal . '</span>';
		}
		if ( $show_count ) {
			$html .= '<span class="velocita-menu-cart-count">' . intval( $count ) . '</span>';
		}
		$html .= '</a></div>';
		return $html;
	} );

	// WC Product Categories
	velocita_register_widget( 'wc_product_categories', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content    = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$layout     = ! empty( $content['categoriesLayout'] ) ? $content['categoriesLayout'] : 'grid';
		$columns    = ! empty( $content['categoriesColumns'] ) ? max( 2, min( 4, intval( $content['categoriesColumns'] ) ) ) : 3;
		$show_count = ! isset( $content['categoriesShowCount'] ) || ! empty( $content['categoriesShowCount'] );
		$terms      = get_terms( array(
			'taxonomy'   => 'product_cat',
			'hide_empty' => false,
			'parent'     => 0,
		) );
		if ( is_wp_error( $terms ) || empty( $terms ) ) {
			return '<div class="' . esc_attr( $base_class ) . '"><p class="vb-wc-empty">' . esc_html__( 'No hay categorías de producto.', 'velocita-builder' ) . '</p></div>';
		}
		$style = 'grid' === $layout
			? 'display:grid;grid-template-columns:repeat(' . $columns . ',minmax(0,1fr));gap:14px;'
			: 'display:flex;flex-direction:column;gap:8px;';
		$html = '<div class="' . esc_attr( $base_class ) . '"><div class="vb-wc-product-categories" style="' . esc_attr( $style ) . '">';
		foreach ( $terms as $term ) {
			$link = get_term_link( $term );
			if ( is_wp_error( $link ) ) {
				continue;
			}
			$html .= '<a class="vb-wc-category" href="' . esc_url( $link ) . '">';
			$html .= '<span class="vb-wc-category-name">' . esc_html( $term->name ) . '</span>';
			if ( $show_count ) {
				$html .= '<span class="vb-wc-category-count">' . intval( $term->count ) . '</span>';
			}
			$html .= '</a>';
		}
		$html .= '</div></div>';
		return $html;
	} );

	// WC Cross-sells
	velocita_register_widget( 'wc_cross_sells', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$product = velocita_get_current_product( $post_id );
		$ids     = $product ? $product->get_cross_sell_ids() : array();
		if ( empty( $ids ) && function_exists( 'WC' ) && WC()->cart ) {
			$ids = WC()->cart->get_cross_sells();
		}
		$ids = array_values( array_filter( array_map( 'intval', (array) $ids ) ) );
		if ( empty( $ids ) ) {
			return '<div class="' . esc_attr( $base_class ) . '"><p class="vb-wc-empty">' . esc_html__( 'No hay cross-sells configurados.', 'velocita-builder' ) . '</p></div>';
		}
		$title = ! empty( $content['text'] ) ? $content['text'] : __( 'También te puede interesar', 'velocita-builder' );
		$html  = '<div class="' . esc_attr( $base_class ) . ' cross-sells"><h2 class="vb-wc-section-title">' . esc_html( $title ) . '</h2>';
		$html .= do_shortcode( '[products ids="' . implode( ',', $ids ) . '" columns="4" limit="' . count( $ids ) . '"]' );
		$html .= '</div>';
		return $html;
	} );

	// WC Upsells
	velocita_register_widget( 'wc_upsells', function( $el, $children_html, $base_class, $resolve_text, $post_id ) {
		$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
		$product = velocita_get_current_product( $post_id );
		$ids     = $product ? $product->get_upsell_ids() : array();
		$ids     = array_values( array_filter( array_map( 'intval', (array) $ids ) ) );
		if ( empty( $ids ) ) {
			return '<div class="' . esc_attr( $base_class ) . '"><p class="vb-wc-empty">' . esc_html__( 'No hay upsells configurados.', 'velocita-builder' ) . '</p></div>';
		}
		$title = ! empty( $content['text'] ) ? $content['text'] : __( 'Productos recomendados', 'velocita-builder' );
		$html  = '<div class="' . esc_attr( $base_class ) . ' upsells"><h2 class="vb-wc-section-title">' . esc_html( $title ) . '</h2>';
		$html .= do_shortcode( '[products ids="' . implode( ',', $ids ) . '" columns="3" limit="' . count( $ids ) . '"]' );
		$html .= '</div>';
		return $html;
	} );
}

add_action( 'init', 'velocita_builder_register_woo_widgets', 20 );

// WooCommerce AJAX Fragment update for Mini-Cart
function velocita_builder_mini_cart_fragments( $fragments ) {
	if ( ! function_exists( 'WC' ) || ! WC()->cart ) return $fragments;
	$count    = WC()->cart->get_cart_contents_count();
	$subtotal = WC()->cart->get_cart_subtotal();

	$fragments['span.velocita-cart-badge']    = '<span class="velocita-cart-badge" style="position:absolute;top:-6px;inset-inline-end:-6px;background:#ef4444;color:#fff;border-radius:9999px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800">' . $count . '</span>';
	$fragments['span.velocita-cart-subtotal'] = '<span class="velocita-cart-subtotal">' . $subtotal . '</span>';
	$fragments['span.velocita-menu-cart-count'] = '<span class="velocita-menu-cart-count">' . intval( $count ) . '</span>';
	$fragments['span.velocita-menu-cart-subtotal'] = '<span class="velocita-menu-cart-subtotal">' . $subtotal . '</span>';

	ob_start();
	echo '<div class="velocita-mini-cart-content" style="padding:20px;height:calc(100% - 60px);overflow-y:auto">';
	if ( function_exists( 'woocommerce_mini_cart' ) ) {
		woocommerce_mini_cart();
	}
	echo '</div>';
	$fragments['div.velocita-mini-cart-content'] = ob_get_clean();

	return $fragments;
}

add_filter( 'woocommerce_add_to_cart_fragments', 'velocita_builder_mini_cart_fragments' );

// Script de eventos Off-Canvas Mini-Cart
function velocita_builder_mini_cart_script() {
	if ( is_admin() ) return;
	if ( ! function_exists( 'WC' ) || ! velocita_builder_context_has_widget( 'wc_mini_cart' ) ) return;
	echo '<script>(function(){document.addEventListener("DOMContentLoaded",function(){function openCart(){var d=document.querySelector(".velocita-mini-cart-drawer");var o=document.querySelector(".velocita-mini-cart-overlay");if(d){d.style.transform="translateX(0)";}if(o){o.style.display="block";}}function closeCart(){var d=document.querySelector(".velocita-mini-cart-drawer");var o=document.querySelector(".velocita-mini-cart-overlay");if(d){var pos=d.style.left==="0px"?"-100%":"100%";d.style.transform="translateX("+pos+")";}if(o){o.style.display="none";}}document.addEventListener("click",function(e){if(e.target.closest(".velocita-mini-cart-toggle")){e.preventDefault();openCart();}if(e.target.closest(".velocita-mini-cart-close")||e.target.matches(".velocita-mini-cart-overlay")){closeCart();}});if(typeof jQuery!=="undefined"){jQuery(document.body).on("added_to_cart",function(){openCart();});}});})();</script>';
}

add_action( 'wp_footer', 'velocita_builder_mini_cart_script', 997 );
