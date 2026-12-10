<?php
/**
 * Bootstrap de tests unitarios: carga los modulos REALES del plugin con
 * stubs minimos de WordPress (sin base de datos ni WordPress instalado).
 * Solo sirve para funciones puras; lo que necesita WordPress de verdad se
 * prueba con tests/wp/ (wp eval-file en un sitio de pruebas).
 */

define( 'ABSPATH', __DIR__ . '/' );
define( 'VB_ROOT', dirname( __DIR__, 2 ) );

$GLOBALS['vb_test_caps']    = array();
$GLOBALS['vb_test_filters'] = array();

// --- Hooks: se registran pero no se ejecutan, salvo apply_filters. ---
function add_action( $hook, $cb, $prio = 10, $args = 1 ) { return true; }
function add_filter( $hook, $cb, $prio = 10, $args = 1 ) { $GLOBALS['vb_test_filters'][ $hook ][] = $cb; return true; }
function remove_filter( $hook, $cb ) { return true; }
function apply_filters( $hook, $value, ...$args ) {
	foreach ( $GLOBALS['vb_test_filters'][ $hook ] ?? array() as $cb ) {
		if ( is_callable( $cb ) && 0 !== strpos( $hook, 'velocita_before_save' ) ) {
			$value = $cb( $value, ...$args );
		}
	}
	return $value;
}
function do_action( ...$args ) {}

// --- Permisos ---
function current_user_can( $cap ) { return in_array( $cap, $GLOBALS['vb_test_caps'], true ); }
function vb_test_set_caps( array $caps ) { $GLOBALS['vb_test_caps'] = $caps; }

// --- Utilidades de WordPress (versiones simplificadas) ---
function wp_unslash( $v ) { return is_string( $v ) ? stripslashes( $v ) : ( is_array( $v ) ? array_map( 'wp_unslash', $v ) : $v ); }
function wp_slash( $v ) { return is_string( $v ) ? addslashes( $v ) : ( is_array( $v ) ? array_map( 'wp_slash', $v ) : $v ); }
function wp_strip_all_tags( $s ) { return trim( strip_tags( preg_replace( '@<(script|style)[^>]*?>.*?</\\1>@si', '', (string) $s ) ) ); }
function wp_parse_url( $u, $c = -1 ) { return parse_url( $u, $c ); }
function sanitize_key( $k ) { return preg_replace( '/[^a-z0-9_\-]/', '', strtolower( (string) $k ) ); }
function sanitize_text_field( $s ) { return trim( strip_tags( (string) $s ) ); }
function esc_attr( $s ) { return htmlspecialchars( (string) $s, ENT_QUOTES, 'UTF-8' ); }
function esc_html( $s ) { return htmlspecialchars( (string) $s, ENT_QUOTES, 'UTF-8' ); }
function esc_url( $s ) { return (string) $s; }
function esc_url_raw( $s ) { return (string) $s; }
function get_home_url() { return 'https://example.com'; }
function home_url( $p = '' ) { return 'https://example.com' . $p; }
function wp_allowed_protocols() { return array( 'http', 'https', 'ftp', 'ftps', 'mailto', 'news', 'irc', 'gopher', 'nntp', 'feed', 'telnet', 'mms', 'rtsp', 'sms', 'svn', 'tel', 'fax', 'xmpp', 'webcal', 'urn' ); }
function wp_kses_allowed_html( $ctx = '' ) { return array( 'a' => array( 'href' => true ), 'p' => array(), 'b' => array(), 'strong' => array(), 'em' => array(), 'div' => array( 'class' => true ) ); }
/** wp_kses simplificado: conserva solo las etiquetas permitidas y sus atributos permitidos. */
function wp_kses( $html, $allowed ) {
	$html = preg_replace( '@<(script|style)[^>]*?>.*?</\\1>@si', '', (string) $html );
	return preg_replace_callback( '#<(/?)([a-z0-9]+)([^>]*)>#i', function ( $m ) use ( $allowed ) {
		$tag = strtolower( $m[2] );
		if ( ! isset( $allowed[ $tag ] ) ) return '';
		if ( '/' === $m[1] ) return '</' . $tag . '>';
		$out = '<' . $tag;
		preg_match_all( '#([a-z0-9_:-]+)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', $m[3], $attrs, PREG_SET_ORDER );
		foreach ( $attrs as $a ) {
			$name = strtolower( $a[1] );
			if ( is_array( $allowed[ $tag ] ) && isset( $allowed[ $tag ][ $name ] ) ) {
				$out .= ' ' . $name . '="' . trim( $a[2], '"\'' ) . '"';
			}
		}
		return $out . '>';
	}, $html );
}

// --- Modulos reales del plugin ---
foreach ( array(
	'core/helpers', 'core/security', 'core/permissions', 'core/sanitize', 'core/element-index',
	'design/design-system', 'design/global-classes', 'design/variables',
	'render/element-extras', 'render/widgets', 'render/loop',
	'features/abilities', 'features/mcp-server',
) as $vb_module ) {
	require VB_ROOT . '/includes/' . $vb_module . '.php';
}

// --- Mini framework de asserts ---
$GLOBALS['vb_test_results'] = array( 'pass' => 0, 'fail' => array() );
function vb_test( $name, callable $fn ) {
	try {
		$fn();
		$GLOBALS['vb_test_results']['pass']++;
	} catch ( Throwable $e ) {
		$GLOBALS['vb_test_results']['fail'][] = $name . ': ' . $e->getMessage();
	}
}
function vb_eq( $expected, $actual, $msg = '' ) {
	if ( $expected !== $actual ) {
		throw new Exception( ( $msg ? $msg . ' - ' : '' ) . 'esperado ' . var_export( $expected, true ) . ', obtenido ' . var_export( $actual, true ) );
	}
}
function vb_true( $cond, $msg = 'condicion falsa' ) {
	if ( ! $cond ) {
		throw new Exception( $msg );
	}
}
