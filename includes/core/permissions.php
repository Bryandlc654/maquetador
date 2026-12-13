<?php
/**
 * Velocity Builder - core/permissions
 *
 * Gestor de roles (permisos del builder por rol) y comprobacion velocita_builder_user_can().
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}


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
		remove_menu_page( 'velocity-builder' );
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
		$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Permisos por rol guardados.</p></div>';
	}

	$permissions = velocita_builder_get_role_permissions();
	$labels = velocita_builder_role_permission_labels();
	$roles = wp_roles()->roles;
	?>
	<main class="wrap velocita-admin">
		<header class="vb-page-header">
			<span class="vb-eyebrow">Velocity Builder</span>
			<h1>Roles y permisos de Velocity</h1>
			<p class="vb-page-desc">Controla qué puede hacer cada rol dentro del builder. Los administradores conservan siempre acceso total.</p>
		</header>
		<?php echo $notice; ?>
		<form method="post">
			<?php wp_nonce_field( 'velocita_roles_nonce' ); ?>
			<input type="hidden" name="velocita_role_permissions" value="1" />
			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-groups" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Matriz de permisos</h2>
						<p>Marca los permisos que concede cada rol. La columna del administrador no es editable.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-table-wrap">
						<table class="widefat striped vb-roles-table" role="table">
							<caption class="screen-reader-text">Permisos por rol</caption>
							<thead>
								<tr role="row">
									<th scope="col" role="columnheader">Rol</th>
									<?php foreach ( $labels as $label ) : ?>
										<th scope="col" role="columnheader"><?php echo esc_html( $label ); ?></th>
									<?php endforeach; ?>
								</tr>
							</thead>
							<tbody>
								<?php foreach ( $roles as $role_slug => $role_data ) : ?>
									<tr role="row">
										<td role="rowheader"><span class="vb-badge is-neutral"><?php echo esc_html( $role_data['name'] ); ?></span><br><code><?php echo esc_html( $role_slug ); ?></code></td>
										<?php foreach ( $labels as $key => $label ) : ?>
											<td role="cell" data-label="<?php echo esc_attr( $label ); ?>">
												<input
													type="checkbox"
													name="roles[<?php echo esc_attr( $role_slug ); ?>][<?php echo esc_attr( $key ); ?>]"
													value="1"
													<?php checked( ! empty( $permissions[ $role_slug ][ $key ] ) ); ?>
													<?php disabled( 'administrator' === $role_slug ); ?>
													aria-label="<?php echo esc_attr( $role_data['name'] . ': ' . $label ); ?>"
												/>
											</td>
										<?php endforeach; ?>
									</tr>
								<?php endforeach; ?>
							</tbody>
						</table>
					</div>
				</div>
			</div>
			<div class="vb-actions">
				<?php submit_button( 'Guardar permisos', 'primary', 'submit', false ); ?>
			</div>
		</form>
		<p class="description">Recomendación: deja sin acceso a código y ajustes globales a editores y autores. Puedes conceder permisos concretos por rol.</p>
	</main>
	<?php
}


function velocita_builder_roles_menu() {
	add_submenu_page(
		'velocity-builder',
		__( 'Roles y permisos', 'velocity-builder' ),
		__( 'Roles y permisos', 'velocity-builder' ),
		'manage_options',
		'velocity-roles',
		'velocita_builder_render_roles_page'
	);
}

add_action( 'admin_menu', 'velocita_builder_roles_menu', 27 );
