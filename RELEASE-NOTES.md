# Velocity Builder 2.5.0

Fecha: 2026-12-13 · Licencia: GPLv2 o posterior · WordPress 6.0+ · PHP 8.0+.

## Novedades 2.5.0 — Release Candidate hardening

- `App.tsx` dividido en módulos; menos monolito y mismo comportamiento.
- Licencias EDD con contrato estándar, checksum SHA-256, gracia y revocación.
- Plugin Check bloqueante, release por tag con SHA-256 y auditorías.
- Pruebas reales de upgrade 2.3→2.5, desinstalación y multisite.
- Documentación comercial, WordPress.org y plan de migración 3.0.

## Novedades 2.4.0 — Venta, seguridad y escala

- **Licencias y actualizaciones** con EDD Software Licensing, pantalla propia y
  actualizaciones solo para licencias activas.
- **Desinstalación completa**: opciones, meta, CPT, tablas, archivos y cron.
- **SSRF cerrado** en IPv4/IPv6, secretos enmascarados, confirmación sin spam,
  metadatos protegidos y archivos privados con aviso en Site Health.
- **Cola de integraciones**, rate limit atómico, índice incremental, CSS por
  lotes y A/B compatible con caché.
- **Backup local scoped**, diálogos accesibles y panel de IA oculto.
- CI con PHPCS/WPCS, PHPStan y Plugin Check; `dist-wp` fuera de git.

## Novedades 2.3.0 — Biblioteca y compatibilidad

- **Biblioteca de secciones**: 13 bloques insertables con búsqueda, categorías,
  vista previa e inserción con undo. Chunk bajo demanda de ~29 KB.
- **Migrador de claves**: `wp velocity keys` con `status`, `plan`, `migrate`
  (dry-run) y `rollback`. Copia dual opciones/meta con backup JSON privado.
- Sin cambios automáticos de datos: la migración es explícita y reversible.

## Novedades 2.2.0 — Arquitectura, Woo y rendimiento

- **Render de widgets modular**: 1.703 → 59 líneas en el orquestador; nueve
  módulos por dominio con paridad de comportamiento.
- **Biblioteca WooCommerce**: Tienda, Producto, Carrito y Checkout, con gating
  por WooCommerce.
- **Panel Rendimiento**: CSS/JSON/base64/assets y presupuestos PASS/WARN/FAIL.
- Sin cambios destructivos de datos ni claves internas.

## Novedades 2.1.0 — Escala, i18n y MCP v3

- **Editor escalable**: páginas paginadas/buscables en servidor, payload inicial
  ≤100 summaries, plantillas/loops bajo demanda y contadores SQL.
- **Inglés real**: `.po/.mo/JSON` para `en_US`, 1.376 cadenas traducidas y base
  RTL probada.
- **MCP v3**: 16 tools con `validate-document`, errores claros y
  `controlHints`; alias legacy intactos.
- **Privacidad**: retención A/B, exportación CSV y DSAR por email en
  formularios.
- **Accesibilidad móvil**: matriz de Roles en tarjetas y targets de 24 px.
- **Calidad**: Vitest (59), presupuesto de bundle, ESLint/Prettier, CI con
  WordPress ampliado y E2E sobre `wp-env`.
- **Seguridad operativa**: `SECURITY.md` y Dependabot.

## Rebranding 2.0.0 — Velocity Builder

- Toda la identidad visible pasa a **Velocity Builder**.
- Plugin/carpeta/archivo/text domain/assets/ZIP: `velocity-builder`.
- Admin: `page=velocity-*`; los enlaces antiguos `velocita-*` redirigen.
- MCP: `/wp-json/velocity/v1/mcp` y tools `velocity-*`, con endpoint y nombres
  `velocita-*` como alias compatibles.
- CLI: `wp velocity migrate-media` (alias `wp velocita migrate-media`).
- Constantes `VELOCITY_BUILDER_*` con aliases `VELOCITA_BUILDER_*`.
- Datos, metas, CPT, opciones y tablas conservan sus claves para no perder
  contenido.

