<?php
/**
 * Velocity Builder - features/theme-builder
 *
 * Theme builder: tipos de plantilla, condiciones, sustitucion de header/footer/plantillas en el frontend.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_get_template_elements( $post_id ) {
	$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $elements_json ) ) {
		return array();
	}
	return velocita_builder_decode_json_value( $elements_json );
}

/**
 * Vista previa de una plantilla para editores.
 *
 * Con `publicly_queryable => false` el core ya no genera un enlace de preview
 * para velocita_layout. Construimos uno propio que el frontend reconoce en
 * `velocita_builder_override_template()`, y que solo se renderiza si el usuario
 * actual puede editar la plantilla.
 */
function velocita_builder_layout_preview_link( $preview_link, $post ) {
	if ( $post instanceof WP_Post && 'velocita_layout' === $post->post_type ) {
		return add_query_arg(
			array(
				'preview'                 => 'true',
				'velocita_preview_layout' => (int) $post->ID,
			),
			home_url( '/' )
		);
	}
	return $preview_link;
}
add_filter( 'preview_post_link', 'velocita_builder_layout_preview_link', 10, 2 );

/* -------------------------------------------------------------------------
   FRONTEND HOOKS - Template override via template_include
   ------------------------------------------------------------------------- */

/**
 * Encola el CSS de una plantilla y lo guarda en globales para el template file.
 */
function velocita_builder_setup_template_globals( $template_post, $suffix ) {
	$elements = velocita_builder_get_template_elements( $template_post->ID );
	if ( empty( $elements ) ) { return false; }

	// Theme Builder pages do not necessarily have page meta, so make sure
	// the shared base CSS layer is present.
	wp_register_style( 'velocita-base', false );
	wp_enqueue_style( 'velocita-base' );
	velocita_builder_add_base_inline_css();

	$css_path = get_post_meta( $template_post->ID, '_velocita_css_path', true );
	if ( ! empty( $css_path ) ) {
		$upload_dir = wp_upload_dir();
		$css_url = $upload_dir['baseurl'] . '/' . $css_path;
		$mtime = @filemtime( $upload_dir['basedir'] . '/' . $css_path );
		wp_enqueue_style( 'velocita-' . $suffix . '-css', $css_url, array(), $mtime ?: time() );
	}

	$GLOBALS['velocita_override_elements'] = $elements;
	$GLOBALS['velocita_override_post_id'] = $template_post->ID;
	return true;
}

/**
 * Prepara las plantillas globales de header/footer y encola su CSS.
 * Devuelve true si al menos una coincide.
 */
function velocita_builder_setup_header_footer_globals() {
	$header_template = velocita_builder_find_matching_template( 'header' );
	$footer_template = velocita_builder_find_matching_template( 'footer' );

	if ( ! $header_template && ! $footer_template ) {
		return false;
	}

	wp_register_style( 'velocita-base', false );
	wp_enqueue_style( 'velocita-base' );
	velocita_builder_add_base_inline_css();

	if ( $header_template ) {
		$GLOBALS['velocita_header_data'] = array(
			'post' => $header_template,
			'elements' => velocita_builder_get_template_elements( $header_template->ID ),
		);
		$css_path = get_post_meta( $header_template->ID, '_velocita_css_path', true );
		if ( ! empty( $css_path ) ) {
			$upload_dir = wp_upload_dir();
			$css_url = $upload_dir['baseurl'] . '/' . $css_path;
			$mtime = @filemtime( $upload_dir['basedir'] . '/' . $css_path );
			wp_enqueue_style( 'velocita-header-css', $css_url, array(), $mtime ?: time() );
		}
	}
	if ( $footer_template ) {
		$GLOBALS['velocita_footer_data'] = array(
			'post' => $footer_template,
			'elements' => velocita_builder_get_template_elements( $footer_template->ID ),
		);
		$css_path = get_post_meta( $footer_template->ID, '_velocita_css_path', true );
		if ( ! empty( $css_path ) ) {
			$upload_dir = wp_upload_dir();
			$css_url = $upload_dir['baseurl'] . '/' . $css_path;
			$mtime = @filemtime( $upload_dir['basedir'] . '/' . $css_path );
			wp_enqueue_style( 'velocita-footer-css', $css_url, array(), $mtime ?: time() );
		}
	}

	return true;
}

