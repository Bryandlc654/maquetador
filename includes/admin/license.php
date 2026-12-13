<?php
/**
 * Velocity Builder - admin/license
 *
 * Pantalla Velocity > Licencia y actualizaciones. Solo gestiona el estado
 * local y lanza las acciones de EDD a traves de admin_post + nonce.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Menu de licencia, despues de MCP y antes de Auditoria.
 *
 * @return void
 */
function velocita_license_admin_menu() {
	add_submenu_page(
		'velocity-builder',
		__( 'Licencia y actualizaciones', 'velocity-builder' ),
		__( 'Licencia', 'velocity-builder' ),
		'manage_options',
		'velocity-license',
		'velocita_license_render_page'
	);
}
add_action( 'admin_menu', 'velocita_license_admin_menu', 28 );

/**
 * Mapa de avisos. Los mensajes nunca contienen la clave completa.
 *
 * @param string $notice Codigo.
 * @param string $extra  Mensaje adicional saneado.
 * @return array{type:string,message:string}
 */
function velocita_license_admin_notice( $notice, $extra = '' ) {
	$map    = array(
		'activated'                  => array( 'success', __( 'Licencia activada. Las actualizaciones ya pueden descargarse.', 'velocity-builder' ) ),
		'activation_failed'          => array( 'error', __( 'No se pudo activar la licencia.', 'velocity-builder' ) ),
		'deactivated'                => array( 'success', __( 'Licencia desactivada en este sitio.', 'velocity-builder' ) ),
		'checked'                    => array( 'success', __( 'Estado de la licencia actualizado.', 'velocity-builder' ) ),
		'check_failed'               => array( 'error', __( 'No se pudo comprobar la licencia.', 'velocity-builder' ) ),
		'missing_key'                => array( 'error', __( 'Introduce una clave de licencia.', 'velocity-builder' ) ),
		'not_configured'             => array( 'warning', __( 'La tienda de licencias no esta configurada. Define las constantes en wp-config.php.', 'velocity-builder' ) ),
		'insecure_store'             => array( 'error', __( 'La tienda debe usar HTTPS. VELOCITY_LICENSE_DEV_MODE solo se permite en desarrollo.', 'velocity-builder' ) ),
		'license_expired'            => array( 'error', '' ),
		'license_revoked'            => array( 'error', '' ),
		'license_disabled'           => array( 'error', '' ),
		'license_site_inactive'      => array( 'error', '' ),
		'license_item_name_mismatch' => array( 'error', '' ),
		'license_missing'            => array( 'error', '' ),
		'license_invalid'            => array( 'error', '' ),
		'license_inactive'           => array( 'warning', '' ),
		'license_grace'              => array( 'warning', '' ),
		'license_check_warning'      => array( 'warning', __( 'No se pudo actualizar el estado; se conserva el ultimo estado valido.', 'velocity-builder' ) ),
	);
	$notice = sanitize_key( (string) $notice );
	if ( ! isset( $map[ $notice ] ) ) {
		return array(
			'type'    => 'info',
			'message' => '',
		);
	}
	$message = $map[ $notice ][1];
	if ( '' !== $extra ) {
		$message = '' !== $message ? $message . ' ' . $extra : $extra;
	}
	return array(
		'type'    => $map[ $notice ][0],
		'message' => $message,
	);
}

/**
 * Codigo de aviso para un estado de licencia.
 *
 * @param string $status Estado.
 * @return string
 */
function velocita_license_admin_status_notice( $status ) {
	$map = array(
		'expired'            => 'license_expired',
		'revoked'            => 'license_revoked',
		'disabled'           => 'license_disabled',
		'site_inactive'      => 'license_site_inactive',
		'item_name_mismatch' => 'license_item_name_mismatch',
		'missing'            => 'license_missing',
		'invalid'            => 'license_invalid',
		'inactive'           => 'license_inactive',
		'grace'              => 'license_grace',
	);
	return isset( $map[ $status ] ) ? $map[ $status ] : '';
}

/**
 * Procesa activar, desactivar y comprobar.
 *
 * @return void
 */
