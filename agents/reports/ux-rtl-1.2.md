# RTL del editor y cierre de dark mode (1.1.1)

## Estrategia RTL
Nuevo `useEditorDirection`: detecta RTL por `velocita_wp_config.is_rtl`, `dir` en `<html>`, `<body>` o el contenedor de montaje (`#velocita-builder-root`/`#root`), con `MutationObserver` para hidrataciones tardías. `App.tsx` aplica `dir` y `data-vbe-dir` solo a `#app-root`.

Con `dir="rtl"`, flex/grid y los márgenes de Tailwind v4 (`space-x` ya es lógico) se voltean solos. Se convirtieron a lógico los restos propios: `border-inline-end` (sidebar), `inset-inline-start/end` (menús), `padding-inline` (buscador y `select`), `text-align: start` (menús, filas, opciones). En componentes se sustituyeron `ml-auto`→`ms-auto`, `left/right`→`start/end`, `pl/pr`→`ps/pe`, `border-r`→`border-e`, `text-left`→`text-start`.

Iconos: se reflejan `chevron-left/right` y `arrow-left/right` dentro de header, sidebar, inspector, modales y menús; undo/redo, flechas verticales y acciones no se tocan. El popover de Estructura recibe reglas RTL para buscador y contenido; su anclaje x sigue en coordenadas LTR (limitación conocida). El canvas no se fuerza: hereda `dir` del sitio.

## Superficies dark verificadas
| Superficie | Estado |
|---|---|
| Command palette (Finder) | PASS (+`ring-slate`) |
| Toasts | N/A: no existe sistema global; banners ámbar/verde/rojo usan tokens |
| ColorPicker (popover) | PASS; etiquetas 8→10 px |
| SavedTemplatesPanel + preview | PASS; preview ahora es diálogo |
| GlobalDesignPanel | PASS (compat) |
| SiteSettingsPanel | PASS; campos a `vbe-field` |
| Ajustes de página | PASS |
| Menús contextuales | PASS por diseño: dentro del canvas quedan claros |
| Estados vacíos | PASS (`vbe-empty` y `bg-slate-50`) |

Añadidos: `divide-slate-*`, `ring-slate-*`, `border-slate-50`, variantes `bg-slate-50/60` y `hover:bg-slate-50/70`, y `emerald/red/amber 800-900`.

## A11y (P2-03)
- Labels en botones icon-only: cierres de SavedTemplates y SiteSettings, acciones de fila de PageManager y “quitar imagen” de Ajustes; iconos con `aria-hidden`.
- `aria-live` de autosave verificado en Header; contadores de SEO ya lo tenían.
- Finder, SavedTemplates, su preview y los seis modales migrados usan `useModalA11y`: foco inicial, trampa Tab, Escape, scroll bloqueado y foco devuelto al disparador. Dos instancias nunca comparten trampa (el panel se desactiva al abrir el preview).
- Foco visible global (`--vbe-focus`) en botones, campos y enlaces.

## Archivos
`src/App.tsx`, `src/hooks/useEditorDirection.ts`, `src/editor-theme.css`, `Finder.tsx`, `SavedTemplatesPanel.tsx`, `SiteSettingsPanel.tsx`, `PageManagerModal.tsx`, `PageSettingsModal.tsx`, `ColorPicker.tsx`, `WidgetsPanel.tsx`, `ElementManagerModal.tsx`, `DesignKitModal.tsx`, `Class/Variables/Components/DisplayConditions`.

## Comandos
- `npx tsc --noEmit`: OK.
- `npm run build:wp`: OK (CSS ~96 kB; aviso de chunk >500 kB preexistente).
- `npm test`: 41 PHP OK / 0 fallos, 46/46 principios.

## Riesgos
- `is_rtl` puede reflejar el locale del admin y no el del sitio: si difieren, el canvas heredaría RTL. Haría falta un flag de sitio para aislarlo.
- El popover de Estructura mantiene su `left` calculado en JS.
- Componentes no migrados conservan utilidades físicas aisladas (`pl-`, `right-`), corregidas solo donde afectaban al shell.
- Sin navegador: pendiente QA visual RTL real (menús, trampa de foco, scroll) y contraste fino en oscuro.
