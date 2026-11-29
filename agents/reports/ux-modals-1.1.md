# Migración de modales al shell vbe-* (1.1)

## Modales migrados
`RevisionsModal`, `ClassManagerModal`, `VariablesManagerModal`, `PopupTriggersModal`, `DisplayConditionsModal` y `ComponentsManagerModal` usan ahora `vbe-overlay`, `vbe-modal` (ancho propio), cabecera con `vbe-modal-icon`/`title`/`sub`, cuerpo `vbe-modal-body` con scroll (o `is-flush` en los gestores de dos columnas) y pie `vbe-modal-footer` con jerarquía secondary/primary. Se sustituyeron cabeceras oscuras y pies ad-hoc, chips 8–9 px, listas y controles por `vbe-row-item`, `vbe-page-row`, `vbe-choice`, `vbe-badge`, `vbe-iconbtn` (incluye `is-primary`, `is-danger`, `vbe-iconbtn-sm`), `vbe-field` (con `is-include`/`is-exclude`/`is-narrow`) y `vbe-code`. En Class/Variables las acciones de cada fila ya no dependen de `hover`, por lo que son visibles con teclado.

`ExportModal` es la excepción documentada: es un espacio de trabajo sin `onClose` y sin imports en el proyecto. Se migró su presentación (superficies, tarjetas, botones, vacíos y tipografía) pero **no** se envolvió en overlay, porque no existía un camino de cierre y hacerlo habría cambiado el comportamiento.

## Helper de accesibilidad
Nuevo `src/components/ui/useModalA11y.ts`:
- Foco inicial en el diálogo (`tabIndex=-1`), configurable con `initialFocusRef`; evita que Enter dispare una acción primaria.
- Trampa de foco Tab/Shift+Tab sobre elementos visibles.
- Escape cierra, salvo que el foco esté en un diálogo anidado (popover de `ColorPicker`), que conserva su propio cierre.
- Bloqueo de scroll del body con contador para modales apilados.
- Restaura el foco al disparador (comprobando `isConnected`).
- Un solo listener por apertura; no duplica listeners ni altera el cierre por overlay existente.

Aplicado a los seis modales con `role="dialog"`, `aria-modal="true"`, `aria-labelledby` al título (`vbe-*-title`) y `ref` en el contenedor. En Components las pestañas reciben `role="tab"`, `aria-selected`, `aria-controls` y el cuerpo `role="tabpanel"`.

## Contraste y legibilidad
En `editor-theme.css` se añadieron remapes oscuros para `sky`, `rose` y `pink` (fondo y texto) reutilizando los tokens de acento y peligro, y se extendieron `emerald`/`red`/`amber` a los tonos 800–900 y a sus bordes. Etiquetas y ayudas quedan en 10 px; los avisos de permisos subieron a 11 px y los textos funcionales usan `vbe-btn` (11–11,5 px) o `text-[11px]`. El foco visible se mantiene vía `vbe-focus` en botones, inputs y enlaces.

## Archivos
`src/components/{Export,Revisions,ClassManager,VariablesManager,PopupTriggers,DisplayConditions,ComponentsManager}Modal.tsx`, `src/components/ui/useModalA11y.ts`, `src/editor-theme.css`.

## Comandos
- `npx tsc --noEmit`: OK.
- `npm run build:wp`: OK (CSS 94,53 kB; aviso de chunk >500 kB preexistente).
- `npm test`: 41 PHP OK / 0 fallos, 46/46 principios.

## Riesgos
- El foco inicial en el contenedor exige un Tab para llegar al primer control; si QA prefiere campo directo, usar `initialFocusRef`.
- Escape dentro de un `<select>` nativo podría cerrar el modal (no detectable de forma fiable).
- `ExportModal` mantiene estructura de panel hasta que se decida su retirada o se le añada cierre.
- Sin verificación en navegador: pendiente QA visual de scroll interno y de la trampa de foco real.
