# Plan por etapas — Velocity Builder

Actualizado: 12/12/2026. Basado en la auditoría de 1.9.0, el estado del
repositorio y la evidencia de cierre de 1.2–1.10.0.

## Diagnóstico (estado real)

- `npm test`: 46/46 principios, **89 tests PHP** y `tsc` en verde (verificado
  el 12/12/2026 sobre `main`).
- 93 widgets con paridad editor↔frontend; 372 renders en el entorno WP de CI,
  0 warnings. 69 sin WooCommerce (los 24 de Woo quedan con `requires`).
- Smoke WP: **28 asserts, 0 fallos**; backend hardening **39 asserts**; MCP
  30 + 24 + 19. Home de staging reducida de **1,96 MB a ~66 KB**.
- E2E Playwright: **43 tests en 8 specs** (`a11y`, `dark-mode`, `editor`,
  `mcp`, `mobile`, `regressions`, `starter-kits`, `widgets`); 42 pasan y 1 se
  omite si no hay formulario publicado. axe 0 graves en admin/editor.
- **MCP propio**: 15 tools (`velocita/*`) con catálogo `schemaVersion: 2`,
  `contentSchema` y `requires`; Application Password, read-only por defecto.
- CI GitHub Actions: lint PHP 8.0–8.3, `npm test`, tests WordPress con
  `wp-env` y workflow E2E diario contra staging.
- Staging real: `https://darkblue-flamingo-706734.hostingersite.com`
  (`qaadmin26` temporal); el E2E no publica páginas reales.
- Repositorio: fases **1.2 a 2.0.0 cerradas**; plantillas privadas, imágenes
  migradas y sin base64.
- Documentación: `DOCUMENTACION.md`, `readme.txt`, `CHANGELOG.md`, checklist y
  cabecera coinciden en **2.1.0 / 93 widgets / 92 tests PHP + 59 JS**.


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

- Canvas: meta persistida, body class, `the_title` vacío, `template-velocity.php`.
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
- Banner SSR + JS vanilla, cookie `velocita_consent`, API `VelocityConsent` y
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
- `admin-ui.css` cubre Ajustes → Velocity Forms; responsive de tablas/CTAs y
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

- Servidor MCP propio `/wp-json/velocity/v1/mcp` (JSON-RPC 2.0) sobre 10
  abilities nativas; autenticación por Application Password.
- Tools de lectura/escritura de documentos, elementos, design system, preview y
  publicación; read-only por defecto, conflicto 409 y auditoría.
- Pantalla `Velocity > MCP` con endpoint, prompt, tools y app password.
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

## Estado 1.8.0 — cerrada (evidencia)

| Gate | Evidencia | Resultado |
|---|---|---|
| Tag / commit | `v1.8.0` · `b31064c` | publicado |
| CI | run `48478860600` (push a `main`) | **success** |
| Tests PHP | `npm run test:php` | **81 OK / 0 fallos** |
| E2E | `test:e2e:list` @ `v1.8.0` | **34 tests / 6 specs** |
| MCP | 13 tools registradas; `mcp-security.php` | 401 sin auth, 413 payload, publicación bloqueada |
| Catálogo | `tests/wp/widgets.php` | 93 widgets / 465 renders |
| Docs | `readme.txt`, `CHANGELOG.md`, `DOCUMENTACION.md` | 1.8.0 / 93 / 81 coherentes |

Residuales declarados (no bloquean 1.8.0): el E2E no corre en CI, la rama no
tiene protección, `list-widgets` no expone esquema de controles, el listado de
páginas sigue sin paginar y no hay kits de arranque.

## Plan 1.7.0 — Consolidación (cerrado sin ejecutar)

El PO priorizó MCP y 1.7/1.8 se entregaron como servidor propio + hardening, no
como el plan de consolidación. Qué pasó con cada workstream:

| Workstream 1.7 | Estado real | Destino |
|---|---|---|
| W1 i18n/POT | POT regenerado a 1.486 textos en 1.6.3; falta locale y QA RTL | W4 de 1.9 (condicionado) |
| W2 Listado + `ExportModal` | Sin ejecutar: sigue `posts_per_page => -1`; `ExportModal.tsx` sin uso | W3 de 1.9 |
| W3 A11y runtime | 1.6.3 cubrió móvil y zoom 400 % con E2E; falta NVDA real | Sin workstream en 1.9: deuda declarada (R2) |
| W4 Privacidad A/B | 1.6.3 endureció capability y URLs; no hay retención | 1.9 (R11/D8) |
| W5 Plantillas y kits | Sin round-trip verificado en sitio limpio | W1 de 1.9 |
| W6 WooCommerce | Sin cambios; sigue condicionado | W4 de 1.9 (D9) |

