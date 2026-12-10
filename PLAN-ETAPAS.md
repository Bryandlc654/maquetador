# Plan por etapas — Velocita Builder

Actualizado: 29/11/2026. Basado en la Etapa 0 de los cinco roles (`agents/`),
el estado del repositorio, el cierre de 1.2–1.6.2 y la evidencia de 1.6.2.

## Diagnóstico (estado real)

- `npm test`: 46/46 principios, **63 tests PHP** y `tsc` en verde (verificado
  el 29/11/2026 sobre `main`).
- 38 módulos PHP, 114 archivos TS/TSX, 12 stores Zustand, build por chunks.
- **93 widgets** con paridad editor↔frontend; 465 renders, 0 warnings.
- Smoke WP: **28 asserts, 0 fallos**; home, nosotros y shop en **200**.
- E2E Playwright: **20 tests en 3 specs** (`editor`, `widgets`, `a11y`); axe
  **0 violaciones graves/críticas** en dashboard y editor.
- CI GitHub Actions: **success** en 1.6.0, 1.6.1 y 1.6.2 (runs `46250439188`,
  `46277619865`, `46282909734`); `main` sincronizada con `origin/main` (0/0).
  La rama **no tiene protección** (consultado el 29/11: 404).
- Staging real usado por E2E: `https://darkblue-flamingo-706734.hostingersite.com`
  (`qaadmin20`); el flujo E2E no publica ni altera páginas reales.
- ZIP regenerable con `npm run package:wp` → `dist-plugin/velocita-builder.zip`.
- Repositorio: fases **1.2 a 1.6.2 cerradas** con notas propias; sin regresión
  abierta de guardado, CI ni payload.
- **Riesgo de release**: ninguno abierto (R1, R4 y R10 cerrados). Los riesgos
  vivos son de producto y deuda: privacidad de A/B/cachés, hidratación bajo
  fallo REST y complejidad del catálogo (ver `pm-risk-log.md`).
- Documentación: `DOCUMENTACION.md`, `readme.txt`, `CHANGELOG.md` y cabecera
  coinciden en **1.6.2 / 93 widgets / 63 tests**. El checklist aún conserva
  “61 widgets” en §0, §1 y §8 (fuera de P1-19) → se corrige en 1.7 (R5).

## Roadmap y dependencias

| Etapa | Objetivo | Dueño | Depende de | Gate de salida |
|---|---|---|---|---|
| **1A. Hardening servidor** ✅ | Rechazar JSON inválido, redirect seguro, popups con permiso `templates`, rate limit REST, CI y README. | Dev + QA | Etapa 0 | Desplegada + smoke 28/0. |
| **1B. Integridad de guardado** ✅ | Autosave con `isDirty`, captura de página al programar, estado veraz, borrador local y aviso al salir. | Dev + QA | 1A | Guardar → recargar → cambiar de página sin pérdida; error visible; verificado en editor real. |
| **1C. Verificación y cierre** ✅ | CI ejecutado, re-smoke tras 1B, docs y ZIP final. | QA + PM | 1B | CI success (run 46215934042) + smoke/widgets/stage1/landing + editor real. |
| **2. Producto** | 2B landing ✅; 2A widgets/rol/categorías ✅; 2C design kit ✅; 2D 5 widgets ✅. | PO + Dev | 1C | Criterios de aceptación del PO por ítem. |
| **3. Experiencia** | Dark base ✅; SEO ✅; A11y ✅; cookies ✅; RTL/dark completo y WCAG formal pendientes. | UX + Dev | 1C (solapa con 2) | Auditoría UX + checks de accesibilidad. |
| **4. Release** | RC 1.0.0 preparado; rendimiento, paquete, notas y rollback. | PM + QA | 2 y 3 cerradas o recortadas por escrito | QA `GO` + ZIP instalado en staging. |

## Stage 1A — cerrada (evidencia)

Alcance desplegado y verificado:

1. `save_page`, autosave y REST rechazan JSON inválido/ausente sin vaciar el meta.
2. Redirect de formularios bloquea `//host`, `/\host` y esquemas peligrosos.
3. Popups exigen la capability/permiso `templates`.
4. Rate limit compartido también en REST autosave.
5. 5 tests PHP nuevos (25 en total) cubriendo los fallos del release anterior.
6. Workflow CI con tests, build y ZIP como artefacto.
7. README real (requisitos, estructura, despliegue y licencia).

