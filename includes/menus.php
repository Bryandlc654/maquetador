<?php
/**
 * Velocita Builder - menus
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   P0-07 MENU / NAVIGATION
   ========================================================================== */

function velocita_builder_menu_item_tree( $items, $parent = 0 ) {
	$tree = array();
	foreach ( (array) $items as $item ) {
		if ( (int) $item->menu_item_parent !== (int) $parent ) {
			continue;
		}
		$tree[] = array(
			'id'       => (string) $item->ID,
			'title'    => wp_strip_all_tags( $item->title ),
			'url'      => esc_url_raw( $item->url ),
			'children' => velocita_builder_menu_item_tree( $items, (int) $item->ID ),
		);
	}
	return $tree;
}

function velocita_builder_get_menus_data() {
	if ( ! function_exists( 'wp_get_nav_menus' ) ) {
		return array();
	}
	$menus = wp_get_nav_menus();
	$data  = array();
	foreach ( $menus as $menu ) {
		$items = wp_get_nav_menu_items( $menu->term_id );
		$data[] = array(
			'id'    => (string) $menu->term_id,
			'name'  => $menu->name,
			'slug'  => $menu->slug,
			'items' => $items ? velocita_builder_menu_item_tree( $items ) : array(),
		);
	}
	return $data;
}

class Velocita_Menu_Walker extends Walker_Nav_Menu {
	/** @var bool */
	public $mega = false;

	public function start_lvl( &$output, $depth = 0, $args = null ) {
		$indent = str_repeat( "\t", $depth );
		$class  = $this->mega ? 'vb-submenu vb-submenu--mega' : 'vb-submenu';
		$output .= "\n{$indent}<ul class=\"{$class}\">\n";
	}

	public function end_lvl( &$output, $depth = 0, $args = null ) {
		$indent = str_repeat( "\t", $depth );
		$output .= "{$indent}</ul>\n";
	}

	public function start_el( &$output, $item, $depth = 0, $args = null, $id = 0 ) {
		$classes   = empty( $item->classes ) ? array() : (array) $item->classes;
		$has_children = in_array( 'menu-item-has-children', $classes, true );
		$classes[] = 'vb-menu-item';
		if ( $has_children ) {
			$classes[] = 'vb-menu-item--has-children';
		}
		$class_names = implode( ' ', array_map( 'sanitize_html_class', array_filter( $classes ) ) );

		$atts = array(
			'href'  => ! empty( $item->url ) ? esc_url( $item->url ) : '#',
			'class' => 'vb-menu-link',
		);
		if ( ! empty( $item->target ) ) {
			$atts['target'] = esc_attr( $item->target );
		}
		if ( ! empty( $item->xfn ) ) {
			$atts['rel'] = esc_attr( $item->xfn );
		}

		$attributes = '';
		foreach ( $atts as $key => $value ) {
			$attributes .= ' ' . $key . '="' . esc_attr( $value ) . '"';
		}

		$title = apply_filters( 'the_title', $item->title, $item->ID );
		$output .= '<li class="' . esc_attr( $class_names ) . '">';
		$output .= '<a' . $attributes . '>' . esc_html( $title );
		if ( $has_children ) {
			$output .= '<span class="vb-menu-caret" aria-hidden="true"></span>';
		}
		$output .= '</a>';
	}
}

function velocita_builder_menu_fallback( $args ) {
	$items = '';
	if ( function_exists( 'wp_list_pages' ) ) {
		$items = wp_list_pages( array( 'title_li' => '', 'echo' => false, 'depth' => 2 ) );
	}
	if ( empty( $items ) ) {
		$items = '<li class="vb-menu-item"><a class="vb-menu-link" href="' . esc_url( home_url( '/' ) ) . '">Inicio</a></li>';
	}
	echo '<ul class="vb-menu-list">' . $items . '</ul>';
}

