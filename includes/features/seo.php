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
 * - AIOSEO 4/5: aioseo_title, aioseo_description, aioseo_canonical_url,
 *   aioseo_robots_meta, aioseo_facebook_tags y aioseo_twitter_tags.
 * - SEOPress: seopress_titles_* y seopress_social_*; sus filtros entregan la
 *   etiqueta completa, por lo que se reemplaza el atributo, no se duplica.
 * - The SEO Framework: titulo y descripcion por sus filtros; canonical
 *   reemplazando su generador en the_seo_framework_meta_generators y robots
 *   por the_seo_framework_robots_meta_array.
 * - SmartCrawl y Slim SEO: se detectan y se omite la salida propia; no se
 *   encontraron filtros publicos estables para estos cinco campos.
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
	$canonical = velocita_builder_sanitize_seo_canonical( get_post_meta( $post_id, $keys['canonical'], true ) );
	$noindex   = '1' === (string) get_post_meta( $post_id, $keys['noindex'], true );

	// P2-08: la variante de un experimento A/B nunca se indexa y apunta al
	// control como canonical (salvo que tenga un canonical propio). Asi los
	// filtros de Yoast/Rank Math/AIOSEO/SEOPress/TSF y la salida propia
	// comparten el mismo valor sin duplicar etiquetas.
	if ( function_exists( 'velocita_ab_variant_control_id' ) ) {
		$ab_control = (int) velocita_ab_variant_control_id( $post_id );
		if ( $ab_control > 0 ) {
			$noindex = true;
			if ( '' === $canonical ) {
				$canonical = (string) get_permalink( $ab_control );
			}
		}
	}

	return array(
		'title'       => velocita_builder_sanitize_seo_title( get_post_meta( $post_id, $keys['title'], true ) ),
		'description' => velocita_builder_sanitize_seo_description( get_post_meta( $post_id, $keys['description'], true ) ),
		'canonical'   => $canonical,
		'image'       => velocita_builder_sanitize_seo_image( get_post_meta( $post_id, $keys['image'], true ) ),
		'noindex'     => $noindex,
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

/**
 * Igual que el helper anterior pero para plugins cuyo array usa el nombre de
 * la directiva como clave y valor (AIOSEO, The SEO Framework). No duplica
 * noindex ni pisa un nofollow ya configurado por el plugin.
 */
function velocita_builder_seo_robots_directives_with_noindex( $robots ) {
	if ( ! is_array( $robots ) ) {
		return 'noindex, follow';
	}
	$clean = array();
	foreach ( $robots as $key => $value ) {
		$key_l   = is_string( $key ) ? strtolower( $key ) : '';
		$value_l = is_string( $value ) ? strtolower( $value ) : '';
		if ( in_array( $key_l, array( 'index', 'noindex' ), true ) || in_array( $value_l, array( 'index', 'noindex' ), true ) ) {
			continue;
		}
		$clean[ $key ] = $value;
	}
	$clean['noindex'] = 'noindex';
	if ( ! isset( $clean['follow'] ) && ! isset( $clean['nofollow'] ) ) {
		$clean['follow'] = 'follow';
	}
	return $clean;
}

/**
 * Sustituye claves de un mapa de metadatos (OG/Twitter) solo cuando el valor
 * propio esta configurado. Un valor vacio conserva el del plugin.
 */
function velocita_builder_seo_meta_map_replace( $tags, $replacements ) {
	if ( ! is_array( $tags ) || ! is_array( $replacements ) ) {
		return $tags;
	}
	foreach ( $replacements as $key => $value ) {
		if ( ! is_string( $value ) || '' === $value ) {
			continue;
		}
		$tags[ $key ] = $value;
	}
	return $tags;
}

/**
 * Cambia el valor de un atributo dentro de una etiqueta ya construida por el
 * plugin SEO. Si el valor esta vacio devuelve la etiqueta intacta; si el
 * atributo no existe lo inserta antes de cerrar la etiqueta. Evita imprimir
 * una segunda etiqueta con el mismo metadato.
 */
function velocita_builder_seo_set_tag_attribute( $tag, $attribute, $value, $is_url = false ) {
	$tag = trim( (string) $tag );
	if ( '' === $tag || '' === (string) $value ) {
		return $tag;
	}
	$escaped = $is_url ? esc_url( $value ) : esc_attr( $value );
	$pattern = '/\b' . preg_quote( $attribute, '/' ) . '\s*=\s*(["\'])(.*?)\1/i';
	if ( preg_match( $pattern, $tag ) ) {
		return preg_replace_callback(
			$pattern,
			function () use ( $attribute, $escaped ) {
				return $attribute . '="' . $escaped . '"';
			},
			$tag,
			1
		);
	}
	return preg_replace_callback(
		'/\s*\/?>$/',
		function () use ( $attribute, $escaped ) {
			return ' ' . $attribute . '="' . $escaped . '">';
		},
		$tag,
		1
	);
}

/** Etiqueta meta minima para cuando el plugin no entrega ninguna. */
function velocita_builder_seo_meta_tag( $attribute, $name, $value, $is_url = false ) {
	$content = $is_url ? esc_url( $value ) : esc_attr( $value );
	return '<meta ' . $attribute . '="' . esc_attr( $name ) . '" content="' . $content . '">';
}

/** Etiqueta canonical minima para The SEO Framework. */
function velocita_builder_seo_canonical_tag( $url ) {
	return '<link rel="canonical" href="' . esc_url( $url ) . '">';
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
   AIOSEO (All in One SEO) 4/5
   ------------------------------------------------------------------------- */

function velocita_builder_seo_aioseo_robots( $robots ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || ! $seo['noindex'] ) {
		return $robots;
	}
	return velocita_builder_seo_robots_directives_with_noindex( $robots );
}

function velocita_builder_seo_aioseo_facebook_tags( $tags ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo ) {
		return $tags;
	}
	$tags = velocita_builder_seo_meta_map_replace(
		$tags,
		array(
			'og:title'       => $seo['title'],
			'og:description' => $seo['description'],
			'og:url'         => $seo['canonical'],
			'og:image'       => $seo['image'],
		)
	);
	// Las dimensiones/alt del plugin describen su imagen, no la nuestra.
	if ( is_array( $tags ) && '' !== $seo['image'] ) {
		foreach ( array( 'og:image:secure_url', 'og:image:width', 'og:image:height', 'og:image:type', 'og:image:alt' ) as $key ) {
			unset( $tags[ $key ] );
		}
	}
	return $tags;
}

