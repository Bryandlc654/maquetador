# QA · Evidencia Stage 3 — Accesibilidad del inspector

Fecha: 2026-11-29. Editor real en WordPress de pruebas.

## Verificado

- Dos `tablist` (Sidebar e Inspector) con `role=tab`, `aria-selected`,
  `aria-controls`, `tabIndex` correcto y paneles `role=tabpanel`.
- Pestañas de estado Normal/Hover/Active/Focus con `aria-selected`.
- Flechas en pestañas: el cálculo usa la pestaña **enfocada**; corregido el caso
  de foco sobre una pestaña no seleccionada (antes saltaba dos).
- Etiquetas `htmlFor/id` en controles del inspector y `aria-describedby` en
  ayudas; sin `text-slate-400` en labels (contraste a `slate-600`).
- ColorPicker: `aria-haspopup="dialog"`, `aria-expanded`, popover `role=dialog`,
  Esc cierra y devuelve el foco al botón.
- Botones solo-icono con `aria-label`/`title`; foco visible de 2 px.
- Consola sin errores; `tsc`, build y `npm test` verdes.

## Pendiente

- Checklist WCAG formal y prueba con lector de pantalla.
- Campos muy específicos de paneles avanzados con etiqueta visual adyacente.
- Contraste medido automáticamente en todos los estados.
