# Changelog

Todas las fechas usan `YYYY-MM-DD`. El formato sigue Keep a Changelog y el
versionado del plugin.

## [2.5.0] — 2026-12-13

### Arquitectura

- `App.tsx` dividido en hooks/módulos de persistencia, import/export, acciones
  de página, portapapeles y modales.
- Sin cambios de comportamiento; tests Vitest, principios y E2E intactos.

### Licencias y actualizaciones

- Contrato EDD estándar (`activate_license`, `deactivate_license`,
  `check_license`, `get_version`) con fallback `/edd-sl/`.
- Verificación de checksum SHA-256 del paquete antes de instalar.
- Periodo de gracia, revocación, errores transitorios y días restantes.
- Pruebas con tienda EDD simulada, sin red real.

### Calidad y release

- Plugin Check bloqueante, PHPCS/PHPStan para código nuevo y auditoría de
  dependencias.
- Workflow de release por tag con validación de versión, ZIP, SHA-256 y GitHub
  Release.
- `plugin-check.yml`, `multisite.yml`, upgrade 2.3→2.5 y desinstalación real en
  wp-env desechable.
- Documentación comercial, checklist de release, WordPress.org y migración 3.0.

## [2.4.0] — 2026-12-13

### Licencias y distribución

- Cliente EDD Software Licensing con activación/desactivación, actualizaciones
  firmadas por licencia activa y pantalla **Velocity > Licencia**.
- `uninstall.php` limpia opciones, meta, CPT, tablas, archivos privados y cron,
  con dry-run y `VELOCITY_KEEP_DATA_ON_UNINSTALL`.
- Descripción del plugin sin marcas ajenas; el ZIP excluye agentes, tests,
  documentación interna y herramientas de desarrollo.

### Seguridad

- SSRF: validación IPv4/IPv6, `wp_safe_remote_post` con `redirection=0` y
  `reject_unsafe_urls` en formularios y licencias.
- Email de confirmación desactivado por defecto; exige captcha y no interpola
  texto libre del visitante.
- Secretos enmascarados, constantes de `wp-config.php` y checkbox de borrado.
- `{custom_field:_clave}` bloquea metadatos protegidos.
- Archivos privados servidos por PHP con comprobación de permisos y aviso de
  Site Health en Nginx.
- Rate limit atómico en tabla propia; MCP y formularios lo comparten.

### Escalabilidad

- Cola de integraciones de formularios (Action Scheduler o cron).
- Índice de elementos incremental, lock y reconstrucción en segundo plano.
- Regeneración de CSS por lotes con progreso y reintento.
- A/B testing con `DONOTCACHEPAGE`, cabeceras `no-store`, `Vary: Cookie` y
  muestreo configurable.

### Editor y calidad

- Backup local por sitio/usuario/página, debounce y límite de 4 MB.
- Diálogos accesibles propios; se eliminan `prompt()`/`confirm()` nativos.
- Panel de IA oculto y textos corregidos.
- PHPCS/WPCS, PHPStan y Plugin Check en CI; `dist-wp` deja de versionarse.

## [2.3.0] — 2026-12-13

### Biblioteca de secciones

- 13 secciones insertables (hero, características, precios, testimonios, CTA,
  contacto, FAQ, métricas, newsletter y pie) con búsqueda, filtros y vista
  previa.
- Se insertan como copia con IDs nuevos; undo/dirty/toast y sin publicar.
- Carga bajo demanda: chunk propio de ~29 KB.

### Compatibilidad de claves

- Comandos `wp velocity keys status|plan|migrate|rollback|cleanup`.
- Migración opt-in de opciones y post meta `velocita_*` → `velocity_*` con
  copia dual, backup JSON privado, lock, dry-run e idempotencia.
- Rollback completo desde el backup; CPT y tablas solo se informan.
- Sin cambios automáticos al activar ni al actualizar.

## [2.2.0] — 2026-12-13

### Arquitectura

