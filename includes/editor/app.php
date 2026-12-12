<?php
/**
 * Velocita Builder - editor/app
 *
 * Pagina del editor en el admin: menu, carga de assets (modulo ES) y datos iniciales.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}


/**
 * Registra el menu de administracion de Velocita Builder.
 */
function velocita_builder_add_admin_menu() {
	add_menu_page(
		__( 'Velocita Builder', 'velocita-builder' ),
		__( 'Velocita Builder', 'velocita-builder' ),
		'edit_posts',
		'velocita-builder',
		'velocita_builder_render_app',
		'dashicons-performance',
		59
	);
}

add_action( 'admin_menu', 'velocita_builder_add_admin_menu' );



/**
 * Direccion del contenedor del editor. El editor React recibe ademas
 * `is_rtl` en velocita_wp_config.
 */
function velocita_builder_editor_direction() {
	return is_rtl() ? 'rtl' : 'ltr';
}

/**
 * Renderiza el contenedor de la aplicacion React.
 */
function velocita_builder_render_app() {
	if ( ! velocita_builder_user_can( 'builder' ) ) {
		wp_die( esc_html__( 'No tienes permiso para acceder al Velocita Builder.', 'velocita-builder' ) );
	}
	$is_fullscreen = isset( $_GET['velocita_fullscreen'] ) && $_GET['velocita_fullscreen'] === '1';
	$editor_dir    = velocita_builder_editor_direction();
	$editor_lang   = get_bloginfo( 'language' );
	// El contenedor ocupa todo el ancho disponible: sin margenes heredados de
	// .wrap ni el hack de -20px que descuadraba el canvas.
	$container_style = 'width: 100%; max-width: none; background: #f8fafc; margin: 0; padding: 0;';
	$root_style = $is_fullscreen
		? 'min-height: 100vh; background: #f8fafc;'
		: 'background: #f8fafc;';
	?>
	<div class="wrap" style="<?php echo esc_attr( $container_style ); ?>">
		<div id="root" dir="<?php echo esc_attr( $editor_dir ); ?>" lang="<?php echo esc_attr( $editor_lang ); ?>" style="<?php echo esc_attr( $root_style ); ?>">
			<div style="padding: 40px; text-align: center; font-family: sans-serif; color: #4b5563;">
				<h2 style="font-weight: 700; color: #1e1b4b; margin-bottom: 8px;">Cargando Velocita Builder...</h2>
				<p>Por favor espera un momento mientras se inicia el entorno de diseño.</p>
			</div>
		</div>
	</div>
	<?php
}



/**
 * Encola los assets compilados del builder en el admin de WP.
 */
/**
 * Anade type="module" al script del editor (solo a ese handle).
 */
function velocita_builder_module_script_tag( $tag, $handle, $src ) {
	if ( 'velocita-builder-app' !== $handle || false !== strpos( $tag, 'type="module"' ) ) {
		return $tag;
	}
	// $tag puede incluir scripts en linea del mismo handle: solo se toca la
	// etiqueta que carga el archivo (la que tiene src).
	return preg_replace_callback( '/<script\b[^>]*\ssrc=[^>]*>/i', function ( $m ) {
		$open = preg_replace( '/\stype=("|\')[^"\']*\1/i', '', $m[0] );
		return preg_replace( '/^<script\b/i', '<script type="module"', $open );
	}, $tag, 1 );
}


/**
 * Diccionario de traducciones del editor para el idioma del usuario:
 * languages/velocita-builder-{locale}.json ({ "texto original": "traduccion" }).
 * Prueba el locale completo (es_PE) y luego el idioma (es).
 */
function velocita_builder_editor_translations() {
	$locale = function_exists( 'determine_locale' ) ? determine_locale() : get_locale();
	$dir    = VELOCITA_BUILDER_DIR . 'languages/';
	$files  = array_unique( array( $locale, substr( $locale, 0, 2 ) ) );
	foreach ( $files as $candidate ) {
		$file = $dir . 'velocita-builder-' . sanitize_file_name( $candidate ) . '.json';
		if ( is_readable( $file ) ) {
			$data = json_decode( (string) file_get_contents( $file ), true );
			if ( is_array( $data ) ) {
				// Solo pares texto => texto.
				return array_filter( $data, function ( $v, $k ) { return is_string( $k ) && is_string( $v ) && '' !== $v; }, ARRAY_FILTER_USE_BOTH );
			}
		}
	}
	return array();
}