/**
 * Reemplaza el template de WordPress segun Page Settings y Theme Builder.
 */
function velocita_builder_override_template( $template ) {
	// Vista previa de una plantilla privada (theme builder). Solo para usuarios
	// con permiso de edicion; el enlace lo genera velocita_builder_layout_preview_link().
	if ( isset( $_GET['velocita_preview_layout'] ) ) {
		$preview_id = intval( $_GET['velocita_preview_layout'] );
		$preview    = $preview_id > 0 ? get_post( $preview_id ) : null;
		if (
			$preview instanceof WP_Post
			&& 'velocita_layout' === $preview->post_type
			&& current_user_can( 'edit_post', $preview_id )
		) {
			velocita_builder_setup_header_footer_globals();
			if ( velocita_builder_setup_template_globals( $preview, 'preview' ) ) {
				$wrapper = VELOCITY_BUILDER_DIR . 'template-velocity-full.php';
				if ( file_exists( $wrapper ) ) {
					return $wrapper;
				}
				$canvas = VELOCITY_BUILDER_DIR . 'template-velocity.php';
				if ( file_exists( $canvas ) ) {
					return $canvas;
				}
			}
		}
	}

	$requested_post = get_queried_object();
	$page_layout    = 'default';
	if ( $requested_post instanceof WP_Post ) {
		$page_layout = get_post_meta( $requested_post->ID, '_velocita_page_layout', true );
		if ( ! in_array( $page_layout, array( 'default', 'canvas', 'full_width' ), true ) ) {
			$page_layout = 'default';
		}
	}

	// P0-01: layout Canvas tiene prioridad absoluta (sin cabecera/pie).
	if ( $page_layout === 'canvas' ) {
		wp_register_style( 'velocita-base', false );
		wp_enqueue_style( 'velocita-base' );
		velocita_builder_add_base_inline_css();
		$canvas = VELOCITY_BUILDER_DIR . 'template-velocity.php';
		if ( file_exists( $canvas ) ) {
			return $canvas;
		}
	}

	$has_header_footer = velocita_builder_setup_header_footer_globals();

	// P0-01: layout Ancho completo (cabecera/pie + contenido sin ancho).
	if ( $page_layout === 'full_width' ) {
		wp_register_style( 'velocita-base', false );
		wp_enqueue_style( 'velocita-base' );
		velocita_builder_add_base_inline_css();
		$full = VELOCITY_BUILDER_DIR . 'template-velocity-page-full.php';
		if ( file_exists( $full ) ) {
			return $full;
		}
	}

	// 2. Verificar plantillas de single, single_product, cart, checkout, archive, shop o 404
	$type = null;
	if ( is_404() ) {
		$type = '404';
	} elseif ( function_exists( 'is_cart' ) && is_cart() ) {
		$type = 'cart';
	} elseif ( function_exists( 'is_checkout' ) && is_checkout() ) {
		$type = 'checkout';
	} elseif ( function_exists( 'is_account_page' ) && is_account_page() ) {
		$type = 'account';
	} elseif ( function_exists( 'is_product' ) && is_product() ) {
		$type = 'single_product';
		if ( ! velocita_builder_find_matching_template( 'single_product' ) ) {
			$type = 'single';
		}
	} elseif ( function_exists( 'is_shop' ) && is_shop() ) {
		$type = 'shop';
		if ( ! velocita_builder_find_matching_template( 'shop' ) ) {
			$type = 'archive';
		}
	} elseif ( is_search() ) {
		$type = 'search';
		if ( ! velocita_builder_find_matching_template( 'search' ) ) {
			$type = 'archive';
		}
	} elseif ( is_singular() ) {
		$type = 'single';
	} elseif ( is_category() || is_tag() || is_author() || is_date() || is_home() || is_archive() ) {
		$type = 'archive';
	}

	$content_template = false;
	if ( $type ) {
		$template_post = velocita_builder_find_matching_template( $type );
		if ( $template_post && velocita_builder_setup_template_globals( $template_post, $type ) ) {
			$content_template = true;
		}
	}

	// Con cabecera/pie del Theme Builder se usa el wrapper que incluye contenido.
	if ( $has_header_footer ) {
		$wrapper = VELOCITY_BUILDER_DIR . 'template-velocity-full.php';
		if ( file_exists( $wrapper ) ) {
			return $wrapper;
		}
	}

	if ( $content_template ) {
		$tp = VELOCITY_BUILDER_DIR . 'template-velocity.php';
		if ( file_exists( $tp ) ) {
			return $tp;
		}
	}

	return $template;
}

