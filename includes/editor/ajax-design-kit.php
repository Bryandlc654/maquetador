<?php
/**
 * Velocita Builder - editor/ajax-design-kit
 *
 * Exportacion e importacion del design kit: design system, clases globales y
 * variables. No incluye paginas, plantillas, componentes ni binarios.
 *
 * La importacion es atomica: calcula un plan sin escribir, guarda un backup de
 * las opciones, aplica y restaura todo si algun paso falla.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_design_kit_schema() {
	return 'velocita-design-kit';
}

function velocita_builder_design_kit_version() {
	return 1;
}

function velocita_builder_design_kit_max_bytes() {
	return 5 * 1024 * 1024;
}

function velocita_builder_design_kit_strategies() {
	return array( 'keep', 'overwrite', 'copy' );
}

function velocita_builder_design_kit_token_groups() {
	return array(
		'colors'      => 'color',
		'fontOptions' => 'font',
		'spacing'     => 'space',
		'radii'       => 'radius',
		'shadows'     => 'shadow',
	);
}

function velocita_builder_design_kit_portable_site_keys() {
	return array( 'contentWidth', 'tabletBreakpoint', 'mobileBreakpoint', 'pageTransition' );
}

/**
 * Subconjunto portable del design system. Deja fuera identidad del sitio
 * (logo/favicon), mantenimiento, CSS/JS global y fuentes/iconos binarios.
 */
function velocita_builder_design_kit_portable_design( $design ) {
	$design = is_array( $design ) ? $design : array();
	$site   = isset( $design['site'] ) && is_array( $design['site'] ) ? $design['site'] : array();

	$portable_site = array();
	foreach ( velocita_builder_design_kit_portable_site_keys() as $key ) {
		if ( array_key_exists( $key, $site ) ) {
			$portable_site[ $key ] = $site[ $key ];
		}
	}

	return array(
		'colors'      => array_values( isset( $design['colors'] ) && is_array( $design['colors'] ) ? $design['colors'] : array() ),
		'fontOptions' => array_values( isset( $design['fontOptions'] ) && is_array( $design['fontOptions'] ) ? $design['fontOptions'] : array() ),
		'fonts'       => isset( $design['fonts'] ) && is_array( $design['fonts'] ) ? $design['fonts'] : array(),
		'spacing'     => array_values( isset( $design['spacing'] ) && is_array( $design['spacing'] ) ? $design['spacing'] : array() ),
		'radii'       => array_values( isset( $design['radii'] ) && is_array( $design['radii'] ) ? $design['radii'] : array() ),
		'shadows'     => array_values( isset( $design['shadows'] ) && is_array( $design['shadows'] ) ? $design['shadows'] : array() ),
		'themeStyle'  => isset( $design['themeStyle'] ) && is_array( $design['themeStyle'] ) ? $design['themeStyle'] : array(),
		'site'        => $portable_site,
	);
}

function velocita_builder_design_kit_is_list( $value ) {
	if ( ! is_array( $value ) ) {
		return false;
	}
	if ( function_exists( 'array_is_list' ) ) {
		return array_is_list( $value );
	}
	$index = 0;
	foreach ( $value as $key => $unused ) {
		if ( $key !== $index++ ) {
			return false;
		}
	}
	return true;
}

/**
 * Orden canonico para que el hash sea estable entre exportaciones y equipos.
 */
function velocita_builder_design_kit_canonicalize( $value ) {
	if ( ! is_array( $value ) ) {
		return $value;
	}

	if ( velocita_builder_design_kit_is_list( $value ) ) {
		$out      = array();
		$sortable = true;
		foreach ( $value as $item ) {
			$out[] = velocita_builder_design_kit_canonicalize( $item );
		}
		if ( count( $out ) > 1 ) {
			$sort_keys = array();
			foreach ( $out as $item ) {
				if ( is_array( $item ) && isset( $item['id'] ) && is_scalar( $item['id'] ) ) {
					$sort_keys[] = 'id:' . $item['id'];
				} elseif ( is_array( $item ) && isset( $item['key'] ) && is_scalar( $item['key'] ) ) {
					$sort_keys[] = 'key:' . $item['key'];
				} else {
					$sortable = false;
					break;
				}
			}
			if ( $sortable && count( $sort_keys ) === count( $out ) ) {
				array_multisort( $sort_keys, SORT_ASC, SORT_STRING, $out );
			}
		}
		return $out;
	}

	ksort( $value );
	foreach ( $value as $key => $item ) {
		$value[ $key ] = velocita_builder_design_kit_canonicalize( $item );
	}
	return $value;
}

function velocita_builder_design_kit_hash( $design, $classes, $variables ) {
	$payload = velocita_builder_design_kit_canonicalize( array(
		'designSystem' => $design,
		'classes'      => $classes,
		'variables'    => $variables,
	) );
	return hash( 'sha256', wp_json_encode( $payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) );
}

function velocita_builder_design_kit_counts( $design, $classes, $variables ) {
	return array(
		'colors'      => count( $design['colors'] ?? array() ),
		'fontOptions' => count( $design['fontOptions'] ?? array() ),
		'spacing'     => count( $design['spacing'] ?? array() ),
		'radii'       => count( $design['radii'] ?? array() ),
		'shadows'     => count( $design['shadows'] ?? array() ),
		'classes'     => count( $classes ),
		'variables'   => count( $variables ),
	);
}

function velocita_builder_get_design_kit() {
	$design    = velocita_builder_design_kit_portable_design( velocita_builder_get_design_system() );
	$classes   = velocita_builder_get_global_classes();
	$variables = velocita_builder_get_variables();

	return array(
		'schema'       => velocita_builder_design_kit_schema(),
		'version'      => velocita_builder_design_kit_version(),
		'manifest'     => array(
			'schema'      => velocita_builder_design_kit_schema(),
			'version'     => velocita_builder_design_kit_version(),
			'generatedAt' => gmdate( 'c' ),
			'origin'      => home_url( '/' ),
			'counts'      => velocita_builder_design_kit_counts( $design, $classes, $variables ),
			'hash'        => velocita_builder_design_kit_hash( $design, $classes, $variables ),
		),
		'designSystem' => $design,
		'classes'      => array_values( $classes ),
		'variables'    => array_values( $variables ),
	);
}

function velocita_builder_design_kit_error( $code, $message ) {
	return new WP_Error( $code, $message );
}

