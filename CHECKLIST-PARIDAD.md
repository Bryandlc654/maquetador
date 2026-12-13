==============================================================================
CHECKLIST DE PARIDAD CON ELEMENTOR — VELOCITY BUILDER
==============================================================================
Fecha: 22/11/2026
Referencia: Elementor Pro + Editor V4 (Atomic)
Uso: marcar [ ] al terminar, [~] si está en curso, [x] si ya existe.

Leyenda:
  [ ] Pendiente
  [~] Parcial / en curso
  [x] Hecho / existente

Nota: muchas funciones de esta lista en Elementor son Pro. Se comparan porque el
objetivo declarado es "ser como Elementor", no solo como el plugin gratuito.
Ver también: PRINCIPIOS-DESARROLLO.md y `npm run verify`.
==============================================================================


==============================================================================
0. PRINCIPIOS QUE NO SE DEBEN ROMPER
==============================================================================
Estado: cubiertos por `npm run verify` (16 comprobaciones) y documentados en
PRINCIPIOS-DESARROLLO.md.

[x] Mantener frontend SSR sin React (0 KB de JS base).
    -> El bundle del editor solo se encola en admin.
[x] La interactividad nueva debe resolverse con CSS o JS vanilla mínimo.
    -> form/loop/mini-cart/motion solo se cargan si el widget existe.
[x] El CSS debe generarse una sola vez por página y cachearse.
    -> post-{id}.css + filemtime; capa base compartida.
[x] No introducir estilos inline duplicados cuando existan clases/variables.
    -> CSS vars opt-in (off por defecto); clases globales quedan en P0-04.
[x] Todo endpoint nuevo: nonce + capability + sanitización.
    -> 15 handlers AJAX verificados; load-more público con nonce.
[x] Toda función nueva debe funcionar en editor y en frontend PHP.
    -> check automático de paridad: 60 widgets en ambos lados.
[x] Toda función nueva debe respetar responsive, undo/redo y revisiones.
    -> checks de responsiveOverrides, captureRedo y hooks de revisión.
[x] No romper el flujo actual de WordPress (row action / guardado / autosave).
    -> checks de row action, save_page, autosave y REST.

Ventaja actual a conservar:
[x] Render PHP O(n), CSS estático cacheado, JSON limpio.
[x] 93 widgets registrados.
[x] Contenedores Flex/Grid anidables.
[x] Breakpoints configurables.
[x] Undo/redo, autosave y revisiones.
[x] Build de producción + ZIP instalable.


==============================================================================
1. BASE YA EXISTENTE (NO REHACER)
==============================================================================
[x] Canvas visual con drag & drop y anidamiento.
[x] Contenedores Section/Container con Flexbox y Grid.
    -> Container: caja/ancho completo, gap fila+columna, wrap, justify-items,
       alinear contenido, fondo con overlay, align-self/orden y responsive
       propio (el layout movil se aplica al wrapper interior en frontend).
[x] Responsive con overrides tablet/mobile y breakpoints.
[x] 93 widgets disponibles en la paleta.
[x] Inspector con pestañas Contenido / Estilo / Avanzado.
[x] Undo/redo (corregido en QA).
[x] Autosave y revisiones de WordPress.
[x] Estructura/Navigator básico.
[x] Atajos de teclado, duplicar, borrar, copiar/pegar estilos.
[x] Theme Builder básico: header, footer, single, archive, 404, single_product,
    shop, cart, checkout.
[x] Popups básicos: load, exit, scroll, inactivity, click; frecuencia; auto-close.
[x] Formularios básicos: email, webhook, Mailchimp, ConvertKit, ActiveCampaign, Brevo.
[x] Dynamic Tags (16 campos post/site/ACF/Woo).
[x] Loop Grid básico con query, columnas y paginación.
[x] 15 widgets WooCommerce.
[x] CSS/ID/clase personalizada por elemento.
[x] IA: solo placeholder visual (no funcional).
[x] Plugin API JS + hooks PHP.


==============================================================================
2. P0 — BLOQUEADORES PARA COMPETIR CON ELEMENTOR
==============================================================================

[x] P0-01 PAGE SETTINGS
    Estado: implementado (modal, pagesStore, save AJAX, meta, layout frontend,
    ocultar titulo, imagen destacada y plantilla de pagina).
    Alcance:
    - Título de página editable.
    - Slug editable.
    - Estado publish/draft.
    - Layout: default / canvas / full-width.
    - Ocultar título del tema.
    - Imagen destacada.
    - Plantilla de página asignada.
    Criterio de aceptación:
    - Se guarda en post_meta y se aplica en frontend.
    - Se puede editar antes de publicar y al reabrir la página.
    Técnico:
    - src/App.tsx, Header.tsx, pagesStore, velocity-builder.php (save + meta).
    Depende de: P0-02.