## Release 2.5.0 - Release Candidate hardening (2026-12-13)

- App.tsx 2.465 -> 706 lineas con 9 hooks y 4 modulos.
- EDD estandar, checksum SHA-256, gracia, revocacion y release por tag.
- Plugin Check bloqueante, auditorias, upgrade/uninstall real y multisite.

## Release 2.4.0 - Venta, seguridad y escala (2026-12-13)

- Licencias EDD, actualizaciones, desinstalacion y marca limpia.
- SSRF IPv6, secretos, cola de formularios, rate limit atomico.
- Indice/CSS por lotes, A/B sin cache, backup scoped y dialogos accesibles.
- PHPCS/PHPStan/Plugin Check y dist-wp fuera de git.

## Release 2.3.0 - Biblioteca y compatibilidad (2026-12-13)

- 13 secciones insertables con busqueda, filtros, vista previa y undo.
- Migrador `wp velocity keys` con copia dual, backup, dry-run y rollback.
- Sin migracion automatica ni cambios destructivos de datos.

## Release 2.2.0 - Arquitectura, Woo y rendimiento (2026-12-13)

- Render de widgets dividido en 9 modulos con paridad.
- 4 kits WooCommerce y panel de Rendimiento con presupuestos.

## Release 2.1.0 - Escala, i18n y MCP v3 (2026-12-13)

- Paginas paginadas, payload ≤100 y plantillas/loops bajo demanda.
- Ingles en_US (.po/.mo/JSON) y RTL.
- MCP v3: 16 tools, validate-document y controlHints.
- A/B retention, CSV/DSAR, Roles movil, Vitest/CI/E2E.

## Release 2.0.0 - Rebranding Velocity Builder (2026-12-12)

- Branding, slug, archivo, text domain, assets, admin y MCP a Velocity.
- Compatibilidad: redirecciones de admin, endpoint/tools legacy y constantes.
- Datos, metas, CPT y opciones se conservan sin migracion destructiva.

## Release 1.10.1 - QA de seguridad y contraste (2026-12-12)

- Botones de formulario con contraste AA (`#4338ca`); axe 0 en formulario.
- QA MCP/HTTP, permisos, privacidad, formularios y E2E 43/43.

## Release 1.10.0 - Medios, privacidad y escala (2026-12-12)

- Imágenes: `wp_enqueue_media`, sin base64, límite de 64 KB y comando
  `wp velocity migrate-media`; home de staging de 1,96 MB a ~66 KB.
- Plantillas `velocita_layout` privadas (REST, sitemap y URL directa cerrados),
  preview para editores.
- Formularios: labels asociados, borrado, retención/purga, paginación y
  migración de archivos públicos.
- Conflictos 409, nonces refrescables, toasts/ErrorBoundary y aviso de cuota.
- CSS por lotes, CPT global `velocita_global`, WooCommerce opcional y admin
  móvil.
- MCP schema v2 (`contentSchema`, `requires`, `schemaVersion`), 15 tools.
- CI: lint PHP 8.0–8.3, tests WP con `wp-env` y E2E diario.

## Release 1.9.0 - Arranque y esquemas MCP (2026-12-10)

- 4 kits de arranque (SaaS, Corporativo, Blog, Tienda) insertables con undo,
  responsive/RTL y sin publicación.
- Catálogo de 93 widgets con `schemaVersion` y `defaultContent`.
- MCP a 15 tools con `list-widget-schemas`/`get-widget-schema`.
- `catalog:check` en `npm test` para evitar desincronización TS↔MCP.
- Admin UI 2.0: menú ordenado, cards/form-grid, switches y badges AA; MCP y
  ajustes rediseñados sin cambios de lógica ni datos.
- W3 (paginación) y W4 (i18n/Woo) siguen abiertos en el plan 1.9.

## Plan 1.9.0 — Adopción (abierto)

**Objetivo:** que un sitio nuevo llegue a una página publicada en minutos (kits),
que los clientes MCP puedan construir sin adivinar controles (esquemas) y que el
editor aguante catálogos grandes (paginación). Producto condicionado al final.

**Regla de entrada:** no se abre 1.9 sin D10 (contenido de los kits) y D11
(contrato de esquemas); W4 exige D12. Talla: S ≤ 3 jornadas, M ≤ 1 semana,
L > 1 semana de un mantenedor único.

