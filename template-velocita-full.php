<?php
/**
 * Template for Velocita Builder with header/footer support.
 * Uses the Theme Builder header/footer when available; otherwise falls back
 * to the active theme header/footer.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$has_builder_header = ! empty( $GLOBALS['velocita_header_data'] );
$has_builder_footer = ! empty( $GLOBALS['velocita_footer_data'] );

if ( ! $has_builder_header ) {
	get_header();
} else {
	?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
	<?php
	if ( function_exists( 'wp_body_open' ) ) {
		wp_body_open();
	}
}
?>
<div id="velocita-template-root">
	<?php velocita_builder_render_template_header(); ?>
	<main id="velocita-main-content">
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
	</main>
	<?php velocita_builder_render_template_footer(); ?>
</div>
<?php
if ( ! $has_builder_footer ) {
	get_footer();
} else {
	wp_footer();
	?>
</body>
</html>
	<?php
}
