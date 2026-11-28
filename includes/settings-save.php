<?php
/**
 * Velocita Builder - settings-save
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   CSS REGENERATION + SECURITY HARDENING
   ========================================================================== */

// AJAX: Regenerate all cached CSS files
function velocita_builder_ajax_regenerate_css() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'manage_options' ) ) { wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) ); }
	$upload_dir = wp_upload_dir();
	$css_dir = $upload_dir['basedir'] . '/velocita/css';
	$count = 0;
	if ( is_dir( $css_dir ) ) {
		$files = glob( $css_dir . '/post-*.css' );
		foreach ( $files as $file ) { @unlink( $file ); $count++; }
	}
	// Regenerate for all pages with Velocita elements
	$posts = get_posts( array( 'post_type' => array( 'page', 'post' ), 'posts_per_page' => -1, 'meta_key' => '_velocita_elements_json', 'post_status' => 'any' ) );
	$regen = 0;
	foreach ( $posts as $p ) {
		$elements_meta = get_post_meta( $p->ID, '_velocita_elements_json', true );
		if ( empty( $elements_meta ) ) continue;
		$elements = velocita_builder_decode_json_value( $elements_meta );
		if ( ! is_array( $elements ) ) continue;
		velocita_builder_save_css_file( $p->ID, $elements );
		$regen++;
	}
	wp_send_json_success( array( 'deleted' => $count, 'regenerated' => $regen ) );
}
add_action( 'wp_ajax_velocita_regenerate_css', 'velocita_builder_ajax_regenerate_css' );

/* ==========================================================================
   P0-03 DESIGN SYSTEM SAVE
   ========================================================================== */

function velocita_builder_ajax_save_design_system() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_design_system', 30, 60 );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para guardar el diseno global.' ) );
	}

	$raw = isset( $_POST['design_system'] ) ? wp_unslash( $_POST['design_system'] ) : '{}';
	$decoded = json_decode( $raw, true );
	if ( ! is_array( $decoded ) ) {
		wp_send_json_error( array( 'message' => 'El diseno global no es valido.' ) );
	}

	$current = velocita_builder_get_design_system();
	if ( ! velocita_builder_user_can( 'code' ) ) {
		// Un rol sin permiso de código no puede modificar CSS/JS global aunque
		// pueda editar el resto del sistema de diseño.
		if ( ! isset( $decoded['site'] ) || ! is_array( $decoded['site'] ) ) {
			$decoded['site'] = array();
		}
		$decoded['site']['globalCss'] = $current['site']['globalCss'] ?? '';
		$decoded['site']['globalJsHead'] = $current['site']['globalJsHead'] ?? '';
		$decoded['site']['globalJsBody'] = $current['site']['globalJsBody'] ?? '';
	}
	$clean   = velocita_builder_sanitize_design_system( $decoded, $current );
	update_option( 'velocita_design_system', wp_json_encode( $clean ), false );

	// Site identity: logo del tema + favicon de WordPress.
	$logo_id = intval( $clean['site']['logoId'] ?? 0 );
	if ( $logo_id > 0 && wp_attachment_is_image( $logo_id ) ) {
		set_theme_mod( 'custom_logo', $logo_id );
	} else {
		remove_theme_mod( 'custom_logo' );
	}

	$favicon_id = intval( $clean['site']['faviconId'] ?? 0 );
	if ( $favicon_id > 0 && wp_attachment_is_image( $favicon_id ) ) {
		update_option( 'site_icon', $favicon_id );
	} else {
		delete_option( 'site_icon' );
	}

	// Sincroniza los breakpoints globales con la opcion que usa el CSS.
	$old_widths = velocita_get_breakpoint_widths();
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

	$new_widths = velocita_get_breakpoint_widths();
	if ( $old_widths !== $new_widths ) {
		velocita_builder_regenerate_all_css();
	}

	velocita_builder_log_audit( 'save_design_system', 0, 'Design System' );
	wp_send_json_success( array(
		'message' => 'Diseno global guardado correctamente.',
		'design_system' => $clean,
	) );
}
add_action( 'wp_ajax_velocita_save_design_system', 'velocita_builder_ajax_save_design_system' );