| ID | Workstream | Alcance | Dueño | Depende de | Gate de salida | Talla |
|---|---|---|---|---|---|---|
| **W1** | Kits de arranque y onboarding | 3–4 kits curados (landing, negocio local, blog/portafolio y tienda si Woo) como JSON validado por el import de kit v1, más pantalla de bienvenida de 3 pasos (sitio → kit → publicar). Sin licencias de terceros. | PO + Dev + UX | D10; import de kit v1 | Importar cada kit en sitio limpio reproduce diseño sin IDs duplicados; onboarding completo en < 10 min y con E2E. | L |
| **W2** | Esquemas de widgets para MCP | `list-widgets` devuelve, por tipo, grupo, `structural`, `requires` y controles (nombre, tipo, default, enum, responsive); validar settings en `manage-elements`; test de paridad esquema↔registro. | Dev + QA | D11 | 93 tipos con esquema; 0 drift contra el registro PHP/TS; un cliente MCP crea un widget con controles válidos y recibe error claro con uno inválido. | M |
| **W3** | Paginación del listado | Quitar `posts_per_page => -1` de `velocita_builder_get_editable_builder_posts()`: página + búsqueda server-side, `pages_total` real y compatibilidad con Page Manager/autosave. | Dev | — | Listado con 2.000 páginas sin timeout; medición antes/después; sin regresión en duplicar/abrir/autosave. | M |
| **W4** | i18n completo o WooCommerce | **Condicionado a D12:** si hay mercado EN, traducir `en_US` + `editor-strings.json` + QA RTL; si no, Woo avanzado (filtros, quick view) tras auditar los widgets actuales. | PO + Dev | D12; kit de tienda de W1 si es Woo | Un solo alcance cerrado por escrito; locale cargado en editor/admin **o** shop/producto/carrito/checkout/cuenta en 200 con axe. | M–L |

**Fuera de alcance 1.9:** Lottie, Video Playlist y Slides; segundo proveedor de
IA; OAuth propio para MCP; SSE/batch; multisite real con 2+ subsitios.

**Gates globales de 1.9.0 (todos obligatorios):**

1. `npm test` verde con **≥ 81 tests PHP** y 46/46 principios; CI success en el
   commit de release con el run archivado.
2. E2E **≥ 34 tests** más al menos uno nuevo por workstream cerrado; axe 0.
3. Smoke 28/0 y widgets 93/465/0; PHP lint de todos los módulos tocados.
4. W1–W3 cerrados con evidencia; W4 cerrado o recortado por escrito.
5. Docs, checklist, `CHANGELOG.md` y notas en 1.9.0 antes del tag.
6. Backup verificado y rollback ensayado en staging antes del `GO`.

## Roadmap 1.2 → 1.8.0 (histórico)

| Fase | Alcance | Gate |
|---|---|---|
| **1.2.0 · Accesibilidad, RTL y SEO** | P2-03 (WCAG 2.2 AA + correcciones), P2-05 (multisite + RTL), cierre de P2-06, P2-07 (AIOSEO/SEOPress/TSF) y arnés E2E/a11y. | Auditoría con FAIL corregidos o aceptados; tests y build verdes; QA claro/oscuro. |
| **1.3.0 · Rendimiento** | Summary de páginas, detalle bajo demanda, contador cacheado y overlay de carga. | Payload acotado y editor funcional con muchas páginas. |
| **1.4.0 · Catálogo P1-19** | Testimonial Carousel, Progress Tracker, Sitemap y Site Title; editores de listas. | 90 widgets en paridad editor/PHP y tests de render. |
| **1.5.0 · A/B testing (P2-08)** | Experimento opt-in por página, variante, split, cookie, noindex y métricas atómicas. | Módulo default-off con tests y documento de límites. |
| **1.6.0 · Catálogo y teclado** | Price List, Hotspot y SoundCloud; reparentado por teclado y undo/redo. | 93 widgets en paridad; 63 tests PHP; E2E/axe. |
| **1.6.1 · Fix de drop duplicado** | Propagación detenida en el lienzo vacío; `data-vb-dropzone`. | Regresión E2E: un drop = 1 nodo. |
| **1.6.2 · QA de widgets** | Doble undo al duplicar hijo, auto-scroll del scrollport y 13 casos E2E. | 20/20 E2E; axe 0; 63 PHP. |
| **1.6.3 · Hardening** | Summary sin meta de elementos, POT 1.486, seguridad A/B, contraste admin, móvil y zoom 400 %. | 33 E2E; 66 PHP; checklist a 93. |
| **1.7.0 · MCP** | Servidor MCP propio sobre Abilities API, 10 tools, read-only por defecto y pantalla de conexión. | HTTP real + 21 abilities + 22 servidor. |
| **1.7.1 · Fix Basic auth** | Prompt MCP con base64 correcto y helper con test. | Conexión copiable desde `Velocity > MCP`. |
| **1.8.0 · MCP endurecido** | Solo app password, rate limit, payload 2 MB, publicación off por defecto, 13 tools. | 81 PHP; 34 E2E; CI `48478860600`. |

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
con su evidencia adjunta. H1–H11 tienen evidencia en `RELEASE-NOTES.md` y en los
runs de CI (1.0.0 a 1.8.0); la secuencia de 1.9 se añade como H12–H14.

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
| **H9 · 1.7 alcance congelado** | H8 + D7/D8/D9 decididas | ✅ Recortado por el PO a MCP; queda como histórico |
| **H10 · 1.7 implementada** | H9 + backups | ✅ Servidor MCP + hardening (1.7.0, 1.7.1, 1.8.0) |
| **H11 · Release 1.7.0** | H10 | ✅ Tag `v1.7.0`; CI `48470609293` |
| **H12 · 1.9 alcance congelado** | H11 + 1.8.0 + D10/D11/D12 | `pm-1.9-plan.md` firmado: W1–W4 con dueño, talla y gate |
| **H13 · 1.9 implementada** | H12 + backups | W1–W3 con evidencia (kits importados, esquemas, medición); E2E y axe verdes |
| **H14 · Release 1.9.0** | H13 + W4 aceptado o recortado | CI archivado, ZIP en staging, rollback probado y notas publicadas |

