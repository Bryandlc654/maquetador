<?php
/**
 * Velocita Builder - core/post-types
 *
 * Registro de los tipos de contenido del builder.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}



/**
 * Registra Custom Post Type para plantillas reutilizables.
 */
function velocita_builder_register_cpt() {
	register_post_type( 'velocita_layout', array(
		'labels'       => array(
			'name'          => 'Plantillas',
			'singular_name' => 'Plantilla',
			'menu_name'     => 'Templates',
			'add_new_item'  => 'Anadir nueva plantilla',
			'edit_item'     => 'Editar plantilla',
			'new_item'      => 'Nueva plantilla',
			'view_item'     => 'Ver plantilla',
			'search_items'  => 'Buscar plantillas',
			'not_found'     => 'No se encontraron plantillas',
			'all_items'     => 'Todas las plantillas',
		),
		'public'       => true,
		'has_archive'  => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title', 'editor', 'revisions' ),
		'show_in_rest' => true,
		'menu_icon'    => 'dashicons-layout',
	) );

	// Saved sections/elements created from the editor.
	register_post_type( 'velocita_template', array(
		'labels'       => array(
			'name'          => 'Plantillas guardadas',
			'singular_name' => 'Plantilla guardada',
			'edit_item'     => 'Editar plantilla guardada',
			'search_items'  => 'Buscar plantillas guardadas',
			'not_found'     => 'No se encontraron plantillas guardadas',
		),
		'public'       => false,
		// Se gestionan desde el builder (antes se registraban dos veces y la
		// segunda definicion, oculta, era la que se aplicaba).
		'show_ui'      => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title' ),
		'capability_type' => 'post',
		'show_in_rest' => false,
	) );

	// P1-02: independent Loop Item templates used by Loop Grid.
	register_post_type( 'velocita_loop_item', array(
		'labels'       => array(
			'name'          => 'Loop Items',
			'singular_name' => 'Loop Item',
			'menu_name'     => 'Loop Items',
			'add_new_item'  => 'Anadir Loop Item',
			'edit_item'     => 'Editar Loop Item',
			'search_items'  => 'Buscar Loop Items',
			'not_found'     => 'No se encontraron Loop Items',
		),
		'public'       => false,
		'show_ui'      => true,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title', 'revisions' ),
		'capability_type' => 'post',
		'show_in_rest' => true,
	) );

	// Reusable linked widgets.
	register_post_type( 'velocita_global_widget', array(
		'labels'       => array(
			'name'          => 'Widgets globales',
			'singular_name' => 'Widget global',
			'edit_item'     => 'Editar widget global',
			'search_items'  => 'Buscar widgets globales',
			'not_found'     => 'No se encontraron widgets globales',
		),
		'public'       => false,
		'show_ui'      => false,
		'show_in_menu' => 'velocita-builder',
		'supports'     => array( 'title' ),
		'capability_type' => 'post',
		'show_in_rest' => false,
	) );
}

add_action( 'init', 'velocita_builder_register_cpt' );
