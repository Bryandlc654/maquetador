<?php
/**
 * Velocity Builder - features/form-queue
 *
 * Cola de integraciones de formularios. La peticion publica solo guarda el
 * envio y encola un job; las llamadas salientes (webhook, email al admin,
 * confirmacion al visitante, Mailchimp, ConvertKit, ActiveCampaign, Brevo) se
 * ejecutan despues, fuera de la peticion del visitante.
 *
 * Contrato:
 *   velocita_builder_enqueue_form_integrations( array $payload ): string
 *     - Guarda el payload en el transient velocita_form_job_{id} (24 h).
 *     - Encola UNA accion 'velocita_process_form_integrations' con [$job_id].
 *     - Action Scheduler si esta disponible; si no, cron de WordPress.
 *   velocita_builder_process_form_integrations( string $job_id ): void
 *     - Ejecuta integraciones, borra el transient y dispara
 *       do_action( 'velocita_form_integrations_processed', $job_id, $payload, $ok ).
 *
 * Payload: form_data, display_data, form_email, files_data, config,
 * submission_id y captcha_ok. Si el JSON supera 256 KB se omiten adjuntos y se
 * recortan los valores de texto (nunca se pierde la submission ya guardada).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Dependencias de este archivo (require_once es idempotente: en produccion ya
// esta cargada por el arranque del plugin).
require_once __DIR__ . '/../core/security.php';

/** Tamano maximo del payload en cola (256 KB). */
function velocita_builder_form_job_max_bytes() {
	return (int) apply_filters( 'velocita_form_job_max_bytes', 256 * 1024 );
}

/** Clave del transient del job. */
function velocita_builder_form_job_key( $job_id ) {
	return 'velocita_form_job_' . preg_replace( '/[^a-z0-9_\-]/i', '', (string) $job_id );
}

/**
 * Reduce el payload si supera el limite: primero omite adjuntos, luego recorta
 * valores largos y, por ultimo, el numero de campos. Devuelve el payload y un
 * flag `attachments_skipped` documentado para el handler.
 */
function velocita_builder_trim_form_job_payload( $payload ) {
	$limit = max( 1024, velocita_builder_form_job_max_bytes() );
	if ( strlen( (string) wp_json_encode( $payload ) ) <= $limit ) {
		return $payload;
	}

	$payload['files_data']          = array();
	$payload['attachments_skipped'] = true;
	if ( strlen( (string) wp_json_encode( $payload ) ) <= $limit ) {
		return $payload;
	}

	$truncate                = function ( $values, $max_len ) {
		if ( ! is_array( $values ) ) {
			return $values;
		}
		foreach ( $values as $key => $value ) {
			if ( is_string( $value ) && strlen( $value ) > $max_len ) {
				$values[ $key ] = substr( $value, 0, $max_len ) . '…';
			}
		}
		return $values;
	};
	$payload['display_data'] = $truncate( isset( $payload['display_data'] ) ? $payload['display_data'] : array(), 500 );
	$payload['form_data']    = $truncate( isset( $payload['form_data'] ) ? $payload['form_data'] : array(), 500 );
	if ( strlen( (string) wp_json_encode( $payload ) ) <= $limit ) {
		return $payload;
	}

	// Ultimo recurso: conservar solo los 50 primeros valores visibles.
	$payload['display_data'] = array_slice( isset( $payload['display_data'] ) && is_array( $payload['display_data'] ) ? $payload['display_data'] : array(), 0, 50, true );
	$payload['form_data']    = array_slice( isset( $payload['form_data'] ) && is_array( $payload['form_data'] ) ? $payload['form_data'] : array(), 0, 50, true );
	$payload['config']       = array_intersect_key(
		isset( $payload['config'] ) && is_array( $payload['config'] ) ? $payload['config'] : array(),
		array_flip( array( 'text', 'emailTo', 'emailSubject', 'webhookUrl', 'mailchimpList', 'convertkitFormId', 'activecampaignListId', 'brevoListId', 'formConfirmation', 'formRecaptcha' ) )
	);
	return $payload;
}

/**
 * Guarda y encola un job de integraciones. Un solo job por envio.
 *
 * @param array $payload Datos del envio (ver cabecera).
 * @return string|false Id del job, o false si no se pudo guardar.
 */
