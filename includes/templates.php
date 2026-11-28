<?php
/**
 * Velocita Builder - templates
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   TEMPLATE SYSTEM - Header, Footer, Single, Archive, 404 templates
   ========================================================================== */

/**
 * Tipos de plantilla disponibles.
 */
function velocita_builder_get_template_types() {
	return array(
		'header'  => array( 'label' => 'Cabecera', 'description' => 'Se muestra en la parte superior de todas las paginas que coincidan.' ),
		'footer'  => array( 'label' => 'Pie de pagina', 'description' => 'Se muestra en la parte inferior de todas las paginas que coincidan.' ),
		'single'  => array( 'label' => 'Entrada individual', 'description' => 'Reemplaza el contenido de entradas individuales (posts, pages).' ),
		'archive' => array( 'label' => 'Archivo', 'description' => 'Reemplaza la pagina de archivo (categorias, etiquetas, etc.).' ),
		'search'  => array( 'label' => 'Resultados de busqueda', 'description' => 'Reemplaza la pagina de resultados de busqueda.' ),
		'404'     => array( 'label' => 'Pagina 404', 'description' => 'Reemplaza la pagina de error 404.' ),
	);
}

/**
 * Registra el meta campo de tipo de plantilla para velocita_layout.
 */
function velocita_builder_register_template_meta() {
	register_post_meta( 'velocita_layout', '_velocita_template_type', array(
		'show_in_rest'  => true,
		'single'        => true,
		'type'          => 'string',
		'default'       => '',
		'auth_callback' => function ( $allowed, $meta_key, $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		},
	) );

	register_post_meta( 'velocita_layout', '_velocita_template_conditions', array(
		'show_in_rest'  => true,
		'single'        => true,
		'type'          => 'string',
		'default'       => '[]',
		'auth_callback' => function ( $allowed, $meta_key, $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		},
	) );
}
add_action( 'init', 'velocita_builder_register_template_meta' );

/**
 * Agrega columnas de tipo y condiciones a la tabla de velocita_layout.
 */
function velocita_builder_template_columns( $columns ) {
	$new = array();
	foreach ( $columns as $key => $label ) {
		$new[ $key ] = $label;
		if ( 'title' === $key ) {
			$new['template_type'] = 'Tipo de plantilla';
			$new['template_conditions'] = 'Condiciones';
		}
	}
	return $new;
}
add_filter( 'manage_velocita_layout_posts_columns', 'velocita_builder_template_columns' );

function velocita_builder_template_columns_content( $column, $post_id ) {
	if ( 'template_type' === $column ) {
		$type = get_post_meta( $post_id, '_velocita_template_type', true );
		$types = velocita_builder_get_template_types();
		echo isset( $types[ $type ] ) ? esc_html( $types[ $type ]['label'] ) : '—';
	}
	if ( 'template_conditions' === $column ) {
		$conditions = get_post_meta( $post_id, '_velocita_template_conditions', true );
		$decoded = json_decode( $conditions, true );
		if ( is_array( $decoded ) && ! empty( $decoded ) ) {
			$labels = array();
			foreach ( $decoded as $c ) {
				if ( isset( $c['label'] ) ) {
					$labels[] = esc_html( $c['label'] );
				}
			}
			echo implode( ', ', $labels );
		} else {
			echo '—';
		}
	}
}
add_action( 'manage_velocita_layout_posts_custom_column', 'velocita_builder_template_columns_content', 10, 2 );

/**
 * Meta box de tipo de plantilla y condiciones en el editor de WordPress.
 */
function velocita_builder_add_template_meta_boxes() {
	add_meta_box(
		'velocita_template_settings',
		'Configuracion de plantilla',
		'velocita_builder_render_template_meta_box',
		'velocita_layout',
		'side',
		'default'
	);
}
add_action( 'add_meta_boxes', 'velocita_builder_add_template_meta_boxes' );