## Corrección 1.10.1 — contraste de formularios

- Botón de envío y “Siguiente” de formularios con `#4338ca`: contraste AA.
- axe sobre un formulario publicado: **0 violaciones**.
- QA de seguridad: MCP sin Basic/cookie 401, 15 tools, payload 413, GET 405,
  read-only bloqueado, formularios con nonce/honeypot/rate-limit y archivos
  privados 403.
- E2E completo: **43/43**.

## Novedades 1.10.0 — Medios, privacidad y escala

- **Imágenes correctas**: el editor usa la biblioteca de medios; no se guardan
  base64. La home de staging baja de 1,96 MB a ~66 KB.
- **Plantillas privadas**: `velocita_layout` fuera de REST, sitemap y URL
  pública; preview solo para editores.
- **Formularios**: borrado, retención 365 días, purga diaria, paginación y
  migración de archivos públicos antiguos. Labels asociados (WCAG).
- **Conflictos**: guardado optimista 409 en AJAX/REST; el editor avisa y no
  sobrescribe.
- **Escala**: CSS por lotes, CPT de widgets globales corregido, WooCommerce
  opcional real y tablas admin usables a 360 px.
- **MCP schema v2**: `contentSchema`, `requires` y `schemaVersion` por widget;
  siguen 15 tools.
- **Calidad**: CI con lint PHP, tests WordPress y E2E; 89 PHP y 43 E2E.

## Novedades 1.9.0 — Arranque y esquemas MCP

- **4 kits de arranque** insertables en un clic desde la página vacía: SaaS,
  Corporativo, Blog y Tienda. Con undo, sin publicación, claro/oscuro/RTL/móvil.
- **Catálogo de 93 widgets** con `schemaVersion` y `defaultContent`.
- **15 tools MCP**: se añaden `list-widget-schemas` y `get-widget-schema` para que
  un agente descubra tipos, grupos y contenido por defecto.
- `schemaVersion`, `catalog:widgets` y `catalog:check`; CI detecta cualquier
  desincronización entre el registro TS y el catálogo MCP.
- Verificación: 93/93 esquemas, defaults de `heading`, 404 de tipo inválido,
  4 kits × 18/23/16/17 nodos y undo.

## Admin UI 2.0 — pantallas de administración

- Menú ordenado: Inicio, Formularios, Integraciones CRM, Ajustes del sitio,
  Roles, Breakpoints, MCP y Auditoría; sin duplicados.
- Sistema visual único: cards, `vb-form-grid`, switches accesibles, badges AA,
  toolbars, código copiable y tablas con cabecera fija.
- Ajustes del sitio reorganizado en seis cards (identidad, tipografía, colores,
  breakpoints, código y mantenimiento) sin cambiar campos ni guardado.
- Responsive 1280/960/782, foco visible y targets ≥24 px; se oculta solo el
  aviso de actualización de WordPress en las pantallas del plugin.

## Novedades 1.8.0 — MCP endurecido

- **Autenticación solo por Application Password** (Basic/HTTPS). Las cookies
  de WordPress ya no autentican el endpoint MCP, cerrando CSRF.
- Rate limit global lectura/escritura, límite de payload 2 MB y profundidad 32.
- Tipos de documento permitidos; se rechazan revisiones, autosaves,
  attachments y productos. Código HTML/shortcode exige capability `code`.
- **Publicar desactivado por defecto** (`velocita_mcp_allow_publish` = 0),
  además del modo read-only.
- `include_code` para leer CSS/JS solo con permiso; confirmaciones para
  reemplazar el árbol y borrar definitivamente.
- **13 tools**: se añaden `update-design-system`, `delete-document` y
  `duplicate-document`.
- Panel de seguridad en `Velocity > MCP` con HTTPS, app passwords, toggles y
  revocación de credenciales del plugin.