Evidencia: 25 tests PHP OK · smoke WP 28/0 · widgets 81/405/0 · home,
nosotros y shop en 200 · ZIP generado.

Evidencia 1B (2026-11-29):

- Sin escrituras al abrir; autosave solo con `isDirty` y snapshot distinto.
- Guardado por página capturada; cambio A→B guarda A, nunca B.
- Estado real `idle/saving/saved/error`; un 500 deja error + copia local.
- Borradores locales restaurados tras recarga; página activa recuperada.
- Editor real: REST 2xx → “Guardado”, recarga conserva el widget, 0 peticiones al abrir.
- `smoke` 28/0 · `widgets` 405/0 · `stage1` 23/0 · `landing` 23/0 · lint 37.
- Evidencia: `agents/reports/qa-stage1b-autosave.md`.

Cierre 1C (2026-11-29):

- CI en GitHub Actions: **success** (run `46215934042`, commit `73af192`).
- `smoke` 28/0 · `widgets` 405/0 · `stage1` 23/0 · `landing` 23/0.
- Editor real: autosave REST, recarga sin pérdida y tema claro/oscuro.
- E2E automatizado de navegador queda como mejora de 2/4; el flujo crítico se
  verificó manualmente y con tests de integración WP.

**Etapa 1 cerrada.** Siguiente: Etapa 2A (Element Manager).

## Stage 1B — alcance cerrado (siguiente)

1. Autosave solo con cambios reales (`isDirty`) y sin escrituras al abrir.
2. Guardado por página capturado al programar (evita guardar la página equivocada).
3. Estado veraz: `idle / saving / saved / error`; nunca “Guardado” antes de la
   respuesta del servidor.
4. Persistencia local de páginas nuevas no publicadas y aviso al salir.
5. Un fallo de red deja error visible y permite reintentar.
6. Test E2E mínimo: guardar → recargar → recuperar (puede vivir en 1C si el
   entorno lo impide).

**Fuera de alcance 1B**: Element Manager, catálogo nuevo, dark mode, cookies,
SEO, A11y completa, rediseño del editor y refactor del payload inicial.

## Stage 1C — verificación y cierre

- Re-ejecutar `tests/wp/smoke.php` y `widgets.php` sobre el build de 1B y
  archivar la salida (28/0 y 81/405/0 como mínimo).
- Instalar el ZIP en staging y verificar home, landing, shop y editor.
- Sincronizar `DOCUMENTACION.md` (81 widgets), checklist y conteos.
- Ejecutar CI en `main` y adjuntar el run verde al cierre.
- QA firma `GO / NO-GO` con bugs bloqueantes separados de los no bloqueantes.

## Stage 2B — landing pages verificadas (mecánica)

`tests/wp/landing.php` ejecutado en el WordPress de pruebas: **23 OK, 0 fallidos**.

- Canvas: meta persistida, body class, `the_title` vacío, `template-velocita.php`.
- Full width: `velocita-page-full`, título visible, template completo.
- Layout inválido: normalizado a `default`; Theme Builder puede envolver el default.
- Autor sin `edit_post`: no guarda ajustes.
- Evidencia: `agents/reports/qa-stage2b-landing.md`.

## Stage 2A — Element Manager (widgets + rol)

Implementado y verificado:

- Opciones `velocita_disabled_widgets` y `velocita_hidden_widgets_roles`.
- Sitio: widget fuera de paleta/Recientes/Finder y HTML suprimido; JSON intacto.
- Rol: solo oculta paleta/Finder; el frontend sigue renderizando.
- Estructurales bloqueados; contador de uso (máx. 100 documentos) y aviso.
- Modal accesible desde Más, búsqueda, pestañas, rollback y permisos `design`.
- `tests/wp/element-manager.php`: 20/0; QA real de desactivar/reactivar y rol.
- Evidencia: `agents/reports/qa-stage2a.md`.

## Stage 2C — Design kit

Implementado y verificado:

- Kit `velocita-design-kit` v1 con manifest, versión, origen, conteos y hash.
- Exporta design system, clases y variables; excluye páginas/plantillas/
  componentes y binarios.
- Import con preview, estrategias Mantener/Sobrescribir/Copia (`-copy-2`),
  remapeo `var(--vb-*)`, backup/rollback y auditoría.
