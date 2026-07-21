<?php
/**
 * Template for Velocita Builder with header/footer support.
 * Includes theme header and footer, but wraps content with Velocita templates.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
get_header();
?>
<div id="velocita-template-root">
	<?php velocita_builder_render_template_header(); ?>
	<main id="velocita-main-content">
		<?php
		if ( have_posts() ) {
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
get_footer();
