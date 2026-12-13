<?php
/**
 * Tests de la cola de integraciones de formularios (2.4).
 *
 * Ejecutar SOLO en un sitio de pruebas:
 *   wp eval-file tests/wp/forms-queue.php --user=<id-admin>
 *
 * Comprueba que el envio publico NO hace llamadas HTTP sincronas, que se
 * encola un unico job, que el handler ejecuta y limpia, que funciona con
 * Action Scheduler o con cron, y que un payload grande se recorta.
 *
 * No hace peticiones reales: pre_http_request simula las respuestas.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( "Ejecutar con: wp eval-file tests/wp/forms-queue.php --user=<admin>\n" );
}
if ( ! class_exists( 'WP_CLI' ) ) {
	exit( "Este test requiere WP-CLI.\n" );
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Ejecuta con --user=<id de un administrador>.' );
}
if ( ! defined( 'DOING_AJAX' ) ) {
	define( 'DOING_AJAX', true );
}

class VB_Queue_Die extends Exception {}

$GLOBALS['vb_q_ok']       = 0;
$GLOBALS['vb_q_fail']     = array();
$GLOBALS['vb_q_jobs']     = array();
$GLOBALS['vb_q_posts']    = array();
$GLOBALS['vb_q_options']  = array();
$GLOBALS['vb_q_http']     = 0;
$GLOBALS['vb_q_urls']     = array();
$GLOBALS['vb_q_processed'] = array();

function vb_q_t( $name, $cond, $info = '' ) {
	if ( $cond ) {
		$GLOBALS['vb_q_ok']++;
		WP_CLI::log( "  ok   $name" );
	} else {
		$GLOBALS['vb_q_fail'][] = $name;
		WP_CLI::log( "  FAIL $name" . ( $info ? " -- $info" : '' ) );
	}
}

/** Job IDs pendientes, vengan de Action Scheduler o del cron de WordPress. */
function vb_q_pending_job_ids() {
	$ids  = array();
	$cron = _get_cron_array();
	if ( is_array( $cron ) ) {
		foreach ( $cron as $hooks ) {
			if ( empty( $hooks['velocita_process_form_integrations'] ) ) {
				continue;
			}
			foreach ( $hooks['velocita_process_form_integrations'] as $event ) {
				if ( ! empty( $event['args'][0] ) ) {
					$ids[] = (string) $event['args'][0];
				}
			}
		}
	}
	global $wpdb;
	$table = $wpdb->prefix . 'actionscheduler_actions';
	if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) === $table ) {
		$rows = $wpdb->get_col( $wpdb->prepare(
			"SELECT args FROM {$table} WHERE hook = %s AND status IN ('pending','in-process')",
			'velocita_process_form_integrations'
		) );
		foreach ( (array) $rows as $args ) {
			$decoded = json_decode( (string) $args, true );
			if ( is_array( $decoded ) && ! empty( $decoded[0] ) ) {
				$ids[] = (string) $decoded[0];
			}
		}
	}
	return array_values( array_unique( $ids ) );
}

/** Llama al handler AJAX con $_POST como lo deja WordPress. */
function vb_q_ajax( $fn, array $post, $nonce_action, $nonce_field ) {
	$_POST = $_REQUEST = wp_slash( array_merge( array( $nonce_field => wp_create_nonce( $nonce_action ) ), $post ) );
	ob_start();
	try {
		call_user_func( $fn );
	} catch ( VB_Queue_Die $e ) {
	}
	return json_decode( (string) ob_get_clean(), true );
}

add_filter( 'wp_die_ajax_handler', function () {
	return function () {
		throw new VB_Queue_Die();
	};
} );
add_filter( 'pre_wp_mail', '__return_true' );

global $wpdb;
$admin_id = get_current_user_id();
$token    = strtolower( wp_generate_password( 6, false, false ) );
$email    = 'queue.' . $token . '@example.com';

