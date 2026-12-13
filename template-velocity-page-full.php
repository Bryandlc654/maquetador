<?php
/**
 * P0-01: Layout "Ancho completo".
 *
 * - Si existen plantillas globales de header/footer, se usa un documento
 *   completo con ellas (sin duplicar el header del tema).
 * - Si no existen, se mantiene el header/footer del tema y se libera el ancho
 *   del contenido.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$has_velocita_header = ! empty( $GLOBALS['velocita_header_data'] );
$has_velocita_footer = ! empty( $GLOBALS['velocita_footer_data'] );
$use_velocita_chrome = $has_velocita_header || $has_velocita_footer;

if ( $use_velocita_chrome ) :
	?><!DOCTYPE html>
	<html <?php language_attributes(); ?>>
	<head>
		<meta charset="<?php bloginfo( 'charset' ); ?>">
		<meta name="viewport" content="width=device-width, initial-scale=1.0">
		<?php wp_head(); ?>
	</head>
	<body <?php body_class( 'velocita-page-full' ); ?>>
	<?php
	if ( function_exists( 'wp_body_open' ) ) {
		wp_body_open();
	}
	if ( $has_velocita_header ) {
		velocita_builder_render_template_header();
	}
	?>
	<main id="velocita-main-content" class="velocita-page-full-content" style="width:100%;max-width:none;margin:0;padding:0;">
		<?php
		if ( have_posts() ) {
			while ( have_posts() ) {
				the_post();
				the_content();
			}
		}
		?>
	</main>
	<?php
	if ( $has_velocita_footer ) {
		velocita_builder_render_template_footer();
	}
	wp_footer();
	?>
	</body>
	</html>
<?php else : ?>
	<?php get_header(); ?>
	<main id="velocita-main-content" class="velocita-page-full-content" style="width:100%;max-width:none;margin:0;padding:0;">
		<?php
		if ( have_posts() ) {
			while ( have_posts() ) {
				the_post();
				the_content();
			}
		}
		?>
	</main>
	<?php get_footer(); ?>
<?php endif; ?>