- Permisos `export` + `design` / `import` + `design`; límite 5 MB.
- Modal accesible desde Global → Design kit y Finder.
- `tests/wp/design-kit.php`: **75 OK, 0 fallidos**; UI real verificada.
- Evidencia: `agents/reports/qa-stage2c.md`.

## Stage 2D — 5 widgets

Implementado y verificado:

- Icon List, Image Box, Animated Headline, Table of Contents y Shortcode.
- **86 widgets** con paridad editor↔PHP; `widgets.php`: 430 renders, 0 warnings.
- Seguridad: allow-list de iconos, URLs saneadas, shortcode sin HTML y gated por
  `code`, animación con reduced motion.
- Shortcode existente se **preserva** al guardar sin `code`; altas/cambios se
  rechazan (`tests/wp/shortcode-preserve.php`: 3/0).
- Evidencia: `agents/reports/qa-stage2d.md`.

### 2A.2 · Categorías

- Toggle tri-state por grupo en Sitio (`Todos activos / Algunos / Todos
  desactivados`) y Por rol (`Visibles / Algunos / Todos ocultos`).
- Confirmación agregada con número de widgets usados y total de usos.
- Opera sobre los widgets actuales del grupo; los futuros quedan activos.
- QA real: desactivar/activar categoría Texto, aviso 5 widgets/11 usos,
  persistencia y restauración. Opciones limpias al cerrar.

Pendiente de Stage 2: más widgets de P1-19.

## Stage 3 — SEO por página (MVP)

- Campos por página: title, description, canonical, imagen OG y noindex.
- Page Settings con preview, contadores, media picker y accesibilidad.
- Salida en `wp_head`; deduplicación e integración con Yoast/Rank Math; otros
  plugins SEO solo evitan duplicados.
- `tests/wp/seo.php`: **50 OK, 0 fallidos**; edición real y recarga verificadas.
- Evidencia: `agents/reports/qa-stage3-seo.md`.

Accesibilidad del árbol (2026-11-29):

- `role=tree/treeitem`, roving tabindex, niveles y `aria-expanded/selected`.
- Flechas, Home/End, Enter/Espacio y Supr/Backspace con locked/readOnly.
- Foco visible de 2 px y acciones visibles con `focus-within`.
- QA real: navegación, selección y borrado; evidencia en
  `agents/reports/qa-stage3-a11y-structure.md`.

Canvas accesible (2026-11-29):

- Wrappers `role=group`, `tabIndex=0`, `aria-label` con tipo/extracto/estado.
- Enter/Espacio selecciona, Escape limpia, Supr borra con guardas de
  locked/readOnly; no intercepta inputs ni contenteditable.
- Barra inline con `aria-label` y foco visible.
- QA real: selección, Escape, borrado y edición sin pérdida; evidencia en
  `agents/reports/qa-stage3-a11y-canvas.md`.

Inspector accesible (2026-11-29):

- Tablists con `aria-selected/controls`, navegación por flechas y paneles.
- Labels `htmlFor/id`, `aria-describedby`, botones icono etiquetados.
- ColorPicker con diálogo, Esc y retorno de foco; contraste a `slate-600`.
- Corregido el salto doble al navegar desde una pestaña no seleccionada.
- Evidencia: `agents/reports/qa-stage3-a11y-inspector.md`.

## Stage 3 — Consentimiento de cookies

- Ajustes `site.cookieConsent` en Sitio → Cookies (mensaje, botones, política,
  posición, categorías, caducidad).
- Banner SSR + JS vanilla, cookie `velocita_consent`, API `VelocitaConsent` y
  evento `velocita:consent`.
- Activa scripts opt-in `type="text/plain" data-vb-consent="analytics|marketing"`.
- `tests/wp/cookies.php`: **61 OK, 0 fallidos**; QA real de aceptar/rechazar/
  clear y restauración de la opción.
- Límite explícito: **no es un CMP certificado**; no bloquea scripts no marcados.
- Evidencia: `agents/reports/qa-stage3-cookies.md`.

Pendiente de Stage 3: checklist WCAG formal/lector de pantalla, RTL, SEO
avanzado (AIOSEO/SEOPress) y dark mode completo.

## Release 1.0.0 — RC (2026-11-29)

- Versión/licencia decididas: **1.0.0 / GPLv2+**.
- Features: 86 widgets, autosave, Element Manager, landing, design kit, SEO,
  cookies y accesibilidad de Estructura/Canvas/Inspector.