function velocita_builder_render_template_meta_box( $post ) {
	$type = get_post_meta( $post->ID, '_velocita_template_type', true );
	$conditions_json = get_post_meta( $post->ID, '_velocita_template_conditions', true );
	$conditions = json_decode( $conditions_json, true );
	if ( ! is_array( $conditions ) ) {
		$conditions = array();
	}
	$types = velocita_builder_get_template_types();
	wp_nonce_field( 'velocita_template_save', 'velocita_template_nonce' );
	?>
	<p><label for="velocita-template-type"><strong>Tipo:</strong></label></p>
	<select id="velocita-template-type" name="velocita_template_type" style="width:100%;margin-bottom:12px;">
		<option value="">— Sin plantilla —</option>
		<?php foreach ( $types as $key => $t ) : ?>
			<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $type, $key ); ?>><?php echo esc_html( $t['label'] ); ?></option>
		<?php endforeach; ?>
	</select>
	<p><strong>Condiciones de visualizacion:</strong></p>
	<div id="velocita-conditions-list" style="margin-bottom:8px;">
		<?php if ( empty( $conditions ) ) : ?>
			<p style="color:#94a3b8;font-size:12px;">Sin condiciones. Selecciona abajo para agregar.</p>
		<?php else : ?>
			<?php foreach ( $conditions as $i => $c ) : ?>
				<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:6px 8px;margin-bottom:4px;font-size:12px;display:flex;justify-content:space-between;align-items:center;">
					<span><?php echo esc_html( isset( $c['label'] ) ? $c['label'] : $c['rule'] ); ?></span>
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][type]" value="<?php echo esc_attr( $c['type'] ); ?>">
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][rule]" value="<?php echo esc_attr( $c['rule'] ); ?>">
					<input type="hidden" name="velocita_conditions[<?php echo $i; ?>][label]" value="<?php echo esc_attr( $c['label'] ); ?>">
					<button type="button" class="velocita-remove-condition" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;">&times;</button>
				</div>
			<?php endforeach; ?>
		<?php endif; ?>
	</div>
	<p>
		<select id="velocita-add-condition-rule" style="width:100%;margin-bottom:4px;">
			<optgroup label="General">
				<option value="entire_site">Todo el sitio</option>
				<option value="search">Resultados de busqueda</option>
				<option value="404">Pagina 404</option>
			</optgroup>
			<optgroup label="Singulares">
				<option value="singular:page">Todas las paginas</option>
				<option value="singular:post">Todas las entradas</option>
				<option value="singular:page:id">Pagina especifica...</option>
				<option value="singular:post:id">Entrada especifica...</option>
			</optgroup>
			<optgroup label="Archivos">
				<option value="archive:category">Categoria</option>
				<option value="archive:post_tag">Etiqueta</option>
				<option value="archive:author">Autor</option>
				<option value="archive:date">Fecha</option>
			</optgroup>
		</select>
	</p>
	<p>
		<input type="text" id="velocita-add-condition-value" placeholder="ID o slug..." style="width:100%;margin-bottom:4px;display:none;">
		<button type="button" id="velocita-add-condition-btn" class="button" style="margin-top:4px;">Agregar condicion</button>
	</p>
	<script>
	(function() {
		var valueInput = document.getElementById('velocita-add-condition-value');
		var ruleSelect = document.getElementById('velocita-add-condition-rule');
		var addBtn = document.getElementById('velocita-add-condition-btn');
		var list = document.getElementById('velocita-conditions-list');

		ruleSelect.addEventListener('change', function() {
			var val = this.value;
			if (val === 'singular:page:id' || val === 'singular:post:id') {
				valueInput.style.display = 'block';
				valueInput.placeholder = val === 'singular:page:id' ? 'ID de la pagina...' : 'ID de la entrada...';
			} else {
				valueInput.style.display = 'none';
			}
		});

		addBtn.addEventListener('click', function() {
			var rule = ruleSelect.value;
			var label = ruleSelect.options[ruleSelect.selectedIndex].text;
			var value = valueInput.value.trim();

			if (rule === 'singular:page:id' && value) {
				rule = 'singular:page:id:' + value;
				label = 'Pagina: ' + value;
			} else if (rule === 'singular:post:id' && value) {
				rule = 'singular:post:id:' + value;
				label = 'Entrada: ' + value;
			}

			var div = document.createElement('div');
			div.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:6px 8px;margin-bottom:4px;font-size:12px;display:flex;justify-content:space-between;align-items:center;';
			div.innerHTML = '<span>' + label + '</span>' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][type]" value="include">' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][rule]" value="' + rule + '">' +
				'<input type="hidden" name="velocita_conditions[' + list.children.length + '][label]" value="' + label + '">' +
				'<button type="button" class="velocita-remove-condition" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;">&times;</button>';

			var emptyMsg = list.querySelector('p');
			if (emptyMsg) list.removeChild(emptyMsg);

			list.appendChild(div);
			valueInput.value = '';
			valueInput.style.display = 'none';
		});

		list.addEventListener('click', function(e) {
			if (e.target.classList.contains('velocita-remove-condition')) {
				var item = e.target.parentElement;
				list.removeChild(item);
				// Reindex
				var items = list.querySelectorAll('div');
				items.forEach(function(el, idx) {
					var inputs = el.querySelectorAll('input[type="hidden"]');
					inputs.forEach(function(inp) {
						var name = inp.getAttribute('name');
						if (name) {
							inp.setAttribute('name', name.replace(/\[\d+\]/, '[' + idx + ']'));
						}
					});
				});
				if (items.length === 0) {
					list.innerHTML = '<p style="color:#94a3b8;font-size:12px;">Sin condiciones. Selecciona abajo para agregar.</p>';
				}
			}
		});
	})();
	</script>
	<?php
}

