<?php
/**
 * Velocity Builder - admin/mcp
 *
 * Pantalla Velocity > MCP: estado, toggles, deteccion del adaptador MCP,
 * prompt de conexion y tabla de abilities.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_mcp_menu() {
	add_submenu_page(
		'velocity-builder',
		__( 'MCP', 'velocity-builder' ),
		__( 'MCP', 'velocity-builder' ),
		'manage_options',
		'velocity-mcp',
		'velocita_builder_render_mcp_page'
	);
}

add_action( 'admin_menu', 'velocita_builder_mcp_menu', 27 );

/**
 * Rutas REST que parecen un adaptador MCP. Devuelve URL completa y si la ruta
 * es de easy-mcp (OAuth).
 */
function velocita_mcp_detected_endpoints() {
	if ( ! function_exists( 'rest_get_server' ) ) {
		return array();
	}
	$server = rest_get_server();
	if ( ! $server || ! method_exists( $server, 'get_routes' ) ) {
		return array();
	}
	$out = array();
	foreach ( $server->get_routes() as $route => $handlers ) {
		if ( false === stripos( (string) $route, 'mcp' ) ) {
			continue;
		}
		$url = rest_url( ltrim( (string) $route, '/' ) );
		$out[] = array(
			'route' => (string) $route,
			'url'   => $url,
			'oauth' => false !== stripos( (string) $route, 'easy-mcp' ),
		);
	}
	return $out;
}

/** Abilities de Velocity registradas en la Abilities API. */
function velocita_mcp_admin_tools() {
	if ( ! function_exists( 'wp_get_abilities' ) ) {
		return array();
	}
	$tools = array();
	foreach ( wp_get_abilities() as $key => $ability ) {
		if ( ! is_object( $ability ) || ! method_exists( $ability, 'get_name' ) ) {
			continue;
		}
		$name = (string) $ability->get_name();
		if ( 0 !== strpos( $name, 'velocita/' ) ) {
			continue;
		}
		$meta     = method_exists( $ability, 'get_meta' ) ? $ability->get_meta() : array();
		$readonly = ! empty( $meta['annotations']['readonly'] );
		$tools[]  = array(
			'name'        => $name,
			'mcp_name'    => function_exists( 'velocita_mcp_server_tool_name' ) ? velocita_mcp_server_tool_name( $name ) : str_replace( '/', '-', $name ),
			'label'       => method_exists( $ability, 'get_label' ) ? $ability->get_label() : $name,
			'description' => method_exists( $ability, 'get_description' ) ? $ability->get_description() : '',
			'readonly'    => $readonly,
		);
	}
	usort( $tools, function ( $a, $b ) {
		return strcmp( $a['name'], $b['name'] );
	} );
	return $tools;
}

function velocita_builder_mcp_handle_settings() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'No tienes permiso para cambiar la configuración MCP.', 'velocity-builder' ) );
	}
	check_admin_referer( 'velocita_mcp_settings' );

	$enabled   = isset( $_POST['velocita_mcp_enabled'] ) ? '1' : '0';
	$read_only = isset( $_POST['velocita_mcp_read_only'] ) ? '1' : '0';
	$allow_publish = isset( $_POST['velocita_mcp_allow_publish'] ) ? '1' : '0';
	update_option( 'velocita_mcp_enabled', $enabled, false );
	update_option( 'velocita_mcp_read_only', $read_only, false );
	update_option( 'velocita_mcp_allow_publish', $allow_publish, false );
	velocita_builder_log_audit( 'mcp_settings', 0, 'enabled=' . $enabled . ' read_only=' . $read_only . ' allow_publish=' . $allow_publish );

	wp_safe_redirect( add_query_arg( array( 'page' => 'velocity-mcp', 'mcp_notice' => 'saved' ), admin_url( 'admin.php' ) ) );
	exit;
}

add_action( 'admin_post_velocita_mcp_settings', 'velocita_builder_mcp_handle_settings' );