- Regresión final: 41 tests PHP, 46/46 principios, PHP lint 41, smoke 28/0,
  widgets 430/0, stage1 23/0, landing 23/0, element-manager 20/0,
  design-kit 75/0, SEO 50/0, shortcode 3/0, cookies 61/0; home/nosotros/shop 200.
- CI en verde y ZIP portable con `readme.txt`.
- Notas y límites: `RELEASE-NOTES.md`.
- Diferido a 1.1: RTL/multisite, auditoría completa de dark mode, WCAG formal,
  mapeo AIOSEO/SEOPress, E2E de navegador, más widgets P1-19 y A/B testing.

## Release 1.1.0 — Interfaz (2026-11-29)

- Alcance: solo presentación (clases, CSS y estructura visual). Sin cambios de
  lógica, datos, widgets ni render del sitio.
- Editor: sistema `vbe-*`, header de 52 px agrupado, sidebar de 320 px con
  tabs segmentadas, paleta en tiles, inspector normalizado y shell único de
  modales (Page Settings, Page Manager, Element Manager, Design Kit).
- Administración: `assets/admin-ui.css` cargado solo en las pantallas del
  plugin; Inicio, Ajustes, Envíos/CRM, Roles, Breakpoints y Auditoría.
- Dark mode corregido: campos y buscador del editor, popover de estructura y
  chrome flotante; el aislamiento claro queda solo en `.velocita-canvas-scope`.
- Dashboard: contador de widgets dinámico (86) e interpolaciones PHP
  corregidas.
- QA: `tsc --noEmit`, `npm test` (41 PHP + 46/46 principios), build y QA visual
  real en claro/oscuro a 912 px sin overflow ni errores de consola.
- Diferido a 1.2: modales heredados al shell `vbe-*`, RTL/multisite, WCAG
  formal, mapeo AIOSEO/SEOPress, E2E y paginación de `saved_pages`.

## Release 1.1.1 — Modales y chrome (2026-11-29)

- Revisions, ClassManager, Variables, Popup, Conditions y Components Manager
  migrados al shell `vbe-*`; `useModalA11y` con foco inicial, trampa, Escape,
  scroll lock y retorno de foco.
- Chrome de wp-admin limpio en la pantalla del editor: sin avisos no críticos,
  altura exacta bajo la barra (32/46 px) y barra de admin en una sola fila.
- `admin-ui.css` cubre Ajustes → Velocita Forms; responsive de tablas/CTAs y
  acentos corregidos en el texto visible.
- QA: `tsc`, 41 tests PHP, 46/46 principios, build y verificación real de
  altura/chrome en WordPress.
- Diferido a 1.2: `ExportModal` (sin cierre), RTL/multisite, WCAG formal,
  AIOSEO/SEOPress, E2E y paginación de `saved_pages`.

## Release 1.2.0 — Accesibilidad, RTL y SEO (2026-11-29)

- WCAG 2.2 AA auditado (`agents/reports/qa-wcag-1.2.md`): 29 PASS, 11 FAIL,
  14 N/A. Corregidos P0 (labels, contraste, bordes) y P1 (live regions, Finder,
  menú contextual, targets, reflow, text spacing, `<h1>`).
- P2-05: multisite por sitio + activación de red + `wp_initialize_site`;
  RTL en editor, frontend y admin con propiedades lógicas; `tests/wp/multisite.php`.
- P2-06 cerrado: command palette, color picker, paneles y previews en oscuro.
- P2-07: AIOSEO, SEOPress y TSF por filtros, sin duplicados; 48 tests PHP.
- E2E/a11y: Playwright + axe opcional por `VB_E2E_BASE_URL`.
- Pendiente de runtime: lector de pantalla, zoom 400 %, red multisite y locale
  RTL reales.
- Diferido a 1.3: rendimiento de `saved_pages`, `ExportModal` y reparentado
  por teclado.

## Release 1.3.0 — Rendimiento (2026-11-29)

- `saved_pages` pasa a summary (sin elements/SEO/código) con `elementCount`
  cacheado; `pages_payload_version: 2`.
- Detalle bajo demanda por REST/AJAX; overlay de carga y error con reintento.
- Edición/autosave bloqueados hasta hidratar; crear/duplicar/importar y
  revisiones conservan su flujo.
