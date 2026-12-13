<?php
/**
 * Velocity Builder - editor/ajax-pages
 *
 * AJAX y REST de paginas: guardar, autoguardar, borrar, listar, duplicar.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Detecta un conflicto de guardado optimista.
 *
 * @param string $expected Marca ISO 8601 enviada por el cliente (vacia = sin control).
 * @param string $current  Marca ISO 8601 actual del post en GMT.
 * @return bool True si hay que rechazar el guardado.
 */
function velocita_builder_has_modified_conflict( $expected, $current ) {
	$expected = trim( (string) $expected );
	if ( '' === $expected ) {
		return false;
	}
	$expected_ts = strtotime( $expected );
	$current_ts  = strtotime( (string) $current );
	if ( false === $expected_ts || false === $current_ts ) {
		return true;
	}
	return $expected_ts !== $current_ts;
}

/**
 * Marca ISO 8601 del post en GMT (la misma que se devuelve al cliente).
 */
function velocita_builder_post_modified_gmt( $post_id ) {
	return (string) get_post_modified_time( 'c', true, intval( $post_id ), false );
}

function velocita_builder_ajax_save_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'save_page', 40, 60 );

	$post_id_raw      = isset( $_POST['post_id'] ) ? sanitize_text_field( wp_unslash( $_POST['post_id'] ) ) : '';
	$post_id          = intval( $post_id_raw );

	// El gestor de roles no solo oculta el menu: tambien bloquea el guardado.
	if ( ! velocita_builder_user_can( 'builder', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Tu rol no tiene acceso al builder.', 'velocity-builder' ) ) );
	}

	if ( $post_id > 0 ) {
		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para editar esta página.', 'velocity-builder' ) ) );
		}
	} else {
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para crear páginas.', 'velocity-builder' ) ) );
		}
	}

	// Guardado optimista: si el cliente envia la marca que tenia y cambio en
	// el servidor, no se escribe nada.
	$expected_modified = isset( $_POST['expected_modified'] ) && is_scalar( $_POST['expected_modified'] )
		? sanitize_text_field( wp_unslash( $_POST['expected_modified'] ) )
		: '';
	if ( $post_id > 0 && velocita_builder_has_modified_conflict( $expected_modified, velocita_builder_post_modified_gmt( $post_id ) ) ) {
		wp_send_json_error( array(
			'message' => __( 'La página ha sido modificada por otra persona. Recarga el editor para no perder cambios.', 'velocity-builder' ),
			'code'    => 'velocita_conflict',
		), 409 );
	}

	$title            = isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : 'Nueva Pagina Velocity';
	velocita_builder_log_audit( 'save_page', $post_id, $title );
	$slug             = isset( $_POST['slug'] ) ? sanitize_title( wp_unslash( $_POST['slug'] ) ) : '';
	$gutenberg_markup = isset( $_POST['gutenberg_markup'] ) ? wp_unslash( $_POST['gutenberg_markup'] ) : '';
	$post_status      = isset( $_POST['status'] ) && in_array( $_POST['status'], array( 'publish', 'draft', 'private', 'pending' ), true )
		? sanitize_text_field( wp_unslash( $_POST['status'] ) )
		: 'publish';

	$requested_post_type = isset( $_POST['post_type'] ) ? sanitize_key( wp_unslash( $_POST['post_type'] ) ) : 'page';
	if ( ! in_array( $requested_post_type, array( 'page', 'post', 'velocita_popup' ), true ) ) {
		$requested_post_type = 'page';
	}
	$target_post_type = $post_id > 0 ? get_post_type( $post_id ) : $requested_post_type;

	// Los popups son plantillas globales: exigen el permiso de templates.
	if ( 'velocita_popup' === $target_post_type && ! velocita_builder_user_can( 'templates' ) ) {
		wp_send_json_error( array( 'message' => __( 'No tienes permiso para gestionar popups.', 'velocity-builder' ) ) );
	}

	// No permitir que un usuario sin permiso de publicación fuerce publish/private.
	if ( in_array( $post_status, array( 'publish', 'private' ), true ) ) {
		$post_type_for_cap = $post_id > 0 ? get_post_type( $post_id ) : $target_post_type;
		$publish_cap       = ( 'page' === $post_type_for_cap ) ? 'publish_pages' : 'publish_posts';
		if ( ! current_user_can( $publish_cap ) ) {
			$post_status = 'draft';
		}
	}

	$page_layout = isset( $_POST['page_layout'] ) ? sanitize_text_field( wp_unslash( $_POST['page_layout'] ) ) : 'default';
	if ( ! in_array( $page_layout, array( 'default', 'canvas', 'full_width' ), true ) ) {
		$page_layout = 'default';
	}
	$hide_title = isset( $_POST['hide_title'] ) && (string) wp_unslash( $_POST['hide_title'] ) === '1';
	$page_template = isset( $_POST['page_template'] ) ? sanitize_text_field( wp_unslash( $_POST['page_template'] ) ) : 'default';
	$available_templates = velocita_builder_get_page_templates();
	if ( ! isset( $available_templates[ $page_template ] ) ) {
		$page_template = 'default';
	}
	$featured_image_id = isset( $_POST['featured_image_id'] ) ? intval( $_POST['featured_image_id'] ) : 0;

	if ( ! isset( $_POST['elements'] ) ) {
		wp_send_json_error( array( 'message' => __( 'Faltan los elementos de la página.', 'velocity-builder' ) ) );
	}
	$decoded_elements = velocita_builder_decode_elements_payload( wp_unslash( $_POST['elements'] ) );
	if ( null === $decoded_elements ) {
		wp_send_json_error( array( 'message' => __( 'JSON de elementos no válido.', 'velocity-builder' ) ) );
	}
	$previous_elements = $post_id > 0
		? velocita_builder_decode_json_value( get_post_meta( $post_id, '_velocita_elements_json', true ) )
		: array();
	$decoded_elements = apply_filters(
		'velocita_before_save_elements',
		$decoded_elements,
		array( 'previous_elements' => $previous_elements )
	);
	if ( ! is_array( $decoded_elements ) ) {
		wp_send_json_error( array( 'message' => __( 'Los elementos no son válidos.', 'velocity-builder' ) ) );
	}

	$allowed_html = array(
		'section' => array( 'class' => array(), 'style' => array() ),
		'div'     => array( 'class' => array(), 'style' => array(), 'id' => array() ),
		'span'    => array( 'class' => array(), 'style' => array() ),
		'h1'      => array( 'class' => array(), 'style' => array() ),
		'h2'      => array( 'class' => array(), 'style' => array() ),
		'h3'      => array( 'class' => array(), 'style' => array() ),
		'h4'      => array( 'class' => array(), 'style' => array() ),
		'h5'      => array( 'class' => array(), 'style' => array() ),
		'h6'      => array( 'class' => array(), 'style' => array() ),
		'p'       => array( 'class' => array(), 'style' => array() ),
		'a'       => array( 'class' => array(), 'style' => array(), 'href' => array(), 'target' => array(), 'rel' => array() ),
		'img'     => array( 'class' => array(), 'src' => array(), 'alt' => array(), 'loading' => array(), 'width' => array(), 'height' => array() ),
		'figure'  => array( 'class' => array() ),
		'ul'      => array( 'class' => array() ),
		'ol'      => array( 'class' => array() ),
		'li'      => array( 'class' => array() ),
		'strong'  => array( 'class' => array() ),
		'em'      => array( 'class' => array() ),
		'time'    => array( 'class' => array(), 'datetime' => array() ),
	);
	$gutenberg_markup = wp_kses( $gutenberg_markup, $allowed_html );

	if ( empty( $post_id ) || ! is_numeric( $post_id ) ) {
		$post_data = array(
			'post_title'   => $title,
			'post_content' => $gutenberg_markup,
			'post_status'  => $post_status,
			'post_type'    => $target_post_type,
			'post_name'    => $slug,
		);

		$new_post_id = wp_insert_post( $post_data );

		if ( is_wp_error( $new_post_id ) ) {
			wp_send_json_error( array( 'message' => $new_post_id->get_error_message() ) );
		}

		$post_id = $new_post_id;

		if ( 'velocita_popup' === $target_post_type ) {
			$default_triggers = array(
				'triggerType'       => 'load',
				'delaySeconds'      => 3,
				'scrollPercentage'  => 50,
				'clickSelector'     => '.open-popup-btn, .open-popup, [data-open-popup]',
				'inactivitySeconds' => 30,
				'frequency'         => 'session',
				'cookieDays'        => 7,
				'maxImpressions'    => 1,
				'position'          => 'center',
				'animation'         => 'fade',
				'autoCloseSeconds'  => 0,
				'closeOnOverlay'    => true,
				'closeOnEsc'        => true,
				'urlRule'           => 'all',
				'urlValue'          => '',
				'deviceRule'        => 'all',
				'visitorRule'       => 'all',
				'referrerRule'      => 'all',
				'referrerValue'     => '',
				'utmSource'         => '',
				'utmMedium'         => '',
				'utmCampaign'       => '',
				'startDate'         => '',
				'endDate'           => '',
			);
			update_post_meta( $post_id, '_velocita_popup_enabled', '1' );
			update_post_meta( $post_id, '_velocita_popup_triggers', wp_slash( wp_json_encode( $default_triggers, JSON_UNESCAPED_UNICODE ) ) );
		}
	} else {
		$post_id = intval( $post_id );
		$post_data = array(
			'ID'           => $post_id,
			'post_title'   => $title,
			'post_content' => $gutenberg_markup,
			'post_status'  => $post_status,
		);

		if ( ! empty( $slug ) ) {
			$post_data['post_name'] = $slug;
		}

		wp_update_post( $post_data );
	}

	update_post_meta( $post_id, '_velocita_page_layout', $page_layout );
	if ( $hide_title ) {
		update_post_meta( $post_id, '_velocita_hide_title', '1' );
	} else {
		delete_post_meta( $post_id, '_velocita_hide_title' );
	}

	if ( $page_template !== 'default' ) {
		update_post_meta( $post_id, '_wp_page_template', $page_template );
	} else {
		delete_post_meta( $post_id, '_wp_page_template' );
	}

	if ( $featured_image_id > 0 && wp_attachment_is_image( $featured_image_id ) ) {
		set_post_thumbnail( $post_id, $featured_image_id );
	} else {
		delete_post_thumbnail( $post_id );
	}

	// P1-08: código personalizado por página. P1-14: solo roles con permiso
	// de código pueden modificarlo; sin permiso se conserva el valor actual.
	if ( velocita_builder_user_can( 'code', $post_id ) ) {
		if ( isset( $_POST['page_custom_css'] ) ) {
			update_post_meta( $post_id, '_velocita_page_custom_css', velocita_builder_sanitize_custom_css( wp_unslash( $_POST['page_custom_css'] ) ) );
		}
		if ( isset( $_POST['page_custom_js_head'] ) ) {
			update_post_meta( $post_id, '_velocita_page_custom_js_head', velocita_builder_sanitize_custom_js( wp_unslash( $_POST['page_custom_js_head'] ) ) );
		}
		if ( isset( $_POST['page_custom_js_body'] ) ) {
			update_post_meta( $post_id, '_velocita_page_custom_js_body', velocita_builder_sanitize_custom_js( wp_unslash( $_POST['page_custom_js_body'] ) ) );
		}
	}

	// Etapa 3: SEO por página. Solo se toca el campo que llega, así un cliente
	// anterior no borra valores existentes. El permiso ya se validó arriba
	// (velocita_builder_user_can('builder') + edit_post).
	$seo_meta_keys = velocita_builder_seo_meta_keys();
	if ( isset( $_POST['seo_title'] ) ) {
		$seo_title = velocita_builder_sanitize_seo_title( wp_unslash( $_POST['seo_title'] ) );
		if ( '' !== $seo_title ) {
			update_post_meta( $post_id, $seo_meta_keys['title'], wp_slash( $seo_title ) );
		} else {
			delete_post_meta( $post_id, $seo_meta_keys['title'] );
		}
	}
	if ( isset( $_POST['seo_description'] ) ) {
		$seo_description = velocita_builder_sanitize_seo_description( wp_unslash( $_POST['seo_description'] ) );
		if ( '' !== $seo_description ) {
			update_post_meta( $post_id, $seo_meta_keys['description'], wp_slash( $seo_description ) );
		} else {
			delete_post_meta( $post_id, $seo_meta_keys['description'] );
		}
	}
	if ( isset( $_POST['seo_canonical'] ) ) {
		$seo_canonical = velocita_builder_sanitize_seo_canonical( wp_unslash( $_POST['seo_canonical'] ) );
		if ( '' !== $seo_canonical ) {
			update_post_meta( $post_id, $seo_meta_keys['canonical'], wp_slash( $seo_canonical ) );
		} else {
			delete_post_meta( $post_id, $seo_meta_keys['canonical'] );
		}
	}
	if ( isset( $_POST['seo_image_url'] ) ) {
		$seo_image = velocita_builder_sanitize_seo_image( wp_unslash( $_POST['seo_image_url'] ) );
		if ( '' !== $seo_image ) {
			update_post_meta( $post_id, $seo_meta_keys['image'], wp_slash( $seo_image ) );
		} else {
			delete_post_meta( $post_id, $seo_meta_keys['image'] );
		}
	}
	if ( isset( $_POST['seo_noindex'] ) ) {
		$seo_noindex = velocita_builder_sanitize_seo_noindex( wp_unslash( $_POST['seo_noindex'] ) );
		if ( '1' === $seo_noindex ) {
			update_post_meta( $post_id, $seo_meta_keys['noindex'], '1' );
		} else {
			delete_post_meta( $post_id, $seo_meta_keys['noindex'] );
		}
	}

	// P2-08: experimento A/B. Solo se toca si el cliente envia el campo; un
	// cliente antiguo (o una carga summary) conserva lo ya configurado.
	if ( isset( $_POST['ab_experiment'] ) ) {
		$ab_raw = json_decode( wp_unslash( $_POST['ab_experiment'] ), true );
		// JSON invalido no borra un experimento existente.
		if ( is_array( $ab_raw ) ) {
			velocita_ab_save_experiment( $post_id, $ab_raw );
		}
	}

	$encoded_json = wp_json_encode( $decoded_elements );
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $encoded_json ) );

	if ( ! empty( $decoded_elements ) ) {
		velocita_builder_save_css_file( $post_id, $decoded_elements );
	}

	// Instantanea en el historial con el JSON ya actualizado.
	velocita_builder_save_revision( $post_id );

	if ( 'velocita_popup' === get_post_type( $post_id ) ) {
		if ( isset( $_POST['popup_triggers'] ) ) {
			$popup_triggers = json_decode( wp_unslash( $_POST['popup_triggers'] ), true );
			$popup_triggers = velocita_builder_sanitize_popup_config( $popup_triggers );
			update_post_meta( $post_id, '_velocita_popup_triggers', wp_slash( wp_json_encode( $popup_triggers, JSON_UNESCAPED_UNICODE ) ) );
		}
		$popup_enabled = isset( $_POST['popup_enabled'] ) ? (string) wp_unslash( $_POST['popup_enabled'] ) : '1';
		update_post_meta( $post_id, '_velocita_popup_enabled', '0' === $popup_enabled ? '0' : '1' );
	}

	wp_send_json_success( array(
		'post_id'   => (string) $post_id,
		'permalink' => get_permalink( $post_id ),
		'title'     => get_post_field( 'post_title', $post_id ),
		'slug'      => get_post_field( 'post_name', $post_id ),
		'status'    => get_post_status( $post_id ),
		'type'      => get_post_type( $post_id ),
		'modified'  => velocita_builder_post_modified_gmt( $post_id ),
		'message'   => 'Pagina publicada con exito!',
	) );
}

