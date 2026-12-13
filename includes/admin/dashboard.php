<?php
/**
 * Velocity Builder - admin/dashboard
 *
 * Pagina de inicio de Velocity Builder en el admin.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_add_dashboard_page() {
	add_submenu_page(
		'velocity-builder',
		__( 'Velocity Builder - Inicio', 'velocity-builder' ),
		__( 'Inicio', 'velocity-builder' ),
		'edit_posts',
		'velocity-home',
		'velocita_builder_render_home'
	);
}

add_action( 'admin_menu', 'velocita_builder_add_dashboard_page', 20 );

/**
 * Ordena el submenu de Velocity sin tocar slugs ni capacidades.
 */
function velocita_builder_reorder_admin_submenu() {
	global $submenu;
	if ( empty( $submenu['velocity-builder'] ) || ! is_array( $submenu['velocity-builder'] ) ) {
		return;
	}

	$order = array(
		'velocity-home',
		'velocity-performance',
		'velocity-form-submissions',
		'velocity-crm-settings',
		'velocity-site-settings',
		'velocity-roles',
		'velocity-breakpoints',
		'velocity-mcp',
		'velocity-license',
		'velocity-audit',
	);
	$known = array();
	$other = array();
	foreach ( $submenu['velocity-builder'] as $item ) {
		$slug = isset( $item[2] ) ? (string) $item[2] : '';
		// El menú principal duplica el editor en el primer submenú; el enlace
		// superior sigue disponible y así la lista respeta el orden acordado.
		if ( 'velocity-builder' === $slug ) {
			continue;
		}
		if ( in_array( $slug, $order, true ) ) {
			$known[ $slug ] = $item;
		} else {
			$other[] = $item;
		}
	}

	$sorted = array();
	foreach ( $order as $slug ) {
		if ( isset( $known[ $slug ] ) ) {
			$sorted[] = $known[ $slug ];
		}
	}
	$submenu['velocity-builder'] = array_merge( $sorted, $other );
}

add_action( 'admin_menu', 'velocita_builder_reorder_admin_submenu', 999 );

/**
 * Marca las pantallas de Velocity para ocultar solo el update-nag de WordPress.
 */
function velocita_builder_admin_body_class( $classes ) {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	$id     = $screen && isset( $screen->id ) ? (string) $screen->id : '';
	$page   = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
	if ( false !== strpos( $id, 'velocity' ) || 'velocity-forms' === $page || 'settings_page_velocity-forms' === $id ) {
		$classes .= ' velocita-admin-screen';
	}
	return $classes;
}

add_filter( 'admin_body_class', 'velocita_builder_admin_body_class' );

/**
 * Compatibilidad de bookmarks: redirige los slugs antiguos Velocita a los
 * nuevos Velocity sin tocar datos ni opciones.
 */
function velocita_builder_redirect_legacy_admin_slugs() {
	if ( ! is_admin() || wp_doing_ajax() ) {
		return;
	}
	$page = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
	if ( '' === $page ) {
		return;
	}
	$legacy_forms = ( 'velocita-forms' === $page );
	$map          = array(
		'velocita-builder'          => 'velocity-builder',
		'velocita-home'             => 'velocity-home',
		'velocita-form-submissions' => 'velocity-form-submissions',
		'velocita-crm-settings'     => 'velocity-crm-settings',
		'velocita-site-settings'    => 'velocity-site-settings',
		'velocita-roles'            => 'velocity-roles',
		'velocita-breakpoints'      => 'velocity-breakpoints',
		'velocita-mcp'              => 'velocity-mcp',
		'velocita-audit'            => 'velocity-audit',
	);
	if ( isset( $map[ $page ] ) ) {
		wp_safe_redirect( admin_url( 'admin.php?page=' . $map[ $page ] ) );
		exit;
	}
	if ( $legacy_forms ) {
		wp_safe_redirect( admin_url( 'options-general.php?page=velocity-forms' ) );
		exit;
	}
}
add_action( 'init', 'velocita_builder_redirect_legacy_admin_slugs', 1 );