try {
	// Aisla la cola de jobs pendientes de ejecuciones anteriores del test.
	if ( function_exists( 'as_unschedule_all_actions' ) ) {
		as_unschedule_all_actions( 'velocita_process_form_integrations' );
	}
	foreach ( vb_q_pending_job_ids() as $vb_q_old_job ) {
		wp_clear_scheduled_hook( 'velocita_process_form_integrations', array( $vb_q_old_job ) );
		if ( function_exists( 'as_unschedule_action' ) ) {
			as_unschedule_action( 'velocita_process_form_integrations', array( $vb_q_old_job ), 'velocita-builder' );
		}
		delete_transient( velocita_builder_form_job_key( $vb_q_old_job ) );
	}
	wp_clear_scheduled_hook( 'velocita_process_form_integrations' );
	$vb_q_before_jobs = vb_q_pending_job_ids();

	WP_CLI::log( 'Envio publico: guarda y encola (sin HTTP sincrono)' );

	$form = array(
		'id'      => 'form-queue',
		'type'    => 'form',
		'content' => array(
			'text'            => 'Formulario cola',
			'emailTo'         => 'admin.' . $token . '@example.com',
			'emailSubject'    => 'Nuevo envio de prueba',
			'webhookUrl'      => 'https://93.184.216.34/hook',
			'formRecaptcha'   => false,
			'formConfirmation' => array(
				'enabled' => true,
				'subject' => 'Gracias',
				'message' => 'Hola {name}, gracias por escribir a {site}.',
			),
			'formFields'      => array(
				array( 'id' => 'f-email', 'type' => 'email', 'label' => 'Email', 'name' => 'email', 'required' => true, 'width' => '100', 'step' => 1 ),
				array( 'id' => 'f-nombre', 'type' => 'text', 'label' => 'Nombre', 'name' => 'nombre', 'required' => false, 'width' => '100', 'step' => 1 ),
			),
		),
		'style'   => array(),
	);

	$page = wp_insert_post( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'post_title'  => 'VB Queue ' . $token,
		'post_name'   => 'vb-queue-' . $token,
	) );
	if ( $page && ! is_wp_error( $page ) ) {
		$GLOBALS['vb_q_posts'][] = $page;
	}
	update_post_meta( $page, '_velocita_elements_json', wp_slash( wp_json_encode( array( $form ) ) ) );

	if ( ! defined( 'VELOCITY_MAILCHIMP_API_KEY' ) ) {
		update_option( 'velocita_mailchimp_api_key', 'queue-test-us1', false );
		$GLOBALS['vb_q_options'][] = 'velocita_mailchimp_api_key';
	}
	$form['content']['mailchimpList'] = 'list' . $token;
	update_post_meta( $page, '_velocita_elements_json', wp_slash( wp_json_encode( array( $form ) ) ) );

	$GLOBALS['vb_q_http'] = 0;
	add_filter( 'pre_http_request', function ( $pre, $args, $url ) {
		$GLOBALS['vb_q_http']++;
		$GLOBALS['vb_q_urls'][] = (string) $url;
		return array(
			'headers'  => array(),
			'body'     => wp_json_encode( array( 'ok' => true, 'contact' => array( 'id' => 1 ) ) ),
			'response' => array( 'code' => 200, 'message' => 'OK' ),
			'cookies'  => array(),
		);
	}, 10, 3 );

	// Ventana de rate limit limpia para la IP actual.
	delete_transient( 'velocita_form_rl_' . md5( velocita_builder_client_ip() ) );
	velocita_builder_rate_limit_reset( 'velocita_form_rl_' . md5( velocita_builder_client_ip() ) );

	$response = vb_q_ajax(
		'velocita_builder_submit_form',
		array(
			'action'        => 'velocita_submit_form',
			'vb_element_id' => 'form-queue',
			'vb_post_id'    => $page,
			'vb_field_email' => $email,
			'vb_field_nombre' => 'Visitante',
		),
		'velocita_form_action',
		'vb_form_nonce'
	);

	vb_q_t( 'el envio responde success', ! empty( $response['success'] ), wp_json_encode( $response ) );
	vb_q_t( 'se guarda la submission', ! empty( $response['data']['submission_id'] ) );
	vb_q_t( 'el envio publico no hace ninguna peticion HTTP', 0 === $GLOBALS['vb_q_http'], 'peticiones: ' . $GLOBALS['vb_q_http'] );

	$job_ids = array_values( array_filter( array_diff( vb_q_pending_job_ids(), $vb_q_before_jobs ), function ( $id ) {
		return false !== get_transient( velocita_builder_form_job_key( $id ) );
	} ) );
	$job_id  = $job_ids ? end( $job_ids ) : '';
	if ( '' !== $job_id ) {
		$GLOBALS['vb_q_jobs'][] = $job_id;
	}
	vb_q_t( 'se encola exactamente un job', 1 === count( $job_ids ), wp_json_encode( $job_ids ) );
	vb_q_t( 'existe el transient del job', '' !== $job_id && false !== get_transient( velocita_builder_form_job_key( $job_id ) ) );

	$payload = '' !== $job_id ? get_transient( velocita_builder_form_job_key( $job_id ) ) : array();
	vb_q_t( 'payload con las claves del contrato', is_array( $payload ) && isset( $payload['form_data'], $payload['display_data'], $payload['files_data'], $payload['config'], $payload['submission_id'], $payload['captcha_ok'] ), wp_json_encode( is_array( $payload ) ? array_keys( $payload ) : $payload ) );
	vb_q_t( 'payload enlaza la submission', is_array( $payload ) && (int) $payload['submission_id'] === (int) ( $response['data']['submission_id'] ?? -1 ) );
	vb_q_t( 'cola via Action Scheduler o cron', count( vb_q_pending_job_ids() ) >= 1 );

	WP_CLI::log( 'Handler: ejecuta integraciones y limpia' );
	$GLOBALS['vb_q_http'] = 0;
	$GLOBALS['vb_q_urls'] = array();
	add_action( 'velocita_form_integrations_processed', function ( $id, $data, $ok ) {
		$GLOBALS['vb_q_processed'][] = array( 'id' => $id, 'ok' => $ok, 'data' => is_array( $data ) );
	}, 10, 3 );

	velocita_builder_process_form_integrations( $job_id );

	vb_q_t( 'el handler hace las llamadas salientes', $GLOBALS['vb_q_http'] > 0, 'peticiones: ' . $GLOBALS['vb_q_http'] );
	$webhook_ok = false;
	foreach ( $GLOBALS['vb_q_urls'] as $called ) {
		if ( false !== strpos( $called, '93.184.216.34/hook' ) ) {
			$webhook_ok = true;
		}
	}
	vb_q_t( 'el webhook se llama desde la cola', $webhook_ok, wp_json_encode( $GLOBALS['vb_q_urls'] ) );
	vb_q_t( 'el transient del job se elimina', false === get_transient( velocita_builder_form_job_key( $job_id ) ) );
	vb_q_t( 'hook velocita_form_integrations_processed disparado', ! empty( $GLOBALS['vb_q_processed'] ) && $job_id === $GLOBALS['vb_q_processed'][0]['id'] && true === $GLOBALS['vb_q_processed'][0]['ok'] );
	vb_q_t( 'la submission sigue guardada', 1 === count( velocita_builder_submissions_by_email( $email ) ) );

	WP_CLI::log( 'Payload grande (> 256 KB)' );
	$big_text = str_repeat( 'x', 300 * 1024 );
	$big      = array(
		'form_data'     => array( 'email' => $email, 'mensaje' => $big_text ),
		'display_data'  => array( 'Email' => $email, 'Mensaje' => $big_text ),
		'form_email'    => $email,
		'files_data'    => array( 'adjunto' => array( 'path' => 'velocita-private/forms/x.pdf', 'name' => 'x.pdf' ) ),
		'config'        => array( 'webhookUrl' => 'https://93.184.216.34/big', 'text' => 'Grande' ),
		'submission_id' => 0,
		'captcha_ok'    => false,
	);
	$big_job = velocita_builder_enqueue_form_integrations( $big );
	if ( $big_job ) {
		$GLOBALS['vb_q_jobs'][] = $big_job;
	}
	$stored = $big_job ? get_transient( velocita_builder_form_job_key( $big_job ) ) : false;
	$bytes  = is_array( $stored ) ? strlen( (string) wp_json_encode( $stored ) ) : PHP_INT_MAX;
	vb_q_t( 'payload grande encolado', is_array( $stored ) );
	vb_q_t( 'payload <= 256 KB', $bytes <= 256 * 1024, 'bytes: ' . $bytes );
	vb_q_t( 'adjuntos omitidos en payload grande', is_array( $stored ) && array() === $stored['files_data'] && ! empty( $stored['attachments_skipped'] ) );
	vb_q_t( 'datos de texto recortados', is_array( $stored ) && strlen( (string) $stored['form_data']['mensaje'] ) < 300 * 1024 );
	vb_q_t( 'payload grande tambien se encola', in_array( $big_job, vb_q_pending_job_ids(), true ) );

	WP_CLI::log( 'Job inexistente' );
	$GLOBALS['vb_q_processed'] = array();
	velocita_builder_process_form_integrations( 'job_inexistente_' . $token );
	vb_q_t( 'job inexistente no rompe y notifica ok=false', ! empty( $GLOBALS['vb_q_processed'] ) && false === $GLOBALS['vb_q_processed'][0]['ok'] );

} catch ( Throwable $e ) {
	$GLOBALS['vb_q_fail'][] = 'excepcion: ' . $e->getMessage();
	WP_CLI::warning( $e->getMessage() . ' @ ' . basename( $e->getFile() ) . ':' . $e->getLine() );
} finally {
	foreach ( array_unique( $GLOBALS['vb_q_jobs'] ) as $job_id ) {
		$key = velocita_builder_form_job_key( $job_id );
		delete_transient( $key );
		foreach ( (array) _get_cron_array() as $timestamp => $hooks ) {
			if ( ! empty( $hooks['velocita_process_form_integrations'] ) ) {
				foreach ( $hooks['velocita_process_form_integrations'] as $event ) {
					if ( isset( $event['args'][0] ) && $job_id === $event['args'][0] ) {
						wp_unschedule_event( $timestamp, 'velocita_process_form_integrations', $event['args'] );
					}
				}
			}
		}
		if ( function_exists( 'as_unschedule_action' ) ) {
			as_unschedule_action( 'velocita_process_form_integrations', array( $job_id ), 'velocity-builder' );
		}
	}
	global $wpdb;
	$table = velocita_builder_submissions_table();
	$wpdb->delete( $table, array( 'email' => $email ), array( '%s' ) );
	foreach ( array_unique( $GLOBALS['vb_q_posts'] ) as $post_id ) {
		wp_delete_post( (int) $post_id, true );
	}
	foreach ( array_unique( $GLOBALS['vb_q_options'] ) as $option ) {
		delete_option( $option );
	}
	delete_transient( 'velocita_form_rl_' . md5( velocita_builder_client_ip() ) );
	velocita_builder_rate_limit_reset( 'velocita_form_rl_' . md5( velocita_builder_client_ip() ) );
	remove_all_filters( 'pre_http_request' );
}

$fail = count( $GLOBALS['vb_q_fail'] );
WP_CLI::log( sprintf( "\nResultado: %d OK, %d fallidos", $GLOBALS['vb_q_ok'], $fail ) );
if ( $fail ) {
	WP_CLI::halt( 1 );
}