[x] P0-02 GESTIÓN DE PÁGINAS DESDE EL EDITOR
    Estado: implementado (modal de páginas con búsqueda/filtros, crear,
    seleccionar, duplicar y papelera; endpoints list/duplicate; URL sync).
    Alcance:
    - Crear página nueva.
    - Selector/buscador de páginas.
    - Abrir página existente sin salir al listado de WP.
    - Duplicar y enviar a papelera.
    - Indicador de página activa y estado.
    Criterio de aceptación:
    - Se puede crear una página con título/slug y publicarla.
    - Al cambiar de página se carga su árbol y su CSS correctamente.
    Técnico:
    - pagesStore, Header o panel lateral, endpoint de listado/creación.

[x] P0-03 DESIGN SYSTEM V1: COLORES, FUENTES Y THEME STYLE
    Estado: implementado (themeStore estructurado con paleta, fuentes, spacing,
    radios y sombras; GlobalDesignPanel con 5 pestañas; ColorPicker/FontSelector
    con tokens globales; Theme Style body/H1-H6/enlaces/botones; Site Settings
    logo/favicon/ancho; :root emitido una sola vez en editor y frontend;
    auto-guardado AJAX con nonce + capability + sanitizado).
    Alcance:
    - Paleta global editable.
    - Tipografías globales editables.
    - Tokens globales: colores, spacing, radios, sombras.
    - Theme Style: estilos base de H1-H6, body, enlaces, botones.
    - Site Settings: logo, favicon, ancho de contenido global.
    - Aplicación real en editor y en CSS generado.
    Criterio de aceptación:
    - Cambiar un color global actualiza todos los elementos que lo usan.
    - El CSS generado emite variables :root una sola vez.
    - El editor muestra el cambio sin recargar.
    Técnico:
    - themeStore, GlobalDesignPanel, ColorPicker, FontSelector,
      styleBuilder.ts, CSSGenerator.ts, velocity-builder.php.
    Depende de: P0-04.

[x] P0-04 CLASES GLOBALES + CLASS MANAGER
    Estado: implementado (classesStore con CRUD/duplicar/renombrar/prioridad y
    auto-guardado AJAX; ClassManagerModal; asignación múltiple desde el
    inspector; clase local por elemento con captura de estilos; estados
    normal/hover/active y variantes tablet/móvil; CSS emitido una sola vez por
    clase en editor y frontend; prioridad local > clase local > clase global).
    Alcance:
    - Crear, renombrar, duplicar y borrar clases.
    - Asignar varias clases a un elemento.
    - Jerarquía/prioridad de clases.
    - Clase "local" por elemento.
    - Estados por clase (normal/hover/active).
    - Class Manager visual.
    Criterio de aceptación:
    - Dos elementos con la misma clase comparten estilos.
    - Editar la clase actualiza ambos.
    - El CSS se emite una vez por clase, no por elemento.
    Técnico:
    - types.ts (ElementStyle.classes), nuevo stores/classesStore,
      inspector, styleBuilder, CSSGenerator, PHP CSS generator.
    Depende de: P0-03.

[x] P0-05 VARIABLES + VARIABLES MANAGER
    Estado: implementado (variablesStore con color/tipografia/espaciado/radio/
    sombra; VariablesManagerModal con crear, editar, duplicar, borrar y
    import/export JSON; VariableApplier en estilos y clases; ColorPicker y
    FontSelector listan variables; :root unico con --vb-* en editor y en PHP).
    Alcance:
    - Variables de color, tipografía, spacing, radio, sombra.
    - Usar variables dentro de clases y estilos.
    - Variables Manager: crear, editar, duplicar, borrar.
    - Import/export de variables (puede ir a P2).
    Criterio de aceptación:
    - Cambiar una variable actualiza todo lo que la referencia.
    - El CSS generado usa var(--vb-...) y :root.
    Técnico:
    - themeStore o nuevo variablesStore, controles de estilo,
      CSSGenerator, PHP CSS generator.
    Depende de: P0-03.

[x] P0-06 COMPONENTS + GLOBAL WIDGETS COMPLETOS
    Estado: implementado (CPT velocita_component; crear desde selección,
    insertar desde manager y barra lateral, edición con banner y guardado
    sincronizado, overrides por instancia de texto/estilos, slots recursivos,
    desvincular; widgets globales listados, insertables, resueltos en frontend
    y sincronizados con "Actualizar global"; CSS de componente una vez por
    página + CSS de overrides por instancia).
    Alcance:
    - Crear componente desde selección.
    - Insertar componente en cualquier página.
    - Instancias sincronizadas.
    - Overrides por instancia (texto, estilos, slots).
    - Desvincular instancia.
    - Global Widgets: listar, insertar y sincronizar.
    Criterio de aceptación:
    - Editar el componente actualiza todas las instancias.
    - Una instancia puede sobrescribir sin romper el vínculo.
    Técnico:
    - CPT velocita_global_widget ya existe; falta UI de inserción y sync.
    - Nuevo CPT/almacén para componentes y render PHP recursivo.

