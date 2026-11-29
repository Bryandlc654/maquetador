# QA · Evidencia Stage 2B — Landing pages

Fecha: 2026-11-29. Entorno: WordPress de pruebas (backup previo).

Test: `tests/wp/landing.php` (23 aserciones).

```bash
wp eval-file tests/wp/landing.php --user=<id-admin>
```

Resultado: **23 OK, 0 fallidos**, exit 0.

## Cobertura verificada

| Caso | Resultado |
|---|---|
| `save_page` canvas + hide_title=1 | Meta persistida, body class `velocita-layout-canvas` + `velocita-hide-title`, `the_title` vacío, `template-velocita.php` |
| `save_page` full_width + hide_title=0 | Sin class hide-title, `the_title` visible, `template-velocita-page-full.php` |
| Layout inválido (`grid`) | Normalizado a `default`, sin hide-title, template conservado |
| Theme Builder activo | `default` usa `template-velocita-full.php` (wrapper), registrado en el test |
| Autor sin `edit_post` | No guarda layout ni hide_title |
| Limpieza | Página, revisiones, CSS, autor y auditoría eliminados |

## Notas

- El tema actual no imprime H1 de página; el test valida la mecánica
  (`the_title`, body class, template), no el HTML visual del tema.
- Si un tema/plugin filtra `the_title`, revisar ese filtro en la QA visual.
- Pendiente: repetir sobre el build de Stage 1B y archivar salida.
