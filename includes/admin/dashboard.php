<?php
/**
 * Velocita Builder - dashboard
 *
 * Modulo extraido de velocita-builder.php. No editar el bootstrap para
 * cambios de logica: cada seccion vive aqui.
 */

/* ==========================================================================
   VELOCITA DASHBOARD HOME PAGE
   ========================================================================== */

function velocita_builder_add_dashboard_page() {
	add_submenu_page(
		'velocita-builder',
		'Velocita Builder � Inicio',
		'Inicio',
		'edit_posts',
		'velocita-home',
		'velocita_builder_render_home'
	);
}
add_action( 'admin_menu', 'velocita_builder_add_dashboard_page', 20 );


function velocita_builder_render_home() {
	$total_pages = count( get_posts( array( 'post_type' => array( 'page', 'post' ), 'posts_per_page' => -1, 'meta_key' => '_velocita_elements_json', 'post_status' => 'any' ) ) );
	?>
	<style>
		#velocita-dashboard * { box-sizing:border-box; }
		#velocita-dashboard { max-width:1100px; margin:20px 20px 0 0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; color:#1e293b; }
		#velocita-dashboard .vb-card { background:#fff; border-radius:16px; box-shadow:0 1px 3px rgba(0,0,0,0.08); overflow:hidden; margin-bottom:24px; border:1px solid #e2e8f0; }
		#velocita-dashboard .vb-hero { background:linear-gradient(135deg,#0f172a,#1e1b4b,#312e81); padding:48px 40px; color:#fff; position:relative; }
		#velocita-dashboard .vb-hero h1 { font-size:28px; font-weight:800; margin:0 0 8px 0; color:#fff; }
		#velocita-dashboard .vb-hero p { font-size:15px; opacity:0.8; margin:0 0 20px 0; max-width:700px; line-height:1.6; }
		#velocita-dashboard .vb-badge { display:inline-block; background:rgba(16,185,129,0.2); color:#34d399; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:600; margin:4px 8px 4px 0; }
		#velocita-dashboard .vb-stats { display:grid; grid-template-columns:repeat(3,1fr); }
		#velocita-dashboard .vb-stat { padding:28px 20px; text-align:center; border-right:1px solid #f1f5f9; }
		#velocita-dashboard .vb-stat:last-child { border-right:none; }
		#velocita-dashboard .vb-stat .vb-num { font-size:32px; font-weight:900; color:#0f172a; display:block; }
		#velocita-dashboard .vb-stat .vb-lbl { font-size:11px; color:#64748b; margin-top:4px; text-transform:uppercase; letter-spacing:0.05em; }
		#velocita-dashboard .vb-section { padding:32px 40px; }
		#velocita-dashboard .vb-section h2 { font-size:18px; font-weight:700; color:#0f172a; margin:0 0 16px 0; padding:0; }
		#velocita-dashboard .vb-grid-4 { display:grid; grid-template-columns:repeat(auto-fill,minmax(130px,1fr)); gap:8px; }
		#velocita-dashboard .vb-widget-item { background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px 10px; text-align:center; font-size:11px; font-weight:600; color:#334155; }
		#velocita-dashboard .vb-widget-item:hover { border-color:#818cf8; background:#eef2ff; }
		#velocita-dashboard .vb-group-label { font-size:11px; font-weight:700; color:#6366f1; text-transform:uppercase; letter-spacing:0.05em; margin:16px 0 6px 0; display:block; }
		#velocita-dashboard .vb-group-label:first-child { margin-top:0; }
		#velocita-dashboard .vb-benefits { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:12px; }
		#velocita-dashboard .vb-benefit { background:#f8fafc; border-radius:12px; padding:24px; border:1px solid #e2e8f0; }
		#velocita-dashboard .vb-benefit .vb-b-icon { font-size:28px; margin-bottom:8px; display:block; }
		#velocita-dashboard .vb-benefit h3 { font-size:14px; font-weight:700; margin:0 0 6px 0; color:#0f172a; }
		#velocita-dashboard .vb-benefit p { font-size:12px; color:#64748b; margin:0; line-height:1.6; }
		#velocita-dashboard .vb-kbd-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:8px; }
		#velocita-dashboard .vb-kbd-item { background:#f8fafc; padding:10px 14px; border-radius:8px; font-size:13px; color:#475569; }
		#velocita-dashboard .vb-kbd-item kbd { background:#e2e8f0; padding:2px 8px; border-radius:4px; font-size:11px; font-weight:700; color:#0f172a; border:1px solid #cbd5e1; margin-right:8px; }
		#velocita-dashboard .vb-cta { text-align:center; padding:24px; }
		#velocita-dashboard .vb-btn { display:inline-block; padding:12px 32px; background:#6366f1; color:#fff !important; border-radius:8px; text-decoration:none; font-size:14px; font-weight:600; border:none; cursor:pointer; }
		#velocita-dashboard .vb-btn:hover { background:#4f46e5; color:#fff !important; }
		@media (max-width:782px){ #velocita-dashboard .vb-stats{grid-template-columns:1fr} #velocita-dashboard .vb-stat{border-right:none;border-bottom:1px solid #f1f5f9} #velocita-dashboard .vb-stat:last-child{border-bottom:none} #velocita-dashboard .vb-hero{padding:32px 24px} #velocita-dashboard .vb-section{padding:24px 20px} }
	</style>
	<div id="velocita-dashboard">
		<div class="vb-card">
			<div class="vb-hero">
				<h1>Velocita Builder</h1>
				<p>El constructor visual de paginas mas rapido para WordPress. Disena paginas impresionantes sin sacrificar el rendimiento. Zero JavaScript en el frontend, 100% Core Web Vitals.</p>
				<div><span class="vb-badge">' . esc_html( $total_pages ) . ' paginas</span><span class="vb-badge">47 widgets</span><span class="vb-badge">0 KB JS frontend</span></div>
			</div>
			<div class="vb-stats">
				<div class="vb-stat"><span class="vb-num">47</span><span class="vb-lbl">Widgets</span></div>
				<div class="vb-stat"><span class="vb-num">' . esc_html( $total_pages ) . '</span><span class="vb-lbl">Paginas Velocita</span></div>
				<div class="vb-stat"><span class="vb-num">0 KB</span><span class="vb-lbl">JS en Frontend</span></div>
			</div>
		</div>
		<div class="vb-card"><div class="vb-section">
			<h2>Como funciona</h2>
			<div class="vb-benefits">
				<div class="vb-benefit"><span class="vb-b-icon">1</span><h3>Arrastra y suelta</h3><p>Selecciona cualquier widget del panel izquierdo y arrastralo al canvas.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">2</span><h3>Personaliza al detalle</h3><p>98 propiedades de estilo: colores, tipografia, espaciado, bordes, sombras, transform, animaciones.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">3</span><h3>Publica y listo</h3><p>Velocita genera HTML y CSS puro. Tus visitantes ven una pagina instantanea sin JavaScript.</p></div>
			</div>
			<div class="vb-cta"><a class="vb-btn" href="' . admin_url( 'admin.php?page=velocita-builder' ) . '">Abrir el Editor</a></div>
		</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Widgets incluidos (47)</h2>';
	$groups = array(
		'Estructura'  => array('Seccion','Carrusel','Separador','Espaciador','Menu Anchor'),
		'Texto'       => array('Encabezado','Parrafo','Icono+Texto','Acordeon','Pestanas','CTA'),
		'Medios'      => array('Boton','Imagen','Slider','Video','Audio','Galeria','Logo','Flip Box'),
		'Dinamicos'   => array('Estadistica','Contador','Progreso','Rating','Countdown','Testimonio','Precios','Equipo','Blog','HTML'),
		'Utilidades'  => array('Alerta','Redes Sociales','Compartir','Google Maps'),
		'Formularios' => array('Formulario','Login','Newsletter','Busqueda','Tabla'),
		'Navegacion'  => array('Breadcrumbs','Scroll Top','WhatsApp','Cita'),
		'WooCommerce' => array('Product Grid','Add to Cart'),
		'Popups'      => array('Popup Modal'),
	);
	foreach ( $groups as $group => $widgets ) {
		echo '<span class="vb-group-label">' . esc_html( $group ) . '</span><div class="vb-grid-4">';
		foreach ( $widgets as $w ) { echo '<div class="vb-widget-item">' . esc_html( $w ) . '</div>'; }
		echo '</div>';
	}
	echo '</div></div>
		<div class="vb-card"><div class="vb-section">
			<h2>Beneficios clave</h2>
			<div class="vb-benefits">
				<div class="vb-benefit"><span class="vb-b-icon">&#9889;</span><h3>Rendimiento extremo</h3><p>Zero JavaScript en frontend. HTML y CSS puro generado en el servidor.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#127912;</span><h3>98 propiedades</h3><p>Control total: colores, tipografia, espaciado, filtros, animaciones.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128241;</span><h3>Responsive nativo</h3><p>Breakpoints individuales por dispositivo.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128260;</span><h3>Undo/Redo</h3><p>50 niveles de historial. Ctrl+Z deshacer, Ctrl+Y rehacer.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128268;</span><h3>API de extension</h3><p>Hooks y filtros para plugins externos.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128722;</span><h3>WooCommerce</h3><p>Widgets de producto, add to cart, precios.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#128203;</span><h3>Forms avanzados</h3><p>Webhooks, email, Mailchimp, multi-step.</p></div>
				<div class="vb-benefit"><span class="vb-b-icon">&#127916;</span><h3>Motion effects</h3><p>Sticky, parallax, animaciones scroll.</p></div>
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
		<div class="vb-card"><div class="vb-cta"><a class="vb-btn" href="' . admin_url( 'admin.php?page=velocita-builder&velocita_fullscreen=1' ) . '">Abrir Editor (Pantalla Completa)</a></div></div>
	</div>
	<?php
}