add_action( 'wp_ajax_velocita_save_page', 'velocita_builder_ajax_save_page' );

function velocita_builder_ajax_autosave() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'autosave', 60, 60 );

	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;

	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) || ! velocita_builder_user_can( 'builder', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para auto-guardar esta página.', 'velocity-builder' ) ) );
	}

	$expected_modified = isset( $_POST['expected_modified'] ) && is_scalar( $_POST['expected_modified'] )
		? sanitize_text_field( wp_unslash( $_POST['expected_modified'] ) )
		: '';
	if ( velocita_builder_has_modified_conflict( $expected_modified, velocita_builder_post_modified_gmt( $post_id ) ) ) {
		wp_send_json_error( array(
			'message' => __( 'La página ha sido modificada por otra persona. Recarga el editor para no perder cambios.', 'velocity-builder' ),
			'code'    => 'velocita_conflict',
		), 409 );
	}

	if ( ! isset( $_POST['elements'] ) ) {
		wp_send_json_error( array( 'message' => __( 'Faltan los elementos de la página.', 'velocity-builder' ) ) );
	}
	$decoded = velocita_builder_decode_elements_payload( wp_unslash( $_POST['elements'] ) );
	if ( null === $decoded ) {
		wp_send_json_error( array( 'message' => __( 'JSON de elementos no válido.', 'velocity-builder' ) ) );
	}
	$previous_elements = velocita_builder_decode_json_value(
		get_post_meta( $post_id, '_velocita_elements_json', true )
	);
	$decoded = apply_filters(
		'velocita_before_save_elements',
		$decoded,
		array( 'previous_elements' => $previous_elements )
	);
	if ( ! is_array( $decoded ) ) {
		wp_send_json_error( array( 'message' => __( 'Los elementos no son válidos.', 'velocity-builder' ) ) );
	}

	$encoded = wp_json_encode( $decoded );
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $encoded ) );

	if ( ! empty( $decoded ) ) {
		velocita_builder_save_css_file( $post_id, $decoded );
	}

	wp_send_json_success( array(
		'message'  => __( 'Auto-guardado exitoso.', 'velocity-builder' ),
		'modified' => velocita_builder_post_modified_gmt( $post_id ),
	) );
}

