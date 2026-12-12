# QA de seguridad y E2E — 1.10.1 (2026-12-12)

Entorno: `https://darkblue-flamingo-706734.hostingersite.com` con Velocita
Builder **1.10.1**, WordPress 7.x, WooCommerce activo y MCP desactivado al
cierre.

## Resultados

| Frente | Resultado |
|---|---|
| PHP unit | 89 OK / 0 fallos |
| Principios estáticos | 46/46 |
| TypeScript | `tsc --noEmit` OK |
| Catálogo MCP | 93 widgets, `catalog:check` OK |
| `npm audit` | 0 vulnerabilidades |
| WordPress staging | backend hardening 39, MCP abilities 30, servidor 24, seguridad 19, smoke 28, SEO 50 |
| E2E staging | **43/43** (incluye formulario publicado y axe) |
| axe admin/editor | 0 graves/críticas en 8 pantallas |
| Home | 200, 66.201 bytes, sin base64 gigante |
| Plantilla `velocita_layout/menu` | 404 |
| `wp-json/wp/v2/velocita_layout` | 404 |
| Sitemap de plantillas | 404 y excluido del índice |

## MCP por HTTP

14/14 comprobaciones:

- Sin `Authorization` → **401**.
- Basic inválido → **401**.
- Basic válido → **200**, `tools/list` con **15** tools.
- Solo cookie de WordPress → **401** (no CSRF por cookie).
- `initialize` responde `2025-06-18`.
- Cabeceras `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`.
- Escritura con `read_only=1` → error 403 (no crea documento).
- `publish` con `allow_publish=0` → error 403.
- JSON inválido → error JSON-RPC, sin fatal.
- Payload > 2 MB → **413**.
- GET → **405**.
- Con MCP desactivado, Basic válido → **403**.

## Permisos y CSRF

- AJAX `velocita_list_pages` sin nonce → **403/-1**.
- El mismo AJAX con nonce → **200**.
- Editor bloqueado en Roles, MCP, Ajustes y Auditoría → **403**.
- Editor no puede guardar design system → `Permisos insuficientes`.
- Archivo de envío en `uploads/velocita-private/...` → **403**.
- Path traversal en archivos de envío → rechazado (test PHP).

## Formularios

- Sin nonce → **403**.
- Email inválido → error de validación.
- Honeypot → respuesta neutra sin procesar.
- Rate limit > 5/min → **429**.
- Formulario renderizado: `id` + `label[for]` en todos los campos, honeypot
  fuera del árbol de accesibilidad.
- axe sobre `form.vb-form`: **0 violaciones** tras corregir el contraste del
  botón de envío (`#6366f1` → `#4338ca`).

## Hallazgo corregido

La única regresión encontrada fue el contraste del botón de envío
(`color-contrast`, serious). Se corrigió en **1.10.1** y se volvió a ejecutar
axe y E2E.

## Limpieza

- Usuarios `qasec27` y `qaeditor27` eliminados.
- Application Password temporal eliminada con el usuario.
- Página temporal de formulario eliminada.
- Envíos y transients de rate limit de prueba eliminados.
- Archivo privado de prueba eliminado.
- MCP queda **desactivado**, read-only y sin publicación.
- `users=1`, `pages=10`.

## Límites

- No se ejecutó pentest externo ni prueba de carga.
- No se validó con NVDA/VoiceOver real.
- El error de permiso MCP es genérico (`ability_invalid_permissions`); no
  filtra detalles, pero el cliente no distingue read-only de falta de
  capability.