function velocita_builder_render_home() {
	global $wpdb;
	// Recuento directo: evita cargar todas las paginas solo para contarlas.
	$total_pages = (int) $wpdb->get_var(
		$wpdb->prepare(
			"SELECT COUNT(DISTINCT p.ID) FROM {$wpdb->posts} p
			 INNER JOIN {$wpdb->postmeta} pm ON pm.post_id = p.ID AND pm.meta_key = %s
			 WHERE p.post_type IN ('page','post')
			   AND p.post_status NOT IN ('trash','auto-draft','inherit')",
			'_velocita_elements_json'
		)
	);
	$widget_count = isset( $GLOBALS['velocita_widget_registry'] ) && is_array( $GLOBALS['velocita_widget_registry'] )
		? count( $GLOBALS['velocita_widget_registry'] )
		: 0;
	?>
	<main id="velocita-dashboard" class="velocita-admin">
		<div class="vb-card">
			<div class="vb-hero">
				<h1>Velocity Builder</h1>
				<p>El constructor visual de páginas más rápido para WordPress. Diseña páginas impresionantes sin sacrificar el rendimiento. Cero JavaScript en el frontend, 100 % Core Web Vitals.</p>
				<div><span class="vb-badge"><?php echo esc_html( $total_pages ); ?> páginas</span><span class="vb-badge"><?php echo esc_html( $widget_count ); ?> widgets</span><span class="vb-badge">0 KB JS frontend</span></div>
			</div>
			<div class="vb-stats">
				<div class="vb-stat"><span class="vb-num"><?php echo esc_html( $widget_count ); ?></span><span class="vb-lbl">Widgets</span></div>
				<div class="vb-stat"><span class="vb-num"><?php echo esc_html( $total_pages ); ?></span><span class="vb-lbl">Páginas Velocity</span></div>
				<div class="vb-stat"><span class="vb-num">0 KB</span><span class="vb-lbl">JS en el frontend</span></div>
			</div>
			<div class="vb-cta"><a class="vb-btn" href="<?php echo esc_url( admin_url( 'admin.php?page=velocity-performance' ) ); ?>">Ver rendimiento y Core Web Vitals</a></div>
		</div>
		<?php
		$license_active     = function_exists( 'velocita_license_is_active' ) && velocita_license_is_active();
		$license_configured = function_exists( 'velocita_license_is_configured' ) && velocita_license_is_configured();
		$license_badge      = $license_active
			? array( 'is-success', __( 'Licencia activa', 'velocity-builder' ) )
			: ( $license_configured
				? array( 'is-warning', __( 'Licencia inactiva', 'velocity-builder' ) )
				: array( 'is-neutral', __( 'Sin configurar', 'velocity-builder' ) ) );
		?>
		<div class="vb-card"><div class="vb-section">
			<h2>Licencia y actualizaciones <span class="vb-badge <?php echo esc_attr( $license_badge[0] ); ?>"><?php echo esc_html( $license_badge[1] ); ?></span></h2>
			<p class="vb-muted">Consulta el estado de la licencia, la fecha de expiracion y las actualizaciones disponibles. La clave se muestra siempre enmascarada.</p>
			<div class="vb-cta"><a class="vb-btn" href="<?php echo esc_url( admin_url( 'admin.php?page=velocity-license' ) ); ?>">Gestionar licencia</a></div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Cómo funciona</h2>
			<div class="vb-benefits">
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">1</span><h3>Arrastra y suelta</h3><p>Selecciona cualquier widget del panel izquierdo y arrástralo al canvas.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">2</span><h3>Personaliza al detalle</h3><p>98 propiedades de estilo: colores, tipografía, espaciado, bordes, sombras, transform, animaciones.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">3</span><h3>Publica y listo</h3><p>Velocity genera HTML y CSS puro. Tus visitantes ven una página instantánea sin JavaScript.</p></div>
			</div>
			<div class="vb-cta"><a class="vb-btn vb-btn-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=velocity-builder' ) ); ?>">Abrir el Editor</a></div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Biblioteca de widgets</h2>
			<p class="vb-muted"><?php echo esc_html( $widget_count ); ?> widgets de estructura, texto, medios, dinámicos, formularios, navegación, tema, WooCommerce y popups. Activa o desactiva lo que necesites desde el Gestor de elementos.</p>
			<div class="vb-cta"><a class="vb-btn" href="<?php echo esc_url( admin_url( 'admin.php?page=velocity-builder' ) ); ?>">Gestionar widgets</a></div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Beneficios clave</h2>
			<div class="vb-benefits">
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#9889;</span><h3>Rendimiento extremo</h3><p>Cero JavaScript en el frontend. HTML y CSS puro generado en el servidor.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#127912;</span><h3>98 propiedades</h3><p>Control total: colores, tipografía, espaciado, filtros, animaciones.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#128241;</span><h3>Responsive nativo</h3><p>Breakpoints individuales por dispositivo.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#128260;</span><h3>Undo/Redo</h3><p>50 niveles de historial. Ctrl+Z deshacer, Ctrl+Y rehacer.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#128268;</span><h3>API de extensión</h3><p>Hooks y filtros para plugins externos.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#128722;</span><h3>WooCommerce</h3><p>Widgets de producto, add to cart, precios.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#128203;</span><h3>Formularios avanzados</h3><p>Webhooks, email, Mailchimp, multi-step.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">&#127916;</span><h3>Motion effects</h3><p>Sticky, parallax, animaciones scroll.</p></div>
			</div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Atajos de teclado</h2>
			<div class="vb-kbd-grid">
				<div class="vb-kbd-item"><kbd>Ctrl+Z</kbd> Deshacer</div>
				<div class="vb-kbd-item"><kbd>Ctrl+Y</kbd> Rehacer</div>
				<div class="vb-kbd-item"><kbd>Delete</kbd> Eliminar elemento</div>
				<div class="vb-kbd-item"><kbd>Esc</kbd> Deseleccionar</div>
				<div class="vb-kbd-item"><kbd>Ctrl+D</kbd> Duplicar elemento</div>
				<div class="vb-kbd-item"><kbd>Ctrl+Shift+C</kbd> Copiar estilos</div>
				<div class="vb-kbd-item"><kbd>Ctrl+Shift+V</kbd> Pegar estilos</div>
			</div>
		</div></div>
		<div class="vb-card"><div class="vb-cta"><a class="vb-btn vb-btn-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=velocity-builder&velocita_fullscreen=1' ) ); ?>">Abrir Editor (Pantalla Completa)</a></div></div>
	</main>
	<?php
}
