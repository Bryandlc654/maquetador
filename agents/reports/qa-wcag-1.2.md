# QA · Auditoría WCAG 2.2 AA — Velocita Builder 1.1.1

**Fase:** P2-03 (accesibilidad formal) + deuda R2 (E2E).
**Fecha:** 2026-11-29.
**Alcance:** editor (`src/`) y pantallas de administración (`includes/`), según
la lista del encargo. Sin navegador, sin lector de pantalla y sin staging.
**Versión:** 1.1.1.

## 1. Método

1. Lectura estática de los componentes del editor (Header, Sidebar/pestañas,
   paleta, inspector, Canvas/Estructura, modales, Finder, toasts) y de las
   pantallas PHP (Inicio, Ajustes, Envíos/CRM, Roles, Breakpoints, Auditoría,
   Velocita Forms).
2. Búsqueda dirigida de patrones: `aria-*`, `role`, `<label>`/`htmlFor`,
   `<h1>`–`<h6>`, `<img alt>`, `tabIndex`, `onKeyDown`, `prefers-reduced-motion`,
   tamaños en CSS y tokens de color.
3. Contraste calculado con la fórmula WCAG 2.x (luminancia relativa) sobre los
   tokens reales de `src/editor-theme.css` y `assets/admin-ui.css`.
4. Mapeo de cada hallazgo a un criterio A/AA de WCAG 2.2. Las comprobaciones que
   dependen de runtime (zoom real, foco tapado, lector de pantalla) se marcan
   `N/A` y quedan delegadas al arnés `tests/e2e/` y a la prueba manual.

**Límites:** no se ha abierto el editor ni el admin; no hay evidencia de lector
de pantalla (NVDA/VoiceOver), zoom al 400 %, alto contraste de Windows ni
`prefers-reduced-motion` en un dispositivo real. Los `FAIL` de reflow y text
spacing son predicciones de código y deben confirmarse visualmente. Las líneas
citadas corresponden al árbol de trabajo del 2026-11-29, que tenía en curso
cambios de RTL (P2-05); si el árbol se mueve, localizar por el fragmento citado.

## 2. Resumen

| Resultado | Criterios |
|---|---|
| PASS | 29 |
| FAIL | 11 |
| N/A | 14 |

Los fallos se concentran en cuatro familias: **contraste**, **asociación
label/control**, **semántica de diálogo y foco** y **tamaño de objetivo**. No se
detectan problemas de alt, idioma, orden de lectura ni movimiento reducido.

## 3. Tabla de criterios (A + AA)

`PASS` = cumple por código; `FAIL` = incumple con evidencia; `N/A` = no aplica
o no verificable sin runtime.

### Perceptible