[x] P0-07 WIDGET DE MENÚ / NAVEGACIÓN
    Estado: implementado (widget Menu con wp_nav_menu + selector de menú y
    ubicación del tema; submenús desplegables y mega menu por columnas;
    hamburguesa y off-canvas con overlay; breakpoint configurable; CSS/JS
    vanilla delegado; preview funcional en editor; disponible en páginas y
    plantillas del Theme Builder).
    Alcance:
    - Widget Menu que use wp_nav_menu.
    - Menú responsive (hamburguesa).
    - Submenús.
    - Mega menu.
    - Off-canvas menu.
    - Selector de menú de WordPress.
    Criterio de aceptación:
    - Se elige un menú existente y se renderiza en frontend.
    - Funciona en header del Theme Builder y en cualquier página.
    Técnico:
    - Nuevo widget en src/components/widgets, initWidgets, Canvas.tsx,
      velocity-builder.php (wp_nav_menu + CSS/JS vanilla).
    Prioridad: crítica para Theme Builder.

[x] P0-08 FORM BUILDER V1
    Estado: implementado (editor de campos con 11 tipos, etiqueta, placeholder,
    obligatorio, columnas y pasos; multi-step real con validación por paso;
    submissions en tabla propia de WordPress con panel admin; honeypot, rate
    limit y reCAPTCHA v3 si hay claves; email de confirmación; acciones email,
    webhook, CRM, redirect y popup; JS vanilla y renderer PHP).
    Alcance:
    - Editor de campos: texto, email, teléfono, textarea, select, radio,
      checkbox, fecha, número, archivo, hidden.
    - Etiqueta, placeholder, obligatorio, columnas.
    - Multi-step real.
    - Submissions guardadas en WordPress.
    - reCAPTCHA v3 / honeypot / rate limit.
    - Email de confirmación al usuario.
    - Acciones post-envío: email, webhook, CRM, redirect, popup.
    Criterio de aceptación:
    - El usuario puede construir un formulario sin tocar código.
    - Cada envío queda registrado y visible en admin.
    - El formulario funciona con la configuración mínima.
    Técnico:
    - FormWidgets.tsx, ContentTab, velocity-builder.php form renderer,
      CPT/tabla de submissions, handler AJAX.
    Depende de: nada.

[x] P0-09 INTERACTIVIDAD REAL DE WIDGETS
    Estado: implementado (accordion, tabs, carousel e image slider con
    controles y dots; countdown en tiempo real; counter animado; flip box 3D
    en hover/focus; editor y frontend con el mismo comportamiento; JS vanilla
    assets/interactions.js cargado condicionalmente y CSS para flip/acordeón).
    Alcance:
    - Accordion abre/cierra.
    - Tabs cambia contenido.
    - Carousel desliza.
    - Image Slider funciona.
    - Countdown cuenta.
    - Counter anima.
    - Flip Box funciona en hover.
    - Toggle/Read More si se añaden.
    Criterio de aceptación:
    - Cada widget se comporta igual en el editor y en el frontend.
    - Sin React en frontend.
    - Si usa JS, debe ser vanilla y cargarse solo cuando el widget exista.
    Técnico:
    - Canvas.tsx (preview), renderers PHP, nuevo assets/interactions.js
      o CSS puro cuando sea posible.

[x] P0-10 BIBLIOTECA DE PLANTILLAS / KITS
    Estado: implementado (guardar página/sección/elemento con categoría y
    etiquetas; biblioteca con búsqueda, filtros, vista previa e insertar copia;
    Template widget enlazado que se actualiza al editar la original; edición de
    plantilla con banner y guardado; export/import de plantilla JSON; export e
    import de kit completo con páginas, plantillas, componentes, clases,
    variables y Design System, con remapeo de IDs).
    Alcance:
    - Guardar plantilla de página completa, sección y elemento.
    - Insertar plantilla enlazada (Template widget).
    - Categorías/etiquetas.
    - Import/export de plantilla.
    - Import/export de kit completo (página + templates + estilos).
    - Vista previa antes de insertar.
    Criterio de aceptación:
    - Exportar un kit y reimportarlo en otra instalación reproduce el diseño.
    - Las plantillas enlazadas se actualizan al editar la original.
    Técnico:
    - SavedTemplatesPanel, CPT velocita_layout, endpoints save/list/delete,
      nuevo export/import JSON/ZIP, Template widget.