function velocita_builder_mcp_handle_app_password() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'No tienes permiso para generar una contraseña de aplicación.', 'velocity-builder' ) );
	}
	check_admin_referer( 'velocita_mcp_app_password' );

	if ( ! class_exists( 'WP_Application_Passwords' ) ) {
		wp_safe_redirect( add_query_arg( array( 'page' => 'velocity-mcp', 'mcp_notice' => 'password_error' ), admin_url( 'admin.php' ) ) );
		exit;
	}

	$result = WP_Application_Passwords::create_new_application_password(
		get_current_user_id(),
		array( 'name' => 'Velocity MCP ' . gmdate( 'Y-m-d H:i' ) )
	);
	if ( is_wp_error( $result ) || ! is_array( $result ) || empty( $result[0] ) ) {
		wp_safe_redirect( add_query_arg( array( 'page' => 'velocity-mcp', 'mcp_notice' => 'password_error' ), admin_url( 'admin.php' ) ) );
		exit;
	}

	// La contraseña se muestra una vez; nunca se guarda en options.
	set_transient( 'velocita_mcp_app_password_' . get_current_user_id(), (string) $result[0], 5 * MINUTE_IN_SECONDS );
	wp_safe_redirect( add_query_arg( array( 'page' => 'velocity-mcp', 'mcp_notice' => 'password' ), admin_url( 'admin.php' ) ) );
	exit;
}

add_action( 'admin_post_velocita_mcp_app_password', 'velocita_builder_mcp_handle_app_password' );

/** Application passwords creadas por este plugin. */
function velocita_mcp_application_passwords() {
	if ( ! class_exists( 'WP_Application_Passwords' ) ) {
		return array();
	}
	$items = WP_Application_Passwords::get_user_application_passwords( get_current_user_id() );
	if ( ! is_array( $items ) ) {
		return array();
	}
	return array_values( array_filter( $items, function ( $item ) {
		return isset( $item['name'] ) && (
		0 === stripos( (string) $item['name'], 'Velocity MCP' ) ||
		0 === stripos( (string) $item['name'], 'Velocita MCP' )
	);
	} ) );
}

function velocita_builder_mcp_handle_revoke_passwords() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'No tienes permiso para revocar contraseñas de aplicación.', 'velocity-builder' ) );
	}
	check_admin_referer( 'velocita_mcp_revoke_passwords' );

	$count = 0;
	if ( class_exists( 'WP_Application_Passwords' ) ) {
		foreach ( velocita_mcp_application_passwords() as $item ) {
			if ( ! empty( $item['uuid'] ) && true === WP_Application_Passwords::delete_application_password( get_current_user_id(), $item['uuid'] ) ) {
				$count++;
			}
		}
	}
	velocita_builder_log_audit( 'mcp_revoke_passwords', 0, 'count=' . $count );
	wp_safe_redirect( add_query_arg( array( 'page' => 'velocity-mcp', 'mcp_notice' => 'revoked', 'revoked' => $count ), admin_url( 'admin.php' ) ) );
	exit;
}

add_action( 'admin_post_velocita_mcp_revoke_passwords', 'velocita_builder_mcp_handle_revoke_passwords' );

