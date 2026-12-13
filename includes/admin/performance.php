<?php
/**
 * Velocity Builder - admin/performance
 *
 * Pantalla Velocity > Rendimiento: mide, solo con datos locales, el peso del
 * CSS generado, el JSON del editor, los assets de `dist-wp` y las imagenes
 * base64 incrustadas. No hace peticiones HTTP ni bloquea el admin.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Capacidad exigida por la pantalla de rendimiento. */
function velocita_performance_capability() {
	return 'manage_options';
}

/**
 * Presupuestos de rendimiento en bytes.
 *
 * Se usa 1 KB = 1024 bytes para que coincida con `size_format()` y con el
 * tamano real de los archivos.
 */
function velocita_performance_budgets() {
	return array(
		'css_total'  => 120 * 1024,
		'entry_js'   => 10 * 1024,
		'app_chunk'  => 700 * 1024,
		'base64_max' => 100 * 1024,
	);
}

/** Umbral de aviso: por encima del 90 % del presupuesto el estado es WARN. */
function velocita_performance_warn_ratio() {
	return 0.9;
}

/**
 * Estado de una metrica frente a su presupuesto.
 *
 * PASS por debajo del 90 %, WARN hasta el limite (incluido) y FAIL si lo
 * supera. Un limite no valido se considera FAIL para no ocultar el problema.
 *
 * @param float $value Bytes medidos.
 * @param float $limit Bytes permitidos.
 * @return string pass|warn|fail
 */
function velocita_performance_budget_status( $value, $limit ) {
	$value = (float) $value;
	$limit = (float) $limit;
	if ( $limit <= 0 ) {
		return 'fail';
	}
	if ( $value < ( $limit * velocita_performance_warn_ratio() ) ) {
		return 'pass';
	}
	if ( $value <= $limit ) {
		return 'warn';
	}
	return 'fail';
}

/**
 * Estado para el recuento de imagenes base64 mayores que el presupuesto.
 * Cualquier coincidencia ya supera el limite, asi que solo hay PASS o FAIL.
 *
 * @param int $count Paginas detectadas.
 * @return string pass|fail
 */
function velocita_performance_base64_status( $count ) {
	return ( (int) $count ) > 0 ? 'fail' : 'pass';
}

/** Etiqueta visible del estado. */
function velocita_performance_status_label( $status ) {
	$labels = array(
		'pass' => 'PASS',
		'warn' => 'WARN',
		'fail' => 'FAIL',
		'na'   => __( 'No disponible', 'velocity-builder' ),
	);
	return isset( $labels[ $status ] ) ? $labels[ $status ] : $labels['na'];
}

/** Clase de badge existente para cada estado. */
function velocita_performance_status_class( $status ) {
	$classes = array(
		'pass' => 'is-success',
		'warn' => 'is-warning',
		'fail' => 'is-danger',
		'na'   => 'is-neutral',
	);
	return isset( $classes[ $status ] ) ? $classes[ $status ] : 'is-neutral';
}

/**
 * Formatea bytes de forma compacta y estable (sin depender del locale para
 * los tests). Menos de 1 KB se muestra en bytes.
 *
 * @param int $bytes Tamano en bytes.
 * @return string
 */
function velocita_performance_format_bytes( $bytes ) {
	$bytes = max( 0, (int) $bytes );
	if ( $bytes < 1024 ) {
		return $bytes . ' B';
	}
	$units = array( 'KB', 'MB', 'GB', 'TB' );
	$value = $bytes / 1024;
	$index = 0;
	while ( $value >= 1024 && $index < count( $units ) - 1 ) {
		$value /= 1024;
		$index++;
	}
	// Ojo: 1024/1024 devuelve int(1) y floor() devuelve float; comparar con
	// `!==` daria siempre true y mostraria "1.0 KB". Comparamos por valor.
	$decimals = ( $value < 10 && (float) floor( $value ) !== (float) $value ) ? 1 : 0;
	return sprintf( '%.' . $decimals . 'f %s', $value, $units[ $index ] );
}

/**
 * Agrega una lista de tamanos (bytes). Funcion pura para poder probarla sin
 * tocar el sistema de archivos.
 *
 * @param array $sizes Lista de tamanos.
 * @return array{total:int,max:int,count:int}
 */
