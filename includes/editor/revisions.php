<?php
/**
 * Velocita Builder - editor/revisions
 *
 * Historial: instantaneas de revisiones con los elementos del builder y su restauracion.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Limit revisions to last 15 per page
function velocita_builder_limit_revisions( $num, $post ) {
	return 15;
}

add_filter( 'wp_revisions_to_keep', 'velocita_builder_limit_revisions', 10, 2 );

// Nota: no hace falta limpiar el meta de una revision al borrarla.
// wp_delete_post() ya elimina todo su meta. Ademas delete_post_meta()
// redirige las revisiones al post padre, asi que un hook en 'delete_post'
// borraba el _velocita_elements_json de la pagina real al purgar revisiones.

// Add "Revisions" button in admin bar for Velocita pages
function velocita_builder_admin_bar_revisions( $wp_admin_bar ) {
	if ( is_admin() || ! is_singular( array( 'page', 'post' ) ) ) return;
	$post_id = get_the_ID();
	$elements = get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( empty( $elements ) ) return;
	$revisions = wp_get_post_revisions( $post_id );
	if ( count( $revisions ) <= 1 ) return;
	$wp_admin_bar->add_node( array(
		'id'    => 'velocita-revisions',
		'title' => 'Historial (' . count( $revisions ) . ' revisiones)',
		'href'  => admin_url( 'revision.php?revision=' . array_key_first( $revisions ) ),
		'meta'  => array( 'title' => __( 'Ver historial de cambios de Velocita', 'velocita-builder' ) ),
	) );
}

add_action( 'admin_bar_menu', 'velocita_builder_admin_bar_revisions', 100 );

/**
 * Recuerda las revisiones que WordPress crea durante esta peticion para
 * poder adjuntarles el JSON del builder una vez guardado el meta.
 */
function velocita_builder_track_core_revision( $revision_id ) {
	$parent_id = wp_is_post_revision( $revision_id );
	if ( $parent_id ) {
		$GLOBALS['velocita_pending_revisions'][ (int) $parent_id ] = (int) $revision_id;
	}
}

add_action( '_wp_put_post_revision', 'velocita_builder_track_core_revision' );

/**
 * Guarda una instantanea de los elementos del builder en una revision.
 *
 * Se llama explicitamente DESPUES de actualizar _velocita_elements_json
 * (en post_updated el meta todavia es el anterior). Usa update_metadata()
 * porque update_post_meta() redirige las revisiones al post padre.
 */
function velocita_builder_save_revision( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 || wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
		return;
	}
	$post = get_post( $post_id );
	if ( ! $post || ! wp_revisions_enabled( $post ) ) {
		return;
	}
	$elements_json = (string) get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( '' === $elements_json ) {
		return;
	}

	// Solo crear revision si los elementos cambiaron respecto a la ultima instantanea.
	foreach ( wp_get_post_revisions( $post_id, array( 'posts_per_page' => 5 ) ) as $rev ) {
		$rev_json = get_metadata( 'post', $rev->ID, '_velocita_elements_json', true );
		if ( '' === (string) $rev_json ) {
			continue;
		}
		if ( $rev_json === $elements_json ) {
			return;
		}
		break;
	}

	// Reutiliza la revision que WordPress acaba de crear en esta peticion, o crea una.
	$revision_id = isset( $GLOBALS['velocita_pending_revisions'][ $post_id ] ) ? (int) $GLOBALS['velocita_pending_revisions'][ $post_id ] : 0;
	unset( $GLOBALS['velocita_pending_revisions'][ $post_id ] );
	if ( $revision_id <= 0 || ! get_post( $revision_id ) ) {
		$revision_id = _wp_put_post_revision( $post );
		if ( ! $revision_id || is_wp_error( $revision_id ) ) {
			return;
		}
		unset( $GLOBALS['velocita_pending_revisions'][ $post_id ] );
	}

	$elements = velocita_builder_decode_json_value( $elements_json );
	update_metadata( 'post', $revision_id, '_velocita_elements_json', wp_slash( $elements_json ) );
	update_metadata( 'post', $revision_id, '_velocita_element_count', is_array( $elements ) ? velocita_builder_count_elements( $elements ) : 0 );

	// _wp_put_post_revision() no purga: respetar wp_revisions_to_keep.
	$keep = wp_revisions_to_keep( $post );
	if ( $keep > 0 ) {
		$all = wp_get_post_revisions( $post_id, array( 'order' => 'ASC', 'orderby' => 'date ID' ) );
		$excess = count( $all ) - $keep;
		foreach ( $all as $old ) {
			if ( $excess-- <= 0 ) {
				break;
			}
			if ( (int) $old->ID !== (int) $revision_id ) {
				wp_delete_post_revision( $old->ID );
			}
		}
	}
}

