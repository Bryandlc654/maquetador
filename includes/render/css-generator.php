<?php
/**
 * Velocity Builder - render/css-generator
 *
 * Generacion, cacheo y limpieza de los archivos CSS por pagina.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/* -------------------------------------------------------------------------
   Regeneracion por lotes con progreso (2.4)

   El trabajo pesado ya no se ejecuta dentro de la peticion del editor: se
   crea un job, se guarda su estado y un evento de fondo procesa lotes. El
   panel consulta el estado para mostrar el progreso.
   ------------------------------------------------------------------------- */

const VELOCITY_CSS_REGEN_JOB      = 'velocita_css_regen_job';

const VELOCITY_CSS_REGEN_LOCK     = 'velocita_css_regen_lock';

const VELOCITY_CSS_REGEN_EVENT    = 'velocita_builder_css_regen_event';

const VELOCITY_CSS_REGEN_LOCK_TTL = 900;

/** Post types con CSS cacheado propio (los mismos de siempre). */
function velocita_builder_css_regen_post_types() {
	return array( 'page', 'post', 'velocita_layout' );
}

/** Total de posts con elementos que hay que regenerar. */
function velocita_builder_count_css_posts() {
	$query = new WP_Query(
		array(
			'post_type'        => velocita_builder_css_regen_post_types(),
			'post_status'      => 'any',
			'posts_per_page'   => 1,
			'fields'           => 'ids',
			'meta_key'         => '_velocita_elements_json',
			'suppress_filters' => true,
			'no_found_rows'    => false,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'cache_results'    => false,
		)
	);
	return (int) $query->found_posts;
}

/**
 * Regenera un lote y devuelve el progreso.
 *
 * @param int $offset Offset en la lista ordenada por ID.
 * @param int $limit  Posts por lote (1-200).
 * @return array{processed:int,total:int,done:bool,regenerated:int,deleted:int}
 */
function velocita_builder_regenerate_css_batch( $offset = 0, $limit = 100 ) {
	$offset = max( 0, (int) $offset );
	$limit  = max( 1, min( 200, (int) $limit ) );

	$ids = get_posts(
		array(
			'post_type'        => velocita_builder_css_regen_post_types(),
			'post_status'      => 'any',
			'posts_per_page'   => $limit,
			'offset'           => $offset,
			'fields'           => 'ids',
			'meta_key'         => '_velocita_elements_json',
			'suppress_filters' => true,
			'no_found_rows'    => true,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'cache_results'    => false,
		)
	);

	$processed   = 0;
	$regenerated = 0;

	foreach ( (array) $ids as $post_id ) {
		$post_id = (int) $post_id;
		$processed++;
		if ( $post_id <= 0 ) {
			continue;
		}
		$elements_json = get_post_meta( $post_id, '_velocita_elements_json', true );
		if ( empty( $elements_json ) ) {
			continue;
		}
		$elements = velocita_builder_decode_json_value( $elements_json );
		if ( is_array( $elements ) && ! empty( $elements ) ) {
			velocita_builder_save_css_file( $post_id, $elements );
			$regenerated++;
		}
	}

	$total = velocita_builder_count_css_posts();

	return array(
		'processed'   => $processed,
		'total'       => $total,
		'done'        => $processed < $limit || ( $offset + $processed ) >= $total,
		'regenerated' => $regenerated,
		'deleted'     => 0,
	);
}

/**
 * Estado actual del job. Siempre devuelve la forma completa, aunque no haya
 * job (status "idle"), para que el panel no tenga que distinguir null.
 *
 * @return array
 */
function velocita_builder_get_css_regen_status() {
	$defaults = array(
		'id'          => '',
		'offset'      => 0,
		'total'       => 0,
		'processed'   => 0,
		'status'      => 'idle',
		'started'     => 0,
		'updated'     => 0,
		'batch_size'  => 0,
		'regenerated' => 0,
		'progress'    => 0,
	);

	$job = get_option( VELOCITY_CSS_REGEN_JOB );
	if ( ! is_array( $job ) ) {
		return $defaults;
	}

	$job = wp_parse_args( $job, $defaults );
	$job['offset']      = max( 0, (int) $job['offset'] );
	$job['total']       = max( 0, (int) $job['total'] );
	$job['processed']   = max( 0, (int) $job['processed'] );
	$job['started']     = max( 0, (int) $job['started'] );
	$job['updated']     = max( 0, (int) $job['updated'] );
	$job['batch_size']  = max( 0, (int) $job['batch_size'] );
	$job['regenerated'] = max( 0, (int) $job['regenerated'] );

	if ( 'done' === $job['status'] ) {
		$job['progress'] = 100;
	} elseif ( $job['total'] > 0 ) {
		$job['progress'] = min( 99, (int) floor( ( $job['processed'] / $job['total'] ) * 100 ) );
	} else {
		$job['progress'] = 0;
	}

	return $job;
}

/** Programa el siguiente lote (Action Scheduler si esta disponible). */
function velocita_builder_schedule_css_regen_event( $delay = 1 ) {
	$delay = max( 1, (int) $delay );
	if ( function_exists( 'as_schedule_single_action' ) && function_exists( 'as_next_scheduled_action' ) ) {
		if ( ! as_next_scheduled_action( VELOCITY_CSS_REGEN_EVENT, array(), 'velocita-builder' ) ) {
			as_schedule_single_action( time() + $delay, VELOCITY_CSS_REGEN_EVENT, array(), 'velocita-builder' );
		}
		return;
	}
	if ( ! wp_next_scheduled( VELOCITY_CSS_REGEN_EVENT ) ) {
		wp_schedule_single_event( time() + $delay, VELOCITY_CSS_REGEN_EVENT );
	}
}

/**
 * Inicia un job de regeneracion. Si ya hay uno en curso devuelve su estado
 * sin reiniciarlo (el panel sigue consultando el mismo job).
 *
 * @return array Estado del job (ver velocita_builder_get_css_regen_status()).
 */
