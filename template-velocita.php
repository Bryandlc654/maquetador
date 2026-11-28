<?php
/**
 * Template for Velocita Builder full-page overrides (single, archive, 404).
 * This file is loaded when a Velocita template matches the current page.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<?php wp_head(); ?>
	<style>
		html, body { margin: 0; padding: 0; min-height: 100vh; }
	</style>
</head>
<body <?php body_class(); ?>>
<?php
if ( function_exists( 'wp_body_open' ) ) {
	wp_body_open();
}
?>
<div id="velocita-template-root">
	<?php
	if ( isset( $GLOBALS['velocita_override_elements'] ) ) {
		velocita_builder_render_override_content();
	} elseif ( have_posts() ) {
		while ( have_posts() ) {
			the_post();
			the_content();
		}
	}
	?>
</div>
<?php wp_footer(); ?>
</body>
</html>
