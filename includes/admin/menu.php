<?php
/**
 * Velocita Builder - menu
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/**
 * Registra el menu de administracion de Velocita Builder.
 */
function velocita_builder_add_admin_menu() {
	add_menu_page(
		'Velocita Builder',
		'Velocita Builder',
		'edit_posts',
		'velocita-builder',
		'velocita_builder_render_app',
		'dashicons-performance',
		59
	);
}
add_action( 'admin_menu', 'velocita_builder_add_admin_menu' );

/* ==========================================================================
   P1-14 ROLE MANAGER
   ========================================================================== */

function velocita_builder_role_permission_keys() {
	return array( 'builder', 'design', 'advanced', 'code', 'templates', 'export', 'import' );
}

function velocita_builder_role_permission_labels() {
	return array(
		'builder'   => 'Acceder al builder',
		'design'    => 'Diseño global (tema, clases, variables)',
		'advanced'  => 'Opciones avanzadas por elemento',
		'code'      => 'CSS / JavaScript personalizado',
		'templates' => 'Theme Builder, plantillas y componentes',
		'export'    => 'Exportar HTML / JSON / kits',
		'import'    => 'Importar y restaurar',
	);
}

function velocita_builder_role_permissions_defaults( $role ) {
	$all = array_fill_keys( velocita_builder_role_permission_keys(), false );
	if ( 'administrator' === $role ) {
		return array_fill_keys( velocita_builder_role_permission_keys(), true );
	}
	if ( 'editor' === $role ) {
		$all['builder']   = true;
		$all['templates'] = true;
		return $all;
	}
	if ( in_array( $role, array( 'author', 'shop_manager' ), true ) ) {
		$all['builder'] = true;
		return $all;
	}
	return $all;
}

function velocita_builder_get_role_permissions() {
	if ( isset( $GLOBALS['velocita_role_permissions_cache'] ) && is_array( $GLOBALS['velocita_role_permissions_cache'] ) ) {
		return $GLOBALS['velocita_role_permissions_cache'];
	}

	$stored = get_option( 'velocita_role_permissions', array() );
	if ( ! is_array( $stored ) ) {
		$stored = array();
	}

	$permissions = array();
	$roles = wp_roles()->roles;
	foreach ( $roles as $role_slug => $role_data ) {
		$defaults = velocita_builder_role_permissions_defaults( $role_slug );
		$saved = isset( $stored[ $role_slug ] ) && is_array( $stored[ $role_slug ] ) ? $stored[ $role_slug ] : array();
		$clean = array();
		foreach ( velocita_builder_role_permission_keys() as $key ) {
			$clean[ $key ] = 'administrator' === $role_slug ? true : ( isset( $saved[ $key ] ) ? ! empty( $saved[ $key ] ) : $defaults[ $key ] );
		}
		$permissions[ $role_slug ] = $clean;
	}

	$GLOBALS['velocita_role_permissions_cache'] = $permissions;
	return $permissions;
}

/**
 * Comprueba un permiso del builder para el usuario actual.
 * Los administradores (manage_options) conservan acceso total.
 */
function velocita_builder_user_can( $permission, $post_id = 0 ) {
	if ( ! is_user_logged_in() ) {
		return false;
	}
	// CSS/JS personalizado = ejecutar codigo arbitrario en el sitio. Exige
	// 'unfiltered_html' tambien a administradores (en multisite solo lo tiene
	// el super admin), igual que hace WordPress con el HTML sin filtrar.
	if ( 'code' === $permission && ! current_user_can( 'unfiltered_html' ) ) {
		return false;
	}
	if ( current_user_can( 'manage_options' ) ) {
		return true;
	}
	if ( ! in_array( $permission, velocita_builder_role_permission_keys(), true ) ) {
		return false;
	}

	$user = wp_get_current_user();
	$permissions = velocita_builder_get_role_permissions();
	$allowed = false;
	foreach ( (array) $user->roles as $role ) {
		if ( ! empty( $permissions[ $role ][ $permission ] ) ) {
			$allowed = true;
			break;
		}
	}
	if ( ! $allowed ) {
		return false;
	}

	$base_cap = 'builder' === $permission ? ( current_user_can( 'edit_posts' ) || current_user_can( 'edit_pages' ) ) : current_user_can( 'edit_posts' );
	if ( ! $base_cap ) {
		return false;
	}
	if ( 'design' === $permission && ! current_user_can( 'edit_theme_options' ) ) {
		return false;
	}
	if ( $post_id > 0 && in_array( $permission, array( 'builder', 'advanced', 'code', 'templates' ), true ) && ! current_user_can( 'edit_post', $post_id ) ) {
		return false;
	}
	return true;
}

