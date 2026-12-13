<?php
/**
 * Velocity Builder - admin/site-settings
 *
 * Ajustes del sitio (identidad, codigo global, mantenimiento...).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_site_settings_menu() {
	add_submenu_page(
		'velocity-builder',
		__( 'Ajustes del sitio', 'velocity-builder' ),
		__( 'Ajustes del sitio', 'velocity-builder' ),
		'manage_options',
		'velocity-site-settings',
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
	$maintenance_pages_limit = max( 1, min( 1000, (int) apply_filters( 'velocita_builder_site_settings_pages_limit', 200 ) ) );
	$maintenance_pages = get_posts( array(
		'post_type'      => 'page',
		'post_status'    => 'publish',
		'posts_per_page' => $maintenance_pages_limit,
		'orderby'        => 'title',
		'order'          => 'ASC',
		'no_found_rows'  => true,
	) );
	$maintenance_pages_total = wp_count_posts( 'page' );
	$maintenance_pages_total = isset( $maintenance_pages_total->publish ) ? (int) $maintenance_pages_total->publish : 0;
	// La pagina ya seleccionada debe seguir apareciendo aunque quede fuera del
	// limite visible del desplegable.
	$maintenance_selected_id = (int) ( $maintenance['pageId'] ?? 0 );
	if ( $maintenance_selected_id > 0 ) {
		$selected_ids = wp_list_pluck( $maintenance_pages, 'ID' );
		if ( ! in_array( $maintenance_selected_id, array_map( 'intval', $selected_ids ), true ) ) {
			$selected_page = get_post( $maintenance_selected_id );
			if ( $selected_page instanceof WP_Post && 'page' === $selected_page->post_type ) {
				array_unshift( $maintenance_pages, $selected_page );
			}
		}
	}

	wp_enqueue_media();
	?>
	<main class="wrap velocita-admin">
		<header class="vb-page-header">
			<span class="vb-eyebrow">Velocity Builder</span>
			<h1>Ajustes del sitio</h1>
			<p class="vb-page-desc">Una sola pantalla alimenta el CSS global: identidad, tipografía base, colores, breakpoints y CSS personalizado.</p>
		</header>
		<?php echo $notice; ?>
		<form method="post">
			<?php wp_nonce_field( 'velocita_site_settings_nonce' ); ?>
			<input type="hidden" name="velocita_site_settings" value="1" />
			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-format-image" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Identidad</h2>
						<p>Logo, favicon y ancho del contenido principal.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-form-grid">
						<div class="vb-field">
							<label class="vb-label">Logo del sitio</label>
							<input type="hidden" id="velocita-logo-id" name="site_logo_id" value="<?php echo esc_attr( $design['site']['logoId'] ); ?>" />
							<div class="vb-media-row">
								<button type="button" class="button" data-vb-media="logo">Seleccionar logo</button>
								<button type="button" class="button vb-btn-ghost" data-vb-clear="logo">Quitar</button>
							</div>
							<img id="velocita-logo-preview" class="vb-media-preview" src="<?php echo esc_url( $logo_url ); ?>" alt=""<?php echo $logo_url ? '' : ' style="display:none"'; ?> />
						</div>
						<div class="vb-field">
							<label class="vb-label">Favicon</label>
							<input type="hidden" id="velocita-favicon-id" name="site_favicon_id" value="<?php echo esc_attr( $design['site']['faviconId'] ); ?>" />
							<div class="vb-media-row">
								<button type="button" class="button" data-vb-media="favicon">Seleccionar favicon</button>
								<button type="button" class="button vb-btn-ghost" data-vb-clear="favicon">Quitar</button>
							</div>
							<img id="velocita-favicon-preview" class="vb-media-preview is-favicon" src="<?php echo esc_url( $favicon_url ); ?>" alt=""<?php echo $favicon_url ? '' : ' style="display:none"'; ?> />
						</div>
					</div>
					<div class="vb-form-grid">
						<div class="vb-field">
							<label class="vb-label" for="site-content-width">Ancho de contenido</label>
							<input id="site-content-width" type="text" name="site_content_width" class="regular-text" value="<?php echo esc_attr( $design['site']['contentWidth'] ); ?>" placeholder="1200px" />
							<p class="vb-help">Ancho máximo del contenido en el frontend.</p>
						</div>
					</div>
				</div>
			</div>

			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-editor-textcolor" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Tipografía</h2>
						<p>Fuente base, tamaño y altura de línea del tema.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-form-grid">
						<div class="vb-field">
							<label class="vb-label" for="site-body-font">Fuente base</label>
							<select id="site-body-font" name="site_body_font">
								<?php foreach ( $design['fontOptions'] as $font ) : ?>
									<option value="<?php echo esc_attr( $font['key'] ); ?>" <?php selected( $body_font, $font['key'] ); ?>><?php echo esc_html( $font['label'] ); ?></option>
								<?php endforeach; ?>
							</select>
						</div>
						<div class="vb-field">
							<label class="vb-label" for="site-body-size">Tamaño y línea base</label>
							<div class="vb-inline-fields">
								<label class="vb-inline-field" for="site-body-size">Tamaño
									<input id="site-body-size" type="text" name="site_body_size" value="<?php echo esc_attr( $design['themeStyle']['body']['fontSize'] ); ?>" class="small-text" aria-label="Tamaño de fuente base" />
								</label>
								<label class="vb-inline-field" for="site-body-line-height">Línea
									<input id="site-body-line-height" type="text" name="site_body_line_height" value="<?php echo esc_attr( $design['themeStyle']['body']['lineHeight'] ); ?>" class="small-text" aria-label="Altura de línea base" />
								</label>
							</div>
							<p class="vb-help">Ejemplo: 16px de tamaño y 1.6 de altura de línea.</p>
						</div>
					</div>
				</div>
			</div>

			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-art" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Colores</h2>
						<p>Paleta base que alimenta variables y componentes.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-swatches">
						<label class="vb-swatch" for="site-color-primary"><span>Primario</span><input id="site-color-primary" type="color" name="site_color_primary" value="<?php echo esc_attr( $primary ); ?>" /></label>
						<label class="vb-swatch" for="site-color-text"><span>Texto</span><input id="site-color-text" type="color" name="site_color_text" value="<?php echo esc_attr( $text ); ?>" /></label>
						<label class="vb-swatch" for="site-color-background"><span>Fondo</span><input id="site-color-background" type="color" name="site_color_background" value="<?php echo esc_attr( $background ); ?>" /></label>
					</div>
				</div>
			</div>

			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-desktop" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Breakpoints</h2>
						<p>Puntos de ruptura para tablet y móvil.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-form-grid">
						<div class="vb-field">
							<label class="vb-label" for="site-tablet-bp">Tablet</label>
							<div class="vb-input-unit">
								<input id="site-tablet-bp" type="number" min="240" max="2000" name="site_tablet_bp" value="<?php echo esc_attr( $design['site']['tabletBreakpoint'] ); ?>" class="small-text" />
								<span>px</span>
							</div>
						</div>
						<div class="vb-field">
							<label class="vb-label" for="site-mobile-bp">Móvil</label>
							<div class="vb-input-unit">
								<input id="site-mobile-bp" type="number" min="240" max="2000" name="site_mobile_bp" value="<?php echo esc_attr( $design['site']['mobileBreakpoint'] ); ?>" class="small-text" />
								<span>px</span>
							</div>
						</div>
					</div>
					<p class="vb-help">Se sincronizan con la opción de Breakpoints y el CSS generado.</p>
				</div>
			</div>

<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-editor-code" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Código global y transiciones</h2>
						<p>CSS y JavaScript que se inyectan en el frontend, más las transiciones entre páginas.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-field">
						<label class="vb-label" for="site-global-css">CSS global</label>
						<textarea id="site-global-css" name="site_global_css" rows="12" class="large-text code vb-code-area" spellcheck="false" placeholder=":root { --mi-token: #4f46e5; }"><?php echo esc_textarea( $design['site']['globalCss'] ); ?></textarea>
						<p class="vb-help">Se inyecta al final del CSS base del editor y del frontend. No incluyas etiquetas &lt;style&gt;.</p>
					</div>
					<div class="vb-form-grid">
						<div class="vb-field">
							<label class="vb-label" for="site-global-js-head">JavaScript global en &lt;head&gt;</label>
							<textarea id="site-global-js-head" name="site_global_js_head" rows="8" class="large-text code vb-code-area" spellcheck="false" placeholder="window.miConfig = { modo: 'produccion' };"><?php echo esc_textarea( $design['site']['globalJsHead'] ?? '' ); ?></textarea>
							<p class="vb-help">Se imprime dentro de una etiqueta &lt;script&gt; en el &lt;head&gt;. No incluyas etiquetas &lt;script&gt;.</p>
						</div>
						<div class="vb-field">
							<label class="vb-label" for="site-global-js-body">JavaScript global antes de &lt;/body&gt;</label>
							<textarea id="site-global-js-body" name="site_global_js_body" rows="8" class="large-text code vb-code-area" spellcheck="false" placeholder="document.addEventListener('DOMContentLoaded', function () { /* ... */ });"><?php echo esc_textarea( $design['site']['globalJsBody'] ?? '' ); ?></textarea>
							<p class="vb-help">Se imprime antes de &lt;/body&gt;. Solo los usuarios con permiso de edición de tema pueden modificarlo; se ejecuta para todos los visitantes.</p>
						</div>
					</div>

					<?php $transition = isset( $design['site']['pageTransition'] ) ? $design['site']['pageTransition'] : array( 'enabled' => false, 'style' => 'fade', 'duration' => 500, 'entry' => true, 'exit' => true ); ?>
					<fieldset class="vb-fieldset">
						<legend>Transiciones de página</legend>
						<label class="vb-switch">
							<input type="checkbox" name="site_transition_enabled" value="1" <?php checked( ! empty( $transition['enabled'] ) ); ?> />
							<span class="vb-switch-track" aria-hidden="true"></span>
							<span class="vb-switch-text">Activar transiciones entre páginas</span>
						</label>
						<div class="vb-form-grid">
							<div class="vb-field">
								<label class="vb-label" for="site-transition-style">Estilo</label>
								<select id="site-transition-style" name="site_transition_style">
									<?php foreach ( array( 'fade' => 'Fundido', 'slide' => 'Deslizar', 'scale' => 'Escalar', 'blur' => 'Desenfoque', 'wipe' => 'Barrido' ) as $style_value => $style_label ) : ?>
										<option value="<?php echo esc_attr( $style_value ); ?>" <?php selected( $transition['style'] ?? 'fade', $style_value ); ?>><?php echo esc_html( $style_label ); ?></option>
									<?php endforeach; ?>
								</select>
							</div>
							<div class="vb-field">
								<label class="vb-label" for="site-transition-duration">Duración</label>
								<div class="vb-input-unit">
									<input id="site-transition-duration" type="number" min="100" max="3000" step="50" name="site_transition_duration" value="<?php echo esc_attr( $transition['duration'] ?? 500 ); ?>" class="small-text" />
									<span>ms</span>
								</div>
							</div>
						</div>
						<div class="vb-check-row">
							<label class="vb-check"><input type="checkbox" name="site_transition_entry" value="1" <?php checked( ! isset( $transition['entry'] ) || ! empty( $transition['entry'] ) ); ?> /> Entrada</label>
							<label class="vb-check"><input type="checkbox" name="site_transition_exit" value="1" <?php checked( ! isset( $transition['exit'] ) || ! empty( $transition['exit'] ) ); ?> /> Salida</label>
						</div>
						<p class="vb-help">Se aplica al navegar entre páginas. Respeta la preferencia de movimiento reducido.</p>
					</fieldset>
				</div>
			</div>

			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-shield" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Mantenimiento y cookies</h2>
						<p>Modo mantenimiento o próximamente y banner de consentimiento.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<fieldset class="vb-fieldset">
						<legend>Mantenimiento / Próximamente</legend>
						<label class="vb-switch">
							<input type="checkbox" name="site_maintenance_enabled" value="1" <?php checked( ! empty( $maintenance['enabled'] ) ); ?> />
							<span class="vb-switch-track" aria-hidden="true"></span>
							<span class="vb-switch-text">Activar página de mantenimiento o próximamente</span>
						</label>
						<div class="vb-form-grid">
							<div class="vb-field">
								<label class="vb-label" for="site-maintenance-mode">Modo</label>
								<select id="site-maintenance-mode" name="site_maintenance_mode">
									<option value="maintenance" <?php selected( $maintenance['mode'] ?? 'maintenance', 'maintenance' ); ?>>Mantenimiento (503)</option>
									<option value="coming_soon" <?php selected( $maintenance['mode'] ?? 'maintenance', 'coming_soon' ); ?>>Próximamente (200)</option>
								</select>
							</div>
							<div class="vb-field">
								<label class="vb-label" for="site-maintenance-page">Página</label>
								<select id="site-maintenance-page" name="site_maintenance_page">
									<option value="0">Contenido por defecto</option>
									<?php foreach ( $maintenance_pages as $maintenance_page ) : ?>
										<option value="<?php echo esc_attr( $maintenance_page->ID ); ?>" <?php selected( (int) ( $maintenance['pageId'] ?? 0 ), (int) $maintenance_page->ID ); ?>><?php echo esc_html( get_the_title( $maintenance_page ) ); ?></option>
									<?php endforeach; ?>
								</select>
								<?php if ( $maintenance_pages_total > $maintenance_pages_limit ) : ?>
									<p class="vb-help">Mostrando <?php echo esc_html( $maintenance_pages_limit ); ?> de <?php echo esc_html( $maintenance_pages_total ); ?> páginas publicadas. El filtro <code>velocita_builder_site_settings_pages_limit</code> permite ampliar el listado.</p>
								<?php endif; ?>
							</div>
						</div>
						<label class="vb-switch">
							<input type="checkbox" name="site_maintenance_exclude_admins" value="1" <?php checked( ! isset( $maintenance['excludeAdmins'] ) || ! empty( $maintenance['excludeAdmins'] ) ); ?> />
							<span class="vb-switch-track" aria-hidden="true"></span>
							<span class="vb-switch-text">Excluir administradores</span>
						</label>
						<p class="vb-help">Los visitantes verán la página seleccionada. Los administradores seguirán viendo el sitio normal si la exclusión está activa.</p>
					</fieldset>

					<fieldset class="vb-fieldset">
						<legend>Cookies</legend>
						<label class="vb-switch">
							<input type="checkbox" name="site_cookie_enabled" value="1" <?php checked( ! empty( $cookie['enabled'] ) ); ?> />
							<span class="vb-switch-track" aria-hidden="true"></span>
							<span class="vb-switch-text">Activar banner de consentimiento</span>
						</label>
						<div class="vb-field">
							<label class="vb-label" for="site-cookie-message">Mensaje</label>
							<textarea id="site-cookie-message" name="site_cookie_message" rows="3" class="large-text" maxlength="300"><?php echo esc_textarea( $cookie['message'] ); ?></textarea>
						</div>
						<div class="vb-form-grid">
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-accept">Botón aceptar</label>
								<input id="site-cookie-accept" type="text" name="site_cookie_accept" value="<?php echo esc_attr( $cookie['acceptLabel'] ); ?>" maxlength="60" class="regular-text" />
							</div>
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-reject">Botón rechazar</label>
								<input id="site-cookie-reject" type="text" name="site_cookie_reject" value="<?php echo esc_attr( $cookie['rejectLabel'] ); ?>" maxlength="60" class="regular-text" />
							</div>
						</div>
						<div class="vb-form-grid">
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-policy-label">Texto del enlace</label>
								<input id="site-cookie-policy-label" type="text" name="site_cookie_policy_label" value="<?php echo esc_attr( $cookie['policyLabel'] ); ?>" maxlength="80" class="regular-text" />
							</div>
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-policy-url">URL de la política</label>
								<input id="site-cookie-policy-url" type="text" name="site_cookie_policy_url" value="<?php echo esc_attr( $cookie['policyUrl'] ); ?>" class="regular-text" placeholder="/politica-de-cookies" />
							</div>
						</div>
						<div class="vb-form-grid">
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-position">Posición</label>
								<select id="site-cookie-position" name="site_cookie_position">
									<option value="bottom" <?php selected( $cookie['position'] ?? 'bottom', 'bottom' ); ?>>Abajo</option>
									<option value="top" <?php selected( $cookie['position'] ?? 'bottom', 'top' ); ?>>Arriba</option>
								</select>
							</div>
							<div class="vb-field">
								<label class="vb-label" for="site-cookie-expiry">Duración</label>
								<div class="vb-input-unit">
									<input id="site-cookie-expiry" type="number" min="30" max="365" name="site_cookie_expiry" value="<?php echo esc_attr( $cookie['expiryDays'] ?? 180 ); ?>" class="small-text" />
									<span>días</span>
								</div>
							</div>
						</div>
						<div class="vb-check-row">
							<label class="vb-check"><input type="checkbox" name="site_cookie_analytics" value="1" <?php checked( ! empty( $cookie['categories']['analytics'] ) ); ?> /> Analítica</label>
							<label class="vb-check"><input type="checkbox" name="site_cookie_marketing" value="1" <?php checked( ! empty( $cookie['categories']['marketing'] ) ); ?> /> Marketing</label>
						</div>
						<p class="vb-help">Guarda la elección en la cookie <code>velocita_consent</code> (path=/, SameSite=Lax). Solo activa scripts con <code>type="text/plain"</code> y <code>data-vb-consent</code>; no es un CMP certificado ni bloquea scripts no marcados.</p>
					</fieldset>
				</div>
			</div>



			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-performance" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>CSS cacheado</h2>
						<p>Regenera por lotes el CSS de todas las páginas con elementos.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-media-row">
						<button type="button" class="button" id="velocita-regenerate-css"
							data-ajax-url="<?php echo esc_url( admin_url( 'admin-ajax.php' ) ); ?>"
							data-nonce="<?php echo esc_attr( wp_create_nonce( 'velocita_builder_action' ) ); ?>">Regenerar CSS</button>
					</div>
					<p class="vb-help">Se ejecuta en segundo plano: puedes seguir usando el sitio mientras avanza.</p>
					<p id="velocita-regenerate-css-status" class="vb-help" role="status" aria-live="polite"></p>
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

	// Regeneracion de CSS con progreso (endpoint de estado, sin bloquear).
	(function(){
		var button = document.getElementById('velocita-regenerate-css');
		var statusEl = document.getElementById('velocita-regenerate-css-status');
		if (!button || !statusEl) { return; }

		var ajaxUrl = button.getAttribute('data-ajax-url');
		var nonce = button.getAttribute('data-nonce');
		var timer = null;

		function setStatus(text){ statusEl.textContent = text; }

		function stop(){
			if (timer) { clearInterval(timer); timer = null; }
			button.disabled = false;
		}

		function render(job){
			if (!job) { return; }
			if (job.status === 'idle') {
				setStatus('');
				button.disabled = false;
				return;
			}
			var total = parseInt(job.total, 10) || 0;
			var processed = parseInt(job.processed, 10) || 0;
			var pct = (typeof job.progress !== 'undefined' && job.progress !== null)
				? (parseInt(job.progress, 10) || 0)
				: (total > 0 ? Math.min(100, Math.floor(processed / total * 100)) : 0);
			if (job.status === 'done') {
				setStatus('CSS regenerado: ' + total + ' de ' + total + ' (100 %).');
				stop();
				return;
			}
			button.disabled = true;
			if (!timer) { timer = setInterval(poll, 1500); }
			setStatus('Regenerando CSS… ' + processed + ' de ' + total + ' (' + pct + ' %).');
		}

		function poll(){
			var body = new FormData();
			body.append('action', 'velocita_regenerate_css_status');
			body.append('nonce', nonce);
			fetch(ajaxUrl, { method: 'POST', body: body, credentials: 'same-origin' })
				.then(function(response){ return response.json(); })
				.then(function(data){
					if (data && data.success && data.data && data.data.job) {
						render(data.data.job);
						if (data.data.job.status === 'done') { stop(); }
					} else {
						setStatus('No se pudo consultar el progreso.');
						stop();
					}
				})
				.catch(function(){ setStatus('No se pudo consultar el progreso.'); stop(); });
		}

		button.addEventListener('click', function(){
			button.disabled = true;
			setStatus('Preparando la regeneración…');
			var body = new FormData();
			body.append('action', 'velocita_regenerate_css');
			body.append('nonce', nonce);
			fetch(ajaxUrl, { method: 'POST', body: body, credentials: 'same-origin' })
				.then(function(response){ return response.json(); })
				.then(function(data){
					if (!data || !data.success || !data.data || !data.data.job) {
						setStatus('No se pudo iniciar la regeneración.');
						stop();
						return;
					}
					render(data.data.job);
					if (data.data.job.status === 'done') { stop(); return; }
					if (!timer) { timer = setInterval(poll, 1500); }
				})
				.catch(function(){ setStatus('Error al iniciar la regeneración.'); stop(); });
		});

		// Reflejar un job que ya estuviera en curso al abrir la pantalla.
		poll();
	})();
	</script>
	<?php
}
