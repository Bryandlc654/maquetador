# QA · Evidencia Stage 3 — Accesibilidad del Canvas

Fecha: 2026-11-29. Editor real en WordPress de pruebas.

## Verificado

- 3 wrappers con `role="group"`, `class="velocita-canvas-node"`,
  `tabIndex=0`, `data-el-id` intacto y `aria-label` útil
  (“Encabezado: Canvas A11y”, “Parrafo: Parrafo editable”).
- Enter selecciona (`aria-current=true`); Escape limpia la selección.
- Supr elimina el nodo (3 → 2) sin errores de consola.
- Edición de texto: Backspace dentro del `contenteditable` **no** borra el
  elemento (3 → 3).
- Botones de la barra inline con `aria-label`/`title`; iconos decorativos
  ocultos.
- Foco visible definido con `--vbe-focus`; la selección sigue usando
  `box-shadow`.

## Pendiente

- Paneles/controles del inspector.
- Contraste WCAG completo y prueba con lector de pantalla.
- Restaurar foco al nodo siguiente tras borrar con teclado.
