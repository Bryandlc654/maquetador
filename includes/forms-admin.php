<?php
/**
 * Velocita Builder - forms-admin
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   P0-08 FORM SUBMISSIONS ADMIN
   ========================================================================== */

function velocita_builder_submissions_menu() {
	add_submenu_page(
		'velocita-builder',
		'Envios de formularios',
		'Formularios',
		'manage_options',
		'velocita-form-submissions',
		'velocita_builder_render_submissions_page'
	);
}
add_action( 'admin_menu', 'velocita_builder_submissions_menu', 24 );

function velocita_builder_render_submissions_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	global $wpdb;
	$table = velocita_builder_submissions_table();
	$rows  = $wpdb->get_results( "SELECT * FROM {$table} ORDER BY id DESC LIMIT 200" );

	echo '<div class="wrap"><h1>Envios de formularios</h1>';
	echo '<p>Registro de los ultimos 200 envios. Los datos se guardan en la base de datos de WordPress.</p>';
	if ( empty( $rows ) ) {
		echo '<div class="notice notice-info"><p>Aun no hay envios registrados.</p></div></div>';
		return;
	}

	echo '<style>
		.vb-sub-table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e2e8f0}
		.vb-sub-table th,.vb-sub-table td{padding:10px 12px;text-align:left;border-bottom:1px solid #f1f5f9;font-size:13px;vertical-align:top}
		.vb-sub-table th{background:#f8fafc;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
		.vb-sub-table details summary{cursor:pointer;color:#4f46e5;font-weight:600}
		.vb-sub-values{margin:8px 0 0;display:grid;grid-template-columns:220px 1fr;gap:4px 12px;font-size:12px}
		.vb-sub-values dt{color:#64748b;font-weight:600}
		.vb-sub-values dd{margin:0;color:#0f172a}
		.vb-sub-files a{color:#4f46e5;word-break:break-all}
	</style>';
	echo '<table class="vb-sub-table"><thead><tr><th>#</th><th>Formulario</th><th>Pagina</th><th>Email</th><th>Fecha</th><th>Detalle</th></tr></thead><tbody>';
	foreach ( $rows as $row ) {
		$data = json_decode( $row->data, true );
		$values = isset( $data['values'] ) && is_array( $data['values'] ) ? $data['values'] : array();
		$files  = json_decode( $row->files, true );
		echo '<tr>';
		echo '<td>' . intval( $row->id ) . '</td>';
		echo '<td>' . esc_html( $row->form_name ? $row->form_name : $row->form_id ) . '</td>';
		echo '<td>' . ( $row->post_id ? '<a href="' . esc_url( get_edit_post_link( $row->post_id ) ) . '">#' . intval( $row->post_id ) . '</a>' : '-' ) . '</td>';
		echo '<td>' . esc_html( $row->email ) . '</td>';
		echo '<td>' . esc_html( $row->created_at ) . '</td>';
		echo '<td><details><summary>Ver datos</summary><dl class="vb-sub-values">';
		foreach ( $values as $label => $value ) {
			echo '<dt>' . esc_html( $label ) . '</dt><dd>' . nl2br( esc_html( $value ) ) . '</dd>';
		}
		if ( is_array( $files ) ) {
			foreach ( $files as $file_name => $file ) {
				if ( is_array( $file ) ) {
					// Archivo privado: descarga protegida (permiso + nonce).
					$dl = wp_nonce_url( admin_url( 'admin-post.php?action=velocita_submission_file&sub=' . intval( $row->id ) . '&field=' . rawurlencode( $file_name ) ), 'velocita_submission_file_' . intval( $row->id ) . '_' . $file_name );
					echo '<dt>Archivo (' . esc_html( $file_name ) . ')</dt><dd class="vb-sub-files"><a href="' . esc_url( $dl ) . '">' . esc_html( $file['name'] ?? 'Descargar' ) . '</a></dd>';
				} else {
					// Envios antiguos: URL publica en uploads.
					echo '<dt>Archivo (' . esc_html( $file_name ) . ')</dt><dd class="vb-sub-files"><a href="' . esc_url( $file ) . '" target="_blank" rel="noopener">' . esc_html( $file ) . '</a> <em>(publico)</em></dd>';
				}
			}
		}
		echo '</dl><p style="margin:8px 0 0;font-size:11px;color:#94a3b8">IP: ' . esc_html( $row->ip ) . ' · ' . esc_html( $row->user_agent ) . '</p></details></td>';
		echo '</tr>';
	}
	echo '</tbody></table></div>';
}

function velocita_builder_crm_settings_menu() {	add_submenu_page(
		'velocita-builder',
		'Integraciones CRM',
		'Integraciones CRM',
		'manage_options',
		'velocita-crm-settings',
		'velocita_builder_crm_settings_page'
	);
}
add_action( 'admin_menu', 'velocita_builder_crm_settings_menu', 25 );

function velocita_builder_crm_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) return;

	if ( isset( $_POST['velocita_save_crm'] ) && check_admin_referer( 'velocita_crm_settings_nonce' ) ) {
		update_option( 'velocita_mailchimp_api_key', sanitize_text_field( $_POST['velocita_mailchimp_api_key'] ) );
		update_option( 'velocita_convertkit_api_key', sanitize_text_field( $_POST['velocita_convertkit_api_key'] ) );
		update_option( 'velocita_ac_api_url', esc_url_raw( $_POST['velocita_ac_api_url'] ) );
		update_option( 'velocita_ac_api_key', sanitize_text_field( $_POST['velocita_ac_api_key'] ) );
		update_option( 'velocita_brevo_api_key', sanitize_text_field( $_POST['velocita_brevo_api_key'] ) );
		update_option( 'velocita_recaptcha_site_key', sanitize_text_field( wp_unslash( $_POST['velocita_recaptcha_site_key'] ?? '' ) ) );
		update_option( 'velocita_recaptcha_secret_key', sanitize_text_field( wp_unslash( $_POST['velocita_recaptcha_secret_key'] ?? '' ) ) );
		echo '<div class="notice notice-success is-dismissible"><p>Claves API de CRM guardadas correctamente.</p></div>';
	}

	$mc_key    = get_option( 'velocita_mailchimp_api_key', '' );
	$ck_key    = get_option( 'velocita_convertkit_api_key', '' );
	$ac_url    = get_option( 'velocita_ac_api_url', '' );
	$ac_key    = get_option( 'velocita_ac_api_key', '' );
	$brevo_key = get_option( 'velocita_brevo_api_key', '' );
	$rc_site   = get_option( 'velocita_recaptcha_site_key', '' );
	$rc_secret = get_option( 'velocita_recaptcha_secret_key', '' );

	echo '<div class="wrap">';
	echo '<h1>Integraciones CRM & Email Marketing</h1>';
	echo '<form method="post" action="">';
	wp_nonce_field( 'velocita_crm_settings_nonce' );
	echo '<table class="form-table">';
	echo '<tr><th><label>Mailchimp API Key</label></th><td><input type="text" name="velocita_mailchimp_api_key" value="' . esc_attr( $mc_key ) . '" class="regular-text"></td></tr>';
	echo '<tr><th><label>ConvertKit API Key</label></th><td><input type="text" name="velocita_convertkit_api_key" value="' . esc_attr( $ck_key ) . '" class="regular-text"></td></tr>';
	echo '<tr><th><label>ActiveCampaign API URL</label></th><td><input type="url" name="velocita_ac_api_url" value="' . esc_attr( $ac_url ) . '" class="regular-text" placeholder="https://cuenta.api-us1.com"></td></tr>';
	echo '<tr><th><label>ActiveCampaign API Key</label></th><td><input type="text" name="velocita_ac_api_key" value="' . esc_attr( $ac_key ) . '" class="regular-text"></td></tr>';
	echo '<tr><th><label>Brevo (Sendinblue) API Key</label></th><td><input type="text" name="velocita_brevo_api_key" value="' . esc_attr( $brevo_key ) . '" class="regular-text"></td></tr>';
	echo '<tr><th><label>reCAPTCHA v3 Site Key</label></th><td><input type="text" name="velocita_recaptcha_site_key" value="' . esc_attr( $rc_site ) . '" class="regular-text" placeholder="6Le..."><p class="description">Se usa en los formularios con reCAPTCHA activado.</p></td></tr>';
	echo '<tr><th><label>reCAPTCHA v3 Secret Key</label></th><td><input type="text" name="velocita_recaptcha_secret_key" value="' . esc_attr( $rc_secret ) . '" class="regular-text" placeholder="6Le..."><p class="description">Verificacion server-side en cada envio.</p></td></tr>';
	echo '</table>';
	echo '<p class="submit"><input type="submit" name="velocita_save_crm" class="button button-primary" value="Guardar Ajustes CRM"></p>';
	echo '</form></div>';
}
function velocita_builder_get_template_elements( $post_id ) {
	$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $elements_json ) ) {
		return array();
	}
	return velocita_builder_decode_json_value( $elements_json );
}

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
		$canvas = VELOCITA_BUILDER_DIR . 'template-velocita.php';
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
		$full = VELOCITA_BUILDER_DIR . 'template-velocita-page-full.php';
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
		$wrapper = VELOCITA_BUILDER_DIR . 'template-velocita-full.php';
		if ( file_exists( $wrapper ) ) {
			return $wrapper;
		}
	}

	if ( $content_template ) {
		$tp = VELOCITA_BUILDER_DIR . 'template-velocita.php';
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
 * Renderiza la cabecera de plantilla Velocita (usado en template-velocita-full.php).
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
 * Renderiza el pie de pagina de plantilla Velocita (usado en template-velocita-full.php).
 */
function velocita_builder_render_template_footer() {
	if ( ! isset( $GLOBALS['velocita_footer_data'] ) ) { return; }
	$data = $GLOBALS['velocita_footer_data'];
	if ( empty( $data['elements'] ) ) { return; }
	echo '<footer id="velocita-footer-template" class="velocita-template">';
	echo velocita_builder_render_elements( $data['elements'], $data['post']->ID );
	echo '</footer>';
}