- `renderWidgetContent.tsx` pasa de 1.703 a 59 líneas; los widgets se dividen
  en módulos por dominio (`layout`, `text`, `media`, `dynamic`, `forms`,
  `navigation`, `theme`, `woocommerce`, `misc`) con un registro estático.
- El render mantiene firma, clases, aria, IDs y comportamiento.

### Biblioteca WooCommerce

- Cuatro kits nuevos: Tienda, Producto, Carrito y Checkout (16–20 nodos).
- Gating por `requires: "woocommerce"`; sin Woo se ocultan/bloquean.
- El kit base “Tienda” pasa a “Escaparate” para evitar duplicidad.

### Rendimiento

- Nueva pantalla **Velocity > Rendimiento** con CSS generado, JSON del editor,
  base64, assets y presupuestos PASS/WARN/FAIL.
- Enlace desde el dashboard y orden de menú actualizado.

## [2.1.0] — 2026-12-13

### Escala del editor

- Listado de páginas paginado con búsqueda en servidor; payload inicial máximo
  100 summaries + `pages_total`.
- Plantillas y loop items como summaries; carga del árbol bajo demanda.
- Dashboard con contador SQL; límites explícitos/filtrables en popups,
  componentes, site-settings, theme builder y sitemap.

### i18n real

- Inglés `en_US` con `.po`, `.mo` y JSON del editor (1.376/1.460 cadenas).
- Compilador `.mo` propio y script de traducción reproducible.
- Base RTL validada con locale `ar` cuando está disponible.

### MCP v3

- 16 tools: nueva `validate-document` con errores por path.
- Errores claros `mcp_read_only`, `mcp_publish_disabled`, `permission_denied`.
- `controlHints` por widget en `get-widget-schema`.
- Compatibilidad con endpoint/tools `velocita-*` legacy.

### Privacidad y accesibilidad

- Limpieza/retención de estadísticas A/B y estadísticas huérfanas.
- Exportación CSV y DSAR por email en formularios.
- Matriz de Roles apilada en móvil con checkboxes de 24 px.
- `SECURITY.md` y Dependabot.

### Calidad

- Vitest: 59 tests JS; presupuesto de bundle; ESLint/Prettier para la capa nueva.
- CI ejecuta tests WordPress ampliados y E2E sobre `wp-env`.
- 92 tests PHP, 59 JS, 43 E2E y 16 tools MCP.

## [2.0.0] — 2026-12-12

### Rebranding a Velocity Builder

- Nombre público, menú, pantallas, textos, docs y paquete renombrados a
  **Velocity Builder**.
- Plugin, carpeta, archivo principal, text domain, assets y ZIP pasan a
  `velocity-builder`.
- admin pasa de `page=velocita-*` a `page=velocity-*`; los bookmarks antiguos
  se redirigen automáticamente.
- MCP público en `/wp-json/velocity/v1/mcp` y tools `velocity-*`; se mantienen
  el endpoint y los nombres `velocita-*` como alias compatibles.
- CLI `wp velocity migrate-media` con alias `wp velocita migrate-media`.
- Constantes `VELOCITY_BUILDER_*` con aliases `VELOCITA_BUILDER_*`.
- Se conservan claves de datos (`velocita_*`, metas, CPT, opciones y tablas)
  para no romper contenido existente.

## [1.10.1] — 2026-12-12

- Contraste AA del botón de envío de formularios (`#4338ca`): axe pasa de una
  violación grave `color-contrast` a **0** en el formulario renderizado.
- QA de seguridad: MCP 401 sin Basic/cookie, 15 tools, 413 payload, 405 GET,
  read-only bloqueado, formularios con nonce/honeypot/rate-limit y archivos
  privados 403.
- E2E completo: **43/43** (incluido formulario publicado y axe).

## [1.10.0] — 2026-12-12

### Medios y rendimiento

- `wp_enqueue_media()` en el editor: las imágenes se guardan como adjuntos y
  URL pública, nunca como `data:` base64.
- Se elimina el fallback `FileReader` de `useWpMedia`; sin biblioteca de medios
  se avisa y no se inserta nada.
