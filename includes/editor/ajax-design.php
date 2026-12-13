<?php
/**
 * Velocity Builder - editor/ajax-design
 *
 * AJAX del diseno global: sistema de diseno, fuentes, iconos, clases, variables, regenerar CSS.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// AJAX: Regenerate all cached CSS files.
//
// 2.4: ya no bloquea la peticion. Crea un job en segundo plano y devuelve su
// estado; el panel consulta `velocita_regenerate_css_status` para el progreso.
// Se conservan `deleted` y `regenerated` (a 0) por compatibilidad con clientes
// antiguos que sumaban esos campos en la respuesta.
function velocita_builder_ajax_regenerate_css() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) );
	}
	velocita_builder_check_authenticated_rate_limit( 'regenerate_css', 10, 60 );

	$job = velocita_builder_start_css_regeneration();

	wp_send_json_success(
		array(
			'queued'      => true,
			'job'         => $job,
			'deleted'     => 0,
			'regenerated' => 0,
			'message'     => __( 'Regeneracion de CSS en cola.', 'velocity-builder' ),
		)
	);
}

add_action( 'wp_ajax_velocita_regenerate_css', 'velocita_builder_ajax_regenerate_css' );

/**
 * AJAX: estado del job de regeneracion de CSS.
 *
 * Contrato: `{ success: true, data: { job: { id, offset, total, processed,
 * status, started, updated, batch_size, regenerated, progress } } }`.
 * `status` es idle|queued|running|done y `progress` es un porcentaje 0-100.
 */
function velocita_builder_ajax_regenerate_css_status() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) );
	}
	velocita_builder_check_authenticated_rate_limit( 'regenerate_css_status', 120, 60 );

	wp_send_json_success( array( 'job' => velocita_builder_get_css_regen_status() ) );
}

add_action( 'wp_ajax_velocita_regenerate_css_status', 'velocita_builder_ajax_regenerate_css_status' );

function velocita_builder_ajax_save_design_system() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_design_system', 30, 60 );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para guardar el diseno global.', 'velocity-builder' ) ) );
	}

	$raw = isset( $_POST['design_system'] ) ? wp_unslash( $_POST['design_system'] ) : '{}';
	$decoded = json_decode( $raw, true );
	if ( ! is_array( $decoded ) ) {
		wp_send_json_error( array( 'message' => __( 'El diseno global no es valido.', 'velocity-builder' ) ) );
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
		'message' => __( 'Diseno global guardado correctamente.', 'velocity-builder' ),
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
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para subir fuentes.', 'velocity-builder' ) ) );
	}
	if ( empty( $_FILES['file']['tmp_name'] ) || empty( $_FILES['file']['name'] ) ) {
		wp_send_json_error( array( 'message' => __( 'No se recibió ningún archivo de fuente.', 'velocity-builder' ) ) );
	}

	$file = $_FILES['file'];
	if ( ! empty( $file['error'] ) ) {
		wp_send_json_error( array( 'message' => __( 'Error al subir el archivo de fuente.', 'velocity-builder' ) ) );
	}
	if ( (int) $file['size'] > 6 * 1024 * 1024 ) {
		wp_send_json_error( array( 'message' => __( 'La fuente supera el límite de 6 MB.', 'velocity-builder' ) ) );
	}

	$ext = strtolower( pathinfo( $file['name'], PATHINFO_EXTENSION ) );
	if ( ! in_array( $ext, array( 'woff2', 'woff', 'ttf', 'otf' ), true ) ) {
		wp_send_json_error( array( 'message' => __( 'Formato no permitido. Usa woff2, woff, ttf u otf.', 'velocity-builder' ) ) );
	}
	if ( ! velocita_builder_font_signature_ok( $file['tmp_name'], $ext ) ) {
		wp_send_json_error( array( 'message' => __( 'El archivo no parece una fuente válida.', 'velocity-builder' ) ) );
	}

	$family = sanitize_text_field( wp_unslash( $_POST['family'] ?? '' ) );
	$label  = sanitize_text_field( wp_unslash( $_POST['label'] ?? '' ) );
	$weight = sanitize_text_field( wp_unslash( $_POST['weight'] ?? '400' ) );
	$style  = ( wp_unslash( $_POST['style'] ?? 'normal' ) === 'italic' ) ? 'italic' : 'normal';
	$family = preg_replace( '/[^a-zA-Z0-9 _-]/', '', $family );
	if ( '' === $family ) {
		wp_send_json_error( array( 'message' => __( 'Indica un nombre de familia válido.', 'velocity-builder' ) ) );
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
		wp_send_json_error( array( 'message' => __( 'No se pudo guardar la fuente en uploads.', 'velocity-builder' ) ) );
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
		'message' => __( 'Fuente subida correctamente.', 'velocity-builder' ),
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
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) );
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
	wp_send_json_success( array( 'message' => __( 'Fuente eliminada.', 'velocity-builder' ), 'design' => $design ) );
}

