<?php
/**
 * Desinstalacion de Velocity Builder.
 *
 * WordPress define WP_UNINSTALL_PLUGIN antes de cargar este archivo. No se
 * carga el plugin completo: solo la rutina de limpieza.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

require_once __DIR__ . '/includes/features/uninstall.php';

if ( function_exists( 'velocita_builder_uninstall_data' ) ) {
	velocita_builder_uninstall_data( false );
}