function velocita_builder_render_mcp_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}

	$enabled   = velocita_mcp_enabled();
	$read_only = velocita_mcp_read_only();
	$endpoints = velocita_mcp_detected_endpoints();
	$own_endpoint = rest_url( 'velocity/v1/mcp' );
	$own_active   = function_exists( 'velocita_mcp_server_route_exists' ) && velocita_mcp_server_route_exists();
	$other_endpoints = array();
	foreach ( $endpoints as $endpoint ) {
		if ( '/velocity/v1/mcp' === $endpoint['route'] || '/velocita/v1/mcp' === $endpoint['route'] ) {
			continue;
		}
		$other_endpoints[] = $endpoint;
	}

	$password = get_transient( 'velocita_mcp_app_password_' . get_current_user_id() );
	if ( false !== $password && '' !== (string) $password ) {
		delete_transient( 'velocita_mcp_app_password_' . get_current_user_id() );
	} else {
		$password = '';
	}
	$user_login = wp_get_current_user()->user_login;
	// Basic exige base64 de "usuario:application-password" (con los espacios
	// que WordPress genera). No se envía la contraseña en claro en el header.
	$auth_value = '' !== $password
		? velocita_mcp_basic_auth_value( $user_login, $password )
		: '<APP_PASSWORD_BASE64>';
	$https_ok      = velocita_mcp_server_https_ok();
	$app_passwords = function_exists( 'wp_is_application_passwords_available' ) ? (bool) wp_is_application_passwords_available() : class_exists( 'WP_Application_Passwords' );
	$app_count     = count( velocita_mcp_application_passwords() );
	$config     = array(
		'mcpServers' => array(
			'velocity-builder' => array(
				'type'    => 'http',
				'url'     => $own_endpoint,
				'headers' => array( 'Authorization' => 'Basic ' . $auth_value ),
			),
		),
	);
	$prompt = "Endpoint: {$own_endpoint}\nTransport: Streamable HTTP\nAuth: Application Password (HTTPS, Basic base64 de usuario:contraseña)\n\n"
		. wp_json_encode( $config, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES ) . "\n\n"
		. "claude mcp add --transport http velocity-builder {$own_endpoint} --header \"Authorization: Basic {$auth_value}\"\n\n"
		. "El cliente MCP hereda los permisos del usuario autenticado. Las escrituras están desactivadas por defecto (read-only).";
	$tools = velocita_mcp_admin_tools();

	$notice = isset( $_GET['mcp_notice'] ) ? sanitize_key( wp_unslash( $_GET['mcp_notice'] ) ) : '';
	?>
	<main class="velocita-admin">
		<div class="vb-page-header">
			<span class="vb-eyebrow">Velocity Builder</span>
			<h1><?php esc_html_e( 'MCP', 'velocity-builder' ); ?></h1>
			<p class="vb-page-desc"><?php esc_html_e( 'Servidor MCP propio de Velocity (Streamable HTTP) y detección de adaptadores externos. Autenticación con Application Password.', 'velocity-builder' ); ?></p>
		</div>

		<?php if ( 'saved' === $notice ) : ?>
			<div class="notice notice-success is-dismissible"><p><?php esc_html_e( 'Configuración MCP guardada.', 'velocity-builder' ); ?></p></div>
		<?php elseif ( 'password_error' === $notice ) : ?>
			<div class="notice notice-error is-dismissible"><p><?php esc_html_e( 'No se pudo generar la contraseña de aplicación.', 'velocity-builder' ); ?></p></div>
		<?php elseif ( 'password' === $notice && '' !== $password ) : ?>
			<div class="notice notice-warning">
				<p><strong><?php esc_html_e( 'Contraseña de aplicación generada. Se muestra una sola vez; guárdala ahora.', 'velocity-builder' ); ?></strong></p>
				<p><code style="user-select:all;font-size:14px;padding:6px 8px;display:inline-block"><?php echo esc_html( $password ); ?></code></p>
			</div>
		<?php elseif ( 'revoked' === $notice ) : ?>
			<div class="notice notice-success is-dismissible"><p><?php echo esc_html( sprintf( __( 'Contraseñas de Velocity MCP revocadas: %d.', 'velocity-builder' ), isset( $_GET['revoked'] ) ? absint( $_GET['revoked'] ) : 0 ) ); ?></p></div>
		<?php endif; ?>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-admin-tools" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Estado', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'Interruptor maestro y modo de seguridad para las tools de escritura.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<p>
					<span class="vb-badge <?php echo $enabled ? 'is-success' : 'is-danger'; ?>"><?php echo $enabled ? esc_html__( 'MCP habilitado', 'velocity-builder' ) : esc_html__( 'MCP deshabilitado', 'velocity-builder' ); ?></span>
					<span class="vb-badge <?php echo $read_only ? 'is-neutral' : 'is-warning'; ?>"><?php echo $read_only ? esc_html__( 'Solo lectura', 'velocity-builder' ) : esc_html__( 'Escritura permitida', 'velocity-builder' ); ?></span>
					<span class="vb-badge is-neutral">WordPress <?php echo esc_html( get_bloginfo( 'version' ) ); ?></span>
				</p>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="velocita_mcp_settings">
					<?php wp_nonce_field( 'velocita_mcp_settings' ); ?>
					<label class="vb-switch">
						<input type="checkbox" name="velocita_mcp_enabled" value="1" <?php checked( $enabled ); ?>>
						<span class="vb-switch-track" aria-hidden="true"></span>
						<span class="vb-switch-text"><?php esc_html_e( 'Habilitar MCP', 'velocity-builder' ); ?></span>
					</label>
					<label class="vb-switch">
						<input type="checkbox" name="velocita_mcp_read_only" value="1" <?php checked( $read_only ); ?>>
						<span class="vb-switch-track" aria-hidden="true"></span>
						<span class="vb-switch-text"><?php esc_html_e( 'Solo lectura (bloquea escrituras)', 'velocity-builder' ); ?></span>
					</label>
					<label class="vb-switch">
						<input type="checkbox" name="velocita_mcp_allow_publish" value="1" <?php checked( velocita_mcp_allow_publish() ); ?>>
						<span class="vb-switch-track" aria-hidden="true"></span>
						<span class="vb-switch-text"><?php esc_html_e( 'Permitir publicar (publish/private)', 'velocity-builder' ); ?></span>
					</label>
					<p><button type="submit" class="vb-btn vb-btn-primary"><?php esc_html_e( 'Guardar cambios', 'velocity-builder' ); ?></button></p>
				</form>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-shield" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Seguridad', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'El endpoint solo acepta Application Password (Basic); nunca cookies. HTTPS obligatorio salvo local/development.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<p>
					<span class="vb-badge <?php echo $https_ok ? 'is-success' : 'is-danger'; ?>"><?php echo $https_ok ? esc_html__( 'HTTPS OK', 'velocity-builder' ) : esc_html__( 'HTTPS requerido', 'velocity-builder' ); ?></span>
					<span class="vb-badge <?php echo $app_passwords ? 'is-success' : 'is-danger'; ?>"><?php echo $app_passwords ? esc_html__( 'Application Passwords disponibles', 'velocity-builder' ) : esc_html__( 'Application Passwords no disponibles', 'velocity-builder' ); ?></span>
					<span class="vb-badge <?php echo $read_only ? 'is-neutral' : 'is-warning'; ?>"><?php echo $read_only ? esc_html__( 'Read-only ON', 'velocity-builder' ) : esc_html__( 'Read-only OFF', 'velocity-builder' ); ?></span>
					<span class="vb-badge <?php echo velocita_mcp_allow_publish() ? 'is-success' : 'is-neutral'; ?>"><?php echo velocita_mcp_allow_publish() ? esc_html__( 'Publish ON', 'velocity-builder' ) : esc_html__( 'Publish OFF', 'velocity-builder' ); ?></span>
				</p>
				<p class="vb-help"><?php esc_html_e( 'Rate limit: 120 lecturas/min y 30 escrituras/min por usuario e IP. Las operaciones destructivas exigen confirm=true.', 'velocity-builder' ); ?></p>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="velocita_mcp_revoke_passwords">
					<?php wp_nonce_field( 'velocita_mcp_revoke_passwords' ); ?>
					<button type="submit" class="vb-btn vb-btn-ghost" <?php disabled( $app_count, 0 ); ?>><?php echo esc_html( sprintf( __( 'Revocar application passwords de Velocity (%d)', 'velocity-builder' ), $app_count ) ); ?></button>
				</form>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-cloud" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Servidor MCP de Velocity', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'Endpoint propio sobre las abilities registradas; no necesita easy-mcp.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<p>
					<span class="vb-badge <?php echo $own_active ? 'is-success' : 'is-neutral'; ?>"><?php echo $own_active ? esc_html__( 'Activo', 'velocity-builder' ) : esc_html__( 'No detectado', 'velocity-builder' ); ?></span>
					<code><?php echo esc_html( $own_endpoint ); ?></code>
				</p>
				<p class="vb-help"><?php esc_html_e( 'POST JSON-RPC 2.0. Autenticación con Application Password (Basic) sobre HTTPS. GET/HEAD devuelven 405; no hay SSE en v1.', 'velocity-builder' ); ?></p>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-admin-plugins" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Otros adaptadores MCP', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'Detección secundaria de easy-mcp u otros adaptadores. El servidor propio no depende de ellos.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<?php if ( empty( $other_endpoints ) ) : ?>
					<p class="vb-muted"><?php esc_html_e( 'No se detectaron otros adaptadores MCP.', 'velocity-builder' ); ?></p>
				<?php else : ?>
					<details class="vb-details">
						<summary><?php echo esc_html( sprintf( __( 'Ver %d endpoint(s) detectado(s)', 'velocity-builder' ), count( $other_endpoints ) ) ); ?></summary>
						<ul>
							<?php foreach ( $other_endpoints as $item ) : ?>
								<li><code><?php echo esc_html( $item['url'] ); ?></code> <?php echo $item['oauth'] ? '<span class="vb-badge is-accent">OAuth</span>' : ''; ?></li>
							<?php endforeach; ?>
						</ul>
					</details>
				<?php endif; ?>
				<p class="vb-help"><a href="https://wordpress.org/plugins/mcp-adapter/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Adaptador MCP oficial', 'velocity-builder' ); ?></a></p>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-editor-code" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Conexión', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'Prompt listo para copiar en un cliente MCP. Usa Application Password, no OAuth.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<div class="vb-field">
					<label for="vb-mcp-prompt"><?php esc_html_e( 'Prompt de conexión', 'velocity-builder' ); ?></label>
					<textarea id="vb-mcp-prompt" readonly rows="14" class="large-text code vb-code-area"><?php echo esc_textarea( $prompt ); ?></textarea>
				</div>
				<p><button type="button" id="vb-mcp-copy" class="vb-btn"><?php esc_html_e( 'Copiar prompt', 'velocity-builder' ); ?></button></p>
				<?php if ( '' === $password ) : ?>
					<p class="vb-help"><?php esc_html_e( 'El placeholder <APP_PASSWORD_BASE64> es base64 de "usuario:application-password". Genera una Application Password abajo para rellenarlo automáticamente.', 'velocity-builder' ); ?></p>
				<?php endif; ?>
				<p class="vb-help"><?php esc_html_e( 'El cliente hereda los permisos del usuario que autentica. Las escrituras están en read-only por defecto; desactívalo solo tras revisar las tools.', 'velocity-builder' ); ?></p>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-list-view" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Tools MCP', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'Las 15 abilities de Velocity con su nombre MCP y modo de acceso.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<?php if ( empty( $tools ) ) : ?>
					<p class="vb-muted"><?php esc_html_e( 'No se encontraron abilities de Velocity. Comprueba que WordPress 6.9+ esté activo.', 'velocity-builder' ); ?></p>
				<?php else : ?>
					<div class="vb-table-wrap">
					<table class="widefat striped">
						<caption class="screen-reader-text">Tools MCP de Velocity</caption>
						<thead><tr>
							<th scope="col"><?php esc_html_e( 'Tool MCP', 'velocity-builder' ); ?></th>
							<th scope="col"><?php esc_html_e( 'Descripción', 'velocity-builder' ); ?></th>
							<th scope="col"><?php esc_html_e( 'Modo', 'velocity-builder' ); ?></th>
						</tr></thead>
						<tbody>
							<?php foreach ( $tools as $tool ) : ?>
								<tr>
									<td><code><?php echo esc_html( $tool['mcp_name'] ); ?></code></td>
									<td><?php echo esc_html( $tool['description'] ); ?></td>
									<td><span class="vb-badge <?php echo $tool['readonly'] ? 'is-neutral' : 'is-accent'; ?>"><?php echo $tool['readonly'] ? esc_html__( 'Lectura', 'velocity-builder' ) : esc_html__( 'Escritura', 'velocity-builder' ); ?></span></td>
								</tr>
							<?php endforeach; ?>
						</tbody>
					</table>
					</div>
				<?php endif; ?>
			</div>
		</div>

		<details class="vb-card">
			<summary style="cursor:pointer;padding:16px 18px;font-weight:700"><?php esc_html_e( 'Avanzado: Application Password', 'velocity-builder' ); ?></summary>
			<div class="vb-card-body">
				<p class="vb-help"><?php esc_html_e( 'El servidor propio usa Application Password (Basic) sobre HTTPS. La contraseña se muestra una vez y caduca en 5 minutos en esta pantalla; el prompt la convierte a base64. No se guarda en options.', 'velocity-builder' ); ?></p>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="velocita_mcp_app_password">
					<?php wp_nonce_field( 'velocita_mcp_app_password' ); ?>
					<button type="submit" class="vb-btn"><?php esc_html_e( 'Generar application password', 'velocity-builder' ); ?></button>
				</form>
			</div>
		</details>
	</main>
	<script>
	(function () {
		var button = document.getElementById('vb-mcp-copy');
		var prompt = document.getElementById('vb-mcp-prompt');
		if (!button || !prompt) return;
		button.addEventListener('click', function () {
			prompt.select();
			prompt.setSelectionRange(0, prompt.value.length);
			if (navigator.clipboard && navigator.clipboard.writeText) {
				navigator.clipboard.writeText(prompt.value);
			} else {
				document.execCommand('copy');
			}
			button.textContent = <?php echo wp_json_encode( __( 'Copiado', 'velocity-builder' ) ); ?>;
		});
	})();
	</script>
	<?php
}
