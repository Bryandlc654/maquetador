# QA · Interacción de widgets — Velocita Builder 1.6.1

**Fecha:** 2026-11-29. **Entorno:** staging
`https://darkblue-flamingo-706734.hostingersite.com` con `qaadmin20`.
**Alcance:** editor, Canvas, historial, Page Manager y paneles nuevos.
**Seguridad:** cada test crea una página local (`page-<id>`, solo estado del
editor) y no pulsa Publicar/Actualizar; no se tocó ninguna página real.

## Bugs encontrados y fixes

| # | Sev. | Bug y causa | Fix |
|---|---|---|---|
| 1 | S2 | **Duplicar un hijo requería dos undo.** `handleDuplicateElement` hacía `pushHistory()` y después `handleUpdateElement()`, que ya crea un `UpdateElementCommand`: dos entradas para una acción. El primer undo quitaba el clon; el segundo no hacía nada; el tercero borraba el hijo original. | `src/App.tsx`: el snapshot solo se registra en la rama de elementos raíz; los hijos usan el comando único de `handleUpdateElement`. Validado en local: 3→2→1→0. |
| 2 | S3 | **El auto-scroll al arrastrar no funcionaba.** `handleDragOver` hacía `scrollBy` sobre `#canvas-inner` (overflow visible, no es el scroller) y medía los bordes sobre el contenido completo, así que en páginas altas solo reaccionaba al final del documento. | `src/components/Canvas.tsx`: se usa el contenedor padre como scroller y sus bordes como scrollport. Validado en local: `scrollTop` 120→130→120. |
| 3 | S3 | **Toolbar flotante recortada en el borde superior.** El toolbar `absolute -top-7` del primer nodo queda fuera del scrollport interno del Canvas; Playwright/`elementFromPoint` confirman que el contenedor intercepta el click. Duplicar/eliminar siguen disponibles en el inspector. | No corregido: exigiría cambiar la posición/espaciado del chrome (fuera del límite “no cambiar diseño”). Recomendación UX: safe-area o reposicionar el toolbar cuando el nodo toca el borde. |

La regresión reportada (3 copias al arrastrar Section/Container) **no
reproduce**: `handleDrop` detiene la propagación y el test existente inserta 1.

## Tests añadidos

`tests/e2e/widgets.spec.ts` (13 casos): click de tile (Section, Container,
Heading, Price List), drag de Heading a Section con padre correcto, drag entre
contenedores sin duplicar/perder, duplicar Section con hijos e ids únicos,
borrar + undo/redo, insertar + undo/redo sin fantasmas, Price List
(añadir/quitar), Hotspot (punto + coordenadas X/Y), SoundCloud (URL inválida y
válida), Testimonial Carousel y Progress Tracker (añadir/quitar). Todos
comprueban `console.error` y `pageerror`.

También se añadió `support/global-setup.ts`: un solo login por ejecución y
storage state reutilizado, en lugar de 19 logins (menos latencia y rate limit).

## Comandos y resultados

- `npx tsc --noEmit`: OK.
- `npm test`: 63 PHP OK / 0 fallos; 46/46 principios.
- `npm run build:wp`: OK (7,45 s; `app-Cp4VRNSS.js`).
- `npm run test:e2e`: **18 passed, 1 skipped** (2,9 min). axe: 0 violaciones
  graves/críticas en dashboard y editor.

El skip es `duplicar un hijo se deshace en un solo paso`: el staging sirve el
build anterior (`app-sFrQu-yo.js`) y el fix aún no está desplegado. Está
validado con Vite local y pasará al publicar el nuevo `dist-wp`.

## Riesgos y pendientes manuales

- **Deploy pendiente:** staging no refleja `src/`; los dos fixes están en el
  build local, no en el sitio. No se desplegó por límite explícito.
- Los tests usan `DragEvent` sintético con `clientX/clientY = 0`: no cubren el
  índice exacto al soltar ni el arrastre táctil.
- Casos manuales: arrastre real con ratón, auto-scroll en página larga, toolbar
  del nodo superior, iframe real de SoundCloud en frontend, tooltips de Hotspot,
  persistencia tras publicar/recargar, lector de pantalla y estrés de dobles
  clicks.
- `a11y.spec.ts` excluye el contenido del usuario (`#canvas-inner`); no evalúa
  los widgets insertados.