function velocita_builder_start_css_regeneration() {
	$now      = time();
	$existing = velocita_builder_get_css_regen_status();

	if ( ! add_option( VELOCITY_CSS_REGEN_LOCK, $now, '', false ) ) {
		$locked_at = (int) get_option( VELOCITY_CSS_REGEN_LOCK, 0 );
		$fresh     = $locked_at > 0 && ( $now - $locked_at ) < VELOCITY_CSS_REGEN_LOCK_TTL;
		if ( $fresh && in_array( $existing['status'], array( 'queued', 'running' ), true ) ) {
			return $existing; // Ya hay un job en curso: no se duplica.
		}
		// Lock abandonado o sin job valido: se reemplaza.
		update_option( VELOCITY_CSS_REGEN_LOCK, $now, false );
	}

	$batch_size = max( 1, min( 200, (int) apply_filters( 'velocita_builder_css_regen_batch_size', 50 ) ) );
	$total      = velocita_builder_count_css_posts();

	$job = array(
		'id'          => 'vb-css-' . $now . '-' . strtolower( wp_generate_password( 6, false, false ) ),
		'offset'      => 0,
		'total'       => $total,
		'processed'   => 0,
		'status'      => 'queued',
		'started'     => $now,
		'updated'     => $now,
		'batch_size'  => $batch_size,
		'regenerated' => 0,
	);

	if ( 0 === $total ) {
		$job['status'] = 'done';
		delete_option( VELOCITY_CSS_REGEN_LOCK );
	} else {
		velocita_builder_schedule_css_regen_event();
	}

	update_option( VELOCITY_CSS_REGEN_JOB, $job, false );
	return velocita_builder_get_css_regen_status();
}

/**
 * Handler del evento: procesa un lote, guarda el progreso, se reprograma si
 * queda trabajo y libera el lock al terminar.
 *
 * @return array Estado del job tras el lote.
 */
function velocita_builder_process_css_regen_job() {
	$job = get_option( VELOCITY_CSS_REGEN_JOB );

	if ( ! is_array( $job ) ) {
		delete_option( VELOCITY_CSS_REGEN_LOCK );
		return velocita_builder_get_css_regen_status();
	}
	if ( isset( $job['status'] ) && in_array( $job['status'], array( 'done', 'error' ), true ) ) {
		delete_option( VELOCITY_CSS_REGEN_LOCK );
		return velocita_builder_get_css_regen_status();
	}

	$offset     = max( 0, (int) ( $job['offset'] ?? 0 ) );
	$batch_size = max( 1, min( 200, (int) ( $job['batch_size'] ?? 50 ) ) );

	$job['status']  = 'running';
	$job['updated'] = time();

	$result = velocita_builder_regenerate_css_batch( $offset, $batch_size );

	$job['offset']      = $offset + (int) $result['processed'];
	$job['processed']   = $job['offset'];
	$job['total']       = (int) $result['total'];
	$job['regenerated'] = (int) ( $job['regenerated'] ?? 0 ) + (int) $result['regenerated'];

	if ( $result['done'] ) {
		$job['status']   = 'done';
		$job['finished'] = time();
		delete_option( VELOCITY_CSS_REGEN_LOCK );
	} else {
		// Lock fresco: el job sigue vivo aunque otro operador pulse el boton.
		update_option( VELOCITY_CSS_REGEN_LOCK, time(), false );
		velocita_builder_schedule_css_regen_event();
	}

	update_option( VELOCITY_CSS_REGEN_JOB, $job, false );
	return velocita_builder_get_css_regen_status();
}

add_action( VELOCITY_CSS_REGEN_EVENT, 'velocita_builder_process_css_regen_job' );

/**
 * Regenera el CSS cacheado de TODAS las paginas que tengan elementos, por
 * lotes, para no cargar todo el sitio en memoria. Se mantiene para CLI y
 * compatibilidad; respeta un limite de tiempo para no agotar el host. Para
 * trabajos grandes usa velocita_builder_start_css_regeneration().
 *
 * @return int Hojas regeneradas.
 */
function velocita_builder_regenerate_all_css() {
	$batch_size = max( 1, min( 200, (int) apply_filters( 'velocita_builder_css_regen_batch_size', 100 ) ) );
	$time_limit = max( 1, (int) apply_filters( 'velocita_builder_css_regen_time_limit', 20 ) );

	// Nunca comerse el tiempo maximo de PHP: se deja margen al host.
	$php_limit = (int) ini_get( 'max_execution_time' );
	if ( $php_limit > 0 ) {
		$time_limit = min( $time_limit, max( 5, $php_limit - 5 ) );
	}

	$start       = microtime( true );
	$offset      = 0;
	$regenerated = 0;
	$done        = false;

	for ( $guard = 0; $guard < 1000; $guard++ ) {
		$batch        = velocita_builder_regenerate_css_batch( $offset, $batch_size );
		$regenerated += (int) $batch['regenerated'];
		$offset      += (int) $batch['processed'];

		if ( $batch['done'] || (int) $batch['processed'] <= 0 ) {
			$done = true;
			break;
		}
		if ( ( microtime( true ) - $start ) >= $time_limit ) {
			break;
		}
	}

	// Si el limite de tiempo corto el trabajo, el resto se termina en segundo
	// plano: las paginas ya regeneradas conservan un CSS valido y el resto no
	// se queda con una hoja obsoleta tras un cambio global.
	if ( ! $done ) {
		velocita_builder_start_css_regeneration();
	}

	return $regenerated;
}