function velocita_builder_asset_upload_dir( $subdir ) {
	$upload_dir = wp_upload_dir();
	$dir = trailingslashit( $upload_dir['basedir'] ) . 'velocita/' . sanitize_key( $subdir );
	if ( ! is_dir( $dir ) ) {
		wp_mkdir_p( $dir );
	}
	return array(
		'dir' => $dir,
		'url' => trailingslashit( $upload_dir['baseurl'] ) . 'velocita/' . sanitize_key( $subdir ),
	);
}

function velocita_builder_font_signature_ok( $path, $ext ) {
	$handle = @fopen( $path, 'rb' );
	if ( ! $handle ) {
		return false;
	}
	$head = fread( $handle, 4 );
	fclose( $handle );
	if ( 'woff2' === $ext ) return 'wOF2' === $head;
	if ( 'woff' === $ext ) return 'wOFF' === $head;
	if ( 'ttf' === $ext ) return in_array( $head, array( "\x00\x01\x00\x00", 'true', 'ttcf' ), true );
	if ( 'otf' === $ext ) return 'OTTO' === $head;
	return false;
}

function velocita_builder_ajax_upload_font() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para subir fuentes.' ) );
	}
	if ( empty( $_FILES['file']['tmp_name'] ) || empty( $_FILES['file']['name'] ) ) {
		wp_send_json_error( array( 'message' => 'No se recibió ningún archivo de fuente.' ) );
	}

	$file = $_FILES['file'];
	if ( ! empty( $file['error'] ) ) {
		wp_send_json_error( array( 'message' => 'Error al subir el archivo de fuente.' ) );
	}
	if ( (int) $file['size'] > 6 * 1024 * 1024 ) {
		wp_send_json_error( array( 'message' => 'La fuente supera el límite de 6 MB.' ) );
	}

	$ext = strtolower( pathinfo( $file['name'], PATHINFO_EXTENSION ) );
	if ( ! in_array( $ext, array( 'woff2', 'woff', 'ttf', 'otf' ), true ) ) {
		wp_send_json_error( array( 'message' => 'Formato no permitido. Usa woff2, woff, ttf u otf.' ) );
	}
	if ( ! velocita_builder_font_signature_ok( $file['tmp_name'], $ext ) ) {
		wp_send_json_error( array( 'message' => 'El archivo no parece una fuente válida.' ) );
	}

	$family = sanitize_text_field( wp_unslash( $_POST['family'] ?? '' ) );
	$label  = sanitize_text_field( wp_unslash( $_POST['label'] ?? '' ) );
	$weight = sanitize_text_field( wp_unslash( $_POST['weight'] ?? '400' ) );
	$style  = ( wp_unslash( $_POST['style'] ?? 'normal' ) === 'italic' ) ? 'italic' : 'normal';
	$family = preg_replace( '/[^a-zA-Z0-9 _-]/', '', $family );
	if ( '' === $family ) {
		wp_send_json_error( array( 'message' => 'Indica un nombre de familia válido.' ) );
	}
	if ( ! preg_match( '/^(normal|bold|[1-9]00)$/', $weight ) ) {
		$weight = '400';
	}
	$label = $label !== '' ? $label : $family;
	$font_id = sanitize_key( $family );
	$format  = in_array( $ext, array( 'ttf', 'otf' ), true ) ? ( 'ttf' === $ext ? 'truetype' : 'opentype' ) : $ext;

	$upload = velocita_builder_asset_upload_dir( 'fonts' );
	$filename = sanitize_file_name( $family . '-' . $weight . '-' . $style . '.' . $ext );
	$filename = wp_unique_filename( $upload['dir'], $filename );
	$target = trailingslashit( $upload['dir'] ) . $filename;
	$moved = @move_uploaded_file( $file['tmp_name'], $target );
	if ( ! $moved ) {
		$moved = @copy( $file['tmp_name'], $target );
	}
	if ( ! $moved ) {
		wp_send_json_error( array( 'message' => 'No se pudo guardar la fuente en uploads.' ) );
	}

	$url = trailingslashit( $upload['url'] ) . $filename;
	$face = array( 'url' => $url, 'weight' => $weight, 'style' => $style, 'format' => $format );

	$design = velocita_builder_get_design_system();
	$design['customFonts'] = isset( $design['customFonts'] ) && is_array( $design['customFonts'] ) ? $design['customFonts'] : array();
	$found = false;
	foreach ( $design['customFonts'] as &$font ) {
		if ( sanitize_key( $font['id'] ?? '' ) !== $font_id ) {
			continue;
		}
		$font['family'] = $family;
		$font['label']  = $label;
		$font['faces']  = array_values( array_filter( (array) ( $font['faces'] ?? array() ), function( $item ) use ( $url ) {
			return ( $item['url'] ?? '' ) !== $url;
		} ) );
		$font['faces'][] = $face;
		$found = true;
		break;
	}
	unset( $font );
	if ( ! $found ) {
		$design['customFonts'][] = array(
			'id' => $font_id, 'family' => $family, 'label' => $label, 'faces' => array( $face ),
		);
	}

	$option_key = 'custom-' . $font_id;
	$design['fontOptions'] = isset( $design['fontOptions'] ) && is_array( $design['fontOptions'] ) ? $design['fontOptions'] : array();
	$has_option = false;
	foreach ( $design['fontOptions'] as &$option ) {
		if ( ( $option['key'] ?? '' ) === $option_key ) {
			$option['label'] = $label;
			$option['value'] = "'" . $family . "', sans-serif";
			$has_option = true;
			break;
		}
	}
	unset( $option );
	if ( ! $has_option ) {
		$design['fontOptions'][] = array( 'key' => $option_key, 'label' => $label, 'value' => "'" . $family . "', sans-serif" );
	}

	$design = velocita_builder_sanitize_design_system( $design, $design );
	update_option( 'velocita_design_system', wp_json_encode( $design, JSON_UNESCAPED_UNICODE ), false );

	wp_send_json_success( array(
		'message' => 'Fuente subida correctamente.',
		'design'  => $design,
		'face'    => $face,
		'fontId'  => $font_id,
		'url'     => $url,
	) );
}
add_action( 'wp_ajax_velocita_upload_font', 'velocita_builder_ajax_upload_font' );