function velocita_builder_enqueue_admin_assets( $hook ) {
	if ( 'toplevel_page_velocita-builder' !== $hook ) {
		return;
	}

	// Necesario para que `window.wp.media` exista en el editor React.
	wp_enqueue_media();

	$plugin_url = VELOCITA_BUILDER_URL;
	$js_path    = VELOCITA_BUILDER_DIR . 'dist-wp/velocita-builder.js';
	$css_path   = VELOCITA_BUILDER_DIR . 'dist-wp/velocita-builder.css';
	$js_ver     = file_exists( $js_path ) ? filemtime( $js_path ) : '1.0.0';
	$css_ver    = file_exists( $css_path ) ? filemtime( $css_path ) : '1.0.0';

	wp_enqueue_script(
		'velocita-builder-app',
		$plugin_url . 'dist-wp/velocita-builder.js',
		array(),
		$js_ver,
		true
	);
	// El editor se compila como modulo ES (chunks cargados bajo demanda).
	add_filter( 'script_loader_tag', 'velocita_builder_module_script_tag', 10, 3 );
	
	wp_enqueue_style(
		'velocita-builder-css',
		$plugin_url . 'dist-wp/velocita-builder.css',
		array(),
		$css_ver
	);

	$saved_pages = velocita_builder_get_saved_pages_data();

	wp_localize_script(
		'velocita-builder-app',
		'velocita_wp_config',
		array(
			'is_wp'       => true,
			'is_rtl'      => is_rtl(),
			'woocommerce_active' => class_exists( 'WooCommerce' ),
			'media_can_upload' => current_user_can( 'upload_files' ),
			'ajax_url'    => admin_url( 'admin-ajax.php' ),
			'rest_url'    => esc_url_raw( rest_url( 'velocita/v1/page/' ) ),
			'nonce'       => wp_create_nonce( 'velocita_builder_action' ),
			'rest_nonce'  => wp_create_nonce( 'wp_rest' ),
			'site_title'  => get_bloginfo( 'name' ),
			'saved_pages' => $saved_pages,
			'pages_total' => count( $saved_pages ),
			'pages_payload_version' => 2,
			'page_templates' => velocita_builder_get_page_templates(),
			'design_system' => velocita_builder_get_design_system(),
			'widget_visibility' => velocita_builder_get_widget_visibility_config(),
			'design_system_can_edit' => velocita_builder_user_can( 'design' ),
			'pages_can_edit_code' => velocita_builder_user_can( 'code' ),
			'code_can_edit' => velocita_builder_user_can( 'code' ),
			'advanced_can_edit' => velocita_builder_user_can( 'advanced' ),
			'export_can_use' => velocita_builder_user_can( 'export' ),
			'import_can_use' => velocita_builder_user_can( 'import' ),
			'builder_can_use' => velocita_builder_user_can( 'builder' ),
			'global_classes' => velocita_builder_get_global_classes(),
			'global_classes_can_edit' => velocita_builder_user_can( 'design' ),
			'variables' => velocita_builder_get_variables(),
			'variables_can_edit' => velocita_builder_user_can( 'design' ),
			'components' => velocita_builder_get_components_data(),
			'components_can_edit' => velocita_builder_user_can( 'templates' ),
			'global_widgets' => velocita_builder_get_globals_data(),
			'menus' => velocita_builder_get_menus_data(),
			'menu_locations' => function_exists( 'get_registered_nav_menus' ) ? get_registered_nav_menus() : array(),
			'templates' => velocita_builder_get_templates_data(),
			'loop_items' => velocita_builder_get_loop_items_data(),
			'loop_items_can_edit' => velocita_builder_user_can( 'templates' ),
			'templates_can_edit' => velocita_builder_user_can( 'templates' ),
			'theme_archives' => velocita_builder_get_theme_archives_data(),
			'admin_url'   => admin_url(),
		)
	);

	// Traducciones del editor (src/i18n.ts): diccionario del idioma del usuario.
	$i18n = velocita_builder_editor_translations();
	if ( $i18n ) {
		wp_add_inline_script( 'velocita-builder-app', 'window.velocitaI18n = ' . wp_json_encode( $i18n ) . ';', 'before' );
	}

	// Full-screen mode: hide WordPress admin chrome.
	$is_fullscreen = isset( $_GET['velocita_fullscreen'] ) && $_GET['velocita_fullscreen'] === '1';
	if ( $is_fullscreen ) {
		add_action( 'admin_head', function() {
			echo '<style>
				#wpadminbar, #adminmenumain, #adminmenuback, #adminmenuwrap, #adminmenu,
				#screen-meta-links, #screen-meta, .notice, .updated, .update-nag,
				#footer, .wp-footer, .auto-fold #adminmenu, .auto-fold #adminmenuback { display:none !important; }
				#wpcontent, #wpbody, #wpbody-content { margin:0 !important; padding:0 !important; }
				html.wp-toolbar { padding-top:0 !important; }
				#wpfooter { display:none !important; }
			</style>';
		} );
	} else {
		// Modo normal: solo se limpia el chrome que empuja el editor. El menu de
		// administracion y los errores reales (.notice-error) se conservan.
		add_action( 'admin_head', function() {
			echo '<style id="velocita-builder-chrome">
				#wpcontent { padding-left: 0; }
				#wpbody-content { padding-bottom: 0; }
				#wpbody .notice:not(.notice-error),
				#wpbody .updated,
				#wpbody .update-nag,
				#screen-meta-links,
				#screen-meta,
				#wpfooter,
				.wp-footer { display: none; }
				#wpbody .notice-error { margin: 12px 20px 0; }
				/* Con muchos plugins la barra de admin parte su menu derecho a una
				   segunda fila y se monta sobre el editor. Se fuerza una sola fila:
				   el menu izquierdo se recorta y el de cuenta queda visible. */
				#wpadminbar .quicklinks { display: flex; align-items: stretch; justify-content: space-between; }
				#wpadminbar .quicklinks > ul { float: none; display: flex; min-width: 0; }
				#wp-admin-bar-root-default { flex: 1 1 auto; overflow: hidden; }
				#wp-admin-bar-top-secondary { flex: 0 0 auto; }
				#root { min-height: calc(100vh - 32px); }
				#root > .vbe-shell { height: calc(100vh - 32px); }
				@media screen and (max-width: 782px) {
					#root { min-height: calc(100vh - 46px); }
					#root > .vbe-shell { height: calc(100vh - 46px); }
				}
			</style>';
		} );
	}
}

