<?php
/**
 * Velocita Builder - core/audit-log
 *
 * Registro de auditoria en tabla propia y pantalla de consulta.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const VELOCITA_AUDIT_DB_VERSION = '1';

function velocita_builder_audit_table() {
	global $wpdb;
	return $wpdb->prefix . 'velocita_audit_log';
}

/** Dias que se conservan las entradas (filtrable). */
function velocita_builder_audit_retention_days() {
	return max( 1, (int) apply_filters( 'velocita_audit_retention_days', 90 ) );
}

function velocita_builder_maybe_create_audit_table() {
	if ( VELOCITA_AUDIT_DB_VERSION === get_option( 'velocita_audit_db_version' ) ) {
		return;
	}
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$table   = velocita_builder_audit_table();
	$charset = $wpdb->get_charset_collate();
	dbDelta( "CREATE TABLE {$table} (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		created_at datetime NOT NULL,
		user_id bigint(20) unsigned NOT NULL DEFAULT 0,
		user_login varchar(60) NOT NULL DEFAULT '',
		action varchar(64) NOT NULL DEFAULT '',
		post_id bigint(20) unsigned NOT NULL DEFAULT 0,
		details varchar(255) NOT NULL DEFAULT '',
		ip varchar(64) NOT NULL DEFAULT '',
		PRIMARY KEY  (id),
		KEY created_at (created_at),
		KEY action (action),
		KEY post_id (post_id)
	) {$charset};" );

	// Migrar las entradas de la opcion antigua (mas antiguas primero).
	$legacy = get_option( '_velocita_audit_logs' );
	if ( is_array( $legacy ) ) {
		foreach ( array_reverse( $legacy ) as $entry ) {
			if ( ! is_array( $entry ) ) {
				continue;
			}
			$wpdb->insert( $table, array(
				'created_at' => isset( $entry['timestamp'] ) ? (string) $entry['timestamp'] : current_time( 'mysql' ),
				'user_id'    => (int) ( $entry['user_id'] ?? 0 ),
				'user_login' => substr( (string) ( $entry['user_login'] ?? '' ), 0, 60 ),
				'action'     => substr( (string) ( $entry['action'] ?? '' ), 0, 64 ),
				'post_id'    => (int) ( $entry['post_id'] ?? 0 ),
				'details'    => substr( (string) ( $entry['details'] ?? '' ), 0, 255 ),
				'ip'         => substr( (string) ( $entry['ip'] ?? '' ), 0, 64 ),
			), array( '%s', '%d', '%s', '%s', '%d', '%s', '%s' ) );
		}
	}
	delete_option( '_velocita_audit_logs' );
	update_option( 'velocita_audit_db_version', VELOCITA_AUDIT_DB_VERSION, false );
}

add_action( 'init', 'velocita_builder_maybe_create_audit_table', 5 );

// Registro de auditoria de seguridad (misma firma que antes).
function velocita_builder_log_audit( $action, $post_id = 0, $details = '' ) {
	global $wpdb;
	$user      = wp_get_current_user();
	$log_entry = array(
		'timestamp'  => current_time( 'mysql' ),
		'user_id'    => (int) $user->ID,
		'user_login' => $user->user_login ? $user->user_login : 'anonymous',
		'action'     => sanitize_text_field( $action ),
		'post_id'    => intval( $post_id ),
		'details'    => sanitize_text_field( $details ),
		'ip'         => velocita_builder_client_ip(),
	);

	if ( VELOCITA_AUDIT_DB_VERSION !== get_option( 'velocita_audit_db_version' ) ) {
		velocita_builder_maybe_create_audit_table();
	}
	$wpdb->insert( velocita_builder_audit_table(), array(
		'created_at' => $log_entry['timestamp'],
		'user_id'    => $log_entry['user_id'],
		'user_login' => substr( $log_entry['user_login'], 0, 60 ),
		'action'     => substr( $log_entry['action'], 0, 64 ),
		'post_id'    => $log_entry['post_id'],
		'details'    => substr( $log_entry['details'], 0, 255 ),
		'ip'         => substr( $log_entry['ip'], 0, 64 ),
	), array( '%s', '%d', '%s', '%s', '%d', '%s', '%s' ) );

	do_action( 'velocita_builder_audit_log', $log_entry );
}

/* Purga diaria de entradas antiguas. */
function velocita_builder_schedule_audit_purge() {
	if ( ! wp_next_scheduled( 'velocita_builder_audit_purge' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'velocita_builder_audit_purge' );
	}
}

add_action( 'init', 'velocita_builder_schedule_audit_purge' );

function velocita_builder_run_audit_purge() {
	global $wpdb;
	$table  = velocita_builder_audit_table();
	$cutoff = gmdate( 'Y-m-d H:i:s', current_time( 'timestamp' ) - velocita_builder_audit_retention_days() * DAY_IN_SECONDS );
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE created_at < %s", $cutoff ) );
}