function velocita_builder_ajax_delete_custom_font() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) );
	}
	$font_id = sanitize_key( wp_unslash( $_POST['font_id'] ?? '' ) );
	$design = velocita_builder_get_design_system();
	$design['customFonts'] = array_values( array_filter( (array) ( $design['customFonts'] ?? array() ), function( $font ) use ( $font_id ) {
		return sanitize_key( $font['id'] ?? '' ) !== $font_id;
	} ) );
	$option_key = 'custom-' . $font_id;
	$design['fontOptions'] = array_values( array_filter( (array) ( $design['fontOptions'] ?? array() ), function( $option ) use ( $option_key ) {
		return ( $option['key'] ?? '' ) !== $option_key;
	} ) );
	foreach ( array( 'body', 'heading' ) as $target ) {
		if ( ( $design['fonts'][ $target ] ?? '' ) === $option_key ) {
			$design['fonts'][ $target ] = 'system';
		}
	}
	$design = velocita_builder_sanitize_design_system( $design, $design );
	update_option( 'velocita_design_system', wp_json_encode( $design, JSON_UNESCAPED_UNICODE ), false );
	wp_send_json_success( array( 'message' => 'Fuente eliminada.', 'design' => $design ) );
}
add_action( 'wp_ajax_velocita_delete_custom_font', 'velocita_builder_ajax_delete_custom_font' );