function velocita_builder_seo_aioseo_twitter_tags( $tags ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo ) {
		return $tags;
	}
	return velocita_builder_seo_meta_map_replace(
		$tags,
		array(
			'twitter:title'       => $seo['title'],
			'twitter:description' => $seo['description'],
			'twitter:image'       => $seo['image'],
		)
	);
}

function velocita_builder_seo_register_aioseo() {
	add_filter( 'aioseo_title', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'title' ); }, 20 );
	add_filter( 'aioseo_description', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'aioseo_canonical_url', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'canonical' ); }, 20 );
	add_filter( 'aioseo_robots_meta', 'velocita_builder_seo_aioseo_robots', 20 );
	add_filter( 'aioseo_facebook_tags', 'velocita_builder_seo_aioseo_facebook_tags', 20 );
	add_filter( 'aioseo_twitter_tags', 'velocita_builder_seo_aioseo_twitter_tags', 20 );
}

/* -------------------------------------------------------------------------
   SEOPress
   ------------------------------------------------------------------------- */

/**
 * Los filtros sociales de SEOPress entregan la etiqueta HTML completa. Se
 * reemplaza su atributo content para no imprimir una segunda etiqueta.
 */
function velocita_builder_seo_seopress_tag( $tag, $field, $attribute, $name, $is_url = false ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || ! isset( $seo[ $field ] ) || '' === $seo[ $field ] ) {
		return $tag;
	}
	$tag = trim( (string) $tag );
	if ( '' === $tag ) {
		return velocita_builder_seo_meta_tag( $attribute, $name, $seo[ $field ], $is_url );
	}
	return velocita_builder_seo_set_tag_attribute( $tag, 'content', $seo[ $field ], $is_url );
}

function velocita_builder_seo_seopress_canonical( $tag ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || '' === $seo['canonical'] ) {
		return $tag;
	}
	$tag = trim( (string) $tag );
	if ( '' === $tag ) {
		return velocita_builder_seo_canonical_tag( $seo['canonical'] );
	}
	return velocita_builder_seo_set_tag_attribute( $tag, 'href', $seo['canonical'], true );
}

function velocita_builder_seo_seopress_robots( $tag ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || ! $seo['noindex'] ) {
		return $tag;
	}
	$robots = 'noindex, follow, max-image-preview:large';
	$tag    = trim( (string) $tag );
	if ( '' === $tag ) {
		return velocita_builder_seo_meta_tag( 'name', 'robots', $robots );
	}
	return velocita_builder_seo_set_tag_attribute( $tag, 'content', $robots );
}

function velocita_builder_seo_seopress_twitter_card( $tag ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || '' === $seo['image'] ) {
		return $tag;
	}
	$card = 'summary_large_image';
	$tag  = trim( (string) $tag );
	if ( '' === $tag ) {
		return velocita_builder_seo_meta_tag( 'name', 'twitter:card', $card );
	}
	return velocita_builder_seo_set_tag_attribute( $tag, 'content', $card );
}

