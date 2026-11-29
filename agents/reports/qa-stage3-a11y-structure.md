# QA · Evidencia Stage 3 — Accesibilidad del árbol

Fecha: 2026-11-29. Editor real en WordPress de pruebas.

## Verificado

- `role="tree"` con 6 `treeitem`, niveles 1/2/3 y un único `tabIndex=0`.
- `aria-expanded` en nodos con hijos y `aria-selected` al seleccionar.
- Flecha abajo/arriba mueve el foco entre nodos visibles.
- Flecha derecha entra al primer hijo; izquierda vuelve al padre.
- Enter selecciona (`aria-selected=true`).
- Supr elimina un nodo normal: 6 → 5 elementos, sin errores de consola.
- Anillo de foco `:focus-visible` definido en CSS (2 px, offset 2 px).
- Sin cambios en el orden o diseño visual.

## Pendiente

- Canvas y controles del inspector con teclado/ARIA.
- Contraste y checklist WCAG completa.
- Verificar lector de pantalla real (NVDA/VoiceOver).