[x] P0-11 SITE SETTINGS
    Estado: implementado (pantalla única en editor y en admin con logo, favicon,
    ancho de contenido, tipografía base, colores base, breakpoints y CSS global;
    el CSS global se inyecta al final de la capa base en editor y frontend; los
    breakpoints se sincronizan con la opción existente y regeneran el CSS).
    Alcance:
    - Logo y favicon.
    - Ancho de contenido global.
    - Tipografía base.
    - Colores base.
    - Breakpoints (ya existe, integrarlo aquí).
    - CSS global.
    Criterio de aceptación:
    - Una sola pantalla de ajustes alimenta el CSS global del sitio.
    Técnico:
    - Nueva settings page PHP + store/UI.
    Puede fusionarse con P0-03.


==============================================================================
3. P1 — PARIDAD FUNCIONAL CON ELEMENTOR PRO
==============================================================================

[x] P1-01 THEME BUILDER COMPLETO
    Estado: implementado (tipo search; condiciones por post type/taxonomía y
    búsqueda; override que combina header/footer con single/archive/search;
    widgets Post Title, Content, Excerpt, Featured Image, Post Info, Comments,
    Post Navigation, Author Box, Archive Posts y Portfolio; preview por tipo de
    contenido; Theme Style aplicado en plantillas).
    Alcance:
    - Search results template.
    - Archivos por post type/taxonomía.
    - Widgets de post: Title, Content, Excerpt, Featured Image, Post Info,
      Comments, Post Navigation, Author Box, Archive Posts, Portfolio.
    - Theme Style (H1-H6, body, links, buttons).
    - Previsualización por tipo de contenido.
    Criterio de aceptación:
    - Se puede construir un single y un archive completos sin usar HTML.
    Técnico:
    - velocity-builder.php: override_template, match_rule, nuevos widgets.
    Depende de: P0-07, P0-03.

[x] P1-02 LOOP BUILDER MADURO
    Estado: implementado (CPT velocita_loop_item editable; selección de Loop
    Item base y alternativo por posición/cada N; filtros de taxonomía en
    frontend con override del término del archivo; Load More AJAX con filtros,
    plantillas y offset de índice; Loop Carousel con scroll y flechas; query
    por ACF/custom fields (key, valor, comparación, tipo); empty state con texto
    o plantilla. QA PHP 28 asserts + editor navegador).
    Alcance:
    - Loop Item template independiente.
    - Template alternativo por posición.
    - Filtros de taxonomía en frontend.
    - Load More AJAX.
    - Loop Carousel.
    - Query por ACF/custom fields.
    - Empty state configurable.
    Criterio de aceptación:
    - Se puede hacer un archivo de blog/categoría con filtros y paginación.
    Técnico:
    - QueryBuilderPanel, loop_grid renderer PHP, CPT loop item,
      AJAX load_more ya existente.

[x] P1-03 POPUP BUILDER AVANZADO
    Estado: implementado (targeting por URL exacta/contiene/no contiene,
    dispositivo, usuario logueado, referrer y UTM; 6 posiciones: centro, top
    bar, bottom bar, slide-in, full screen y fly-in; programación por fechas;
    triggers load, scroll, exit, click e inactividad; frecuencia siempre,
    sesión, cada N días o N impresiones; CSS/JS condicional en frontend; CPT
    velocita_popup editable desde el builder y persistencia de configuración
    al publicar).
    Alcance:
    - Reglas por URL, dispositivo, usuario logueado, referrer, UTM.
    - Posiciones: centro, top bar, bottom bar, slide-in, full screen, fly-in.
    - Programación por fechas.
    - Triggers adicionales: click, inactividad, scroll, exit.
    - Frecuencia avanzada.
    Criterio de aceptación:
    - Un popup puede targetear una URL y un dispositivo concretos.
    Técnico:
    - PopupTriggersModal, CPT velocita_popup, inject_popups PHP.

[x] P1-04 FINDER
    Estado: implementado (buscador global con Ctrl/Cmd+K y botón en la
    cabecera; registro de comandos con búsqueda ponderada y navegación por
    teclado; páginas, entradas, plantillas guardadas, widgets, ajustes y
    acciones; Enter abre/inserta el resultado y Escape cierra).
    Alcance:
    - Buscador global (Ctrl/Cmd+K).
    - Buscar páginas, posts, plantillas, widgets, ajustes.
    - Navegar y abrir resultados.
    Criterio de aceptación:
    - Ctrl+K abre el buscador y permite saltar a una página o ajuste.
    Técnico:
    - Nuevo componente Finder + registro de comandos.