function velocita_license_admin_handle_action() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'No tienes permiso para gestionar la licencia.', 'velocity-builder' ) );
	}
	check_admin_referer( 'velocita_license_action' );

	$action = isset( $_POST['license_action'] ) ? sanitize_key( wp_unslash( $_POST['license_action'] ) ) : '';
	$notice = 'not_configured';
	$extra  = '';
	$error  = null;

	if ( 'activate' === $action ) {
		$key = isset( $_POST['license_key'] ) ? sanitize_text_field( wp_unslash( $_POST['license_key'] ) ) : '';
		if ( '' === $key ) {
			$notice = 'missing_key';
		} else {
			$result = velocita_license_activate( $key );
			if ( is_wp_error( $result ) ) {
				$error  = $result;
				$code   = $result->get_error_code();
				$notice = 'not_configured' === $code ? 'not_configured' : ( 'insecure_store_url' === $code ? 'insecure_store' : 'activation_failed' );
				$data   = $result->get_error_data();
				if ( is_array( $data ) && ! empty( $data['status'] ) && 'activation_failed' === $notice ) {
					$status_notice = velocita_license_admin_status_notice( (string) $data['status'] );
					if ( '' !== $status_notice ) {
						$notice = $status_notice;
					}
				}
			} else {
				$notice = 'activated';
			}
		}
	} elseif ( 'deactivate' === $action ) {
		velocita_license_deactivate();
		$notice = 'deactivated';
	} elseif ( 'check' === $action ) {
		$result = velocita_license_check( true );
		if ( is_wp_error( $result ) ) {
			$error  = $result;
			$notice = 'not_configured' === $result->get_error_code() ? 'not_configured' : 'check_failed';
		} elseif ( ! empty( $result['last_error'] ) ) {
			// Respuesta transitoria: se conserva el estado y se avisa.
			$notice = 'license_check_warning';
			$extra  = (string) $result['last_error'];
		} else {
			$status_notice = velocita_license_admin_status_notice( velocita_license_effective_status() );
			if ( '' !== $status_notice ) {
				$notice = $status_notice;
				$extra  = velocita_license_status_message( velocita_license_effective_status() );
			} else {
				$notice = 'checked';
			}
		}
	}

	if ( $error ) {
		$extra = $error->get_error_message();
	}

	velocita_builder_log_audit( 'license_' . $action, 0, 'notice=' . $notice );

	wp_safe_redirect(
		add_query_arg(
			array(
				'page'            => 'velocity-license',
				'license_notice'  => $notice,
				'license_message' => $extra,
			),
			admin_url( 'admin.php' )
		)
	);
	exit;
}
add_action( 'admin_post_velocita_license_action', 'velocita_license_admin_handle_action' );

/**
 * Pantalla de licencia.
 *
 * @return void
 */