/**
 * P0-01: body classes para layout, titulo oculto e imagen destacada.
 */
function velocita_builder_page_settings_body_class( $classes ) {
	$post = get_queried_object();
	if ( ! $post instanceof WP_Post ) {
		return $classes;
	}

	$layout = get_post_meta( $post->ID, '_velocita_page_layout', true );
	if ( ! in_array( $layout, array( 'default', 'canvas', 'full_width' ), true ) ) {
		$layout = 'default';
	}
	$classes[] = 'velocita-layout-' . $layout;

	if ( get_post_meta( $post->ID, '_velocita_hide_title', true ) === '1' ) {
		$classes[] = 'velocita-hide-title';
	}
	if ( has_post_thumbnail( $post->ID ) ) {
		$classes[] = 'velocita-has-featured-image';
	}

	return $classes;
}

add_filter( 'body_class', 'velocita_builder_page_settings_body_class' );

/**
 * P0-01: oculta el titulo del tema solo en la consulta principal.
 */
function velocita_builder_hide_page_title( $title, $post_id = 0 ) {
	if ( is_admin() || ! is_singular() || ! in_the_loop() || ! is_main_query() ) {
		return $title;
	}
	$post = get_queried_object();
	if ( ! $post instanceof WP_Post ) {
		return $title;
	}
	if ( $post_id && (int) $post_id !== (int) $post->ID ) {
		return $title;
	}
	if ( get_post_meta( $post->ID, '_velocita_hide_title', true ) === '1' ) {
		return '';
	}
	return $title;
}

add_filter( 'the_title', 'velocita_builder_hide_page_title', 10, 2 );

add_filter( 'template_include', 'velocita_builder_override_template', 20 );

/**
 * Renderiza los elementos de plantilla guardados en globales.
 */
function velocita_builder_render_override_content() {
	if ( ! isset( $GLOBALS['velocita_override_elements'] ) ) {
		return;
	}
	$context_id = isset( $GLOBALS['velocita_override_post_id'] ) ? intval( $GLOBALS['velocita_override_post_id'] ) : 0;
	$queried    = get_queried_object();
	if ( $queried instanceof WP_Post ) {
		$context_id = $queried->ID;
	}
	echo velocita_builder_render_elements( $GLOBALS['velocita_override_elements'], $context_id );
}

/**
 * Renderiza la cabecera de plantilla Velocity (usado en template-velocity-full.php).
 */
function velocita_builder_render_template_header() {
	if ( ! isset( $GLOBALS['velocita_header_data'] ) ) { return; }
	$data = $GLOBALS['velocita_header_data'];
	if ( empty( $data['elements'] ) ) { return; }
	echo '<header id="velocita-header-template" class="velocita-template">';
	echo velocita_builder_render_elements( $data['elements'], $data['post']->ID );
	echo '</header>';
}

/**
 * Renderiza el pie de pagina de plantilla Velocity (usado en template-velocity-full.php).
 */