function velocita_performance_summarize_sizes( array $sizes ) {
	$total = 0;
	$max   = 0;
	$count = 0;
	foreach ( $sizes as $size ) {
		$size = (int) $size;
		if ( $size < 0 ) {
			continue;
		}
		$total += $size;
		$count++;
		if ( $size > $max ) {
			$max = $size;
		}
	}
	return array(
		'total' => $total,
		'max'   => $max,
		'count' => $count,
	);
}

/**
 * Escanea un directorio (un solo nivel) y devuelve total, recuento y archivo
 * mayor. No sigue subdirectorios para no encarecer el calculo.
 *
 * @param string $dir        Ruta absoluta.
 * @param array  $extensions Extensiones permitidas; vacio = todas.
 * @return array
 */
function velocita_performance_scan_dir( $dir, array $extensions = array() ) {
	$result = array(
		'available' => false,
		'total'     => 0,
		'count'     => 0,
		'max'       => 0,
		'largest'   => null,
	);

	$dir = (string) $dir;
	if ( '' === $dir || ! is_dir( $dir ) || ! is_readable( $dir ) ) {
		return $result;
	}

	$entries = @scandir( $dir );
	if ( ! is_array( $entries ) ) {
		return $result;
	}

	$extensions = array_map( 'strtolower', $extensions );
	$result['available'] = true;

	foreach ( $entries as $entry ) {
		if ( '.' === $entry || '..' === $entry ) {
			continue;
		}
		$path = trailingslashit( $dir ) . $entry;
		if ( ! is_file( $path ) || ! is_readable( $path ) ) {
			continue;
		}
		if ( ! empty( $extensions ) ) {
			$extension = strtolower( (string) pathinfo( $path, PATHINFO_EXTENSION ) );
			if ( ! in_array( $extension, $extensions, true ) ) {
				continue;
			}
		}
		$size              = (int) filesize( $path );
		$result['total']  += $size;
		$result['count']++;
		if ( null === $result['largest'] || $size > $result['largest']['bytes'] ) {
			$result['largest'] = array(
				'name'  => $entry,
				'bytes' => $size,
			);
		}
	}

	$result['max'] = null !== $result['largest'] ? $result['largest']['bytes'] : 0;
	return $result;
}

/** Metadatos de un archivo concreto de `dist-wp`. */
function velocita_performance_asset_file( $path ) {
	$name = basename( (string) $path );
	if ( ! is_file( $path ) || ! is_readable( $path ) ) {
		return array(
			'available' => false,
			'bytes'     => 0,
			'name'      => $name,
		);
	}
	return array(
		'available' => true,
		'bytes'     => (int) filesize( $path ),
		'name'      => $name,
	);
}

/** Directorio raiz del plugin, con barra final. */
function velocita_performance_plugin_dir() {
	$dir = defined( 'VELOCITY_BUILDER_DIR' ) ? VELOCITY_BUILDER_DIR : dirname( __DIR__, 2 ) . '/';
	return trailingslashit( $dir );
}

/** Assets de `dist-wp`: entry JS, CSS y chunks. */
function velocita_performance_asset_metrics() {
	$dir = velocita_performance_plugin_dir();
	return array(
		'entry_js' => velocita_performance_asset_file( $dir . 'dist-wp/velocity-builder.js' ),
		'css'      => velocita_performance_asset_file( $dir . 'dist-wp/velocity-builder.css' ),
		'chunks'   => velocita_performance_scan_dir( $dir . 'dist-wp/chunks', array( 'js' ) ),
	);
}

/** CSS generado en `uploads/velocita/css/`. */
function velocita_performance_css_uploads_metrics() {
	$uploads     = function_exists( 'wp_upload_dir' ) ? wp_upload_dir() : array();
	$basedir     = isset( $uploads['basedir'] ) ? (string) $uploads['basedir'] : '';
	$dir         = '' !== $basedir ? trailingslashit( $basedir ) . 'velocita/css' : '';
	$scan        = velocita_performance_scan_dir( $dir, array( 'css' ) );
	$scan['dir'] = $dir;
	return $scan;
}