function velocita_builder_render_menu_widget( $el, $children_html, $base_class, $resolve_text, $post_id ) {
	$content = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
	$style   = isset( $el['style'] ) && is_array( $el['style'] ) ? $el['style'] : array();

	$menu_id       = isset( $content['menuId'] ) ? intval( $content['menuId'] ) : 0;
	$location      = isset( $content['menuLocation'] ) ? sanitize_key( $content['menuLocation'] ) : '';
	$layout        = isset( $content['menuLayout'] ) && 'vertical' === $content['menuLayout'] ? 'vertical' : 'horizontal';
	$behavior      = isset( $content['mobileBehavior'] ) ? sanitize_key( $content['mobileBehavior'] ) : 'hamburger';
	if ( ! in_array( $behavior, array( 'hamburger', 'offcanvas', 'none' ), true ) ) {
		$behavior = 'hamburger';
	}
	$submenu_style = isset( $content['submenuStyle'] ) && 'mega' === $content['submenuStyle'] ? 'mega' : 'dropdown';
	$columns       = isset( $content['megaColumns'] ) ? max( 2, min( 5, intval( $content['megaColumns'] ) ) ) : 3;
	$position      = isset( $content['offcanvasPosition'] ) && 'left' === $content['offcanvasPosition'] ? 'left' : 'right';
	$breakpoint    = isset( $content['mobileBreakpoint'] ) ? intval( $content['mobileBreakpoint'] ) : 768;
	if ( $breakpoint < 320 || $breakpoint > 1600 ) {
		$breakpoint = 768;
	}
	$toggle_label  = isset( $content['menuToggleLabel'] ) && $content['menuToggleLabel'] !== '' ? $content['menuToggleLabel'] : 'Menu';
	$element_id    = isset( $el['id'] ) ? sanitize_html_class( $el['id'] ) : 'menu';
	$panel_id      = 'vb-menu-panel-' . $element_id;

	$wrapper_classes = array( 'vb-menu', 'vb-menu--' . $layout, 'vb-menu--mobile-' . $behavior );
	if ( 'mega' === $submenu_style ) {
		$wrapper_classes[] = 'vb-menu--mega';
	}
	if ( 'offcanvas' === $behavior ) {
		$wrapper_classes[] = 'vb-menu--offcanvas-' . $position;
	}

	$walker = new Velocita_Menu_Walker();
	$walker->mega = ( 'mega' === $submenu_style );

	$menu_args = array(
		'container'      => false,
		'menu_class'     => 'vb-menu-list',
		'menu_id'        => $panel_id . '-list',
		'depth'          => 0,
		'echo'           => false,
		'fallback_cb'    => 'velocita_builder_menu_fallback',
		'walker'         => $walker,
	);
	if ( $menu_id > 0 ) {
		$menu_args['menu'] = $menu_id;
	} elseif ( $location !== '' && function_exists( 'has_nav_menu' ) && has_nav_menu( $location ) ) {
		$menu_args['theme_location'] = $location;
	} else {
		$menus = function_exists( 'wp_get_nav_menus' ) ? wp_get_nav_menus() : array();
		if ( ! empty( $menus ) ) {
			$menu_args['menu'] = $menus[0]->term_id;
		}
	}

	$menu_html = wp_nav_menu( $menu_args );
	if ( ! $menu_html ) {
		ob_start();
		velocita_builder_menu_fallback( $menu_args );
		$menu_html = ob_get_clean();
	}

	// Ajustes visuales que dependen del estilo del elemento.
	$link_css = '';
	foreach ( array( 'fontSize' => 'font-size', 'fontWeight' => 'font-weight', 'fontFamily' => 'font-family', 'lineHeight' => 'line-height', 'textTransform' => 'text-transform' ) as $key => $property ) {
		if ( ! empty( $style[ $key ] ) ) {
			$link_css .= $property . ':' . esc_attr( $style[ $key ] ) . ';';
		}
	}
	$link_color = ! empty( $style['textColor'] ) ? $style['textColor'] : 'inherit';
	$hover_color = ! empty( $style['hoverTextColor'] ) ? $style['hoverTextColor'] : '';
	$gap = ! empty( $style['gap'] ) ? $style['gap'] : '24px';

	$id_selector = '.vb-el-' . $element_id;
	$bp_desktop  = $breakpoint + 1;
	$style_lines = array(
		$id_selector . '{--vb-menu-cols:' . $columns . ';--vb-menu-gap:' . esc_attr( $gap ) . ';}',
		$id_selector . ' .vb-menu-link{' . $link_css . 'color:' . esc_attr( $link_color ) . ';}',
	);
	if ( $hover_color !== '' ) {
		$style_lines[] = $id_selector . ' .vb-menu-link:hover,' . $id_selector . ' .vb-menu-link:focus{' . 'color:' . esc_attr( $hover_color ) . ';}';
	}

	if ( 'none' === $behavior ) {
		$style_lines[] = $id_selector . ' .vb-menu-toggle{display:none;}';
		$style_lines[] = $id_selector . ' .vb-menu-panel{display:block;}';
		$style_lines[] = $id_selector . ' .vb-menu-list{display:flex;flex-direction:' . ( $layout === 'vertical' ? 'column' : 'row' ) . ';}';
	} else {
		$style_lines[] = '@media(min-width:' . $bp_desktop . 'px){' . $id_selector . ' .vb-menu-toggle{display:none;}' . $id_selector . ' .vb-menu-panel{display:block;}' . $id_selector . ' .vb-menu-list{display:flex;flex-direction:' . ( $layout === 'vertical' ? 'column' : 'row' ) . ';} }';
		if ( 'offcanvas' === $behavior ) {
			$side = 'left' === $position ? 'left' : 'right';
			$hidden_transform = 'left' === $position ? 'translateX(-100%)' : 'translateX(100%)';
			$style_lines[] = '@media(max-width:' . $breakpoint . 'px){' . $id_selector . ' .vb-menu-toggle{display:inline-flex;}' . $id_selector . ' .vb-menu-panel{display:block;position:fixed;top:0;bottom:0;' . $side . ':0;width:320px;max-width:88vw;background:#fff;padding:24px;box-shadow:0 20px 60px rgba(15,23,42,0.3);z-index:100000;overflow-y:auto;transform:' . $hidden_transform . ';transition:transform .28s ease;}' . $id_selector . ' .vb-menu-panel.is-open{transform:translateX(0);}' . $id_selector . ' .vb-menu-overlay{display:none;position:fixed;inset:0;background:rgba(15,23,42,0.5);z-index:99999;}' . $id_selector . ' .vb-menu-overlay.is-open{display:block;}' . $id_selector . ' .vb-menu-list{display:flex;flex-direction:column;gap:2px;}' . $id_selector . ' .vb-submenu{position:static;box-shadow:none;border:0;padding:4px 0 6px 16px;min-width:0;}' . $id_selector . ' .vb-submenu--mega{grid-template-columns:1fr;display:none;}' . $id_selector . ' .vb-menu-item.is-open>.vb-submenu{display:block;}' . $id_selector . ' .vb-menu-item.is-open>.vb-submenu--mega{display:grid;} }';
		} else {
			$style_lines[] = '@media(max-width:' . $breakpoint . 'px){' . $id_selector . ' .vb-menu-toggle{display:inline-flex;}' . $id_selector . ' .vb-menu-panel{display:none;width:100%;margin-top:8px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;box-shadow:0 18px 40px rgba(15,23,42,0.14);padding:12px;}' . $id_selector . ' .vb-menu-panel.is-open{display:block;}' . $id_selector . ' .vb-menu-list{display:flex;flex-direction:column;gap:2px;}' . $id_selector . ' .vb-submenu{position:static;box-shadow:none;border:0;padding:4px 0 6px 16px;min-width:0;}' . $id_selector . ' .vb-submenu--mega{grid-template-columns:1fr;display:none;}' . $id_selector . ' .vb-menu-item.is-open>.vb-submenu{display:block;}' . $id_selector . ' .vb-menu-item.is-open>.vb-submenu--mega{display:grid;} }';
		}
	}

	$html  = '<div class="' . esc_attr( $base_class ) . '"><div class="' . esc_attr( implode( ' ', $wrapper_classes ) ) . '" data-vb-menu data-breakpoint="' . $breakpoint . '" data-behavior="' . esc_attr( $behavior ) . '">';
	if ( 'none' !== $behavior ) {
		$html .= '<button type="button" class="vb-menu-toggle" aria-expanded="false" aria-controls="' . esc_attr( $panel_id ) . '">';
		$html .= '<span class="vb-menu-toggle-icon" aria-hidden="true"><span></span><span></span><span></span></span>';
		$html .= '<span class="vb-menu-toggle-label">' . esc_html( $toggle_label ) . '</span>';
		$html .= '</button>';
	}
	$html .= '<div class="vb-menu-panel" id="' . esc_attr( $panel_id ) . '">' . $menu_html . '</div>';
	$html .= '<div class="vb-menu-overlay" aria-hidden="true"></div>';
	$html .= '</div><style>' . implode( "\n", $style_lines ) . '</style></div>';

	return $html;
}

