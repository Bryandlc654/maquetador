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

/**
 * Sanea y normaliza la lista de breakpoints antes de guardarla.
 * - name: slug estable (clave usada por el CSS y el editor).
 * - label: texto visible sin HTML.
 * - width: entero entre 240 y 3840 px.
 * Devuelve la lista ordenada de mayor a menor ancho.
 */
function velocita_builder_sanitize_breakpoints( $parsed ) {
	if ( ! is_array( $parsed ) ) {
		return array();
	}

	$clean = array();
	foreach ( $parsed as $index => $breakpoint ) {
		if ( ! is_array( $breakpoint ) ) {
			continue;
		}

		$name = isset( $breakpoint['name'] ) ? sanitize_key( $breakpoint['name'] ) : '';
		if ( '' === $name ) {
			$name = 'custom-' . ( $index + 1 );
		}

		$label = isset( $breakpoint['label'] ) ? sanitize_text_field( $breakpoint['label'] ) : '';
		if ( '' === $label ) {
			$label = ucfirst( $name );
		}

		$width = isset( $breakpoint['width'] ) ? intval( $breakpoint['width'] ) : 0;
		if ( $width <= 0 ) {
			$width = 1024;
		}
		$width = max( 240, min( 3840, $width ) );

		$item = array(
			'name'  => $name,
			'label' => $label,
			'width' => $width,
		);
		if ( ! empty( $breakpoint['icon'] ) ) {
			$item['icon'] = sanitize_key( $breakpoint['icon'] );
		}
		$clean[] = $item;
	}

	usort( $clean, function ( $a, $b ) {
		return intval( $b['width'] ) <=> intval( $a['width'] );
	} );

	return $clean;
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
			$parsed = velocita_builder_sanitize_breakpoints( $parsed );
			update_option( 'velocita_breakpoints', wp_json_encode( $parsed ), false );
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
			var bps = <?php echo wp_json_encode( $bps, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?>;
			function makeInput(value, index, field, type, ariaLabel) {
				var input = document.createElement("input");
				input.type = type;
				input.value = value == null ? "" : String(value);
				input.className = type === "number" ? "small-text" : "regular-text";
				input.setAttribute("data-i", String(index));
				input.setAttribute("data-f", field);
				input.setAttribute("aria-label", ariaLabel);
				if (type === "number") {
					input.min = "240";
					input.max = "3840";
				}
				return input;
			}
			function textCell(input) {
				var td = document.createElement("td");
				td.appendChild(input);
				return td;
			}
			function render() {
				var tbody = document.getElementById("bp-table").querySelector("tbody");
				tbody.textContent = "";
				bps.forEach(function(b, i) {
					var tr = document.createElement("tr");
					tr.appendChild(textCell(makeInput(b.name, i, "name", "text", "Nombre del breakpoint " + (i + 1))));
					tr.appendChild(textCell(makeInput(b.label || "", i, "label", "text", "Etiqueta del breakpoint " + (i + 1))));
					var widthTd = document.createElement("td");
					widthTd.appendChild(makeInput(b.width, i, "width", "number", "Ancho en píxeles del breakpoint " + (i + 1)));
					widthTd.appendChild(document.createTextNode(" px"));
					tr.appendChild(widthTd);
					var actionTd = document.createElement("td");
					var remove = document.createElement("button");
					remove.type = "button";
					remove.className = "button button-small";
					remove.title = "Eliminar breakpoint";
					remove.setAttribute("aria-label", "Eliminar breakpoint " + (i + 1));
					remove.textContent = "X";
					remove.addEventListener("click", function() {
						bps.splice(i, 1);
						render();
					});
					actionTd.appendChild(remove);
					tr.appendChild(actionTd);
					tbody.appendChild(tr);
				});
				document.getElementById("bp-json").value = JSON.stringify(bps);
			}
			document.getElementById("bp-add").onclick = function() { bps.push({name:"custom-"+(bps.length+1),label:"Custom",width:1024}); render(); };
			document.getElementById("bp-table").addEventListener("change", function(e) {
				var target = e.target;
				if (target.dataset.i === undefined || !target.dataset.f) return;
				var index = parseInt(target.dataset.i, 10);
				if (isNaN(index) || !bps[index]) return;
				bps[index][target.dataset.f] = target.value;
				document.getElementById("bp-json").value = JSON.stringify(bps);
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
