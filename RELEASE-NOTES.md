# Velocita Builder 1.0.0

Fecha: 2026-11-29 · Licencia: GPLv2 o posterior · WordPress 6.0+ · PHP 8.0+.

## Lo incluido

- **Editor visual** con 86 widgets, undo/redo, autosave real, revisiones,
  i18n y build por chunks. El frontend sigue siendo SSR en PHP, sin React.
- **Section y Container** con Flexbox/Grid, fondos, video, overlay, divisores,
  enlaces y responsive por dispositivo.
- **Element Manager**: activar/desactivar widgets y categorías por sitio,
  ocultación por rol, supresión del HTML publicado y contador de uso.
- **Landing pages**: canvas sin cabecera/pie, ancho completo y ocultar título.
- **Design kit**: export/import de design system, clases y variables con
  preview, estrategias Mantener/Sobrescribir/Copia y rollback.
- **5 widgets nuevos**: Icon List, Image Box, Animated Headline, Table of
  Contents y Shortcode protegido por `code`.
- **SEO por página**: título, descripción, canonical, OG, Twitter y noindex;
  integración sin duplicados con Yoast y Rank Math.
- **Consentimiento de cookies**: banner SSR, analítica/marketing, cookie,
  API `VelocitaConsent` y scripts opt-in marcados.
- **Accesibilidad**: árbol y Canvas con teclado/ARIA, inspector con labels y
  contraste, foco visible y dark mode base con toggle.

## Calidad

- 41 tests PHP unitarios.
- 46/46 comprobaciones de principios.
- WordPress: smoke 28/0 · widgets 86/430 renders/0 warnings · stage1 23/0 ·
  landing 23/0 · element-manager 20/0 · design-kit 75/0 · SEO 50/0 ·
  shortcode 3/0 · cookies 61/0.
- PHP lint 41 archivos.
- CI GitHub Actions en verde (tests + build + ZIP).
- ZIP portable con `readme.txt`; instalado y verificado en WordPress de pruebas.

## Instalación

1. `npm run package:wp`.
2. Instalar `dist-plugin/velocita-builder.zip` en WordPress o
   `wp plugin install dist-plugin/velocita-builder.zip --force --activate`.
3. Verificar home, una página con Section/Container, tienda (si WooCommerce) y
   el editor.

## Límites conocidos (previstos para 1.1)

- **RTL/multisite**: no completos; el editor y el frontend asumen LTR.
- **Dark mode**: base y toggle funcionan; falta auditar todos los modales y
  estados.
- **SEO avanzado**: AIOSEO/SEOPress/The SEO Framework solo evitan duplicados;
  falta mapear sus meta keys.
- **WCAG**: accesibilidad implementada en Estructura/Canvas/Inspector; falta
  checklist formal y prueba con lector de pantalla.
- **Cookies**: no es un CMP certificado; solo activa scripts
  `type="text/plain" data-vb-consent="..."`. No bloquea scripts no marcados.
- **E2E**: no hay suite de navegador automatizada; la regresión se ejecuta con
  tests WP + QA manual.
- **Catálogo**: P1-19 sigue ampliándose (5 widgets añadidos).
- **Rendimiento**: el editor aún recibe todas las páginas en `saved_pages`;
  conviene paginar/diferir en 1.1.
- **A/B testing (P2-08)**: no incluido.

## Rollback

- Respaldos previos en el servidor (`vb-*-backup-*.tar.gz`).
- El ZIP anterior se puede reinstalar con `wp plugin install --force`.
- Datos de usuario: revisar `velocita_design_kit_backup` antes de importar un
  kit y restaurar la opción si es necesario.