function velocita_license_render_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}

	$data       = velocita_license_get_data();
	$configured = velocita_license_is_configured();
	$active     = velocita_license_is_active();
	$status     = velocita_license_effective_status();
	$days_left  = velocita_license_days_left();
	$renew_url  = velocita_license_renew_url();
	$key        = velocita_license_get_key();
	$masked     = velocita_license_masked_key();
	$dev_mode   = velocita_license_dev_mode();
	$constant   = defined( 'VELOCITY_LICENSE_KEY' ) && '' !== trim( (string) VELOCITY_LICENSE_KEY );
	$update     = get_option( VELOCITY_LICENSE_CACHE, array() );
	$update     = is_array( $update ) ? $update : array();

	$expiry_note = '';
	if ( null !== $days_left ) {
		if ( $days_left > 1 ) {
			$expiry_note = sprintf(
				/* translators: %d: dias restantes. */
				__( 'expira en %d dias', 'velocity-builder' ),
				$days_left
			);
		} elseif ( 1 === $days_left ) {
			$expiry_note = __( 'expira en 1 dia', 'velocity-builder' );
		} elseif ( 0 === $days_left ) {
			$expiry_note = __( 'expira hoy', 'velocity-builder' );
		} else {
			$expiry_note = sprintf(
				/* translators: %d: dias desde la expiracion. */
				__( 'caduco hace %d dias', 'velocity-builder' ),
				abs( $days_left )
			);
		}
		if ( 'grace' === $status ) {
			$expiry_note .= ' ' . __( '(en periodo de gracia)', 'velocity-builder' );
		}
	}

	$notice = isset( $_GET['license_notice'] ) ? sanitize_key( wp_unslash( $_GET['license_notice'] ) ) : '';
	$extra  = isset( $_GET['license_message'] ) ? sanitize_text_field( wp_unslash( $_GET['license_message'] ) ) : '';
	if ( '' !== $notice ) {
		$parsed = velocita_license_admin_notice( $notice, $extra );
		if ( '' !== $parsed['message'] ) {
			add_settings_error( 'velocita_license', $notice, $parsed['message'], $parsed['type'] );
		}
	}
	?>
	<main class="velocita-admin">
		<div class="vb-page-header">
			<span class="vb-eyebrow">Velocity Builder</span>
			<h1><?php esc_html_e( 'Licencia y actualizaciones', 'velocity-builder' ); ?></h1>
			<p class="vb-page-desc"><?php esc_html_e( 'Estado de la licencia, expiracion y actualizaciones del plugin. La clave se guarda enmascarada y nunca se muestra completa.', 'velocity-builder' ); ?></p>
		</div>

		<?php settings_errors( 'velocita_license' ); ?>

		<?php if ( ! $configured ) : ?>
			<div class="notice notice-warning">
				<p><strong><?php esc_html_e( 'Modo no configurado.', 'velocity-builder' ); ?></strong> <?php esc_html_e( 'No hay tienda de licencias definida. El plugin funciona con normalidad, pero no comprueba licencias ni recibe actualizaciones automaticas.', 'velocity-builder' ); ?></p>
			</div>
		<?php endif; ?>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-awards" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Estado', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'La licencia se valida en la tienda configurada mediante EDD Software Licensing.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<p>
					<?php if ( $active && 'grace' === $status ) : ?>
						<span class="vb-badge is-warning"><?php esc_html_e( 'Licencia en periodo de gracia', 'velocity-builder' ); ?></span>
					<?php elseif ( $active ) : ?>
						<span class="vb-badge is-success"><?php esc_html_e( 'Licencia activa', 'velocity-builder' ); ?></span>
					<?php elseif ( 'inactive' === $status ) : ?>
						<span class="vb-badge is-neutral"><?php esc_html_e( 'Licencia inactiva', 'velocity-builder' ); ?></span>
					<?php else : ?>
						<span class="vb-badge is-danger"><?php echo esc_html( sprintf( __( 'Estado: %s', 'velocity-builder' ), velocita_license_status_label( $status ) ) ); ?></span>
					<?php endif; ?>
					<span class="vb-badge <?php echo $configured ? 'is-success' : 'is-warning'; ?>"><?php echo $configured ? esc_html__( 'Tienda configurada', 'velocity-builder' ) : esc_html__( 'Sin configurar', 'velocity-builder' ); ?></span>
					<span class="vb-badge is-neutral"><?php echo esc_html( sprintf( __( 'Version %s', 'velocity-builder' ), VELOCITY_BUILDER_VERSION ) ); ?></span>
				</p>

				<?php if ( ! $active && 'inactive' !== $status ) : ?>
					<p class="vb-help"><?php echo esc_html( '' !== (string) $data['last_error'] ? (string) $data['last_error'] : velocita_license_status_message( $status ) ); ?></p>
				<?php elseif ( 'grace' === $status ) : ?>
					<p class="vb-help"><?php echo esc_html( velocita_license_status_message( 'grace' ) ); ?></p>
				<?php endif; ?>

				<table class="widefat striped" style="max-width:720px">
					<caption class="screen-reader-text"><?php esc_html_e( 'Datos de la licencia', 'velocity-builder' ); ?></caption>
					<tbody>
						<tr>
							<th scope="row"><?php esc_html_e( 'Clave', 'velocity-builder' ); ?></th>
							<td><code><?php echo esc_html( '' !== $masked ? $masked : __( 'No definida', 'velocity-builder' ) ); ?></code></td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'Expira', 'velocity-builder' ); ?></th>
							<td>
								<?php
								if ( '' === (string) $data['expires'] ) {
									esc_html_e( 'Sin fecha', 'velocity-builder' );
								} else {
									echo esc_html( (string) $data['expires'] );
									if ( '' !== $expiry_note ) {
										echo ' ' . esc_html( $expiry_note );
									}
								}
								?>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'Ultima comprobacion', 'velocity-builder' ); ?></th>
							<td><?php echo esc_html( '' !== (string) $data['last_check'] ? (string) $data['last_check'] : __( 'Nunca', 'velocity-builder' ) ); ?></td>
						</tr>
						<?php if ( '' !== (string) $data['last_error'] ) : ?>
							<tr>
								<th scope="row"><?php esc_html_e( 'Ultimo aviso', 'velocity-builder' ); ?></th>
								<td><?php echo esc_html( (string) $data['last_error'] ); ?></td>
							</tr>
						<?php endif; ?>
						<?php if ( '' !== (string) $data['customer_email'] ) : ?>
							<tr>
								<th scope="row"><?php esc_html_e( 'Email de la licencia', 'velocity-builder' ); ?></th>
								<td><?php echo esc_html( (string) $data['customer_email'] ); ?></td>
							</tr>
						<?php endif; ?>
						<?php if ( ! empty( $update['new_version'] ) ) : ?>
							<tr>
								<th scope="row"><?php esc_html_e( 'Actualizacion disponible', 'velocity-builder' ); ?></th>
								<td><?php echo esc_html( (string) $update['new_version'] ); ?></td>
							</tr>
						<?php endif; ?>
					</tbody>
				</table>

				<?php if ( '' !== $renew_url ) : ?>
					<p>
						<a class="vb-btn vb-btn-primary" href="<?php echo esc_url( $renew_url ); ?>" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Renovar licencia', 'velocity-builder' ); ?></a>
					</p>
				<?php endif; ?>

				<?php if ( ! $configured ) : ?>
					<p class="vb-help"><?php esc_html_e( 'Define VELOCITY_LICENSE_STORE_URL y VELOCITY_LICENSE_ITEM_ID en wp-config.php para activar el cliente. Sin esos valores no se realiza ninguna peticion externa.', 'velocity-builder' ); ?></p>
				<?php endif; ?>

				<?php if ( $configured && ! $active ) : ?>
					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<input type="hidden" name="action" value="velocita_license_action">
						<input type="hidden" name="license_action" value="activate">
						<?php wp_nonce_field( 'velocita_license_action' ); ?>
						<div class="vb-field">
							<label for="velocita-license-key"><?php esc_html_e( 'Clave de licencia', 'velocity-builder' ); ?></label>
							<input type="password" id="velocita-license-key" name="license_key" class="regular-text" autocomplete="off" spellcheck="false" <?php disabled( $constant ); ?>>
						</div>
						<?php if ( $constant ) : ?>
							<p class="vb-help"><?php esc_html_e( 'La clave se esta leyendo de VELOCITY_LICENSE_KEY en wp-config.php; para cambiarla edita esa constante.', 'velocity-builder' ); ?></p>
						<?php endif; ?>
						<p><button type="submit" class="vb-btn vb-btn-primary" <?php disabled( $constant ); ?>><?php esc_html_e( 'Activar licencia', 'velocity-builder' ); ?></button></p>
					</form>
				<?php endif; ?>

				<?php if ( $active || '' !== $key ) : ?>
					<div class="vb-toolbar">
						<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
							<input type="hidden" name="action" value="velocita_license_action">
							<input type="hidden" name="license_action" value="check">
							<?php wp_nonce_field( 'velocita_license_action' ); ?>
							<button type="submit" class="vb-btn" <?php disabled( ! $configured ); ?>><?php esc_html_e( 'Comprobar ahora', 'velocity-builder' ); ?></button>
						</form>
						<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
							<input type="hidden" name="action" value="velocita_license_action">
							<input type="hidden" name="license_action" value="deactivate">
							<?php wp_nonce_field( 'velocita_license_action' ); ?>
							<button type="submit" class="vb-btn vb-btn-ghost"><?php esc_html_e( 'Desactivar en este sitio', 'velocity-builder' ); ?></button>
						</form>
					</div>
					<p class="vb-help"><?php esc_html_e( 'Desactivar libera la licencia de este sitio. La clave se conserva enmascarada para poder reactivarla; el borrado definitivo ocurre al desinstalar el plugin.', 'velocity-builder' ); ?></p>
				<?php endif; ?>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-editor-code" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Constantes de wp-config.php', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'No hay credenciales incluidas en el plugin. La clave puede vivir en la opcion o en una constante.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<pre class="vb-code-area" style="white-space:pre-wrap">define( 'VELOCITY_LICENSE_STORE_URL', 'https://tu-tienda.example' );