/** Cadenas SQL repetidas para limitar tipos y estados de contenido. */
function velocita_performance_content_sql() {
	return "p.post_type IN ('page','post')
		AND p.post_status NOT IN ('trash','auto-draft','inherit')";
}

/**
 * Paginas/posts con `_velocita_elements_json`: total, media y maximo del JSON.
 * Todo se calcula en SQL (LENGTH) para no cargar los JSON en PHP.
 */
function velocita_performance_page_metrics() {
	global $wpdb;

	$sql = $wpdb->prepare(
		"SELECT COUNT(DISTINCT pm.post_id) AS total,
			AVG(LENGTH(pm.meta_value)) AS avg_bytes,
			MAX(LENGTH(pm.meta_value)) AS max_bytes
		 FROM {$wpdb->postmeta} pm
		 INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id
		 WHERE pm.meta_key = %s
		   AND " . velocita_performance_content_sql(),
		'_velocita_elements_json'
	);
	$row = $wpdb->get_row( $sql, ARRAY_A );

	if ( ! is_array( $row ) ) {
		return array(
			'available' => false,
			'total'     => 0,
			'avg'       => 0,
			'max'       => 0,
		);
	}

	return array(
		'available' => true,
		'total'     => (int) $row['total'],
		'avg'       => (int) round( (float) $row['avg_bytes'] ),
		'max'       => (int) $row['max_bytes'],
	);
}

/**
 * Mayores paginas por tamano del JSON.
 *
 * @param int $limit Numero de filas (1-50).
 * @return array
 */
function velocita_performance_largest_pages( $limit = 10 ) {
	global $wpdb;

	$limit = max( 1, min( 50, (int) $limit ) );
	$sql   = $wpdb->prepare(
		"SELECT p.ID, p.post_title, p.post_type, LENGTH(pm.meta_value) AS bytes
		 FROM {$wpdb->postmeta} pm
		 INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id
		 WHERE pm.meta_key = %s
		   AND " . velocita_performance_content_sql() . '
		 ORDER BY bytes DESC
		 LIMIT %d',
		'_velocita_elements_json',
		$limit
	);
	$rows = $wpdb->get_results( $sql, ARRAY_A );

	return is_array( $rows ) ? $rows : array();
}

/**
 * Paginas/posts cuyo JSON contiene `data:image` y supera el presupuesto
 * (100 KB). Se filtra en SQL con LENGTH y LIKE; no se carga el contenido.
 */
function velocita_performance_base64_metrics() {
	global $wpdb;

	$budgets   = velocita_performance_budgets();
	$threshold = (int) $budgets['base64_max'];
	$like      = '%' . $wpdb->esc_like( 'data:image' ) . '%';

	$sql = $wpdb->prepare(
		"SELECT COUNT(DISTINCT pm.post_id)
		 FROM {$wpdb->postmeta} pm
		 INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id
		 WHERE pm.meta_key = %s
		   AND pm.meta_value LIKE %s
		   AND LENGTH(pm.meta_value) > %d
		   AND " . velocita_performance_content_sql(),
		'_velocita_elements_json',
		$like,
		$threshold
	);
	$count     = $wpdb->get_var( $sql );
	$available = null !== $count;

	return array(
		'available' => $available,
		'count'     => $available ? (int) $count : 0,
		'threshold' => $threshold,
	);
}

/**
 * Recolecta todas las metricas y los checks de presupuesto de una sola vez.
 *
 * @return array
 */
