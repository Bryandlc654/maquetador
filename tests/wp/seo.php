<?php
/**
 * Tests de integracion de la Etapa 3 (SEO por pagina) en un WordPress real.
 *
 * Ejecutar SOLO en un sitio de pruebas (crea y borra contenido temporal):
 *   wp eval-file tests/wp/seo.php --user=<id-admin>
 *
 * Comprueba persistencia de los meta _velocita_seo_*, exposicion en
 * saved_pages, salida propia (title/description/canonical/robots/OG/Twitter),
 * escape de XSS, canonical invalido/normalizado, noindex, permisos sin
 * edit_post y limpieza. Sale con codigo 1 si algun test falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/seo.php --user=<admin>\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Seo_Die extends Exception {}
add_filter( 'wp_die_ajax_handler', function () { return function () { throw new VB_Seo_Die(); }; } );

$GLOBALS['vb_seo_ok']      = 0;
$GLOBALS['vb_seo_fail']    = array();
$GLOBALS['vb_seo_created'] = array();
$GLOBALS['vb_seo_permissions_touched'] = false;
$GLOBALS['vb_seo_permissions_backup']  = null;
$admin_id     = get_current_user_id();
$author_id    = 0;
$query_backup = array( $GLOBALS['wp_query'] ?? null, $GLOBALS['wp_the_query'] ?? null );

function vb_seo_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_seo_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_seo_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Llama a un handler AJAX con $_POST como lo deja WordPress (con barras). */
function vb_seo_ajax( $fn, array $post, $nonce_action = 'velocita_builder_action', $nonce_field = 'nonce' ) {
	$_POST = $_REQUEST = wp_slash( array_merge( array( $nonce_field => wp_create_nonce( $nonce_action ) ), $post ) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Seo_Die $e ) {
	}
	return json_decode( ob_get_clean(), true );
}

function vb_seo_reset_limits() {
	foreach ( array( 'save_page', 'autosave', 'rest_autosave' ) as $action ) {
		delete_transient( 'velocita_rl_' . $action . '_' . get_current_user_id() );
	}
}

function vb_seo_fixture( $type, $status, $title, $elements ) {
	$id = wp_insert_post( array( 'post_type' => $type, 'post_status' => $status, 'post_title' => $title ) );
	if ( is_wp_error( $id ) || ! $id ) {
		throw new Exception( 'No se pudo crear el fixture ' . $type . ': ' . ( is_wp_error( $id ) ? $id->get_error_message() : 'id 0' ) );
	}
	update_post_meta( $id, '_velocita_elements_json', wp_slash( wp_json_encode( $elements ) ) );
	$GLOBALS['vb_seo_created'][] = $id;
	return $id;
}

function vb_seo_save( $pid, array $seo, $elements = null ) {
	if ( null === $elements ) {
		$elements = array(
			array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'SEO' ), 'style' => array() ),
		);
	}
	vb_seo_reset_limits();
	return vb_seo_ajax( 'velocita_builder_ajax_save_page', array_merge(
		array(
			'post_id'  => (string) $pid,
			'title'    => 'VB SEO TEST',
			'status'   => 'draft',
			'elements' => wp_json_encode( $elements ),
		),
		$seo
	) );
}

/**
 * Monta una consulta principal falsa con la pagina como objeto consultado.
 * Restaura $wp_query/$wp_the_query al salir, incluso si el callback falla.
 */
function vb_seo_with_page( $id, callable $fn, array $flags = array() ) {
	$post = get_post( $id );
	if ( ! $post instanceof WP_Post ) {
		throw new Exception( 'No existe la pagina ' . $id );
	}
	$backup_query     = $GLOBALS['wp_query'] ?? null;
	$backup_the_query = $GLOBALS['wp_the_query'] ?? null;

	$query                    = new WP_Query();
	$query->queried_object    = $post;
	$query->queried_object_id = (int) $id;
	$query->is_page           = true;
	$query->is_singular       = true;
	$query->in_the_loop       = true;
	$query->is_feed           = ! empty( $flags['feed'] );
	if ( array_key_exists( 'singular', $flags ) ) {
		$query->is_singular = (bool) $flags['singular'];
	}

	$GLOBALS['wp_query']     = $query;
	$GLOBALS['wp_the_query'] = $query;

	try {
		return $fn();
	} finally {
		$GLOBALS['wp_query']     = $backup_query;
		$GLOBALS['wp_the_query'] = $backup_the_query;
	}
}