add_action( 'admin_enqueue_scripts', 'velocita_builder_enqueue_admin_assets' );


/**
 * Pantallas propias que usan el sistema visual del admin (1.1).
 *
 * Los submenus de `velocita-builder` generan hook suffix con el formato
 * `velocita-builder_page_{slug}`. También se incluye la pantalla heredada
 * Ajustes → Velocita Forms. El editor React queda fuera: usa su propio
 * bundle y no debe recibir esta hoja.
 */
function velocita_builder_admin_ui_screen_hooks() {
	return array(
		'velocita-builder_page_velocita-home',
		'velocita-builder_page_velocita-site-settings',
		'velocita-builder_page_velocita-form-submissions',
		'velocita-builder_page_velocita-crm-settings',
		'velocita-builder_page_velocita-roles',
		'velocita-builder_page_velocita-breakpoints',
		'velocita-builder_page_velocita-audit',
		'velocita-builder_page_velocita-mcp',
		'settings_page_velocita-forms',
	);
}

/**
 * Encola solo la capa visual de las pantallas propias (no afecta a wp-admin).
 */
function velocita_builder_enqueue_admin_ui_assets( $hook ) {
	if ( ! in_array( $hook, velocita_builder_admin_ui_screen_hooks(), true ) ) {
		return;
	}

	$css_path = VELOCITA_BUILDER_DIR . 'assets/admin-ui.css';
	if ( ! file_exists( $css_path ) ) {
		return;
	}

	wp_enqueue_style(
		'velocita-admin-ui',
		VELOCITA_BUILDER_URL . 'assets/admin-ui.css',
		array(),
		filemtime( $css_path )
	);
}