function velocita_builder_ajax_upload_icon() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para subir iconos.' ) );
	}
	if ( empty( $_FILES['file']['tmp_name'] ) || empty( $_FILES['file']['name'] ) ) {
		wp_send_json_error( array( 'message' => 'No se recibió ningún SVG.' ) );
	}
	$ext = strtolower( pathinfo( $_FILES['file']['name'], PATHINFO_EXTENSION ) );
	if ( 'svg' !== $ext ) {
		wp_send_json_error( array( 'message' => 'El icono debe ser un archivo .svg.' ) );
	}
	if ( (int) $_FILES['file']['size'] > 512 * 1024 ) {
		wp_send_json_error( array( 'message' => 'El SVG supera el límite de 512 KB.' ) );
	}
	$raw = @file_get_contents( $_FILES['file']['tmp_name'] );
	if ( ! $raw || stripos( $raw, '<svg' ) === false ) {
		wp_send_json_error( array( 'message' => 'El archivo no contiene un SVG válido.' ) );
	}
	$svg = velocita_builder_sanitize_svg( $raw );
	if ( '' === $svg ) {
		wp_send_json_error( array( 'message' => 'El SVG no contiene elementos permitidos.' ) );
	}
	$name = sanitize_text_field( wp_unslash( $_POST['name'] ?? '' ) );
	$name = $name !== '' ? $name : pathinfo( $_FILES['file']['name'], PATHINFO_FILENAME );
	$name = sanitize_text_field( $name );
	$icon_id = sanitize_key( $name );
	if ( '' === $icon_id ) {
		$icon_id = 'icon-' . time();
	}

	$upload = velocita_builder_asset_upload_dir( 'icons' );
	$filename = sanitize_file_name( $icon_id . '.svg' );
	$filename = wp_unique_filename( $upload['dir'], $filename );
	$target = trailingslashit( $upload['dir'] ) . $filename;
	if ( false === @file_put_contents( $target, $svg ) ) {
		wp_send_json_error( array( 'message' => 'No se pudo guardar el SVG.' ) );
	}
	$url = trailingslashit( $upload['url'] ) . $filename;

	$design = velocita_builder_get_design_system();
	$design['customIcons'] = isset( $design['customIcons'] ) && is_array( $design['customIcons'] ) ? $design['customIcons'] : array();
	$design['customIcons'] = array_values( array_filter( $design['customIcons'], function( $icon ) use ( $icon_id ) {
		return sanitize_key( $icon['id'] ?? '' ) !== $icon_id;
	} ) );
	$design['customIcons'][] = array( 'id' => $icon_id, 'name' => $name, 'url' => $url, 'svg' => $svg );
	$design = velocita_builder_sanitize_design_system( $design, $design );
	update_option( 'velocita_design_system', wp_json_encode( $design, JSON_UNESCAPED_UNICODE ), false );

	wp_send_json_success( array(
		'message' => 'Icono subido correctamente.',
		'design'  => $design,
		'icon'    => array( 'id' => $icon_id, 'name' => $name, 'url' => $url, 'svg' => $svg ),
	) );
}
add_action( 'wp_ajax_velocita_upload_icon', 'velocita_builder_ajax_upload_icon' );

function velocita_builder_ajax_delete_custom_icon() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes.' ) );
	}
	$icon_id = sanitize_key( wp_unslash( $_POST['icon_id'] ?? '' ) );
	$design = velocita_builder_get_design_system();
	$design['customIcons'] = array_values( array_filter( (array) ( $design['customIcons'] ?? array() ), function( $icon ) use ( $icon_id ) {
		return sanitize_key( $icon['id'] ?? '' ) !== $icon_id;
	} ) );
	$design = velocita_builder_sanitize_design_system( $design, $design );
	update_option( 'velocita_design_system', wp_json_encode( $design, JSON_UNESCAPED_UNICODE ), false );
	wp_send_json_success( array( 'message' => 'Icono eliminado.', 'design' => $design ) );
}
add_action( 'wp_ajax_velocita_delete_custom_icon', 'velocita_builder_ajax_delete_custom_icon' );



/* ==========================================================================
   P0-04 GLOBAL CLASSES SAVE
   ========================================================================== */

function velocita_builder_ajax_save_global_classes() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_global_classes', 40, 60 );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para guardar clases globales.' ) );
	}

	$raw = isset( $_POST['global_classes'] ) ? wp_unslash( $_POST['global_classes'] ) : '[]';
	$decoded = json_decode( $raw, true );
	if ( ! is_array( $decoded ) ) {
		wp_send_json_error( array( 'message' => 'La lista de clases no es valida.' ) );
	}

	$clean = velocita_builder_sanitize_global_classes( $decoded );
	update_option( 'velocita_global_classes', wp_json_encode( $clean ), false );
	unset( $GLOBALS['velocita_global_classes_cache'], $GLOBALS['velocita_global_classes_css_cache'] );

	// El CSS cacheado por pagina depende de que propiedades controla cada
	// clase, asi que se regenera para mantener la prioridad correcta.
	velocita_builder_regenerate_all_css();

	velocita_builder_log_audit( 'save_global_classes', 0, count( $clean ) . ' clases' );
	wp_send_json_success( array(
		'message'       => 'Clases globales guardadas correctamente.',
		'global_classes' => $clean,
	) );
}
add_action( 'wp_ajax_velocita_save_global_classes', 'velocita_builder_ajax_save_global_classes' );

/* ==========================================================================
   P0-05 VARIABLES SAVE
   ========================================================================== */