- Límite de 64 KB para data URI heredados y comando
  `wp velocity migrate-media` para mover los existentes a la biblioteca.
- La home de staging pasa de **1,96 MB a ~66 KB** tras migrar la imagen del
  menú.

### Privacidad y datos

- `velocita_layout` deja de ser público: sin REST público, sin sitemap, sin
  archivo y sin URL directa. La vista previa sigue disponible para editores.
- Formularios: borrado individual, retención configurable (365 días), purga
  diaria, paginación y migración de archivos públicos antiguos.
- Breakpoints saneados en servidor y renderizados sin `innerHTML`.
- Claves CRM con `wp_unslash` y sin autoload.

### Escala y compatibilidad

- Regeneración de CSS por lotes, sin el límite silencioso de 200.
- CPT de widgets globales renombrado a `velocita_global` (límite de 20
  caracteres de WordPress) con migración idempotente.
- WooCommerce opcional de verdad: 24 widgets con `requires: "woocommerce"`,
  render nulo sin Woo y kit Tienda oculto/bloqueado.
- Tablas de admin utilizables a 360 px.

### Robustez

- Conflictos de guardado optimistas (409 `velocita_conflict`) en AJAX y REST.
- Nonces refrescables para formularios y Loop Grid en páginas cacheadas.
- `ErrorBoundary` con descarga de backup, toasts no bloqueantes y aviso de
  cuota de localStorage.
- Precedencia correcta de plantillas específicas frente a catch-all.

### MCP

- Catálogo `schemaVersion: 2` con `contentSchema` inferido, `requires` y
  `schemaVersion` por widget.
- `list-widget-schemas` y `get-widget-schema` mantienen 15 tools.
- Documentación MCP actualizada.

### Calidad

- CI: lint PHP 8.0–8.3, tests de WordPress con `wp-env` y workflow E2E diario.
- 89 tests PHP, suites WP (smoke, SEO, MCP, backend hardening…) y 43 E2E.
- Eliminado código muerto, `bun.lock` obsoleto y el widget demo de producción.

## [1.9.0] — 2026-12-10

### Kits de arranque y onboarding

- Cuatro kits insertables desde el lienzo vacío: **SaaS Landing**, **Corporativo**,
  **Blog editorial** y **Tienda** (16–23 nodos cada uno).
- Tarjetas con badge, descripción y preview; “Usar kit” reemplaza la página
  vacía, selecciona el primer elemento, marca dirty y muestra toast.
- `Ctrl+Z` devuelve la página vacía y los kits reaparecen.
- Claro/oscuro, RTL y responsive; sin imágenes externas ni publicación.

### MCP · esquemas de widgets

- Catálogo generado desde el registro real: **93 widgets** con `schemaVersion`,
  `label`, grupo, `requires`, `structural` y `defaultContent`.
- Nuevas tools: `list-widget-schemas` y `get-widget-schema`; total **15**.
- `npm run catalog:widgets` y `catalog:check`; `npm test` falla si el JSON se
  desincroniza de `src/utils/initWidgets.ts`.
- Tests de 93 esquemas, defaults de `heading` y 404 para tipo inválido.

### Admin UI 2.0

- Menú de Velocity reordenado y sin entradas duplicadas.
- Sistema visual nuevo en `assets/admin-ui.css`: cards, `vb-form-grid`,
  switches, badges AA, toolbars, código copiable y tablas con cabecera fija.
- Ajustes del sitio en seis cards; MCP con switches, badges y tabla de 15 tools.
- Responsive 1280/960/782, foco visible, targets ≥24 px y solo se oculta el
  aviso de actualización de WordPress en pantallas del plugin.

## [1.8.0] — 2026-12-10

### MCP · seguridad y nuevas tools

- **Solo Application Password/Basic**: se rechaza autenticación por cookies
  (CSRF) y se exige HTTPS salvo local/development.
- Rate limit global por usuario+IP (120 lecturas/30 escrituras por minuto),
  payload máximo 2 MB y profundidad JSON 32.
