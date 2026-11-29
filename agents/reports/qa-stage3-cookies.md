# QA · Evidencia Stage 3 — Consentimiento de cookies

Fecha: 2026-11-29. WordPress de pruebas.

## Integración

`tests/wp/cookies.php` → **61 OK, 0 fallidos**.

Cubre enabled/disabled, banner/enlace, cookie y API, opt-in en HTML, saneado de
URL/textos, permisos y restauración del design system.

## Editor y frontend real

- Sitio → Cookies: activar, mensaje, botones, URL `/politica-de-cookies`,
  posición inferior, 180 días, analítica y marketing.
- Guardado correcto en `velocita_design_system` y URL normalizada a absoluta.
- Sin cookie: banner con Aceptar todo / Rechazar no esenciales / Preferencias /
  Política.
- Aceptar: cookie `velocita_consent`, `has('analytics')=true`,
  `has('marketing')=true`, banner oculto.
- Rechazar: cookie necesaria, analítica/marketing `false`, banner oculto.
- `VelocitaConsent.clear()`: borra cookie, reabre banner y devuelve `false`.
- Sin errores de consola. Opción restaurada y usuario temporal eliminado.

## Límites

- Activa scripts `type="text/plain" data-vb-consent="analytics|marketing"`.
- No es un CMP certificado: no bloquea scripts no marcados, iframes, píxeles ni
  cookies de tema/plugins.
- `clear()` no deshace scripts ya ejecutados.