function velocita_builder_ajax_save_variables() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_variables', 40, 60 );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => 'Permisos insuficientes para guardar variables globales.' ) );
	}

	$raw = isset( $_POST['variables'] ) ? wp_unslash( $_POST['variables'] ) : '[]';
	$decoded = json_decode( $raw, true );
	if ( ! is_array( $decoded ) ) {
		wp_send_json_error( array( 'message' => 'La lista de variables no es valida.' ) );
	}

	$clean = velocita_builder_sanitize_variables( $decoded );
	update_option( 'velocita_variables', wp_json_encode( $clean ), false );
	unset( $GLOBALS['velocita_variables_cache'] );

	velocita_builder_log_audit( 'save_variables', 0, count( $clean ) . ' variables' );
	wp_send_json_success( array(
		'message'   => 'Variables globales guardadas correctamente.',
		'variables' => $clean,
	) );
}
add_action( 'wp_ajax_velocita_save_variables', 'velocita_builder_ajax_save_variables' );

// Security: Sanitize text fields in element content recursively
function velocita_builder_sanitize_rich_text( $text, $allow_blocks = true ) {
	$text = (string) $text;
	// Remove dangerous element bodies entirely so their text does not leak
	// into the paragraph (wp_kses would keep the inner text).
	$text = preg_replace( '#<(script|style|iframe|object|embed)\b[^>]*>.*?</\1>#is', '', $text );
	$allowed = array(
		'strong' => array(), 'b' => array(), 'em' => array(), 'i' => array(),
		'u' => array(), 's' => array(), 'strike' => array(), 'mark' => array(),
		'code' => array(), 'sub' => array(), 'sup' => array(), 'br' => array(),
		'span' => array(),
		'a' => array( 'href' => true, 'title' => true, 'target' => true, 'rel' => true ),
	);
	if ( $allow_blocks ) {
		$allowed['p'] = array();
		$allowed['div'] = array();
		$allowed['blockquote'] = array();
		$allowed['ul'] = array();
		$allowed['ol'] = array();
		$allowed['li'] = array();
	}
	return wp_kses( (string) $text, $allowed );
}

/**
 * Neutraliza esquemas peligrosos (javascript:, vbscript:, data:text/html...)
 * en campos de URL. No usa esc_url_raw() porque romperia las etiquetas
 * dinamicas ({post_url}) y los valores relativos/anclas.
 */
function velocita_builder_sanitize_url_value( $value ) {
	$value = (string) $value;
	$check = strtolower( preg_replace( '/[\x00-\x20]+/', '', html_entity_decode( $value, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) ) );
	if ( preg_match( '/^([a-z][a-z0-9+.\-]*):/', $check, $m ) ) {
		$scheme = $m[1];
		if ( 'data' === $scheme ) {
			return preg_match( '#^data:image/(png|jpe?g|gif|webp|avif);#', $check ) ? $value : '';
		}
		if ( ! in_array( $scheme, wp_allowed_protocols(), true ) ) {
			return '';
		}
	}
	return $value;
}

/**
 * Recorre los valores de content (incluidos arrays anidados como items,
 * slides o tabs). Las claves de URL se filtran por esquema; para autores
 * sin unfiltered_html cualquier texto con HTML pasa por kses.
 * text/subtext/html se tratan aparte en velocita_builder_sanitize_elements().
 */
function velocita_builder_sanitize_content_values( $data, $trusted, $depth = 0 ) {
	if ( ! is_array( $data ) || $depth > 8 ) {
		return $data;
	}
	foreach ( $data as $key => $value ) {
		if ( 0 === $depth && in_array( $key, array( 'text', 'subtext', 'html' ), true ) ) {
			continue;
		}
		if ( is_array( $value ) ) {
			$data[ $key ] = velocita_builder_sanitize_content_values( $value, $trusted, $depth + 1 );
			continue;
		}
		if ( ! is_string( $value ) ) {
			continue;
		}
		if ( is_string( $key ) && preg_match( '/(url|href|src|link)$/i', $key ) ) {
			$data[ $key ] = velocita_builder_sanitize_url_value( $value );
		} elseif ( ! $trusted && false !== strpos( $value, '<' ) ) {
			$data[ $key ] = velocita_builder_kses( $value, false );
		}
	}
	return $data;
}

/**
 * Valores de estilo: se usan dentro de CSS/atributos style. Para autores sin
 * unfiltered_html se eliminan caracteres que permiten salir de la declaracion.
 * customCss se trata aparte.
 */