- Tipos permitidos: page, post, layout, loop item y popup; se rechazan
  revisiones, autosaves, attachments y productos.
- `html_block`/`shortcode` exigen capability `code`; se elimina `vbTrusted` de
  la entrada y nunca se aceptan CSS/JS custom.
- Nueva opción `velocita_mcp_allow_publish` (off): publicar/private exigen
  read-only off + allow_publish + capacidad.
- `get-document`/`get-design-system` ocultan CSS/JS salvo `include_code` con
  capability `code`.
- Confirmación obligatoria en `manage-elements replace` y
  `delete-document force`.
- **3 tools nuevas**: `update-design-system`, `delete-document` y
  `duplicate-document`; total **13**.
- Auditoría `mcp_denied`, cabeceras `nosniff`/`no-referrer` y panel de
  seguridad con revocación de application passwords del plugin.
- Tests: 81 PHP, 21 abilities + 22 servidor + 19 seguridad MCP y E2E.

## [1.7.1] — 2026-11-29

### Corrección MCP

- La pantalla `Velocity > MCP` generaba `Authorization: Basic <application-password>`
  en claro; Basic exige **base64 de `usuario:contraseña`**. El prompt y el JSON
  ahora incluyen el valor codificado correcto (con los espacios de WordPress).
- Nuevo helper `velocita_mcp_basic_auth_value()` y test unitario que decodifica
  y comprueba el usuario y la contraseña con espacios.
- Documentación y README actualizados a `<BASE64_USUARIO:APP_PASSWORD>`.

## [1.7.0] — 2026-11-29

### MCP de Velocity Builder

- **Servidor MCP propio** en `POST /wp-json/velocity/v1/mcp` (JSON-RPC 2.0,
  Streamable HTTP), sin depender de un adaptador externo.
- `initialize`, `notifications/initialized`, `tools/list`, `tools/call` y
  `ping`; errores JSON-RPC estándar y `405` para GET/HEAD.
- **10 abilities** nativas: site info, list/get document, create/update
  document, manage elements, design system, preview link, list widgets y
  publish. Registradas también en la Abilities API para otros adaptadores.
- Autenticación con **Application Password** (Basic/HTTPS); el cliente hereda
  los permisos del usuario.
- **Read-only por defecto**: las escrituras y la publicación requieren
  desactivarlo y la capacidad correspondiente.
- `manage-elements`: insert/update/move/duplicate/remove/replace con validación
  de tipos, IDs únicos, profundidad 10 y 2.000 elementos.
- Conflictos optimistas `409` con `expected_modified`; rate limit de escrituras
  y auditoría.
- Pantalla `Velocity > MCP`: estado, toggles, endpoint, detección de otros
  adaptadores, prompt copiable, tabla de tools y Application Password de un
  solo uso.
- Tests: 21 de abilities, 22 del servidor, E2E de la pantalla y POT con 1.527
  textos.
- Límites v1: POST sin SSE ni batch; sin OAuth propio; una variante por
  experimento A/B.

## [1.6.3] — 2026-11-29

### Rendimiento del summary

- `get_editable_builder_posts()` deja de primar todo el post meta.
- Nueva precarga selectiva (`summary_meta_keys` + mapa) con una consulta
  `post_id IN (...) AND meta_key IN (...)`: no carga `_velocita_elements_json`.
- Fixture de 500 páginas con 100 KB de JSON: **~50.045 KB → 24 KB** de meta.
- Tests unitarios, incluido descarte de un valor JSON de 1 MB.

### i18n

- POT regenerado: **1.486 textos** (208 PHP + 1.278 editor).
- Verificadas cadenas de A/B, widgets 1.4/1.6, reparentado y administración.

### Seguridad

- `velocita_ab_stats` exige capability `builder` además de `edit_post`.
- `velocita_ab_save_experiment` exige que el control sea página.
- Tests de nonce inválido, usuario sin permiso, variante no editable, control
  inválido y `goal_url` maliciosa.

### Accesibilidad y móvil

