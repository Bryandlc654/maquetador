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
	if ( isset( $_POST['velocita_breakpoints'] ) && wp_verify_nonce( $_POST['_wpnonce'], 'velocita_bp_save' ) ) {
		$raw = wp_unslash( $_POST['velocita_breakpoints'] );
		$parsed = json_decode( $raw, true );
		if ( is_array( $parsed ) ) {
			// Sort by width descending
			usort( $parsed, function( $a, $b ) { return intval( $b['width'] ) - intval( $a['width'] ); } );
			update_option( 'velocita_breakpoints', wp_json_encode( $parsed ) );
			echo '<div class="updated"><p>Breakpoints guardados.</p></div>';
		}
	}
	$bps = velocita_get_breakpoints();
	$json = wp_json_encode( $bps );
	?>
	<div class="wrap" style="max-width:700px">
		<h1>Breakpoints Personalizados</h1>
		<p>Define los breakpoints para el diseno responsive. Se ordenan de mayor a menor ancho.</p>
		<form method="post">
			<?php wp_nonce_field( 'velocita_bp_save' ); ?>
			<table class="form-table" id="bp-table">
				<thead><tr><th>Nombre (slug)</th><th>Etiqueta</th><th>Ancho (px)</th><th></th></tr></thead>
				<tbody></tbody>
			</table>
			<input type="hidden" name="velocita_breakpoints" id="bp-json" value="<?php echo esc_attr( $json ); ?>">
			<p><button type="button" id="bp-add" class="button">+ Agregar breakpoint</button></p>
			<p class="submit"><input type="submit" class="button-primary" value="Guardar"></p>
		</form>
		<script>
			var bps = <?php echo $json; ?>;
			function render() {
				var t = document.getElementById("bp-table").querySelector("tbody");
				t.innerHTML = "";
				bps.forEach(function(b, i) {
					t.innerHTML += '<tr><td><input type="text" value="' + b.name + '" data-i="' + i + '" data-f="name" class="regular-text"></td><td><input type="text" value="' + (b.label||"") + '" data-i="' + i + '" data-f="label" class="regular-text"></td><td><input type="number" value="' + b.width + '" data-i="' + i + '" data-f="width" class="small-text"> px</td><td><button type="button" class="button" onclick="bps.splice(' + i + ',1);render()">X</button></td></tr>';
				});
				document.getElementById("bp-json").value = JSON.stringify(bps);
			}
			document.getElementById("bp-add").onclick = function() { bps.push({name:"custom-"+(bps.length+1),label:"Custom",width:1024}); render(); };
			document.getElementById("bp-table").addEventListener("change", function(e) {
				if (e.target.dataset.i && e.target.dataset.f) { bps[e.target.dataset.i][e.target.dataset.f] = e.target.value; document.getElementById("bp-json").value = JSON.stringify(bps); }
			});
			render();
		</script>
	</div>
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