function velocita_performance_collect() {
	$budgets = velocita_performance_budgets();
	$css     = velocita_performance_css_uploads_metrics();
	$pages   = velocita_performance_page_metrics();
	$base64  = velocita_performance_base64_metrics();
	$assets  = velocita_performance_asset_metrics();

	$chunk_available = ! empty( $assets['chunks']['available'] );
	$chunk_bytes     = $chunk_available ? (int) $assets['chunks']['max'] : 0;
	$chunk_name      = $chunk_available && ! empty( $assets['chunks']['largest']['name'] )
		? (string) $assets['chunks']['largest']['name']
		: '';

	$unavailable = __( 'No disponible', 'velocity-builder' );

	$checks = array(
		'css_total' => array(
			'label'  => __( 'CSS en uploads/velocita/css', 'velocity-builder' ),
			'status' => $css['available'] ? velocita_performance_budget_status( $css['total'], $budgets['css_total'] ) : 'na',
			'value'  => $css['available'] ? velocita_performance_format_bytes( $css['total'] ) : $unavailable,
			'limit'  => sprintf( '< %s', velocita_performance_format_bytes( $budgets['css_total'] ) ),
			'detail' => $css['available']
				? sprintf(
					/* translators: 1: number of CSS files, 2: largest file size. */
					__( '%1$d archivos · mayor %2$s', 'velocity-builder' ),
					(int) $css['count'],
					! empty( $css['largest'] ) ? velocita_performance_format_bytes( $css['largest']['bytes'] ) : '0 B'
				)
				: __( 'Directorio no encontrado', 'velocity-builder' ),
		),
		'entry_js' => array(
			'label'  => __( 'Entry JS (velocity-builder.js)', 'velocity-builder' ),
			'status' => $assets['entry_js']['available'] ? velocita_performance_budget_status( $assets['entry_js']['bytes'], $budgets['entry_js'] ) : 'na',
			'value'  => $assets['entry_js']['available'] ? velocita_performance_format_bytes( $assets['entry_js']['bytes'] ) : $unavailable,
			'limit'  => sprintf( '< %s', velocita_performance_format_bytes( $budgets['entry_js'] ) ),
			'detail' => $assets['entry_js']['available']
				? __( 'dist-wp/velocity-builder.js', 'velocity-builder' )
				: __( 'Archivo no encontrado (build pendiente)', 'velocity-builder' ),
		),
		'app_chunk' => array(
			'label'  => __( 'Mayor chunk de la app', 'velocity-builder' ),
			'status' => $chunk_available ? velocita_performance_budget_status( $chunk_bytes, $budgets['app_chunk'] ) : 'na',
			'value'  => $chunk_available ? velocita_performance_format_bytes( $chunk_bytes ) : $unavailable,
			'limit'  => sprintf( '< %s', velocita_performance_format_bytes( $budgets['app_chunk'] ) ),
			'detail' => '' !== $chunk_name
				? sprintf(
					/* translators: 1: chunk file name, 2: number of JS chunks. */
					__( '%1$s · %2$d chunks', 'velocity-builder' ),
					$chunk_name,
					(int) $assets['chunks']['count']
				)
				: __( 'Sin chunks en dist-wp/chunks', 'velocity-builder' ),
		),
		'base64' => array(
			'label'  => __( 'Imágenes base64 incrustadas', 'velocity-builder' ),
			'status' => $base64['available'] ? velocita_performance_base64_status( $base64['count'] ) : 'na',
			'value'  => $base64['available']
				? sprintf(
					/* translators: %d: number of pages. */
					_n( '%d página', '%d páginas', (int) $base64['count'], 'velocity-builder' ),
					(int) $base64['count']
				)
				: $unavailable,
			'limit'  => sprintf(
				/* translators: %s: size budget. */
				__( 'sin archivos > %s', 'velocity-builder' ),
				velocita_performance_format_bytes( $budgets['base64_max'] )
			),
			'detail' => __( 'JSON con data:image y más del presupuesto', 'velocity-builder' ),
		),
	);

	$statuses = array();
	foreach ( $checks as $check ) {
		if ( 'na' !== $check['status'] ) {
			$statuses[] = $check['status'];
		}
	}

	return array(
		'budgets' => $budgets,
		'css'     => $css,
		'pages'   => $pages,
		'base64'  => $base64,
		'assets'  => $assets,
		'checks'  => $checks,
		'overall' => velocita_performance_overall_status( $statuses ),
	);
}

/**
 * Peor estado de una lista de estados.
 *
 * @param array $statuses Estados pass|warn|fail.
 * @return string
 */
function velocita_performance_overall_status( array $statuses ) {
	$overall = 'pass';
	foreach ( $statuses as $status ) {
		if ( 'fail' === $status ) {
			return 'fail';
		}
		if ( 'warn' === $status ) {
			$overall = 'warn';
		}
	}
	return $overall;
}

