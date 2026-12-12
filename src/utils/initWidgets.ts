import { ComponentRegistry } from "../core/registry/ComponentRegistry";
import { ElementType } from "../types";

export function initWidgetRegistry(options: { woocommerce?: boolean } = {}) {
  // Default true para el script de catalogo MCP; el runtime pasa el flag real.
  const woocommerce = options.woocommerce !== false;
  // Basicos / texto
  ComponentRegistry.register({ type: ElementType.HEADING, name: "Titulo", label: "Titulo", desc: "Encabezado H1-H6", group: "Texto", icon: "Type", defaultContent: { text: "Titulo" } });
  ComponentRegistry.register({ type: ElementType.PARAGRAPH, name: "Parrafo", label: "Parrafo", desc: "Texto de parrafo", group: "Texto", icon: "Type", defaultContent: { text: "Texto de parrafo" } });
  ComponentRegistry.register({ type: ElementType.BLOCKQUOTE, name: "Cita", label: "Cita", desc: "Cita destacada", group: "Texto", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.BUTTON, name: "Boton", label: "Boton", desc: "Boton de accion", group: "Texto", icon: "Link2", defaultContent: {} });
  // Medios
  ComponentRegistry.register({ type: ElementType.IMAGE, name: "Imagen", label: "Imagen", desc: "Imagen con enlace", group: "Medios", icon: "Image", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.VIDEO, name: "Video", label: "Video", desc: "Video responsive", group: "Medios", icon: "Image", defaultContent: {} });
  // Estructura
  ComponentRegistry.register({ type: ElementType.SECTION, name: "Seccion", label: "Seccion", desc: "Contenedor flexible", group: "Estructura", icon: "LayoutGrid", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.CONTAINER, name: "Container", label: "Container", desc: "Flex/Grid puro", group: "Estructura", icon: "LayoutGrid", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.TEMPLATE, name: "Plantilla enlazada", label: "Plantilla enlazada", desc: "Template widget", group: "Estructura", icon: "LayoutTemplate", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.CAROUSEL, name: "Carrusel", label: "Carrusel", desc: "Slider con diapositivas", group: "Estructura", icon: "LayoutTemplate", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.DIVIDER, name: "Separador", label: "Separador", desc: "Linea divisoria", group: "Estructura", icon: "Minus", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.SPACER, name: "Espaciador", label: "Espaciador", desc: "Espacio vertical", group: "Estructura", icon: "MoveVertical", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.MENU_ANCHOR, name: "Menu Anchor", label: "Menu Anchor", desc: "Ancla de navegacion", group: "Estructura", icon: "Anchor", defaultContent: {} });
  // Texto
  ComponentRegistry.register({ type: ElementType.ICON_BOX, name: "Icono + Texto", label: "Icono + Texto", desc: "Icono con titulo", group: "Texto", icon: "Box", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.ACCORDION, name: "Acordeon", label: "Acordeon", desc: "FAQ plegable", group: "Texto", icon: "ChevronDown", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.TABS, name: "Pestanas", label: "Pestanas", desc: "Contenido por tabs", group: "Texto", icon: "LayoutList", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.CTA, name: "Call to Action", label: "Call to Action", desc: "Llamado a la accion", group: "Texto", icon: "Megaphone", defaultContent: {} });
  // Medios
  ComponentRegistry.register({ type: ElementType.IMAGE_SLIDER, name: "Slider Imagenes", label: "Slider Imagenes", desc: "Carrusel de imagenes", group: "Medios", icon: "SlidersHorizontal", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.AUDIO, name: "Audio", label: "Audio", desc: "Reproductor de audio", group: "Medios", icon: "Music", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.GALLERY, name: "Galeria", label: "Galeria", desc: "Cuadricula de imagenes", group: "Medios", icon: "Images", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.SITE_LOGO, name: "Site Logo", label: "Site Logo", desc: "Logo del sitio", group: "Medios", icon: "Image", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.FLIP_BOX, name: "Flip Box", label: "Flip Box", desc: "Efecto hover 3D", group: "Medios", icon: "Rotate3D", defaultContent: {} });
  // Dinamicos
  ComponentRegistry.register({ type: ElementType.STAT_CARD, name: "Estadistica", label: "Estadistica", desc: "Metrica destacada", group: "Dinamicos", icon: "BarChart3", defaultContent: { statValue: "100" } });
  ComponentRegistry.register({ type: ElementType.COUNTER, name: "Contador", label: "Contador", desc: "Contador numerico", group: "Dinamicos", icon: "Hash", defaultContent: { statValue: "1500" } });
  ComponentRegistry.register({ type: ElementType.PROGRESS_BAR, name: "Barra Progreso", label: "Barra Progreso", desc: "Porcentaje", group: "Dinamicos", icon: "Activity", defaultContent: { statValue: "75" } });
  ComponentRegistry.register({ type: ElementType.STAR_RATING, name: "Rating", label: "Rating", desc: "Estrellas valoracion", group: "Dinamicos", icon: "Star", defaultContent: { statValue: "5" } });
  ComponentRegistry.register({ type: ElementType.COUNTDOWN, name: "Cuenta Regresiva", label: "Cuenta Regresiva", desc: "Countdown", group: "Dinamicos", icon: "Clock", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.TESTIMONIAL, name: "Testimonio", label: "Testimonio", desc: "Cita de cliente", group: "Dinamicos", icon: "MessageCircle", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.PRICE_TABLE, name: "Tabla de Precios", label: "Tabla de Precios", desc: "Plan con precio", group: "Dinamicos", icon: "DollarSign", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.TEAM_MEMBER, name: "Miembro Equipo", label: "Miembro Equipo", desc: "Foto y cargo", group: "Dinamicos", icon: "User", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.POST_LIST, name: "Lista de Posts", label: "Lista de Posts", desc: "Listado dinamico", group: "Dinamicos", icon: "List", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.LOOP_GRID, name: "Loop Grid", label: "Loop Grid", desc: "Rejilla dinamica", group: "Dinamicos", icon: "LayoutGrid", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.HTML_BLOCK, name: "HTML", label: "HTML", desc: "Bloque HTML personalizado", group: "Dinamicos", icon: "Code", defaultContent: {} });
  // Utilidades
  ComponentRegistry.register({ type: ElementType.ALERT, name: "Alerta", label: "Alerta", desc: "Mensaje informativo", group: "Utilidades", icon: "AlertTriangle", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.SOCIAL_ICONS, name: "Redes Sociales", label: "Redes Sociales", desc: "Iconos sociales", group: "Utilidades", icon: "Share2", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.SHARING_BUTTONS, name: "Botones Compartir", label: "Botones Compartir", desc: "Compartir en redes", group: "Utilidades", icon: "Share2", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.GOOGLE_MAPS, name: "Google Maps", label: "Google Maps", desc: "Mapa interactivo", group: "Utilidades", icon: "ExternalLink", defaultContent: {} });
  // Navegación
  ComponentRegistry.register({ type: ElementType.MENU, name: "Menu", label: "Menu", desc: "Navegacion WordPress", group: "Navegacion", icon: "Menu", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.BREADCRUMBS, name: "Breadcrumbs", label: "Breadcrumbs", desc: "Ruta", group: "Navegacion", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.SCROLL_TOP, name: "ScrollTop", label: "ScrollTop", desc: "Arriba", group: "Navegacion", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.WHATSAPP, name: "WhatsApp", label: "WhatsApp", desc: "Chat", group: "Navegacion", icon: "Link2", defaultContent: {} });
  // Theme Builder
  ComponentRegistry.register({ type: ElementType.POST_TITLE, name: "Titulo de entrada", label: "Titulo", desc: "Titulo del post actual", group: "Tema", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.POST_CONTENT, name: "Contenido de entrada", label: "Contenido", desc: "Contenido del post", group: "Tema", icon: "FileText", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.POST_EXCERPT, name: "Extracto", label: "Extracto", desc: "Extracto del post", group: "Tema", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.POST_FEATURED_IMAGE, name: "Imagen destacada", label: "Imagen destacada", desc: "Thumbnail del post", group: "Tema", icon: "Image", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.POST_INFO, name: "Info de entrada", label: "Info", desc: "Fecha, autor y categorias", group: "Tema", icon: "Info", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.POST_COMMENTS, name: "Comentarios", label: "Comentarios", desc: "Comentarios del post", group: "Tema", icon: "MessageCircle", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.POST_NAVIGATION, name: "Navegacion de entradas", label: "Navegacion", desc: "Anterior / siguiente", group: "Tema", icon: "ArrowLeftRight", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.AUTHOR_BOX, name: "Autor", label: "Author Box", desc: "Biografia del autor", group: "Tema", icon: "User", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.ARCHIVE_POSTS, name: "Posts de archivo", label: "Archive Posts", desc: "Listado del archivo", group: "Tema", icon: "List", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.PORTFOLIO, name: "Portfolio", label: "Portfolio", desc: "Rejilla de proyectos", group: "Tema", icon: "LayoutGrid", defaultContent: {} });

  // Formularios
  ComponentRegistry.register({ type: ElementType.FORM, name: "Formulario", label: "Formulario", desc: "Formulario de contacto", group: "Formularios", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.LOGIN, name: "Login", label: "Login", desc: "Formulario de acceso", group: "Formularios", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.NEWSLETTER, name: "Newsletter", label: "Newsletter", desc: "Formulario de suscripcion", group: "Formularios", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.SEARCH, name: "Busqueda", label: "Busqueda", desc: "Buscador global", group: "Formularios", icon: "Type", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.TABLE_WIDGET, name: "Tabla", label: "Tabla", desc: "Datos tabulares", group: "Formularios", icon: "List", defaultContent: {} });
  // Popups
  ComponentRegistry.register({ type: ElementType.POPUP, name: "Popup", label: "Popup", desc: "Ventana emergente", group: "Popups", icon: "Layers", defaultContent: {} });
  
  // WooCommerce (solo si el plugin esta activo; `requires` lo expone al catalogo)
  if (woocommerce) {
    ComponentRegistry.register({ type: ElementType.PRODUCT_GRID, name: "Productos Grid", label: "Productos", desc: "Rejilla WC", group: "WooCommerce", icon: "LayoutGrid", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_TITLE, name: "Título Producto", label: "Título Producto", desc: "Titulo", group: "WooCommerce", icon: "Type", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_PRICE, name: "Precio Producto", label: "Precio Producto", desc: "Precio", group: "WooCommerce", icon: "Tag", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_RATING, name: "Rating Producto", label: "Rating Producto", desc: "Valoracion", group: "WooCommerce", icon: "Star", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_DESCRIPTION, name: "Descripción WC", label: "Descripción WC", desc: "Descripcion", group: "WooCommerce", icon: "Type", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_GALLERY, name: "Galería Producto", label: "Galería Producto", desc: "Imagenes", group: "WooCommerce", icon: "ImageIcon", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_ADD_TO_CART, name: "Form Add to Cart", label: "Form Add to Cart", desc: "Formulario de compra", group: "WooCommerce", icon: "ShoppingCart", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.ADD_TO_CART, name: "Botón Carrito", label: "Botón Carrito", desc: "Boton simple", group: "WooCommerce", icon: "ShoppingCart", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_META, name: "Meta Producto", label: "Meta Producto", desc: "SKU / Categorias", group: "WooCommerce", icon: "Tag", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_TABS, name: "Pestañas WC", label: "Pestañas WC", desc: "Pestanas", group: "WooCommerce", icon: "Layers", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_RELATED_PRODUCTS, name: "Relacionados", label: "Relacionados", desc: "Relacionados", group: "WooCommerce", icon: "ShoppingBag", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_BREADCRUMBS, name: "Breadcrumbs WC", label: "Breadcrumbs WC", desc: "Ruta", group: "WooCommerce", icon: "Type", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_CART_PAGE, name: "Página Carrito", label: "Página Carrito", desc: "Cart Page", group: "WooCommerce", icon: "ShoppingCart", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_CHECKOUT_PAGE, name: "Página Checkout", label: "Página Checkout", desc: "Pago Page", group: "WooCommerce", icon: "CreditCard", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_MINI_CART, name: "Carrito Flotante", label: "Carrito Flotante", desc: "Mini-Cart Drawer", group: "WooCommerce", icon: "ShoppingBag", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_NOTICES, name: "Avisos Woo", label: "Avisos Woo", desc: "Notices de WooCommerce", group: "WooCommerce", icon: "Zap", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_ACCOUNT_PAGE, name: "Mi Cuenta", label: "Mi Cuenta", desc: "Área de cliente", group: "WooCommerce", icon: "ShoppingBag", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_STOCK, name: "Stock Producto", label: "Stock Producto", desc: "Disponibilidad y unidades", group: "WooCommerce", icon: "Hash", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_ADDITIONAL_INFO, name: "Información Adicional", label: "Información Adicional", desc: "Atributos del producto", group: "WooCommerce", icon: "List", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PURCHASE_SUMMARY, name: "Resumen de Compra", label: "Resumen de Compra", desc: "Totales de carrito o checkout", group: "WooCommerce", icon: "CreditCard", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_MENU_CART, name: "Carrito de Menú", label: "Carrito de Menú", desc: "Icono de carrito para navegación", group: "WooCommerce", icon: "ShoppingCart", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_PRODUCT_CATEGORIES, name: "Categorías de Producto", label: "Categorías de Producto", desc: "Listado de categorías WC", group: "WooCommerce", icon: "LayoutGrid", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_CROSS_SELLS, name: "Cross-sells", label: "Cross-sells", desc: "Productos complementarios", group: "WooCommerce", icon: "ShoppingBag", requires: "woocommerce", defaultContent: {} });
    ComponentRegistry.register({ type: ElementType.WC_UPSELLS, name: "Upsells", label: "Upsells", desc: "Productos recomendados", group: "WooCommerce", icon: "ShoppingBag", requires: "woocommerce", defaultContent: {} });
  }

  // Etapa 2D: widgets nativos
  ComponentRegistry.register({ type: ElementType.ICON_LIST, name: "Lista de iconos", label: "Lista de iconos", desc: "Lista con icono y texto", group: "Texto", icon: "List", defaultContent: { items: [
    { icon: "check", text: "Primer beneficio destacado" },
    { icon: "check", text: "Segundo beneficio destacado" },
    { icon: "check", text: "Tercer beneficio destacado" },
  ] } });
  ComponentRegistry.register({ type: ElementType.IMAGE_BOX, name: "Image Box", label: "Image Box", desc: "Imagen, título y descripción", group: "Medios", icon: "Image", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.ANIMATED_HEADLINE, name: "Titular animado", label: "Titular animado", desc: "Texto con resaltado animado", group: "Texto", icon: "Sparkles", defaultContent: {} });
  ComponentRegistry.register({ type: ElementType.TABLE_OF_CONTENTS, name: "Tabla de contenidos", label: "Tabla de contenidos", desc: "Anclas con jerarquía simple", group: "Utilidades", icon: "List", defaultContent: { items: [
    { text: "Introducción", linkUrl: "#introduccion", level: 1 },
    { text: "Primera sección", linkUrl: "#primera-seccion", level: 2 },
    { text: "Segunda sección", linkUrl: "#segunda-seccion", level: 2 },
  ] } });
  ComponentRegistry.register({ type: ElementType.SHORTCODE, name: "Shortcode", label: "Shortcode", desc: "Shortcode de WordPress (requiere permiso code)", group: "Utilidades", icon: "Code", requires: "code", defaultContent: {} });

  // P1-19: catalogo ampliado
  ComponentRegistry.register({
    type: ElementType.TESTIMONIAL_CAROUSEL,
    name: "Carrusel de testimonios",
    label: "Carrusel de testimonios",
    desc: "Testimonios con estrellas y navegacion",
    group: "Dinamicos",
    icon: "MessageCircle",
    defaultContent: {
      autoplay: false,
      showDots: true,
      items: [
        { text: "Excelente servicio, transformo completamente nuestro sitio web.", author: "Maria Garcia", role: "CEO, Estudio Norte", rating: 5, imageUrl: "" },
        { text: "La velocidad de carga mejoro desde el primer dia.", author: "Carlos Ruiz", role: "Fundador, Cafe Central", rating: 5, imageUrl: "" },
        { text: "El editor es claro y el soporte respondio muy rapido.", author: "Ana Torres", role: "Marketing, Tienda Lunar", rating: 4, imageUrl: "" },
      ],
    },
  });
  ComponentRegistry.register({
    type: ElementType.PROGRESS_TRACKER,
    name: "Pasos de progreso",
    label: "Pasos de progreso",
    desc: "Progreso por pasos con estado activo",
    group: "Dinamicos",
    icon: "Activity",
    defaultContent: {
      activeStep: 2,
      orientation: "horizontal",
      steps: [
        { label: "Descubre", description: "Explora el catalogo" },
        { label: "Configura", description: "Elige las opciones" },
        { label: "Publica", description: "Lanza tu sitio" },
      ],
    },
  });
  ComponentRegistry.register({
    type: ElementType.SITEMAP,
    name: "Mapa del sitio",
    label: "Mapa del sitio",
    desc: "Lista jerarquica de paginas y entradas",
    group: "Navegacion",
    icon: "List",
    defaultContent: { postType: "page", showPosts: false, orderBy: "title", depth: 0 },
  });
  ComponentRegistry.register({
    type: ElementType.SITE_TITLE,
    name: "Titulo del sitio",
    label: "Titulo del sitio",
    desc: "Nombre del sitio con enlace opcional",
    group: "Texto",
    icon: "Type",
    defaultContent: { level: "h2", linkHome: true },
  });
  ComponentRegistry.register({
    type: ElementType.PRICE_LIST,
    name: "Lista de precios",
    label: "Lista de precios",
    desc: "Menu o servicios con precio y etiqueta",
    group: "Dinamicos",
    icon: "ReceiptText",
    defaultContent: {
      showDividers: true,
      items: [
        { name: "Cafe de especialidad", description: "Grano de origen, tueste medio", price: "$4.50", badge: "Popular" },
        { name: "Prensa francesa", description: "Para dos personas", price: "$6.00", badge: "" },
        { name: "Postre del dia", description: "Consulta disponibilidad", price: "$5.50", badge: "" },
      ],
    },
  });
  ComponentRegistry.register({
    type: ElementType.HOTSPOT,
    name: "Imagen con hotspots",
    label: "Imagen con hotspots",
    desc: "Puntos interactivos sobre una imagen",
    group: "Medios",
    icon: "MapPin",
    defaultContent: {
      imageUrl: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=1200&q=80",
      imageAlt: "Espacio de trabajo",
      items: [
        { x: 25, y: 30, label: "Wi-Fi", text: "Red de alta velocidad incluida." },
        { x: 60, y: 45, label: "Cafeteria", text: "Bebidas y snacks durante todo el dia." },
        { x: 75, y: 70, label: "Terraza", text: "Zona exterior para reuniones informales." },
      ],
    },
  });
  ComponentRegistry.register({
    type: ElementType.SOUNDCLOUD,
    name: "SoundCloud",
    label: "SoundCloud",
    desc: "Reproductor embed de SoundCloud",
    group: "Medios",
    icon: "Music",
    defaultContent: { url: "", height: 166, color: "" },
  });
}