/**
 * Guarda el meta de tipo y condiciones de plantilla.
 */
function velocita_builder_save_template_meta( $post_id ) {
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) { return; }
	if ( ! isset( $_POST['velocita_template_nonce'] ) || ! wp_verify_nonce( $_POST['velocita_template_nonce'], 'velocita_template_save' ) ) { return; }
	if ( ! current_user_can( 'edit_post', $post_id ) ) { return; }

	if ( isset( $_POST['velocita_template_type'] ) ) {
		$type = sanitize_text_field( $_POST['velocita_template_type'] );
		$valid = array_keys( velocita_builder_get_template_types() );
		if ( in_array( $type, $valid, true ) ) {
			update_post_meta( $post_id, '_velocita_template_type', $type );
		} else {
			delete_post_meta( $post_id, '_velocita_template_type' );
		}
	}

	if ( isset( $_POST['velocita_conditions'] ) && is_array( $_POST['velocita_conditions'] ) ) {
		$conditions = array();
		foreach ( $_POST['velocita_conditions'] as $c ) {
			if ( isset( $c['type'], $c['rule'], $c['label'] ) ) {
				$conditions[] = array(
					'type'  => sanitize_text_field( $c['type'] ),
					'rule'  => sanitize_text_field( $c['rule'] ),
					'label' => sanitize_text_field( $c['label'] ),
				);
			}
		}
		update_post_meta( $post_id, '_velocita_template_conditions', wp_json_encode( $conditions ) );
	} else {
		update_post_meta( $post_id, '_velocita_template_conditions', '[]' );
	}
}
add_action( 'save_post_velocita_layout', 'velocita_builder_save_template_meta' );

/**
 * Evaluacion de condiciones: determina si una plantilla debe mostrarse.
 */
function velocita_builder_evaluate_template_conditions( $conditions ) {
	if ( ! is_array( $conditions ) || empty( $conditions ) ) {
		return false;
	}

	// Si hay condiciones "exclude", evaluarlas primero
	foreach ( $conditions as $c ) {
		if ( ! isset( $c['type'], $c['rule'] ) ) { continue; }
		if ( $c['type'] !== 'exclude' ) { continue; }

		if ( velocita_builder_match_rule( $c['rule'] ) ) {
			return false;
		}
	}

	// Evaluar condiciones "include"
	foreach ( $conditions as $c ) {
		if ( ! isset( $c['type'], $c['rule'] ) ) { continue; }
		if ( $c['type'] !== 'include' ) { continue; }

		if ( velocita_builder_match_rule( $c['rule'] ) ) {
			return true;
		}
	}

	return false;
}