function velocita_builder_render_template_footer() {
	if ( ! isset( $GLOBALS['velocita_footer_data'] ) ) { return; }
	$data = $GLOBALS['velocita_footer_data'];
	if ( empty( $data['elements'] ) ) { return; }
	echo '<footer id="velocita-footer-template" class="velocita-template">';
	echo velocita_builder_render_elements( $data['elements'], $data['post']->ID );
	echo '</footer>';
}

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

/**
 * Tipos de plantilla disponibles.
 */
function velocita_builder_get_template_types() {
	return array(
		'header'  => array( 'label' => __( 'Cabecera', 'velocity-builder' ), 'description' => __( 'Se muestra en la parte superior de todas las paginas que coincidan.', 'velocity-builder' ) ),
		'footer'  => array( 'label' => __( 'Pie de pagina', 'velocity-builder' ), 'description' => __( 'Se muestra en la parte inferior de todas las paginas que coincidan.', 'velocity-builder' ) ),
		'single'  => array( 'label' => __( 'Entrada individual', 'velocity-builder' ), 'description' => __( 'Reemplaza el contenido de entradas individuales (posts, pages).', 'velocity-builder' ) ),
		'archive' => array( 'label' => __( 'Archivo', 'velocity-builder' ), 'description' => __( 'Reemplaza la pagina de archivo (categorias, etiquetas, etc.).', 'velocity-builder' ) ),
		'search'  => array( 'label' => __( 'Resultados de busqueda', 'velocity-builder' ), 'description' => __( 'Reemplaza la pagina de resultados de busqueda.', 'velocity-builder' ) ),
		'404'     => array( 'label' => __( 'Pagina 404', 'velocity-builder' ), 'description' => __( 'Reemplaza la pagina de error 404.', 'velocity-builder' ) ),
	);
}

/**
 * Registra el meta campo de tipo de plantilla para velocita_layout.
 */
function velocita_builder_register_template_meta() {
	register_post_meta( 'velocita_layout', '_velocita_template_type', array(
		'show_in_rest'  => true,
		'single'        => true,
		'type'          => 'string',
		'default'       => '',
		'auth_callback' => function ( $allowed, $meta_key, $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		},
	) );

	register_post_meta( 'velocita_layout', '_velocita_template_conditions', array(
		'show_in_rest'  => true,
		'single'        => true,
		'type'          => 'string',
		'default'       => '[]',
		'auth_callback' => function ( $allowed, $meta_key, $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		},
	) );
}

add_action( 'init', 'velocita_builder_register_template_meta' );

/**
 * Agrega columnas de tipo y condiciones a la tabla de velocita_layout.
 */
function velocita_builder_template_columns( $columns ) {
	$new = array();
	foreach ( $columns as $key => $label ) {
		$new[ $key ] = $label;
		if ( 'title' === $key ) {
			$new['template_type'] = 'Tipo de plantilla';
			$new['template_conditions'] = 'Condiciones';
		}
	}
	return $new;
}

add_filter( 'manage_velocita_layout_posts_columns', 'velocita_builder_template_columns' );

function velocita_builder_template_columns_content( $column, $post_id ) {
	if ( 'template_type' === $column ) {
		$type = get_post_meta( $post_id, '_velocita_template_type', true );
		$types = velocita_builder_get_template_types();
		echo isset( $types[ $type ] ) ? esc_html( $types[ $type ]['label'] ) : '—';
	}
	if ( 'template_conditions' === $column ) {
		$conditions = get_post_meta( $post_id, '_velocita_template_conditions', true );
		$decoded = json_decode( $conditions, true );
		if ( is_array( $decoded ) && ! empty( $decoded ) ) {
			$labels = array();
			foreach ( $decoded as $c ) {
				if ( isset( $c['label'] ) ) {
					$labels[] = esc_html( $c['label'] );
				}
			}
			echo implode( ', ', $labels );
		} else {
			echo '—';
		}
	}
}