| SC | Nivel | Resultado | Evidencia / nota |
|---|---|---|---|
| 1.1.1 Non-text Content | A | PASS | Iconos decorativos con `aria-hidden` (`Header.tsx:103`), botones-icono con `aria-label` (`Header.tsx:281`), imágenes decorativas `alt=""` (`PageSettingsModal.tsx:334`, `SiteSettingsPanel.tsx:237`). |
| 1.2.1–1.2.3 Contenido grabado | A | N/A | No hay audio/vídeo en editor ni admin. |
| 1.2.4–1.2.5 Subtítulos/audiodescripción | AA | N/A | Ídem. |
| 1.3.1 Info and Relationships | A | **FAIL** | Labels visuales sin asociación en Ajustes de página: `PageSettingsModal.tsx:152-160` (Título), `163-175` (Estado), `180-193` (Slug), `257-268` (CSS), `273-298` (JS), `304-318` (Plantilla). Mismo patrón en `SiteSettingsPanel.tsx:269-295` y `SavedTemplatesPanel.tsx:279-300`. La fila de rol es `<td>` y no `<th scope="row">` (`permissions.php:188`). |
| 1.3.2 Meaningful Sequence | A | PASS | Orden DOM cabecera → sidebar → canvas → paneles (`App.tsx:1690-1936`). |
| 1.3.3 Sensory Characteristics | A | PASS | Estados con texto/`aria-selected`, no solo color (`SidebarHeader.tsx:42-44`). |
| 1.3.4 Orientation | AA | PASS | Sin bloqueo de orientación; layout flexible. |
| 1.3.5 Identify Input Purpose | AA | N/A | Los campos del editor no recogen datos personales del usuario. |
| 1.4.1 Use of Color | A | PASS | Pestañas activas con fondo + `aria-selected` (`editor-theme.css:390-394`). |
| 1.4.2 Audio Control | A | N/A | Sin audio automático. |
| 1.4.3 Contrast (Minimum) | AA | **FAIL** | `text-slate-400` (#94a3b8) = **2,56:1** sobre blanco y 2,34:1 sobre `#f1f5f9`. Uso en ayudas de 9–10 px: `PageSettingsModal.tsx:195,319`, `Finder.tsx:134,172,187`, `Canvas.tsx:982,1000,1007`. El remapeo solo existe para tema oscuro (`editor-theme.css:1104`). |
| 1.4.4 Resize Text | AA | PASS | El zoom de navegador escala; tamaños en px pero sin `user-scalable=no`. |
| 1.4.5 Images of Text | AA | N/A | No hay imágenes de texto. |
| 1.4.10 Reflow | AA | **FAIL** | Shell `overflow-hidden` (`App.tsx:1694`), sidebar fija de 320 px (`editor-theme.css:77`) y cabecera en una sola fila sin wrap (`Header.tsx:175-477`). A 400 % de zoom (320 CSS px) el canvas y parte de la cabecera quedan recortados. Confirmar en navegador. |
| 1.4.11 Non-text Contrast | AA | **FAIL** | Borde de campos `--vbe-border` #e2e8f0 sobre blanco = **1,23:1** (`editor-theme.css:34,541`); el borde es la única frontera del input. |
| 1.4.12 Text Spacing | AA | **FAIL** | Alturas fijas + `line-height:1` + `white-space:nowrap` en botones/pestañas (`editor-theme.css:243,253,264-265,376,385`). Aumentar interlineado/espaciado puede recortar etiquetas. |
| 1.4.13 Content on Hover/Focus | AA | PASS | Los menús abren por click; los tooltips son `title` nativo, no contenido emergente propio. |

### Operable

| SC | Nivel | Resultado | Evidencia / nota |
|---|---|---|---|
| 2.1.1 Keyboard | A | **FAIL** | El menú contextual del canvas solo se abre con `onContextMenu` y no mueve el foco (`Canvas.tsx:951-962`); “Guardar como plantilla” y “Hacer widget global” existen solo ahí (`Canvas.tsx:922-928`). |
| 2.1.2 No Keyboard Trap | A | PASS | Modales con `useModalA11y` cierran con Escape (`useModalA11y.ts:88-103`). |
| 2.1.4 Character Key Shortcuts | A | PASS | Atajos con Ctrl/Alt (`App.tsx:776-820`); las teclas simples solo actúan con un nodo enfocado. |
| 2.2.1 Timing Adjustable | A | PASS | Autosave sin límite de tiempo. |
| 2.2.2 Pause, Stop, Hide | A | PASS | Sin contenido en movimiento automático en el chrome. |
| 2.3.1 Three Flashes | A | N/A | Sin destellos. |
| 2.4.1 Bypass Blocks | A | PASS | WordPress aporta skip link y `role="main"` en `#wpbody`. Mejora P2: skip interno al canvas. |
| 2.4.2 Page Titled | A | PASS | Título de pantalla de wp-admin (`app.php:17-25`). |
| 2.4.3 Focus Order | A | **FAIL** | `PageManagerModal` y `PageSettingsModal` no mueven ni atrapan el foco (`PageManagerModal.tsx:174-181`, `PageSettingsModal.tsx:123-130`); el menú contextual tampoco (`Canvas.tsx:951-962`). Finder ya usa `useModalA11y` (`Finder.tsx:58`) y restaura el foco. |
| 2.4.4 Link Purpose (In Context) | A | PASS | “Ver” tiene contexto de página y `title` (`Header.tsx:391-401`). |
| 2.4.5 Multiple Ways | AA | PASS | Menú de WordPress + dashboard con accesos (`dashboard.php:51,56,83`). |
| 2.4.6 Headings and Labels | AA | PASS | Encabezados de panel descriptivos; **no hay `<h1>` en el shell** (`Header.tsx:181` es un `span`): mejora P2. |
| 2.4.7 Focus Visible | AA | PASS | Anillo de 2 px en todo el chrome (`editor-theme.css:153-156`); canvas y árbol usan `:focus-visible`. |
| 2.4.11 Focus Not Obscured (Minimum) | AA | N/A | Requiere runtime; lo cubrirá la revisión con teclado del arnés. |
| 2.5.1 Pointer Gestures | A | PASS | Insertar widget por click además de arrastrar (`WidgetsPanel.tsx:128`). |
| 2.5.2 Pointer Cancellation | A | PASS | Acciones en `click` (up), no en `mousedown`. |
| 2.5.3 Label in Name | A | PASS | Nombre accesible = texto visible (“Global”, “Estructura”, “Publicar”). |
| 2.5.4 Motion Actuation | A | N/A | Sin sensores. |
| 2.5.7 Dragging Movements | AA | **FAIL** | Reordenar entre padres y entrar en contenedores exige arrastre (`Canvas.tsx:428-459`, `StructurePanel.tsx:144-180`). Alt+↑/↓ solo mueve entre hermanos (`App.tsx:811-818`). |
| 2.5.8 Target Size (Minimum) | AA | **FAIL** | Conmutador de dispositivo 26×22 px (`editor-theme.css:342-346`); acciones del árbol 16×16 px (`StructurePanel.tsx:196-225`); acciones del canvas 20×20 px (`Canvas.tsx:860-865`). |

### Comprensible

| SC | Nivel | Resultado | Evidencia / nota |
|---|---|---|---|
| 3.1.1 Language of Page | A | PASS | `lang` lo emite WordPress en admin. |
| 3.1.2 Language of Parts | AA | N/A | Sin cambios de idioma dentro del contenido. |
| 3.2.1 On Focus | A | PASS | Enfocar no abre menús ni navega. |
| 3.2.2 On Input | A | PASS | Los campos no envían formularios al cambiar. |
| 3.2.3 Consistent Navigation | AA | PASS | Cabecera y menú admin estables entre pantallas. |
| 3.2.4 Consistent Identification | AA | PASS | Mismos iconos/rótulos para las mismas acciones. |
| 3.2.6 Consistent Help | A | N/A | No hay mecanismo de ayuda repetido. |
| 3.3.1 Error Identification | A | PASS | El error se describe en texto (`PageManagerModal.tsx:328-331`), aunque no se anuncia (ver 4.1.3). |
| 3.3.2 Labels or Instructions | A | PASS | Hay etiqueta visible en todos los campos; el fallo es de asociación (1.3.1). |
| 3.3.3 Error Suggestion | AA | PASS | Mensajes genéricos; no hay corrección determinista que sugerir. |
| 3.3.4 Error Prevention | AA | PASS | La papelera es reversible; no hay pagos ni contratos. |
| 3.3.7 Redundant Entry | A | N/A | Sin formularios multi-paso en admin. |
| 3.3.8 Accessible Authentication | AA | N/A | El login es el de WordPress core. |

### Robusto

| SC | Nivel | Resultado | Evidencia / nota |
|---|---|---|---|
| 4.1.2 Name, Role, Value | A | **FAIL** | Inputs sin nombre accesible (ver 1.3.1); Finder declara `role="listbox"`/`option` pero el foco sigue en el input y no hay `aria-activedescendant` (`Finder.tsx:110-119,140,156`); menú contextual sin `role="menu"` (`Canvas.tsx:951-962`). |
| 4.1.3 Status Messages | AA | **FAIL** | El toast de guardado se pinta sin `role="status"`/`aria-live` (`App.tsx:1698-1701`); el error de Página no se anuncia (`PageManagerModal.tsx:328`). El autosave de la cabecera sí cumple (`Header.tsx:381-390`). |

## 4. Top 10 problemas priorizados

### P0-1 · Labels sin asociación en Ajustes de página
- **Evidencia:** `src/components/PageSettingsModal.tsx:152-160`, `163-175`, `180-193`, `257-268`, `273-298`, `304-318`. Patrón repetido en `SiteSettingsPanel.tsx:269-295` y `SavedTemplatesPanel.tsx:279-300`.
- **Impacto:** un usuario de lector de pantalla oye “edición de texto” sin saber si es título, slug, CSS o plantilla. Bloquea la tarea principal.
- **Corrección:** `useId()` + `htmlFor`/`id` en cada campo (o envolver el control dentro del `<label>`). Añadir `aria-describedby` para las ayudas. Extender el mismo patrón a Site Settings y Plantillas.
- **Dueño:** UX.

### P0-2 · Contraste 2,56:1 en textos auxiliares
- **Evidencia:** `text-slate-400` #94a3b8 sobre blanco/#f8fafc en `PageSettingsModal.tsx:195,319`, `Finder.tsx:134,172,187`, `Canvas.tsx:982,1000,1007`; solo hay remapeo oscuro en `editor-theme.css:1104`.
- **Impacto:** ayudas, contadores y pistas ilegibles para baja visión; incumple AA en la mayoría de superficies.
- **Corrección:** sustituir por `--vbe-muted` (#5b6b82, 5,43:1) o `text-slate-500` (#64748b, 4,76:1) para texto normal; reservar `slate-400` para iconos decorativos. Añadir un token `--vbe-muted-3` si hace falta jerarquía.
- **Dueño:** UX.

### P0-3 · Modales sin semántica de diálogo ni gestión de foco
- **Evidencia:** `PageManagerModal.tsx:174-181` y `PageSettingsModal.tsx:123-130` (sin `role="dialog"`, `aria-modal`, `aria-labelledby`, Escape ni trampa); contraste con los seis modales que sí usan `useModalA11y` (`useModalA11y.ts:45-148`), incluido Finder desde esta iteración (`Finder.tsx:58`).
- **Impacto:** el foco queda detrás del overlay; el lector no anuncia el diálogo y Escape no cierra.
- **Corrección:** migrar ambos a `useModalA11y`, añadir `id` al `<h2>` y `aria-labelledby`, y `initialFocusRef` al primer campo.
- **Dueño:** UX.

### P1-4 · Objetivos táctiles por debajo de 24 px
- **Evidencia:** `editor-theme.css:342-346` (26×22), `StructurePanel.tsx:196-225` (16×16), `Canvas.tsx:860-865` (20×20).
- **Impacto:** difícil pulsar con dedo/temblor; incumple 2.5.8.
- **Corrección:** mínimo 24×24 (mejor 28×28) en `.vbe-segment-btn`, acciones del árbol y barra del canvas; si se mantiene el icono de 12 px, aumentar el padding a 6 px.
- **Dueño:** UX.

### P1-5 · Estados y errores no anunciados
- **Evidencia:** `App.tsx:1691-1694` (toast de `saveStatus`), `PageManagerModal.tsx:328-331` (error). Referencia correcta: `Header.tsx:381-390`.
- **Impacto:** quien no ve la pantalla no sabe si guardó, falló o por qué.
- **Corrección:** `role="status"` + `aria-live="polite"` para el toast; `role="alert"` y foco al mensaje (o `aria-describedby` + `aria-invalid`) para el error de creación/duplicado/borrado.
- **Dueño:** UX.

### P1-6 · Finder: listbox sin `aria-activedescendant`
- **Evidencia:** `Finder.tsx:110-119` (foco en input), `140` (`role="listbox"`), `156` (`role="option"`, `aria-selected`). La trampa y el retorno de foco ya están cubiertos por `useModalA11y` (`Finder.tsx:58`).
- **Impacto:** el lector no anuncia el resultado activo al usar ↑/↓; el patrón ARIA combobox/listbox queda incompleto.
- **Corrección:** `role="combobox"` en el input con `aria-expanded`, `aria-controls` y `aria-activedescendant` al `id` de la opción activa (o mover el foco real a la opción). Añadir `aria-live` al contador de resultados.
- **Dueño:** UX.

### P1-7 · Reflow a 400 % de zoom
- **Evidencia:** `App.tsx:1694`, `editor-theme.css:77,688`, `Header.tsx:175-477`.
- **Impacto:** en pantallas estrechas/zoom alto, canvas y controles quedan fuera de vista sin scroll horizontal accesible.
- **Corrección:** permitir wrap/colapsar grupos de la cabecera, sidebar `min(320px, 100vw)` y canvas con scroll horizontal propio; probar a 320 CSS px.
- **Dueño:** UX (layout) con FS si hay que tocar el wrapper PHP.

### P1-8 · Menú contextual solo con ratón
- **Evidencia:** `Canvas.tsx:951-962` (menú fijo sin `role` ni foco); acciones exclusivas en `Canvas.tsx:922-928`.
- **Impacto:** “Guardar como plantilla” y “Hacer widget global” no son alcanzables de forma fiable con teclado.
- **Corrección:** `role="menu"`/`menuitem`, mover el foco al primer ítem, cerrar con Escape y devolver el foco; añadir las dos acciones al inspector o al menú “Más”.
- **Dueño:** UX.

### P2-9 · Contraste no textual de bordes de campo
- **Evidencia:** `editor-theme.css:34,541` (#e2e8f0 sobre #fff = 1,23:1).
- **Impacto:** el límite del input desaparece para baja visión; incumple 1.4.11.
- **Corrección:** borde `#94a3b8` (2,56:1) o `#64748b` (4,76:1) en reposo, manteniendo el foco actual de 6,29:1.
- **Dueño:** UX.

### P2-10 · Cabecera de fila en la matriz de roles
- **Evidencia:** `includes/core/permissions.php:195` (`<td>`), checkbox con `aria-label` en `:204`.
- **Impacto:** navegación por tablas pierde la relación fila/columna; el `aria-label` lo mitiga.
- **Corrección:** `<th scope="row">` para el rol y `<caption class="screen-reader-text">` en la tabla.
- **Dueño:** FS.

**Además (P2):** falta `<h1>` y landmarks `nav`/`complementary` propios en el shell (`Header.tsx:181`, `Sidebar.tsx:144`, `App.tsx:1899`); `prefers-reduced-motion` está bien cubierto (`editor-theme.css:1246-1254`); el patrón de labels sin asociar también afecta a Site Settings y Plantillas; el arrastre para reparentar sigue sin alternativa de teclado.

## 5. Checklist reutilizable para releases

Marcar en cada release; cualquier FAIL de la columna “gate” bloquea el GO de
accesibilidad.

### Transversal
- [ ] `npm test` verde y `npx tsc --noEmit` sin errores.
- [ ] axe (dashboard + editor) sin `serious`/`critical` (`npm run test:e2e`).
- [ ] Zoom 200 % y 400 % sin pérdida de contenido ni scroll bidireccional.
- [ ] Solo teclado: recorrer cabecera → sidebar → inspector → canvas → modales → Finder y volver.
- [ ] Foco visible en todos los controles y nunca tapado por sticky/overlay.
- [ ] `prefers-reduced-motion` respetado en editor y frontend.

### Editor
- [ ] Todo `<input>/<select>/<textarea>` tiene `label` asociado o `aria-label`.
- [ ] Todos los modales: `role="dialog"`, `aria-modal`, título, foco inicial, trampa, Escape y retorno de foco.
- [ ] Toasts/errores con `role="status"`/`role="alert"`.
- [ ] Objetivos ≥24×24 px (incluidos iconos de árbol y canvas).
- [ ] Menú contextual y acciones exclusivas accesibles por teclado.
- [ ] Finder anuncia la opción activa y restaura el foco.
- [ ] Texto normal ≥4,5:1; texto grande ≥3:1; bordes de control ≥3:1.
- [ ] Sin `text-slate-400` en texto funcional en tema claro.
- [ ] Canvas y árbol: `role`, `aria-label`, `aria-expanded/selected`, flechas, Enter, Supr y Escape.
- [ ] `<h1>` presente y jerarquía de encabezados sin saltos.

### Administración
- [ ] Inicio/Ajustes/Envíos/Roles/Breakpoints/Auditoría/Forms: un `<h1>`, tablas con `caption` y `scope`.
- [ ] Formularios con `label for`/`id` y ayudas con `aria-describedby`.
- [ ] Avisos de guardado y error anunciados (`notice` no basta sin recarga).
- [ ] Breakpoints dinámicos con `aria-label` por fila (ya existe).
- [ ] Enlaces con propósito claro (“Ver datos”, “Descargar”) y sin “clic aquí”.

### Evidencia mínima para cerrar P2-03
- [ ] Informe con tabla A/AA, capturas de axe y lista de excepciones aceptadas.
- [ ] Prueba con NVDA o VoiceOver en los 3 flujos críticos (abrir página, editar texto, publicar).
- [ ] Los 10 puntos de este informe con issue, dueño y release objetivo.

## 6. Riesgos y siguiente paso

- **Riesgo alto:** los labels y el contraste afectan a todas las pantallas del editor; un arreglo parcial deja la fase en NO-GO.
- **Riesgo medio:** reflow y text spacing pueden requerir cambios de layout en `editor-theme.css` y en el wrapper PHP; coordinarlos con UX/FS en una sola rama.
- **Riesgo bajo:** roles/tablas del admin son cambios PHP localizados y sin migración de datos.
- **Siguiente paso:** llevar P0-1 a P0-3 a una rama de UX, ejecutar `npm run test:e2e` con staging y repetir esta tabla. El arnés ya está versionado y se omite limpiamente sin variables `VB_E2E_*`.
