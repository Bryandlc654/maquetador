# QA · Evidencia Stage 3 — SEO por página

Fecha: 2026-11-29. WordPress de pruebas.

## Integración

`tests/wp/seo.php` → **50 OK, 0 fallidos**.

Cubre persistencia, `saved_pages`, title/description/canonical/robots/OG/Twitter,
XSS, canonical relativo/externo/inválido, noindex, permisos sin `edit_post`,
contextos (admin/feed/REST/no singular) y limpieza.

## Página real

Página temporal con los 5 campos SEO:

- `<title>SEO QA | Velocita</title>`.
- `meta description`, canonical absoluto del sitio y `noindex`.
- Open Graph y Twitter una sola vez; sin duplicados.
- Edición desde Page Settings y **Actualizar**: meta y `<title>`/OG se
  actualizan tras guardar.

## Editor

- **Ajustes de página → SEO**: vista previa, contadores 60/160, canonical, imagen
  OG con media picker y toggle noindex.
- Valores cargados desde `saved_pages`; sin alerts nativos.

## Riesgos

- AIOSEO/SEOPress/The SEO Framework/SmartCrawl/Slim SEO solo evitan duplicados;
  el mapeo de sus meta keys queda pendiente.
- SEO se guarda con Publicar/Actualizar, no con autosave.