- Verificado por HTTP: 401 sin auth, 13 tools, publicación bloqueada/activada,
  duplicado, borrado con confirmación y payload 413.
- Tests: 81 PHP, 21 abilities + 22 servidor + 19 seguridad y E2E.

## Novedades 1.7.1 — Fix Basic auth

- El prompt de conexión MCP usaba la Application Password en claro en
  `Authorization: Basic ...`; ahora usa **base64 de `usuario:contraseña`**, que
  es lo que exige el estándar.
- Helper `velocita_mcp_basic_auth_value()` y test unitario con contraseña que
  contiene espacios.
- El JSON y el comando de Claude Code generados en `Velocity > MCP` ya son
  copiables y funcionales.

## Novedades 1.7.0 — MCP

- **Servidor MCP propio** en `/wp-json/velocity/v1/mcp` (JSON-RPC 2.0,
  Streamable HTTP) sobre 10 abilities nativas. No requiere easy-mcp.
- Tools: `get-site-info`, `list-documents`, `get-document`, `create-document`,
  `update-document`, `manage-elements`, `get-design-system`,
  `create-preview-link`, `list-widgets` y `publish-document`.
- **Application Password** (Basic/HTTPS), permisos heredados del usuario y
  **read-only por defecto**.
- Crear/editar páginas y árboles de widgets, conflicto `409`, rate limit y
  auditoría; publicación solo con capacidad.
- Pantalla `Velocity > MCP` con endpoint, prompt para Claude/Cursor/Codex,
  tabla de tools y generación de contraseña de un solo uso.
- Verificado por HTTP real: initialize, tools/list, site-info, create draft,
  insert element, update, publish, preview, conflicto y bloqueo read-only.
- Tests: 21 de abilities + 22 del servidor MCP + E2E de la pantalla.
- Límites v1: POST sin SSE ni batch; sin OAuth propio; una sola variante A/B.

## Novedades 1.6.3 — Hardening

- **Rendimiento**: el summary no prima `_velocita_elements_json`; una consulta
  selectiva reduce el meta de ~50 MB a 24 KB en un fixture de 500 páginas.
- **i18n**: POT con 1.486 textos; A/B, widgets y admin incluidos.
- **Seguridad**: capability `builder` en estadísticas A/B, control debe ser
  página y tests de nonce/permisos/URLs maliciosas.
- **Accesibilidad admin**: contraste 4,76:1 y gate axe sin baseline.
- **Móvil/zoom 400 %**: header, sidebar, modales y canvas sin overflow;
  overlays bajo la barra de WordPress; targets de Section a 24 px.
- **Reparentado por teclado**: usa el `treeitem` enfocado y se prueba con E2E.
- **QA**: 33 E2E (axe admin, dark mode, móvil, modal móvil y teclado) y 66
  tests PHP.

## Novedades 1.6.2 — QA de widgets

- **Duplicar un hijo** requería dos Ctrl+Z; ahora un solo undo revierte el clon
  (solo los elementos raíz añaden snapshot extra).
- **Auto-scroll al arrastrar** usa el scrollport real del canvas y funciona en
  páginas altas.
- **QA E2E de widgets**: 13 casos nuevos (click, drag anidado, drag entre
  contenedores, duplicar, borrar/undo/redo, insertar/undo/redo y los paneles de
  Price List, Hotspot, SoundCloud, Testimonial Carousel y Progress Tracker).
- Login único por ejecución con storage state generado.
- Toolbar del primer nodo reposicionada para no recortarse; **20/20** E2E.

## Novedades 1.6.1 — Fix de drop duplicado

- **Arrastrar al lienzo vacío duplicaba**: un solo drop insertaba Section/
  Container/widget tres veces porque el evento burbujeaba por tres ancestros
  con `onDrop`. Ahora se procesa una sola vez.
- Regresión E2E añadida: página local vacía + drop de Sección/Container =
  **1 nodo**.
