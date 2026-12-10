<?php
/**
 * Velocita Builder - features/breakpoints
 *
 * Breakpoints personalizados (ajustes y uso en el CSS).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Default breakpoints
function velocita_get_breakpoints() {
	$default = array(
		array( 'name' => 'tablet', 'label' => __( 'Tablet', 'velocita-builder' ), 'width' => 768, 'icon' => 'tablet' ),
		array( 'name' => 'mobile', 'label' => __( 'Movil', 'velocita-builder' ), 'width' => 480, 'icon' => 'mobile' ),
	);
	$stored = get_option( 'velocita_breakpoints', '' );
	if ( ! empty( $stored ) ) {
		$parsed = json_decode( $stored, true );
		if ( is_array( $parsed ) ) return $parsed;
	}
	return $default;
}

// Settings page: Velocita > Breakpoints
function velocita_breakpoints_settings_page() {
	add_submenu_page( 'velocita-builder', __( 'Breakpoints', 'velocita-builder' ), __( 'Breakpoints', 'velocita-builder' ), 'manage_options', 'velocita-breakpoints', 'velocita_render_breakpoints_page' );
}

add_action( 'admin_menu', 'velocita_breakpoints_settings_page', 30 );

function velocita_render_breakpoints_page() {
	$notice = '';
	if ( isset( $_POST['velocita_breakpoints'] ) && wp_verify_nonce( $_POST['_wpnonce'], 'velocita_bp_save' ) ) {
		$raw = wp_unslash( $_POST['velocita_breakpoints'] );
		$parsed = json_decode( $raw, true );
		if ( is_array( $parsed ) ) {
			// Sort by width descending
			usort( $parsed, function( $a, $b ) { return intval( $b['width'] ) - intval( $a['width'] ); } );
			update_option( 'velocita_breakpoints', wp_json_encode( $parsed ) );
			$notice = '<div class="notice notice-success is-dismissible" role="status" aria-live="polite"><p>Breakpoints guardados.</p></div>';
		}
	}
	$bps = velocita_get_breakpoints();
	$json = wp_json_encode( $bps );
	?>
	<main class="wrap velocita-admin">
		<header class="vb-page-header">
			<span class="vb-eyebrow">Velocita Builder</span>
			<h1>Breakpoints personalizados</h1>
			<p class="vb-page-desc">Define los breakpoints para el diseño responsive. Se ordenan de mayor a menor ancho y alimentan el CSS generado.</p>
		</header>
		<?php echo $notice; ?>
		<form method="post">
			<?php wp_nonce_field( 'velocita_bp_save' ); ?>
			<div class="vb-card">
				<div class="vb-card-header">
					<span class="vb-card-icon dashicons dashicons-desktop" aria-hidden="true"></span>
					<div class="vb-card-heading">
						<h2>Puntos de ruptura</h2>
						<p>El nombre es el slug que se usa en el editor; la etiqueta es el texto visible.</p>
					</div>
				</div>
				<div class="vb-card-body">
					<div class="vb-table-wrap">
						<table class="widefat vb-bp-table" id="bp-table">
							<caption class="screen-reader-text">Breakpoints personalizados</caption>
							<thead><tr><th scope="col">Nombre (slug)</th><th scope="col">Etiqueta</th><th scope="col">Ancho (px)</th><th scope="col"><span class="screen-reader-text">Acciones</span></th></tr></thead>
							<tbody></tbody>
						</table>
					</div>
					<input type="hidden" name="velocita_breakpoints" id="bp-json" value="<?php echo esc_attr( $json ); ?>">
					<div class="vb-actions">
						<button type="button" id="bp-add" class="button">+ Agregar breakpoint</button>
					</div>
				</div>
			</div>
			<div class="vb-actions">
				<input type="submit" class="button button-primary" value="Guardar">
			</div>
		</form>
		<script>
			var bps = <?php echo $json; ?>;
			function render() {
				var t = document.getElementById("bp-table").querySelector("tbody");
				t.innerHTML = "";
				bps.forEach(function(b, i) {
					t.innerHTML += '<tr><td><input type="text" value="' + b.name + '" data-i="' + i + '" data-f="name" class="regular-text" aria-label="Nombre del breakpoint ' + (i + 1) + '"></td><td><input type="text" value="' + (b.label||"") + '" data-i="' + i + '" data-f="label" class="regular-text" aria-label="Etiqueta del breakpoint ' + (i + 1) + '"></td><td><input type="number" value="' + b.width + '" data-i="' + i + '" data-f="width" class="small-text" aria-label="Ancho en píxeles del breakpoint ' + (i + 1) + '"> px</td><td><button type="button" class="button button-small" aria-label="Eliminar breakpoint ' + (i + 1) + '" title="Eliminar breakpoint" onclick="bps.splice(' + i + ',1);render()">X</button></td></tr>';
				});
				document.getElementById("bp-json").value = JSON.stringify(bps);
			}
			document.getElementById("bp-add").onclick = function() { bps.push({name:"custom-"+(bps.length+1),label:"Custom",width:1024}); render(); };
			document.getElementById("bp-table").addEventListener("change", function(e) {
				if (e.target.dataset.i && e.target.dataset.f) { bps[e.target.dataset.i][e.target.dataset.f] = e.target.value; document.getElementById("bp-json").value = JSON.stringify(bps); }
			});
			render();
		</script>
	</main>
	<?php
}

// Pass breakpoints to JS via velocita_wp_config
function velocita_inject_breakpoints() {
	$bps = velocita_get_breakpoints();
	$bps_json = wp_json_encode( $bps );
	echo '<script>window.__velocita_breakpoints = ' . $bps_json . ';</script>';
}

add_action( 'admin_head', 'velocita_inject_breakpoints' );

// PHP CSS generator helper: get breakpoint widths
function velocita_get_breakpoint_widths() {
	$bps = velocita_get_breakpoints();
	$widths = array();
	foreach ( $bps as $bp ) { $widths[ $bp['name'] ] = intval( $bp['width'] ); }
	return $widths;
}