add_action( 'manage_velocita_layout_posts_custom_column', 'velocita_builder_template_columns_content', 10, 2 );

/**
 * Meta box de tipo de plantilla y condiciones en el editor de WordPress.
 */
function velocita_builder_add_template_meta_boxes() {
	add_meta_box(
		'velocita_template_settings',
		'Configuracion de plantilla',
		'velocita_builder_render_template_meta_box',
		'velocita_layout',
		'side',
		'default'
	);
}

add_action( 'add_meta_boxes', 'velocita_builder_add_template_meta_boxes' );

function velocita_builder_render_template_meta_box( $post ) {
	$type = get_post_meta( $post->ID, '_velocita_template_type', true );
	$conditions_json = get_post_meta( $post->ID, '_velocita_template_conditions', true );
	$conditions = json_decode( $conditions_json, true );
	if ( ! is_array( $conditions ) ) {
		$conditions = array();
	}
	$types = velocita_builder_get_template_types();
	wp_nonce_field( 'velocita_template_save', 'velocita_template_nonce' );
	?>
	<p><label for="velocita-template-type"><strong>Tipo:</strong></label></p>
	<select id="velocita-template-type" name="velocita_template_type" style="width:100%;margin-bottom:12px;">
		<option value="">— Sin plantilla —</option>
		<?php foreach ( $types as $key => $t ) : ?>
			<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $type, $key ); ?>><?php echo esc_html( $t['label'] ); ?></option>
		<?php endforeach; ?>
	</select>
	<p><strong>Condiciones de visualizacion:</strong></p>
	<div id="velocita-conditions-list" style="margin-bottom:8px;">
		<?php if ( empty( $conditions ) ) : ?>
			<p style="color:#94a3b8;font-size:12px;">Sin condiciones. Selecciona abajo para agregar.</p>
		<?php else : ?>
			<?php foreach ( $conditions as $i => $c ) : ?>
				<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:6px 8px;margin-bottom:4px;font-size:12px;display:flex;justify-content:space-between;align-items:center;">
					<span><?php echo esc_html( isset( $c['label'] ) ? $c['label'] : $c['rule'] ); ?></span>
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][type]" value="<?php echo esc_attr( $c['type'] ); ?>">
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][rule]" value="<?php echo esc_attr( $c['rule'] ); ?>">
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][label]" value="<?php echo esc_attr( $c['label'] ); ?>">
					<button type="button" class="velocita-remove-condition" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;">&times;</button>
				</div>
			<?php endforeach; ?>
		<?php endif; ?>
	</div>
	<p>
		<select id="velocita-add-condition-rule" style="width:100%;margin-bottom:4px;">
			<optgroup label="General">
				<option value="entire_site">Todo el sitio</option>
				<option value="search">Resultados de busqueda</option>
				<option value="404">Pagina 404</option>
			</optgroup>
			<optgroup label="Singulares">
				<option value="singular:page">Todas las paginas</option>
				<option value="singular:post">Todas las entradas</option>
				<option value="singular:page:id">Pagina especifica...</option>
				<option value="singular:post:id">Entrada especifica...</option>
			</optgroup>
			<optgroup label="Archivos">
				<option value="archive:category">Categoria</option>
				<option value="archive:post_tag">Etiqueta</option>
				<option value="archive:author">Autor</option>
				<option value="archive:date">Fecha</option>
			</optgroup>
		</select>
	</p>
	<p>
		<input type="text" id="velocita-add-condition-value" placeholder="ID o slug..." style="width:100%;margin-bottom:4px;display:none;">
		<button type="button" id="velocita-add-condition-btn" class="button" style="margin-top:4px;">Agregar condicion</button>
	</p>
	<script>
	(function() {
		var valueInput = document.getElementById('velocita-add-condition-value');
		var ruleSelect = document.getElementById('velocita-add-condition-rule');
		var addBtn = document.getElementById('velocita-add-condition-btn');
		var list = document.getElementById('velocita-conditions-list');

		ruleSelect.addEventListener('change', function() {
			var val = this.value;
			if (val === 'singular:page:id' || val === 'singular:post:id') {
				valueInput.style.display = 'block';
				valueInput.placeholder = val === 'singular:page:id' ? 'ID de la pagina...' : 'ID de la entrada...';
			} else {
				valueInput.style.display = 'none';
			}
		});

		addBtn.addEventListener('click', function() {
			var rule = ruleSelect.value;
			var label = ruleSelect.options[ruleSelect.selectedIndex].text;
			var value = valueInput.value.trim();

			if (rule === 'singular:page:id' && value) {
				rule = 'singular:page:id:' + value;
				label = 'Pagina: ' + value;
			} else if (rule === 'singular:post:id' && value) {
				rule = 'singular:post:id:' + value;
				label = 'Entrada: ' + value;
			}

			var div = document.createElement('div');
			div.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:6px 8px;margin-bottom:4px;font-size:12px;display:flex;justify-content:space-between;align-items:center;';
			div.innerHTML = '<span>' + label + '</span>' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][type]" value="include">' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][rule]" value="' + rule + '">' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][label]" value="' + label + '">' +
				'<button type="button" class="velocita-remove-condition" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;">&times;</button>';

			var emptyMsg = list.querySelector('p');
			if (emptyMsg) list.removeChild(emptyMsg);

			list.appendChild(div);
			valueInput.value = '';
			valueInput.style.display = 'none';
		});

		list.addEventListener('click', function(e) {
			if (e.target.classList.contains('velocita-remove-condition')) {
				var item = e.target.parentElement;
				list.removeChild(item);
				// Reindex
				var items = list.querySelectorAll('div');
				items.forEach(function(el, idx) {
					var inputs = el.querySelectorAll('input[type="hidden"]');
					inputs.forEach(function(inp) {
						var name = inp.getAttribute('name');
						if (name) {
							inp.setAttribute('name', name.replace(/\[\d+\]/, '[' + idx + ']'));
						}
					});
				});
				if (items.length === 0) {
					list.innerHTML = '<p style="color:#94a3b8;font-size:12px;">Sin condiciones. Selecciona abajo para agregar.</p>';
				}
			}
		});
	})();
	</script>
	<?php
}