- Tests PHP 50/50 y fixture 2.105 B → 193 B por página.
- Diferido a 1.4: paginar el listado de resúmenes, `ExportModal` y reparentado
  por teclado.

## Release 1.4.0 — Catálogo (2026-11-29)

- Cuatro widgets nuevos: `testimonial_carousel`, `progress_tracker`, `sitemap`
  y `site_title`; 90 widgets y 450 renders en paridad.
- Editores de listas en el inspector, carrusel accesible y Sitemap SSR con
  exclusión de noindex.
- CSS `assets/widgets-p119.css`, RTL lógico y JS vanilla reutilizado.
- Tests de render/escape/jerarquía y 52 tests PHP.
- E2E Playwright ejecutado contra staging: 6/6 y axe 0 violaciones graves.
- Diferido a 1.5: A/B testing (P2-08), Lottie/Hotspot/Video Playlist,
  `ExportModal` y reparentado por teclado.

## Release 1.5.0 — A/B testing (2026-11-29)

- Experimento opt-in por página con variante, split 1-99 % y URL objetivo;
  desactivado por defecto.
- Cookie 30 días, consentimiento analytics, editores en A y filtro de QA.
- Variante 302 + noindex + canonical al control; sin bucles.
- Tabla `velocita_ab_stats` con incrementos atómicos y panel en Ajustes.
- Tests unitarios + `tests/wp/ab-testing.php`.
- Backlog opcional restante: Lottie/Hotspot/Video Playlist, `ExportModal`,
  reparentado por teclado y pruebas con lector de pantalla/zoom real.

## Release 1.6.0 — Catálogo y teclado (2026-11-29)

- Price List, Hotspot y SoundCloud: 93 widgets en paridad.
- Reparentado por teclado Ctrl+Mayús+←/→, command palette y menú contextual;
  undo/redo, `aria-live` y foco.
- Fuera de alcance documentado: Lottie, Video Playlist y Slides.
- Tests del helper de árbol, 63 tests PHP y E2E/axe.

## Release 1.6.1 — Fix de drop duplicado (2026-11-29)

- El drop en el lienzo vacío burbujeaba por tres ancestros con `onDrop` y
  insertaba tres copias. Se detiene la propagación en `handleDrop`.
- Regresión E2E: una Sección soltada en página vacía produce 1 nodo.
- `data-vb-dropzone` para pruebas estables.

## Release 1.6.2 — QA de widgets (2026-11-29)

- Fix: duplicar un hijo requería dos undo; ahora solo los raíz añaden snapshot.
- Fix: auto-scroll del canvas usa el scrollport padre y funciona en páginas altas.
- 13 casos E2E nuevos de interacción y paneles; login único con storage state.
- Toolbar del primer nodo reposicionada y test E2E; 20/20 en verde.

## Estado 1.6.2 — cerrada (evidencia)

| Gate | Evidencia | Resultado |
|---|---|---|
| Tests | `npm test` (tsc + PHP unit + principios) | **63 PHP / 0 fallos**, 46/46 principios |
| E2E | `RELEASE-NOTES.md` 1.6.2 + `test:e2e:list` (20 tests) | **20/20** en 3 specs |
| A11y | `tests/e2e/a11y.spec.ts` (dashboard + editor) | **axe 0** graves/críticas |
| Catálogo | `tests/wp/widgets.php` | **93 widgets / 465 renders / 0 warnings** |
| Smoke | `tests/wp/smoke.php` | 28/0; home, nosotros y shop 200 |
| CI | run `46282909734` (commit `927e673`) | **success** |
| Paquete | `npm run package:wp` | ZIP regenerable e instalable |
| Docs | `DOCUMENTACION.md`, `readme.txt`, `CHANGELOG.md` | 1.6.2 / 93 / 63 coherentes |

Residuales declarados (no bloquean 1.6.2, entran en 1.7): el E2E no ejecuta
publicar → recargar contra servidor, la rama no tiene protección y el checklist
conserva conteos antiguos.

## Release 1.6.3 — Hardening (2026-11-29)

- Summary sin cargar `_velocita_elements_json`: meta ~50 MB → 24 KB en fixture
  de 500 páginas; tests unitarios.
- POT regenerado con 1.486 textos (A/B, widgets, reparentado, admin).
- Seguridad A/B: capability `builder`, control debe ser página y tests de
  nonce/permisos/URL maliciosa.