- `data-vb-dropzone` estable para pruebas de arrastre.
- Botones de acción de Sección con `aria-label`; axe 0 violaciones en el
  chrome del editor (el canvas del usuario queda fuera del gate).

## Novedades 1.6.0 — Catálogo y teclado

- **93 widgets** con paridad editor/PHP.
- Nuevos: **Price List**, **Hotspot** y **SoundCloud**.
- **Reparentado por teclado** Ctrl+Mayús+←/→ para WCAG 2.5.7, también en
  command palette y menú contextual, con undo/redo, anuncio y foco.
- Hotspot accesible sin hover; SoundCloud validado y con lazy loading.
- Lottie, Video Playlist y Slides documentados fuera de alcance (runtime
  externo, reproductor propio o ya cubierto).
- Verificación: **93 widgets / 465 renders** sin warnings, E2E **6/6**, axe
  **0 graves** y reparentado probado en editor real con undo.

## Novedades 1.5.0 — A/B testing

- **Experimento opt-in por página** (A/B) con página variante, split 1-99 % y
  URL objetivo. Sin experimento no cambia nada.
- Asignación por cookie de 30 días, editores ven A, filtro de QA y respeto del
  consentimiento `analytics`.
- Variante con 302, `noindex` y canonical al control, sin bucles.
- Métricas atómicas de impresiones/conversiones en tabla propia y panel en
  Ajustes de página.
- Tests unitarios y de integración con WP-CLI.
- Verificación real: **33/33** tests de A/B, flujo HTTP 302 → cookie → variante
  `noindex` → conversión, y E2E **6/6** con axe 0 violaciones graves.

## Novedades 1.4.0 — Catálogo

- **90 widgets** con paridad editor/PHP (450 renders en la suite).
- Nuevos: **Testimonial Carousel**, **Progress Tracker**, **Sitemap** y
  **Site Title**.
- Editores de listas en el inspector para testimonios y pasos.
- Carrusel accesible: región, flechas/dots etiquetados, pausa por hover/foco y
  reduced motion.
- Sitemap SSR con jerarquía, orden, profundidad y exclusión de `noindex`.
- RTL y responsive en los cuatro widgets; CSS propio y JS vanilla reutilizado.
- Tests de render, defaults, escape, jerarquía y ausencia de warnings.
- **E2E real**: 6/6 Playwright contra el WordPress de pruebas y axe con
  **0 violaciones graves/críticas** en dashboard y editor.

## Novedades 1.3.0 — Rendimiento

- **Payload inicial acotado**: `saved_pages` ahora es un resumen (id, título,
  slug, estado, tipo, permalink, modificación y `elementCount`), sin elementos,
  SEO ni código custom.
- **Carga bajo demanda** del detalle por REST, con fallback AJAX y overlay de
  carga/error con reintento.
- **Guardado seguro**: edición y autosave bloqueados hasta hidratar la página;
  crear, duplicar, importar y revisiones conservan su flujo.
- **Contador de elementos** cacheado en post meta, sin decodificar el JSON en
  cada request.
- **Medición**: 2.105 B → 193 B por página en el fixture (≈91 % menos).

## Novedades 1.2.0 — Accesibilidad, RTL y SEO

- **WCAG 2.2 AA**: auditoría completa con 29 criterios PASS, 11 FAIL y 14 N/A.
  Corregidos los P0/P1: labels asociados, contraste de ayudas y bordes de campo,
  semántica de diálogo, `aria-live` en guardado/errores, Finder con
  `aria-activedescendant`, menú contextual por teclado, objetivos ≥24 px,
  reflow a 400 % y `<h1>` de marca.
- **Arnés E2E/a11y**: Playwright + axe-core en `tests/e2e/`, opcional por
  `VB_E2E_BASE_URL`; sin staging los tests se omiten.
- **Multisite**: activación por sitio y de red, `wp_initialize_site`, rewrite
  versionado, cachés invalidadas en `switch_blog` y auditoría con prefijo por
  sitio. Test dedicado.