add_action( 'wp_ajax_velocita_autosave', 'velocita_builder_ajax_autosave' );

function velocita_builder_register_rest_routes() {
	register_rest_route( 'velocita/v1', '/page/(?P<id>\d+)', array(
		array(
			'methods'             => WP_REST_Server::READABLE,
			'callback'            => 'velocita_builder_rest_get_page',
			'permission_callback' => function ( $request ) {
				$id = intval( $request['id'] );
				return current_user_can( 'edit_post', $id ) && velocita_builder_user_can( 'builder', $id );
			},
		),
		array(
			'methods'             => WP_REST_Server::EDITABLE,
			'callback'            => 'velocita_builder_rest_autosave',
			'permission_callback' => function ( $request ) {
				$id = intval( $request['id'] );
				return current_user_can( 'edit_post', $id ) && velocita_builder_user_can( 'builder', $id );
			},
		),
		array(
			'methods'             => WP_REST_Server::DELETABLE,
			'callback'            => 'velocita_builder_rest_delete_page',
			'permission_callback' => function ( $request ) {
				$id = intval( $request['id'] );
				return current_user_can( 'delete_post', $id );
			},
		),
	) );
}

add_action( 'rest_api_init', 'velocita_builder_register_rest_routes' );

function velocita_builder_rest_get_page( $request ) {
	$post_id = intval( $request['id'] );
	if ( ! current_user_can( 'edit_post', $post_id ) || ! velocita_builder_user_can( 'builder', $post_id ) ) {
		return new WP_Error( 'forbidden', 'Permisos insuficientes.', array( 'status' => 403 ) );
	}
	$page = velocita_builder_get_page_data( $post_id );
	if ( ! $page ) {
		return new WP_Error( 'not_found', 'Pagina no encontrada.', array( 'status' => 404 ) );
	}
	return $page;
}