[x] P1-05 MULTISELECCIÓN + COPIAR/PEGAR ELEMENTOS
    Estado: implementado (Ctrl/Shift+click con selección múltiple; mover,
    duplicar y eliminar en bloque; copiar/pegar elementos completos con
    memoria interna y portapapeles; copia entre páginas; indicadores de
    selección en Canvas y Navigator; atajos Ctrl/Cmd+C/V, Ctrl/Cmd+A,
    Ctrl/Cmd+D, Alt+↑/↓ y Supr).
    Alcance:
    - Ctrl/Shift+click para multiseleccionar.
    - Mover/borrar/duplicar en bloque.
    - Copiar/pegar elementos (no solo estilos).
    - Copiar entre páginas.
    - Navigator con indicadores.
    Criterio de aceptación:
    - Se pueden seleccionar 2+ elementos y borrarlos/moverlos juntos.
    Técnico:
    - selectionStore, Canvas.tsx, ClipboardEngine (ya existe sin UI), App.tsx.

[x] P1-06 EDITOR DE TEXTO RICO
    Estado: implementado (edición inline con barra de formato en Canvas;
    negrita, cursiva, subrayado, enlaces, listas y alineación; pegado
    saneado; modo texto/HTML en inspector; `sanitizeRichText` con allowlist;
    render PHP con `vb-rich-text` y `velocita_builder_kses`; listas y enlaces
    con estilos equivalentes en editor y frontend).
    Alcance:
    - Editor visual/texto para párrafos y text editor.
    - Negrita, cursiva, enlaces, listas, alineación.
    - Edición inline mejorada.
    Criterio de aceptación:
    - El contenido se guarda sanetizado y se ve igual en frontend.
    Técnico:
    - Canvas.tsx, sanitize.ts, renderer PHP.

[x] P1-07 CUSTOM FONTS + CUSTOM ICONS
    Estado: implementado (subida de woff2/woff/ttf/otf con firma válida y
    límite de tamaño; familias con múltiples pesos/estilos; `@font-face` en
    editor y frontend; opción automática en FontSelector; subida y saneado de
    SVG personalizados; selector de iconos en Icono + Texto; render PHP de
    iconos e inyección de fuentes en el CSS global).
    Alcance:
    - Subir fuentes propias (woff/woff2/ttf).
    - Gestionar familias, pesos y estilos.
    - Subir iconos SVG personalizados.
    - Selector de iconos en widgets.
    Criterio de aceptación:
    - Una fuente subida aparece en el selector y se sirve en frontend.
    Técnico:
    - Settings PHP, FontSelector, ColorPicker/icon picker, CSS @font-face.

[x] P1-08 CUSTOM ATTRIBUTES + CÓDIGO GLOBAL
    Estado: implementado (atributos data-*/aria-* por elemento con validación y
    render en canvas y PHP; CSS global; JS global en head y body; CSS y JS por
    página; saneado y límites de tamaño; guardado global con edit_theme_options
    y código por página con edit_post).
    Alcance:
    - Atributos personalizados por elemento (data-*, aria-*).
    - CSS global.
    - JS global en head/body.
    - Código por página.
    Criterio de aceptación:
    - Los atributos se renderizan en frontend.
    - El código global solo lo edita quien tiene capability.
    Técnico:
    - AdvancedTab, types.ts, renderers PHP, settings page.

[x] P1-09 ELEMENT STATES
    Estado: implementado (pestañas Normal, Hover, Active, Focus, Visited y
    Checked por elemento y por clase global/local; focus con :focus,
    :focus-visible y :focus-within más controles internos; visited en enlaces;
    checked en inputs; preview inmediato en el canvas al elegir el estado; CSS
    emitido en frontend para elementos y clases).
    Alcance:
    - Normal, hover, active, focus, visited, checked.
    - Editor de estados por clase y por elemento.
    - Preview en canvas.
    Criterio de aceptación:
    - Se puede definir focus en un botón y se aplica en frontend.
    Técnico:
    - StyleTab, styleBuilder, PHP CSS generator.
    Depende de: P0-04.

[x] P1-10 INTERACTIONS ENGINE
    Estado: implementado (inspector Acciones por elemento; disparadores click,
    hover y entrada en pantalla por scroll; acciones abrir popup, scroll a
    elemento, mostrar/ocultar/alternar visibilidad, añadir/quitar/alternar
    clase y reproducir animación; guardado JSON saneado; motor JS vanilla
    delegado y compatible con popups/contenido dinámico).
    Alcance:
    - Acciones al click/hover/scroll.
    - Mostrar/ocultar elementos.
    - Abrir popup, scroll a ancla, cambiar clase, reproducir animación.
    - Sin código para el usuario.
    Criterio de aceptación:
    - Se puede configurar "click en botón -> abrir popup" desde UI.
    Técnico:
    - Nuevo inspector de interacciones, JSON de interacciones,
      JS vanilla en frontend.