- `--vb-slate-500` a `#5b6b82`: 4,76:1 en admin; retirada la baseline del gate.
- Header/sidebar/modales responsive a 320–480 px y zoom 400 %, sin overflow.
- Overlays respetan `--wp-admin--admin-bar--height` en móvil; test E2E del
  Page Manager a 360 px.
- Acciones de Section a 24×24 px.
- Reparentado por teclado usa el `treeitem` enfocado (evita selección estale) y
  se cubre con E2E de mover fuera + undo.

### QA

- 33 tests E2E: axe en 6 pantallas admin, dark mode persistente, editor móvil,
  modal móvil y reparentado por teclado.
- 66 tests PHP y 46/46 principios.

## [1.6.2] — 2026-11-29

### QA de interacción de widgets

- **Duplicar un hijo** generaba dos pasos de historial: el clon se deshacía con
  dos Ctrl+Z (el segundo no cambiaba nada). Ahora solo los elementos raíz
  registran snapshot extra; un hijo se revierte con un único undo.
- **Auto-scroll al arrastrar** no funcionaba en páginas altas: se hacía scroll
  sobre `#canvas-inner` (overflow visible) y se medían los bordes del contenido
  completo. Ahora usa el scrollport padre.
- Nuevo `tests/e2e/widgets.spec.ts` con 13 casos: click, drag anidado, drag
  entre contenedores, duplicar, borrar/undo/redo, insertar/undo/redo, Price
  List, Hotspot, SoundCloud, Testimonial Carousel y Progress Tracker.
- `global-setup` de Playwright: un solo login por ejecución mediante storage
  state generado.
- Toolbar del primer nodo reposicionada dentro del nodo (`--vb-node-toolbar-top`)
  para que no se recorte en el borde superior; test E2E incluido.
- Total E2E: **20 casos** en verde.

## [1.6.1] — 2026-11-29

### Correcciones

- Arrastrar un widget/Sección/Container al lienzo vacío insertaba tres copias:
  el `drop` burbujeaba por `EmptyCanvas`, `#canvas-inner` y el wrapper del
  canvas. Ahora se detiene la propagación y se procesa una sola vez.
- Regresión E2E: crear una página local, soltar Sección y Container y comprobar
  que aparece exactamente un nodo.
- Añadido `data-vb-dropzone` estable para pruebas.
- Botones de acción de Sección en el canvas con `aria-label` y `aria-hidden`;
  axe vuelve a 0 violaciones en el editor (el contenido del usuario se excluye
  del gate y se revisa aparte).

## [1.6.0] — 2026-11-29

### Catálogo P1-19 · cierre

- **Price List**: filas nombre/descripción/precio con badge y separadores;
  editor de lista y frontend SSR accesible.
- **Hotspot**: imagen con puntos posicionados, paneles accesibles por click y
  teclado, cierre con Escape y layout móvil propio.
- **SoundCloud**: embed oficial validado (host, https, altura y color) con
  `loading="lazy"` y sin SDK.
- Catálogo: **93 widgets** en paridad editor/PHP.
- Fuera de alcance documentado: Lottie (runtime externo), Video Playlist
  (reproductor propio) y Slides (cubierto por Carrusel/Slider).

### Accesibilidad

- Reparentado por teclado (**Ctrl+Mayús+←/→**) para WCAG 2.5.7, con acciones
  en command palette y menú contextual, undo/redo, anuncio `aria-live` y foco
  devuelto al elemento movido.
- Guarda de contenedor bloqueado y límites de raíz respetados.
- Tests del helper de árbol y E2E/axe sin regresiones.

## [1.5.0] — 2026-11-29

### A/B testing (P2-08)

- Experimento opt-in por página: activar, página variante, split 1-99 % y URL
  objetivo. Desactivado por defecto: sin experimento no hay cookies,
  redirecciones ni escrituras.
- Asignación por cookie `vb_ab_*` a 30 días con `SameSite=Lax`, `HttpOnly` y
  `Secure` en SSL; editores ven siempre A y el filtro
  `velocita_ab_force_bucket` permite QA.