// Restore element JSON when revision is restored
function velocita_builder_restore_revision( $post_id, $revision_id ) {
	$elements_json = get_metadata( 'post', $revision_id, '_velocita_elements_json', true );
	if ( ! empty( $elements_json ) ) {
		update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $elements_json ) );
		$elements = velocita_builder_decode_json_value( $elements_json );
		if ( is_array( $elements ) ) {
			velocita_builder_save_css_file( $post_id, $elements );
		}
	}
}

add_action( 'wp_restore_post_revision', 'velocita_builder_restore_revision', 10, 2 );

// AJAX: Get native WP revisions list
function velocita_builder_ajax_get_revisions() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para ver el historial de revisiones.', 'velocita-builder' ) ) );
	}

	$revisions_posts = wp_get_post_revisions( $post_id, array( 'posts_per_page' => 20 ) );
	$revisions       = array();

	foreach ( $revisions_posts as $rev ) {
		$elements_json = get_metadata( 'post', $rev->ID, '_velocita_elements_json', true );
		if ( empty( $elements_json ) ) {
			// Revision nativa sin datos del builder: no mostrar el estado actual como si fuera historico.
			continue;
		}
		$elements_array = velocita_builder_decode_json_value( $elements_json );
		$author         = get_userdata( $rev->post_author );

		$revisions[] = array(
			'id'            => $rev->ID,
			'date'          => sprintf( '%s (%s)', human_time_diff( strtotime( $rev->post_date ), current_time( 'timestamp' ) ) . ' ' . __( 'atrás', 'velocita-builder' ), get_date_from_gmt( $rev->post_date_gmt, 'j F Y H:i' ) ),
			'author'        => $author ? $author->display_name : 'Sistema',
			'elementsCount' => is_array( $elements_array ) ? count( $elements_array ) : 0,
			'elements'      => is_array( $elements_array ) ? $elements_array : array(),
		);
	}

	wp_send_json_success( array( 'revisions' => $revisions ) );
}

add_action( 'wp_ajax_velocita_get_revisions', 'velocita_builder_ajax_get_revisions' );

// AJAX: Restore native WP revision
function velocita_builder_ajax_restore_revision() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	$post_id     = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$revision_id = isset( $_POST['revision_id'] ) ? intval( $_POST['revision_id'] ) : 0;

	if ( $post_id <= 0 || $revision_id <= 0 || ! current_user_can( 'edit_post', $post_id ) || ! velocita_builder_user_can( 'import', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para restaurar esta revisión.', 'velocita-builder' ) ) );
	}

	$revision = wp_get_post_revision( $revision_id );
	if ( ! $revision || intval( $revision->post_parent ) !== $post_id ) {
		wp_send_json_error( array( 'message' => __( 'La revisión no pertenece a esta página.', 'velocita-builder' ) ) );
	}

	$elements_json = get_metadata( 'post', $revision_id, '_velocita_elements_json', true );
	if ( empty( $elements_json ) ) {
		wp_send_json_error( array( 'message' => __( 'Esta revisión no contiene datos del builder.', 'velocita-builder' ) ) );
	}

	$decoded = velocita_builder_decode_json_value( $elements_json );
	if ( empty( $decoded ) ) {
		wp_send_json_error( array( 'message' => __( 'Los datos de esta revisión están dañados.', 'velocita-builder' ) ) );
	}
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( wp_json_encode( $decoded ) ) );
	velocita_builder_save_css_file( $post_id, $decoded );
	velocita_builder_save_revision( $post_id );

	velocita_builder_log_audit( 'restore_revision', $post_id, 'Revision #' . $revision_id );
	wp_send_json_success( array( 'message' => __( 'Revisión restaurada con éxito.', 'velocita-builder' ), 'elements' => $decoded ) );
}

add_action( 'wp_ajax_velocita_restore_revision', 'velocita_builder_ajax_restore_revision' );