/**
 * Detalle completo por AJAX (fallback si REST no esta disponible).
 */
function velocita_builder_ajax_get_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'get_page', 120, 60 );

	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	if ( $post_id <= 0 || ! current_user_can( 'edit_post', $post_id ) || ! velocita_builder_user_can( 'builder', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para abrir esta página.', 'velocity-builder' ) ) );
	}

	$page = velocita_builder_get_page_data( $post_id );
	if ( ! $page ) {
		wp_send_json_error( array( 'message' => __( 'La página no existe.', 'velocity-builder' ) ) );
	}

	wp_send_json_success( array( 'page' => $page ) );
}

add_action( 'wp_ajax_velocita_get_page', 'velocita_builder_ajax_get_page' );

function velocita_builder_rest_autosave( $request ) {
	$post_id = intval( $request['id'] );
	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		return new WP_Error( 'forbidden', 'Permisos insuficientes.', array( 'status' => 403 ) );
	}
	$post = get_post( $post_id );
	if ( ! $post ) {
		return new WP_Error( 'not_found', 'Pagina no encontrada.', array( 'status' => 404 ) );
	}
	if ( velocita_builder_rate_limit_exceeded( 'rest_autosave', 60, 60 ) ) {
		return new WP_Error( 'rate_limited', 'Límite de auto-guardados excedido. Espera un minuto.', array( 'status' => 429 ) );
	}

	$body = $request->get_json_params();
	if ( ! is_array( $body ) || ! array_key_exists( 'elements', $body ) ) {
		return new WP_Error( 'invalid_json', 'Faltan los elementos de la página.', array( 'status' => 400 ) );
	}

	$expected_modified = isset( $body['expected_modified'] ) && is_scalar( $body['expected_modified'] )
		? sanitize_text_field( (string) $body['expected_modified'] )
		: '';
	if ( velocita_builder_has_modified_conflict( $expected_modified, velocita_builder_post_modified_gmt( $post_id ) ) ) {
		return new WP_Error(
			'velocita_conflict',
			__( 'La página ha sido modificada por otra persona. Recarga el editor para no perder cambios.', 'velocity-builder' ),
			array( 'status' => 409 )
		);
	}

	$decoded = velocita_builder_decode_elements_payload( $body['elements'] );

	if ( null === $decoded ) {
		return new WP_Error( 'invalid_json', 'JSON de elementos no válido.', array( 'status' => 400 ) );
	}
	$previous_elements = velocita_builder_decode_json_value(
		get_post_meta( $post_id, '_velocita_elements_json', true )
	);
	$decoded = apply_filters(
		'velocita_before_save_elements',
		$decoded,
		array( 'previous_elements' => $previous_elements )
	);
	if ( ! is_array( $decoded ) ) {
		return new WP_Error( 'invalid_json', 'Los elementos no son válidos.', array( 'status' => 400 ) );
	}

	$encoded = wp_json_encode( $decoded );
	update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $encoded ) );

	if ( ! empty( $decoded ) ) {
		velocita_builder_save_css_file( $post_id, $decoded );
	}

	return array(
		'success'  => true,
		'message'  => __( 'Auto-guardado REST exitoso.', 'velocity-builder' ),
		'modified' => velocita_builder_post_modified_gmt( $post_id ),
	 );
}