add_action( 'admin_enqueue_scripts', 'velocita_builder_enqueue_admin_ui_assets', 20 );



/**
 * Lista de plantillas de pagina disponibles del tema + predeterminada.
 */
function velocita_builder_get_page_templates() {
	$templates = array( 'default' => 'Predeterminada del tema' );
	$theme     = wp_get_theme();
	if ( $theme && method_exists( $theme, 'get_page_templates' ) ) {
		foreach ( $theme->get_page_templates() as $file => $name ) {
			$templates[ $file ] = $name;
		}
	}
	return $templates;
}

function velocita_builder_get_theme_archives_data() {
	$post_types = array();
	foreach ( get_post_types( array( 'public' => true ), 'objects' ) as $type ) {
		if ( in_array( $type->name, array( 'attachment', 'velocita_layout', 'velocita_template', 'velocita_component', 'velocita_popup' ), true ) ) {
			continue;
		}
		$post_types[] = array(
			'name'  => $type->name,
			'label' => isset( $type->labels->singular_name ) ? $type->labels->singular_name : $type->name,
		);
	}
	$taxonomies = array();
	foreach ( get_taxonomies( array( 'public' => true ), 'objects' ) as $taxonomy ) {
		$taxonomies[] = array(
			'name'  => $taxonomy->name,
			'label' => isset( $taxonomy->labels->singular_name ) ? $taxonomy->labels->singular_name : $taxonomy->name,
		);
	}
	return array( 'post_types' => $post_types, 'taxonomies' => $taxonomies );
}

/**
 * Datos de una pagina/posta/plantilla para el editor.
 */
function velocita_builder_get_page_data( $p ) {
	if ( is_numeric( $p ) ) {
		$p = get_post( $p );
	}
	if ( ! $p instanceof WP_Post ) {
		return null;
	}

	$elements_meta = get_post_meta( $p->ID, '_velocita_elements_json', true );
	$elements = ! empty( $elements_meta ) ? velocita_builder_decode_json_value( $elements_meta ) : array();
	if ( ! is_array( $elements ) ) {
		$elements = array();
	}
	$page_data = array(
		'id'        => (string) $p->ID,
		'title'     => wp_kses_post( $p->post_title ),
		'slug'      => sanitize_title( $p->post_name ),
		'status'    => $p->post_status,
		'type'      => $p->post_type,
		'elements'  => $elements,
		'permalink' => get_permalink( $p->ID ),
		'modified'  => velocita_builder_get_post_modified_iso( $p ),
		'layout'    => get_post_meta( $p->ID, '_velocita_page_layout', true ) ?: 'default',
		'hideTitle' => get_post_meta( $p->ID, '_velocita_hide_title', true ) === '1',
		'pageTemplate' => get_post_meta( $p->ID, '_wp_page_template', true ) ?: 'default',
		'featuredImageId' => (int) get_post_thumbnail_id( $p->ID ),
		'featuredImageUrl' => get_the_post_thumbnail_url( $p->ID, 'full' ) ?: '',
		'customCss' => (string) get_post_meta( $p->ID, '_velocita_page_custom_css', true ),
		'customJsHead' => (string) get_post_meta( $p->ID, '_velocita_page_custom_js_head', true ),
		'customJsBody' => (string) get_post_meta( $p->ID, '_velocita_page_custom_js_body', true ),
		'seoTitle' => (string) get_post_meta( $p->ID, '_velocita_seo_title', true ),
		'seoDescription' => (string) get_post_meta( $p->ID, '_velocita_seo_description', true ),
		'seoCanonical' => (string) get_post_meta( $p->ID, '_velocita_seo_canonical', true ),
		'seoImageUrl' => (string) get_post_meta( $p->ID, '_velocita_seo_image', true ),
		'seoNoindex' => '1' === get_post_meta( $p->ID, '_velocita_seo_noindex', true ),
		// P2-08: experimento A/B opt-in (siempre normalizado para el editor).
		'abExperiment' => velocita_ab_get_experiment( $p->ID ),
	);

	if ( 'velocita_layout' === $p->post_type ) {
		$page_data['template_type'] = get_post_meta( $p->ID, '_velocita_template_type', true );
		$conditions_json = get_post_meta( $p->ID, '_velocita_template_conditions', true );
		$page_data['template_conditions'] = json_decode( $conditions_json, true );
	}

	if ( 'velocita_popup' === $p->post_type ) {
		$triggers_raw = get_post_meta( $p->ID, '_velocita_popup_triggers', true );
		$page_data['popup_triggers'] = velocita_builder_decode_json_value( $triggers_raw );
		$page_data['popup_enabled']  = get_post_meta( $p->ID, '_velocita_popup_enabled', true ) === '1';
	}

	return $page_data;
}