/** Registra Velocity > Rendimiento. */
function velocita_builder_performance_menu() {
	add_submenu_page(
		'velocity-builder',
		__( 'Velocity Builder - Rendimiento', 'velocity-builder' ),
		__( 'Rendimiento', 'velocity-builder' ),
		velocita_performance_capability(),
		'velocity-performance',
		'velocita_builder_render_performance_page'
	);
}

add_action( 'admin_menu', 'velocita_builder_performance_menu', 21 );

/**
 * La hoja visual se encola por hook suffix en `includes/editor/app.php`. Para
 * esta pantalla nueva se encola aqui sin duplicar el handle si ya lo hizo el
 * editor.
 */
function velocita_builder_performance_admin_assets( $hook ) {
	if ( 'velocity-builder_page_velocity-performance' !== $hook ) {
		return;
	}
	if ( wp_style_is( 'velocita-admin-ui', 'enqueued' ) ) {
		return;
	}

	$css_path = velocita_performance_plugin_dir() . 'assets/admin-ui.css';
	if ( ! file_exists( $css_path ) ) {
		return;
	}

	wp_enqueue_style(
		'velocita-admin-ui',
		VELOCITY_BUILDER_URL . 'assets/admin-ui.css',
		array(),
		filemtime( $css_path )
	);
}

add_action( 'admin_enqueue_scripts', 'velocita_builder_performance_admin_assets', 21 );

