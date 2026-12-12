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
		// Las plantillas del theme builder no son contenido publico: se editan
		// desde el builder y se aplican via condiciones, nunca por URL directa.
		'public'              => false,
		'publicly_queryable'  => false,
		'exclude_from_search' => true,
		'show_ui'             => true,
		'show_in_menu'        => 'velocita-builder',
		'show_in_nav_menus'   => false,
		'supports'            => array( 'title', 'editor', 'revisions' ),
		'show_in_rest'        => false,
		'has_archive'         => false,
		'rewrite'             => false,
		'menu_icon'           => 'dashicons-layout',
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

	// Reusable linked widgets. El nombre debe tener <= 20 caracteres: WP
	// rechazaba el antiguo `velocita_global_widget` (22). La migracion de
	// abajo renombra los posts existentes sin borrar contenido.
	register_post_type( 'velocita_global', array(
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

/**
 * Defensa en profundidad: las plantillas del theme builder nunca deben aparecer
 * en los sitemaps del core, aunque otro plugin vuelva a marcar el tipo como
 * publico o lo registre de nuevo.
 */
function velocita_builder_exclude_layout_from_sitemaps( $post_types ) {
	if ( is_array( $post_types ) ) {
		unset( $post_types['velocita_layout'] );
	}
	return $post_types;
}
add_filter( 'wp_sitemaps_post_types', 'velocita_builder_exclude_layout_from_sitemaps', 20 );

/**
 * Si un sitemap ya se construyo para el tipo, fuerza una consulta vacia.
 */
function velocita_builder_exclude_layout_from_sitemap_query( $args, $post_type = '' ) {
	if ( 'velocita_layout' === $post_type || ( isset( $args['post_type'] ) && 'velocita_layout' === $args['post_type'] ) ) {
		$args['post__in'] = array( 0 );
	}
	return $args;
}
add_filter( 'wp_sitemaps_posts_query_args', 'velocita_builder_exclude_layout_from_sitemap_query', 10, 2 );

/**
 * Migracion one-time del CPT de widgets globales.
 *
 * WordPress rechaza nombres de post type de mas de 20 caracteres, por lo que
 * `velocita_global_widget` nunca llego a registrarse de forma valida. Los posts
 * que existieran se renombran a `velocita_global` conservando ID, contenido y
 * metadatos. No se borra nada.
 */
function velocita_builder_migrate_global_widget_post_type() {
	if ( '1' === get_option( 'velocita_global_post_type_migrated' ) ) {
		return;
	}

	global $wpdb;
	$ids = $wpdb->get_col(
		$wpdb->prepare(
			"SELECT ID FROM {$wpdb->posts} WHERE post_type = %s",
			'velocita_global_widget'
		)
	);

	if ( ! empty( $ids ) ) {
		$updated = $wpdb->update(
			$wpdb->posts,
			array( 'post_type' => 'velocita_global' ),
			array( 'post_type' => 'velocita_global_widget' ),
			array( '%s' ),
			array( '%s' )
		);
		// Si la consulta falla, no marcamos la migracion: se reintenta.
		if ( false === $updated ) {
			return;
		}
		foreach ( $ids as $post_id ) {
			clean_post_cache( (int) $post_id );
		}
	}

	unset( $GLOBALS['velocita_globals_map'] );
	if ( function_exists( 'velocita_builder_invalidate_element_index' ) ) {
		velocita_builder_invalidate_element_index();
	}
	update_option( 'velocita_global_post_type_migrated', '1', false );
}
add_action( 'init', 'velocita_builder_migrate_global_widget_post_type', 20 );
