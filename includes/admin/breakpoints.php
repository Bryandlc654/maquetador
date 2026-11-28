<?php
/**
 * Velocita Builder - breakpoints
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   CUSTOM BREAKPOINTS
   ========================================================================== */

// Default breakpoints
function velocita_get_breakpoints() {
	$default = array(
		array( 'name' => 'tablet', 'label' => 'Tablet', 'width' => 768, 'icon' => 'tablet' ),
		array( 'name' => 'mobile', 'label' => 'Movil', 'width' => 480, 'icon' => 'mobile' ),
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
	add_submenu_page( 'velocita-builder', 'Breakpoints', 'Breakpoints', 'manage_options', 'velocita-breakpoints', 'velocita_render_breakpoints_page' );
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

// AJAX: Process Load More for Loop Grid
function velocita_builder_ajax_load_more_posts() {
	check_ajax_referer( 'velocita_load_more', 'nonce' );

	$content_raw  = isset( $_POST['query'] ) ? wp_unslash( $_POST['query'] ) : '';
	$children_raw = isset( $_POST['children'] ) ? wp_unslash( $_POST['children'] ) : '';
	$paged        = isset( $_POST['page'] ) ? intval( $_POST['page'] ) : 2;
	$post_id      = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$loop_id      = isset( $_POST['loop_id'] ) ? sanitize_key( (string) wp_unslash( $_POST['loop_id'] ) ) : '';
	$start_index  = isset( $_POST['index'] ) ? max( 0, intval( $_POST['index'] ) ) : 0;

	$content  = json_decode( $content_raw, true );
	$children = json_decode( $children_raw, true );

	if ( ! is_array( $content ) ) {
		wp_send_json_error( array( 'message' => 'Parámetros de consulta inválidos.' ) );
	}
	if ( ! is_array( $children ) ) {
		$children = array();
	}
	$children = velocita_builder_sanitize_elements( array_slice( $children, 0, 100 ) );
	$paged    = max( 1, min( $paged, 1000 ) );

	// P1-02: independent loop item templates.
	$template_id     = isset( $_POST['template_id'] ) ? intval( $_POST['template_id'] ) : 0;
	$alt_template_id = isset( $_POST['alt_template_id'] ) ? intval( $_POST['alt_template_id'] ) : 0;
	$alt_every       = isset( $_POST['alt_every'] ) ? max( 0, intval( $_POST['alt_every'] ) ) : 0;
	$alt_positions   = isset( $_POST['alt_positions'] ) ? sanitize_text_field( wp_unslash( $_POST['alt_positions'] ) ) : '';
	if ( $template_id > 0 ) {
		$content['loopTemplateId'] = $template_id;
	}
	if ( $alt_template_id > 0 ) {
		$content['loopTemplateAltId'] = $alt_template_id;
	}
	$content['loopAltEvery']     = $alt_every;
	$content['loopAltPositions'] = $alt_positions;

	// P1-02: keep the active frontend filters across AJAX pages.
	$filters_raw   = isset( $_POST['filters'] ) ? wp_unslash( $_POST['filters'] ) : '{}';
	$filters_input = json_decode( $filters_raw, true );
	$filters       = array();
	if ( is_array( $filters_input ) ) {
		foreach ( $filters_input as $filter_key => $filter_value ) {
			$filter_key = sanitize_key( (string) $filter_key );
			if ( 0 === strpos( $filter_key, 'vb_filter_' ) ) {
				$filters[ $filter_key ] = sanitize_text_field( (string) $filter_value );
			}
		}
	}

	$query_args = velocita_build_wp_query_args( $content, $paged, $filters, $loop_id );
	$posts_q    = new WP_Query( $query_args );
	$GLOBALS['velocita_skip_loop_item_css'] = true;
	$rendered   = velocita_builder_render_loop_items( $posts_q->posts, $content, $children, $start_index );

	wp_send_json_success( array(
		'html'      => $rendered['html'],
		'count'     => intval( $rendered['count'] ),
		'index'     => intval( $start_index ) + intval( $rendered['count'] ),
		'has_more'  => $paged < $posts_q->max_num_pages && $rendered['count'] > 0,
		'next_page' => $paged + 1,
	) );
}
add_action( 'wp_ajax_velocita_load_more_posts', 'velocita_builder_ajax_load_more_posts' );
add_action( 'wp_ajax_nopriv_velocita_load_more_posts', 'velocita_builder_ajax_load_more_posts' );

// Enqueue lightweight vanilla JS script for Loop Grid interactions
function velocita_builder_loop_script() {
	if ( is_admin() ) return;
	if ( ! velocita_builder_context_has_loop_features() ) return;
	wp_register_script( 'velocita-loop', false );
	wp_enqueue_script( 'velocita-loop' );
	wp_add_inline_script( 'velocita-loop', '
		(function() {
			function collectFilters() {
				var out = {};
				try {
					new URLSearchParams(window.location.search).forEach(function(value, key) {
						if (key.indexOf("vb_filter_") === 0) { out[key] = value; }
					});
				} catch (e) {}
				return out;
			}

			document.addEventListener("change", function(e) {
				var select = e.target.closest(".vb-loop-filter-select");
				if (!select) return;
				var form = select.closest(".vb-loop-filters");
				var url;
				try { url = new URL(window.location.href); } catch (err) { if (form) form.submit(); return; }
				if (form) {
					var fields = form.querySelectorAll(".vb-loop-filter-select");
					for (var i = 0; i < fields.length; i++) {
						var param = fields[i].getAttribute("data-param") || fields[i].name;
						if (!param) continue;
						if (fields[i].value) { url.searchParams.set(param, fields[i].value); }
						else { url.searchParams.delete(param); }
					}
				}
				url.searchParams.delete("paged");
				window.location.href = url.toString();
			});

			document.addEventListener("click", function(e) {
				var carouselBtn = e.target.closest(".vb-loop-carousel-prev,.vb-loop-carousel-next");
				if (carouselBtn) {
					var carousel = carouselBtn.closest(".vb-loop-carousel");
					var track = carousel ? carousel.querySelector(".vb-loop-carousel-track") : null;
					if (!track) return;
					e.preventDefault();
					var direction = carouselBtn.classList.contains("vb-loop-carousel-next") ? 1 : -1;
					track.scrollBy({ left: direction * Math.max(240, track.clientWidth * 0.85), behavior: "smooth" });
					return;
				}

				var btn = e.target.closest(".vb-load-more-btn");
				if (!btn) return;
				e.preventDefault();
				var query = btn.getAttribute("data-query");
				var children = btn.getAttribute("data-children");
				var currentPage = parseInt(btn.getAttribute("data-page") || "1", 10);
				var nextPage = currentPage + 1;
				var maxPages = parseInt(btn.getAttribute("data-max-pages") || "1", 10);
				var postId = btn.getAttribute("data-post-id") || "0";
				var nonce = btn.getAttribute("data-nonce") || "";

				btn.disabled = true;
				var originalText = btn.textContent;
				btn.textContent = "Cargando...";

				var formData = new FormData();
				formData.append("action", "velocita_load_more_posts");
				formData.append("nonce", nonce);
				formData.append("query", query);
				formData.append("children", children);
				formData.append("page", nextPage);
				formData.append("post_id", postId);
				formData.append("loop_id", btn.getAttribute("data-loop-id") || "");
				formData.append("template_id", btn.getAttribute("data-template") || "0");
				formData.append("alt_template_id", btn.getAttribute("data-alt-template") || "0");
				formData.append("alt_every", btn.getAttribute("data-alt-every") || "0");
				formData.append("alt_positions", btn.getAttribute("data-alt-positions") || "");
				formData.append("index", btn.getAttribute("data-index") || "0");
				formData.append("filters", JSON.stringify(collectFilters()));

				fetch("' . admin_url( 'admin-ajax.php' ) . '", { method: "POST", body: formData })
				.then(function(r) { return r.json(); })
				.then(function(res) {
					if (res.success && res.data && parseInt(res.data.count || "0", 10) > 0 && res.data.html) {
						var wrapper = btn.closest(".vb-loop-grid-wrapper");
						var itemsContainer = wrapper ? wrapper.querySelector(".vb-loop-grid-items") : null;
						if (itemsContainer) { itemsContainer.insertAdjacentHTML("beforeend", res.data.html); }
						btn.setAttribute("data-index", String(res.data.index || 0));
						btn.setAttribute("data-page", String(nextPage));
						if (nextPage >= maxPages || !res.data.has_more) {
							btn.remove();
						} else {
							btn.disabled = false;
							btn.textContent = originalText;
						}
					} else {
						btn.remove();
					}
				})
				.catch(function() {
					btn.disabled = false;
					btn.textContent = originalText;
				});
			});
		})();
	' );
}
add_action( 'wp_enqueue_scripts', 'velocita_builder_loop_script' );



