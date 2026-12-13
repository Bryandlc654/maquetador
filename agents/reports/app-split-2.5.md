# Split de App.tsx — Velocity Builder 2.5.0

## Resultado

- `src/App.tsx`: **2.465 → 706 líneas** (-71 %), sin cambios de UI, textos, `data-*` ni aria.
- Nuevos módulos: 9 hooks y 4 módulos de componentes (1.363 líneas en total).

## Módulos extraídos

**`src/hooks/editor/`**
- `useEditorModals.ts`: 16 estados de visibilidad de paneles/modales.
- `useElementActions.ts`: CRUD de elementos, multiselección, portapapeles, mover/reparentar, estilos copiados.
- `useInsertActions.ts`: layouts, plantillas, starter kits y marketplace.
- `useLinkedEntities.ts`: componentes, widgets globales y plantillas enlazadas (insertar, desvincular, sincronizar, editar en página temporal).
- `usePagePersistence.ts`: guardar/publicar, autosave asíncrono de copia local, backup, import/export JSON-HTML-kit, regenerar CSS.
- `usePageActions.ts`: seleccionar/crear/duplicar/papelera/ajustes y búsqueda paginada del PageManager.
- `useFinderCommands.ts`: comandos del Finder + registro en `finderRegistry`.
- `useEditorShortcuts.ts`: atajos de teclado y detección de arrastre.
- `types.ts`: alias compartidos (`EditorDispatch`, `PagesDispatch`, `PushHistory`, `SetElementsForActivePage`).

**`src/components/editor/`**
- `elementDefaults.ts`: `buildNewElement` y normalización de imports JSON.
- `elementTreeOps.ts`: búsqueda, inserción, movimiento y `moveElementTo` puros.
- `pageSummary.ts`: `summaryToPage`.
- `EditingBanners.tsx`: bandas de edición de componente/plantilla.

## Dependencias

Cada hook recibe contexto, dispatchers, setters de selección, historial y modales como parámetros explícitos; los callbacks se memoizan con `useCallback`. Mantienen el orden original de operaciones: backup local → historial → mutación → selección/avisos. Se conservó el uso del árbol vivo (`editorState.activeElement`) para copiar estilos e insertar componentes, igual que antes.

## Verificación

- `npx tsc --noEmit`: OK.
- `npx eslint` sobre archivos tocados: 0 errores y 0 avisos.
- `npx vitest run`: 90/90 (9 archivos; nuevo `tests/js/editor-split.test.ts` con 11 pruebas de árbol, defaults y summaries).
- `npm run verify:principles`: **46/46** (se añadieron `src/hooks/editor` y `src/components/editor` a `SPLIT_MODULES` para `src/App.tsx`).
- `npm run build:wp` y `npm run budget`: OK (app chunk 601,6 KB / 700 KB; inicial 841,4 KB / 900 KB).

## Riesgos

- No se ejecutaron E2E ni wp-env: la paridad se validó con revisión del JSX (solo cambian la IIFE de export y las bandas) y comparación de literales (0 textos perdidos).
- Los hooks dependen del contexto de `AppProvider`; cualquier cambio futuro en sus firmas debe propagarse a `App.tsx`.
- `moveElementTo` conserva la guarda anti-pérdida de datos y el ajuste de índice del mismo padre; cubierto por tests unitarios.
- El build deja `dist-wp/` regenerado (ignorado por git). Sin commit ni deploy.