- Contraste admin 4,76:1 y gate axe sin baseline.
- Responsive 320–480 px y zoom 400 %: header, sidebar, modales y overlays bajo
  la barra de WordPress; targets de Section 24×24.
- Reparentado por teclado usa el `treeitem` enfocado; E2E de mover fuera + undo.
- QA: 33 E2E (axe en 6 pantallas admin, dark mode persistente, móvil, modal
  móvil y teclado) y 66 tests PHP. Checklist actualizado a 93 widgets.

## Release 1.7.0 — MCP (2026-11-29)

- Servidor MCP propio `/wp-json/velocita/v1/mcp` (JSON-RPC 2.0) sobre 10
  abilities nativas; autenticación por Application Password.
- Tools de lectura/escritura de documentos, elementos, design system, preview y
  publicación; read-only por defecto, conflicto 409 y auditoría.
- Pantalla `Velocita > MCP` con endpoint, prompt, tools y app password.
- Verificación HTTP real y tests: 21 abilities + 22 servidor + E2E.
- Límites v1: POST sin SSE/batch, sin OAuth propio.

## Release 1.7.1 — Fix Basic auth MCP (2026-11-29)

- Prompt/JSON de conexión con base64 de `usuario:application-password` (antes
  enviaba la contraseña en claro).
- Helper y test unitario con contraseña con espacios; docs actualizadas.

## Release 1.8.0 — MCP endurecido (2026-12-10)

- Auth solo Basic/HTTPS, rate limit global, payload 2 MB y tipos permitidos.
- Código exige `code`; publicación off por defecto (`velocita_mcp_allow_publish`).
- `include_code`, confirmaciones destructivas y auditoría de denegaciones.
- 13 tools con `update-design-system`, `delete-document` y `duplicate-document`.
- Panel de seguridad y revocación de application passwords del plugin.
- Tests: 81 PHP + 21/22/19 MCP + E2E; verificación HTTP real.

## Plan 1.7.0 — Consolidación (abierto)

**Objetivo:** convertir 1.6.2 en una base distribuible y medible sin añadir
superficie de producto nueva: i18n real, listado escalable, accesibilidad
probada en runtime, privacidad de analítica y catálogo congelado.

**Regla de entrada:** no se abre 1.7 mientras no estén decididas D7 (idioma de
referencia), D8 (retención de analítica) y D9 (alcance WooCommerce). Talla
orientativa: S ≤ 3 jornadas, M ≤ 1 semana, L > 1 semana de un mantenedor único.

| ID | Workstream | Alcance | Dueño | Depende de | Gate de salida | Talla |
|---|---|---|---|---|---|---|
| **W1** | i18n y POT | Regenerar POT (más de 1.000 `msgid`), envolver los textos del editor que faltan (`alert()`, arrays de opciones, strings con espacios), `editor-strings.json` al día, un locale de prueba (`en_US`) y QA en locale RTL real. | Dev + PM | D7 | `npm run i18n:pot` sin diff inesperado; 0 cadenas huérfanas en rutas críticas; `en_US` carga en editor y admin; POT en el ZIP. | M |
| **W2** | Rendimiento del listado + deuda del editor | `velocita_builder_get_editable_builder_posts()` pide `posts_per_page => -1` (`includes/editor/app.php`): paginar o limitar con búsqueda server-side y medir con 500/2.000 páginas. Eliminar `ExportModal.tsx` (0 importaciones) o darle cierre; decidir por escrito. | Dev | — | Page Manager y autosave sin regresión; tiempo y payload medidos antes/después; sin archivos muertos en `src/`. | M |
| **W3** | Accesibilidad runtime | Prueba real con NVDA (y VoiceOver si hay macOS), zoom 400 %, y ampliar `a11y.spec.ts` al contenido del usuario (hoy excluye `#canvas-inner`). Cubre el residual de P2-03. | UX + QA | W2 (specs estables) | Checklist WCAG firmado con PASS/FAIL; 0 bloqueantes; evidencia grabada; axe sigue en 0. | M |
| **W4** | Privacidad de A/B y cachés | Retención y borrado de `velocita_ab_stats`, gate de consentimiento `analytics`, comportamiento con caché de página completa, aviso de privacidad y límites documentados. Cierra el residual de R11/D8. | PO + Dev | D8 | Documento de privacidad y retención; prueba con caché activa; ninguna cookie de experimento sin consentimiento. | M |
| **W5** | Plantillas y kits | Verificar el round-trip completo de kit v1 en una instalación limpia (páginas, plantillas, componentes, clases, variables) y cerrar los huecos de UI que aparezcan. | Dev + QA | W1 | Exportar → importar en sitio limpio reproduce diseño y no duplica IDs; backup/rollback probados. | M |
| **W6** | WooCommerce avanzado | Solo lo que el PO firme (p. ej. filtros de producto, quick view, wishlist). Antes: auditoría de los 15+ widgets actuales con WooCommerce activo. | PO + Dev | D9 | Criterios de aceptación por ítem; shop, producto, carrito, checkout y cuenta en 200; sin warnings. | L |

