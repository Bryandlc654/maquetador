<?php
/**
 * Velocita Builder - features/seo
 *
 * Etapa 3: SEO por pagina/entrada.
 *
 * - Persistencia: post meta _velocita_seo_title, _velocita_seo_description,
 *   _velocita_seo_canonical, _velocita_seo_image y _velocita_seo_noindex.
 * - Sin plugin SEO: title (pre_get_document_title/document_title_parts), meta
 *   description, canonical, robots noindex y Open Graph/Twitter basicos.
 * - Yoast: integracion por los filtros wpseo_* (no se imprime nada propio).
 * - Rank Math: integracion por rank_math/frontend/* y rank_math/opengraph/*.
 * - AIOSEO, SEOPress, The SEO Framework, SmartCrawl y Slim SEO: se detectan y
 *   se omite la salida propia para no duplicar metadatos. Integracion minima
 *   pendiente: mapear sus filtros (aioseo_*, seopress_*, the_seo_framework_*)
 *   o escribir sus propios meta keys; no se tocan sus datos desde este modulo.
 *
 * Nunca imprime en admin, feeds, REST ni peticiones no singulares.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Nombres de los meta keys. Un solo lugar para el guardado y el frontend.
 */
function velocita_builder_seo_meta_keys() {
	return array(
		'title'       => '_velocita_seo_title',
		'description' => '_velocita_seo_description',
		'canonical'   => '_velocita_seo_canonical',
		'image'       => '_velocita_seo_image',
		'noindex'     => '_velocita_seo_noindex',
	);
}

/** Texto de una linea para title/description SEO. */
function velocita_builder_sanitize_seo_text( $value, $max_length ) {
	$value = sanitize_text_field( (string) $value );
	$value = trim( preg_replace( '/\s+/u', ' ', $value ) );
	if ( '' === $value ) {
		return '';
	}
	$max_length = max( 1, (int) $max_length );
	if ( function_exists( 'mb_substr' ) ) {
		return mb_substr( $value, 0, $max_length, 'UTF-8' );
	}
	return substr( $value, 0, $max_length );
}

function velocita_builder_sanitize_seo_title( $value ) {
	return velocita_builder_sanitize_seo_text( $value, 200 );
}

function velocita_builder_sanitize_seo_description( $value ) {
	return velocita_builder_sanitize_seo_text( $value, 500 );
}

/** Mismo host o variante www; cualquier otro dominio se rechaza. */
function velocita_builder_seo_hosts_match( $host, $site_host ) {
	$normalize = function ( $value ) {
		return preg_replace( '/^www\./i', '', strtolower( trim( (string) $value ) ) );
	};
	$host      = $normalize( $host );
	$site_host = $normalize( $site_host );
	return '' !== $host && $host === $site_host;
}

/**
 * Canonical valido: ruta relativa del propio sitio o URL http(s) del mismo
 * dominio. Se normaliza a URL absoluta y se elimina el fragmento.
 */
function velocita_builder_sanitize_seo_canonical( $value ) {
	$value = trim( (string) $value );
	if ( '' === $value || strlen( $value ) > 2048 ) {
		return '';
	}
	// Caracteres de control, espacios y comillas no forman parte de una URL
	// canonica valida; se rechaza en vez de intentar adivinar.
	if ( preg_match( '/[\x00-\x20\x7F<>"\']/', $value ) ) {
		return '';
	}
	if ( preg_match( '#^(javascript|data|vbscript|file):#i', $value ) ) {
		return '';
	}
	// //host es un host externo disfrazado de ruta.
	if ( 0 === strpos( $value, '//' ) ) {
		return '';
	}

	$value = preg_replace( '/#.*$/', '', $value );
	if ( '' === $value ) {
		return '';
	}

	// Ruta relativa: se resuelve contra el sitio.
	if ( '/' === $value[0] ) {
		if ( false !== strpos( $value, '\\' ) ) {
			return '';
		}
		return esc_url_raw( home_url( $value ), array( 'http', 'https' ) );
	}

	$parts = wp_parse_url( $value );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return '';
	}
	if ( isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
		return '';
	}
	if ( ! in_array( strtolower( (string) $parts['scheme'] ), array( 'http', 'https' ), true ) ) {
		return '';
	}
	$site_host = (string) wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	if ( ! velocita_builder_seo_hosts_match( $parts['host'], $site_host ) ) {
		return '';
	}
	return esc_url_raw( $value, array( 'http', 'https' ) );
}