/**
 * Evalua una regla individual contra la pagina actual.
 */
function velocita_builder_match_rule( $rule ) {
	switch ( true ) {
		case $rule === 'entire_site':
			return true;

		case $rule === 'singular:page':
			return is_page();

		case $rule === 'singular:post':
			return is_singular( 'post' );

		case strpos( $rule, 'singular:page:id:' ) === 0:
			$id = intval( str_replace( 'singular:page:id:', '', $rule ) );
			return is_page( $id );

		case strpos( $rule, 'singular:post:id:' ) === 0:
			$id = intval( str_replace( 'singular:post:id:', '', $rule ) );
			return is_single( $id );

		case $rule === 'archive:category':
			return is_category();

		case $rule === 'archive:post_tag':
			return is_tag();

		case $rule === 'archive:author':
			return is_author();

		case $rule === 'archive:date':
			return is_date();

		case $rule === 'search':
			return is_search();

		case $rule === 'archive:post':
			return is_home() || is_post_type_archive( 'post' );

		case strpos( $rule, 'archive:post_type:' ) === 0:
			$post_type = sanitize_key( substr( $rule, strlen( 'archive:post_type:' ) ) );
			return $post_type !== '' && is_post_type_archive( $post_type );

		case strpos( $rule, 'archive:taxonomy:' ) === 0:
			$taxonomy = sanitize_key( substr( $rule, strlen( 'archive:taxonomy:' ) ) );
			if ( 'category' === $taxonomy ) {
				return is_category();
			}
			if ( 'post_tag' === $taxonomy ) {
				return is_tag();
			}
			return $taxonomy !== '' && is_tax( $taxonomy );

		case strpos( $rule, 'singular:' ) === 0 && substr_count( $rule, ':' ) === 1:
			$post_type = sanitize_key( substr( $rule, strlen( 'singular:' ) ) );
			return $post_type !== '' && is_singular( $post_type );

		case $rule === '404':
			return is_404();

		case $rule === 'singular:product' || $rule === 'wc_single_product':
			return is_singular( 'product' ) || ( function_exists( 'is_product' ) && is_product() );

		case $rule === 'archive:product' || $rule === 'wc_shop':
			return function_exists( 'is_shop' ) && is_shop();

		case $rule === 'archive:product_cat':
			return function_exists( 'is_product_category' ) && is_product_category();

		case $rule === 'archive:product_tag':
			return function_exists( 'is_product_tag' ) && is_product_tag();

		case $rule === 'page:cart' || $rule === 'wc_cart':
			return function_exists( 'is_cart' ) && is_cart();

		case $rule === 'page:checkout' || $rule === 'wc_checkout':
			return function_exists( 'is_checkout' ) && is_checkout();

		case $rule === 'page:account' || $rule === 'wc_account':
			return function_exists( 'is_account_page' ) && is_account_page();

		default:
			return false;
	}
}

/**
 * Busca la primera plantilla que coincida para un tipo dado.
 */
function velocita_builder_find_matching_template( $type ) {
	$posts = get_posts( array(
		'post_type'      => 'velocita_layout',
		'post_status'    => 'publish',
		'posts_per_page' => -1,
		'meta_key'       => '_velocita_template_type',
		'meta_value'     => $type,
		'orderby'        => 'date',
		'order'          => 'ASC',
	) );

	foreach ( $posts as $post ) {
		$conditions_json = get_post_meta( $post->ID, '_velocita_template_conditions', true );
		$conditions = json_decode( $conditions_json, true );
		if ( ! is_array( $conditions ) || empty( $conditions ) ) {
			// Sin condiciones = se muestra en todas partes
			return $post;
		}
		if ( velocita_builder_evaluate_template_conditions( $conditions ) ) {
			return $post;
		}
	}

	return null;
}


/**
 * Recuerda las revisiones que WordPress crea durante esta peticion para
 * poder adjuntarles el JSON del builder una vez guardado el meta.
 */
