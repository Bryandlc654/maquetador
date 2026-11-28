<?php
/**
 * P1-15: standalone template for maintenance / coming soon pages.
 */
$context = isset( $GLOBALS['velocita_maintenance_context'] ) && is_array( $GLOBALS['velocita_maintenance_context'] )
	? $GLOBALS['velocita_maintenance_context']
	: array( 'mode' => 'maintenance', 'pageId' => 0, 'title' => get_bloginfo( 'name' ), 'elements' => array() );
$mode    = 'coming_soon' === ( $context['mode'] ?? 'maintenance' ) ? 'coming_soon' : 'maintenance';
$page_id = intval( $context['pageId'] ?? 0 );
$title   = (string) ( $context['title'] ?? get_bloginfo( 'name' ) );
$elements = isset( $context['elements'] ) && is_array( $context['elements'] ) ? $context['elements'] : array();
$body_class = 'velocita-maintenance-page velocita-' . str_replace( '_', '-', $mode );
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<?php if ( ! current_theme_supports( 'title-tag' ) ) : ?>
		<title><?php echo esc_html( $title ); ?></title>
	<?php endif; ?>
	<?php wp_head(); ?>
	<style>
		html,body{margin:0;padding:0;}
		body.velocita-maintenance-page{min-height:100vh;background:#fff;color:#0f172a;}
		.velocita-maintenance-content{min-height:100vh;}
		.velocita-maintenance-fallback{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:32px;box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif;}
		.velocita-maintenance-fallback h1{margin:0 0 12px;font-size:clamp(28px,5vw,48px);line-height:1.1;}
		.velocita-maintenance-fallback p{max-width:560px;margin:0;color:#64748b;font-size:16px;line-height:1.7;}
	</style>
</head>
<body <?php body_class( $body_class ); ?>>
<?php wp_body_open(); ?>
<main id="velocita-maintenance-content" class="velocita-maintenance-content">
	<?php if ( ! empty( $elements ) ) : ?>
		<?php echo velocita_builder_render_elements( $elements, $page_id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
	<?php else : ?>
		<div class="velocita-maintenance-fallback">
			<h1><?php echo esc_html( 'coming_soon' === $mode ? __( 'Muy pronto', 'velocita-builder' ) : __( 'Volvemos pronto', 'velocita-builder' ) ); ?></h1>
			<p><?php echo esc_html( 'coming_soon' === $mode ? __( 'Estamos preparando algo nuevo. Vuelve en breve.', 'velocita-builder' ) : __( 'Estamos realizando tareas de mantenimiento. Inténtalo de nuevo en unos minutos.', 'velocita-builder' ) ); ?></p>
		</div>
	<?php endif; ?>
</main>
<?php wp_footer(); ?>
</body>
</html>