/** Imagen OG: solo URL absoluta http(s) (incluye CDN externo). */
function velocita_builder_sanitize_seo_image( $value ) {
	$value = trim( (string) $value );
	if ( '' === $value || strlen( $value ) > 2048 ) {
		return '';
	}
	if ( preg_match( '/[\x00-\x20\x7F<>"\']/', $value ) ) {
		return '';
	}
	$parts = wp_parse_url( $value );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return '';
	}
	if ( ! in_array( strtolower( (string) $parts['scheme'] ), array( 'http', 'https' ), true ) ) {
		return '';
	}
	return esc_url_raw( $value, array( 'http', 'https' ) );
}

function velocita_builder_sanitize_seo_noindex( $value ) {
	$value = strtolower( trim( (string) $value ) );
	return in_array( $value, array( '1', 'true', 'on' ), true ) ? '1' : '';
}

/** Lee y normaliza el SEO guardado de un post. */
function velocita_builder_seo_get_meta( $post_id = 0 ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 ) {
		$post_id = (int) get_queried_object_id();
	}
	$empty = array(
		'title'       => '',
		'description' => '',
		'canonical'   => '',
		'image'       => '',
		'noindex'     => false,
	);
	if ( $post_id <= 0 ) {
		return $empty;
	}

	$keys = velocita_builder_seo_meta_keys();
	return array(
		'title'       => velocita_builder_sanitize_seo_title( get_post_meta( $post_id, $keys['title'], true ) ),
		'description' => velocita_builder_sanitize_seo_description( get_post_meta( $post_id, $keys['description'], true ) ),
		'canonical'   => velocita_builder_sanitize_seo_canonical( get_post_meta( $post_id, $keys['canonical'], true ) ),
		'image'       => velocita_builder_sanitize_seo_image( get_post_meta( $post_id, $keys['image'], true ) ),
		'noindex'     => '1' === (string) get_post_meta( $post_id, $keys['noindex'], true ),
	);
}

/** Post singular actual o null si el contexto no admite SEO propio. */
function velocita_builder_seo_current_post() {
	if ( is_admin() ) {
		return null;
	}
	if ( function_exists( 'is_feed' ) && is_feed() ) {
		return null;
	}
	if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
		return null;
	}
	if ( ! is_singular() ) {
		return null;
	}
	$post = get_queried_object();
	return $post instanceof WP_Post ? $post : null;
}

/** SEO del post actual o null si no hay ningun campo configurado. */
function velocita_builder_seo_meta_for_current() {
	$post = velocita_builder_seo_current_post();
	if ( ! $post ) {
		return null;
	}
	$seo = velocita_builder_seo_get_meta( $post->ID );
	if ( '' === $seo['title'] && '' === $seo['description'] && '' === $seo['canonical'] && '' === $seo['image'] && ! $seo['noindex'] ) {
		return null;
	}
	return $seo;
}

/** Plugin SEO activo. La deteccion ocurre despues de cargar todos los plugins. */
function velocita_builder_seo_integration() {
	if ( defined( 'WPSEO_VERSION' ) ) {
		return 'yoast';
	}
	if ( defined( 'RANK_MATH_VERSION' ) ) {
		return 'rankmath';
	}
	if ( defined( 'AIOSEO_VERSION' ) || defined( 'AIOSEOP_VERSION' ) ) {
		return 'aioseo';
	}
	if ( defined( 'SEOPRESS_VERSION' ) ) {
		return 'seopress';
	}
	if ( defined( 'THE_SEO_FRAMEWORK_VERSION' ) ) {
		return 'the-seo-framework';
	}
	if ( defined( 'SMARTCRAWL_VERSION' ) ) {
		return 'smartcrawl';
	}
	if ( defined( 'SLIM_SEO_VERSION' ) ) {
		return 'slim-seo';
	}
	return '';
}

/**
 * Devuelve el valor SEO del campo si esta configurado; si no, el valor que
 * traia el plugin. Se usa en los filtros de Yoast/Rank Math.
 */