function velocita_builder_menu_script() {
	static $printed = false;
	if ( $printed ) {
		return;
	}
	$printed = true;
	?>
	<script>
	(function () {
		function menuRoot(node) { return node ? node.closest('.vb-menu') : null; }
		function setOpen(root, open) {
			if (!root) return;
			var panel = root.querySelector('.vb-menu-panel');
			var overlay = root.querySelector('.vb-menu-overlay');
			var toggle = root.querySelector('.vb-menu-toggle');
			if (panel) panel.classList.toggle('is-open', open);
			if (overlay) overlay.classList.toggle('is-open', open);
			if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
			document.documentElement.classList.toggle('vb-menu-no-scroll', open && root.classList.contains('vb-menu--mobile-offcanvas'));
		}
		document.addEventListener('click', function (event) {
			var toggle = event.target.closest('.vb-menu-toggle');
			if (toggle) {
				event.preventDefault();
				var root = menuRoot(toggle);
				var panel = root ? root.querySelector('.vb-menu-panel') : null;
				setOpen(root, panel ? !panel.classList.contains('is-open') : false);
				return;
			}
			if (event.target.closest('.vb-menu-overlay')) {
				setOpen(menuRoot(event.target), false);
				return;
			}
			var link = event.target.closest('.vb-menu .menu-item-has-children > a');
			if (link) {
				var root = menuRoot(link);
				var bp = root ? parseInt(root.getAttribute('data-breakpoint') || '768', 10) : 768;
				if (window.matchMedia('(max-width:' + bp + 'px)').matches) {
					event.preventDefault();
					var li = link.parentElement;
					if (li) li.classList.toggle('is-open');
				}
			}
		}, true);
		document.addEventListener('keydown', function (event) {
			if (event.key !== 'Escape') return;
			document.querySelectorAll('.vb-menu-panel.is-open').forEach(function (panel) {
				setOpen(panel.closest('.vb-menu'), false);
			});
		});
	})();
	</script>
	<?php
}
add_action( 'wp_footer', 'velocita_builder_menu_script', 20 );