add_action( 'wp_ajax_velocita_delete_custom_font', 'velocita_builder_ajax_delete_custom_font' );

function velocita_builder_ajax_upload_icon() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para subir iconos.', 'velocity-builder' ) ) );
	}
	if ( empty( $_FILES['file']['tmp_name'] ) || empty( $_FILES['file']['name'] ) ) {
		wp_send_json_error( array( 'message' => __( 'No se recibió ningún SVG.', 'velocity-builder' ) ) );
	}
	$ext = strtolower( pathinfo( $_FILES['file']['name'], PATHINFO_EXTENSION ) );
	if ( 'svg' !== $ext ) {
		wp_send_json_error( array( 'message' => __( 'El icono debe ser un archivo .svg.', 'velocity-builder' ) ) );
	}
	if ( (int) $_FILES['file']['size'] > 512 * 1024 ) {
		wp_send_json_error( array( 'message' => __( 'El SVG supera el límite de 512 KB.', 'velocity-builder' ) ) );
	}
	$raw = @file_get_contents( $_FILES['file']['tmp_name'] );
	if ( ! $raw || stripos( $raw, '<svg' ) === false ) {
		wp_send_json_error( array( 'message' => __( 'El archivo no contiene un SVG válido.', 'velocity-builder' ) ) );
	}
	$svg = velocita_builder_sanitize_svg( $raw );
	if ( '' === $svg ) {
		wp_send_json_error( array( 'message' => __( 'El SVG no contiene elementos permitidos.', 'velocity-builder' ) ) );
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
		wp_send_json_error( array( 'message' => __( 'No se pudo guardar el SVG.', 'velocity-builder' ) ) );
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
		'message' => __( 'Icono subido correctamente.', 'velocity-builder' ),
		'design'  => $design,
		'icon'    => array( 'id' => $icon_id, 'name' => $name, 'url' => $url, 'svg' => $svg ),
	) );
}

add_action( 'wp_ajax_velocita_upload_icon', 'velocita_builder_ajax_upload_icon' );

function velocita_builder_ajax_delete_custom_icon() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes.', 'velocity-builder' ) ) );
	}
	$icon_id = sanitize_key( wp_unslash( $_POST['icon_id'] ?? '' ) );
	$design = velocita_builder_get_design_system();
	$design['customIcons'] = array_values( array_filter( (array) ( $design['customIcons'] ?? array() ), function( $icon ) use ( $icon_id ) {
		return sanitize_key( $icon['id'] ?? '' ) !== $icon_id;
	} ) );
	$design = velocita_builder_sanitize_design_system( $design, $design );
	update_option( 'velocita_design_system', wp_json_encode( $design, JSON_UNESCAPED_UNICODE ), false );
	wp_send_json_success( array( 'message' => __( 'Icono eliminado.', 'velocity-builder' ), 'design' => $design ) );
}

add_action( 'wp_ajax_velocita_delete_custom_icon', 'velocita_builder_ajax_delete_custom_icon' );

function velocita_builder_ajax_save_global_classes() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_global_classes', 40, 60 );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para guardar clases globales.', 'velocity-builder' ) ) );
	}

	$raw = isset( $_POST['global_classes'] ) ? wp_unslash( $_POST['global_classes'] ) : '[]';
	$decoded = json_decode( $raw, true );
	if ( ! is_array( $decoded ) ) {
		wp_send_json_error( array( 'message' => __( 'La lista de clases no es valida.', 'velocity-builder' ) ) );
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

function velocita_builder_ajax_save_variables() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_variables', 40, 60 );

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para guardar variables globales.', 'velocity-builder' ) ) );
	}

	$raw = isset( $_POST['variables'] ) ? wp_unslash( $_POST['variables'] ) : '[]';
	$decoded = json_decode( $raw, true );
	if ( ! is_array( $decoded ) ) {
		wp_send_json_error( array( 'message' => __( 'La lista de variables no es valida.', 'velocity-builder' ) ) );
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
