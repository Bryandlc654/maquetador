<?php
/**
 * Velocity Builder - editor/app
 *
 * Pagina del editor en el admin: menu, carga de assets (modulo ES) y datos iniciales.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}


/**
 * Registra el menu de administracion de Velocity Builder.
 */
function velocita_builder_add_admin_menu() {
	add_menu_page(
		__( 'Velocity Builder', 'velocity-builder' ),
		__( 'Velocity Builder', 'velocity-builder' ),
		'edit_posts',
		'velocity-builder',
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
		wp_die( esc_html__( 'No tienes permiso para acceder al Velocity Builder.', 'velocity-builder' ) );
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
				<h2 style="font-weight: 700; color: #1e1b4b; margin-bottom: 8px;">Cargando Velocity Builder...</h2>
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
	if ( 'velocity-builder-app' !== $handle || false !== strpos( $tag, 'type="module"' ) ) {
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
 * languages/velocity-builder-{locale}.json ({ "texto original": "traduccion" }).
 * Prueba el locale completo (es_PE) y luego el idioma (es).
 */
function velocita_builder_editor_translations() {
	$locale = function_exists( 'determine_locale' ) ? determine_locale() : get_locale();
	$dir    = VELOCITY_BUILDER_DIR . 'languages/';
	$files  = array_unique( array( $locale, substr( $locale, 0, 2 ) ) );
	foreach ( $files as $candidate ) {
		$file = $dir . 'velocity-builder-' . sanitize_file_name( $candidate ) . '.json';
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
	if ( 'toplevel_page_velocity-builder' !== $hook ) {
		return;
	}

	// Necesario para que `window.wp.media` exista en el editor React.
	wp_enqueue_media();

	$plugin_url = VELOCITY_BUILDER_URL;
	$js_path    = VELOCITY_BUILDER_DIR . 'dist-wp/velocity-builder.js';
	$css_path   = VELOCITY_BUILDER_DIR . 'dist-wp/velocity-builder.css';
	$js_ver     = file_exists( $js_path ) ? filemtime( $js_path ) : '1.0.0';
	$css_ver    = file_exists( $css_path ) ? filemtime( $css_path ) : '1.0.0';

	wp_enqueue_script(
		'velocity-builder-app',
		$plugin_url . 'dist-wp/velocity-builder.js',
		array(),
		$js_ver,
		true
	);
	// El editor se compila como modulo ES (chunks cargados bajo demanda).
	add_filter( 'script_loader_tag', 'velocita_builder_module_script_tag', 10, 3 );
	
	wp_enqueue_style(
		'velocity-builder-css',
		$plugin_url . 'dist-wp/velocity-builder.css',
		array(),
		$css_ver
	);

	// Escala: el editor recibe como maximo 100 summaries. El PageManager pide
	// paginas/busquedas al servidor y el detalle se carga al abrir cada pagina.
	$saved_pages_page = velocita_builder_get_saved_pages_page();
	$saved_pages      = $saved_pages_page['pages'];

	// Apertura directa (?velocita_post_id=): la pagina pedida debe viajar en el
	// payload aunque quede fuera de los primeros 100 summaries.
	$direct_post_id = isset( $_GET['velocita_post_id'] ) ? intval( $_GET['velocita_post_id'] ) : 0;
	if ( $direct_post_id > 0 ) {
		$direct_ids = array_map( 'strval', wp_list_pluck( $saved_pages, 'id' ) );
		if ( ! in_array( (string) $direct_post_id, $direct_ids, true ) && current_user_can( 'edit_post', $direct_post_id ) ) {
			$direct_post = get_post( $direct_post_id );
			if ( $direct_post instanceof WP_Post && in_array( $direct_post->post_type, velocita_builder_listable_post_types(), true ) ) {
				$direct_summary = velocita_builder_build_page_summary( $direct_post );
				if ( $direct_summary ) {
					array_unshift( $saved_pages, $direct_summary );
					if ( count( $saved_pages ) > $saved_pages_page['per_page'] ) {
						array_pop( $saved_pages );
					}
				}
			}
		}
	}

	wp_localize_script(
		'velocity-builder-app',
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
			'site_url'    => home_url( '/' ),
			'user_id'     => get_current_user_id(),
			'saved_pages' => $saved_pages,
			'pages_total' => $saved_pages_page['total'],
			'pages_total_pages' => $saved_pages_page['pages_total'],
			'pages_per_page' => $saved_pages_page['per_page'],
			'pages_payload_version' => 3,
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
			'templates_total' => velocita_builder_count_templates(),
			'templates_payload_version' => 2,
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
		wp_add_inline_script( 'velocity-builder-app', 'window.velocitaI18n = ' . wp_json_encode( $i18n ) . ';', 'before' );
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
			echo '<style id="velocity-builder-chrome">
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
 * Los submenus de `velocity-builder` generan hook suffix con el formato
 * `velocity-builder_page_{slug}`. También se incluye la pantalla heredada
 * Ajustes → Velocity Forms. El editor React queda fuera: usa su propio
 * bundle y no debe recibir esta hoja.
 */
function velocita_builder_admin_ui_screen_hooks() {
	return array(
		'velocity-builder_page_velocity-home',
		'velocity-builder_page_velocity-site-settings',
		'velocity-builder_page_velocity-form-submissions',
		'velocity-builder_page_velocity-crm-settings',
		'velocity-builder_page_velocity-roles',
		'velocity-builder_page_velocity-breakpoints',
		'velocity-builder_page_velocity-audit',
		'velocity-builder_page_velocity-mcp',
		'settings_page_velocity-forms',
	);
}

/**
 * Encola solo la capa visual de las pantallas propias (no afecta a wp-admin).
 */
function velocita_builder_enqueue_admin_ui_assets( $hook ) {
	if ( ! in_array( $hook, velocita_builder_admin_ui_screen_hooks(), true ) ) {
		return;
	}

	$css_path = VELOCITY_BUILDER_DIR . 'assets/admin-ui.css';
	if ( ! file_exists( $css_path ) ) {
		return;
	}

	wp_enqueue_style(
		'velocita-admin-ui',
		VELOCITY_BUILDER_URL . 'assets/admin-ui.css',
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
 * Tipos de contenido que el editor puede listar/abrir.
 */
function velocita_builder_listable_post_types() {
	return array( 'page', 'post', 'velocita_layout', 'velocita_loop_item', 'velocita_popup' );
}

/**
 * Normaliza los parametros de listado de paginas (paginacion + busqueda).
 *
 * Funcion pura para poder probarla sin WordPress. `per_page` se acota siempre
 * para que ninguna integracion pueda volver a pedir el sitio completo.
 */
function velocita_builder_normalize_page_list_args( $input = array() ) {
	$input     = is_array( $input ) ? $input : array();
	$paged     = isset( $input['paged'] ) ? (int) $input['paged'] : 1;
	$per_page  = isset( $input['per_page'] ) ? (int) $input['per_page'] : 100;
	$search    = isset( $input['search'] ) ? trim( sanitize_text_field( (string) $input['search'] ) ) : '';
	$type      = isset( $input['type'] ) ? sanitize_key( (string) $input['type'] ) : '';

	if ( $paged < 1 ) {
		$paged = 1;
	}
	if ( $per_page < 1 ) {
		$per_page = 100;
	}
	$per_page = min( 200, $per_page );
	if ( function_exists( 'mb_substr' ) ) {
		$search = mb_substr( $search, 0, 100 );
	} else {
		$search = substr( $search, 0, 100 );
	}

	return array(
		'paged'    => $paged,
		'per_page' => $per_page,
		'search'   => $search,
		'type'     => $type,
	);
}

/**
 * Consulta paginada de los posts editables, con total real.
 *
 * Devuelve `posts`, `total` (found_posts con el alcance de autor aplicado) y
 * `args` normalizados. Nunca usa `posts_per_page => -1`.
 */
function velocita_builder_query_builder_posts( $args = array() ) {
	$args        = velocita_builder_normalize_page_list_args( $args );
	$post_types  = velocita_builder_listable_post_types();

	if ( '' !== $args['type'] ) {
		// Un tipo desconocido no debe convertirse en "listar todo".
		$post_types = in_array( $args['type'], $post_types, true ) ? array( $args['type'] ) : array();
	}

	if ( empty( $post_types ) ) {
		return array( 'posts' => array(), 'total' => 0, 'args' => $args );
	}

	$query_args = array(
		'post_type'              => $post_types,
		'post_status'            => 'any',
		'posts_per_page'         => $args['per_page'],
		'paged'                  => $args['paged'],
		'orderby'                => 'date ID',
		'order'                  => 'DESC',
		'no_found_rows'          => false,
		'update_post_meta_cache' => false,
		'update_post_term_cache' => false,
		'ignore_sticky_posts'    => true,
	);

	// Aproxima el total al contenido realmente editable: los autores solo ven
	// lo propio salvo que tengan permiso de editar contenido ajeno.
	if ( ! current_user_can( 'edit_others_posts' ) && ! current_user_can( 'edit_others_pages' ) ) {
		$query_args['author'] = get_current_user_id();
	}
	if ( '' !== $args['search'] ) {
		$query_args['s'] = $args['search'];
	}

	$query = new WP_Query( $query_args );
	$posts = array_values( array_filter( $query->posts, function ( $p ) {
		return $p instanceof WP_Post && current_user_can( 'edit_post', $p->ID );
	} ) );

	return array(
		'posts' => $posts,
		'total' => max( 0, (int) $query->found_posts ),
		'args'  => $args,
	);
}

/**
 * Posts editables por el usuario actual (una pagina, 100 por defecto).
 *
 * Se mantiene la firma sin argumentos para las integraciones internas, pero
 * el resultado esta acotado. Para recorrer todo el sitio existe
 * `velocita_builder_get_all_editable_builder_posts()` (solo compatibilidad).
 */
function velocita_builder_get_editable_builder_posts( $args = array() ) {
	$result = velocita_builder_query_builder_posts( $args );
	return $result['posts'];
}

/**
 * Recorre todos los posts editables en lotes de 200 (solo compatibilidad
 * `full=1`). No usa una unica consulta gigante ni `posts_per_page => -1`.
 */
function velocita_builder_get_all_editable_builder_posts() {
	$all      = array();
	$per_page = 200;
	$paged    = 1;
	$total    = 0;
	$max      = 100; // Tope defensivo: 20.000 elementos.

	do {
		$result = velocita_builder_query_builder_posts( array( 'paged' => $paged, 'per_page' => $per_page ) );
		if ( 1 === $paged ) {
			$total = (int) $result['total'];
		}
		$all = array_merge( $all, $result['posts'] );
		if ( empty( $result['posts'] ) ) {
			break;
		}
		$paged++;
	} while ( $paged <= $max && $paged <= (int) ceil( $total / $per_page ) );

	return array_values( $all );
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

/**
 * Construye summaries a partir de una lista de posts ya consultada.
 */
function velocita_builder_build_page_summaries( array $posts ) {
	$saved_pages = array();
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

	return $saved_pages;
}

/**
 * Placeholder historico para sitios sin contenido.
 */
function velocita_builder_default_home_summary() {
	return velocita_builder_filter_page_summary( array(
		'id'           => 'default-home',
		'title'        => __( 'Pagina de Inicio Velocity', 'velocity-builder' ),
		'slug'         => 'inicio-velocita',
		'status'       => 'draft',
		'type'         => 'page',
		'permalink'    => '',
		'modified'     => '',
		'elementCount' => 0,
	) );
}

/**
 * Pagina de summaries con metadatos de paginacion.
 *
 * @param array $args paged, per_page, search y type (ver
 *                    velocita_builder_normalize_page_list_args()).
 * @return array{pages: array, total: int, pages_total: int, paged: int, per_page: int}
 */
function velocita_builder_get_saved_pages_page( $args = array() ) {
	$result      = velocita_builder_query_builder_posts( $args );
	$saved_pages = velocita_builder_build_page_summaries( $result['posts'] );
	$args        = $result['args'];
	$total       = (int) $result['total'];

	if ( empty( $saved_pages ) && 0 === $total && 1 === $args['paged'] && '' === $args['search'] && '' === $args['type'] ) {
		$saved_pages[] = velocita_builder_default_home_summary();
	}

	return array(
		'pages'       => $saved_pages,
		'total'       => $total,
		'pages_total' => max( 1, (int) ceil( $total / $args['per_page'] ) ),
		'paged'       => $args['paged'],
		'per_page'    => $args['per_page'],
	);
}

/**
 * Summaries de todas las paginas editables.
 *
 * Sin argumentos conserva el comportamiento interno historico (recorre todo
 * en lotes) para integraciones como el listado de documentos MCP. El editor
 * siempre pasa argumentos y recibe una pagina acotada.
 */
function velocita_builder_get_saved_pages_summary( $args = null ) {
	if ( is_array( $args ) ) {
		$page = velocita_builder_get_saved_pages_page( $args );
		return $page['pages'];
	}

	$posts       = velocita_builder_get_all_editable_builder_posts();
	$saved_pages = velocita_builder_build_page_summaries( $posts );
	if ( empty( $saved_pages ) ) {
		$saved_pages[] = velocita_builder_default_home_summary();
	}
	return $saved_pages;
}

/**
 * Arbol inicial que consume el editor (paginas, posts y plantillas).
 *
 * Por defecto devuelve el summary paginado (100 por pagina). `$full = true`
 * conserva el payload antiguo solo para compatibilidad interna; nunca se
 * envia en la config inicial.
 */
function velocita_builder_get_saved_pages_data( $full = false, $args = array() ) {
	if ( ! $full ) {
		$page = velocita_builder_get_saved_pages_page( $args );
		return $page['pages'];
	}

	$saved_pages = array();
	$posts       = velocita_builder_get_all_editable_builder_posts();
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
			'title'     => __( 'Pagina de Inicio Velocity', 'velocity-builder' ),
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