- La variante se sirve con 302, `noindex` y canonical hacia el control; nunca
  vuelve a ejecutar experimentos.
- Métricas en `{prefix}velocita_ab_stats` con incrementos atómicos; conversión
  única por cookie y URL objetivo.
- Respeto del consentimiento `analytics` cuando el banner está activo.
- UI en Ajustes de página + AJAX `velocita_ab_stats` con nonce y capability.
- Tests unitarios y `tests/wp/ab-testing.php` (tabla, guardado, redirect,
  noindex/canonical, cookie, contadores y consentimiento).

## [1.4.0] — 2026-11-29

### Catálogo P1-19

- **Testimonial Carousel**: tarjetas con cita, autor, rol, rating e imagen;
  autoplay con pausa por hover/foco y `prefers-reduced-motion`; flechas y dots
  accesibles.
- **Progress Tracker**: pasos con estado activo/completado, `aria-current`,
  orientación horizontal/vertical y vertical automático en móvil.
- **Sitemap**: mapa SSR de páginas/posts con jerarquía, orden, profundidad y
  exclusión de páginas `noindex`.
- **Site Title**: título del sitio con nivel h1-h3 y enlace a inicio opcional.
- Editores de listas en el inspector para testimonios y pasos (añadir, quitar,
  reordenar).
- Frontend SSR sin React; CSS propio (`assets/widgets-p119.css`), RTL con
  propiedades lógicas y JS de carrusel reutilizado.
- Catálogo: **90 widgets** y **450 renders** en paridad editor/PHP.
- Tests unitarios de defaults/rating y de integración de render, escape,
  jerarquía, noindex y ausencia de warnings.

## [1.3.0] — 2026-11-29

### Rendimiento del editor

- El payload inicial de `saved_pages` pasa a un **summary** sin `elements`,
  SEO ni código custom: id, título, slug, estado, tipo, permalink, modificación
  y `elementCount`.
- `elementCount` se mantiene en la meta `_velocita_element_count` mediante
  hooks de guardado; el contenido antiguo se cuenta una vez y se cachea.
- El detalle de cada página se carga bajo demanda por REST
  (`velocita/v1/page/{id}`) con fallback AJAX (`velocita_get_page`).
- Overlay de carga y error con **Reintentar**; edición, autosave y guardado
  bloqueados hasta que el detalle está hidratado.
- Crear, duplicar, importar, revisiones y Page Manager siguen funcionando con
  el nuevo contrato.
- Tests: whitelist del summary, ausencia de campos pesados, conteo, list/detalle
  AJAX y REST con permisos; 50 tests PHP.
- Medición de referencia: **2.105 B → 193 B** por página en el fixture
  (≈91 % menos).

## [1.2.0] — 2026-11-29

### Accesibilidad (P2-03)

- Auditoría WCAG 2.2 AA documentada en `agents/reports/qa-wcag-1.2.md`
  (29 PASS · 11 FAIL · 14 N/A) con correcciones P0/P1.
- Labels asociados con `htmlFor`/`aria-describedby` en Ajustes de página,
  Ajustes del sitio y Plantillas; grupos con `role="group"` donde aplica.
- Contraste de texto auxiliar a ≥4,5:1 (`--vbe-muted`) y borde de campo a
  ≥3:1 (`--vbe-border-field`), sin cambios en oscuro.
- `role="status"`/`aria-live` en guardado y errores; Finder con
  `aria-activedescendant`; menú contextual del canvas por teclado.
- Objetivos táctiles ≥24 px, reflow a 400 %, text spacing y `<h1>` de marca.
- Arnés Playwright + axe-core (`tests/e2e/`) opcional por variables de entorno.

### Multisite y RTL (P2-05)

- Activación/desactivación por sitio, `wp_initialize_site` para sitios nuevos,
  flush de rewrite versionado y cachés que se invalidan en `switch_blog`.