add_action( 'velocita_builder_audit_purge', 'velocita_builder_run_audit_purge' );

/* Pantalla de consulta. */
function velocita_builder_audit_menu() {
	add_submenu_page( 'velocita-builder', __( 'Auditoría', 'velocita-builder' ), __( 'Auditoría', 'velocita-builder' ), 'manage_options', 'velocita-audit', 'velocita_builder_render_audit_page' );
}

add_action( 'admin_menu', 'velocita_builder_audit_menu', 25 );

function velocita_builder_render_audit_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	global $wpdb;
	$table    = velocita_builder_audit_table();
	$action   = isset( $_GET['audit_action'] ) ? sanitize_key( wp_unslash( $_GET['audit_action'] ) ) : '';
	$per_page = 50;
	$paged    = max( 1, isset( $_GET['paged'] ) ? intval( $_GET['paged'] ) : 1 );
	$where    = $action ? $wpdb->prepare( 'WHERE action = %s', $action ) : '';
	$total    = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$table} {$where}" );
	$rows     = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$table} {$where} ORDER BY id DESC LIMIT %d OFFSET %d", $per_page, ( $paged - 1 ) * $per_page ) );
	$actions  = $wpdb->get_col( "SELECT DISTINCT action FROM {$table} ORDER BY action" );

	echo '<main class="wrap velocita-admin">';
	echo '<header class="vb-page-header"><span class="vb-eyebrow">Velocita Builder</span><h1>Auditoría</h1><p class="vb-page-desc">Acciones relevantes del builder (guardados, plantillas, diseño global, restauraciones...). Se conservan ' . intval( velocita_builder_audit_retention_days() ) . ' días.</p></header>';
	echo '<div class="vb-card"><div class="vb-card-header"><span class="vb-card-icon dashicons dashicons-list-view" aria-hidden="true"></span><div class="vb-card-heading"><h2>Registro de actividad</h2><p>Acciones relevantes del builder y su contexto.</p></div><span class="vb-badge is-neutral">' . esc_html( $total ) . '</span></div><div class="vb-card-body">';
	echo '<div class="vb-toolbar"><form method="get" class="vb-filter"><input type="hidden" name="page" value="velocita-audit"><label class="screen-reader-text" for="velocita-audit-action">Filtrar por acción</label><select id="velocita-audit-action" name="audit_action"><option value="">Todas las acciones</option>';
	foreach ( $actions as $a ) {
		echo '<option value="' . esc_attr( $a ) . '"' . selected( $action, $a, false ) . '>' . esc_html( $a ) . '</option>';
	}
	echo '</select> <button class="button">Filtrar</button></form></div>';

	if ( ! $rows ) {
		echo '<div class="vb-empty"><span class="vb-empty-icon" aria-hidden="true">&#128203;</span><h2>No hay entradas</h2><p>Todavía no se ha registrado actividad del builder para este filtro.</p></div></div></div></main>';
		return;
	}
	echo '<div class="vb-table-wrap"><table class="widefat striped"><caption class="screen-reader-text">Registro de auditoría</caption><thead><tr><th scope="col">Fecha</th><th scope="col">Usuario</th><th scope="col">Acción</th><th scope="col">Contenido</th><th scope="col">Detalle</th><th scope="col">IP</th></tr></thead><tbody>';
	foreach ( $rows as $r ) {
		$post_cell = '-';
		if ( $r->post_id ) {
			$link      = get_edit_post_link( (int) $r->post_id );
			$title     = get_the_title( (int) $r->post_id );
			$label     = '#' . intval( $r->post_id ) . ( $title ? ' ' . $title : '' );
			$post_cell = $link ? '<a href="' . esc_url( $link ) . '">' . esc_html( $label ) . '</a>' : esc_html( $label );
		}
		echo '<tr><td class="vb-mono">' . esc_html( $r->created_at ) . '</td><td>' . esc_html( $r->user_login ) . '</td><td><code>' . esc_html( $r->action ) . '</code></td><td>' . $post_cell . '</td><td>' . esc_html( $r->details ) . '</td><td class="vb-mono">' . esc_html( $r->ip ) . '</td></tr>';
	}
	echo '</tbody></table></div>';
	$pages = (int) ceil( $total / $per_page );
	if ( $pages > 1 ) {
		echo '<div class="tablenav"><div class="tablenav-pages">' . paginate_links( array(
			'base'    => add_query_arg( 'paged', '%#%' ),
			'format'  => '',
			'current' => $paged,
			'total'   => $pages,
		) ) . '</div></div>';
	}
	echo '</div></div></main>';
}