function velocita_builder_track_core_revision( $revision_id ) {
	$parent_id = wp_is_post_revision( $revision_id );
	if ( $parent_id ) {
		$GLOBALS['velocita_pending_revisions'][ (int) $parent_id ] = (int) $revision_id;
	}
}
add_action( '_wp_put_post_revision', 'velocita_builder_track_core_revision' );

/**
 * Guarda una instantanea de los elementos del builder en una revision.
 *
 * Se llama explicitamente DESPUES de actualizar _velocita_elements_json
 * (en post_updated el meta todavia es el anterior). Usa update_metadata()
 * porque update_post_meta() redirige las revisiones al post padre.
 */
function velocita_builder_save_revision( $post_id ) {
	$post_id = (int) $post_id;
	if ( $post_id <= 0 || wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
		return;
	}
	$post = get_post( $post_id );
	if ( ! $post || ! wp_revisions_enabled( $post ) ) {
		return;
	}
	$elements_json = (string) get_post_meta( $post_id, '_velocita_elements_json', true );
	if ( '' === $elements_json ) {
		return;
	}

	// Solo crear revision si los elementos cambiaron respecto a la ultima instantanea.
	foreach ( wp_get_post_revisions( $post_id, array( 'posts_per_page' => 5 ) ) as $rev ) {
		$rev_json = get_metadata( 'post', $rev->ID, '_velocita_elements_json', true );
		if ( '' === (string) $rev_json ) {
			continue;
		}
		if ( $rev_json === $elements_json ) {
			return;
		}
		break;
	}

	// Reutiliza la revision que WordPress acaba de crear en esta peticion, o crea una.
	$revision_id = isset( $GLOBALS['velocita_pending_revisions'][ $post_id ] ) ? (int) $GLOBALS['velocita_pending_revisions'][ $post_id ] : 0;
	unset( $GLOBALS['velocita_pending_revisions'][ $post_id ] );
	if ( $revision_id <= 0 || ! get_post( $revision_id ) ) {
		$revision_id = _wp_put_post_revision( $post );
		if ( ! $revision_id || is_wp_error( $revision_id ) ) {
			return;
		}
		unset( $GLOBALS['velocita_pending_revisions'][ $post_id ] );
	}

	$elements = velocita_builder_decode_json_value( $elements_json );
	update_metadata( 'post', $revision_id, '_velocita_elements_json', wp_slash( $elements_json ) );
	update_metadata( 'post', $revision_id, '_velocita_element_count', is_array( $elements ) ? velocita_builder_count_elements( $elements ) : 0 );

	// _wp_put_post_revision() no purga: respetar wp_revisions_to_keep.
	$keep = wp_revisions_to_keep( $post );
	if ( $keep > 0 ) {
		$all = wp_get_post_revisions( $post_id, array( 'order' => 'ASC', 'orderby' => 'date ID' ) );
		$excess = count( $all ) - $keep;
		foreach ( $all as $old ) {
			if ( $excess-- <= 0 ) {
				break;
			}
			if ( (int) $old->ID !== (int) $revision_id ) {
				wp_delete_post_revision( $old->ID );
			}
		}
	}
}

// Count elements recursively
function velocita_builder_count_elements( $elements ) {
	$count = 0;
	foreach ( $elements as $el ) {
		$count++;
		if ( ! empty( $el['children'] ) && is_array( $el['children'] ) ) {
			$count += velocita_builder_count_elements( $el['children'] );
		}
	}
	return $count;
}

// Restore element JSON when revision is restored
function velocita_builder_restore_revision( $post_id, $revision_id ) {
	$elements_json = get_metadata( 'post', $revision_id, '_velocita_elements_json', true );
	if ( ! empty( $elements_json ) ) {
		update_post_meta( $post_id, '_velocita_elements_json', wp_slash( $elements_json ) );
		$elements = velocita_builder_decode_json_value( $elements_json );
		if ( is_array( $elements ) ) {
			velocita_builder_save_css_file( $post_id, $elements );
		}
	}
}
add_action( 'wp_restore_post_revision', 'velocita_builder_restore_revision', 10, 2 );

// Admin CRM Settings Menu