function velocita_builder_enqueue_form_integrations( $payload ) {
	if ( ! is_array( $payload ) ) {
		return false;
	}
	$job_id = 'job_' . time() . '_' . strtolower( wp_generate_password( 12, false, false ) );
	$key    = velocita_builder_form_job_key( $job_id );

	$stored = velocita_builder_trim_form_job_payload( $payload );
	if ( ! set_transient( $key, $stored, DAY_IN_SECONDS ) ) {
		return false;
	}

	$scheduled = false;
	if ( function_exists( 'as_enqueue_async_action' ) ) {
		$scheduled = (bool) as_enqueue_async_action( 'velocita_process_form_integrations', array( $job_id ), 'velocity-builder' );
	}
	if ( ! $scheduled ) {
		$scheduled = (bool) wp_schedule_single_event( time() + 1, 'velocita_process_form_integrations', array( $job_id ) );
	}
	if ( ! $scheduled ) {
		// Sin cola disponible: ejecutar de inmediato para no perder el envio.
		velocita_builder_process_form_integrations( $job_id );
	}
	return $job_id;
}

/**
 * Handler de la cola: ejecuta las integraciones y limpia el transient.
 */
function velocita_builder_process_form_integrations( $job_id ) {
	$key     = velocita_builder_form_job_key( $job_id );
	$payload = get_transient( $key );
	if ( ! is_array( $payload ) ) {
		do_action( 'velocita_form_integrations_processed', $job_id, array(), false );
		return;
	}

	$ok = velocita_builder_run_form_integrations( $payload );
	delete_transient( $key );

	do_action( 'velocita_form_integrations_processed', $job_id, $payload, $ok );
}
add_action( 'velocita_process_form_integrations', 'velocita_builder_process_form_integrations', 10, 1 );

/**
 * Ejecuta el trabajo pesado de un envio. Devuelve true si se intento enviar
 * al menos una integracion (no garantiza exito remoto).
 */
function velocita_builder_run_form_integrations( $payload ) {
	$form_data    = isset( $payload['form_data'] ) && is_array( $payload['form_data'] ) ? $payload['form_data'] : array();
	$display_data = isset( $payload['display_data'] ) && is_array( $payload['display_data'] ) ? $payload['display_data'] : array();
	$files_data   = isset( $payload['files_data'] ) && is_array( $payload['files_data'] ) ? $payload['files_data'] : array();
	$config       = isset( $payload['config'] ) && is_array( $payload['config'] ) ? $payload['config'] : array();
	$form_email   = isset( $payload['form_email'] ) ? sanitize_email( (string) $payload['form_email'] ) : '';
	$captcha_ok   = ! empty( $payload['captcha_ok'] );
	$attempted    = false;

	if ( ! empty( $config['webhookUrl'] ) ) {
		velocita_builder_send_form_webhook( esc_url_raw( (string) $config['webhookUrl'] ), $form_data );
		$attempted = true;
	}

	if ( velocita_builder_send_admin_form_email( $config, $display_data, $files_data ) ) {
		$attempted = true;
	}

	if ( velocita_builder_send_form_confirmation( $config, $form_email, $captcha_ok ) ) {
		$attempted = true;
	}

	if ( $form_email ) {
		velocita_builder_sync_form_mailchimp( $config, $form_data, $form_email );
		velocita_builder_sync_form_convertkit( $config, $form_data, $form_email );
		velocita_builder_sync_form_activecampaign( $config, $form_data, $form_email );
		velocita_builder_sync_form_brevo( $config, $form_data, $form_email );
		$attempted = true;
	}

	return $attempted;
}

/* -------------------------------------------------------------------------
	Integraciones concretas. Todas usan el wrapper seguro (anti-SSRF).
	------------------------------------------------------------------------- */

function velocita_builder_send_form_webhook( $url, $form_data ) {
	$url = velocita_builder_validate_external_url( $url );
	if ( ! $url ) {
		return false;
	}
	return velocita_builder_safe_remote_post(
		$url,
		array(
			'body'    => $form_data,
			'timeout' => 10,
		)
	);
}

/** Email al administrador. Cuerpo en texto plano (sin HTML peligroso). */
function velocita_builder_send_admin_form_email( $config, $display_data, $files_data ) {
	$email_to = ! empty( $config['emailTo'] ) ? sanitize_email( (string) $config['emailTo'] ) : sanitize_email( (string) get_option( 'admin_email' ) );
	if ( ! $email_to || ! is_email( $email_to ) ) {
		return false;
	}
	$subject = ! empty( $config['emailSubject'] )
		? sanitize_text_field( (string) $config['emailSubject'] )
		: 'Nuevo formulario de ' . sanitize_text_field( (string) get_bloginfo( 'name' ) );

	$lines = array();
	foreach ( (array) $display_data as $label => $value ) {
		$lines[] = sanitize_text_field( (string) $label ) . ': ' . sanitize_textarea_field( (string) $value );
	}
	$body = implode( "\n", $lines );

	$attachments = array();
	if ( function_exists( 'velocita_builder_submission_file_abspath' ) ) {
		foreach ( (array) $files_data as $file ) {
			$abs = velocita_builder_submission_file_abspath( $file );
			if ( '' !== $abs ) {
				$attachments[] = $abs;
			}
		}
	}
	if ( $attachments ) {
		$body .= "\n\nLos archivos van adjuntos. Tambien puedes descargarlos en: " . admin_url( 'admin.php?page=velocity-form-submissions' ) . "\n";
	}

	return (bool) wp_mail( $email_to, $subject, wp_strip_all_tags( $body ), '', $attachments );
}

