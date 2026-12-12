<?php
/**
 * Velocita Builder - render/loop
 *
 * Loop Grid: items, plantillas, filtros, paginacion y endpoint publico "Cargar mas".
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Busca un elemento loop_grid por su id saneado (el mismo que se imprime en
 * data-loop-id) dentro de un arbol de elementos.
 */
function velocita_builder_find_loop_by_key( $elements, $loop_id ) {
	if ( ! is_array( $elements ) ) {
		return null;
	}
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( isset( $el['id'], $el['type'] ) && 'loop_grid' === $el['type'] && sanitize_key( (string) $el['id'] ) === $loop_id ) {
			return $el;
		}
		if ( ! empty( $el['children'] ) ) {
			$found = velocita_builder_find_loop_by_key( $el['children'], $loop_id );
			if ( $found ) {
				return $found;
			}
		}
	}
	return null;
}

/**
 * Localiza la configuracion guardada de un Loop Grid visible publicamente:
 * primero en el post indicado (si el visitante puede verlo) y despues en las
 * plantillas publicadas (theme builder, popups, loop items, globales).
 */
function velocita_builder_find_public_loop_element( $loop_id, $post_id ) {
	if ( $post_id > 0 ) {
		$post = get_post( $post_id );
		if ( $post && ( is_post_publicly_viewable( $post ) || current_user_can( 'read_post', $post_id ) ) ) {
			$found = velocita_builder_find_loop_by_key( velocita_builder_decode_json_value( (string) get_post_meta( $post_id, '_velocita_elements_json', true ) ), $loop_id );
			if ( $found ) {
				return $found;
			}
		}
	}
	// Loops en plantillas/componentes/globales: indice cacheado (antes se
	// decodificaban hasta 400 posts en cada peticion anonima).
	return velocita_builder_find_indexed_element( 'loop_grid', $loop_id );
}