/**
 * Guarda el meta de tipo y condiciones de plantilla.
 */
function velocita_builder_save_template_meta( $post_id ) {
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) { return; }
	if ( ! isset( $_POST['velocita_template_nonce'] ) || ! wp_verify_nonce( $_POST['velocita_template_nonce'], 'velocita_template_save' ) ) { return; }
	if ( ! current_user_can( 'edit_post', $post_id ) ) { return; }

	if ( isset( $_POST['velocita_template_type'] ) ) {
		$type = sanitize_text_field( $_POST['velocita_template_type'] );
		$valid = array_keys( velocita_builder_get_template_types() );
		if ( in_array( $type, $valid, true ) ) {
			update_post_meta( $post_id, '_velocita_template_type', $type );
		} else {
			delete_post_meta( $post_id, '_velocita_template_type' );
		}
	}

	if ( isset( $_POST['velocita_conditions'] ) && is_array( $_POST['velocita_conditions'] ) ) {
		$conditions = array();
		foreach ( $_POST['velocita_conditions'] as $c ) {
			if ( isset( $c['type'], $c['rule'], $c['label'] ) ) {
				$conditions[] = array(
					'type'  => sanitize_text_field( $c['type'] ),
					'rule'  => sanitize_text_field( $c['rule'] ),
					'label' => sanitize_text_field( $c['label'] ),
				);
			}
		}
		update_post_meta( $post_id, '_velocita_template_conditions', wp_json_encode( $conditions ) );
	} else {
		update_post_meta( $post_id, '_velocita_template_conditions', '[]' );
	}
}

