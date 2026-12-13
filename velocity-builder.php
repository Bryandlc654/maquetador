<?php
/**
 * Plugin Name: Velocity Builder
 * Plugin URI: https://velocitybuilder.com
 * Description: Maquetador visual de paginas de alto rendimiento para WordPress. Editor propio y frontend HTML/CSS sin JavaScript.
 * Version: 2.5.0
 * Author: Velocity Core Team
 * Author URI: https://velocitybuilder.com
 * License: GPLv2 or later
 * Text Domain: velocity-builder
 * Domain Path: /languages
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! defined( 'VELOCITY_BUILDER_DIR' ) ) {
	define( 'VELOCITY_BUILDER_DIR', plugin_dir_path( __FILE__ ) );
	define( 'VELOCITY_BUILDER_URL', plugin_dir_url( __FILE__ ) );
	define( 'VELOCITY_BUILDER_VERSION', '2.5.0' );
}

// Aliases legacy para extensiones que aun usan las constantes Velocita.
if ( ! defined( 'VELOCITA_BUILDER_DIR' ) ) {
	define( 'VELOCITA_BUILDER_DIR', VELOCITY_BUILDER_DIR );
}
if ( ! defined( 'VELOCITA_BUILDER_URL' ) ) {
	define( 'VELOCITA_BUILDER_URL', VELOCITY_BUILDER_URL );
}
if ( ! defined( 'VELOCITA_BUILDER_VERSION' ) ) {
	define( 'VELOCITA_BUILDER_VERSION', VELOCITY_BUILDER_VERSION );
}

// Nucleo: utilidades, seguridad, permisos, sanitizacion y datos.
require_once __DIR__ . '/includes/core/helpers.php';
require_once __DIR__ . '/includes/core/rate-limit.php';
require_once __DIR__ . '/includes/core/security.php';
require_once __DIR__ . '/includes/core/permissions.php';
require_once __DIR__ . '/includes/core/sanitize.php';
require_once __DIR__ . '/includes/core/post-types.php';
require_once __DIR__ . '/includes/core/audit-log.php';
require_once __DIR__ . '/includes/core/element-index.php';
require_once __DIR__ . '/includes/core/multisite.php';

// Diseno global.
require_once __DIR__ . '/includes/design/design-system.php';
require_once __DIR__ . '/includes/design/global-classes.php';
require_once __DIR__ . '/includes/design/variables.php';

// Render del frontend.
require_once __DIR__ . '/includes/render/css-generator.php';
require_once __DIR__ . '/includes/render/element-extras.php';
require_once __DIR__ . '/includes/render/custom-code.php';
require_once __DIR__ . '/includes/render/dynamic.php';
require_once __DIR__ . '/includes/render/widgets.php';
require_once __DIR__ . '/includes/render/loop.php';
require_once __DIR__ . '/includes/render/frontend.php';

// Funcionalidades.
require_once __DIR__ . '/includes/features/components.php';
require_once __DIR__ . '/includes/features/menus.php';
require_once __DIR__ . '/includes/features/theme-builder.php';
require_once __DIR__ . '/includes/features/popups.php';
require_once __DIR__ . '/includes/features/forms.php';
require_once __DIR__ . '/includes/features/form-queue.php';
require_once __DIR__ . '/includes/features/site-health.php';
require_once __DIR__ . '/includes/features/woocommerce.php';
require_once __DIR__ . '/includes/features/maintenance.php';
require_once __DIR__ . '/includes/features/breakpoints.php';
require_once __DIR__ . '/includes/features/element-manager.php';
require_once __DIR__ . '/includes/features/seo.php';
require_once __DIR__ . '/includes/features/cookie-consent.php';
require_once __DIR__ . '/includes/features/ab-testing.php';
require_once __DIR__ . '/includes/features/abilities.php';
require_once __DIR__ . '/includes/features/mcp-server.php';
require_once __DIR__ . '/includes/features/cli.php';
require_once __DIR__ . '/includes/features/legacy-keys.php';
require_once __DIR__ . '/includes/features/licensing.php';
require_once __DIR__ . '/includes/features/uninstall.php';

// Editor (admin + AJAX).
require_once __DIR__ . '/includes/editor/app.php';
require_once __DIR__ . '/includes/editor/ajax-pages.php';
require_once __DIR__ . '/includes/editor/ajax-design.php';
require_once __DIR__ . '/includes/editor/ajax-design-kit.php';
require_once __DIR__ . '/includes/editor/ajax-templates.php';
require_once __DIR__ . '/includes/editor/revisions.php';

// Pantallas del admin.
require_once __DIR__ . '/includes/admin/dashboard.php';
require_once __DIR__ . '/includes/admin/performance.php';
require_once __DIR__ . '/includes/admin/site-settings.php';
require_once __DIR__ . '/includes/admin/mcp.php';
require_once __DIR__ . '/includes/admin/license.php';

// Traducciones: languages/velocity-builder-{locale}.mo (PHP) y
// languages/velocity-builder-{locale}.json (editor). Ver languages/README.md.
add_action( 'init', function () {
	load_plugin_textdomain( 'velocity-builder', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
}, 1 );

register_activation_hook( __FILE__, 'velocita_builder_activate' );
register_deactivation_hook( __FILE__, 'velocita_builder_deactivate' );