function velocita_builder_seo_register_seopress() {
	add_filter( 'seopress_titles_title', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'title' ); }, 20 );
	add_filter( 'seopress_titles_desc', function ( $value ) { return velocita_builder_seo_replace_current( $value, 'description' ); }, 20 );
	add_filter( 'seopress_titles_canonical', 'velocita_builder_seo_seopress_canonical', 20 );
	add_filter( 'seopress_titles_canonical_on_noindex', function ( $allow ) {
		$seo = velocita_builder_seo_meta_for_current();
		return ( $seo && '' !== $seo['canonical'] ) ? true : $allow;
	}, 20 );
	add_filter( 'seopress_titles_robots', 'velocita_builder_seo_seopress_robots', 20 );
	add_filter( 'seopress_social_og_title', function ( $tag ) { return velocita_builder_seo_seopress_tag( $tag, 'title', 'property', 'og:title' ); }, 20 );
	add_filter( 'seopress_social_og_desc', function ( $tag ) { return velocita_builder_seo_seopress_tag( $tag, 'description', 'property', 'og:description' ); }, 20 );
	add_filter( 'seopress_social_og_url', function ( $tag ) { return velocita_builder_seo_seopress_tag( $tag, 'canonical', 'property', 'og:url', true ); }, 20 );
	add_filter( 'seopress_social_og_thumb', function ( $tag ) { return velocita_builder_seo_seopress_tag( $tag, 'image', 'property', 'og:image', true ); }, 20 );
	add_filter( 'seopress_social_twitter_card_title', function ( $tag ) { return velocita_builder_seo_seopress_tag( $tag, 'title', 'name', 'twitter:title' ); }, 20 );
	add_filter( 'seopress_social_twitter_card_desc', function ( $tag ) { return velocita_builder_seo_seopress_tag( $tag, 'description', 'name', 'twitter:description' ); }, 20 );
	add_filter( 'seopress_social_twitter_card_thumb', function ( $tag ) { return velocita_builder_seo_seopress_tag( $tag, 'image', 'name', 'twitter:image', true ); }, 20 );
	add_filter( 'seopress_social_twitter_card_summary', 'velocita_builder_seo_seopress_twitter_card', 20 );
}

/* -------------------------------------------------------------------------
   The SEO Framework
   ------------------------------------------------------------------------- */

/**
 * TSF no expone un filtro publico solo para el canonical. Se reemplaza el
 * generador de canonical dentro de the_seo_framework_meta_generators; TSF
 * consume esos callbacks, conserva prev/next/shortlink y evita duplicados.
 * Si el generador no esta en la lista, se agrega uno propio.
 */
function velocita_builder_seo_tsf_meta_generators( $generators, $pools = array() ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || '' === $seo['canonical'] || ! is_array( $generators ) ) {
		return $generators;
	}
	$canonical = $seo['canonical'];
	$replace   = function () use ( $canonical ) {
		yield 'canonical' => array(
			'tag'        => 'link',
			'attributes' => array(
				'rel'  => 'canonical',
				'href' => $canonical,
			),
		);
	};
	$found = false;
	foreach ( $generators as $key => $callback ) {
		if ( is_array( $callback ) && isset( $callback[1] ) && 'generate_canonical_url' === $callback[1] ) {
			$generators[ $key ] = $replace;
			$found              = true;
		}
	}
	if ( ! $found ) {
		$generators[] = $replace;
	}
	return $generators;
}

function velocita_builder_seo_tsf_robots( $meta, $args = null, $options = null ) {
	$seo = velocita_builder_seo_meta_for_current();
	if ( ! $seo || ! $seo['noindex'] ) {
		return $meta;
	}
	return velocita_builder_seo_robots_directives_with_noindex( $meta );
}

function velocita_builder_seo_register_tsf() {
	add_filter( 'the_seo_framework_pre_get_document_title', function ( $title ) { return velocita_builder_seo_replace_current( $title, 'title' ); }, 20, 2 );
	add_filter( 'the_seo_framework_custom_field_description', function ( $description ) { return velocita_builder_seo_replace_current( $description, 'description' ); }, 20, 2 );
	add_filter( 'the_seo_framework_generated_description', function ( $description ) { return velocita_builder_seo_replace_current( $description, 'description' ); }, 20, 3 );
	add_filter( 'the_seo_framework_robots_meta_array', 'velocita_builder_seo_tsf_robots', 20, 3 );
	add_filter( 'the_seo_framework_meta_generators', 'velocita_builder_seo_tsf_meta_generators', 20, 2 );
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
	if ( 'aioseo' === $plugin ) {
		velocita_builder_seo_register_aioseo();
		return;
	}
	if ( 'seopress' === $plugin ) {
		velocita_builder_seo_register_seopress();
		return;
	}
	if ( 'the-seo-framework' === $plugin ) {
		velocita_builder_seo_register_tsf();
		return;
	}
	// SmartCrawl/Slim SEO u otro plugin conocido: no se imprime nada para no
	// duplicar. No hay filtros publicos estables para estos campos.
	if ( '' !== $plugin ) {
		return;
	}

	add_filter( 'pre_get_document_title', 'velocita_builder_seo_filter_document_title', 20 );
	add_filter( 'document_title_parts', 'velocita_builder_seo_filter_document_title_parts', 20 );
	add_action( 'wp_head', 'velocita_builder_seo_output_head', 0 );
}

add_action( 'init', 'velocita_builder_seo_register_hooks', 20 );