// CSS file cleanup on page delete
function velocita_builder_delete_css_file( $post_id, $delete_elements = true ) {
	// Las revisiones no tienen CSS propio, y delete_post_meta() sobre una
	// revision se redirige al post padre: al purgar revisiones se borraba el
	// _velocita_elements_json de la pagina real.
	if ( wp_is_post_revision( $post_id ) ) {
		return;
	}
	global $wp_filesystem;
	if ( empty( $wp_filesystem ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		WP_Filesystem();
	}

	$css_path = get_post_meta( $post_id, '_velocita_css_path', true );
	if ( ! empty( $css_path ) ) {
		$upload_dir = wp_upload_dir();
		$full_path  = $upload_dir['basedir'] . '/' . $css_path;
		if ( $wp_filesystem->exists( $full_path ) ) {
			$wp_filesystem->delete( $full_path );
		}
	}
	delete_post_meta( $post_id, '_velocita_css_path' );
	if ( $delete_elements ) {
		delete_post_meta( $post_id, '_velocita_elements_json' );
	}
}

add_action( 'before_delete_post', 'velocita_builder_delete_css_file' );

/**
 * Mapa CSSPropertyName -> valor. Convierte el modelo JSON en una cadena CSS.
 * Opcionalmente genera variables CSS (--vb-{id}-{key}) para updates incrementales.
 */
function velocita_builder_style_to_css( $style, $id = '' ) {
	if ( ! is_array( $style ) ) {
		return '';
	}

	$map = array(
		'paddingTop'    => 'padding-top',
		'paddingBottom' => 'padding-bottom',
		'paddingLeft'   => 'padding-inline-start',
		'paddingRight'  => 'padding-inline-end',
		'marginTop'     => 'margin-top',
		'marginBottom'  => 'margin-bottom',
		'marginLeft'    => 'margin-inline-start',
		'marginRight'   => 'margin-inline-end',
		'textAlign'     => 'text-align',
		'backgroundColor' => 'background-color',
		'textColor'     => 'color',
		'borderRadius'  => 'border-radius',
		'fontSize'      => 'font-size',
		'fontWeight'    => 'font-weight',
		'borderWidth'   => 'border-width',
		'borderColor'   => 'border-color',
		'maxWidth'      => 'max-width',
		'fontFamily'    => 'font-family',
		'lineHeight'    => 'line-height',
		'letterSpacing' => 'letter-spacing',
		'textTransform' => 'text-transform',
		'textDecoration' => 'text-decoration',
		'opacity'       => 'opacity',
		'boxShadow'     => 'box-shadow',
		'borderStyle'   => 'border-style',
		'position'      => 'position',
		'zIndex'        => 'z-index',
		'overflow'      => 'overflow',
		'width'         => 'width',
		'height'        => 'height',
		'minWidth'      => 'min-width',
		'minHeight'     => 'min-height',
		'maxHeight'     => 'max-height',
		'gap'           => 'gap',
		'rowGap'        => 'row-gap',
		'columnGap'     => 'column-gap',
		'flexDirection' => 'flex-direction',
		'justifyContent' => 'justify-content',
		'alignItems'    => 'align-items',
		'alignContent'  => 'align-content',
		'justifyItems'  => 'justify-items',
		'alignSelf'     => 'align-self',
		'columnCount'   => 'column-count',
		'flexWrap'      => 'flex-wrap',
		'order'         => 'order',
		'flexGrow'      => 'flex-grow',
		'flexShrink'    => 'flex-shrink',
		'backgroundImage' => 'background-image',
		'backgroundPosition' => 'background-position',
		'backgroundAttachment' => 'background-attachment',
		'backgroundRepeat' => 'background-repeat',
		'backgroundSize' => 'background-size',
		'borderRadiusTopLeft' => 'border-top-left-radius',
		'borderRadiusTopRight' => 'border-top-right-radius',
		'borderRadiusBottomRight' => 'border-bottom-right-radius',
		'borderRadiusBottomLeft' => 'border-bottom-left-radius',
		'textShadow' => 'text-shadow',
		'objectFit'  => 'object-fit',
		'aspectRatio' => 'aspect-ratio',
	);

	$prefix = '';
	if ( $id !== '' ) {
		$prefix = 'vb-' . sanitize_html_class( $id ) . '-';
	}

	// CSS variables are opt-in. By default we only emit the real declaration,
	// avoiding a duplicated custom property for every style property.
	$emit_vars = $id !== '' && apply_filters( 'velocita_emit_css_variables', false, $style, $id );

	$css = '';
	foreach ( $map as $key => $prop ) {
		if ( isset( $style[ $key ] ) && $style[ $key ] !== '' && $style[ $key ] !== null ) {
			if ( $key === 'backgroundImage' ) {
				$val = $style[ $key ];
				if ( strpos( $val, 'gradient' ) !== false || strpos( $val, 'repeating-' ) !== false ) {
					$value = esc_attr( $val );
				} else {
					$value = 'url(' . esc_attr( $val ) . ')';
				}
			} else {
				$value = esc_attr( $style[ $key ] );
			}
			if ( $emit_vars ) {
				$css .= '--' . $prefix . $key . ':' . $value . ';';
			}
			$css .= $prop . ':' . $value . ';';
		}
	}

	// Combine boxShadow + backgroundOverlay (comma-separated)
	$has_shadow  = isset( $style['boxShadow'] ) && $style['boxShadow'] !== '' && $style['boxShadow'] !== 'none';
	$has_overlay = isset( $style['backgroundOverlay'] ) && $style['backgroundOverlay'] !== '' && $style['backgroundOverlay'] !== 'transparent';
	if ( $has_shadow && $has_overlay ) {
		$overlay_value = 'inset 0 0 0 9999px ' . esc_attr( $style['backgroundOverlay'] );
		$css .= 'box-shadow:' . esc_attr( $style['boxShadow'] ) . ',' . $overlay_value . ';';
		if ( $emit_vars ) {
			$css .= '--vb-' . sanitize_html_class( $id ) . '-backgroundOverlay:' . esc_attr( $style['backgroundOverlay'] ) . ';';
		}
	} elseif ( $has_overlay ) {
		$css .= 'box-shadow:inset 0 0 0 9999px ' . esc_attr( $style['backgroundOverlay'] ) . ';';
		if ( $emit_vars ) {
			$css .= '--vb-' . sanitize_html_class( $id ) . '-backgroundOverlay:' . esc_attr( $style['backgroundOverlay'] ) . ';';
		}
	}

	return $css;
}

/**
 * Recorre el arbol de elementos y genera CSS plano con selectores .vb-el-{id}.
 */
/**
 * Propiedades visuales del boton que se aplican solo al enlace (<a>).
 */
function velocita_builder_button_visual_keys() {
	return array( 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'backgroundColor', 'backgroundImage', 'borderWidth', 'borderColor', 'borderStyle', 'borderRadius', 'borderRadiusTopLeft', 'borderRadiusTopRight', 'borderRadiusBottomRight', 'borderRadiusBottomLeft', 'boxShadow' );
}

/**
 * Propiedades de distribucion de secciones/containers que se aplican solo al
 * wrapper interior (-inner), nunca al elemento exterior.
 */
function velocita_builder_inner_layout_style_keys() {
	return array( 'flexDirection', 'justifyContent', 'alignItems', 'alignContent', 'justifyItems', 'flexWrap', 'gap', 'rowGap', 'columnGap' );
}

function velocita_builder_generate_css_from_elements( $elements, $post_id, $depth = 0 ) {
	if ( ! is_array( $elements ) || $depth > 12 ) {
		return '';
	}
	if ( $depth === 0 ) {
		$GLOBALS['velocita_component_css_done'] = array();
		$GLOBALS['velocita_template_css_done']  = array();
	}
	$css = '';
	foreach ( $elements as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		// P0-06: los widgets globales toman su estilo desde el origen.
		if ( ! empty( $el['globalId'] ) ) {
			$globals_map = velocita_builder_get_global_widgets_map();
			if ( ! empty( $globals_map[ $el['globalId'] ]['element'] ) && is_array( $globals_map[ $el['globalId'] ]['element'] ) ) {
				$global_element = $globals_map[ $el['globalId'] ]['element'];
				$el['style'] = isset( $global_element['style'] ) ? $global_element['style'] : $el['style'];
				$el['content'] = isset( $global_element['content'] ) ? $global_element['content'] : $el['content'];
				$el['type'] = isset( $global_element['type'] ) ? $global_element['type'] : $el['type'];
			}
		}
		$id = isset( $el['id'] ) ? $el['id'] : '';
		$style = isset( $el['style'] ) ? $el['style'] : array();
		$type = isset( $el['type'] ) ? $el['type'] : '';

		// P0-04: las propiedades que controla una clase se omiten del CSS del
		// elemento (salvo sobrescrituras locales) para que la clase aplique y
		// el CSS se emita una sola vez.
		$style_for_css = velocita_builder_filtered_element_style( $style );
		$style_inner   = velocita_builder_inner_element_style( $style );

		if ( ! empty( $id ) ) {
			$outer_style = $style_for_css;
			if ( $type === 'section' || $type === 'container' ) {
				unset( $outer_style['maxWidth'] );
				// La distribucion (direccion, alineacion, gap, wrap) es para los
				// hijos y vive en el wrapper interior. Aplicada tambien al
				// exterior, align-items:center encogia el contenido de la seccion
				// a su ancho intrinseco (p. ej. una barra de navegacion en fila).
				foreach ( velocita_builder_inner_layout_style_keys() as $layout_key ) {
					unset( $outer_style[ $layout_key ] );
				}
			}
			if ( $type === 'container' ) {
				// En el frontend el tamano del container vive en el wrapper
				// interior, igual que en el editor.
				unset( $outer_style['minHeight'], $outer_style['height'], $outer_style['maxHeight'] );
			}
			if ( $type === 'divider' ) {
				// El borde del separador es la linea del <hr>, no un marco del wrapper.
				unset( $outer_style['borderWidth'], $outer_style['borderColor'], $outer_style['borderStyle'] );
			}
			if ( $type === 'button' ) {
				// Lo visual del boton (padding, fondo, borde, radio, sombra) va en
				// el <a>; aplicado tambien al wrapper se dibujaba una caja dentro
				// de otra. El wrapper solo conserva la colocacion.
				$outer_style = array_diff_key( $outer_style, array_flip( velocita_builder_button_visual_keys() ) );
			}
			if ( $type === 'section' && ! empty( $outer_style['backgroundOverlay'] ) ) {
				// El overlay se pinta como capa propia para cubrir también el video.
				unset( $outer_style['backgroundOverlay'] );
			}
			$css_rules = velocita_builder_style_to_css( $outer_style, $id );

			if ( $type === 'section' || $type === 'container' ) {
				$css_rules .= 'width:100%;max-width:100%;';
			}

			// P0-04: clase local (solo este elemento). Se emite antes del estilo
			// del elemento para que las sobrescrituras locales ganen.
			if ( ! empty( $style['localClass'] ) && is_array( $style['localClass'] ) ) {
				$local          = $style['localClass'];
				$local_selector = '.vb-local-' . sanitize_html_class( $id );
				if ( isset( $local['styles'] ) ) {
					$css .= velocita_builder_class_css_rules( $local_selector, velocita_builder_sanitize_class_styles( $local['styles'] ) );
				}
				foreach ( array( 'hover', 'active', 'focus', 'visited', 'checked' ) as $local_state ) {
					if ( empty( $local[ $local_state ] ) || ! is_array( $local[ $local_state ] ) ) {
						continue;
					}
					$css .= velocita_builder_class_css_rules(
						$local_selector,
						velocita_builder_sanitize_class_styles( $local[ $local_state ] ),
						':' . $local_state
					);
				}
			}

			if ( ! empty( $css_rules ) ) {
				$css .= '.vb-el-' . $id . '{min-width:0;' . $css_rules . '}' . "\n";
			} else {
				$css .= '.vb-el-' . $id . '{min-width:0;width:100%;max-width:100%;}' . "\n";
			}

			// P0-10: CSS de plantillas enlazadas (una vez por plantilla).
			if ( 'template' === $type ) {
				$template_id = isset( $el['content']['templateId'] ) ? intval( $el['content']['templateId'] ) : 0;
				if ( $template_id > 0 && empty( $GLOBALS['velocita_template_css_done'][ $template_id ] ) ) {
					$template_post = get_post( $template_id );
					if ( $template_post && 'velocita_template' === $template_post->post_type ) {
						$GLOBALS['velocita_template_css_done'][ $template_id ] = true;
						$raw = get_post_meta( $template_id, '_velocita_elements_json', true );
						$template_elements = velocita_builder_decode_json_value( (string) $raw );
						if ( is_array( $template_elements ) ) {
							$css .= velocita_builder_generate_css_from_elements( $template_elements, $post_id, $depth + 1 );
						}
					}
				}
			}

			// P0-06: CSS del componente (una vez) + overrides de la instancia.
			if ( 'component' === $type ) {
				$component_id = isset( $el['content']['componentId'] ) ? intval( $el['content']['componentId'] ) : 0;
				$component    = velocita_builder_get_component_elements( $component_id );
				if ( $component && empty( $GLOBALS['velocita_component_css_done'][ $component_id ] ) ) {
					$GLOBALS['velocita_component_css_done'][ $component_id ] = true;
					$css .= velocita_builder_generate_css_from_elements( $component['elements'], $post_id, $depth + 1 );
				}

				$overrides = isset( $el['content']['componentOverrides'] ) && is_array( $el['content']['componentOverrides'] )
					? $el['content']['componentOverrides']
					: array();
				foreach ( $overrides as $override_id => $override ) {
					if ( empty( $override['style'] ) || ! is_array( $override['style'] ) ) {
						continue;
					}
					$override_css = velocita_builder_style_to_css( velocita_builder_sanitize_class_styles( $override['style'] ) );
					if ( $override_css !== '' ) {
						$css .= '[data-vb-instance="' . esc_attr( $id ) . '"] .vb-el-' . sanitize_html_class( $override_id ) . '{' . $override_css . '}' . "\n";
					}
				}
			}

			// Hover state (en el boton, sobre el <a>, que es lo que se ve)
			$hover_sel  = 'button' === $type ? '.vb-el-' . $id . ' a:hover' : '.vb-el-' . $id . ':hover';
			$hover_base = 'button' === $type ? '.vb-el-' . $id . ' a' : '.vb-el-' . $id;
			if ( ! empty( $style['hoverBackgroundColor'] ) && $style['hoverBackgroundColor'] !== 'transparent' ) {
				$css .= $hover_sel . '{background-color:' . esc_attr( $style['hoverBackgroundColor'] ) . ';}' . "\n";
			}
			if ( 'button' === $type && ! empty( $style['hoverTextColor'] ) ) {
				$css .= $hover_sel . '{color:' . esc_attr( $style['hoverTextColor'] ) . ';}' . "\n";
			}

			// Hover transform + shadow + opacity
			$hover_rules = '';
			if ( ! empty( $style['hoverTransform'] ) ) $hover_rules .= 'transform:' . esc_attr( $style['hoverTransform'] ) . ';';
			if ( ! empty( $style['hoverBoxShadow'] ) && $style['hoverBoxShadow'] !== 'none' ) $hover_rules .= 'box-shadow:' . esc_attr( $style['hoverBoxShadow'] ) . ';';
			if ( ! empty( $style['hoverOpacity'] ) ) $hover_rules .= 'opacity:' . esc_attr( $style['hoverOpacity'] ) . ';';
			if ( $hover_rules !== '' ) {
				$css .= $hover_base . '{transition:all 0.3s ease;}' . "\n";
				$css .= $hover_sel . '{' . $hover_rules . '}' . "\n";
			}

			// P1-09: estados pseudo-clase editados desde el inspector.
			foreach ( array( 'hover', 'active', 'focus', 'visited', 'checked' ) as $state_name ) {
				if ( empty( $style[ $state_name ] ) || ! is_array( $style[ $state_name ] ) ) {
					continue;
				}
				$state_css = velocita_builder_class_css_rules(
					'.vb-el-' . $id,
					$style[ $state_name ],
					':' . $state_name
				);
				if ( $state_css !== '' ) {
					$css .= $state_css;
				}
			}

			// Transform (combined from individual props)
			$tf = array();
			if ( ! empty( $style['rotate'] ) ) $tf[] = 'rotate(' . esc_attr( $style['rotate'] ) . ')';
			if ( ! empty( $style['scale'] ) ) $tf[] = 'scale(' . esc_attr( $style['scale'] ) . ')';
			if ( ! empty( $style['translateX'] ) ) $tf[] = 'translateX(' . esc_attr( $style['translateX'] ) . ')';
			if ( ! empty( $style['translateY'] ) ) $tf[] = 'translateY(' . esc_attr( $style['translateY'] ) . ')';
			if ( ! empty( $style['skewX'] ) ) $tf[] = 'skewX(' . esc_attr( $style['skewX'] ) . ')';
			if ( ! empty( $style['skewY'] ) ) $tf[] = 'skewY(' . esc_attr( $style['skewY'] ) . ')';
			if ( ! empty( $style['transform'] ) ) $tf[] = esc_attr( $style['transform'] );
			if ( ! empty( $tf ) ) {
				$css .= '.vb-el-' . $id . '{transform:' . implode( ' ', $tf ) . ';}' . "\n";
			}

			// CSS Filters
			$fl = array();
			if ( ! empty( $style['filterBlur'] ) ) $fl[] = 'blur(' . esc_attr( $style['filterBlur'] ) . ')';
			if ( ! empty( $style['filterBrightness'] ) ) $fl[] = 'brightness(' . esc_attr( $style['filterBrightness'] ) . ')';
			if ( ! empty( $style['filterContrast'] ) ) $fl[] = 'contrast(' . esc_attr( $style['filterContrast'] ) . ')';
			if ( ! empty( $style['filterGrayscale'] ) ) $fl[] = 'grayscale(' . esc_attr( $style['filterGrayscale'] ) . ')';
			if ( ! empty( $style['filterSepia'] ) ) $fl[] = 'sepia(' . esc_attr( $style['filterSepia'] ) . ')';
			if ( ! empty( $fl ) ) {
				$css .= '.vb-el-' . $id . '{filter:' . implode( ' ', $fl ) . ';}' . "\n";
			}

			// Animation
			if ( ! empty( $style['animationType'] ) && $style['animationType'] !== 'none' ) {
				$duration = ! empty( $style['animationDuration'] ) ? esc_attr( $style['animationDuration'] ) : '0.5s';
				$delay    = ! empty( $style['animationDelay'] ) ? esc_attr( $style['animationDelay'] ) : '0s';
				$trigger  = ! empty( $style['animationTrigger'] ) ? $style['animationTrigger'] : 'load';

				if ( $trigger === 'viewport' ) {
					$css .= '.vb-el-' . $id . '{opacity:0;}' . "\n";
					$css .= '.vb-el-' . $id . '.vb-animated{animation:' . esc_attr( $style['animationType'] ) . ' ' . $duration . ' ' . $delay . ' both;}' . "\n";
				} else {
					$css .= '.vb-el-' . $id . '{animation:' . esc_attr( $style['animationType'] ) . ' ' . $duration . ' ' . $delay . ' both;}' . "\n";
				}
			}

			// Motion — Sticky
			if ( ! empty( $style['motionSticky'] ) && $style['motionSticky'] === '1' ) {
				$so = velocita_builder_motion_number( $style['motionStickyOffset'] ?? 0, 0, 600, 0 );
				$css .= '.vb-el-' . $id . '{position:sticky;top:' . $so . 'px;z-index:100;}' . "\n";
				if ( empty( $style['motionMobile'] ) ) {
					$bps = velocita_get_breakpoint_widths();
					$tw = isset( $bps['tablet'] ) ? intval( $bps['tablet'] ) : 768;
					$css .= '@media(max-width:' . $tw . 'px){.vb-el-' . $id . '{position:static !important;top:auto !important;z-index:auto !important;}}' . "\n";
				}
			}

			// P1-11: scroll snap.
			$snap = $style['motionScrollSnap'] ?? 'none';
			if ( in_array( $snap, array( 'container', 'item' ), true ) ) {
				$snap_axis  = ( $style['motionScrollSnapAxis'] ?? 'y' ) === 'x' ? 'x' : 'y';
				$snap_align = $style['motionScrollSnapAlign'] ?? 'start';
				if ( ! in_array( $snap_align, array( 'start', 'center', 'end' ), true ) ) {
					$snap_align = 'start';
				}
				if ( 'container' === $snap ) {
					$css .= '.vb-el-' . $id . '{scroll-snap-type:' . $snap_axis . ' mandatory;';
					if ( 'y' === $snap_axis ) {
						$css .= 'height:100vh;max-height:100vh;overflow-y:auto;';
					} else {
						$css .= 'overflow-x:auto;overflow-y:hidden;';
					}
					$css .= 'overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}' . "\n";
				} else {
					$css .= '.vb-el-' . $id . '{scroll-snap-align:' . $snap_align . ';}' . "\n";
				}
			}

			// Motion — Parallax (handled via JS data attribute)
			// Motion — Entrance scroll animation (handled via JS IntersectionObserver)

		// Visibility by device
			if ( ! empty( $style['hiddenOn'] ) && $style['hiddenOn'] !== 'none' ) {
				$ho = $style['hiddenOn']; $bps = velocita_get_breakpoint_widths();
				$tw = isset( $bps['tablet'] ) ? $bps['tablet'] : 768;
				$mw = isset( $bps['mobile'] ) ? $bps['mobile'] : 480;
				if ( $ho === 'desktop' ) { $css .= '@media(min-width:' . ($tw + 1) . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
				elseif ( $ho === 'tablet' ) { $css .= '@media(min-width:' . ($mw + 1) . 'px) and (max-width:' . $tw . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
				elseif ( $ho === 'mobile' ) { $css .= '@media(max-width:' . $mw . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
				elseif ( $ho === 'tablet-mobile' ) { $css .= '@media(max-width:' . $tw . 'px){.vb-el-' . $id . '{display:none !important;}}' . "\n"; }
			}

			// Responsive overrides
			if ( ! empty( $style['responsive'] ) && is_array( $style['responsive'] ) ) {
				$bps = velocita_get_breakpoint_widths();
				foreach ( $style['responsive'] as $bk => $overrides ) {
					if ( ! empty( $overrides ) && isset( $bps[ $bk ] ) ) {
						$rules_overrides = $overrides;
						if ( $type === 'section' || $type === 'container' ) {
							unset( $rules_overrides['maxWidth'] );
							foreach ( velocita_builder_inner_layout_style_keys() as $layout_key ) {
								unset( $rules_overrides[ $layout_key ] );
							}
						}
						if ( $type === 'container' ) {
							// El tamano del container se controla desde el inner.
							unset( $rules_overrides['minHeight'], $rules_overrides['height'], $rules_overrides['maxHeight'] );
						}
						if ( $type === 'button' ) {
							// Lo visual responsive del boton tambien va en el <a>.
							$btn_visual = array_intersect_key( $rules_overrides, array_flip( velocita_builder_button_visual_keys() ) );
							$btn_rules  = $btn_visual ? velocita_builder_style_to_css( $btn_visual ) : '';
							if ( '' !== $btn_rules ) { $css .= '@media(max-width:' . intval( $bps[ $bk ] ) . 'px){.vb-el-' . $id . ' a{' . $btn_rules . '}}' . "\n"; }
							$rules_overrides = array_diff_key( $rules_overrides, $btn_visual );
						}
						if ( $type === 'divider' ) {
							// Bordes responsive del separador -> linea del <hr>.
							$hr_rules = '';
							if ( isset( $rules_overrides['borderWidth'] ) ) $hr_rules .= 'border-top-width:' . esc_attr( $rules_overrides['borderWidth'] ) . ';';
							if ( isset( $rules_overrides['borderStyle'] ) ) $hr_rules .= 'border-top-style:' . esc_attr( $rules_overrides['borderStyle'] ) . ';';
							if ( isset( $rules_overrides['borderColor'] ) ) $hr_rules .= 'border-top-color:' . esc_attr( $rules_overrides['borderColor'] ) . ';';
							if ( '' !== $hr_rules ) { $css .= '@media(max-width:' . intval( $bps[ $bk ] ) . 'px){.vb-el-' . $id . ' hr{' . $hr_rules . '}}' . "\n"; }
							unset( $rules_overrides['borderWidth'], $rules_overrides['borderColor'], $rules_overrides['borderStyle'] );
						}
						$rules = velocita_builder_style_to_css( $rules_overrides );
						if ( ! empty( $rules ) ) { $css .= '@media(max-width:' . intval( $bps[ $bk ] ) . 'px){.vb-el-' . $id . '{' . $rules . '}}' . "\n"; }
					}
				}
			}

			// Section and Container-specific: columns layout, contentWidth (boxed vs full_width), flexbox + width
			if ( $type === 'section' || $type === 'container' ) {
				/**
				 * Construye el CSS del wrapper interior. Se reutiliza para las
				 * sobrescrituras responsive, que deben apuntar al inner y no al
				 * elemento exterior.
				 */
				$build_inner_layout_css = function( $st ) use ( $type ) {
					$is_full_width = ! empty( $st['contentWidth'] ) && $st['contentWidth'] === 'full_width';
					$inner_w = $is_full_width ? '100%' : ( ! empty( $st['maxWidth'] ) ? $st['maxWidth'] : ( ! empty( $st['width'] ) ? $st['width'] : '1200px' ) );
					$is_grid = ! empty( $st['columnsLayout'] ) && $st['columnsLayout'] !== '1-col';
					$inner_css = '';

					if ( $is_grid ) {
						$layout = $st['columnsLayout'];
						$cols_map = array(
							'2-col'         => '1fr 1fr',
							'3-col'         => '1fr 1fr 1fr',
							'4-col'         => 'repeat(4, 1fr)',
							'sidebar-left'  => '1fr 2.5fr',
							'sidebar-right' => '2.5fr 1fr',
						);
						$cols = isset( $cols_map[ $layout ] ) ? $cols_map[ $layout ] : '1fr 1fr';
						$gap = ! empty( $st['gap'] ) ? esc_attr( $st['gap'] ) : '24px';
						$ai = ! empty( $st['alignItems'] ) ? esc_attr( $st['alignItems'] ) : 'stretch';
						$inner_css = 'display:grid;grid-template-columns:' . $cols . ';gap:' . $gap . ';align-items:' . $ai;
						if ( ! empty( $st['justifyItems'] ) ) {
							$inner_css .= ';justify-items:' . esc_attr( $st['justifyItems'] );
						}
						if ( ! empty( $st['alignContent'] ) && 'normal' !== $st['alignContent'] ) {
							$inner_css .= ';align-content:' . esc_attr( $st['alignContent'] );
						}
					} else {
						$fd = ! empty( $st['flexDirection'] ) ? esc_attr( $st['flexDirection'] ) : 'column';
						$jc = ! empty( $st['justifyContent'] ) ? esc_attr( $st['justifyContent'] ) : 'flex-start';
						$ai = ! empty( $st['alignItems'] ) ? esc_attr( $st['alignItems'] ) : 'stretch';
						$fw = ! empty( $st['flexWrap'] ) ? esc_attr( $st['flexWrap'] ) : 'nowrap';
						$gap = ! empty( $st['gap'] ) ? esc_attr( $st['gap'] ) : '24px';
						$inner_css = 'display:flex;flex-direction:' . $fd . ';justify-content:' . $jc . ';align-items:' . $ai . ';flex-wrap:' . $fw . ';gap:' . $gap;
						if ( ! empty( $st['alignContent'] ) && 'normal' !== $st['alignContent'] ) {
							$inner_css .= ';align-content:' . esc_attr( $st['alignContent'] );
						}
					}
					if ( ! empty( $st['rowGap'] ) ) {
						$inner_css .= ';row-gap:' . esc_attr( $st['rowGap'] );
					}
					if ( ! empty( $st['columnGap'] ) ) {
						$inner_css .= ';column-gap:' . esc_attr( $st['columnGap'] );
					}
					$inner_css .= ';width:100%;';
					if ( $inner_w !== '' ) {
						$inner_css .= 'max-width:' . $inner_w . ';margin:0 auto;';
					} else {
						$inner_css .= 'max-width:100%;';
					}
					if ( 'section' === $type ) {
						$inner_css .= ';flex:1;min-height:0;';
					}
					if ( 'container' === $type && ! empty( $st['minHeight'] ) ) {
						$inner_css .= 'min-height:' . esc_attr( $st['minHeight'] ) . ';';
					}
					if ( ! empty( $st['height'] ) ) {
						$inner_css .= 'height:' . esc_attr( $st['height'] ) . ';';
					}
					if ( ! empty( $st['maxHeight'] ) ) {
						$inner_css .= 'max-height:' . esc_attr( $st['maxHeight'] ) . ';';
					}
					return $inner_css;
				};

				$is_grid = ! empty( $style['columnsLayout'] ) && $style['columnsLayout'] !== '1-col';
				$inner_css = $build_inner_layout_css( $style );
				if ( 'section' === $type ) {
					$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;}' . "\n";
					$css .= '.vb-el-' . $id . '-content{display:flex;flex-direction:column;flex:1;min-height:0;position:relative;z-index:1;}' . "\n";
				}
				$css .= '.vb-el-' . $id . '-inner{' . $inner_css . '}' . "\n";
				// Flex row: children get equal width
				$is_row = ! $is_grid && ( ( $style['flexDirection'] ?? 'column' ) === 'row' || ( $style['flexDirection'] ?? 'column' ) === 'row-reverse' );
				if ( $is_row ) {
					// Sin distribucion explicita: columnas iguales. Si el usuario
					// elige una (centrar, al final, espacio entre...), los hijos
					// toman su ancho natural para que esa distribucion tenga efecto.
					$auto_width = ! empty( $style['justifyContent'] );
					$css .= '.vb-el-' . $id . '-inner > *{' . ( $auto_width ? 'flex:0 1 auto' : 'flex:1 1 0%' ) . ';min-width:0;}' . "\n";
					if ( $auto_width ) {
						// Los containers llevan width:100%; con ancho natural ocupaban
						// toda la fila y aplastaban a sus hermanos.
						$css .= '.vb-el-' . $id . '-inner > .vb-type-container,.vb-el-' . $id . '-inner > .vb-type-section{width:auto;}' . "\n";
					}
				}

				// Responsive overrides que afectan al wrapper interior.
				$responsive_layout = isset( $style['responsive'] ) && is_array( $style['responsive'] ) ? $style['responsive'] : array();
				$inner_layout_keys = array( 'columnsLayout', 'contentWidth', 'maxWidth', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'alignContent', 'justifyItems', 'gap', 'rowGap', 'columnGap', 'minHeight', 'height', 'maxHeight' );
				if ( ! empty( $responsive_layout ) ) {
					$bps = velocita_get_breakpoint_widths();
					foreach ( $responsive_layout as $bk => $ov ) {
						if ( empty( $ov ) || ! is_array( $ov ) || ! isset( $bps[ $bk ] ) ) {
							continue;
						}
						if ( ! array_intersect_key( $ov, array_flip( $inner_layout_keys ) ) ) {
							continue;
						}
						$merged = array_merge( $style, $ov );
						// Un gap nuevo reemplaza los gaps de fila/columna heredados.
						if ( array_key_exists( 'gap', $ov ) && ! array_key_exists( 'rowGap', $ov ) && ! array_key_exists( 'columnGap', $ov ) ) {
							unset( $merged['rowGap'], $merged['columnGap'] );
						}
						$rcss = $build_inner_layout_css( $merged );
						if ( $rcss !== '' ) {
							$css .= '@media(max-width:' . intval( $bps[ $bk ] ) . 'px){.vb-el-' . $id . '-inner{' . $rcss . '}}' . "\n";
						}
					}
				}

				// Responsive por defecto: apilar en movil, salvo que el usuario
				// haya definido un layout movil explicito.
				$mobile_override = isset( $responsive_layout['mobile'] ) && is_array( $responsive_layout['mobile'] ) ? $responsive_layout['mobile'] : array();
				$has_mobile_layout = (bool) array_intersect_key( $mobile_override, array_flip( $inner_layout_keys ) );
				if ( ! $has_mobile_layout ) {
					$bps = velocita_get_breakpoint_widths();
					$mw = isset( $bps['mobile'] ) ? $bps['mobile'] : 480;
					if ( $is_grid ) {
						$css .= '@media (max-width:' . $mw . 'px){.vb-el-' . $id . '-inner{grid-template-columns:1fr !important;gap:16px !important;}.vb-el-' . $id . '-inner > *{max-width:100% !important;width:100% !important;}}' . "\n";
					} elseif ( $is_row ) {
						$css .= '@media (max-width:' . $mw . 'px){.vb-el-' . $id . '-inner{flex-direction:column !important;}.vb-el-' . $id . '-inner > *{flex:auto !important;width:100% !important;}}' . "\n";
					}
				}
			}

	

			// Button: inline-block display
			if ( $type === 'button' ) {
				$css_rules_inline = velocita_builder_style_to_css( $style_inner );
				$css .= '.vb-el-' . $id . ' a{' . $css_rules_inline . 'display:inline-block;text-decoration:none;}' . "\n";
			}

			// Image: specific properties
			if ( $type === 'image' ) {
				$obj_fit = isset( $style_inner['objectFit'] ) ? $style_inner['objectFit'] : 'cover';
				$css .= '.vb-el-' . $id . ' img{object-fit:' . esc_attr( $obj_fit ) . ';width:100%;height:auto;border-radius:' . esc_attr( isset( $style_inner['borderRadius'] ) ? $style_inner['borderRadius'] : '0px' ) . ';}' . "\n";
			}

			// Site logo: image inside
			if ( $type === 'site_logo' ) {
				$obj_fit = isset( $style_inner['objectFit'] ) ? $style_inner['objectFit'] : 'contain';
				$css .= '.vb-el-' . $id . ' a{display:inline-block;}' . "\n";
				$css .= '.vb-el-' . $id . ' img{max-width:100%;height:auto;object-fit:' . esc_attr( $obj_fit ) . ';display:block;}' . "\n";
			}

			// Stat card: layout
			if ( $type === 'stat_card' ) {
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;align-items:center;}' . "\n";
				$css .= '.vb-el-' . $id . ' .vb-stat-label{font-size:12px;text-transform:uppercase;letter-spacing:0.05em;opacity:0.6;margin-bottom:4px;}' . "\n";
				$css .= '.vb-el-' . $id . ' .vb-stat-suffix{color:#10b981;margin-inline-start:4px;}' . "\n";
			}

			if ( $type === 'button' ) {
				$ta = isset( $style_for_css['textAlign'] ) ? $style_for_css['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'image' ) {
				$ta = isset( $style_for_css['textAlign'] ) ? $style_for_css['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'divider' ) {
				$bw = isset( $style_inner['borderWidth'] ) ? $style_inner['borderWidth'] : '1px';
				$bs = isset( $style_inner['borderStyle'] ) ? $style_inner['borderStyle'] : 'solid';
				$bc = isset( $style_inner['borderColor'] ) ? $style_inner['borderColor'] : '#e2e8f0';
				$css .= '.vb-el-' . $id . ' hr{border:none;border-top:' . esc_attr( $bw ) . ' ' . esc_attr( $bs ) . ' ' . esc_attr( $bc ) . ';width:100%;margin:0;}' . "\n";
			}

			if ( $type === 'video' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$br = isset( $style['borderRadius'] ) ? $style['borderRadius'] : '12px';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
				$css .= '.vb-el-' . $id . ' video{border-radius:' . esc_attr( $br ) . ';}' . "\n";
			}

			if ( $type === 'icon_box' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$fa = $ta === 'center' ? 'center' : ( $ta === 'right' ? 'flex-end' : 'flex-start' );
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;align-items:' . esc_attr( $fa ) . ';}' . "\n";
			}

			if ( $type === 'testimonial' ) {
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;}' . "\n";
			}

			if ( $type === 'counter' ) {
				$css .= '.vb-el-' . $id . '{display:flex;flex-direction:column;align-items:center;}' . "\n";
			}

			if ( $type === 'accordion' ) {
				$css .= '.vb-el-' . $id . '{width:100%;}' . "\n";
			}

			if ( $type === 'tabs' ) {
				$css .= '.vb-el-' . $id . '{width:100%;}' . "\n";
			}

			if ( $type === 'progress_bar' ) {
				$css .= '.vb-el-' . $id . '{width:100%;}' . "\n";
			}

			if ( $type === 'alert' ) {
				$css .= '.vb-el-' . $id . '{display:flex;align-items:flex-start;}' . "\n";
			}

			if ( $type === 'price_table' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'flip_box' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'star_rating' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'sharing_buttons' ) {
				$css .= '.vb-el-' . $id . '{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;}' . "\n";
			}

			if ( $type === 'google_maps' ) {
				$br = isset( $style['borderRadius'] ) ? $style['borderRadius'] : '12px';
				$css .= '.vb-el-' . $id . ' iframe{border-radius:' . esc_attr( $br ) . ';}' . "\n";
			}

			if ( $type === 'cta' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'team_member' ) {
				$ta = isset( $style['textAlign'] ) ? $style['textAlign'] : 'center';
				$css .= '.vb-el-' . $id . '{text-align:' . esc_attr( $ta ) . ';}' . "\n";
			}

			if ( $type === 'countdown' ) {
				$css .= '.vb-el-' . $id . '{text-align:center;}' . "\n";
			}

			if ( $type === 'social_icons' ) {
				$css .= '.vb-el-' . $id . '{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;}' . "\n";
			}

			if ( $type === 'audio' ) {
				$css .= '.vb-el-' . $id . ' audio{width:100%;}' . "\n";
			}

			if ( $type === 'gallery' ) {
				$gap = isset( $style['gap'] ) ? esc_attr( $style['gap'] ) : '12px';
				$br = isset( $style['borderRadius'] ) ? esc_attr( $style['borderRadius'] ) : '8px';
				$css .= '.vb-el-' . $id . '{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:' . $gap . ';}' . "\n";
				$css .= '.vb-el-' . $id . ' div{border-radius:' . $br . ';overflow:hidden;}' . "\n";
			}

			if ( $type === 'carousel' ) {
				$br = isset( $style['borderRadius'] ) ? esc_attr( $style['borderRadius'] ) : '12px';
				$css .= '.vb-el-' . $id . '{overflow:hidden;}' . "\n";
				$css .= '.vb-el-' . $id . ', .vb-el-' . $id . ' > * {border-radius:' . esc_attr( $br ) . ';}' . "\n";
			}

			if ( $type === 'image_slider' ) {
				$br = isset( $style['borderRadius'] ) ? esc_attr( $style['borderRadius'] ) : '12px';
				$css .= '.vb-el-' . $id . '{overflow:hidden;border-radius:' . esc_attr( $br ) . ';}' . "\n";
				$css .= '.vb-el-' . $id . ' img{width:100%;display:block;}' . "\n";
			}
		}

		// Custom CSS: la confianza se fijo al guardar segun el autor (vbTrusted),
		// asi regenerar el CSS no depende de quien lo dispare.
		if ( ! empty( $style['customCss'] ) ) {
			$raw_css = velocita_builder_sanitize_element_css( $style['customCss'], ! empty( $el['vbTrusted'] ) );
			if ( $raw_css !== '' ) {
				// The inspector field takes plain declarations ("color:red;"). Wrap
				// them in the element selector instead of emitting them at the top
				// level of the stylesheet, which would be invalid CSS.
				if ( strpos( $raw_css, '{' ) !== false ) {
					$css .= $raw_css . "\n";
				} else {
					$css .= '.vb-el-' . $id . '{' . $raw_css . '}' . "\n";
				}
			}
		}

		// Recurse into children
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$css .= velocita_builder_generate_css_from_elements( $el['children'], $post_id, $depth + 1 );
		}
	}

	return $css;
}

/**
 * Genera y cachea el archivo CSS en uploads/velocita/css/.
 */
function velocita_builder_save_css_file( $post_id, $elements ) {
	global $wp_filesystem;
	if ( empty( $wp_filesystem ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		WP_Filesystem();
	}

	$upload_dir = wp_upload_dir();
	$css_dir    = $upload_dir['basedir'] . '/velocita/css';

	if ( ! $wp_filesystem->is_dir( $css_dir ) ) {
		wp_mkdir_p( $css_dir );
	}

	$css      = velocita_builder_generate_css_from_elements( $elements, $post_id );
	$css_file = $css_dir . '/post-' . intval( $post_id ) . '.css';

	// Write file via native WP_Filesystem API with atomic write
	$wp_filesystem->put_contents( $css_file, $css, FS_CHMOD_FILE );

	$css_rel_path = 'velocita/css/post-' . intval( $post_id ) . '.css';

	update_post_meta( $post_id, '_velocita_css_path', $css_rel_path );

	return $css_rel_path;
}