/**
 * Posts editables por el usuario actual (paginas, posts y plantillas).
 */
function velocita_builder_get_editable_builder_posts() {
	$posts = get_posts( array(
		'post_type'        => array( 'page', 'post', 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ),
		'posts_per_page'   => -1,
		'post_status'      => 'any',
		'no_found_rows'    => true,
		// El summary no debe cargar `_velocita_elements_json`: se precargan
		// solo las claves necesarias con una consulta aparte.
		'update_post_meta_cache' => false,
	) );

	return array_values( array_filter( $posts, function ( $p ) {
		return $p instanceof WP_Post && current_user_can( 'edit_post', $p->ID );
	} ) );
}

/**
 * Fecha ISO de modificacion con fallback a la fecha de publicacion.
 *
 * Los borradores creados por API pueden quedar con `post_modified` vacio; el
 * summary igualmente necesita una fecha ordenable.
 */
function velocita_builder_get_post_modified_iso( $p ) {
	$modified = (string) get_post_modified_time( 'c', true, $p );
	if ( '' === $modified ) {
		// Borradores: la fecha GMT puede ser 0000-00-00; la local sí existe.
		$modified = (string) get_post_modified_time( 'c', false, $p );
	}
	if ( '' !== $modified ) {
		return $modified;
	}
	$published = (string) get_post_time( 'c', true, $p );
	if ( '' === $published ) {
		$published = (string) get_post_time( 'c', false, $p );
	}
	return $published;
}

/**
 * Precarga en un solo SELECT las claves de meta que necesita el summary.
 * Evita cargar `_velocita_elements_json` (payload pesado) para cada pagina.
 */
function velocita_builder_get_summary_meta_map( array $post_ids ) {
	global $wpdb;

	$post_ids = array_values( array_unique( array_filter( array_map( 'intval', $post_ids ) ) ) );
	$keys     = velocita_builder_summary_meta_keys();
	if ( empty( $post_ids ) || empty( $keys ) ) {
		return array();
	}

	$id_placeholders  = implode( ',', array_fill( 0, count( $post_ids ), '%d' ) );
	$key_placeholders = implode( ',', array_fill( 0, count( $keys ), '%s' ) );
	$sql = "SELECT post_id, meta_key, meta_value FROM {$wpdb->postmeta}"
		. " WHERE post_id IN ({$id_placeholders}) AND meta_key IN ({$key_placeholders})";

	$prepared = $wpdb->prepare( $sql, array_merge( $post_ids, $keys ) );
	if ( false === $prepared || null === $prepared ) {
		return array();
	}

	$rows = $wpdb->get_results( $prepared, ARRAY_A );
	return velocita_builder_build_summary_meta_map( is_array( $rows ) ? $rows : array() );
}

/**
 * Summary ligero: sin elements, SEO, CSS/JS ni metadatos pesados.
 */