[x] P1-11 MOTION EFFECTS COMPLETO
    Estado: implementado (efectos de scroll vertical/horizontal, rotación,
    escala, desenfoque y transparencia; parallax vertical/horizontal con
    intensidad; sticky con offset y desactivación responsive; 3D tilt y mouse
    track; scroll snap por contenedor o punto de anclaje; animaciones de
    entrada load/viewport; motor assets/motion.js con rAF, IntersectionObserver,
    soporte de prefers-reduced-motion y desactivación en móvil por defecto).
    Alcance:
    - Scroll effects: vertical/horizontal, rotate, scale, blur, transparency.
    - Mouse effects: 3D tilt, mouse track.
    - Sticky y parallax completos.
    - Scroll snap.
    Criterio de aceptación:
    - Los efectos se ven en frontend y no rompen responsive.
    Técnico:
    - motion scripts PHP, AdvancedTab.

[x] P1-12 PAGE TRANSITIONS
    Estado: implementado (transiciones de entrada y salida configurables desde
    Site Settings; estilos fundido, deslizar, escalar, desenfoque y barrido;
    duración global; intercepción de enlaces internos con animación de salida
    antes de navegar; animación de entrada antes del primer pintado; respeto de
    prefers-reduced-motion; CSS y JS global condicional).
    Alcance:
    - Animación de entrada/salida entre páginas.
    - Configuración global.
    Criterio de aceptación:
    - Se activa desde Site Settings y funciona en frontend.
    Técnico:
    - CSS/JS global + settings.

[x] P1-13 WOOCOMMERCE COMPLETO
    Estado: implementado (widgets de notices, mi cuenta, stock, información
    adicional, resumen de compra, carrito de menú, categorías de producto,
    cross-sells y upsells; product grid con loop real de archivos de producto;
    plantillas Theme Builder para single product, shop, cart, checkout y
    account; resolver de dynamic tags Woo para producto, carrito, tienda y
    cuenta; fragmentos AJAX para carrito de menú).
    Alcance:
    - Notices.
    - My Account.
    - Stock.
    - Additional information.
    - Purchase summary.
    - Menu cart.
    - Product categories.
    - Cross-sells/upsells.
    - Dynamic tags Woo completos.
    Criterio de aceptación:
    - Single product, archive, cart, checkout y account editables al 100%.
    Técnico:
    - Widgets TSX + renderers PHP + templates.

[x] P1-14 ROLE MANAGER
    Estado: implementado (matriz de permisos por rol en WordPress; acceso al
    builder, diseño global, opciones avanzadas, código, plantillas/componentes,
    export e import; UI condicional en header, inspector, ajustes y Finder;
    enforcement en servidor para diseño, código, clases, variables, componentes,
    plantillas, importación y restauración; página Roles y permisos solo para
    administradores).
    Alcance:
    - Permisos por rol para editar builder.
    - Ocultar opciones avanzadas.
    - Restringir export/import/código.
    Criterio de aceptación:
    - Un editor no puede acceder a código global ni a ajustes críticos.
    Técnico:
    - Settings PHP, capabilities, UI condicional.

[x] P1-15 MAINTENANCE / COMING SOON
    Estado: implementado (modo mantenimiento 503 y próximamente 200; página
    personalizada creada con el builder; configuración desde ajustes React y
    página PHP; exclusión de administradores; plantilla standalone con wp_head/
    wp_footer, CSS generado, fuentes/iconos, page code y scripts de interacción/
    motion cuando la página los necesita).
    Alcance:
    - Modo mantenimiento.
    - Modo coming soon.
    - Página personalizada con el builder.
    - Excluir admins.
    Criterio de aceptación:
    - Se activa desde ajustes y los visitantes ven la página configurada.
    Técnico:
    - template_redirect + settings + template.

[x] P1-16 LANDING PAGES
    Estado: verificado (canvas, full-width, hide title, permisos, Theme Builder)
    con tests/wp/landing.php (23/0) en WordPress de pruebas.
    Alcance:
    - Layout sin header/footer.
    - Modo canvas/full-width por página.
    - Opción de ocultar título.
    Criterio de aceptación:
    - Una landing se ve limpia, sin cromo del tema.
    Técnico:
    - Page Settings + template_include.

[x] P1-17 ELEMENT MANAGER
    Estado: 2A completa activar/desactivar widgets y categorías por sitio,
    ocultación por rol, supresión SSR, aviso de estructura y contador de uso.
    El toggle de categoría es masivo sobre los widgets actuales.
    Alcance:
    - Activar/desactivar widgets.
    - Activar/desactivar categorías.
    - Buscar widgets.
    Criterio de aceptación:
    - Un widget desactivado no aparece en la paleta ni se renderiza.
    Técnico:
    - Registry + settings store + PHP registry.