define( 'VELOCITY_LICENSE_ITEM_ID', '123' );
define( 'VELOCITY_LICENSE_ITEM_NAME', 'Velocity Builder' );
// Opcional: si se define, tiene prioridad sobre la clave guardada.
define( 'VELOCITY_LICENSE_KEY', 'tu-clave' );
// Solo desarrollo/staging: permite tienda HTTP.
define( 'VELOCITY_LICENSE_DEV_MODE', true );</pre>
				<p class="vb-help">
					<?php echo esc_html( sprintf( __( 'Modo desarrollo: %s. HTTPS es obligatorio en produccion.', 'velocity-builder' ), $dev_mode ? __( 'activo', 'velocity-builder' ) : __( 'inactivo', 'velocity-builder' ) ) ); ?>
				</p>
				<p class="vb-help"><?php esc_html_e( 'La comprobacion automatica es diaria (cron velocity_license_daily_check). No se llama a la tienda en cada carga del admin. La respuesta se cachea 12 horas.', 'velocity-builder' ); ?></p>
				<p class="vb-help"><?php esc_html_e( 'El enlace de renovacion solo aparece si defines VELOCITY_LICENSE_RENEW_URL o usas el filtro velocita_license_renew_url; el plugin nunca inventa una URL. El periodo de gracia se configura con el filtro velocita_license_grace_days (0 por defecto).', 'velocity-builder' ); ?></p>
			</div>
		</div>
	</main>
	<?php
}