function velocita_builder_render_template_widget( $el, $children_html, $base_class, $resolve_text, $post_id ) {
	$content  = isset( $el['content'] ) && is_array( $el['content'] ) ? $el['content'] : array();
	$template_id = isset( $content['templateId'] ) ? intval( $content['templateId'] ) : 0;
	$inner = '';

	if ( $template_id > 0 ) {
		$template_post = get_post( $template_id );
		if ( $template_post && 'velocita_template' === $template_post->post_type ) {
			$raw = get_post_meta( $template_id, '_velocita_elements_json', true );
			$elements = velocita_builder_decode_json_value( (string) $raw );
			if ( is_array( $elements ) ) {
				foreach ( $elements as $child ) {
					$inner .= velocita_builder_render_element( $child, $post_id, 1 );
				}
			}
		}
	}

	if ( $inner === '' ) {
		$inner = '<div style="padding:16px;text-align:center;color:#b45309;font-size:11px;border:2px dashed #fcd34d;border-radius:8px">Plantilla enlazada no encontrada</div>';
	}

	return '<div class="vb-template-instance ' . esc_attr( $base_class ) . '" data-vb-template="' . esc_attr( $template_id ) . '">' . $inner . '</div>';
}

function velocita_builder_global_custom_css() {
	$design = velocita_builder_get_design_system();
	return isset( $design['site']['globalCss'] ) ? (string) $design['site']['globalCss'] : '';
}

