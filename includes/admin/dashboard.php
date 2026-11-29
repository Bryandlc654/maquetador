<?php
/**
 * Velocita Builder - admin/dashboard
 *
 * Pagina de inicio de Velocita Builder en el admin.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function velocita_builder_add_dashboard_page() {
	add_submenu_page(
		'velocita-builder',
		__( 'Velocita Builder - Inicio', 'velocita-builder' ),
		__( 'Inicio', 'velocita-builder' ),
		'edit_posts',
		'velocita-home',
		'velocita_builder_render_home'
	);
}

add_action( 'admin_menu', 'velocita_builder_add_dashboard_page', 20 );

function velocita_builder_render_home() {
	$total_pages = count( get_posts( array( 'post_type' => array( 'page', 'post' ), 'posts_per_page' => -1, 'meta_key' => '_velocita_elements_json', 'post_status' => 'any' ) ) );
	$widget_count = isset( $GLOBALS['velocita_widget_registry'] ) && is_array( $GLOBALS['velocita_widget_registry'] )
		? count( $GLOBALS['velocita_widget_registry'] )
		: 0;
	?>
	<main id="velocita-dashboard" class="velocita-admin">
		<div class="vb-card">
			<div class="vb-hero">
				<h1>Velocita Builder</h1>
				<p>El constructor visual de páginas más rápido para WordPress. Diseña páginas impresionantes sin sacrificar el rendimiento. Cero JavaScript en el frontend, 100 % Core Web Vitals.</p>
				<div><span class="vb-badge"><?php echo esc_html( $total_pages ); ?> páginas</span><span class="vb-badge"><?php echo esc_html( $widget_count ); ?> widgets</span><span class="vb-badge">0 KB JS frontend</span></div>
			</div>
			<div class="vb-stats">
				<div class="vb-stat"><span class="vb-num"><?php echo esc_html( $widget_count ); ?></span><span class="vb-lbl">Widgets</span></div>
				<div class="vb-stat"><span class="vb-num"><?php echo esc_html( $total_pages ); ?></span><span class="vb-lbl">Páginas Velocita</span></div>
				<div class="vb-stat"><span class="vb-num">0 KB</span><span class="vb-lbl">JS en el frontend</span></div>
			</div>
		</div>
		<div class="vb-card"><div class="vb-section">
			<h2>Cómo funciona</h2>
			<div class="vb-benefits">
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">1</span><h3>Arrastra y suelta</h3><p>Selecciona cualquier widget del panel izquierdo y arrástralo al canvas.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">2</span><h3>Personaliza al detalle</h3><p>98 propiedades de estilo: colores, tipografía, espaciado, bordes, sombras, transform, animaciones.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon" aria-hidden="true">3</span><h3>Publica y listo</h3><p>Velocita genera HTML y CSS puro. Tus visitantes ven una página instantánea sin JavaScript.</p></div>
			</div>
			<div class="vb-cta"><a class="vb-btn vb-btn-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=velocita-builder' ) ); ?>">Abrir el Editor</a></div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Biblioteca de widgets</h2>
			<p class="vb-muted"><?php echo esc_html( $widget_count ); ?> widgets de estructura, texto, medios, dinámicos, formularios, navegación, tema, WooCommerce y popups. Activa o desactiva lo que necesites desde el Gestor de elementos.</p>
			<div class="vb-cta"><a class="vb-btn" href="<?php echo esc_url( admin_url( 'admin.php?page=velocita-builder' ) ); ?>">Gestionar widgets</a></div>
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
		<div class="vb-card"><div class="vb-cta"><a class="vb-btn vb-btn-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=velocita-builder&velocita_fullscreen=1' ) ); ?>">Abrir Editor (Pantalla Completa)</a></div></div>
	</main>
	<?php
}
