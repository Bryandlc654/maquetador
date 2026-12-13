<?php
/**
 * Stubs minimos para PHPStan de los simbolos definidos por el plugin fuera
 * del subconjunto analizado. No se carga en WordPress.
 */

define( 'VELOCITY_BUILDER_VERSION', '2.4.0' );

if ( ! function_exists( 'velocita_builder_safe_remote_post' ) ) {
	/**
	 * @param string $url  URL.
	 * @param array  $args Argumentos.
	 * @return array|WP_Error
	 */
	function velocita_builder_safe_remote_post( $url, $args = array() ) {
		return array();
	}
}

if ( ! function_exists( 'velocita_builder_safe_remote_get' ) ) {
	/**
	 * @param string $url  URL.
	 * @param array  $args Argumentos.
	 * @return array|WP_Error
	 */
	function velocita_builder_safe_remote_get( $url, $args = array() ) {
		return array();
	}
}

if ( ! function_exists( 'velocita_builder_require_https_url' ) ) {
	/**
	 * @param string $url URL.
	 * @return string
	 */
	function velocita_builder_require_https_url( $url ) {
		return (string) $url;
	}
}

if ( ! function_exists( 'velocita_builder_secret' ) ) {
	/**
	 * @param string $option   Opcion.
	 * @param string $constant Constante.
	 * @param string $default  Defecto.
	 * @return string
	 */
	function velocita_builder_secret( $option, $constant = '', $default = '' ) {
		return (string) $default;
	}
}

if ( ! function_exists( 'velocita_builder_validate_external_url' ) ) {
	/**
	 * @param string $url URL.
	 * @return string|false
	 */
	function velocita_builder_validate_external_url( $url ) {
		return (string) $url;
	}
}

if ( ! function_exists( 'velocita_builder_constant_enabled' ) ) {
	/**
	 * @param string $name    Constante.
	 * @param bool   $default Defecto.
	 * @return bool
	 */
	function velocita_builder_constant_enabled( $name, $default = false ) {
		return (bool) $default;
	}
}