## Decisiones pendientes (bloquean etapas)

| # | Decisión | Opciones | Dueño | Bloquea |
|---|---|---|---|---|
| D1 | Versión de salida | `1.0.0` vs `0.9.x` con RC — **resuelta: 1.0.0 y siguientes** | PM + PO | H7, notas y tag |
| D2 | Licencia y distribución | GPLv2+ (actual) vs otra; publicar en WP.org o venta directa — **licencia resuelta; canal abierto** | PO | `readme.txt`, cabecera y release |
| D3 | Alcance de Stage 2 | Solo P1-16/P1-17 vs incluir P1-18/P1-19 — **resuelta: P1-16…P1-19 entregados** | PO | H5 |
| D4 | IA | Mantener pestaña deshabilitada con motivo visible vs endpoint | PO + Dev | Stage 2/3 y promesas de marketing |
| D5 | Staging | Sitio actual con backup vs staging dedicado — **resuelta de facto: staging real `darkblue-flamingo-706734`** | PM + Dev | H4, H7 |
| D6 | Datos de formularios | Retención, exportación y borrado (PII) | PO + Dev | Release y aviso de privacidad |
| D7 | Idioma de referencia | Solo `es_ES` (documentar) vs `en_US` traducido y QA en RTL — **POT listo, falta locale** | PO + PM | W4 y promesas de internacionalización |
| D8 | Datos de analítica y A/B | Retención de `velocita_ab_stats` (30/90/365 días), IP anonimizada y borrado | PO + Dev | Privacidad (R11) y aviso legal |
| D9 | Alcance WooCommerce | Solo fixes de los widgets actuales vs filtros/quick view/wishlist | PO | W4 de 1.9 y notas |
| D10 | Contenido de los kits | 3 kits curados propios vs importar kits de terceros vs solo estructuras vacías | PO + UX | W1 de 1.9 |
| D11 | Contrato de esquemas MCP | Esquema interno por tipo vs contrato público versionado (`schema_version`) | Dev + PM | W2 de 1.9 y compatibilidad de clientes |
| D12 | Orden de 1.9 | i18n (`en_US` + RTL) vs WooCommerce (filtros/quick view) | PO | W4 de 1.9 |

## Supuestos de trabajo

- Version publicada: **2.5.0**; siguiente planificada: **2.5.1** (los parches
  1.10.x se reservan a fixes, sin alcance nuevo).
  Licencia **GPLv2 or later** coherente en `package.json`, cabecera y `readme.txt`.
- El WordPress de pruebas es staging (`darkblue-flamingo-706734`), con backup
  previo verificado; el E2E nunca publica páginas reales.
- El presupuesto de bundle se mide; 1.9 no exige reducirlo salvo que W3 lo
  demuestre necesario.
- La pestaña de IA sigue deshabilitada con motivo visible; MCP es la vía de
  automatización y se rige por sus permisos.
- Un solo mantenedor: toda decisión necesita registro escrito (ver risk log).

## Referencias de gobierno

- `agents/reports/pm-release.md` — checklist de release, GO/NO-GO y notas.
- `agents/reports/pm-1.9-plan.md` — alcance, matriz de pruebas y GO/NO-GO de 1.9.
- `agents/reports/pm-1.7-plan.md` — plan anterior (histórico; 1.7 se recortó a MCP).
- `agents/reports/pm-risk-log.md` — riesgos R1–R16 y seguimiento.