- `is_rtl` en la configuración del editor y `dir`/`lang` en el contenedor.
- Editor RTL con propiedades lógicas, iconos direccionales y paneles volteados.
- Frontend RTL (`assets/velocity-rtl.css`) solo con `is_rtl()`; base y CSS
  generado con propiedades lógicas.
- Administración RTL y landmarks/headings/tablas accesibles.
- `tests/wp/multisite.php` con aislamiento, prefijos y restauración de blog.

### SEO (P2-07)

- Integración por filtros con AIOSEO, SEOPress y The SEO Framework: título,
  descripción, canonical, robots y OG/Twitter sin metas duplicadas.
- Campo vacío conserva el valor del plugin; canonical vacío no sobrescribe.
- 7 tests unitarios nuevos (48 en total) y matriz de compatibilidad en
  `DOCUMENTACION.md`.

### Cierre

- Dark mode del editor auditado (P2-06): command palette, color picker,
  paneles, previews y menús.
- Versión 1.2.0 en cabecera, `package.json`, `readme.txt` y notas.

## [1.1.1] — 2026-11-29

### Modales del editor

- Revisions, ClassManager, Variables, Popup Triggers, Conditions y Components
  Manager migrados al shell `vbe-*` (overlay, cabecera con icono, cuerpo con
  scroll y pie con jerarquía de botones).
- `ExportModal` normalizado en superficies/tipografía; conserva su estructura
  de panel porque no tiene cierre ni punto de montaje.
- Nuevo `useModalA11y`: foco inicial, trampa de foco, Escape (respeta diálogos
  anidados), bloqueo de scroll con contador y retorno de foco al disparador.
- Acciones de fila visibles con teclado (sin depender de hover) y chips
  sky/rose/pink remapeados en oscuro.

### Chrome de WordPress

- La pantalla del editor oculta avisos no críticos, `#screen-meta` y el pie de
  wp-admin; conserva `.notice-error`.
- El editor ocupa el viewport bajo la barra de admin
  (`calc(100vh - 32px)`, 46 px en móvil) sin márgenes heredados ni scroll.
- La barra de admin se fuerza a una sola fila: con muchos plugins su menú
  derecho se partía y se montaba sobre el editor.
- Fullscreen sigue ocultando todo el chrome.

### Administración

- `admin-ui.css` también cubre Ajustes → Velocity Forms.
- Tablas con scroll horizontal real, CTAs y medios a ancho completo en móvil.
- Acentos y ñ corregidos en el texto visible del dashboard, envíos/CRM y
  ajustes.

## [1.1.0] — 2026-11-29

### Interfaz · editor

- Sistema visual `vbe-*` con tokens de superficie, borde, texto, acento,
  éxito, peligro y foco; escala 4/8/12/16/24; radios y sombras coherentes.
- Header agrupado (identidad/página, herramientas, acción) con divisores, un
  solo primario, targets de 28 px y `aria-expanded` en los menús.
- Sidebar de 320 px: tabs segmentadas, buscador unificado, tiles uniformes,
  títulos de sección y estados vacíos compartidos.
- Inspector: cabecera con icono/tipo/id, acciones compactas, pestañas legibles
  y campos normalizados por CSS sin cambiar los paneles.
- Shell único de modales (overlay, cabecera, cuerpo con scroll y pie) para
  Page Settings, Page Manager, Element Manager y Design Kit.
- Dark mode: campos del editor, buscador, popover de estructura y chrome
  flotante del lienzo; el aislamiento claro se limita a
  `.velocita-canvas-scope`.
- Se mantienen Canvas, widgets, lógica, datos y render del sitio.

### Interfaz · administración WordPress

- `assets/admin-ui.css` (22 KB) cargado solo en las pantallas de Velocity.
- Cabeceras, cards, tablas, formularios, botones, notices, empty states, foco
  visible y responsive para Inicio, Ajustes del sitio, Envíos/CRM, Roles,
  Breakpoints y Auditoría.
- Labels `for/id`, `scope="col"` y `aria-label` en controles generados.

### Correcciones