add_action( 'save_post_velocita_layout', 'velocita_builder_save_template_meta' );

/**
 * Evaluacion de condiciones: determina si una plantilla debe mostrarse.
 */
function velocita_builder_evaluate_template_conditions( $conditions ) {
	if ( ! is_array( $conditions ) || empty( $conditions ) ) {
		return false;
	}

	// Si hay condiciones "exclude", evaluarlas primero
	foreach ( $conditions as $c ) {
		if ( ! isset( $c['type'], $c['rule'] ) ) { continue; }
		if ( $c['type'] !== 'exclude' ) { continue; }

		if ( velocita_builder_match_rule( $c['rule'] ) ) {
			return false;
		}
	}

	// Evaluar condiciones "include"
	foreach ( $conditions as $c ) {
		if ( ! isset( $c['type'], $c['rule'] ) ) { continue; }
		if ( $c['type'] !== 'include' ) { continue; }

		if ( velocita_builder_match_rule( $c['rule'] ) ) {
			return true;
		}
	}

	return false;
}

/**
 * Evalua una regla individual contra la pagina actual.
 */
function velocita_builder_match_rule( $rule ) {
	switch ( true ) {
		case $rule === 'entire_site':
			return true;

		case $rule === 'singular:page':
			return is_page();

		case $rule === 'singular:post':
			return is_singular( 'post' );

		case strpos( $rule, 'singular:page:id:' ) === 0:
			$id = intval( str_replace( 'singular:page:id:', '', $rule ) );
			return is_page( $id );

		case strpos( $rule, 'singular:post:id:' ) === 0:
			$id = intval( str_replace( 'singular:post:id:', '', $rule ) );
			return is_single( $id );

		case $rule === 'archive:category':
			return is_category();

		case $rule === 'archive:post_tag':
			return is_tag();

		case $rule === 'archive:author':
			return is_author();

		case $rule === 'archive:date':
			return is_date();

		case $rule === 'search':
			return is_search();

		case $rule === 'archive:post':
			return is_home() || is_post_type_archive( 'post' );

		case strpos( $rule, 'archive:post_type:' ) === 0:
			$post_type = sanitize_key( substr( $rule, strlen( 'archive:post_type:' ) ) );
			return $post_type !== '' && is_post_type_archive( $post_type );

		case strpos( $rule, 'archive:taxonomy:' ) === 0:
			$taxonomy = sanitize_key( substr( $rule, strlen( 'archive:taxonomy:' ) ) );
			if ( 'category' === $taxonomy ) {
				return is_category();
			}
			if ( 'post_tag' === $taxonomy ) {
				return is_tag();
			}
			return $taxonomy !== '' && is_tax( $taxonomy );

		case strpos( $rule, 'singular:' ) === 0 && substr_count( $rule, ':' ) === 1:
			$post_type = sanitize_key( substr( $rule, strlen( 'singular:' ) ) );
			return $post_type !== '' && is_singular( $post_type );

		case $rule === '404':
			return is_404();

		case $rule === 'singular:product' || $rule === 'wc_single_product':
			return is_singular( 'product' ) || ( function_exists( 'is_product' ) && is_product() );

		case $rule === 'archive:product' || $rule === 'wc_shop':
			return function_exists( 'is_shop' ) && is_shop();

		case $rule === 'archive:product_cat':
			return function_exists( 'is_product_category' ) && is_product_category();

		case $rule === 'archive:product_tag':
			return function_exists( 'is_product_tag' ) && is_product_tag();

		case $rule === 'page:cart' || $rule === 'wc_cart':
			return function_exists( 'is_cart' ) && is_cart();

		case $rule === 'page:checkout' || $rule === 'wc_checkout':
			return function_exists( 'is_checkout' ) && is_checkout();

		case $rule === 'page:account' || $rule === 'wc_account':
			return function_exists( 'is_account_page' ) && is_account_page();

		default:
			return false;
	}
}