/**
 * Interruptor global del email de confirmacion (kill switch). La opcion
 * `velocita_form_confirmation_enabled` vale '1' por defecto; la constante
 * VELOCITY_FORM_CONFIRMATION_ENABLED definida a false lo desactiva.
 */
function velocita_builder_form_confirmation_globally_enabled() {
	// Kill switch: constante definida a false desactiva globalmente.
	if ( defined( 'VELOCITY_FORM_CONFIRMATION_ENABLED' ) && ! velocita_builder_constant_enabled( 'VELOCITY_FORM_CONFIRMATION_ENABLED' ) ) {
		return false;
	}
	return '0' !== (string) get_option( 'velocita_form_confirmation_enabled', '1' );
}

/**
 * Email de confirmacion al visitante.
 *
 * Reglas (2.4): desactivado por defecto; solo se envia si
 * formConfirmation.enabled === true (estricto), hay reCAPTCHA configurado y
 * verificado en ESTE envio ($captcha_ok) y el email es valido. El cuerpo es el
 * mensaje configurado saneado; solo se sustituyen {site} y {email}. No se
 * interpola ningun campo libre del visitante.
 */
function velocita_builder_send_form_confirmation( $config, $form_email, $captcha_ok ) {
	$form_email = sanitize_email( (string) $form_email );
	if ( empty( $captcha_ok ) || ! $form_email || ! is_email( $form_email ) ) {
		return false;
	}
	$confirmation = isset( $config['formConfirmation'] ) && is_array( $config['formConfirmation'] ) ? $config['formConfirmation'] : array();
	$enabled      = isset( $confirmation['enabled'] ) && true === $confirmation['enabled'];
	if ( ! $enabled || ! velocita_builder_form_confirmation_globally_enabled() ) {
		return false;
	}
	/** Permite desactivar la confirmacion por formulario/sitio. */
	if ( ! apply_filters( 'velocita_form_confirmation_enabled', true, $config ) ) {
		return false;
	}

	$subject = ! empty( $confirmation['subject'] )
		? sanitize_text_field( (string) $confirmation['subject'] )
		: 'Hemos recibido tu mensaje';
	$message = ! empty( $confirmation['message'] )
		? (string) $confirmation['message']
		: 'Gracias por contactar con {site}.';
	$message = wp_strip_all_tags( wp_kses_post( $message ) );
	$message = str_replace(
		array( '{site}', '{email}' ),
		array( sanitize_text_field( (string) get_bloginfo( 'name' ) ), $form_email ),
		$message
	);

	return (bool) wp_mail( $form_email, $subject, $message );
}

/** Mailchimp: alta/actualizacion de miembro en una lista. */
function velocita_builder_sync_form_mailchimp( $config, $form_data, $form_email ) {
	$api  = velocita_builder_secret( 'velocita_mailchimp_api_key' );
	$list = ! empty( $config['mailchimpList'] ) ? sanitize_text_field( (string) $config['mailchimpList'] ) : '';
	if ( '' === $api || '' === $list || ! is_email( $form_email ) ) {
		return false;
	}
	$parts = explode( '-', $api );
	$dc    = strtolower( trim( (string) end( $parts ) ) );
	if ( ! preg_match( '/^[a-z]{2,4}[0-9]{1,3}$/', $dc ) ) {
		return false; // sufijo de datacenter invalido
	}
	$url = 'https://' . $dc . '.api.mailchimp.com/3.0/lists/' . rawurlencode( $list ) . '/members';
	return velocita_builder_safe_remote_post(
		$url,
		array(
			'headers' => array(
				'Authorization' => 'apikey ' . $api,
				'Content-Type'  => 'application/json',
			),
			'body'    => wp_json_encode(
				array(
					'email_address' => $form_email,
					'status'        => 'subscribed',
					'merge_fields'  => array(
						'FNAME' => isset( $form_data['nombre'] ) ? sanitize_text_field( (string) $form_data['nombre'] ) : '',
						'LNAME' => isset( $form_data['apellido'] ) ? sanitize_text_field( (string) $form_data['apellido'] ) : '',
					),
				)
			),
			'timeout' => 10,
		)
	);
}