- **RTL**: editor con `dir`, propiedades lógicas y paneles volteados; frontend
  con `assets/velocity-rtl.css` solo bajo `is_rtl()`; administración RTL.
- **SEO**: AIOSEO, SEOPress y The SEO Framework integrados por filtros para
  título, descripción, canonical, robots y OG/Twitter, sin metas duplicadas.
- **Dark mode**: auditadas command palette, color picker, paneles y previews.

## Novedades 1.1.1 — Modales y chrome

- **Modales del editor** migrados al shell `vbe-*`: Revisions, ClassManager,
  Variables, Popup Triggers, Conditions y Components Manager. Un solo patrón de
  cabecera, cuerpo con scroll y pie de acciones.
- **Accesibilidad de modal**: foco inicial, trampa de foco, Escape con soporte
  de diálogos anidados, bloqueo de scroll y retorno de foco al disparador
  (`useModalA11y`).
- **Chrome de WordPress limpio**: el editor ocupa el viewport bajo la barra de
  admin, sin avisos no críticos, `#screen-meta` ni pie de wp-admin; los errores
  reales (`.notice-error`) siguen visibles.
- **Barra de admin en una fila** dentro del editor: con muchos plugins su menú
  derecho se partía y se montaba sobre el header.
- **Administración**: `admin-ui.css` cubre también Ajustes → Velocity Forms;
  tablas con scroll real, CTAs y medios responsive, y acentos/ñ corregidos en
  el texto visible.

## Novedades 1.1 — Interfaz

Pulido visual completo de la administración y del maquetador. Sin cambios de
lógica, datos ni render del sitio: el Canvas y el frontend siguen intactos.

- **Editor · sistema visual `vbe-*`**: tokens de superficie, borde, texto,
  acento, éxito, peligro y foco; escala 4/8/12/16/24; radios y sombras
  coherentes; tipografía compacta con jerarquía real.
- **Header** agrupado en tres bloques (identidad/página, herramientas, acción),
  con divisores, un único botón primario y menús alineados.
- **Sidebar** de 320 px con tabs segmentadas, buscador unificado, paleta de
  widgets en tiles uniformes, títulos de sección y estados vacíos compartidos.
- **Inspector** con cabecera de elemento (icono/tipo/id), acciones de 28 px,
  pestañas legibles y campos normalizados por CSS sin tocar los paneles.
- **Modales principales** (Page Settings, Page Manager, Element Manager,
  Design Kit) con un shell único: overlay difuminado, cabecera con icono,
  cuerpo con scroll y pie tintado.
- **Administración WordPress** (`assets/admin-ui.css`, cargado solo en las
  pantallas de Velocity): cabeceras de página, cards, tablas, formularios,
  botones, notices, empty states, foco visible y responsive 960/782 px.
- **Dark mode corregido**: campos del editor, buscador del sidebar, popover de
  estructura y chrome flotante dentro del lienzo. El aislamiento claro se
  aplica ahora solo al marco de la página (`.velocita-canvas-scope`), no a todo
  `#velocita-canvas-container`.
- **Dashboard** con contador de widgets dinámico (86) en lugar de la lista
  hardcodeada; corregidas las interpolaciones PHP que se imprimían literales.

## Base 1.0.0

- **Editor visual** con 86 widgets, undo/redo, autosave real, revisiones,
  i18n y build por chunks. El frontend sigue siendo SSR en PHP, sin React.
- **Section y Container** con Flexbox/Grid, fondos, video, overlay, divisores,
  enlaces y responsive por dispositivo.
- **Element Manager**: activar/desactivar widgets y categorías por sitio,
  ocultación por rol, supresión del HTML publicado y contador de uso.
- **Landing pages**: canvas sin cabecera/pie, ancho completo y ocultar título.
- **Design kit**: export/import de design system, clases y variables con
  preview, estrategias Mantener/Sobrescribir/Copia y rollback.
