<?php
/**
 * Plugin Name: Velocita Core Builder
 * Plugin URI: https://velocitabuilder.com
 * Description: Maquetador visual de paginas de rendimiento extremo. Bloques nativos ultra-ligeros sin el peso de Elementor.
 * Version: 1.0.0
 * Author: Velocita Core Team
 * Author URI: https://velocitabuilder.com
 * License: GPLv2 or later
 * Text Domain: velocita-builder
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! defined( 'VELOCITA_BUILDER_DIR' ) ) {
	define( 'VELOCITA_BUILDER_DIR', plugin_dir_path( __FILE__ ) );
	define( 'VELOCITA_BUILDER_URL', plugin_dir_url( __FILE__ ) );
}

require_once __DIR__ . '/includes/admin/menu.php';
require_once __DIR__ . '/includes/design-system.php';
require_once __DIR__ . '/includes/global-classes.php';
require_once __DIR__ . '/includes/variables.php';
require_once __DIR__ . '/includes/components.php';
require_once __DIR__ . '/includes/menus.php';
require_once __DIR__ . '/includes/custom-code.php';
require_once __DIR__ . '/includes/maintenance.php';
require_once __DIR__ . '/includes/element-index.php';
require_once __DIR__ . '/includes/audit-log.php';
require_once __DIR__ . '/includes/render/css-generator.php';
require_once __DIR__ . '/includes/render/widgets.php';
require_once __DIR__ . '/includes/render/frontend.php';
require_once __DIR__ . '/includes/ajax.php';
require_once __DIR__ . '/includes/templates.php';
require_once __DIR__ . '/includes/forms-admin.php';
require_once __DIR__ . '/includes/templates-cpt.php';
require_once __DIR__ . '/includes/settings-save.php';
require_once __DIR__ . '/includes/kses.php';
require_once __DIR__ . '/includes/popups.php';
require_once __DIR__ . '/includes/revisions-motion.php';
require_once __DIR__ . '/includes/woocommerce.php';
require_once __DIR__ . '/includes/forms.php';
require_once __DIR__ . '/includes/admin/dashboard.php';
require_once __DIR__ . '/includes/admin/site-settings.php';
require_once __DIR__ . '/includes/admin/breakpoints.php';

register_deactivation_hook( __FILE__, function () {
	wp_clear_scheduled_hook( 'velocita_builder_audit_purge' );
} );
