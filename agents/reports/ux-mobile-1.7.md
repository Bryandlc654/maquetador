# Responsive real y zoom 400 % + bugs QA (1.7)

## Auditoría (Playwright sobre el build)
| Ancho | Header | Sidebar | Canvas | Overflow X |
|---|---|---|---|---|
| 320 | 106 px | 320×320 | 320×374 | No |
| 360 | 106 px | 360×320 | 360×374 | No |
| 480 | 106 px | 480×360 | 480×334 | No |
| 768 | 79 px | 320 | 448 | No |
| 1024/1440 | 52 px | 320 | resto | No |

`document.scrollWidth == innerWidth` en todos; sin scroll horizontal de página.

## Correcciones
- **Header**: etiquetas secundarias ocultas ≤900 px (con `aria-label`); ≤480 los grupos ocupan fila completa; marca visualmente oculta ≤380 (patrón sr-only, el `h1` sigue accesible); “Vista:” se oculta ≤380.
- **Sidebar**: `min(320px, 100%)`; ≤700 se apila sobre el canvas, 45 vh (40 vh ≤380) con scroll propio; canvas ≥220 px. Tabs, buscador y tiles caben a 320.
- **Modales**: `max-height` con `100dvh` menos barra; cabecera/pie con wrap; filas y chips con wrap (Page Manager ya no desborda); split de Clases/Variables se apila ≤700.
- **Toast**: en móvil pasa abajo para no tapar la cabecera.
- **Nota móvil** en la paleta: scroll separado y atajos con teclado físico.

## Bugs QA
1. **Barra de WordPress**: `.vbe-overlay` usa `padding-top: calc(var(--wp-admin--admin-bar--height, 0px) + 32px)` y `+ 8px` ≤700. Con barra emulada de 46 px: modal a `top=54` y “Nueva pagina” en 67 (visible). Desktop con 32 px: `top=64` (sin cambios). Demo: 32 px. Cubre Page Manager, Page Settings, Design Kit y Element Manager.
2. **Targets de Section**: “Agregar/Eliminar seccion” pasan de `p-0.5` a `p-1.5`: **24×24** medidos, icono 12 px, toolbar compacta y `aria-label` intacto.

## Dark mode
Reglas con tokens; capturas a 360 en claro/oscuro: cabecera, sidebar, tabs, tiles y canvas legibles y sin overflow. El canvas sigue claro por aislamiento.

## Archivos
`editor-theme.css`, `Header.tsx`, `App.tsx`, `PageManagerModal.tsx`, `ClassManagerModal.tsx`, `VariablesManagerModal.tsx`, `sidebar/WidgetsPanel.tsx`, `canvas/renderWidgetContent.tsx`.

## Verificación
- `npx tsc --noEmit`: OK.
- `npm run build:wp`: OK (CSS 100,86 kB).
- `npm test`: 66 PHP OK / 0 fallos, 46/46 principios.
- Playwright (sin specs): 320/360/480/768/1024/1440 sin overflow; modales de Páginas y Clases sin scroll horizontal a 320; footer visible; targets 24×24.

## Riesgos
- Cabecera móvil en dos filas (106 px): compromiso para no ocultar funciones.
- Ocultar etiquetas ≤900 depende de los `aria-label` añadidos.
- En demo sin barra el modal sube de 64 a 32 px (estético).
- El canvas conserva scroll interno; en apaisado bajo el workspace también desplaza.
- Barra admin emulada por CSS: falta validación en WordPress real y con lector de pantalla.