/**
 * Busca la plantilla que debe aplicarse para un tipo dado.
 *
 * Precedencia: primero la primera plantilla (por fecha) cuyas condiciones
 * coinciden; una plantilla sin condiciones solo actua como catch-all y se usa
 * cuando ninguna plantilla con condiciones coincide.
 */
function velocita_builder_find_matching_template( $type ) {
	// Recorre las plantillas por lotes (orden estable por fecha) en lugar de
	// cargar todas con `posts_per_page => -1`. Se detiene al encontrar la
	// primera coincidencia y conserva el fallback sin condiciones.
	$batch    = max( 1, min( 200, (int) apply_filters( 'velocita_builder_matching_templates_batch', 100 ) ) );
	$paged    = 1;
	$max      = 100;
	$fallback = null;

	do {
		$posts = get_posts( array(
			'post_type'      => 'velocita_layout',
			'post_status'    => 'publish',
			'posts_per_page' => $batch,
			'paged'          => $paged,
			'meta_key'       => '_velocita_template_type',
			'meta_value'     => $type,
			'orderby'        => 'date ID',
			'order'          => 'ASC',
			'no_found_rows'  => true,
		) );

		foreach ( $posts as $post ) {
			$conditions_json = get_post_meta( $post->ID, '_velocita_template_conditions', true );
			$conditions = json_decode( $conditions_json, true );
			if ( ! is_array( $conditions ) || empty( $conditions ) ) {
				// Sin condiciones = se muestra en todas partes, pero solo como
				// ultimo recurso: una plantilla especifica tiene prioridad.
				if ( null === $fallback ) {
					$fallback = $post;
				}
				continue;
			}
			if ( velocita_builder_evaluate_template_conditions( $conditions ) ) {
				return $post;
			}
		}

		if ( count( $posts ) < $batch ) {
			break;
		}
		$paged++;
	} while ( $paged <= $max );

	return $fallback;
}

// velocita_template y velocita_global se registran en
// includes/admin/menu.php (velocita_builder_register_cpt).

// AJAX: Save Theme Builder layout conditions
function velocita_builder_ajax_save_layout_conditions() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id       = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$template_type = isset( $_POST['template_type'] ) ? sanitize_text_field( wp_unslash( $_POST['template_type'] ) ) : 'header';
	$conditions    = isset( $_POST['conditions'] ) ? wp_unslash( $_POST['conditions'] ) : '[]';

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para modificar las condiciones de esta plantilla.', 'velocity-builder' ) ) );
	}

	$allowed_types = array( 'header', 'footer', 'single', 'archive', 'search', '404', 'cart', 'checkout', 'account', 'shop', 'single_product', 'popup' );
	if ( ! in_array( $template_type, $allowed_types, true ) ) {
		$template_type = 'header';
	}

	$decoded = json_decode( $conditions, true );
	$clean   = array();
	if ( is_array( $decoded ) ) {
		foreach ( $decoded as $rule ) {
			if ( ! is_array( $rule ) || empty( $rule['rule'] ) ) {
				continue;
			}
			$clean[] = array(
				'id'   => isset( $rule['id'] ) ? sanitize_text_field( $rule['id'] ) : 'rule-' . count( $clean ),
				'type' => ( isset( $rule['type'] ) && $rule['type'] === 'exclude' ) ? 'exclude' : 'include',
				'rule' => sanitize_text_field( $rule['rule'] ),
			);
		}
	}

	update_post_meta( $post_id, '_velocita_template_type', $template_type );
	update_post_meta( $post_id, '_velocita_template_conditions', wp_slash( wp_json_encode( $clean ) ) );

	velocita_builder_log_audit( 'save_layout_conditions', $post_id, $template_type );
	wp_send_json_success( array( 'message' => __( 'Condiciones de visualización guardadas correctamente.', 'velocity-builder' ) ) );
}

add_action( 'wp_ajax_velocita_save_layout_conditions', 'velocita_builder_ajax_save_layout_conditions' );