function vb_seo_output( $id, array $flags = array() ) {
	return vb_seo_with_page( $id, function () {
		ob_start();
		velocita_builder_seo_output_head();
		return ob_get_clean();
	}, $flags );
}

function vb_seo_meta( $id, $key ) {
	return (string) get_post_meta( $id, $key, true );
}

try {
	$pid = vb_seo_fixture( 'page', 'draft', 'VB SEO TEST', array(
		array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'SEO' ), 'style' => array() ),
	) );
	$pid_empty = vb_seo_fixture( 'page', 'draft', 'VB SEO EMPTY', array(
		array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'Sin SEO' ), 'style' => array() ),
	) );

	WP_CLI::log( 'Persistencia y exposicion en saved_pages' );
	$r = vb_seo_save( $pid, array(
		'seo_title'       => 'Guia de precios | Velocita',
		'seo_description' => 'Descubre planes, precios y como empezar hoy.',
		'seo_canonical'   => '/precios?plan=pro',
		'seo_image_url'   => 'https://cdn.example.test/og-precios.jpg',
		'seo_noindex'     => '1',
	) );
	vb_seo_t( 'save_page responde success', ! empty( $r['success'] ), wp_json_encode( $r ) );
	vb_seo_t( 'meta title persistido', 'Guia de precios | Velocita' === vb_seo_meta( $pid, '_velocita_seo_title' ) );
	vb_seo_t( 'meta description persistida', 'Descubre planes, precios y como empezar hoy.' === vb_seo_meta( $pid, '_velocita_seo_description' ) );
	vb_seo_t( 'canonical relativo normalizado a URL absoluta', esc_url_raw( home_url( '/precios?plan=pro' ) ) === vb_seo_meta( $pid, '_velocita_seo_canonical' ), vb_seo_meta( $pid, '_velocita_seo_canonical' ) );
	vb_seo_t( 'meta image persistida', 'https://cdn.example.test/og-precios.jpg' === vb_seo_meta( $pid, '_velocita_seo_image' ) );
	vb_seo_t( 'meta noindex persistida', '1' === vb_seo_meta( $pid, '_velocita_seo_noindex' ) );

	$page_data = velocita_builder_get_page_data( $pid );
	vb_seo_t( 'get_page_data expone seoTitle', 'Guia de precios | Velocita' === ( $page_data['seoTitle'] ?? '' ) );
	vb_seo_t( 'get_page_data expone seoDescription', 'Descubre planes, precios y como empezar hoy.' === ( $page_data['seoDescription'] ?? '' ) );
	vb_seo_t( 'get_page_data expone seoCanonical', esc_url_raw( home_url( '/precios?plan=pro' ) ) === ( $page_data['seoCanonical'] ?? '' ) );
	vb_seo_t( 'get_page_data expone seoImageUrl', 'https://cdn.example.test/og-precios.jpg' === ( $page_data['seoImageUrl'] ?? '' ) );
	vb_seo_t( 'get_page_data expone seoNoindex booleano', true === ( $page_data['seoNoindex'] ?? null ) );

	$saved_pages = velocita_builder_get_saved_pages_data( true );
	$found       = null;
	foreach ( $saved_pages as $saved_page ) {
		if ( (string) ( $saved_page['id'] ?? '' ) === (string) $pid ) {
			$found = $saved_page;
			break;
		}
	}
	vb_seo_t( 'saved_pages incluye la pagina con SEO', is_array( $found ) && isset( $found['seoTitle'], $found['seoDescription'], $found['seoCanonical'], $found['seoImageUrl'], $found['seoNoindex'] ) );

	$native = '' === velocita_builder_seo_integration();
	if ( $native ) {
		WP_CLI::log( 'Salida frontend sin plugin SEO' );
		$canonical_meta = vb_seo_meta( $pid, '_velocita_seo_canonical' );
		$had_rel        = false !== has_action( 'wp_head', 'rel_canonical' );
		$had_robots     = false !== has_action( 'wp_head', 'wp_robots' );
		$html           = vb_seo_output( $pid );

		vb_seo_t( 'imprime meta description', false !== strpos( $html, '<meta name="description" content="Descubre planes, precios y como empezar hoy.">' ), $html );
		vb_seo_t( 'imprime canonical', false !== strpos( $html, '<link rel="canonical" href="' . esc_url( $canonical_meta ) . '">' ), $html );
		vb_seo_t( 'imprime robots noindex', false !== strpos( $html, '<meta name="robots" content="noindex, follow' ), $html );
		vb_seo_t( 'imprime og:type', false !== strpos( $html, '<meta property="og:type" content="website">' ), $html );
		vb_seo_t( 'imprime og:title', false !== strpos( $html, '<meta property="og:title" content="Guia de precios | Velocita">' ), $html );
		vb_seo_t( 'imprime og:description', false !== strpos( $html, '<meta property="og:description" content="Descubre planes, precios y como empezar hoy.">' ), $html );
		vb_seo_t( 'imprime og:url con canonical', false !== strpos( $html, '<meta property="og:url" content="' . esc_url( $canonical_meta ) . '">' ), $html );
		vb_seo_t( 'imprime og:image', false !== strpos( $html, '<meta property="og:image" content="https://cdn.example.test/og-precios.jpg">' ), $html );
		vb_seo_t( 'imprime twitter:card large', false !== strpos( $html, '<meta name="twitter:card" content="summary_large_image">' ), $html );
		vb_seo_t( 'imprime twitter:image', false !== strpos( $html, '<meta name="twitter:image" content="https://cdn.example.test/og-precios.jpg">' ), $html );
		if ( $had_rel ) {
			vb_seo_t( 'el canonical propio reemplaza al de WordPress', false === has_action( 'wp_head', 'rel_canonical' ) );
			add_action( 'wp_head', 'rel_canonical' );
		}
		if ( $had_robots ) {
			vb_seo_t( 'los robots propios reemplazan a wp_robots', false === has_action( 'wp_head', 'wp_robots' ) );
			add_action( 'wp_head', 'wp_robots', 1 );
		}

		$title = vb_seo_with_page( $pid, function () {
			return velocita_builder_seo_filter_document_title( 'Titulo original' );
		} );
		vb_seo_t( 'filtro de title usa seoTitle', 'Guia de precios | Velocita' === $title, var_export( $title, true ) );
		vb_seo_t( 'hook pre_get_document_title registrado', false !== has_filter( 'pre_get_document_title', 'velocita_builder_seo_filter_document_title' ) );
		vb_seo_t( 'hook document_title_parts registrado', false !== has_filter( 'document_title_parts', 'velocita_builder_seo_filter_document_title_parts' ) );
		vb_seo_t( 'hook wp_head registrado', false !== has_action( 'wp_head', 'velocita_builder_seo_output_head' ) );
		$parts = vb_seo_with_page( $pid, function () {
			return velocita_builder_seo_filter_document_title_parts( array( 'title' => 'Titulo original', 'site' => 'Sitio' ) );
		} );
		vb_seo_t( 'document_title_parts reemplaza title y quita site', 'Guia de precios | Velocita' === ( $parts['title'] ?? '' ) && ! isset( $parts['site'] ) );
	} else {
		WP_CLI::log( 'Plugin SEO detectado (' . velocita_builder_seo_integration() . '): se comprueba que no se duplique salida propia' );
		vb_seo_t( 'plugin SEO activo: no se imprime salida propia', '' === trim( vb_seo_output( $pid ) ) );

		$plugin         = velocita_builder_seo_integration();
		$seo_canonical  = vb_seo_meta( $pid, '_velocita_seo_canonical' );
		$plugin_title   = 'Titulo del plugin';
		$plugin_canon   = 'https://plugin.example/canonical';

		if ( 'aioseo' === $plugin ) {
			$value = vb_seo_with_page( $pid, function () use ( $plugin_title ) {
				return apply_filters( 'aioseo_title', $plugin_title );
			} );
			vb_seo_t( 'aioseo aplica el title propio', 'Guia de precios | Velocita' === $value, var_export( $value, true ) );

			$value = vb_seo_with_page( $pid, function () use ( $plugin_title ) {
				return apply_filters( 'aioseo_description', $plugin_title );
			} );
			vb_seo_t( 'aioseo aplica la description propia', 'Descubre planes, precios y como empezar hoy.' === $value, var_export( $value, true ) );

			$value = vb_seo_with_page( $pid, function () use ( $plugin_canon ) {
				return apply_filters( 'aioseo_canonical_url', $plugin_canon );
			} );
			vb_seo_t( 'aioseo aplica el canonical propio', $seo_canonical === $value, var_export( $value, true ) );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'aioseo_robots_meta', array( 'noindex' => '', 'max-image-preview' => 'max-image-preview:large' ) );
			} );
			vb_seo_t( 'aioseo aplica noindex sin duplicar', isset( $value['noindex'] ) && 'noindex' === $value['noindex'] && ! isset( $value['follow'] ), wp_json_encode( $value ) );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'aioseo_facebook_tags', array( 'og:title' => 'Plugin', 'og:description' => 'Plugin', 'og:image:width' => '1200' ) );
			} );
			vb_seo_t(
				'aioseo reemplaza og:title/og:description y limpia dimensiones',
				'Guia de precios | Velocita' === ( $value['og:title'] ?? '' )
					&& 'Descubre planes, precios y como empezar hoy.' === ( $value['og:description'] ?? '' )
					&& ! isset( $value['og:image:width'] ),
				wp_json_encode( $value )
			);

			$value = vb_seo_with_page( $pid_empty, function () use ( $plugin_title ) {
				return apply_filters( 'aioseo_title', $plugin_title );
			} );
			vb_seo_t( 'aioseo sin SEO conserva el title del plugin', $plugin_title === $value );
			$value = vb_seo_with_page( $pid_empty, function () use ( $plugin_canon ) {
				return apply_filters( 'aioseo_canonical_url', $plugin_canon );
			} );
			vb_seo_t( 'aioseo sin SEO conserva el canonical del plugin', $plugin_canon === $value );
		}

		if ( 'seopress' === $plugin ) {
			$value = vb_seo_with_page( $pid, function () use ( $plugin_title ) {
				return apply_filters( 'seopress_titles_title', $plugin_title );
			} );
			vb_seo_t( 'seopress aplica el title propio', 'Guia de precios | Velocita' === $value, var_export( $value, true ) );

			$value = vb_seo_with_page( $pid, function () use ( $plugin_title ) {
				return apply_filters( 'seopress_titles_desc', $plugin_title );
			} );
			vb_seo_t( 'seopress aplica la description propia', 'Descubre planes, precios y como empezar hoy.' === $value, var_export( $value, true ) );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'seopress_titles_canonical', '<link rel="canonical" href="https://plugin.example/viejo">' );
			} );
			vb_seo_t( 'seopress canonical unico y propio', false !== strpos( $value, $seo_canonical ) && 1 === substr_count( $value, 'href=' ), $value );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'seopress_titles_canonical_on_noindex', false );
			} );
			vb_seo_t( 'seopress emite canonical en noindex si hay uno propio', true === $value );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'seopress_social_og_title', '<meta property="og:title" content="Plugin">' );
			} );
			vb_seo_t( 'seopress og:title unico y propio', false !== strpos( $value, 'content="Guia de precios | Velocita"' ) && 1 === substr_count( $value, 'content=' ), $value );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'seopress_titles_robots', '<meta name="robots" content="index, follow">' );
			} );
			vb_seo_t( 'seopress robots noindex unico', false !== strpos( $value, 'noindex' ) && 1 === substr_count( $value, 'content=' ), $value );

			$value = vb_seo_with_page( $pid_empty, function () use ( $plugin_title ) {
				return apply_filters( 'seopress_titles_title', $plugin_title );
			} );
			vb_seo_t( 'seopress sin SEO conserva el title del plugin', $plugin_title === $value );

			$value = vb_seo_with_page( $pid_empty, function () {
				return apply_filters( 'seopress_titles_canonical', '<link rel="canonical" href="https://plugin.example/viejo">' );
			} );
			vb_seo_t( 'seopress sin canonical conserva la etiqueta del plugin', false !== strpos( $value, 'https://plugin.example/viejo' ) );
		}

		if ( 'the-seo-framework' === $plugin ) {
			$value = vb_seo_with_page( $pid, function () use ( $plugin_title ) {
				return apply_filters( 'the_seo_framework_pre_get_document_title', $plugin_title );
			} );
			vb_seo_t( 'tsf aplica el title propio', 'Guia de precios | Velocita' === $value, var_export( $value, true ) );

			$value = vb_seo_with_page( $pid, function () use ( $plugin_title ) {
				return apply_filters( 'the_seo_framework_custom_field_description', $plugin_title );
			} );
			vb_seo_t( 'tsf aplica la description propia', 'Descubre planes, precios y como empezar hoy.' === $value, var_export( $value, true ) );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'the_seo_framework_robots_meta_array', array( 'noindex' => '', 'max-image-preview' => 'max-image-preview:large' ) );
			} );
			vb_seo_t( 'tsf aplica noindex sin duplicar', isset( $value['noindex'] ) && 'noindex' === $value['noindex'] && ! isset( $value['follow'] ), wp_json_encode( $value ) );

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'the_seo_framework_meta_generators', array(
					array( 'The_SEO_Framework\Front\Meta\Generator\URI', 'generate_canonical_url' ),
					array( 'The_SEO_Framework\Front\Meta\Generator\URI', 'generate_shortlink' ),
				) );
			} );
			$tags = array();
			if ( isset( $value[0] ) && is_callable( $value[0] ) ) {
				foreach ( $value[0]() as $tag_id => $tag ) {
					$tags[ $tag_id ] = $tag;
				}
			}
			vb_seo_t(
				'tsf canonical unico y propio',
				$seo_canonical === ( $tags['canonical']['attributes']['href'] ?? '' ) && is_array( $value[1] ) && 'generate_shortlink' === $value[1][1],
				wp_json_encode( $tags )
			);

			$value = vb_seo_with_page( $pid, function () {
				return apply_filters( 'the_seo_framework_meta_generators', array() );
			} );
			$tags  = array();
			if ( isset( $value[0] ) && is_callable( $value[0] ) ) {
				foreach ( $value[0]() as $tag_id => $tag ) {
					$tags[ $tag_id ] = $tag;
				}
			}
			vb_seo_t( 'tsf agrega canonical si no lo genero', isset( $tags['canonical']['attributes']['href'] ), wp_json_encode( $tags ) );

			$value = vb_seo_with_page( $pid_empty, function () use ( $plugin_title ) {
				return apply_filters( 'the_seo_framework_pre_get_document_title', $plugin_title );
			} );
			vb_seo_t( 'tsf sin SEO conserva el title del plugin', $plugin_title === $value );

			$value = vb_seo_with_page( $pid_empty, function () {
				return apply_filters( 'the_seo_framework_meta_generators', array(
					array( 'The_SEO_Framework\Front\Meta\Generator\URI', 'generate_canonical_url' ),
				) );
			} );
			vb_seo_t( 'tsf sin canonical conserva su generador', is_array( $value[0] ) && 'generate_canonical_url' === $value[0][1] );
		}
	}

	WP_CLI::log( 'Escape de XSS y canonical invalido' );
	$r = vb_seo_save( $pid, array(
		'seo_title'       => '"><script>alert(1)</script>Precios',
		'seo_description' => '<img src=x onerror=alert(2)>Descripcion',
		'seo_canonical'   => 'javascript:alert(3)',
		'seo_image_url'   => 'javascript:alert(4)',
		'seo_noindex'     => '0',
	) );
	vb_seo_t( 'segundo guardado responde success', ! empty( $r['success'] ), wp_json_encode( $r ) );
	$meta_title = vb_seo_meta( $pid, '_velocita_seo_title' );
	$meta_desc  = vb_seo_meta( $pid, '_velocita_seo_description' );
	vb_seo_t( 'title sin <script> almacenado', false === stripos( $meta_title, '<script' ), $meta_title );
	vb_seo_t( 'description sin <img> almacenada', false === stripos( $meta_desc, '<img' ), $meta_desc );
	vb_seo_t( 'canonical javascript rechazado', '' === vb_seo_meta( $pid, '_velocita_seo_canonical' ) );
	vb_seo_t( 'imagen javascript rechazada', '' === vb_seo_meta( $pid, '_velocita_seo_image' ) );
	vb_seo_t( 'noindex 0 borra el meta', '' === vb_seo_meta( $pid, '_velocita_seo_noindex' ) );

	// Defensa en profundidad: aunque el meta se escriba a mano con HTML, la
	// salida debe escapar y no crear etiquetas ejecutables.
	update_post_meta( $pid, '_velocita_seo_title', '"><img src=x onerror=alert(1)>' );
	update_post_meta( $pid, '_velocita_seo_description', '"><script>alert(2)</script>' );
	if ( $native ) {
		$html = vb_seo_output( $pid );
		vb_seo_t( 'salida no contiene <img> inyectado', false === stripos( $html, '<img' ), $html );
		vb_seo_t( 'salida no contiene <script> inyectado', false === stripos( $html, '<script' ), $html );
	}

	WP_CLI::log( 'Canonical: dominio externo, protocol-relative y mismo dominio' );
	$site_host = (string) wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	$r = vb_seo_save( $pid, array( 'seo_canonical' => 'https://evil.example/pwn' ) );
	vb_seo_t( 'dominio externo rechazado', '' === vb_seo_meta( $pid, '_velocita_seo_canonical' ) );
	$r = vb_seo_save( $pid, array( 'seo_canonical' => '//evil.example/pwn' ) );
	vb_seo_t( 'protocol-relative externo rechazado', '' === vb_seo_meta( $pid, '_velocita_seo_canonical' ) );
	$r = vb_seo_save( $pid, array( 'seo_canonical' => 'https://' . $site_host . '/promo' ) );
	vb_seo_t( 'mismo dominio aceptado', 'https://' . $site_host . '/promo' === vb_seo_meta( $pid, '_velocita_seo_canonical' ), vb_seo_meta( $pid, '_velocita_seo_canonical' ) );

	WP_CLI::log( 'Noindex on/off' );
	vb_seo_save( $pid, array( 'seo_noindex' => '1' ) );
	vb_seo_t( 'noindex on persiste', '1' === vb_seo_meta( $pid, '_velocita_seo_noindex' ) );
	if ( $native ) {
		vb_seo_t( 'noindex on imprime robots', false !== strpos( vb_seo_output( $pid ), 'name="robots"' ) );
	}
	vb_seo_save( $pid, array( 'seo_noindex' => '0' ) );
	vb_seo_t( 'noindex off borra el meta', '' === vb_seo_meta( $pid, '_velocita_seo_noindex' ) );
	if ( $native ) {
		vb_seo_t( 'noindex off no imprime robots', false === strpos( vb_seo_output( $pid ), 'name="robots"' ) );
	}

	if ( $native ) {
		WP_CLI::log( 'Contextos que no deben imprimir' );
		vb_seo_save( $pid, array( 'seo_title' => 'Solo singular' ) );
		vb_seo_t( 'feed: sin salida', '' === trim( vb_seo_output( $pid, array( 'feed' => true ) ) ) );
		vb_seo_t( 'no singular: sin salida', '' === trim( vb_seo_output( $pid, array( 'singular' => false ) ) ) );
		if ( ! defined( 'REST_REQUEST' ) ) {
			define( 'REST_REQUEST', true );
		}
		vb_seo_t( 'REST: sin salida', '' === trim( vb_seo_output( $pid ) ) );
	}

	WP_CLI::log( 'Permisos: autor sin edit_post' );
	$author_id = wp_insert_user( array(
		'user_login' => 'vb_seo_author_' . wp_generate_password( 12, false, false ),
		'user_pass'  => wp_generate_password( 20, false ),
		'user_email' => 'vb-seo-' . wp_generate_password( 12, false, false ) . '@example.test',
		'role'       => 'author',
	) );
	if ( is_wp_error( $author_id ) ) {
		throw new Exception( 'No se pudo crear el usuario autor: ' . $author_id->get_error_message() );
	}

	vb_seo_save( $pid, array(
		'seo_title'       => 'Permiso SEO',
		'seo_description' => 'Solo el admin puede cambiarlo.',
		'seo_noindex'     => '0',
	) );
	$title_before = vb_seo_meta( $pid, '_velocita_seo_title' );
	$desc_before  = vb_seo_meta( $pid, '_velocita_seo_description' );

	$permissions_backup = $GLOBALS['velocita_role_permissions_cache'] ?? null;
	$GLOBALS['vb_seo_permissions_backup']  = $permissions_backup;
	$GLOBALS['vb_seo_permissions_touched'] = true;
	$GLOBALS['velocita_role_permissions_cache'] = array(
		'author' => array(
			'builder'   => true,
			'design'    => false,
			'advanced'  => false,
			'code'      => false,
			'templates' => false,
			'export'    => false,
			'import'    => false,
		),
	);

	wp_set_current_user( $author_id );
	vb_seo_reset_limits();
	$r = vb_seo_ajax( 'velocita_builder_ajax_save_page', array(
		'post_id'         => (string) $pid,
		'title'           => 'VB SEO TEST',
		'status'          => 'draft',
		'seo_title'       => 'Hackeado',
		'seo_description' => 'Hackeado',
		'seo_noindex'     => '1',
		'elements'        => wp_json_encode( array( array( 'id' => 'h1', 'type' => 'heading', 'content' => array( 'text' => 'X' ), 'style' => array() ) ) ),
	) );
	wp_set_current_user( $admin_id );
	if ( null === $permissions_backup ) {
		unset( $GLOBALS['velocita_role_permissions_cache'] );
	} else {
		$GLOBALS['velocita_role_permissions_cache'] = $permissions_backup;
	}
	$GLOBALS['vb_seo_permissions_touched'] = false;

	vb_seo_t( 'autor sin edit_post no guarda SEO', empty( $r['success'] ), wp_json_encode( $r ) );
	vb_seo_t( 'autor no cambia el title SEO', $title_before === vb_seo_meta( $pid, '_velocita_seo_title' ) );
	vb_seo_t( 'autor no cambia la description SEO', $desc_before === vb_seo_meta( $pid, '_velocita_seo_description' ) );
} catch ( Throwable $e ) {
	$GLOBALS['vb_seo_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	wp_set_current_user( $admin_id );
	$GLOBALS['wp_query']     = $query_backup[0];
	$GLOBALS['wp_the_query'] = $query_backup[1];

	if ( $GLOBALS['vb_seo_permissions_touched'] ) {
		$backup = $GLOBALS['vb_seo_permissions_backup'];
		if ( null === $backup ) {
			unset( $GLOBALS['velocita_role_permissions_cache'] );
		} else {
			$GLOBALS['velocita_role_permissions_cache'] = $backup;
		}
	}

	foreach ( array_unique( $GLOBALS['vb_seo_created'] ) as $id ) {
		foreach ( wp_get_post_revisions( $id ) as $rv ) {
			wp_delete_post_revision( $rv->ID );
		}
		wp_delete_post( $id, true );
	}

	if ( $author_id > 0 && ! is_wp_error( $author_id ) ) {
		if ( ! function_exists( 'wp_delete_user' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		wp_delete_user( $author_id );
	}

	global $wpdb;
	$ids = array_values( array_unique( array_map( 'intval', $GLOBALS['vb_seo_created'] ) ) );
	if ( $ids ) {
		$audit_table = velocita_builder_audit_table();
		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $audit_table ) ) ) === $audit_table ) {
			$placeholders = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
			$wpdb->query( $wpdb->prepare( "DELETE FROM {$audit_table} WHERE post_id IN ({$placeholders})", $ids ) );
		}
	}

	foreach ( array( 'save_page', 'autosave', 'rest_autosave' ) as $action ) {
		delete_transient( 'velocita_rl_' . $action . '_' . $admin_id );
		if ( $author_id > 0 && ! is_wp_error( $author_id ) ) {
			delete_transient( 'velocita_rl_' . $action . '_' . $author_id );
		}
	}

	WP_CLI::log( sprintf(
		'Limpieza: %d posts temporales, %d usuario temporal y auditoria de la prueba',
		count( array_unique( $GLOBALS['vb_seo_created'] ) ),
		( $author_id > 0 && ! is_wp_error( $author_id ) ) ? 1 : 0
	) );
}

$fail = count( $GLOBALS['vb_seo_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_seo_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