**Fuera de alcance 1.7:** Lottie, Video Playlist y Slides (siguen documentados
como fuera de alcance); segundo proveedor de IA; reparentado por ratón;
multisite real con 2+ subsitios (sigue como limitación conocida).

**Gates globales de 1.7.0 (todos obligatorios):**

1. `npm test` verde con **≥ 63 tests PHP** y 46/46 principios; CI success en el
   commit de release con el run archivado.
2. E2E **≥ 20 tests** y sin skips justificados por build sin desplegar; axe 0.
3. Smoke 28/0 y widgets 93/465/0; PHP lint de todos los módulos tocados.
4. Dos workstreams con evidencia nueva medible (W1 locale real, W2 medición
   antes/después) y ninguno abierto a medias.
5. Documentación y checklist alineados a 93 widgets; `CHANGELOG.md` y notas de
   1.7.0 escritas antes del tag.
6. Backup verificado y rollback ensayado en staging antes del `GO`.

## Roadmap 1.2 → 1.6.2 (histórico)

| Fase | Alcance | Gate |
|---|---|---|
| **1.2.0 · Accesibilidad, RTL y SEO** | P2-03 (WCAG 2.2 AA + correcciones), P2-05 (multisite + RTL), cierre de P2-06, P2-07 (AIOSEO/SEOPress/TSF) y arnés E2E/a11y. | Auditoría con FAIL corregidos o aceptados; tests y build verdes; QA claro/oscuro. |
| **1.3.0 · Rendimiento** | Summary de páginas, detalle bajo demanda, contador cacheado y overlay de carga. | Payload acotado y editor funcional con muchas páginas. |
| **1.4.0 · Catálogo P1-19** | Testimonial Carousel, Progress Tracker, Sitemap y Site Title; editores de listas. | 90 widgets en paridad editor/PHP y tests de render. |
| **1.5.0 · A/B testing (P2-08)** | Experimento opt-in por página, variante, split, cookie, noindex y métricas atómicas. | Módulo default-off con tests y documento de límites. |
| **1.6.0 · Catálogo y teclado** | Price List, Hotspot y SoundCloud; reparentado por teclado y undo/redo. | 93 widgets en paridad; 63 tests PHP; E2E/axe. |
| **1.6.1 · Fix de drop duplicado** | Propagación detenida en el lienzo vacío; `data-vb-dropzone`. | Regresión E2E: un drop = 1 nodo. |
| **1.6.2 · QA de widgets** | Doble undo al duplicar hijo, auto-scroll del scrollport y 13 casos E2E. | 20/20 E2E; axe 0; 63 PHP. |

Cada fase se cierra con `npm test`, build, QA real, notas y tag propio. Las
decisiones de producto (P2-08, retención de PII) siguen requiriendo firma del PO
antes de implementarse.

## Criterios de salida de la Etapa 1 (1A+1B+1C)

1. `npm test` y CI verdes, con run archivado.
2. Smoke WP y widgets en 0 fallos, sin warnings del plugin.
3. Editar, esperar, recargar y cambiar de página no pierde datos.
4. Fallo de red con error visible y reintento funcional.
5. JSON inválido no modifica la página (ya cubierto en 1A).
6. ZIP portable instalado en staging; home, landing, shop y editor OK.
7. Checklist de regresión firmado con evidencia.

## Calendario por hitos (secuencia, sin fechas)

No se asignan fechas hasta confirmar capacidad. Cada hito abre el siguiente solo
con su evidencia adjunta. H1–H8 tienen evidencia en `RELEASE-NOTES.md` y en los
runs de CI (1.0.0 a 1.6.2); la secuencia de 1.7 se añade como H9–H11.