function velocita_builder_enforce_builder_menu() {
	if ( ! velocita_builder_user_can( 'builder' ) ) {
		remove_menu_page( 'velocita-builder' );
	}
}
add_action( 'admin_menu', 'velocita_builder_enforce_builder_menu', 99 );

function velocita_builder_render_roles_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}

	$notice = '';
	if ( isset( $_POST['velocita_role_permissions'] ) && check_admin_referer( 'velocita_roles_nonce' ) ) {
		$incoming = isset( $_POST['roles'] ) && is_array( $_POST['roles'] ) ? wp_unslash( $_POST['roles'] ) : array();
		$clean = array();
		foreach ( wp_roles()->roles as $role_slug => $role_data ) {
			$clean[ $role_slug ] = array();
			foreach ( velocita_builder_role_permission_keys() as $key ) {
				$clean[ $role_slug ][ $key ] = 'administrator' === $role_slug ? true : ! empty( $incoming[ $role_slug ][ $key ] );
			}
		}
		update_option( 'velocita_role_permissions', $clean, false );
		unset( $GLOBALS['velocita_role_permissions_cache'] );
		velocita_builder_log_audit( 'save_role_permissions', 0, 'Roles y permisos' );
		$notice = '<div class="notice notice-success is-dismissible"><p>Permisos por rol guardados.</p></div>';
	}

	$permissions = velocita_builder_get_role_permissions();
	$labels = velocita_builder_role_permission_labels();
	$roles = wp_roles()->roles;
	?>
	<div class="wrap">
		<h1>Roles y permisos de Velocita</h1>
		<p>Controla qué puede hacer cada rol dentro del builder. Los administradores conservan siempre acceso total.</p>
		<?php echo $notice; ?>
		<form method="post">
			<?php wp_nonce_field( 'velocita_roles_nonce' ); ?>
			<input type="hidden" name="velocita_role_permissions" value="1" />
			<table class="widefat striped" style="max-width:1100px">
				<thead>
					<tr>
						<th>Rol</th>
						<?php foreach ( $labels as $label ) : ?>
							<th><?php echo esc_html( $label ); ?></th>
						<?php endforeach; ?>
					</tr>
				</thead>
				<tbody>
					<?php foreach ( $roles as $role_slug => $role_data ) : ?>
						<tr>
							<td><strong><?php echo esc_html( $role_data['name'] ); ?></strong><br><code><?php echo esc_html( $role_slug ); ?></code></td>
							<?php foreach ( $labels as $key => $label ) : ?>
								<td>
									<input
										type="checkbox"
										name="roles[<?php echo esc_attr( $role_slug ); ?>][<?php echo esc_attr( $key ); ?>]"
										value="1"
										<?php checked( ! empty( $permissions[ $role_slug ][ $key ] ) ); ?>
										<?php disabled( 'administrator' === $role_slug ); ?>
									/>
								</td>
							<?php endforeach; ?>
						</tr>
					<?php endforeach; ?>
				</tbody>
			</table>
			<?php submit_button( 'Guardar permisos' ); ?>
		</form>
		<p class="description">Recomendación: deja sin acceso a código y ajustes globales a editores y autores. Puedes conceder permisos concretos por rol.</p>
	</div>
	<?php
}

function velocita_builder_roles_menu() {
	add_submenu_page(
		'velocita-builder',
		'Roles y permisos',
		'Roles y permisos',
		'manage_options',
		'velocita-roles',
		'velocita_builder_render_roles_page'
	);
}
add_action( 'admin_menu', 'velocita_builder_roles_menu', 27 );

/**
 * Renderiza el contenedor de la aplicacion React.
 */
