<?php
/**
 * Velocita Builder - kses
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   CUSTOM KSES + CSS CLEANUP
   ========================================================================== */

// Custom wp_kses allowed tags (SVG + iframe support)
function velocita_builder_allowed_html() {
	$allowed = wp_kses_allowed_html( 'post' );
	// Allow iframe (YouTube, Vimeo, Google Maps)
	$allowed['iframe'] = array(
		'src'             => true, 'width' => true, 'height' => true,
		'frameborder'    => true, 'allow' => true, 'allowfullscreen' => true,
		'loading'        => true, 'referrerpolicy' => true,
		'style'          => true, 'title' => true, 'sandbox' => true,
	);
	// Allow SVG elements
	$allowed['svg'] = array(
		'xmlns'    => true, 'width' => true, 'height' => true,
		'viewBox'  => true, 'fill' => true, 'stroke' => true,
		'class'    => true, 'id' => true, 'style' => true,
	);
	$allowed['path'] = array( 'd' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true );
	$allowed['circle'] = array( 'cx' => true, 'cy' => true, 'r' => true, 'fill' => true, 'stroke' => true );
	$allowed['rect'] = array( 'x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true, 'fill' => true );
	$allowed['line'] = array( 'x1' => true, 'y1' => true, 'x2' => true, 'y2' => true, 'stroke' => true );
	$allowed['polygon'] = array( 'points' => true, 'fill' => true );
	$allowed['g'] = array( 'transform' => true, 'fill' => true, 'stroke' => true );
	$allowed['defs'] = array();
	$allowed['use'] = array( 'href' => true );
	$allowed['video'] = array(
		'src' => true, 'controls' => true, 'autoplay' => true,
		'loop' => true, 'muted' => true, 'poster' => true,
		'width' => true, 'height' => true, 'style' => true, 'class' => true,
	);
	$allowed['source'] = array( 'src' => true, 'type' => true );
	$allowed['audio'] = array(
		'src' => true, 'controls' => true, 'autoplay' => true,
		'loop' => true, 'muted' => true, 'style' => true, 'class' => true,
	);
	// P1-06: rich text inline/block formatting.
	foreach ( array( 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'code', 'sub', 'sup' ) as $rich_tag ) {
		if ( ! isset( $allowed[ $rich_tag ] ) ) {
			$allowed[ $rich_tag ] = array( 'class' => true );
		}
	}
	if ( isset( $allowed['a'] ) && is_array( $allowed['a'] ) ) {
		$allowed['a']['href']   = true;
		$allowed['a']['title']  = true;
		$allowed['a']['target'] = true;
		$allowed['a']['rel']    = true;
	}
	return $allowed;
}

// Helper: Validar dominio de iframe embebido contra lista blanca
// $trusted: null = usar los permisos del usuario actual (solo valido al GUARDAR,
// cuando el usuario actual es el autor). Al renderizar pasar siempre un booleano.
function velocita_builder_is_allowed_embed_domain( $url, $trusted = null ) {
	if ( empty( $url ) ) return false;
	if ( null === $trusted ) {
		$trusted = current_user_can( 'unfiltered_html' );
	}

	// Autor con 'unfiltered_html': cualquier dominio.
	if ( $trusted ) {
		return true;
	}

	$host = strtolower( (string) parse_url( $url, PHP_URL_HOST ) );
	if ( empty( $host ) ) return false;

	$site_host = strtolower( (string) parse_url( get_home_url(), PHP_URL_HOST ) );
	if ( $host === $site_host || ( strlen( $host ) > strlen( $site_host ) && substr( $host, -strlen( '.' . $site_host ) ) === '.' . $site_host ) ) {
		return true;
	}

	$allowed_hosts = array(
		'youtube.com',
		'www.youtube.com',
		'youtube-nocookie.com',
		'www.youtube-nocookie.com',
		'youtu.be',
		'vimeo.com',
		'player.vimeo.com',
		'google.com',
		'www.google.com',
		'maps.google.com',
		'spotify.com',
		'open.spotify.com',
		'soundcloud.com',
		'w.soundcloud.com',
		'dailymotion.com',
		'www.dailymotion.com',
	);

	foreach ( $allowed_hosts as $allowed ) {
		if ( $host === $allowed || ( strlen( $host ) > strlen( $allowed ) && substr( $host, -strlen( '.' . $allowed ) ) === '.' . $allowed ) ) {
			return true;
		}
	}

	return false;
}

/**
 * True si la URL apunta al propio sitio (mismo host o subdominio) o es
 * relativa / sin host (que el navegador resuelve contra el propio sitio).
 */
function velocita_builder_is_same_site_url( $url ) {
	$url = trim( (string) $url );
	if ( 0 === strpos( $url, '//' ) ) {
		$url = 'https:' . $url;
	}
	$host = strtolower( (string) parse_url( $url, PHP_URL_HOST ) );
	if ( '' === $host ) {
		return true;
	}
	$site = strtolower( (string) parse_url( get_home_url(), PHP_URL_HOST ) );
	return $host === $site || ( '' !== $site && substr( $host, -strlen( '.' . $site ) ) === '.' . $site );
}

// Override sanitization in element content to use custom allowed tags + iframe domain whitelist & sandboxing
function velocita_builder_kses( $content, $trusted = null ) {
	if ( null === $trusted ) {
		$trusted = current_user_can( 'unfiltered_html' );
	}
	$sanitized = wp_kses( (string) $content, velocita_builder_allowed_html() );
	if ( strpos( $sanitized, '<iframe' ) !== false ) {
		$sanitized = preg_replace_callback( '/<iframe(\s+[^>]*)?>/i', function( $matches ) use ( $trusted ) {
			$tag_inside = isset( $matches[1] ) ? $matches[1] : '';
			$url        = '';
			if ( preg_match( '/\ssrc=["\']([^"\']+)["\']/i', ' ' . $tag_inside, $src_match ) ) {
				$url = $src_match[1];
				if ( ! velocita_builder_is_allowed_embed_domain( $url, $trusted ) ) {
					$tag_inside = str_replace( $src_match[1], 'about:blank', $tag_inside );
					$url        = 'about:blank';
				}
			}
			if ( ! $trusted ) {
				// El sandbox lo decide siempre el servidor: se descarta el que
				// escriba el autor (podia darse a si mismo cualquier permiso).
				$tag_inside = preg_replace( '/\s+sandbox\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]*)/i', '', $tag_inside );
				$tag_inside = preg_replace( '/\s+sandbox(?=[\s>]|$)/i', '', $tag_inside );
				// allow-scripts + allow-same-origin sobre una URL del MISMO sitio
				// anula el sandbox (el iframe podria quitarselo y leer la pagina
				// padre). Solo los embeds de terceros conservan allow-same-origin,
				// que YouTube, Vimeo, Maps... necesitan para funcionar.
				$tokens = array( 'allow-scripts', 'allow-popups', 'allow-forms', 'allow-presentation' );
				if ( '' !== $url && 'about:blank' !== $url && ! velocita_builder_is_same_site_url( $url ) ) {
					$tokens[] = 'allow-same-origin';
				}
				$tag_inside .= ' sandbox="' . implode( ' ', $tokens ) . '"';
			}
			return '<iframe' . $tag_inside . '>';
		}, $sanitized );
	}
	return $sanitized;
}

/**
 * CSS personalizado de un elemento. Sin tags siempre; para autores sin
 * 'unfiltered_html' ademas se quitan url(), @import, expression(), etc.
 */
function velocita_builder_sanitize_element_css( $css, $trusted ) {
	$css = wp_strip_all_tags( (string) $css );
	if ( ! $trusted ) {
		$css = preg_replace( '/url\s*\([^\)]*\)/i', '', $css );
		$css = preg_replace( '/@import[^;]*;?/i', '', $css );
		$css = preg_replace( '/expression\s*\([^\)]*\)/i', '', $css );
		$css = preg_replace( '/-moz-binding/i', '', $css );
		$css = preg_replace( '/behavior\s*:/i', '', $css );
		$css = preg_replace( '/position\s*:\s*(fixed|absolute)/i', 'position: relative', $css );
	}
	return substr( (string) $css, 0, 20000 );
}

// Update the sanitize elements function to use custom kses
function velocita_builder_sanitize_text_field( $text ) {
	return velocita_builder_kses( $text );
}

// CSS file cleanup on page delete
function velocita_builder_delete_css_file( $post_id, $delete_elements = true ) {
	// Las revisiones no tienen CSS propio, y delete_post_meta() sobre una
	// revision se redirige al post padre: al purgar revisiones se borraba el
	// _velocita_elements_json de la pagina real.
	if ( wp_is_post_revision( $post_id ) ) {
		return;
	}
	global $wp_filesystem;
	if ( empty( $wp_filesystem ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		WP_Filesystem();
	}

	$css_path = get_post_meta( $post_id, '_velocita_css_path', true );
	if ( ! empty( $css_path ) ) {
		$upload_dir = wp_upload_dir();
		$full_path  = $upload_dir['basedir'] . '/' . $css_path;
		if ( $wp_filesystem->exists( $full_path ) ) {
			$wp_filesystem->delete( $full_path );
		}
	}
	delete_post_meta( $post_id, '_velocita_css_path' );
	if ( $delete_elements ) {
		delete_post_meta( $post_id, '_velocita_elements_json' );
	}
}
add_action( 'before_delete_post', 'velocita_builder_delete_css_file' );



