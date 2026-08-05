import { registerWidget } from "../utils/widgetRegistry";
import { ElementType } from "../types";

export function initWidgetRegistry() {
  // Estructura
  registerWidget({ type: ElementType.SECTION, label: "Seccion", desc: "Contenedor flexible", group: "Estructura", icon: "LayoutGrid", defaultContent: {} });
  registerWidget({ type: ElementType.CAROUSEL, label: "Carrusel", desc: "Slider con diapositivas", group: "Estructura", icon: "LayoutTemplate", defaultContent: {} });
  registerWidget({ type: ElementType.DIVIDER, label: "Separador", desc: "Linea divisoria", group: "Estructura", icon: "Minus", defaultContent: {} });
  registerWidget({ type: ElementType.SPACER, label: "Espaciador", desc: "Espacio vertical", group: "Estructura", icon: "MoveVertical", defaultContent: {} });
  registerWidget({ type: ElementType.MENU_ANCHOR, label: "Menu Anchor", desc: "Ancla de navegacion", group: "Estructura", icon: "Anchor", defaultContent: {} });
  // Texto
  registerWidget({ type: ElementType.HEADING, label: "Encabezado", desc: "Titulo H1-H6", group: "Texto", icon: "Type", defaultContent: { text: "Encabezado" } });
  registerWidget({ type: ElementType.PARAGRAPH, label: "Parrafo", desc: "Bloque de texto", group: "Texto", icon: "Type", defaultContent: { text: "Texto de ejemplo." } });
  registerWidget({ type: ElementType.ICON_BOX, label: "Icono + Texto", desc: "Icono con titulo", group: "Texto", icon: "Box", defaultContent: {} });
  registerWidget({ type: ElementType.ACCORDION, label: "Acordeon", desc: "FAQ plegable", group: "Texto", icon: "ChevronDown", defaultContent: {} });
  registerWidget({ type: ElementType.TABS, label: "Pestanas", desc: "Contenido por tabs", group: "Texto", icon: "LayoutList", defaultContent: {} });
  registerWidget({ type: ElementType.CTA, label: "Call to Action", desc: "Llamado a la accion", group: "Texto", icon: "Megaphone", defaultContent: {} });
  // Medios
  registerWidget({ type: ElementType.BUTTON, label: "Boton", desc: "Enlace accionable", group: "Medios", icon: "Link2", defaultContent: { label: "Boton" } });
  registerWidget({ type: ElementType.IMAGE, label: "Imagen", desc: "Imagen lazy loading", group: "Medios", icon: "Image", defaultContent: {} });
  registerWidget({ type: ElementType.IMAGE_SLIDER, label: "Slider Imagenes", desc: "Carrusel de imagenes", group: "Medios", icon: "SlidersHorizontal", defaultContent: {} });
  registerWidget({ type: ElementType.VIDEO, label: "Video", desc: "Reproductor HTML5", group: "Medios", icon: "Video", defaultContent: {} });
  registerWidget({ type: ElementType.AUDIO, label: "Audio", desc: "Reproductor de audio", group: "Medios", icon: "Music", defaultContent: {} });
  registerWidget({ type: ElementType.GALLERY, label: "Galeria", desc: "Cuadricula de imagenes", group: "Medios", icon: "Images", defaultContent: {} });
  registerWidget({ type: ElementType.SITE_LOGO, label: "Site Logo", desc: "Logo del sitio", group: "Medios", icon: "Image", defaultContent: {} });
  registerWidget({ type: ElementType.FLIP_BOX, label: "Flip Box", desc: "Efecto hover 3D", group: "Medios", icon: "Rotate3D", defaultContent: {} });
  // Dinamicos
  registerWidget({ type: ElementType.STAT_CARD, label: "Estadistica", desc: "Metrica destacada", group: "Dinamicos", icon: "BarChart3", defaultContent: { statValue: "100" } });
  registerWidget({ type: ElementType.COUNTER, label: "Contador", desc: "Contador numerico", group: "Dinamicos", icon: "Hash", defaultContent: { statValue: "1500" } });
  registerWidget({ type: ElementType.PROGRESS_BAR, label: "Barra Progreso", desc: "Porcentaje", group: "Dinamicos", icon: "Activity", defaultContent: { statValue: "75" } });
  registerWidget({ type: ElementType.STAR_RATING, label: "Rating", desc: "Estrellas valoracion", group: "Dinamicos", icon: "Star", defaultContent: { statValue: "5" } });
  registerWidget({ type: ElementType.COUNTDOWN, label: "Cuenta Regresiva", desc: "Countdown", group: "Dinamicos", icon: "Clock", defaultContent: {} });
  registerWidget({ type: ElementType.TESTIMONIAL, label: "Testimonio", desc: "Cita de cliente", group: "Dinamicos", icon: "MessageCircle", defaultContent: {} });
  registerWidget({ type: ElementType.PRICE_TABLE, label: "Tabla de Precios", desc: "Plan con precio", group: "Dinamicos", icon: "DollarSign", defaultContent: {} });
  registerWidget({ type: ElementType.TEAM_MEMBER, label: "Miembro Equipo", desc: "Foto y cargo", group: "Dinamicos", icon: "User", defaultContent: {} });
  registerWidget({ type: ElementType.POST_LIST, label: "Lista de Posts", desc: "Listado dinamico", group: "Dinamicos", icon: "List", defaultContent: {} });
  registerWidget({ type: ElementType.HTML_BLOCK, label: "HTML", desc: "Bloque HTML personalizado", group: "Dinamicos", icon: "Code", defaultContent: {} });
  // Utilidades
  registerWidget({ type: ElementType.ALERT, label: "Alerta", desc: "Mensaje informativo", group: "Utilidades", icon: "AlertTriangle", defaultContent: {} });
  registerWidget({ type: ElementType.SOCIAL_ICONS, label: "Redes Sociales", desc: "Iconos sociales", group: "Utilidades", icon: "Share2", defaultContent: {} });
  registerWidget({ type: ElementType.SHARING_BUTTONS, label: "Compartir", desc: "Botones compartir", group: "Utilidades", icon: "Share2", defaultContent: {} });
  registerWidget({ type: ElementType.GOOGLE_MAPS, label: "Google Maps", desc: "Mapa embebido", group: "Utilidades", icon: "Map", defaultContent: {} });
  // Formularios
  registerWidget({ type: ElementType.FORM, label: "Formulario", desc: "Formulario contacto", group: "Formularios", icon: "Type", defaultContent: {} });
  registerWidget({ type: ElementType.LOGIN, label: "Login", desc: "Acceso", group: "Formularios", icon: "Type", defaultContent: {} });
  registerWidget({ type: ElementType.NEWSLETTER, label: "Newsletter", desc: "Suscripcion email", group: "Formularios", icon: "Type", defaultContent: {} });
  registerWidget({ type: ElementType.SEARCH, label: "Busqueda", desc: "Barra de busqueda", group: "Formularios", icon: "Type", defaultContent: {} });
  registerWidget({ type: ElementType.TABLE_WIDGET, label: "Tabla", desc: "Tabla de datos", group: "Formularios", icon: "List", defaultContent: {} });
  // Navegacion
  registerWidget({ type: ElementType.BREADCRUMBS, label: "Breadcrumbs", desc: "Ruta navegacion", group: "Navegacion", icon: "Type", defaultContent: {} });
  registerWidget({ type: ElementType.SCROLL_TOP, label: "Scroll Top", desc: "Boton volver arriba", group: "Navegacion", icon: "Type", defaultContent: {} });
  registerWidget({ type: ElementType.WHATSAPP, label: "WhatsApp", desc: "Boton flotante", group: "Navegacion", icon: "Link2", defaultContent: {} });
  registerWidget({ type: ElementType.BLOCKQUOTE, label: "Cita", desc: "Cita textual", group: "Navegacion", icon: "Type", defaultContent: {} });
  // WooCommerce
  registerWidget({ type: ElementType.WC_MINI_CART, label: "Carrito Flotante (Mini-Cart)", desc: "Panel desplegable de WooCommerce", group: "WooCommerce", icon: "ShoppingBag", defaultContent: { cartIcon: "shopping-bag", showBadge: true, showSubtotal: true, drawerPosition: "right", checkoutButtonText: "Finalizar Compra", cartButtonText: "Ver Carrito" } });
}