[x] P1-18 EXPORT/IMPORT DE DESIGN SYSTEM
    Estado: kit v1 con manifest/hash, preview, Mantener/Sobrescribir/Copia,
    rollback, permisos y tests/wp/design-kit.php (75/0).
    Alcance:
    - Exportar variables/clases.
    - Importarlas en otro sitio.
    - Sincronizar global elements.
    Criterio de aceptación:
    - Un design system se replica en otra instalación.
    Técnico:
    - JSON/ZIP + settings.
    Puede moverse a P2.

[x] P1-19 AMPLIAR CATÁLOGO DE WIDGETS
    Estado: 1.6 cierra el catálogo con 93 widgets (Price List, Hotspot,
    SoundCloud además de los de 1.4). Fuera de alcance documentado: Lottie
    (runtime externo), Video Playlist (reproductor propio) y Slides
    (Carrusel/Slider).
    Alcance (widgets de Elementor que aún no existen):
    - Icon / Icon List.
    - Image Box.
    - Image Carousel / Media Carousel.
    - Testimonial Carousel.
    - Slides.
    - Table of Contents.
    - Animated Headline.
    - Lottie.
    - Hotspot.
    - Shortcode.
    - Sitemap.
    - Progress Tracker.
    - Price List.
    - Portfolio.
    - Page Title / Site Title.
    - SoundCloud / YouTube / Video Playlist.
    Criterio de aceptación:
    - Cada widget nuevo se registra en JS y PHP, se puede arrastrar y renderiza
      en frontend sin JS de React.
    Técnico:
    - initWidgets.ts, src/components/widgets, Canvas.tsx,
      ComponentRegistry, velocity-builder.php.
    Nota: no es prioridad frente a P0, pero sin estos widgets el catálogo sigue
    por debajo de Elementor Pro.


==============================================================================
4. P2 — ECOSISTEMA Y DIFERENCIACIÓN
==============================================================================


[x] P2-03 ACCESIBILIDAD
    Estado: auditoría WCAG 2.2 AA completada y P0/P1 corregidos; E2E + axe
    ejecutados en staging (6/6, 0 violaciones graves) y reparentado por teclado
    incluido. Pendiente: lector de pantalla real y zoom 400 %.
    Alcance:
    - Auditoría de contraste, alt, landmarks, headings.
    - Corrección guiada.
    - Checklist WCAG.
    Criterio de aceptación:
    - Se detectan y corrigen problemas básicos desde el editor.
    Técnico:
    - Nuevo panel de auditoría.

[x] P2-04 COOKIE CONSENT
    Estado: banner SSR + consentimiento analytics/marketing, cookie y API;
    activa solo scripts opt-in marcados. No es un CMP certificado.
    Alcance:
    - Banner configurable con el builder.
    - Categorías de cookies.
    - Bloqueo de scripts antes de consentimiento.
    Criterio de aceptación:
    - El banner se muestra y respeta la configuración.
    Técnico:
    - Settings + frontend JS/CSS + almacenamiento de consentimiento.

[x] P2-05 MULTISITE / RTL
    Estado: activación por sitio y de red, `wp_initialize_site`, rewrite
    versionado, cachés por blog y test de aislamiento. RTL en editor, frontend
    y admin con propiedades lógicas. Pendiente: QA en una red real y locale RTL.
    Alcance:
    - Funcionar en multisite.
    - Soporte RTL en editor y frontend.
    - Propiedades lógicas.
    Criterio de aceptación:
    - El builder funciona en un subsite y en un idioma RTL.
    Técnico:
    - CSS lógico + pruebas.

[x] P2-06 DARK MODE DEL EDITOR
    Estado: tema oscuro con persistencia por usuario, command palette, color
    picker, paneles, previews y modales auditados. El canvas sigue claro.
    Alcance:
    - Tema oscuro del panel.
    - Persistencia por usuario.
    Criterio de aceptación:
    - El editor cambia de tema sin afectar frontend.
    Técnico:
    - uiStore + Tailwind.

[x] P2-07 INTEGRACIONES SEO
    Estado: SEO por página con Yoast/Rank Math y, desde 1.2, AIOSEO,
    SEOPress y The SEO Framework por filtros (título, descripción, canonical,
    robots, OG/Twitter) sin duplicados. SmartCrawl/Slim SEO solo suprimen.
    Pendiente: sitemaps nativos, schema y redirecciones.
    Alcance:
    - Metadatos por página.
    - Integración con Rank Math/Yoast/AIOSEO.
    - Sitemap/robots si aplica.
    Criterio de aceptación:
    - Los campos SEO se editan desde Page Settings.
    Técnico:
    - Page Settings + hooks de plugins SEO.