function velocita_builder_seo_replace_current( $value, $field ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || ! isset( $seo[ $field ] ) || '' === $seo[ $field ] ) {
		return $value;
	}
	return $seo[ $field ];
}

/* -------------------------------------------------------------------------
   Sin plugin SEO
   ------------------------------------------------------------------------- */

function velocita_builder_seo_filter_document_title( $title ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || '' === $seo['title'] ) {
		return $title;
	}
	return $seo['title'];
}

function velocita_builder_seo_filter_document_title_parts( $parts ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || '' === $seo['title'] ) {
		return $parts;
	}
	$parts['title'] = $seo['title'];
	unset( $parts['site'], $parts['tagline'] );
	return $parts;
}

/**
 * Metadatos propios en wp_head (prioridad 0 para retirar antes las etiquetas
 * que WordPress imprime por defecto: rel_canonical y wp_robots).
 */
function velocita_builder_seo_output_head() {
	if ( '' !== velocita_builder_seo_integration() ) {
		return;
	}
	$post = velocita_builder_seo_current_post();
	if ( ! $post ) {
		return;
	}
	$seo = velocita_builder_seo_get_meta( $post->ID );
	if ( '' === $seo['title'] && '' === $seo['description'] && '' === $seo['canonical'] && '' === $seo['image'] && ! $seo['noindex'] ) {
		return;
	}

	$title       = '' !== $seo['title'] ? $seo['title'] : wp_strip_all_tags( (string) get_the_title( $post ) );
	$description = $seo['description'];
	$canonical   = $seo['canonical'];
	$image       = $seo['image'];
	$noindex     = $seo['noindex'];
	$url         = '' !== $canonical ? $canonical : get_permalink( $post );

	if ( '' !== $description ) {
		echo '<meta name="description" content="' . esc_attr( $description ) . "\">\n";
	}

	if ( '' !== $canonical ) {
		// WordPress imprime su propio canonical en wp_head; se sustituye, no se
		// duplica.
		remove_action( 'wp_head', 'rel_canonical' );
		echo '<link rel="canonical" href="' . esc_url( $canonical ) . "\">\n";
	}

	if ( $noindex ) {
		// wp_robots (prioridad 1) imprimiria max-image-preview; se reemplaza por
		// una sola etiqueta con noindex.
		remove_action( 'wp_head', 'wp_robots', 1 );
		echo '<meta name="robots" content="noindex, follow, max-image-preview:large">' . "\n";
	}

	$has_social = '' !== $seo['title'] || '' !== $description || '' !== $image;
	if ( ! $has_social ) {
		return;
	}

	$og_type = is_singular( 'post' ) ? 'article' : 'website';
	echo '<meta property="og:type" content="' . esc_attr( $og_type ) . "\">\n";
	if ( '' !== $title ) {
		echo '<meta property="og:title" content="' . esc_attr( $title ) . "\">\n";
	}
	if ( '' !== $description ) {
		echo '<meta property="og:description" content="' . esc_attr( $description ) . "\">\n";
	}
	if ( '' !== $url ) {
		echo '<meta property="og:url" content="' . esc_url( $url ) . "\">\n";
	}
	if ( '' !== $image ) {
		echo '<meta property="og:image" content="' . esc_url( $image ) . "\">\n";
	}
	$site_name = wp_strip_all_tags( (string) get_bloginfo( 'name', 'display' ) );
	if ( '' !== $site_name ) {
		echo '<meta property="og:site_name" content="' . esc_attr( $site_name ) . "\">\n";
	}

	echo '<meta name="twitter:card" content="' . ( '' !== $image ? 'summary_large_image' : 'summary' ) . "\">\n";
	if ( '' !== $title ) {
		echo '<meta name="twitter:title" content="' . esc_attr( $title ) . "\">\n";
	}
	if ( '' !== $description ) {
		echo '<meta name="twitter:description" content="' . esc_attr( $description ) . "\">\n";
	}
	if ( '' !== $image ) {
		echo '<meta name="twitter:image" content="' . esc_url( $image ) . "\">\n";
	}
}

/**
 * Aplica noindex al formato de robots del plugin SEO. Yoast y Rank Math
 * entregan un string en unas versiones y un array (clave => directiva) en
 * otras; se cubren ambos sin romper el formato recibido.
 */