function velocita_builder_build_page_summary( $p, $meta = null ) {
	if ( ! $p instanceof WP_Post ) {
		return null;
	}
	$has_meta = is_array( $meta );
	if ( ! $has_meta ) {
		$meta = array();
	}
	$element_count = isset( $meta['_velocita_element_count'] ) && is_numeric( $meta['_velocita_element_count'] )
		? max( 0, (int) $meta['_velocita_element_count'] )
		: velocita_builder_get_element_count_for_post( $p->ID );
	$summary = array(
		'id'           => (string) $p->ID,
		'title'        => wp_kses_post( $p->post_title ),
		'slug'         => sanitize_title( $p->post_name ),
		'status'       => $p->post_status,
		'type'         => $p->post_type,
		'permalink'    => get_permalink( $p->ID ),
		'modified'     => velocita_builder_get_post_modified_iso( $p ),
		'elementCount' => $element_count,
	);

	if ( 'velocita_layout' === $p->post_type ) {
		$summary['template_type'] = $has_meta
			? ( isset( $meta['_velocita_template_type'] ) ? (string) $meta['_velocita_template_type'] : '' )
			: (string) get_post_meta( $p->ID, '_velocita_template_type', true );
	}
	if ( 'velocita_popup' === $p->post_type ) {
		$summary['popup_enabled'] = $has_meta
			? ( isset( $meta['_velocita_popup_enabled'] ) && '1' === (string) $meta['_velocita_popup_enabled'] )
			: ( get_post_meta( $p->ID, '_velocita_popup_enabled', true ) === '1' );
	}

	return velocita_builder_filter_page_summary( $summary );
}

function velocita_builder_get_saved_pages_summary() {
	$saved_pages = array();
	$posts       = velocita_builder_get_editable_builder_posts();
	$meta_map    = velocita_builder_get_summary_meta_map( array_map( function ( $p ) {
		return (int) $p->ID;
	}, $posts ) );

	foreach ( $posts as $p ) {
		$summary = velocita_builder_build_page_summary(
			$p,
			isset( $meta_map[ $p->ID ] ) && is_array( $meta_map[ $p->ID ] ) ? $meta_map[ $p->ID ] : array()
		);
		if ( $summary ) {
			$saved_pages[] = $summary;
		}
	}

	if ( empty( $saved_pages ) ) {
		$saved_pages[] = velocita_builder_filter_page_summary( array(
			'id'           => 'default-home',
			'title'        => __( 'Pagina de Inicio Velocita', 'velocita-builder' ),
			'slug'         => 'inicio-velocita',
			'status'       => 'draft',
			'type'         => 'page',
			'permalink'    => '',
			'modified'     => '',
			'elementCount' => 0,
		) );
	}

	return $saved_pages;
}

/**
 * Arbol inicial que consume el editor (paginas, posts y plantillas).
 *
 * Por defecto devuelve el summary. `$full = true` conserva el payload antiguo
 * solo para compatibilidad interna; nunca se envia en la config inicial.
 */
function velocita_builder_get_saved_pages_data( $full = false ) {
	if ( ! $full ) {
		return velocita_builder_get_saved_pages_summary();
	}

	$saved_pages = array();
	$posts       = velocita_builder_get_editable_builder_posts();
	if ( ! empty( $posts ) ) {
		// El modo full si necesita todos los metadatos (incluido el JSON);
		// se priman una sola vez para evitar una consulta por pagina.
		update_meta_cache( 'post', array_map( function ( $p ) {
			return (int) $p->ID;
		}, $posts ) );
	}

	foreach ( $posts as $p ) {
		$page_data = velocita_builder_get_page_data( $p );
		if ( $page_data ) {
			$saved_pages[] = $page_data;
		}
	}

	if ( empty( $saved_pages ) ) {
		$saved_pages[] = array(
			'id'        => 'default-home',
			'title'     => __( 'Pagina de Inicio Velocita', 'velocita-builder' ),
			'slug'      => 'inicio-velocita',
			'status'    => 'draft',
			'type'      => 'page',
			'elements'  => array(),
			'permalink' => '',
			'layout'    => 'default',
			'hideTitle' => false,
			'pageTemplate' => 'default',
			'featuredImageId' => 0,
			'featuredImageUrl' => '',
			'customCss' => '',
			'customJsHead' => '',
			'customJsBody' => '',
			'seoTitle' => '',
			'seoDescription' => '',
			'seoCanonical' => '',
			'seoImageUrl' => '',
			'seoNoindex' => false,
		);
	}

	return $saved_pages;
}