function velocita_builder_rest_delete_page( $request ) {
	$post_id = intval( $request['id'] );
	if ( ! current_user_can( 'delete_post', $post_id ) ) {
		return new WP_Error( 'forbidden', 'Permisos insuficientes.', array( 'status' => 403 ) );
	}
	velocita_builder_delete_css_file( $post_id, false );
	velocita_builder_log_audit( 'delete_page_rest', $post_id );
	wp_delete_post( $post_id, false );
	return array( 'success' => true, 'message' => __( 'Pagina eliminada.', 'velocity-builder' ) );
}

function velocita_builder_ajax_delete_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'delete_page', 20, 60 );

	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;

	if ( $post_id <= 0 || ! current_user_can( 'delete_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para eliminar esta página.', 'velocity-builder' ) ) );
	}

	velocita_builder_delete_css_file( $post_id, false );
	velocita_builder_log_audit( 'delete_page_ajax', $post_id );
	wp_delete_post( $post_id, false );
	wp_send_json_success( array( 'message' => __( 'Pagina enviada a la papelera.', 'velocity-builder' ) ) );
}

add_action( 'wp_ajax_velocita_delete_page', 'velocita_builder_ajax_delete_page' );

function velocita_builder_ajax_list_pages() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'list_pages', 60, 60 );

	if ( ! current_user_can( 'edit_posts' ) ) {
		wp_send_json_error( array( 'message' => __( 'Permisos insuficientes para listar páginas.', 'velocity-builder' ) ) );
	}

	// full=1 conserva el payload antiguo para integraciones internas; el editor
	// pide el detalle de una pagina concreta bajo demanda.
	$full = isset( $_POST['full'] ) && '1' === (string) wp_unslash( $_POST['full'] );

	if ( $full ) {
		$pages = velocita_builder_get_saved_pages_data( true );
		wp_send_json_success( array(
			'pages'       => $pages,
			'total'       => count( $pages ),
			'pages_total' => 1,
			'paged'       => 1,
			'per_page'    => count( $pages ),
			'full'        => true,
			'version'     => 3,
		) );
	}

	$args = velocita_builder_normalize_page_list_args( array(
		'paged'    => isset( $_POST['paged'] ) ? intval( $_POST['paged'] ) : 1,
		'per_page' => isset( $_POST['per_page'] ) ? intval( $_POST['per_page'] ) : 100,
		'search'   => isset( $_POST['search'] ) ? wp_unslash( $_POST['search'] ) : '',
		'type'     => isset( $_POST['type'] ) ? wp_unslash( $_POST['type'] ) : '',
	) );
	$page = velocita_builder_get_saved_pages_page( $args );

	wp_send_json_success( array(
		'pages'       => $page['pages'],
		'total'       => $page['total'],
		'pages_total' => $page['pages_total'],
		'paged'       => $page['paged'],
		'per_page'    => $page['per_page'],
		'full'        => false,
		'version'     => 3,
	) );
}

