# QA · Evidencia Stage 2A.2 — Categorías

Fecha: 2026-11-29. WordPress de pruebas.

## Editor real

- 10 controles de categoría con tri-state y `aria-checked` correcto.
- Desactivar un widget individual usado → categoría **Texto** pasa a `mixed`
  (“Algunos”).
- Clic en `mixed` activa todos; segundo clic muestra aviso agregado:
  “La categoría «Texto» desactivará 5 widget(s) usados (total de usos: 11)”.
- Confirmar + Guardar desactiva los **10** widgets de Texto:
  `heading, paragraph, blockquote, button, icon_box, accordion, tabs, cta,
  icon_list, animated_headline`.
- Reactivar categoría + Guardar restaura `disabled=[]`.
- Persistencia verificada; estructurales siguen bloqueados; sin errores de
  consola.
- Opciones QA limpias y usuario temporal eliminado.

## Integración

- `tests/wp/element-manager.php`: 20/0 (sin cambios de backend).
- `npm test`: 38 tests PHP, 46/46 principios.
- `npm run build:wp`: OK.