/** ConvertKit: suscripcion a un formulario. */
function velocita_builder_sync_form_convertkit( $config, $form_data, $form_email ) {
	$api     = velocita_builder_secret( 'velocita_convertkit_api_key' );
	$form_id = ! empty( $config['convertkitFormId'] ) ? sanitize_text_field( (string) $config['convertkitFormId'] ) : '';
	if ( '' === $api || '' === $form_id || ! is_email( $form_email ) ) {
		return false;
	}
	return velocita_builder_safe_remote_post(
		'https://api.convertkit.com/v3/forms/' . rawurlencode( $form_id ) . '/subscribe',
		array(
			'headers' => array( 'Content-Type' => 'application/json' ),
			'body'    => wp_json_encode(
				array(
					'api_key'    => $api,
					'email'      => $form_email,
					'first_name' => isset( $form_data['nombre'] ) ? sanitize_text_field( (string) $form_data['nombre'] ) : '',
				)
			),
			'timeout' => 10,
		)
	);
}

/** ActiveCampaign: contacto y, si hay lista, alta en la lista. */
function velocita_builder_sync_form_activecampaign( $config, $form_data, $form_email ) {
	$api_url = velocita_builder_require_https_url( (string) velocita_builder_secret( 'velocita_ac_api_url' ) );
	$api_key = velocita_builder_secret( 'velocita_ac_api_key' );
	$list_id = ! empty( $config['activecampaignListId'] ) ? (int) $config['activecampaignListId'] : 0;
	if ( '' === $api_url || '' === $api_key || ! is_email( $form_email ) ) {
		return false;
	}
	$api_url = rtrim( $api_url, '/' );
	$contact = velocita_builder_safe_remote_post(
		$api_url . '/api/3/contacts',
		array(
			'headers' => array(
				'Api-Token'    => $api_key,
				'Content-Type' => 'application/json',
			),
			'body'    => wp_json_encode(
				array(
					'contact' => array(
						'email'     => $form_email,
						'firstName' => isset( $form_data['nombre'] ) ? sanitize_text_field( (string) $form_data['nombre'] ) : '',
						'lastName'  => isset( $form_data['apellido'] ) ? sanitize_text_field( (string) $form_data['apellido'] ) : '',
					),
				)
			),
			'timeout' => 10,
		)
	);
	if ( $list_id <= 0 || is_wp_error( $contact ) ) {
		return $contact;
	}
	$body = json_decode( (string) wp_remote_retrieve_body( $contact ), true );
	$cid  = is_array( $body ) && isset( $body['contact']['id'] ) ? (int) $body['contact']['id'] : 0;
	if ( $cid <= 0 ) {
		return $contact;
	}
	return velocita_builder_safe_remote_post(
		$api_url . '/api/3/contactLists',
		array(
			'headers' => array(
				'Api-Token'    => $api_key,
				'Content-Type' => 'application/json',
			),
			'body'    => wp_json_encode(
				array(
					'contactList' => array(
						'list'    => $list_id,
						'contact' => $cid,
						'status'  => 1,
					),
				)
			),
			'timeout' => 10,
		)
	);
}

/** Brevo (Sendinblue): crea/actualiza contacto. */
function velocita_builder_sync_form_brevo( $config, $form_data, $form_email ) {
	$api     = velocita_builder_secret( 'velocita_brevo_api_key' );
	$list_id = ! empty( $config['brevoListId'] ) ? (int) $config['brevoListId'] : 0;
	if ( '' === $api || ! is_email( $form_email ) ) {
		return false;
	}
	$body = array(
		'email'         => $form_email,
		'updateEnabled' => true,
		'attributes'    => array(
			'FIRSTNAME' => isset( $form_data['nombre'] ) ? sanitize_text_field( (string) $form_data['nombre'] ) : '',
			'LASTNAME'  => isset( $form_data['apellido'] ) ? sanitize_text_field( (string) $form_data['apellido'] ) : '',
		),
	);
	if ( $list_id > 0 ) {
		$body['listIds'] = array( $list_id );
	}
	return velocita_builder_safe_remote_post(
		'https://api.brevo.com/v3/contacts',
		array(
			'headers' => array(
				'api-key'      => $api,
				'Content-Type' => 'application/json',
			),
			'body'    => wp_json_encode( $body ),
			'timeout' => 10,
		)
	);
}