[x] P2-08 A/B TESTING (OPCIONAL)
    Estado: experimento opt-in por página con variante, split, cookie de 30
    días, consentimiento analytics, noindex/canonical y métricas atómicas en
    tabla propia. Límites: una variante, sin segmentación ni significancia;
    requiere PHP por visita.
    Alcance:
    - Variantes de página/sección.
    - Métricas básicas.
    Criterio de aceptación:
    - Se sirve una variante y se registra conversión.
    Técnico:
    - Nuevo módulo de experimentos.
    Solo si el producto lo requiere.


==============================================================================
6. MAPA TÉCNICO RÁPIDO
==============================================================================
Page Settings / páginas:
  src/App.tsx, src/components/Header.tsx, src/store/pagesStore.ts,
  src/store/pageSettings? (nuevo), velocity-builder.php.

Clases / variables / design system:
  src/types.ts, src/utils/styleBuilder.ts,
  src/core/style/CSSGenerator.ts, src/core/styles/StyleEngine.ts,
  src/components/inspector/GlobalDesignPanel.tsx,
  src/store/themeStore.ts, velocity-builder.php (CSS generator).

Componentes / global widgets:
  src/core/registry, nuevo componentsStore, CPT velocita_global_widget,
  velocity-builder.php.

Menú:
  src/components/widgets/MenuWidget.tsx (nuevo), initWidgets.ts,
  Canvas.tsx, velocity-builder.php (wp_nav_menu).

Form Builder:
  src/components/widgets/FormWidgets.tsx, ContentTab de Sidebar,
  velocity-builder.php (render + submit), CPT submissions.

Interactividad:
  Canvas.tsx (preview), renderers PHP, assets/interactions.js (nuevo).

Plantillas / kits:
  src/components/SavedTemplatesPanel.tsx, CPT velocita_layout,
  velocity-builder.php, nuevo import/export.

Theme Builder:
  velocity-builder.php (override_template, match_rule, widgets de post),
  nuevos widgets TSX/PHP.

Finder / multiselección / clipboard:
  src/store/selectionStore.ts, src/core/clipboard/ClipboardEngine.ts,
  src/App.tsx, Canvas.tsx, nuevo Finder.tsx.

Custom fonts/icons/attributes/código:
  velocity-builder.php settings, FontSelector, AdvancedTab, types.ts.

WooCommerce:
  src/components/widgets/WooCommerceWidgets.tsx + renderers PHP.

IA/MCP:
  nuevo módulo src/services/ai, endpoints REST/MCP.


==============================================================================
7. DEFINICIÓN DE "TERMINADO" PARA CADA ÍTEM
==============================================================================
[ ] UI completa y usable (no solo backend).
[ ] Persistencia en WordPress.
[ ] Render en frontend PHP.
[ ] Responsive correcto.
[ ] Integrado con undo/redo y autosave.
[ ] Integrado con revisiones.
[ ] Nonce + capability + sanitización.
[ ] Sin errores de consola.
[ ] Sin regresión en el resto de widgets.
[ ] Documentado en DOCUMENTACION.md.
[ ] Probado en build de producción y en el ZIP.


==============================================================================
8. CHECKLIST DE REGRESIÓN (LO YA CORREGIDO EN QA)
==============================================================================
[ ] El inspector refleja cambios en vivo (no vuelve a valores viejos).
[ ] Editar un estilo no borra el anterior.
[ ] Undo/redo funciona en texto, estilos y estructura.
[ ] Arrastrar un hijo no borra la sección padre.
[ ] Soltar un elemento sobre sí mismo no pierde datos.
[ ] Reordenar dentro del mismo padre respeta el índice.
[ ] Tablet/móvil guarda overrides y no toca desktop.
[ ] Los widgets básicos aparecen con nombre en la paleta.
[ ] Mover/eliminar/duplicar desde el inspector funciona.
[ ] Importar plantilla SaaS/Agency/Minimalist funciona.
[ ] Guardar plantilla persiste y se puede insertar.
[ ] Publicar en demo no lanza error.
[ ] Publicar en WordPress envía nonce/post_id correctos.
[ ] Regenerar CSS avisa correctamente fuera de WP.
[ ] Condiciones y popup triggers guardan en WordPress.
[ ] Restaurar revisiones no vacía el canvas.
[ ] Elementos ocultos no se renderizan en frontend.
[ ] Elementos bloqueados no se arrastran ni se borran.
[ ] Los 93 widgets se añaden sin error de consola.
[ ] El build de producción carga y funciona.
[ ] tsc --noEmit sin errores.
[ ] php -l sin errores.
[ ] plugin-test/velocity-builder.zip actualizado.


==============================================================================
FIN
==============================================================================