function velocita_builder_design_kit_types_error( $detail = '' ) {
	return velocita_builder_design_kit_error(
		'vb_design_kit_types',
		trim( __( 'El design kit contiene datos con un tipo o estructura no valida.', 'velocita-builder' ) . ' ' . $detail )
	);
}

/**
 * Valida el JSON recibido. Devuelve el kit ya saneado o WP_Error.
 * No escribe nada.
 */
function velocita_builder_validate_design_kit( $raw ) {
	if ( ! is_string( $raw ) || '' === trim( $raw ) ) {
		return velocita_builder_design_kit_error( 'vb_design_kit_empty', __( 'El archivo esta vacio. Selecciona un design kit valido.', 'velocita-builder' ) );
	}

	if ( strlen( $raw ) > velocita_builder_design_kit_max_bytes() ) {
		return velocita_builder_design_kit_error(
			'vb_design_kit_too_large',
			sprintf(
				/* translators: %s: max size in MB */
				__( 'El design kit supera el limite de %s MB.', 'velocita-builder' ),
				number_format_i18n( velocita_builder_design_kit_max_bytes() / ( 1024 * 1024 ) )
			)
		);
	}

	$kit = json_decode( $raw, true );
	if ( ! is_array( $kit ) ) {
		return velocita_builder_design_kit_error( 'vb_design_kit_json', __( 'El archivo no contiene un JSON valido.', 'velocita-builder' ) );
	}

	if ( ! isset( $kit['schema'] ) || velocita_builder_design_kit_schema() !== $kit['schema'] ) {
		return velocita_builder_design_kit_error( 'vb_design_kit_schema', __( 'El archivo no es un design kit de Velocita (esquema incorrecto).', 'velocita-builder' ) );
	}

	$version = isset( $kit['version'] ) ? intval( $kit['version'] ) : 0;
	if ( velocita_builder_design_kit_version() !== $version ) {
		return velocita_builder_design_kit_error(
			'vb_design_kit_version',
			sprintf(
				/* translators: %d: kit version */
				__( 'La version del design kit no es compatible (recibida: %d).', 'velocita-builder' ),
				$version
			)
		);
	}

	if ( ! isset( $kit['manifest'] ) || ! is_array( $kit['manifest'] ) ) {
		return velocita_builder_design_kit_types_error( __( 'Falta el manifiesto.', 'velocita-builder' ) );
	}
	if ( isset( $kit['manifest']['hash'] ) && ! is_string( $kit['manifest']['hash'] ) ) {
		return velocita_builder_design_kit_types_error( __( 'El hash del manifiesto no es texto.', 'velocita-builder' ) );
	}

	if ( ! isset( $kit['designSystem'] ) || ! is_array( $kit['designSystem'] ) ) {
		return velocita_builder_design_kit_types_error( __( 'designSystem debe ser un objeto.', 'velocita-builder' ) );
	}
	if ( ! isset( $kit['classes'] ) || ! is_array( $kit['classes'] ) ) {
		return velocita_builder_design_kit_types_error( __( 'classes debe ser una lista.', 'velocita-builder' ) );
	}
	if ( ! isset( $kit['variables'] ) || ! is_array( $kit['variables'] ) ) {
		return velocita_builder_design_kit_types_error( __( 'variables debe ser una lista.', 'velocita-builder' ) );
	}

	$design = $kit['designSystem'];

	foreach ( array_keys( velocita_builder_design_kit_token_groups() ) as $group ) {
		if ( ! array_key_exists( $group, $design ) ) {
			continue;
		}
		if ( ! is_array( $design[ $group ] ) ) {
			return velocita_builder_design_kit_types_error( sprintf( __( '%s debe ser una lista.', 'velocita-builder' ), $group ) );
		}
		foreach ( $design[ $group ] as $item ) {
			if ( ! is_array( $item ) || ! isset( $item['key'] ) || ! is_string( $item['key'] ) || '' === trim( $item['key'] ) ) {
				return velocita_builder_design_kit_types_error( sprintf( __( '%s contiene un token sin key.', 'velocita-builder' ), $group ) );
			}
			if ( ! array_key_exists( 'value', $item ) || ! is_scalar( $item['value'] ) ) {
				return velocita_builder_design_kit_types_error( sprintf( __( '%s contiene un token sin value.', 'velocita-builder' ), $group ) );
			}
			if ( isset( $item['label'] ) && ! is_scalar( $item['label'] ) ) {
				return velocita_builder_design_kit_types_error( sprintf( __( '%s contiene un label no valido.', 'velocita-builder' ), $group ) );
			}
		}
	}

	foreach ( array( 'fonts', 'themeStyle', 'site' ) as $key ) {
		if ( isset( $design[ $key ] ) && ! is_array( $design[ $key ] ) ) {
			return velocita_builder_design_kit_types_error( sprintf( __( '%s debe ser un objeto.', 'velocita-builder' ), $key ) );
		}
	}

	foreach ( $kit['classes'] as $item ) {
		if ( ! is_array( $item ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una clase que no es un objeto.', 'velocita-builder' ) );
		}
		if ( empty( $item['id'] ) && empty( $item['name'] ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una clase sin id ni nombre.', 'velocita-builder' ) );
		}
		if ( isset( $item['id'] ) && ! is_scalar( $item['id'] ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una clase con id no valido.', 'velocita-builder' ) );
		}
		if ( isset( $item['name'] ) && ! is_scalar( $item['name'] ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una clase con nombre no valido.', 'velocita-builder' ) );
		}
		foreach ( array( 'styles', 'hover', 'active', 'focus', 'visited', 'checked', 'responsive' ) as $state ) {
			if ( isset( $item[ $state ] ) && ! is_array( $item[ $state ] ) ) {
				return velocita_builder_design_kit_types_error( sprintf( __( 'La clase %s tiene %s no valido.', 'velocita-builder' ), $item['id'] ?? $item['name'], $state ) );
			}
		}
	}

	$valid_variable_types = velocita_builder_variable_types();
	foreach ( $kit['variables'] as $item ) {
		if ( ! is_array( $item ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una variable que no es un objeto.', 'velocita-builder' ) );
		}
		if ( empty( $item['id'] ) && empty( $item['name'] ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una variable sin id ni nombre.', 'velocita-builder' ) );
		}
		if ( isset( $item['id'] ) && ! is_scalar( $item['id'] ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una variable con id no valido.', 'velocita-builder' ) );
		}
		if ( isset( $item['name'] ) && ! is_scalar( $item['name'] ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una variable con nombre no valido.', 'velocita-builder' ) );
		}
		$type = isset( $item['type'] ) ? sanitize_key( $item['type'] ) : '';
		if ( ! isset( $item['type'] ) || ! is_scalar( $item['type'] ) || ! in_array( $type, $valid_variable_types, true ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una variable con un tipo no valido.', 'velocita-builder' ) );
		}
		if ( ! array_key_exists( 'value', $item ) || ! is_scalar( $item['value'] ) ) {
			return velocita_builder_design_kit_types_error( __( 'Hay una variable sin valor.', 'velocita-builder' ) );
		}
	}

	$classes = velocita_builder_sanitize_global_classes( $kit['classes'] );
	if ( count( $classes ) !== count( $kit['classes'] ) ) {
		return velocita_builder_design_kit_types_error( __( 'Alguna clase no se puede sanear (revisa id, nombre o estilos).', 'velocita-builder' ) );
	}

	$variables = velocita_builder_sanitize_variables( $kit['variables'] );
	if ( count( $variables ) !== count( $kit['variables'] ) ) {
		return velocita_builder_design_kit_types_error( __( 'Alguna variable no se puede sanear (revisa tipo y valor).', 'velocita-builder' ) );
	}

	return array(
		'kit'       => $kit,
		'design'    => velocita_builder_design_kit_portable_design( $design ),
		'classes'   => $classes,
		'variables' => $variables,
	);
}

function velocita_builder_design_kit_index_by( $items, $field ) {
	$index = array();
	foreach ( (array) $items as $item ) {
		if ( ! is_array( $item ) || ! isset( $item[ $field ] ) ) {
			continue;
		}
		$index[ (string) $item[ $field ] ] = $item;
	}
	return $index;
}

function velocita_builder_design_kit_same( $a, $b ) {
	$flags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;
	return wp_json_encode( velocita_builder_design_kit_canonicalize( $a ), $flags ) === wp_json_encode( velocita_builder_design_kit_canonicalize( $b ), $flags );
}

function velocita_builder_design_kit_unique_id( $base, $existing, $type = 'class' ) {
	$base = 'variable' === $type
		? velocita_builder_sanitize_variable_id( $base )
		: velocita_builder_sanitize_class_id( $base );
	if ( '' === $base ) {
		$base = 'variable' === $type ? 'variable' : 'clase';
	}

	$existing = array_fill_keys( array_map( 'strval', (array) $existing ), true );
	$index    = 2;
	do {
		$suffix    = '-copy-' . $index;
		$candidate = substr( $base, 0, max( 1, 60 - strlen( $suffix ) ) ) . $suffix;
		$index++;
	} while ( isset( $existing[ $candidate ] ) );

	return $candidate;
}

function velocita_builder_design_kit_unique_token_key( $base, $existing ) {
	$base     = (string) $base;
	$existing = array_fill_keys( array_map( 'strval', (array) $existing ), true );
	$index    = 2;
	do {
		$candidate = $base . '-copy-' . $index;
		$index++;
	} while ( isset( $existing[ $candidate ] ) );
	return $candidate;
}

function velocita_builder_design_kit_remap_string( $value, $mapping ) {
	if ( ! is_string( $value ) || empty( $mapping ) ) {
		return $value;
	}

	$renamed = array();
	foreach ( $mapping as $old => $new ) {
		if ( (string) $old !== (string) $new ) {
			$renamed[ (string) $old ] = (string) $new;
		}
	}
	if ( empty( $renamed ) ) {
		return $value;
	}

	$pattern = '/var\(\s*--vb-(' . implode( '|', array_map( function ( $id ) {
		return preg_quote( $id, '/' );
	}, array_keys( $renamed ) ) ) . ')\s*\)/';

	return preg_replace_callback( $pattern, function ( $matches ) use ( $renamed ) {
		return 'var(--vb-' . $renamed[ $matches[1] ] . ')';
	}, $value );
}

function velocita_builder_design_kit_remap_value( $value, $mapping ) {
	if ( is_string( $value ) ) {
		return velocita_builder_design_kit_remap_string( $value, $mapping );
	}
	if ( is_array( $value ) ) {
		foreach ( $value as $key => $item ) {
			$value[ $key ] = velocita_builder_design_kit_remap_value( $item, $mapping );
		}
	}
	return $value;
}

function velocita_builder_design_kit_status_counts( $details ) {
	$counts = array(
		'added'   => 0,
		'changed' => 0,
		'equal'   => 0,
		'copied'  => 0,
		'removed' => 0,
		'kept'    => 0,
	);
	foreach ( $details as $detail ) {
		$status = isset( $detail['status'] ) ? $detail['status'] : '';
		if ( isset( $counts[ $status ] ) ) {
			$counts[ $status ]++;
		}
	}
	return $counts;
}

function velocita_builder_design_kit_normalize_strategies( $input ) {
	$defaults = array(
		'designSystem' => 'keep',
		'classes'      => 'keep',
		'variables'    => 'keep',
	);

	if ( is_string( $input ) ) {
		$decoded = json_decode( $input, true );
		$input   = is_array( $decoded ) ? $decoded : array();
	}
	if ( ! is_array( $input ) ) {
		$input = array();
	}

	foreach ( $defaults as $section => $default ) {
		$value = isset( $input[ $section ] ) ? sanitize_key( $input[ $section ] ) : $default;
		if ( ! in_array( $value, velocita_builder_design_kit_strategies(), true ) ) {
			$value = $default;
		}
		$defaults[ $section ] = $value;
	}
	return $defaults;
}

/**
 * Resuelve variables. Devuelve el estado final, el mapa old=>new y el detalle.
 */
function velocita_builder_design_kit_resolve_variables( $incoming, $current, $strategy ) {
	$incoming  = velocita_builder_sanitize_variables( $incoming );
	$current   = velocita_builder_sanitize_variables( $current );
	$by_id     = velocita_builder_design_kit_index_by( $current, 'id' );
	$existing  = wp_list_pluck( $current, 'id' );
	$result    = 'overwrite' === $strategy ? array() : $current;
	$mapping   = array();
	$kit_ids   = array();
	$details   = array();
	$removed   = 0;

	foreach ( $incoming as $item ) {
		$id     = (string) $item['id'];
		$exists = isset( $by_id[ $id ] );
		$equal  = $exists && velocita_builder_design_kit_same( $item, $by_id[ $id ] );
		$mapping[ $id ] = $id;

		if ( 'keep' === $strategy ) {
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => 'kept' );
			continue;
		}

		if ( 'overwrite' === $strategy ) {
			$status = ! $exists ? 'added' : ( $equal ? 'equal' : 'changed' );
			$result[] = $item;
			$kit_ids[ $id ] = true;
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => $status );
			continue;
		}

		// copy
		if ( ! $exists ) {
			$result[] = $item;
			$kit_ids[ $id ] = true;
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => 'added' );
		} elseif ( $equal ) {
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => 'equal' );
		} else {
			$new_id = velocita_builder_design_kit_unique_id( $id, $existing, 'variable' );
			$copy   = $item;
			$copy['id'] = $new_id;
			$result[] = $copy;
			$kit_ids[ $new_id ] = true;
			$mapping[ $id ]     = $new_id;
			$existing[]         = $new_id;
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => 'copied' );
		}
	}

	if ( 'overwrite' === $strategy ) {
		$incoming_ids = array_fill_keys( array_map( 'strval', wp_list_pluck( $incoming, 'id' ) ), true );
		foreach ( $current as $item ) {
			if ( ! isset( $incoming_ids[ $item['id'] ] ) ) {
				$details[] = array( 'id' => $item['id'], 'label' => $item['name'], 'status' => 'removed' );
				$removed++;
			}
		}
	} elseif ( 'copy' === $strategy ) {
		$incoming_ids = array_fill_keys( array_map( 'strval', wp_list_pluck( $incoming, 'id' ) ), true );
		foreach ( $current as $item ) {
			if ( ! isset( $incoming_ids[ $item['id'] ] ) ) {
				$details[] = array( 'id' => $item['id'], 'label' => $item['name'], 'status' => 'kept' );
			}
		}
	}

	foreach ( $result as $index => $item ) {
		if ( isset( $kit_ids[ $item['id'] ] ) ) {
			$result[ $index ]['value'] = velocita_builder_design_kit_remap_string( $item['value'], $mapping );
		}
	}

	return array(
		'items'   => velocita_builder_sanitize_variables( $result ),
		'mapping' => $mapping,
		'details' => $details,
		'removed' => $removed,
	);
}

function velocita_builder_design_kit_resolve_classes( $incoming, $current, $strategy, $variable_mapping ) {
	$incoming = velocita_builder_sanitize_global_classes( $incoming );
	$current  = velocita_builder_sanitize_global_classes( $current );
	$by_id    = velocita_builder_design_kit_index_by( $current, 'id' );
	$existing = wp_list_pluck( $current, 'id' );
	$result   = 'overwrite' === $strategy ? array() : $current;
	$kit_ids  = array();
	$details  = array();
	$removed  = 0;

	foreach ( $incoming as $item ) {
		$id     = (string) $item['id'];
		$exists = isset( $by_id[ $id ] );
		$equal  = $exists && velocita_builder_design_kit_same( $item, $by_id[ $id ] );

		if ( 'keep' === $strategy ) {
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => 'kept' );
			continue;
		}

		if ( 'overwrite' === $strategy ) {
			$status = ! $exists ? 'added' : ( $equal ? 'equal' : 'changed' );
			$result[] = $item;
			$kit_ids[ $id ] = true;
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => $status );
			continue;
		}

		// copy
		if ( ! $exists ) {
			$result[] = $item;
			$kit_ids[ $id ] = true;
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => 'added' );
		} elseif ( $equal ) {
			$details[] = array( 'id' => $id, 'label' => $item['name'], 'status' => 'equal' );
		} else {
			$new_id = velocita_builder_design_kit_unique_id( $id, $existing, 'class' );
			$copy   = $item;
			$copy['id'] = $new_id;
			$result[]   = $copy;
			$kit_ids[ $new_id ] = true;
			$existing[] = $new_id;
			$details[]  = array( 'id' => $id, 'label' => $item['name'], 'status' => 'copied' );
		}
	}

	if ( 'overwrite' === $strategy ) {
		$incoming_ids = array_fill_keys( array_map( 'strval', wp_list_pluck( $incoming, 'id' ) ), true );
		foreach ( $current as $item ) {
			if ( ! isset( $incoming_ids[ $item['id'] ] ) ) {
				$details[] = array( 'id' => $item['id'], 'label' => $item['name'], 'status' => 'removed' );
				$removed++;
			}
		}
	} elseif ( 'copy' === $strategy ) {
		$incoming_ids = array_fill_keys( array_map( 'strval', wp_list_pluck( $incoming, 'id' ) ), true );
		foreach ( $current as $item ) {
			if ( ! isset( $incoming_ids[ $item['id'] ] ) ) {
				$details[] = array( 'id' => $item['id'], 'label' => $item['name'], 'status' => 'kept' );
			}
		}
	}

	$result = velocita_builder_sanitize_global_classes( $result );
	foreach ( $result as $index => $item ) {
		if ( isset( $kit_ids[ $item['id'] ] ) ) {
			$result[ $index ] = velocita_builder_design_kit_remap_value( $item, $variable_mapping );
		}
	}

	return array(
		'items'   => $result,
		'mapping' => array(),
		'details' => $details,
		'removed' => $removed,
	);
}

function velocita_builder_design_kit_merge_theme_style( $current, $incoming ) {
	$out = is_array( $current ) ? $current : array();
	if ( ! is_array( $incoming ) ) {
		return $out;
	}
	foreach ( array( 'body', 'headings', 'links', 'buttons' ) as $section ) {
		if ( ! isset( $incoming[ $section ] ) || ! is_array( $incoming[ $section ] ) ) {
			continue;
		}
		$base = isset( $out[ $section ] ) && is_array( $out[ $section ] ) ? $out[ $section ] : array();
		$out[ $section ] = array_merge( $base, $incoming[ $section ] );
		if ( 'headings' === $section ) {
			$sizes = isset( $base['sizes'] ) && is_array( $base['sizes'] ) ? $base['sizes'] : array();
			$out[ $section ]['sizes'] = array_merge( $sizes, isset( $incoming[ $section ]['sizes'] ) && is_array( $incoming[ $section ]['sizes'] ) ? $incoming[ $section ]['sizes'] : array() );
		}
	}
	return $out;
}

function velocita_builder_design_kit_remap_theme_style( $theme, $color_map, $radius_map ) {
	if ( ! is_array( $theme ) ) {
		return $theme;
	}
	$color_fields = array( 'colorToken', 'backgroundColorToken', 'hoverColorToken', 'hoverBackgroundColorToken', 'hoverTextColorToken', 'textColorToken' );
	foreach ( array( 'body', 'headings', 'links', 'buttons' ) as $section ) {
		if ( ! isset( $theme[ $section ] ) || ! is_array( $theme[ $section ] ) ) {
			continue;
		}
		foreach ( $color_fields as $field ) {
			if ( isset( $theme[ $section ][ $field ] ) && isset( $color_map[ $theme[ $section ][ $field ] ] ) ) {
				$theme[ $section ][ $field ] = $color_map[ $theme[ $section ][ $field ] ];
			}
		}
		if ( isset( $theme[ $section ]['borderRadiusToken'] ) && isset( $radius_map[ $theme[ $section ]['borderRadiusToken'] ] ) ) {
			$theme[ $section ]['borderRadiusToken'] = $radius_map[ $theme[ $section ]['borderRadiusToken'] ];
		}
	}
	return $theme;
}

/**
 * Resuelve el design system portable. No devuelve el design completo porque
 * necesita conservar fuentes/iconos/CSS/identidad del destino.
 */
function velocita_builder_design_kit_resolve_design( $incoming, $current, $strategy ) {
	$incoming = velocita_builder_design_kit_portable_design( $incoming );
	$current  = velocita_builder_design_kit_portable_design( $current );

	$color_map   = array();
	$radius_map  = array();
	$font_map    = array();
	$details     = array();
	$removed     = 0;

	$groups = velocita_builder_design_kit_token_groups();
	$result = array(
		'colors'      => array(),
		'fontOptions' => array(),
		'spacing'     => array(),
		'radii'       => array(),
		'shadows'     => array(),
		'fonts'       => $current['fonts'],
		'themeStyle'  => $current['themeStyle'],
		'site'        => $current['site'],
	);

	if ( 'keep' === $strategy ) {
		foreach ( $groups as $group => $unused ) {
			foreach ( (array) $incoming[ $group ] as $item ) {
				$details[] = array(
					'group'  => $group,
					'id'     => $item['key'],
					'label'  => $item['label'] ?? $item['key'],
					'status' => 'kept',
				);
			}
			$result[ $group ] = $current[ $group ];
		}
		foreach ( array( 'fonts', 'themeStyle', 'site' ) as $unit ) {
			$details[] = array( 'group' => $unit, 'id' => $unit, 'label' => $unit, 'status' => 'kept' );
		}
		return array(
			'portable'  => $result,
			'color_map' => $color_map,
			'radius_map'=> $radius_map,
			'font_map'  => $font_map,
			'details'   => $details,
			'removed'   => 0,
		);
	}

	// Tokens: overwrite reemplaza; copy conserva el destino y agrega copias.
	foreach ( $groups as $group => $unused ) {
		$current_by = velocita_builder_design_kit_index_by( $current[ $group ], 'key' );
		$incoming_by = velocita_builder_design_kit_index_by( $incoming[ $group ], 'key' );
		$existing   = array_values( array_unique( array_merge(
			wp_list_pluck( $current[ $group ], 'key' ),
			wp_list_pluck( $incoming[ $group ], 'key' )
		) ) );

		if ( 'overwrite' === $strategy ) {
			$result[ $group ] = $incoming[ $group ];
			foreach ( $incoming[ $group ] as $item ) {
				$key    = (string) $item['key'];
				$exists = isset( $current_by[ $key ] );
				$equal  = $exists && velocita_builder_design_kit_same( $item, $current_by[ $key ] );
				$status = ! $exists ? 'added' : ( $equal ? 'equal' : 'changed' );
				$details[] = array( 'group' => $group, 'id' => $key, 'label' => $item['label'] ?? $key, 'status' => $status );
			}
			foreach ( $current[ $group ] as $item ) {
				if ( ! isset( $incoming_by[ $item['key'] ] ) ) {
					$details[] = array( 'group' => $group, 'id' => $item['key'], 'label' => $item['label'] ?? $item['key'], 'status' => 'removed' );
					$removed++;
				}
			}
			continue;
		}

		// copy
		$merged = $current[ $group ];
		$map    = array();
		foreach ( $incoming[ $group ] as $item ) {
			$key    = (string) $item['key'];
			$exists = isset( $current_by[ $key ] );
			$equal  = $exists && velocita_builder_design_kit_same( $item, $current_by[ $key ] );
			$map[ $key ] = $key;

			if ( ! $exists ) {
				$merged[] = $item;
				$details[] = array( 'group' => $group, 'id' => $key, 'label' => $item['label'] ?? $key, 'status' => 'added' );
			} elseif ( $equal ) {
				$details[] = array( 'group' => $group, 'id' => $key, 'label' => $item['label'] ?? $key, 'status' => 'equal' );
			} else {
				$new_key = velocita_builder_design_kit_unique_token_key( $key, $existing );
				$copy    = $item;
				$copy['key'] = $new_key;
				$merged[] = $copy;
				$map[ $key ] = $new_key;
				$existing[]  = $new_key;
				$details[] = array( 'group' => $group, 'id' => $key, 'label' => $item['label'] ?? $key, 'status' => 'copied' );
			}
		}
		foreach ( $current[ $group ] as $item ) {
			if ( ! isset( $incoming_by[ $item['key'] ] ) ) {
				$details[] = array( 'group' => $group, 'id' => $item['key'], 'label' => $item['label'] ?? $item['key'], 'status' => 'kept' );
			}
		}
		$result[ $group ] = $merged;
		if ( 'colors' === $group ) {
			$color_map = $map;
		} elseif ( 'radii' === $group ) {
			$radius_map = $map;
		} elseif ( 'fontOptions' === $group ) {
			$font_map = $map;
		}
	}

	if ( 'overwrite' === $strategy ) {
		foreach ( array( 'colors' => 'color', 'radii' => 'radius', 'fontOptions' => 'font' ) as $group => $unused ) {
			$map = array();
			foreach ( $incoming[ $group ] as $item ) {
				$map[ (string) $item['key'] ] = (string) $item['key'];
			}
			if ( 'colors' === $group ) {
				$color_map = $map;
			} elseif ( 'radii' === $group ) {
				$radius_map = $map;
			} else {
				$font_map = $map;
			}
		}
	}

	$theme = velocita_builder_design_kit_merge_theme_style( $current['themeStyle'], $incoming['themeStyle'] );
	$theme = velocita_builder_design_kit_remap_theme_style( $theme, $color_map, $radius_map );
	$result['themeStyle'] = $theme;
	if ( isset( $incoming['themeStyle'] ) && $incoming['themeStyle'] ) {
		$details[] = array(
			'group'  => 'themeStyle',
			'id'     => 'themeStyle',
			'label'  => 'Theme Style',
			'status' => velocita_builder_design_kit_same( $theme, $current['themeStyle'] ) ? 'equal' : ( 'overwrite' === $strategy ? 'changed' : 'changed' ),
		);
	} else {
		$details[] = array( 'group' => 'themeStyle', 'id' => 'themeStyle', 'label' => 'Theme Style', 'status' => 'kept' );
	}

	$fonts = $incoming['fonts'] ? $incoming['fonts'] : $current['fonts'];
	foreach ( array( 'body', 'heading' ) as $target ) {
		if ( isset( $fonts[ $target ] ) && isset( $font_map[ $fonts[ $target ] ] ) ) {
			$fonts[ $target ] = $font_map[ $fonts[ $target ] ];
		}
	}
	$result['fonts'] = $fonts;
	if ( $incoming['fonts'] ) {
		$details[] = array(
			'group'  => 'fonts',
			'id'     => 'fonts',
			'label'  => 'Tipografia global',
			'status' => velocita_builder_design_kit_same( $fonts, $current['fonts'] ) ? 'equal' : 'changed',
		);
	} else {
		$details[] = array( 'group' => 'fonts', 'id' => 'fonts', 'label' => 'Tipografia global', 'status' => 'kept' );
	}

	$site = array_merge( $current['site'], $incoming['site'] );
	$result['site'] = $site;
	if ( $incoming['site'] ) {
		$details[] = array(
			'group'  => 'site',
			'id'     => 'site',
			'label'  => 'Sitio',
			'status' => velocita_builder_design_kit_same( $site, $current['site'] ) ? 'equal' : 'changed',
		);
	} else {
		$details[] = array( 'group' => 'site', 'id' => 'site', 'label' => 'Sitio', 'status' => 'kept' );
	}

	return array(
		'portable'   => $result,
		'color_map'  => $color_map,
		'radius_map' => $radius_map,
		'font_map'   => $font_map,
		'details'    => $details,
		'removed'    => $removed,
	);
}

function velocita_builder_design_kit_build_final_design( $current_full, $portable, $replace_tokens = false ) {
	$input = $current_full;
	foreach ( array_keys( velocita_builder_design_kit_token_groups() ) as $group ) {
		$input[ $group ] = $portable[ $group ];
	}
	$input['fonts']      = $portable['fonts'];
	$input['themeStyle'] = $portable['themeStyle'];
	$input['site']       = array_merge(
		isset( $current_full['site'] ) && is_array( $current_full['site'] ) ? $current_full['site'] : array(),
		$portable['site']
	);

	// En sobrescritura los tokens del destino que no estan en el kit deben
	// desaparecer; se sanea contra los defaults del plugin, no contra el estado
	// actual (que los conservaria como si fueran defaults).
	$base = $replace_tokens ? velocita_builder_design_system_defaults() : $current_full;
	$design = velocita_builder_sanitize_design_system( $input, $base );

	// El kit nunca transporta estos campos: se conservan siempre del destino.
	if ( isset( $current_full['customFonts'] ) ) {
		$design['customFonts'] = $current_full['customFonts'];
	}
	if ( isset( $current_full['customIcons'] ) ) {
		$design['customIcons'] = $current_full['customIcons'];
	}
	if ( isset( $current_full['site'] ) && is_array( $current_full['site'] ) ) {
		foreach ( array( 'logoId', 'logoUrl', 'faviconId', 'faviconUrl', 'globalCss', 'globalJsHead', 'globalJsBody', 'maintenance' ) as $key ) {
			if ( array_key_exists( $key, $current_full['site'] ) ) {
				$design['site'][ $key ] = $current_full['site'][ $key ];
			}
		}
	}

	return $design;
}

function velocita_builder_design_kit_has_content( $validated ) {
	$design = $validated['design'];
	$total  = 0;
	foreach ( array_keys( velocita_builder_design_kit_token_groups() ) as $group ) {
		$total += count( $design[ $group ] ?? array() );
	}
	if ( $total > 0 || ! empty( $validated['classes'] ) || ! empty( $validated['variables'] ) ) {
		return true;
	}
	foreach ( array( 'fonts', 'themeStyle', 'site' ) as $unit ) {
		if ( ! empty( $design[ $unit ] ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Plan de importacion sin escribir nada.
 */
function velocita_builder_design_kit_preview( $validated, $strategies ) {
	$current_design    = velocita_builder_get_design_system();
	$current_classes   = velocita_builder_get_global_classes();
	$current_variables = velocita_builder_get_variables();

	$variable_plan = velocita_builder_design_kit_resolve_variables( $validated['variables'], $current_variables, $strategies['variables'] );
	$class_plan    = velocita_builder_design_kit_resolve_classes( $validated['classes'], $current_classes, $strategies['classes'], $variable_plan['mapping'] );
	$design_plan   = velocita_builder_design_kit_resolve_design( $validated['design'], $current_design, $strategies['designSystem'] );

	$final_portable = 'keep' === $strategies['designSystem']
		? velocita_builder_design_kit_portable_design( $current_design )
		: $design_plan['portable'];

	$has_changes = false;
	if ( ! velocita_builder_design_kit_has_content( $validated ) ) {
		$has_changes = false;
	} else {
		if ( 'keep' !== $strategies['designSystem'] && ! velocita_builder_design_kit_same( $final_portable, velocita_builder_design_kit_portable_design( $current_design ) ) ) {
			$has_changes = true;
		}
		if ( 'keep' !== $strategies['classes'] && ! velocita_builder_design_kit_same( $class_plan['items'], $current_classes ) ) {
			$has_changes = true;
		}
		if ( 'keep' !== $strategies['variables'] && ! velocita_builder_design_kit_same( $variable_plan['items'], $current_variables ) ) {
			$has_changes = true;
		}
	}

	$limit = 200;
	$sections = array(
		'designSystem' => array(
			'strategy'  => $strategies['designSystem'],
			'counts'    => velocita_builder_design_kit_status_counts( $design_plan['details'] ),
			'items'     => array_slice( $design_plan['details'], 0, $limit ),
			'truncated' => count( $design_plan['details'] ) > $limit,
		),
		'classes'      => array(
			'strategy'  => $strategies['classes'],
			'counts'    => velocita_builder_design_kit_status_counts( $class_plan['details'] ),
			'items'     => array_slice( $class_plan['details'], 0, $limit ),
			'truncated' => count( $class_plan['details'] ) > $limit,
		),
		'variables'    => array(
			'strategy'  => $strategies['variables'],
			'counts'    => velocita_builder_design_kit_status_counts( $variable_plan['details'] ),
			'items'     => array_slice( $variable_plan['details'], 0, $limit ),
			'truncated' => count( $variable_plan['details'] ) > $limit,
		),
	);

	$warnings = array();
	if ( $class_plan['removed'] > 0 ) {
		$warnings[] = sprintf(
			/* translators: %d: number of classes */
			__( 'Sobrescribir clases eliminara %d clase(s) del destino que no estan en el kit.', 'velocita-builder' ),
			$class_plan['removed']
		);
	}
	if ( $variable_plan['removed'] > 0 ) {
		$warnings[] = sprintf(
			/* translators: %d: number of variables */
			__( 'Sobrescribir variables eliminara %d variable(s) del destino que no estan en el kit.', 'velocita-builder' ),
			$variable_plan['removed']
		);
	}

	return array(
		'manifest'   => $validated['kit']['manifest'],
		'sections'   => $sections,
		'hasChanges' => $has_changes,
		'empty'      => ! velocita_builder_design_kit_has_content( $validated ),
		'warnings'   => $warnings,
	);
}

function velocita_builder_design_kit_option_snapshot( $name ) {
	$sentinel = '__vb_design_kit_missing__';
	$value    = get_option( $name, $sentinel );
	return array(
		'exists' => $sentinel !== $value,
		'value'  => $sentinel === $value ? null : $value,
	);
}

function velocita_builder_design_kit_restore_snapshot( $snapshot ) {
	foreach ( $snapshot as $name => $state ) {
		if ( ! empty( $state['exists'] ) ) {
			update_option( $name, $state['value'], false );
		} else {
			delete_option( $name );
		}
	}
}

function velocita_builder_design_kit_clear_caches() {
	unset(
		$GLOBALS['velocita_global_classes_cache'],
		$GLOBALS['velocita_global_classes_css_cache'],
		$GLOBALS['velocita_variables_cache'],
		$GLOBALS['velocita_design_kit_breakpoints_cache']
	);
	if ( function_exists( 'velocita_builder_reset_design_system_cache' ) ) {
		velocita_builder_reset_design_system_cache();
	}
}

function velocita_builder_design_kit_verify_option( $name, $expected ) {
	$stored  = get_option( $name, '' );
	$decoded = is_string( $stored ) ? json_decode( $stored, true ) : $stored;
	if ( ! is_array( $decoded ) || ! velocita_builder_design_kit_same( $decoded, $expected ) ) {
		throw new Exception( sprintf( __( 'No se pudo verificar el guardado de %s.', 'velocita-builder' ), $name ) );
	}
}

function velocita_builder_design_kit_sync_breakpoints( $design ) {
	$breakpoints = velocita_get_breakpoints();
	$changed     = false;
	foreach ( $breakpoints as &$breakpoint ) {
		if ( ! isset( $breakpoint['name'] ) ) {
			continue;
		}
		if ( 'tablet' === $breakpoint['name'] ) {
			$width = intval( $design['site']['tabletBreakpoint'] ?? 0 );
			if ( $width > 0 && intval( $breakpoint['width'] ) !== $width ) {
				$breakpoint['width'] = $width;
				$changed = true;
			}
		}
		if ( 'mobile' === $breakpoint['name'] ) {
			$width = intval( $design['site']['mobileBreakpoint'] ?? 0 );
			if ( $width > 0 && intval( $breakpoint['width'] ) !== $width ) {
				$breakpoint['width'] = $width;
				$changed = true;
			}
		}
	}
	unset( $breakpoint );

	if ( $changed ) {
		update_option( 'velocita_breakpoints', wp_json_encode( $breakpoints ), false );
		$stored = json_decode( (string) get_option( 'velocita_breakpoints', '' ), true );
		if ( ! is_array( $stored ) || ! velocita_builder_design_kit_same( $stored, $breakpoints ) ) {
			throw new Exception( __( 'No se pudieron verificar los breakpoints.', 'velocita-builder' ) );
		}
	}
	return $changed;
}

/**
 * Aplica el kit con backup y rollback completo.
 */
function velocita_builder_design_kit_apply( $validated, $strategies ) {
	$current_design    = velocita_builder_get_design_system();
	$current_classes   = velocita_builder_get_global_classes();
	$current_variables = velocita_builder_get_variables();

	$variable_plan = velocita_builder_design_kit_resolve_variables( $validated['variables'], $current_variables, $strategies['variables'] );
	$class_plan    = velocita_builder_design_kit_resolve_classes( $validated['classes'], $current_classes, $strategies['classes'], $variable_plan['mapping'] );
	$design_plan   = velocita_builder_design_kit_resolve_design( $validated['design'], $current_design, $strategies['designSystem'] );

	$final_design = $current_design;
	if ( 'keep' !== $strategies['designSystem'] ) {
		$final_design = velocita_builder_design_kit_build_final_design(
			$current_design,
			$design_plan['portable'],
			'overwrite' === $strategies['designSystem']
		);
	}

	$final_classes   = $class_plan['items'];
	$final_variables = $variable_plan['items'];

	$applied = array(
		'designSystem' => $final_design,
		'classes'      => $final_classes,
		'variables'    => $final_variables,
	);

	if ( ! velocita_builder_design_kit_has_content( $validated ) ) {
		return array(
			'message'    => __( 'Nada que importar: el kit no contiene tokens, clases ni variables.', 'velocita-builder' ),
			'hasChanges' => false,
			'applied'    => $applied,
			'backup'     => false,
		);
	}

	$has_changes = false;
	if ( 'keep' !== $strategies['designSystem'] && ! velocita_builder_design_kit_same( velocita_builder_design_kit_portable_design( $final_design ), velocita_builder_design_kit_portable_design( $current_design ) ) ) {
		$has_changes = true;
	}
	if ( 'keep' !== $strategies['classes'] && ! velocita_builder_design_kit_same( $final_classes, $current_classes ) ) {
		$has_changes = true;
	}
	if ( 'keep' !== $strategies['variables'] && ! velocita_builder_design_kit_same( $final_variables, $current_variables ) ) {
		$has_changes = true;
	}

	if ( ! $has_changes ) {
		return array(
			'message'    => __( 'No hay cambios que aplicar: el destino ya coincide con el kit.', 'velocita-builder' ),
			'hasChanges' => false,
			'applied'    => $applied,
			'backup'     => false,
		);
	}

	$snapshot = array(
		'velocita_design_system'   => velocita_builder_design_kit_option_snapshot( 'velocita_design_system' ),
		'velocita_global_classes'  => velocita_builder_design_kit_option_snapshot( 'velocita_global_classes' ),
		'velocita_variables'       => velocita_builder_design_kit_option_snapshot( 'velocita_variables' ),
		'velocita_breakpoints'     => velocita_builder_design_kit_option_snapshot( 'velocita_breakpoints' ),
	);

	try {
		update_option( 'velocita_design_kit_backup', array(
			'createdAt' => gmdate( 'c' ),
			'userId'    => get_current_user_id(),
			'options'   => $snapshot,
		), false );

		if ( 'keep' !== $strategies['designSystem'] ) {
			update_option( 'velocita_design_system', wp_json_encode( $final_design ), false );
			velocita_builder_design_kit_verify_option( 'velocita_design_system', $final_design );
			velocita_builder_design_kit_sync_breakpoints( $final_design );
		}

		if ( 'keep' !== $strategies['classes'] ) {
			update_option( 'velocita_global_classes', wp_json_encode( $final_classes ), false );
			velocita_builder_design_kit_verify_option( 'velocita_global_classes', $final_classes );
		}

		if ( 'keep' !== $strategies['variables'] ) {
			update_option( 'velocita_variables', wp_json_encode( $final_variables ), false );
			velocita_builder_design_kit_verify_option( 'velocita_variables', $final_variables );
		}

		velocita_builder_design_kit_clear_caches();

		if ( function_exists( 'velocita_builder_regenerate_all_css' ) ) {
			velocita_builder_regenerate_all_css();
		}

		velocita_builder_log_audit(
			'import_design_kit',
			0,
			sprintf(
				'design=%s, clases=%d, variables=%d',
				$strategies['designSystem'],
				count( $final_classes ),
				count( $final_variables )
			)
		);

		return array(
			'message'    => __( 'Design kit aplicado correctamente.', 'velocita-builder' ),
			'hasChanges' => true,
			'applied'    => $applied,
			'backup'     => true,
			'strategies' => $strategies,
		);
	} catch ( Throwable $error ) {
		velocita_builder_design_kit_restore_snapshot( $snapshot );
		velocita_builder_design_kit_clear_caches();
		if ( function_exists( 'velocita_builder_regenerate_all_css' ) ) {
			try {
				velocita_builder_regenerate_all_css();
			} catch ( Throwable $ignored ) {
				// El rollback del estado ya se hizo; el CSS se regenerara en la
				// siguiente carga si el sistema de archivos tampoco responde.
			}
		}
		return velocita_builder_design_kit_error(
			'vb_design_kit_rollback',
			sprintf(
				/* translators: %s: error detail */
				__( 'La importacion fallo y se restauro el estado anterior. Detalle: %s', 'velocita-builder' ),
				$error->getMessage()
			)
		);
	}
}

function velocita_builder_ajax_export_design_kit() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );

	if ( ! velocita_builder_user_can( 'export' ) || ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array(
			'message' => __( 'Necesitas los permisos de exportacion y diseno global para exportar el design kit.', 'velocita-builder' ),
		), 403 );
	}

	$kit      = velocita_builder_get_design_kit();
	$filename = 'velocita-design-kit-' . gmdate( 'Y-m-d' ) . '.json';

	velocita_builder_log_audit(
		'export_design_kit',
		0,
		sprintf( 'clases=%d, variables=%d', count( $kit['classes'] ), count( $kit['variables'] ) )
	);

	wp_send_json_success( array(
		'kit'      => $kit,
		'filename' => $filename,
	) );
}

add_action( 'wp_ajax_velocita_export_design_kit', 'velocita_builder_ajax_export_design_kit' );

function velocita_builder_ajax_import_design_kit() {
	check_ajax_referer( 'velocita_builder_action', 'nonce' );
	velocita_builder_check_authenticated_rate_limit( 'import_design_kit', 10, 60 );

	if ( ! velocita_builder_user_can( 'import' ) ) {
		wp_send_json_error( array(
			'message' => __( 'Permisos insuficientes para importar el design kit.', 'velocita-builder' ),
		), 403 );
	}

	if ( ! velocita_builder_user_can( 'design' ) ) {
		wp_send_json_error( array(
			'message' => __( 'Necesitas el permiso de diseno global para importar tokens, clases o variables. No se ha escrito nada.', 'velocita-builder' ),
		), 403 );
	}

	$raw = isset( $_POST['kit'] ) ? wp_unslash( $_POST['kit'] ) : '';
	$validated = velocita_builder_validate_design_kit( $raw );
	if ( is_wp_error( $validated ) ) {
		wp_send_json_error( array(
			'message' => $validated->get_error_message(),
			'code'    => $validated->get_error_code(),
		) );
	}

	$strategies = velocita_builder_design_kit_normalize_strategies( isset( $_POST['strategies'] ) ? wp_unslash( $_POST['strategies'] ) : '' );
	$mode       = isset( $_POST['mode'] ) ? sanitize_key( wp_unslash( $_POST['mode'] ) ) : 'preview';
	if ( ! in_array( $mode, array( 'preview', 'apply' ), true ) ) {
		$mode = 'preview';
	}

	if ( 'apply' === $mode ) {
		$result = velocita_builder_design_kit_apply( $validated, $strategies );
		if ( is_wp_error( $result ) ) {
			wp_send_json_error( array(
				'message' => $result->get_error_message(),
				'code'    => $result->get_error_code(),
			) );
		}
		wp_send_json_success( $result );
	}

	wp_send_json_success( velocita_builder_design_kit_preview( $validated, $strategies ) );
}

add_action( 'wp_ajax_velocita_import_design_kit', 'velocita_builder_ajax_import_design_kit' );