function velocita_builder_sanitize_style_values( $style, $trusted, $depth = 0 ) {
	if ( ! is_array( $style ) || $depth > 4 ) {
		return $style;
	}
	foreach ( $style as $key => $value ) {
		if ( 'customCss' === $key ) {
			continue;
		}
		if ( is_array( $value ) ) {
			$style[ $key ] = velocita_builder_sanitize_style_values( $value, $trusted, $depth + 1 );
		} elseif ( is_string( $value ) ) {
			if ( ! $trusted ) {
				$value = str_replace( array( '<', '>', '{', '}' ), '', $value );
				$value = preg_replace( '/expression\s*\(|javascript:|@import/i', '', $value );
			}
			$style[ $key ] = $value;
		}
	}
	return $style;
}

function velocita_builder_sanitize_elements( $elements ) {
	if ( ! is_array( $elements ) ) return $elements;
	// Se evalua con los permisos del AUTOR (quien guarda) y se persiste en
	// 'vbTrusted' para que el render no dependa de quien visita la pagina.
	$trusted = current_user_can( 'unfiltered_html' );
	foreach ( $elements as &$el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		$el['vbTrusted'] = $trusted;
		$type = isset( $el['type'] ) ? sanitize_key( $el['type'] ) : '';
		if ( isset( $el['content'] ) && is_array( $el['content'] ) ) {
			if ( ! empty( $el['content']['text'] ) ) {
				if ( 'heading' === $type ) {
					$el['content']['text'] = velocita_builder_sanitize_rich_text( $el['content']['text'], false );
				} elseif ( 'paragraph' === $type ) {
					$el['content']['text'] = velocita_builder_sanitize_rich_text( $el['content']['text'], true );
				} else {
					$el['content']['text'] = velocita_builder_kses( $el['content']['text'] );
				}
			}
			if ( ! empty( $el['content']['subtext'] ) ) $el['content']['subtext'] = velocita_builder_kses( $el['content']['subtext'] );
			if ( ! empty( $el['content']['html'] ) ) {
				// Autor con unfiltered_html: el bloque HTML se guarda tal cual (scripts incluidos).
				$el['content']['html'] = ( $trusted && 'html_block' === $type )
					? (string) $el['content']['html']
					: velocita_builder_kses( $el['content']['html'], $trusted );
			}
		}
		if ( isset( $el['content'] ) && is_array( $el['content'] ) ) {
			$el['content'] = velocita_builder_sanitize_content_values( $el['content'], $trusted );
		}
		if ( isset( $el['style'] ) && is_array( $el['style'] ) ) {
			$el['style'] = velocita_builder_sanitize_style_values( $el['style'], $trusted );
			if ( isset( $el['style']['customCss'] ) ) {
				$el['style']['customCss'] = velocita_builder_sanitize_element_css( $el['style']['customCss'], $trusted );
			}
		}
		if ( isset( $el['customAttributes'] ) ) {
			// Mismo criterio que el render: solo data-* / aria-* no internos.
			$allowed_attrs = velocita_builder_sanitize_custom_attributes( $el['customAttributes'] );
			$el['customAttributes'] = array_values( array_filter( (array) $el['customAttributes'], function( $attr ) use ( $allowed_attrs ) {
				return is_array( $attr ) && isset( $allowed_attrs[ strtolower( trim( (string) ( $attr['name'] ?? '' ) ) ) ] );
			} ) );
		}
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$el['children'] = velocita_builder_sanitize_elements( $el['children'] );
		}
		if ( isset( $el['interactions'] ) ) {
			$el['interactions'] = velocita_builder_sanitize_interactions( $el['interactions'] );
		}
	}
	return $elements;
}

// Hook: sanitize elements before saving to DB
add_filter( 'velocita_before_save_elements', 'velocita_builder_sanitize_elements' );

// SEO: Add schema-friendly wrapper to sections
function velocita_builder_section_wrapper( $html, $el ) {
	$type = isset( $el['type'] ) ? $el['type'] : '';
	$content = isset( $el['content'] ) ? $el['content'] : array();
	if ( $type === 'heading' && ! empty( $content['text'] ) ) {
		$tag = isset( $el['style']['htmlTag'] ) && in_array( $el['style']['htmlTag'], array( 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ), true ) ? $el['style']['htmlTag'] : 'h2';
		return str_replace( '<' . $tag, '<' . $tag . ' itemprop="headline"', $html );
	}
	return $html;
}
add_filter( 'velocita_render_element_html', 'velocita_builder_section_wrapper', 10, 2 );