// AJAX: Process Load More for Loop Grid
function velocita_builder_ajax_load_more_posts() {
	check_ajax_referer( 'velocita_load_more', 'nonce' );

	$paged       = isset( $_POST['page'] ) ? intval( $_POST['page'] ) : 2;
	$post_id     = isset( $_POST['post_id'] ) ? intval( $_POST['post_id'] ) : 0;
	$loop_id     = isset( $_POST['loop_id'] ) ? sanitize_key( (string) wp_unslash( $_POST['loop_id'] ) ) : '';
	$start_index = isset( $_POST['index'] ) ? max( 0, intval( $_POST['index'] ) ) : 0;
	$paged       = max( 1, min( $paged, 1000 ) );

	// Seguridad: la consulta, los hijos y las plantillas se leen SIEMPRE de la
	// configuracion guardada del Loop Grid, nunca del cliente (endpoint publico).
	$loop_el = '' !== $loop_id ? velocita_builder_find_public_loop_element( $loop_id, $post_id ) : null;
	if ( ! $loop_el ) {
		wp_send_json_error( array( 'message' => __( 'Loop no encontrado.', 'velocita-builder' ) ), 404 );
	}
	$content  = isset( $loop_el['content'] ) && is_array( $loop_el['content'] ) ? $loop_el['content'] : array();
	$children = isset( $loop_el['children'] ) && is_array( $loop_el['children'] ) ? $loop_el['children'] : array();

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
			var ajax = "' . esc_js( admin_url( 'admin-ajax.php' ) ) . '";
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
				var currentPage = parseInt(btn.getAttribute("data-page") || "1", 10);
				var nextPage = currentPage + 1;
				var maxPages = parseInt(btn.getAttribute("data-max-pages") || "1", 10);
				var postId = btn.getAttribute("data-post-id") || "0";
				var nonce = btn.getAttribute("data-nonce") || "";

				btn.disabled = true;
				var originalText = btn.textContent;
				btn.textContent = "Cargando...";

				var nonceValue = nonce;
				function makeFormData() {
					var fd = new FormData();
					fd.append("action", "velocita_load_more_posts");
					fd.append("nonce", nonceValue);
					fd.append("page", nextPage);
					fd.append("post_id", postId);
					fd.append("loop_id", btn.getAttribute("data-loop-id") || "");
					fd.append("index", btn.getAttribute("data-index") || "0");
					fd.append("filters", JSON.stringify(collectFilters()));
					return fd;
				}
				function refreshNonce() {
					var fd = new FormData();
					fd.append("action", "velocita_refresh_nonce");
					return fetch(ajax, { method: "POST", body: fd, credentials: "same-origin" })
					.then(function(r) { return r.text(); })
					.then(function(text) {
						var body = null;
						try { body = JSON.parse(text); } catch (e) {}
						if (body && body.success && body.data && body.data.nonces && body.data.nonces.velocita_load_more) {
							nonceValue = body.data.nonces.velocita_load_more;
							btn.setAttribute("data-nonce", nonceValue);
							return true;
						}
						return false;
					})
					.catch(function() { return false; });
				}
				function attempt(retried) {
					return fetch(ajax, { method: "POST", body: makeFormData(), credentials: "same-origin" })
					.then(function(r) {
						return r.text().then(function(text) {
							var body = null;
							try { body = JSON.parse(text); } catch (e) {}
							return { status: r.status, body: body };
						});
					})
					.then(function(result) {
						if (!retried && (!result.body || result.status === 403)) {
							return refreshNonce().then(function(ok) {
								if (ok) return attempt(true);
								return result;
							});
						}
						return result;
					});
				}
				refreshNonce().then(function() { return attempt(false); })
				.then(function(result) {
					var res = result.body || {};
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

/**
 * P1-02: resolves the elements of an independent Loop Item template.
 */
function velocita_builder_get_loop_item_elements( $template_id ) {
	$template_id = intval( $template_id );
	if ( $template_id <= 0 ) {
		return array();
	}
	$template_post = get_post( $template_id );
	if ( ! $template_post || ! in_array( $template_post->post_type, array( 'velocita_loop_item', 'velocita_template', 'velocita_popup' ), true ) ) {
		return array();
	}
	// Plantillas en borrador/privadas solo para quien puede editarlas.
	if ( 'publish' !== $template_post->post_status && ! current_user_can( 'edit_post', $template_id ) ) {
		return array();
	}
	$raw      = get_post_meta( $template_id, '_velocita_elements_json', true );
	$elements = velocita_builder_decode_json_value( (string) $raw );
	return is_array( $elements ) ? $elements : array();
}

/**
 * P1-02: inline CSS for independent Loop Item templates. The loop item is a
 * separate post, so its generated CSS is not part of the page stylesheet.
 */
function velocita_builder_loop_item_style_markup( $template_id ) {
	static $printed = array();
	// The initial page already printed the template CSS; AJAX fragments only add items.
	if ( ! empty( $GLOBALS['velocita_skip_loop_item_css'] ) ) {
		return '';
	}
	$template_id = intval( $template_id );
	if ( $template_id <= 0 || isset( $printed[ $template_id ] ) ) {
		return '';
	}
	$printed[ $template_id ] = true;
	$elements = velocita_builder_get_loop_item_elements( $template_id );
	if ( empty( $elements ) ) {
		return '';
	}
	$css = velocita_builder_generate_css_from_elements( $elements, $template_id );
	if ( '' === trim( (string) $css ) ) {
		return '';
	}
	return '<style class="vb-loop-item-css" data-loop-template="' . intval( $template_id ) . '">' . $css . '</style>';
}

function velocita_builder_loop_filter_taxonomies( $content ) {	$taxonomies = array();
	if ( ! empty( $content['filtersTaxonomies'] ) ) {
		$raw_taxonomies = $content['filtersTaxonomies'];
		$raw_taxonomies = is_array( $raw_taxonomies ) ? $raw_taxonomies : explode( ',', (string) $raw_taxonomies );
		$taxonomies = array_filter( array_map( 'sanitize_key', $raw_taxonomies ) );
	}
	if ( empty( $taxonomies ) && ! empty( $content['queryTaxonomy'] ) ) {
		$taxonomies = array( sanitize_key( $content['queryTaxonomy'] ) );
	}
	return array_values( array_unique( $taxonomies ) );
}

function velocita_builder_loop_filter_value( $taxonomy, $el_id ) {
	$keys = array();
	if ( $el_id !== '' ) {
		$keys[] = 'vb_filter_' . $el_id . '_' . $taxonomy;
		$keys[] = 'vb_filter_' . $el_id;
	}
	$keys[] = 'vb_filter_' . $taxonomy;
	foreach ( $keys as $key ) {
		if ( isset( $_GET[ $key ] ) ) {
			return sanitize_text_field( wp_unslash( (string) $_GET[ $key ] ) );
		}
	}
	return '';
}

function velocita_builder_render_loop_filters( $el, $content ) {
	if ( empty( $content['filtersEnabled'] ) ) {
		return '';
	}
	$taxonomies = velocita_builder_loop_filter_taxonomies( $content );
	if ( empty( $taxonomies ) ) {
		return '';
	}
	$el_id  = isset( $el['id'] ) ? sanitize_key( (string) $el['id'] ) : '';
	$single = 1 === count( $taxonomies );
	$html   = '<form class="vb-loop-filters" method="get" data-loop="' . esc_attr( $el_id ) . '">';
	foreach ( $taxonomies as $taxonomy ) {
		if ( ! taxonomy_exists( $taxonomy ) ) {
			continue;
		}
		$terms = get_terms( array( 'taxonomy' => $taxonomy, 'hide_empty' => true, 'number' => 300 ) );
		if ( is_wp_error( $terms ) || empty( $terms ) ) {
			continue;
		}
		$active = velocita_builder_loop_filter_value( $taxonomy, $el_id );
		$name   = $el_id !== '' ? ( $single ? 'vb_filter_' . $el_id : 'vb_filter_' . $el_id . '_' . $taxonomy ) : 'vb_filter_' . $taxonomy;
		$tax_obj = get_taxonomy( $taxonomy );
		$label   = ! empty( $content['filtersLabel'] ) ? $content['filtersLabel'] : ( $tax_obj && isset( $tax_obj->labels->singular_name ) ? $tax_obj->labels->singular_name : $taxonomy );
		$html   .= '<label class="vb-loop-filter">';
		$html   .= '<span class="vb-loop-filter-label">' . esc_html( $label ) . '</span>';
		$html   .= '<select class="vb-loop-filter-select" name="' . esc_attr( $name ) . '" data-param="' . esc_attr( $name ) . '">';
		$html   .= '<option value="">' . esc_html( ! empty( $content['filtersAllLabel'] ) ? $content['filtersAllLabel'] : 'Todas' ) . '</option>';
		foreach ( $terms as $term ) {
			$html .= '<option value="' . esc_attr( $term->slug ) . '"' . selected( $active, $term->slug, false ) . '>' . esc_html( $term->name ) . '</option>';
		}
		$html .= '</select></label>';
	}
	$html .= '<noscript><button type="submit" class="vb-loop-filter-submit">Filtrar</button></noscript>';
	$html .= '</form>';
	return $html;
}

function velocita_builder_parse_loop_positions( $value ) {
	$positions = array();
	if ( is_array( $value ) ) {
		$parts = $value;
	} else {
		$parts = explode( ',', (string) $value );
	}
	foreach ( $parts as $part ) {
		$position = intval( trim( (string) $part ) );
		if ( $position > 0 ) {
			$positions[] = $position;
		}
	}
	return array_values( array_unique( $positions ) );
}

function velocita_builder_render_loop_items( $posts, $content, $inline_children, $start_index = 0 ) {
	$loop_depth = isset( $GLOBALS['velocita_loop_render_depth'] ) ? intval( $GLOBALS['velocita_loop_render_depth'] ) : 0;
	if ( $loop_depth > 4 ) {
		return array( 'html' => '', 'count' => 0 );
	}
	$GLOBALS['velocita_loop_render_depth'] = $loop_depth + 1;

	$base_elements = array();
	if ( ! empty( $content['loopTemplateId'] ) ) {
		$base_elements = velocita_builder_get_loop_item_elements( $content['loopTemplateId'] );
	}
	if ( empty( $base_elements ) && is_array( $inline_children ) ) {
		$base_elements = $inline_children;
	}
	$alt_elements = array();
	if ( ! empty( $content['loopTemplateAltId'] ) ) {
		$alt_elements = velocita_builder_get_loop_item_elements( $content['loopTemplateAltId'] );
	}
	$alt_every     = isset( $content['loopAltEvery'] ) ? max( 0, intval( $content['loopAltEvery'] ) ) : 0;
	$alt_positions = isset( $content['loopAltPositions'] ) ? velocita_builder_parse_loop_positions( $content['loopAltPositions'] ) : array();

	$html  = '';
	$count = 0;
	if ( ! empty( $base_elements ) && ! empty( $content['loopTemplateId'] ) ) {
		$html .= velocita_builder_loop_item_style_markup( $content['loopTemplateId'] );
	}
	if ( ! empty( $alt_elements ) && ! empty( $content['loopTemplateAltId'] ) ) {
		$html .= velocita_builder_loop_item_style_markup( $content['loopTemplateAltId'] );
	}
	foreach ( (array) $posts as $post ) {
		if ( ! $post instanceof WP_Post ) {
			continue;
		}
		setup_postdata( $post );
		$index    = intval( $start_index ) + $count;
		$is_alt   = false;
		if ( ! empty( $alt_elements ) ) {
			if ( $alt_every > 0 && ( ( $index + 1 ) % $alt_every ) === 0 ) {
				$is_alt = true;
			}
			if ( in_array( $index + 1, $alt_positions, true ) ) {
				$is_alt = true;
			}
		}
		$elements = $is_alt ? $alt_elements : $base_elements;

		$html .= '<div class="vb-loop-item' . ( $is_alt ? ' vb-loop-item-alt' : '' ) . '" data-index="' . intval( $index ) . '">';
		if ( ! empty( $elements ) ) {
			foreach ( $elements as $child_el ) {
				$html .= velocita_builder_render_element( $child_el, $post->ID );
			}
		} else {
			$excerpt = velocita_builder_get_safe_excerpt( $post );
			if ( '' === $excerpt ) {
				$excerpt = wp_trim_words( wp_strip_all_tags( $post->post_content ), 22 );
			}
			$html .= '<div class="vb-loop-default-item">';
			$html .= '<a href="' . esc_url( get_permalink( $post ) ) . '"><h3>' . esc_html( get_the_title( $post ) ) . '</h3></a>';
			$html .= '<p>' . esc_html( $excerpt ) . '</p>';
			$html .= '</div>';
		}
		$html .= '</div>';
		$count++;
	}
	wp_reset_postdata();
	$GLOBALS['velocita_loop_render_depth'] = $loop_depth;
	return array( 'html' => $html, 'count' => $count );
}

function velocita_builder_render_loop_empty( $content ) {
	if ( isset( $content['emptyStateShow'] ) && false === $content['emptyStateShow'] ) {
		return '';
	}
	$inner = '';
	if ( ! empty( $content['emptyStateTemplateId'] ) ) {
		$elements = velocita_builder_get_loop_item_elements( $content['emptyStateTemplateId'] );
		$inner .= velocita_builder_loop_item_style_markup( $content['emptyStateTemplateId'] );
		foreach ( $elements as $child_el ) {
			$inner .= velocita_builder_render_element( $child_el, 0 );
		}
	}
	if ( '' === $inner ) {
		$text = ! empty( $content['emptyStateText'] ) ? $content['emptyStateText'] : 'No se encontraron publicaciones.';
		$inner = '<p>' . esc_html( $text ) . '</p>';
	}
	return '<div class="vb-loop-empty">' . $inner . '</div>';
}
