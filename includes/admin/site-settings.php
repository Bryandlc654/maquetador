<?php
/**
 * Velocita Builder - admin/site-settings
 *
 * Ajustes del sitio (identidad, codigo global, mantenimiento...).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_site_settings_menu() {
	add_submenu_page(
		'velocita-builder',
		__( 'Ajustes del sitio', 'velocita-builder' ),
		__( 'Ajustes del sitio', 'velocita-builder' ),
		'manage_options',
		'velocita-site-settings',
		'velocita_builder_render_site_settings_page'
	);
}

add_action( 'admin_menu', 'velocita_builder_site_settings_menu', 26 );

function velocita_builder_site_color_value( $design, $key, $fallback = '#000000' ) {
	foreach ( $design['colors'] as $color ) {
		if ( $color['key'] === $key ) {
			return $color['value'];
		}
	}
	return $fallback;
}

function velocita_builder_render_site_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}

	$notice = '';
	if ( isset( $_POST['velocita_site_settings'] ) && check_admin_referer( 'velocita_site_settings_nonce' ) ) {
		$current = velocita_builder_get_design_system();
		$design  = $current;

		$logo_id    = isset( $_POST['site_logo_id'] ) ? intval( $_POST['site_logo_id'] ) : 0;
		$favicon_id = isset( $_POST['site_favicon_id'] ) ? intval( $_POST['site_favicon_id'] ) : 0;
		$design['site']['logoId']    = $logo_id;
		$design['site']['logoUrl']   = $logo_id > 0 ? ( wp_get_attachment_image_url( $logo_id, 'full' ) ?: '' ) : '';
		$design['site']['faviconId'] = $favicon_id;
		$design['site']['faviconUrl'] = $favicon_id > 0 ? ( wp_get_attachment_image_url( $favicon_id, 'full' ) ?: '' ) : '';
		$design['site']['contentWidth'] = sanitize_text_field( wp_unslash( $_POST['site_content_width'] ?? '1200px' ) );
		$design['site']['tabletBreakpoint'] = sanitize_text_field( wp_unslash( $_POST['site_tablet_bp'] ?? '768' ) );
		$design['site']['mobileBreakpoint'] = sanitize_text_field( wp_unslash( $_POST['site_mobile_bp'] ?? '480' ) );
		// Sin permiso de codigo (requiere unfiltered_html) se conserva el valor actual.
		if ( velocita_builder_user_can( 'code' ) ) {
			$design['site']['globalCss'] = wp_unslash( $_POST['site_global_css'] ?? '' );
			$design['site']['globalJsHead'] = wp_unslash( $_POST['site_global_js_head'] ?? '' );
			$design['site']['globalJsBody'] = wp_unslash( $_POST['site_global_js_body'] ?? '' );
		}
		$design['site']['pageTransition'] = array(
			'enabled'  => ! empty( $_POST['site_transition_enabled'] ),
			'style'    => sanitize_key( wp_unslash( $_POST['site_transition_style'] ?? 'fade' ) ),
			'duration' => intval( $_POST['site_transition_duration'] ?? 500 ),
			'entry'    => ! empty( $_POST['site_transition_entry'] ),
			'exit'     => ! empty( $_POST['site_transition_exit'] ),
		);
		$design['site']['maintenance'] = array(
			'enabled'       => ! empty( $_POST['site_maintenance_enabled'] ),
			'mode'          => sanitize_key( wp_unslash( $_POST['site_maintenance_mode'] ?? 'maintenance' ) ),
			'pageId'        => intval( $_POST['site_maintenance_page'] ?? 0 ),
			'excludeAdmins' => ! empty( $_POST['site_maintenance_exclude_admins'] ),
		);
		$design['site']['cookieConsent'] = array(
			'enabled'     => ! empty( $_POST['site_cookie_enabled'] ),
			'message'     => sanitize_text_field( wp_unslash( $_POST['site_cookie_message'] ?? '' ) ),
			'acceptLabel' => sanitize_text_field( wp_unslash( $_POST['site_cookie_accept'] ?? '' ) ),
			'rejectLabel' => sanitize_text_field( wp_unslash( $_POST['site_cookie_reject'] ?? '' ) ),
			'policyLabel' => sanitize_text_field( wp_unslash( $_POST['site_cookie_policy_label'] ?? '' ) ),
			'policyUrl'   => sanitize_text_field( wp_unslash( $_POST['site_cookie_policy_url'] ?? '' ) ),
			'position'    => sanitize_key( wp_unslash( $_POST['site_cookie_position'] ?? 'bottom' ) ),
			'categories'  => array(
				'analytics' => ! empty( $_POST['site_cookie_analytics'] ),
				'marketing' => ! empty( $_POST['site_cookie_marketing'] ),
			),
			'expiryDays'  => intval( $_POST['site_cookie_expiry'] ?? 180 ),
		);

		$font_key = sanitize_key( wp_unslash( $_POST['site_body_font'] ?? 'system' ) );
		$font_keys = wp_list_pluck( $design['fontOptions'], 'key' );
		if ( in_array( $font_key, $font_keys, true ) ) {
			$design['fonts']['body'] = $font_key;
		}
		$design['themeStyle']['body']['fontSize'] = sanitize_text_field( wp_unslash( $_POST['site_body_size'] ?? '16px' ) );
		$design['themeStyle']['body']['lineHeight'] = sanitize_text_field( wp_unslash( $_POST['site_body_line_height'] ?? '1.6' ) );

		$color_inputs = array(
			'primary'    => sanitize_text_field( wp_unslash( $_POST['site_color_primary'] ?? '#4f46e5' ) ),
			'text'       => sanitize_text_field( wp_unslash( $_POST['site_color_text'] ?? '#0f172a' ) ),
			'background' => sanitize_text_field( wp_unslash( $_POST['site_color_background'] ?? '#ffffff' ) ),
		);
		foreach ( $design['colors'] as &$color ) {
			if ( isset( $color_inputs[ $color['key'] ] ) ) {
				$color['value'] = $color_inputs[ $color['key'] ];
			}
		}
		unset( $color );

		$old_widths = velocita_get_breakpoint_widths();
		$clean = velocita_builder_sanitize_design_system( $design, $current );
		update_option( 'velocita_design_system', wp_json_encode( $clean ), false );

		if ( ! empty( $logo_id ) && wp_attachment_is_image( $logo_id ) ) {
			set_theme_mod( 'custom_logo', $logo_id );
		} else {
			remove_theme_mod( 'custom_logo' );
		}
		if ( ! empty( $favicon_id ) && wp_attachment_is_image( $favicon_id ) ) {
			update_option( 'site_icon', $favicon_id );
		} else {
			delete_option( 'site_icon' );
		}

		$breakpoints = velocita_get_breakpoints();
		foreach ( $breakpoints as &$breakpoint ) {
			if ( 'tablet' === $breakpoint['name'] ) {
				$breakpoint['width'] = intval( $clean['site']['tabletBreakpoint'] );
			}
			if ( 'mobile' === $breakpoint['name'] ) {
				$breakpoint['width'] = intval( $clean['site']['mobileBreakpoint'] );
			}
		}
		unset( $breakpoint );
		update_option( 'velocita_breakpoints', wp_json_encode( $breakpoints ), false );

		if ( $old_widths !== velocita_get_breakpoint_widths() ) {
			velocita_builder_regenerate_all_css();
		}

		velocita_builder_log_audit( 'save_site_settings', 0, 'Ajustes del sitio' );
		$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Ajustes del sitio guardados y CSS global actualizado.</p></div>';
	}

	$design = velocita_builder_get_design_system();
	$body_font = $design['fonts']['body'] ?? 'system';
	$primary = velocita_builder_site_color_value( $design, 'primary', '#4f46e5' );
	$text = velocita_builder_site_color_value( $design, 'text', '#0f172a' );
	$background = velocita_builder_site_color_value( $design, 'background', '#ffffff' );
	$logo_url = $design['site']['logoUrl'] ?? '';
	$favicon_url = $design['site']['faviconUrl'] ?? '';
	$maintenance = isset( $design['site']['maintenance'] ) && is_array( $design['site']['maintenance'] )
		? $design['site']['maintenance']
		: array( 'enabled' => false, 'mode' => 'maintenance', 'pageId' => 0, 'excludeAdmins' => true );
	$cookie = isset( $design['site']['cookieConsent'] ) && is_array( $design['site']['cookieConsent'] )
		? $design['site']['cookieConsent']
		: velocita_builder_design_system_defaults()['site']['cookieConsent'];
	$maintenance_pages = get_posts( array(
		'post_type'      => 'page',
		'post_status'    => 'publish',
		'posts_per_page' => 200,
		'orderby'        => 'title',
		'order'          => 'ASC',
	) );

	wp_enqueue_media();
	?>
	<main class="wrap velocita-admin">
		<header class="vb-page-header">
			<span class="vb-eyebrow">Velocita Builder</span>
			<h1>Ajustes del sitio</h1>
			<p class="vb-page-desc">Una sola pantalla alimenta el CSS global: identidad, tipografía base, colores, breakpoints y CSS personalizado.</p>
		</header>
		<?php echo $notice; ?>
		<form method="post">
			<?php wp_nonce_field( 'velocita_site_settings_nonce' ); ?>
			<input type="hidden" name="velocita_site_settings" value="1" />
			<div class="vb-card">
				<div class="vb-card-header">
					<h2>Identidad y tipografía</h2>
					<p>Logo, favicon, ancho de contenido, fuente base y breakpoints del tema.</p>
				</div>
				<div class="vb-card-body">
					<table class="form-table" role="presentation">
				<tr>
					<th scope="row">Logo del sitio</th>
					<td>
						<input type="hidden" id="velocita-logo-id" name="site_logo_id" value="<?php echo esc_attr( $design['site']['logoId'] ); ?>" />
						<button type="button" class="button" data-vb-media="logo">Seleccionar logo</button>
						<button type="button" class="button-link button-link-delete" data-vb-clear="logo">Quitar</button>
						<div><img id="velocita-logo-preview" class="vb-media-preview" src="<?php echo esc_url( $logo_url ); ?>" alt=""<?php echo $logo_url ? '' : ' style="display:none"'; ?> /></div>
					</td>
				</tr>
				<tr>
					<th scope="row">Favicon</th>
					<td>
						<input type="hidden" id="velocita-favicon-id" name="site_favicon_id" value="<?php echo esc_attr( $design['site']['faviconId'] ); ?>" />
						<button type="button" class="button" data-vb-media="favicon">Seleccionar favicon</button>
						<button type="button" class="button-link button-link-delete" data-vb-clear="favicon">Quitar</button>
						<div><img id="velocita-favicon-preview" class="vb-media-preview is-favicon" src="<?php echo esc_url( $favicon_url ); ?>" alt=""<?php echo $favicon_url ? '' : ' style="display:none"'; ?> /></div>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="site-content-width">Ancho de contenido</label></th>
					<td><input id="site-content-width" type="text" name="site_content_width" class="regular-text" value="<?php echo esc_attr( $design['site']['contentWidth'] ); ?>" placeholder="1200px" /></td>
				</tr>
				<tr>
					<th scope="row"><label for="site-body-font">Fuente base</label></th>
					<td>
						<select id="site-body-font" name="site_body_font">
							<?php foreach ( $design['fontOptions'] as $font ) : ?>
								<option value="<?php echo esc_attr( $font['key'] ); ?>" <?php selected( $body_font, $font['key'] ); ?>><?php echo esc_html( $font['label'] ); ?></option>
							<?php endforeach; ?>
						</select>
					</td>
				</tr>
				<tr>
					<th scope="row">Tamaño y línea base</th>
					<td>
						<input type="text" name="site_body_size" value="<?php echo esc_attr( $design['themeStyle']['body']['fontSize'] ); ?>" class="small-text" aria-label="Tamaño de fuente base" />
						<input type="text" name="site_body_line_height" value="<?php echo esc_attr( $design['themeStyle']['body']['lineHeight'] ); ?>" class="small-text" aria-label="Altura de línea base" />
						<p class="description">Tamaño (16px) y altura de línea (1.6).</p>
					</td>
				</tr>
				<tr>
					<th scope="row">Colores base</th>
					<td>
						<label class="vb-inline-field">Primario <input type="color" name="site_color_primary" value="<?php echo esc_attr( $primary ); ?>" /></label>
						<label class="vb-inline-field">Texto <input type="color" name="site_color_text" value="<?php echo esc_attr( $text ); ?>" /></label>
						<label class="vb-inline-field">Fondo <input type="color" name="site_color_background" value="<?php echo esc_attr( $background ); ?>" /></label>
					</td>
				</tr>
				<tr>
					<th scope="row">Breakpoints</th>
					<td>
						<label class="vb-inline-field">Tablet <input type="number" min="240" max="2000" name="site_tablet_bp" value="<?php echo esc_attr( $design['site']['tabletBreakpoint'] ); ?>" class="small-text" /> px</label>
						<label class="vb-inline-field">Móvil <input type="number" min="240" max="2000" name="site_mobile_bp" value="<?php echo esc_attr( $design['site']['mobileBreakpoint'] ); ?>" class="small-text" /> px</label>
						<p class="description">Se sincronizan con la opción de Breakpoints y el CSS generado.</p>
					</td>
					</tr>
					</table>
				</div>
			</div>

			<div class="vb-card">
				<div class="vb-card-header">
					<h2>Código global y transiciones</h2>
					<p>CSS y JavaScript que se inyectan en el frontend, más las transiciones entre páginas.</p>
				</div>
				<div class="vb-card-body">
					<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="site-global-css">CSS global</label></th>
					<td>
						<textarea id="site-global-css" name="site_global_css" rows="12" class="large-text code" spellcheck="false" placeholder=":root { --mi-token: #4f46e5; }"><?php echo esc_textarea( $design['site']['globalCss'] ); ?></textarea>
						<p class="description">Se inyecta al final del CSS base del editor y del frontend. No incluyas etiquetas &lt;style&gt;.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="site-global-js-head">JavaScript global en &lt;head&gt;</label></th>
					<td>
						<textarea id="site-global-js-head" name="site_global_js_head" rows="8" class="large-text code" spellcheck="false" placeholder="window.miConfig = { modo: 'produccion' };"><?php echo esc_textarea( $design['site']['globalJsHead'] ?? '' ); ?></textarea>
						<p class="description">Se imprime dentro de una etiqueta &lt;script&gt; en el &lt;head&gt; del frontend. No incluyas etiquetas &lt;script&gt;.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="site-global-js-body">JavaScript global antes de &lt;/body&gt;</label></th>
					<td>
						<textarea id="site-global-js-body" name="site_global_js_body" rows="8" class="large-text code" spellcheck="false" placeholder="document.addEventListener('DOMContentLoaded', function () { /* ... */ });"><?php echo esc_textarea( $design['site']['globalJsBody'] ?? '' ); ?></textarea>
						<p class="description">Se imprime antes de &lt;/body&gt;. Solo los usuarios con permiso de edición de tema pueden modificarlo; se ejecuta para todos los visitantes.</p>
					</td>
				</tr>
				<?php $transition = isset( $design['site']['pageTransition'] ) ? $design['site']['pageTransition'] : array( 'enabled' => false, 'style' => 'fade', 'duration' => 500, 'entry' => true, 'exit' => true ); ?>
				<tr>
					<th scope="row">Transiciones de página</th>
					<td>
						<p><label class="vb-check"><input type="checkbox" name="site_transition_enabled" value="1" <?php checked( ! empty( $transition['enabled'] ) ); ?> /> Activar transiciones entre páginas</label></p>
						<p>
							<label class="vb-inline-field">Estilo
								<select name="site_transition_style">
									<?php foreach ( array( 'fade' => 'Fundido', 'slide' => 'Deslizar', 'scale' => 'Escalar', 'blur' => 'Desenfoque', 'wipe' => 'Barrido' ) as $style_value => $style_label ) : ?>
										<option value="<?php echo esc_attr( $style_value ); ?>" <?php selected( $transition['style'] ?? 'fade', $style_value ); ?>><?php echo esc_html( $style_label ); ?></option>
									<?php endforeach; ?>
								</select>
							</label>
							<label class="vb-inline-field">Duración
								<input type="number" min="100" max="3000" step="50" name="site_transition_duration" value="<?php echo esc_attr( $transition['duration'] ?? 500 ); ?>" class="small-text" /> ms
							</label>
						</p>
						<p>
							<label class="vb-check"><input type="checkbox" name="site_transition_entry" value="1" <?php checked( ! isset( $transition['entry'] ) || ! empty( $transition['entry'] ) ); ?> /> Entrada</label>
							<label class="vb-check"><input type="checkbox" name="site_transition_exit" value="1" <?php checked( ! isset( $transition['exit'] ) || ! empty( $transition['exit'] ) ); ?> /> Salida</label>
						</p>
						<p class="description">Se aplica al navegar entre páginas del sitio. Respeta la preferencia de movimiento reducido del usuario.</p>
					</td>
					</tr>
					</table>
				</div>
			</div>

			<div class="vb-card">
				<div class="vb-card-header">
					<h2>Mantenimiento y cookies</h2>
					<p>Modo mantenimiento o próximamente y banner de consentimiento de cookies.</p>
				</div>
				<div class="vb-card-body">
					<table class="form-table" role="presentation">
				<tr>
					<th scope="row">Mantenimiento / Próximamente</th>
					<td>
						<p><label class="vb-check"><input type="checkbox" name="site_maintenance_enabled" value="1" <?php checked( ! empty( $maintenance['enabled'] ) ); ?> /> Activar página de mantenimiento o próximamente</label></p>
						<p>
							<label class="vb-inline-field">Modo
								<select name="site_maintenance_mode">
									<option value="maintenance" <?php selected( $maintenance['mode'] ?? 'maintenance', 'maintenance' ); ?>>Mantenimiento (503)</option>
									<option value="coming_soon" <?php selected( $maintenance['mode'] ?? 'maintenance', 'coming_soon' ); ?>>Próximamente (200)</option>
								</select>
							</label>
							<label class="vb-inline-field">Página
								<select name="site_maintenance_page">
									<option value="0">Contenido por defecto</option>
									<?php foreach ( $maintenance_pages as $maintenance_page ) : ?>
										<option value="<?php echo esc_attr( $maintenance_page->ID ); ?>" <?php selected( (int) ( $maintenance['pageId'] ?? 0 ), (int) $maintenance_page->ID ); ?>><?php echo esc_html( get_the_title( $maintenance_page ) ); ?></option>
									<?php endforeach; ?>
								</select>
							</label>
						</p>
						<p><label class="vb-check"><input type="checkbox" name="site_maintenance_exclude_admins" value="1" <?php checked( ! isset( $maintenance['excludeAdmins'] ) || ! empty( $maintenance['excludeAdmins'] ) ); ?> /> Excluir administradores</label></p>
						<p class="description">Los visitantes verán la página seleccionada. Los administradores seguirán viendo el sitio normal si la exclusión está activa.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">Cookies</th>
					<td>
						<p><label class="vb-check"><input type="checkbox" name="site_cookie_enabled" value="1" <?php checked( ! empty( $cookie['enabled'] ) ); ?> /> Activar banner de consentimiento</label></p>
						<div class="vb-field">
							<label class="vb-label" for="site-cookie-message">Mensaje</label>
							<textarea id="site-cookie-message" name="site_cookie_message" rows="3" class="large-text" maxlength="300"><?php echo esc_textarea( $cookie['message'] ); ?></textarea>
						</div>
						<div class="vb-grid">
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-accept">Botón aceptar</label>
								<input id="site-cookie-accept" type="text" name="site_cookie_accept" value="<?php echo esc_attr( $cookie['acceptLabel'] ); ?>" maxlength="60" class="regular-text" />
							</div>
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-reject">Botón rechazar</label>
								<input id="site-cookie-reject" type="text" name="site_cookie_reject" value="<?php echo esc_attr( $cookie['rejectLabel'] ); ?>" maxlength="60" class="regular-text" />
							</div>
						</div>
						<div class="vb-grid">
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-policy-label">Texto del enlace</label>
								<input id="site-cookie-policy-label" type="text" name="site_cookie_policy_label" value="<?php echo esc_attr( $cookie['policyLabel'] ); ?>" maxlength="80" class="regular-text" />
							</div>
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-policy-url">URL de la política</label>
								<input id="site-cookie-policy-url" type="text" name="site_cookie_policy_url" value="<?php echo esc_attr( $cookie['policyUrl'] ); ?>" class="regular-text" placeholder="/politica-de-cookies" />
							</div>
						</div>
						<p>
							<label class="vb-inline-field">Posición
								<select name="site_cookie_position">
									<option value="bottom" <?php selected( $cookie['position'] ?? 'bottom', 'bottom' ); ?>>Abajo</option>
									<option value="top" <?php selected( $cookie['position'] ?? 'bottom', 'top' ); ?>>Arriba</option>
								</select>
							</label>
							<label class="vb-inline-field">Duración <input type="number" min="30" max="365" name="site_cookie_expiry" value="<?php echo esc_attr( $cookie['expiryDays'] ?? 180 ); ?>" class="small-text" /> días</label>
						</p>
						<p>
							<label class="vb-check"><input type="checkbox" name="site_cookie_analytics" value="1" <?php checked( ! empty( $cookie['categories']['analytics'] ) ); ?> /> Analítica</label>
							<label class="vb-check"><input type="checkbox" name="site_cookie_marketing" value="1" <?php checked( ! empty( $cookie['categories']['marketing'] ) ); ?> /> Marketing</label>
						</p>
						<p class="description">
							Guarda la elección en la cookie <code>velocita_consent</code> (path=/, SameSite=Lax). Solo activa scripts con <code>type="text/plain"</code> y <code>data-vb-consent</code>; no es un CMP certificado ni bloquea scripts no marcados. URL http(s) o ruta del sitio; vacía oculta el enlace.
						</p>
					</td>
				</tr>
					</table>
				</div>
			</div>

			<div class="vb-actions">
				<?php submit_button( 'Guardar ajustes del sitio', 'primary', 'submit', false ); ?>
			</div>
		</form>
	</main>
	<script>
	(function(){
		function pick(kind){
			var frame = wp.media({ title: 'Seleccionar ' + kind, button: { text: 'Usar imagen' }, multiple: false });
			frame.on('select', function(){
				var attachment = frame.state().get('selection').first().toJSON();
				var input = document.getElementById(kind === 'logo' ? 'velocita-logo-id' : 'velocita-favicon-id');
				var preview = document.getElementById(kind === 'logo' ? 'velocita-logo-preview' : 'velocita-favicon-preview');
				input.value = attachment.id;
				preview.src = attachment.url;
				preview.style.display = 'block';
			});
			frame.open();
		}
		document.querySelectorAll('[data-vb-media]').forEach(function(button){
			button.addEventListener('click', function(){ pick(button.getAttribute('data-vb-media')); });
		});
		document.querySelectorAll('[data-vb-clear]').forEach(function(button){
			button.addEventListener('click', function(){
				var kind = button.getAttribute('data-vb-clear');
				document.getElementById(kind === 'logo' ? 'velocita-logo-id' : 'velocita-favicon-id').value = '';
				var preview = document.getElementById(kind === 'logo' ? 'velocita-logo-preview' : 'velocita-favicon-preview');
				preview.src = '';
				preview.style.display = 'none';
			});
		});
	})();
	</script>
	<?php
}