function velocita_builder_render_app() {
	if ( ! velocita_builder_user_can( 'builder' ) ) {
		wp_die( esc_html__( 'No tienes permiso para acceder al Velocita Builder.', 'velocita-builder' ) );
	}
	$is_fullscreen = isset( $_GET['velocita_fullscreen'] ) && $_GET['velocita_fullscreen'] === '1';
	$container_style = $is_fullscreen
		? 'background: #f8fafc; margin: 0; padding: 0;'
		: 'background: #f8fafc; margin: 0; padding: 0;';
	$root_style = $is_fullscreen
		? 'min-height: 100vh; background: #f8fafc;'
		: 'margin-top: 15px; margin-left: -20px; min-height: calc(100vh - 120px); background: #f8fafc;';
	?>
	<div class="wrap" style="<?php echo esc_attr( $container_style ); ?>">
		<div id="root" style="<?php echo esc_attr( $root_style ); ?>">
			<div style="padding: 40px; text-align: center; font-family: sans-serif; color: #4b5563;">
				<h2 style="font-weight: 700; color: #1e1b4b; margin-bottom: 8px;">Cargando Velocita Builder...</h2>
				<p>Por favor espera un momento mientras se inicia el entorno de diseno.</p>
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

function velocita_builder_enqueue_admin_assets( $hook ) {
	if ( 'toplevel_page_velocita-builder' !== $hook ) {
		return;
	}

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
			'ajax_url'    => admin_url( 'admin-ajax.php' ),
			'rest_url'    => esc_url_raw( rest_url( 'velocita/v1/page/' ) ),
			'nonce'       => wp_create_nonce( 'velocita_builder_action' ),
			'rest_nonce'  => wp_create_nonce( 'wp_rest' ),
			'site_title'  => get_bloginfo( 'name' ),
			'saved_pages' => $saved_pages,
			'page_templates' => velocita_builder_get_page_templates(),
			'design_system' => velocita_builder_get_design_system(),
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

	// Full-screen mode: hide WordPress admin chrome
	if ( isset( $_GET['velocita_fullscreen'] ) && $_GET['velocita_fullscreen'] === '1' ) {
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
	}
}
add_action( 'admin_enqueue_scripts', 'velocita_builder_enqueue_admin_assets' );

/**
 * Registra Custom Post Type para plantillas reutilizables.
 */
function velocita_builder_register_cpt() {
	register_post_type( 'velocita_layout', array(
		'labels'       => array(
			'name'          => 'Plantillas',
			'singular_name' => 'Plantilla',
			'menu_name'     => 'Templates',
			'add_new_item'  => 'Anadir nueva plantilla',
			'edit_item'     => 'Editar plantilla',
			'new_item'      => 'Nueva plantilla',
			'view_item'     => 'Ver plantilla',
			'search_items'  => 'Buscar plantillas',
			'not_found'     => 'No se encontraron plantillas',
			'all_items'     => 'Todas las plantillas',
		),
		'public'       => true,
		'has_archive'  => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title', 'editor', 'revisions' ),
		'show_in_rest' => true,
		'menu_icon'    => 'dashicons-layout',
	) );

	// Saved sections/elements created from the editor.
	register_post_type( 'velocita_template', array(
		'labels'       => array(
			'name'          => 'Plantillas guardadas',
			'singular_name' => 'Plantilla guardada',
			'edit_item'     => 'Editar plantilla guardada',
			'search_items'  => 'Buscar plantillas guardadas',
			'not_found'     => 'No se encontraron plantillas guardadas',
		),
		'public'       => false,
		// Se gestionan desde el builder (antes se registraban dos veces y la
		// segunda definicion, oculta, era la que se aplicaba).
		'show_ui'      => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title' ),
		'capability_type' => 'post',
		'show_in_rest' => false,
	) );

	// P1-02: independent Loop Item templates used by Loop Grid.
	register_post_type( 'velocita_loop_item', array(
		'labels'       => array(
			'name'          => 'Loop Items',
			'singular_name' => 'Loop Item',
			'menu_name'     => 'Loop Items',
			'add_new_item'  => 'Anadir Loop Item',
			'edit_item'     => 'Editar Loop Item',
			'search_items'  => 'Buscar Loop Items',
			'not_found'     => 'No se encontraron Loop Items',
		),
		'public'       => false,
		'show_ui'      => true,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title', 'revisions' ),
		'capability_type' => 'post',
		'show_in_rest' => true,
	) );

	// Reusable linked widgets.
	register_post_type( 'velocita_global_widget', array(
		'labels'       => array(
			'name'          => 'Widgets globales',
			'singular_name' => 'Widget global',
			'edit_item'     => 'Editar widget global',
			'search_items'  => 'Buscar widgets globales',
			'not_found'     => 'No se encontraron widgets globales',
		),
		'public'       => false,
		'show_ui'      => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title' ),
		'capability_type' => 'post',
		'show_in_rest' => false,
	) );
}
add_action( 'init', 'velocita_builder_register_cpt' );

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