| Hito | Entrada | Salida (evidencia) |
|---|---|---|
| **H1 · Cierre 1A** | Deploy de 1A realizado | Tests + smoke + widgets + páginas 200 + ZIP (✅) |
| **H2 · 1B implementada** | H1 + alcance 1B aceptado | PR con `isDirty`, estado veraz, borrador local y aviso al salir |
| **H3 · Verificación 1B** | H2 mergeada | E2E/reproducción manual grabada: guardar → recargar → recuperar; fallo de red |
| **H4 · Cierre Etapa 1** | H3 + CI ejecutado + staging | QA `GO`, smoke re-ejecutado, docs sincronizadas |
| **H5 · Stage 2 entregada** | H4 | Ítems P1 aceptados por PO uno a uno |
| **H6 · Stage 3 entregada** | H4 (solape permitido con H5) | Auditoría UX y checks A11y |
| **H7 · Release candidate** | H5 y H6, o recorte firmado | ZIP RC + notas + rollback probado |
| **H8 · Release** | H7 + QA `GO` | Tag, ZIP publicado, notas y backup verificados |
| **H9 · 1.7 alcance congelado** | H8 + D7/D8/D9 decididas | `pm-1.7-plan.md` firmado: W1–W6 con dueño, talla y gate |
| **H10 · 1.7 implementada** | H9 + backups | W1–W4 con evidencia (POT, medición, NVDA/zoom, privacidad); E2E y axe verdes |
| **H11 · Release 1.7.0** | H10 + W5/W6 aceptados o recortados por escrito | CI archivado, ZIP en staging, rollback probado y notas publicadas |

## Decisiones pendientes (bloquean etapas)

| # | Decisión | Opciones | Dueño | Bloquea |
|---|---|---|---|---|
| D1 | Versión de salida | `1.0.0` vs `0.9.x` con RC — **resuelta: 1.0.0 y siguientes** | PM + PO | H7, notas y tag |
| D2 | Licencia y distribución | GPLv2+ (actual) vs otra; publicar en WP.org o venta directa — **licencia resuelta; canal abierto** | PO | `readme.txt`, cabecera y release |
| D3 | Alcance de Stage 2 | Solo P1-16/P1-17 vs incluir P1-18/P1-19 — **resuelta: P1-16…P1-19 entregados** | PO | H5 |
| D4 | IA | Mantener pestaña deshabilitada con motivo visible vs endpoint | PO + Dev | Stage 2/3 y promesas de marketing |
| D5 | Staging | Sitio actual con backup vs staging dedicado — **resuelta de facto: staging real `darkblue-flamingo-706734`** | PM + Dev | H4, H7 |
| D6 | Datos de formularios | Retención, exportación y borrado (PII) | PO + Dev | Release y aviso de privacidad |
| D7 | Idioma de referencia de 1.7 | Solo `es_ES` (documentar) vs `es_ES` + `en_US` traducido y QA en RTL | PO + PM | W1, W3 y promesas de internacionalización |
| D8 | Datos de analítica y A/B | Retención de `velocita_ab_stats` (30/90/365 días), IP anonimizada y borrado | PO + Dev | W4 y aviso de privacidad |
| D9 | Alcance WooCommerce | Solo fixes de los widgets actuales vs filtros/quick view/wishlist | PO | W6 y notas de 1.7 |

## Supuestos de trabajo

- Versión publicada: **1.8.0**; siguiente: **1.8.1** (sin fecha asignada).
  Licencia **GPLv2 or later** coherente en `package.json`, cabecera y `readme.txt`.
- El WordPress de pruebas es staging (`darkblue-flamingo-706734`), con backup
  previo verificado; el E2E nunca publica páginas reales.
- El presupuesto de bundle se mide; 1.7 no exige reducirlo salvo que W2 lo
  demuestre necesario.
- La pestaña de IA sigue deshabilitada con motivo visible.
- Un solo mantenedor: toda decisión necesita registro escrito (ver risk log).

## Referencias de gobierno

- `agents/reports/pm-release.md` — checklist de release, GO/NO-GO y notas.
- `agents/reports/pm-1.7-plan.md` — alcance, matriz de pruebas y GO/NO-GO de 1.7.
- `agents/reports/pm-risk-log.md` — riesgos R1–R13 y seguimiento.