/** Pantalla Velocity > Rendimiento. */
function velocita_builder_render_performance_page() {
	if ( ! current_user_can( velocita_performance_capability() ) ) {
		return;
	}

	$data    = velocita_performance_collect();
	$pages   = $data['pages'];
	$assets  = $data['assets'];
	$css     = $data['css'];
	$overall = $data['overall'];
	$largest = velocita_performance_largest_pages( 10 );
	?>
	<main class="velocita-admin">
		<div class="vb-page-header">
			<span class="vb-eyebrow"><?php esc_html_e( 'Velocity Builder', 'velocity-builder' ); ?></span>
			<h1><?php esc_html_e( 'Rendimiento', 'velocity-builder' ); ?></h1>
			<p class="vb-page-desc">
				<?php esc_html_e( 'Core Web Vitals y presupuesto de assets. Medición local de archivos y base de datos; no se hacen peticiones HTTP externas.', 'velocity-builder' ); ?>
			</p>
			<p>
				<span class="vb-badge <?php echo esc_attr( velocita_performance_status_class( $overall ) ); ?>">
					<?php
					/* translators: %s: overall status label. */
					echo esc_html( sprintf( __( 'Estado general: %s', 'velocity-builder' ), velocita_performance_status_label( $overall ) ) );
					?>
				</span>
			</p>
		</div>

		<div class="vb-card">
			<div class="vb-stats vb-perf-stats">
				<div class="vb-stat">
					<span class="vb-num"><?php echo esc_html( $css['available'] ? velocita_performance_format_bytes( $css['total'] ) : __( 'No disponible', 'velocity-builder' ) ); ?></span>
					<span class="vb-lbl"><?php esc_html_e( 'CSS generado', 'velocity-builder' ); ?></span>
				</div>
				<div class="vb-stat">
					<span class="vb-num"><?php echo esc_html( $pages['available'] ? (string) (int) $pages['total'] : __( 'No disponible', 'velocity-builder' ) ); ?></span>
					<span class="vb-lbl"><?php esc_html_e( 'Páginas con JSON', 'velocity-builder' ); ?></span>
				</div>
				<div class="vb-stat">
					<span class="vb-num"><?php echo esc_html( $pages['available'] ? velocita_performance_format_bytes( $pages['avg'] ) : __( 'No disponible', 'velocity-builder' ) ); ?></span>
					<span class="vb-lbl"><?php esc_html_e( 'JSON medio', 'velocity-builder' ); ?></span>
				</div>
				<div class="vb-stat">
					<span class="vb-num"><?php echo esc_html( $pages['available'] ? velocita_performance_format_bytes( $pages['max'] ) : __( 'No disponible', 'velocity-builder' ) ); ?></span>
					<span class="vb-lbl"><?php esc_html_e( 'JSON máximo', 'velocity-builder' ); ?></span>
				</div>
				<div class="vb-stat">
					<span class="vb-num"><?php echo esc_html( $assets['entry_js']['available'] ? velocita_performance_format_bytes( $assets['entry_js']['bytes'] ) : __( 'No disponible', 'velocity-builder' ) ); ?></span>
					<span class="vb-lbl"><?php esc_html_e( 'Entry JS', 'velocity-builder' ); ?></span>
				</div>
				<div class="vb-stat">
					<span class="vb-num"><?php echo esc_html( ! empty( $assets['chunks']['available'] ) ? velocita_performance_format_bytes( $assets['chunks']['max'] ) : __( 'No disponible', 'velocity-builder' ) ); ?></span>
					<span class="vb-lbl"><?php esc_html_e( 'Mayor chunk', 'velocity-builder' ); ?></span>
				</div>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-performance" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Presupuesto', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'PASS por debajo del 90 % del límite, WARN hasta el límite y FAIL si se supera.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<ul class="vb-perf-checks">
					<?php foreach ( $data['checks'] as $check ) : ?>
						<li class="vb-perf-check">
							<span class="vb-perf-check-main">
								<span class="vb-perf-check-label"><?php echo esc_html( $check['label'] ); ?></span>
								<span class="vb-perf-check-detail"><?php echo esc_html( $check['detail'] ); ?></span>
							</span>
							<span class="vb-perf-check-metrics">
								<span class="vb-perf-check-value"><?php echo esc_html( $check['value'] ); ?></span>
								<span class="vb-perf-check-limit"><?php echo esc_html( $check['limit'] ); ?></span>
							</span>
							<span class="vb-badge <?php echo esc_attr( velocita_performance_status_class( $check['status'] ) ); ?>">
								<?php echo esc_html( velocita_performance_status_label( $check['status'] ) ); ?>
							</span>
						</li>
					<?php endforeach; ?>
				</ul>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-media-code" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Assets del editor', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'Tamaño de los archivos de dist-wp. El CSS del frontend se sirve por página desde uploads.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<div class="vb-table-wrap">
					<table class="widefat striped">
						<caption class="screen-reader-text"><?php esc_html_e( 'Tamaño de los assets del editor', 'velocity-builder' ); ?></caption>
						<thead>
							<tr>
								<th scope="col"><?php esc_html_e( 'Archivo', 'velocity-builder' ); ?></th>
								<th scope="col"><?php esc_html_e( 'Tamaño', 'velocity-builder' ); ?></th>
								<th scope="col"><?php esc_html_e( 'Estado', 'velocity-builder' ); ?></th>
							</tr>
						</thead>
						<tbody>
							<tr>
								<td><code>dist-wp/velocity-builder.js</code></td>
								<td class="vb-mono"><?php echo esc_html( $assets['entry_js']['available'] ? velocita_performance_format_bytes( $assets['entry_js']['bytes'] ) : __( 'No disponible', 'velocity-builder' ) ); ?></td>
								<td><span class="vb-badge <?php echo esc_attr( velocita_performance_status_class( $data['checks']['entry_js']['status'] ) ); ?>"><?php echo esc_html( velocita_performance_status_label( $data['checks']['entry_js']['status'] ) ); ?></span></td>
							</tr>
							<tr>
								<td><code>dist-wp/velocity-builder.css</code></td>
								<td class="vb-mono"><?php echo esc_html( $assets['css']['available'] ? velocita_performance_format_bytes( $assets['css']['bytes'] ) : __( 'No disponible', 'velocity-builder' ) ); ?></td>
								<td><span class="vb-badge is-neutral"><?php esc_html_e( 'Informativo', 'velocity-builder' ); ?></span></td>
							</tr>
							<tr>
								<td><code>dist-wp/chunks/</code></td>
								<td class="vb-mono">
									<?php
									if ( ! empty( $assets['chunks']['available'] ) ) {
										echo esc_html( sprintf(
											/* translators: 1: largest chunk size, 2: number of chunks, 3: total size. */
											__( 'Mayor %1$s · %2$d archivos · %3$s', 'velocity-builder' ),
											velocita_performance_format_bytes( $assets['chunks']['max'] ),
											(int) $assets['chunks']['count'],
											velocita_performance_format_bytes( $assets['chunks']['total'] )
										) );
									} else {
										esc_html_e( 'No disponible', 'velocity-builder' );
									}
									?>
								</td>
								<td><span class="vb-badge <?php echo esc_attr( velocita_performance_status_class( $data['checks']['app_chunk']['status'] ) ); ?>"><?php echo esc_html( velocita_performance_status_label( $data['checks']['app_chunk']['status'] ) ); ?></span></td>
							</tr>
						</tbody>
					</table>
				</div>
				<p class="vb-help">
					<?php
					if ( $css['available'] ) {
						echo esc_html( sprintf(
							/* translators: 1: CSS file count, 2: uploads CSS total size. */
							__( 'uploads/velocita/css: %1$d archivos, %2$s en total.', 'velocity-builder' ),
							(int) $css['count'],
							velocita_performance_format_bytes( $css['total'] )
						) );
					} else {
						esc_html_e( 'uploads/velocita/css no está disponible en este sitio.', 'velocity-builder' );
					}
					?>
				</p>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-list-view" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Mayores páginas por JSON', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'El contenido del editor se guarda en _velocita_elements_json. Un JSON desmedido ralentiza el editor, no el frontend.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<?php if ( empty( $largest ) ) : ?>
					<p class="vb-muted"><?php esc_html_e( 'No hay páginas con JSON del editor.', 'velocity-builder' ); ?></p>
				<?php else : ?>
					<div class="vb-table-wrap">
						<table class="widefat striped">
							<caption class="screen-reader-text"><?php esc_html_e( 'Mayores páginas por tamaño del JSON', 'velocity-builder' ); ?></caption>
							<thead>
								<tr>
									<th scope="col"><?php esc_html_e( 'Página', 'velocity-builder' ); ?></th>
									<th scope="col"><?php esc_html_e( 'Tipo', 'velocity-builder' ); ?></th>
									<th scope="col"><?php esc_html_e( 'JSON', 'velocity-builder' ); ?></th>
								</tr>
							</thead>
							<tbody>
								<?php foreach ( $largest as $row ) : ?>
									<?php
									$post_id   = isset( $row['ID'] ) ? (int) $row['ID'] : 0;
									$edit_link = $post_id > 0 ? get_edit_post_link( $post_id, 'raw' ) : '';
									$title     = isset( $row['post_title'] ) && '' !== (string) $row['post_title']
										? (string) $row['post_title']
										: __( '(sin título)', 'velocity-builder' );
									?>
									<tr>
										<td>
											<?php if ( $edit_link ) : ?>
												<a href="<?php echo esc_url( $edit_link ); ?>"><?php echo esc_html( $title ); ?></a>
											<?php else : ?>
												<?php echo esc_html( $title ); ?>
											<?php endif; ?>
										</td>
										<td><?php echo esc_html( isset( $row['post_type'] ) ? (string) $row['post_type'] : '' ); ?></td>
										<td class="vb-mono"><?php echo esc_html( velocita_performance_format_bytes( isset( $row['bytes'] ) ? (int) $row['bytes'] : 0 ) ); ?></td>
									</tr>
								<?php endforeach; ?>
							</tbody>
						</table>
					</div>
				<?php endif; ?>
			</div>
		</div>

		<div class="vb-card">
			<div class="vb-card-header">
				<span class="vb-card-icon dashicons dashicons-editor-help" aria-hidden="true"></span>
				<div class="vb-card-heading">
					<h2><?php esc_html_e( 'Core Web Vitals', 'velocity-builder' ); ?></h2>
					<p><?php esc_html_e( 'LCP, INP y CLS se miden en el navegador del visitante. Velocity genera HTML y CSS en el servidor, así que el CSS ligero es lo que más influye en el LCP.', 'velocity-builder' ); ?></p>
				</div>
			</div>
			<div class="vb-card-body">
				<p>
					<a class="vb-btn" href="https://web.dev/articles/vitals/" target="_blank" rel="noopener noreferrer">
						<?php esc_html_e( 'Documentación de Core Web Vitals', 'velocity-builder' ); ?>
					</a>
				</p>
				<p class="vb-help">
					<?php esc_html_e( 'Las métricas de esta pantalla son presupuestos del plugin, no una auditoría Lighthouse. Para el dato real de campo usa Search Console o CrUX.', 'velocity-builder' ); ?>
				</p>
			</div>
		</div>
	</main>
	<?php
}
