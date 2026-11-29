# QA · Evidencia Stage 2D — 5 widgets

Fecha: 2026-11-29. WordPress de pruebas.

## Integración

- `tests/wp/widgets.php`: **86 widgets, 430 renders, 0 fatales/warnings**.
- `tests/php/unit.php`: **38 tests OK**, incluidos XSS/URLs/shortcode de los 5.
- `tests/wp/shortcode-preserve.php`: **3 OK, 0 fallidos**.

## Página real

Los 5 widgets renderizan en frontend y editor:

| Widget | Evidencia |
|---|---|
| Icon List | `vb-icon-list`, lista semántica, iconos allow-list |
| Image Box | `vb-image-box`, `loading="lazy"`, alt y enlace `_blank` |
| Animated Headline | `vb-animated-headline--underline`, reduced motion |
| Table of Contents | `vb-toc`, niveles y anclas |
| Shortcode | `vb-shortcode`, editor avisa que no se ejecuta |

## Editor

- Paleta con “Lista de iconos”, “Image Box”, “Titular animado”, “Tabla de
  contenidos” y “Shortcode”.
- ListItemsPanel: añadir, icono y texto; canvas actualiza.
- Shortcode visible para admin; gating por `code` en cliente y servidor.

## Risk cerrado

Un autor sin `unfiltered_html` guarda un post con shortcode existente y este se
conserva; si intenta cambiarlo, se guarda vacío. Regresión cubierta.