- **5 widgets nuevos**: Icon List, Image Box, Animated Headline, Table of
  Contents y Shortcode protegido por `code`.
- **SEO por página**: título, descripción, canonical, OG, Twitter y noindex;
  integración sin duplicados con Yoast y Rank Math.
- **Consentimiento de cookies**: banner SSR, analítica/marketing, cookie,
  API `VelocityConsent` y scripts opt-in marcados.
- **Accesibilidad**: árbol y Canvas con teclado/ARIA, inspector con labels y
  contraste, foco visible y dark mode con toggle.

## Calidad

- 41 tests PHP unitarios.
- 46/46 comprobaciones de principios.
- WordPress: smoke 28/0 · widgets 86/430 renders/0 warnings · stage1 23/0 ·
  landing 23/0 · element-manager 20/0 · design-kit 75/0 · SEO 50/0 ·
  shortcode 3/0 · cookies 61/0.
- PHP lint 41 archivos; `tsc --noEmit` y `npm run build:wp` sin errores.
- QA visual real en WordPress de pruebas: admin (Inicio, Ajustes, Formularios,
  Roles, Breakpoints, Envíos, CRM, Auditoría) y editor en claro/oscuro con los
  modales migrados, sin overflow ni errores de consola.
- Chrome del editor verificado a 912×670: `#root` a 32 px, alto exacto y barra
  de admin en una sola fila.
- CI GitHub Actions en verde (tests + build + ZIP).

## Instalación

1. `npm run package:wp`.
2. Instalar `dist-plugin/velocity-builder.zip` en WordPress o
   `wp plugin install dist-plugin/velocity-builder.zip --force --activate`.
3. Verificar home, una página con Section/Container, tienda (si WooCommerce) y
   el editor.

## Límites conocidos (previstos para 1.2)

- **Multisite**: el aislamiento y la activación están cubiertos por código y
  test, pero la prueba real requiere una red con 2+ subsitios.
- **RTL**: editor, frontend y admin usan propiedades lógicas; falta QA visual
  con un locale RTL real (el sitio de pruebas es LTR).
- **Dark mode**: el chrome del editor y todos los modales principales están
  cubiertos. `ExportModal` conserva su estructura de panel hasta decidir su
  retirada o añadirle un cierre.
- **SEO avanzado**: AIOSEO, SEOPress y The SEO Framework integrados por
  filtros; SmartCrawl/Slim SEO solo suprimen duplicados. Quedan fuera sitemaps
  nativos, schema y redirecciones.
- **Cookies**: no es un CMP certificado; solo activa scripts
  `type="text/plain" data-vb-consent="..."`. No bloquea scripts no marcados.
- **WCAG**: auditoría 2.2 AA completada y P0/P1 corregidos; reparentado por
  teclado incluido. Falta prueba con NVDA/VoiceOver y zoom 400 % real.
- **E2E**: arnés Playwright + axe ejecutado contra el WordPress de pruebas
  (6/6 y 0 violaciones graves). La CI sigue sin staging; para ejecutarlo hacen
  falta `VB_E2E_BASE_URL` y credenciales.
- **Catálogo**: 93 widgets. Fuera de alcance por ahora: Lottie (runtime
  externo), Video Playlist (reproductor propio) y Slides (Carrusel/Slider).
- **Rendimiento**: el payload inicial ya no incluye elementos; el resumen aún
  lista todos los posts editables (sin contenido pesado). Con miles de páginas
  conviene paginar el propio listado en una fase posterior.
- **A/B testing**: una sola variante por página, sin segmentación ni
  significancia estadística; requiere PHP en cada visita (las cachés de página
  completa lo desactivan).

## Rollback

- Respaldos previos en el servidor (`vb-*-backup-*.tar.gz`).
- El ZIP anterior se puede reinstalar con `wp plugin install --force`.
- Datos de usuario: revisar `velocita_design_kit_backup` antes de importar un
  kit y restaurar la opción si es necesario.