- Contador de widgets del dashboard calculado desde el registro real (86).
- Interpolaciones PHP del dashboard que se imprimían como texto literal.
- Reglas de campos del editor con especificidad suficiente frente a wp-admin.

## [1.0.0] — 2026-11-29

### Etapa 1A · Hardening de servidor y CI

- `save_page`, autosave y REST rechazan JSON inválido o ausente sin vaciar los
  elementos existentes.
- Redirects de formularios bloquean `//host`, `/\host` y esquemas peligrosos.
- La creación/edición de popups exige el permiso `templates`.
- Rate limit compartido también en el autosave REST.
- Tests PHP nuevos para payload y redirects.
- GitHub Actions: tests, build y ZIP como artefacto.
- README real, `PLAN-ETAPAS.md` y charters del equipo en `agents/`.

### Etapa 1B · Integridad de guardado

- Autosave por página con `isDirty`, snapshots, flush al cambiar y estado
  `idle/saving/saved/error`.
- Borradores locales restaurados, aviso al salir y copia de rescate.
- Dark mode base del editor y toggle en «Más».

### Etapa 2D · 5 widgets

- Icon List, Image Box, Animated Headline, Table of Contents y Shortcode.
- 86 widgets con paridad editor↔PHP, allow-list de iconos y reduced motion.
- Shortcode protegido por `code` y preservación del existente al guardar.
- `tests/wp/shortcode-preserve.php` y pruebas unitarias de render.

### Etapa 3 · Consentimiento de cookies

- Banner SSR accesible y preferencias analytics/marketing.
- Cookie `velocita_consent`, API `VelocityConsent` y evento `velocita:consent`.
- Opt-in de scripts `type="text/plain" data-vb-consent="..."`.
- `tests/wp/cookies.php` (61 aserciones). No es un CMP certificado.

### Etapa 3 · Accesibilidad del inspector

- Tablists con `aria-selected/controls`, flechas y paneles tabpanel.
- Labels `htmlFor/id`, `aria-describedby`, ColorPicker con diálogo/Esc/foco.
- Contraste de etiquetas a `slate-600` y botones icono etiquetados.

### Etapa 3 · Accesibilidad del Canvas

- Wrappers focusables con `role=group`, `aria-label` y estados.
- Enter/Espacio selecciona, Escape limpia y Supr borra con guardas.
- No intercepta inputs/contenteditable; barra inline etiquetada y foco visible.

### Etapa 3 · Accesibilidad del árbol

- `role=tree/treeitem`, roving tabindex y ARIA (`level`, `expanded`, `selected`).
- Navegación con flechas, Home/End, Enter/Espacio y Supr/Backspace.
- Foco visible, `aria-label` en acciones y respeto a locked/readOnly.

### Etapa 3 · SEO por página

- Título, descripción, canonical, imagen OG y noindex por página.
- Vista previa y contadores en Page Settings; salida sin duplicados e
  integración con Yoast/Rank Math.
- `tests/wp/seo.php` (50 aserciones).

### Etapa 2C · Design kit

- Export/import de design system, clases y variables con manifiesto y hash.
- Preview, estrategias Mantener/Sobrescribir/Copia y rollback atómico.
- Permisos, límite de tamaño, auditoría y modal accesible.
- `tests/wp/design-kit.php` (75 aserciones).

### Etapa 2A · Element Manager

- Activar/desactivar widgets por sitio con supresión del HTML publicado.
- Ocultación por rol solo en paleta/Finder; contenido publicado intacto.
- Widgets estructurales protegidos, contador de uso y aviso antes de desactivar.
- Modal accesible desde «Más», con búsqueda, pestañas, rollback y permisos.
- Toggle masivo por categoría con tri-state y aviso agregado de uso.
- `tests/wp/element-manager.php` (20 aserciones).

## [0.9.0] — 2026-11-28

- Primera base: editor visual React con frontend SSR en PHP.
- 81 widgets, Theme Builder, popups, formularios, WooCommerce e i18n.
- CSS por página cacheado y frontend sin React.