add_action( 'wp_ajax_velocita_list_pages', 'velocita_builder_ajax_list_pages' );

function velocita_builder_ajax_duplicate_page() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'duplicate_page', 20, 60 );

	$post_id = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$post    = $post_id > 0 ? get_post( $post_id ) : null;

	if ( ! $post || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'La página original no existe o no tienes permisos.', 'velocity-builder' ) ) );
	}

	$create_cap = ( 'page' === $post->post_type ) ? 'edit_pages' : 'edit_posts';
	if ( ! current_user_can( $create_cap ) ) {
		wp_send_json_error( array( 'message' => __( 'No tienes permisos para crear una copia.', 'velocity-builder' ) ) );
	}

	$new_id = wp_insert_post( array(
		'post_title'   => trim( $post->post_title ) !== '' ? $post->post_title . ' (copia)' : 'Copia',
		'post_name'    => $post->post_name !== '' ? $post->post_name . '-copia' : '',
		'post_status'  => 'draft',
		'post_type'    => $post->post_type,
		'post_content' => $post->post_content,
		'post_excerpt' => $post->post_excerpt,
		'post_parent'  => $post->post_parent,
	), true );

	if ( is_wp_error( $new_id ) ) {
		wp_send_json_error( array( 'message' => $new_id->get_error_message() ) );
	}

	// Copiar solo metadatos seguros del builder/WP.
	// get_post_meta( $id, $key, false ) ya devuelve los valores deserializados
	// una sola vez (sin maybe_unserialize extra) y add_post_meta() hace
	// wp_unslash, asi que se re-escapa con wp_slash para no romper el JSON
	// (á, \" ...).
	foreach ( array_keys( get_post_meta( $post_id ) ) as $key ) {
		if ( '_velocita_css_path' === $key ) {
			continue; // Se regenera para la nueva página.
		}
		$copy = ( strpos( $key, '_velocita_' ) === 0 )
			|| in_array( $key, array( '_wp_page_template', '_thumbnail_id' ), true );
		if ( ! $copy ) {
			continue;
		}
		foreach ( get_post_meta( $post_id, $key, false ) as $value ) {
			add_post_meta( $new_id, $key, wp_slash( $value ) );
		}
	}

	$elements_json = get_post_meta( $new_id, '_velocita_elements_json', true );
	if ( ! empty( $elements_json ) ) {
		$elements = velocita_builder_decode_json_value( $elements_json );
		if ( is_array( $elements ) && ! empty( $elements ) ) {
			velocita_builder_save_css_file( $new_id, $elements );
		}
	}

	velocita_builder_log_audit( 'duplicate_page', $new_id, 'Origen #' . $post_id );
	wp_send_json_success( array(
		'page'    => velocita_builder_get_page_data( $new_id ),
		'message' => __( 'Página duplicada como borrador.', 'velocity-builder' ),
	) );
}

add_action( 'wp_ajax_velocita_duplicate_page', 'velocita_builder_ajax_duplicate_page' );

function velocita_builder_add_row_actions( $actions, $post ) {
	if ( current_user_can( 'edit_post', $post->ID ) && in_array( $post->post_type, array( 'page', 'post', 'velocita_layout', 'velocita_loop_item', 'velocita_popup' ), true ) ) {
		$link = admin_url( 'admin.php?page=velocity-builder&velocita_post_id=' . $post->ID . '&velocita_fullscreen=1' );
		$actions['edit_with_velocita'] = '<a href="' . esc_url( $link ) . '" target="_blank" style="color: #4f46e5; font-weight: 800;">' . esc_html__( 'Editar con Velocity', 'velocity-builder' ) . '</a>';
	}
	return $actions;
}

add_filter( 'page_row_actions', 'velocita_builder_add_row_actions', 10, 2 );

add_filter( 'post_row_actions', 'velocita_builder_add_row_actions', 10, 2 );