function velocita_builder_seo_robots_with_noindex( $robots ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || ! $seo['noindex'] ) {
		return $robots;
	}
	if ( ! is_array( $robots ) ) {
		return 'noindex, follow';
	}
	foreach ( $robots as $key => $value ) {
		if ( is_string( $value ) && in_array( strtolower( $value ), array( 'index', 'noindex' ), true ) ) {
			unset( $robots[ $key ] );
		} elseif ( is_string( $key ) && in_array( strtolower( $key ), array( 'index', 'noindex' ), true ) ) {
			unset( $robots[ $key ] );
		}
	}
	$robots['index'] = 'noindex';
	if ( ! isset( $robots['follow'] ) ) {
		$robots['follow'] = 'follow';
	}
	return $robots;
}

/* -------------------------------------------------------------------------
   Yoast SEO
   ------------------------------------------------------------------------- */

function velocita_builder_seo_yoast_robots( $robots ) {
	return velocita_builder_seo_robots_with_noindex( $robots );
}

function velocita_builder_seo_register_yoast() {
	add_filter( 'wpseo_title', function ( $title ) { return velocita_builder_seo_replace_current( $title, 'title' ); }, 20 );
	add_filter( 'wpseo_metadesc', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'wpseo_canonical', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'canonical' ); }, 20 );
	add_filter( 'wpseo_robots', 'velocita_builder_seo_yoast_robots', 20 );
	add_filter( 'wpseo_opengraph_title', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'title' ); }, 20 );
	add_filter( 'wpseo_opengraph_desc', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'wpseo_opengraph_image', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'image' ); }, 20 );
	add_filter( 'wpseo_opengraph_url', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'canonical' ); }, 20 );
	add_filter( 'wpseo_twitter_title', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'title' ); }, 20 );
	add_filter( 'wpseo_twitter_description', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'wpseo_twitter_image', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'image' ); }, 20 );
}

/* -------------------------------------------------------------------------
   Rank Math
   ------------------------------------------------------------------------- */

/**
 * Rank Math entrega los robots como array (clave => directiva) en versiones
 * recientes y como string en otras. Se cubren ambos formatos.
 */
function velocita_builder_seo_rankmath_robots( $robots ) {
	return velocita_builder_seo_robots_with_noindex( $robots );
}

function velocita_builder_seo_register_rankmath() {
	add_filter( 'rank_math/frontend/title', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'title' ); }, 20 );
	add_filter( 'rank_math/frontend/description', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'rank_math/frontend/canonical', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'canonical' ); }, 20 );
	add_filter( 'rank_math/frontend/robots', 'velocita_builder_seo_rankmath_robots', 20 );
	add_filter( 'rank_math/opengraph/facebook/title', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'title' ); }, 20 );
	add_filter( 'rank_math/opengraph/facebook/description', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'rank_math/opengraph/facebook/image', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'image' ); }, 20 );
	add_filter( 'rank_math/opengraph/facebook/url', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'canonical' ); }, 20 );
	add_filter( 'rank_math/opengraph/twitter/title', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'title' ); }, 20 );
	add_filter( 'rank_math/opengraph/twitter/description', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'rank_math/opengraph/twitter/image', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'image' ); }, 20 );
}

/* -------------------------------------------------------------------------
   Registro
   ------------------------------------------------------------------------- */

function velocita_builder_seo_register_hooks() {
	if ( is_admin() ) {
		return;
	}

	$plugin = velocita_builder_seo_integration();
	if ( 'yoast' === $plugin ) {
		velocita_builder_seo_register_yoast();
		return;
	}
	if ( 'rankmath' === $plugin ) {
		velocita_builder_seo_register_rankmath();
		return;
	}
	// AIOSEO/SEOPress/The SEO Framework u otro plugin conocido: no se imprime
	// nada para no duplicar. Ver la nota de integracion al inicio del archivo.
	if ( '' !== $plugin ) {
		return;
	}

	add_filter( 'pre_get_document_title', 'velocita_builder_seo_filter_document_title', 20 );
	add_filter( 'document_title_parts', 'velocita_builder_seo_filter_document_title_parts', 20 );
	add_action( 'wp_head', 'velocita_builder_seo_output_head', 0 );
}

add_action( 'init', 'velocita_builder_seo_register_hooks', 20 );
