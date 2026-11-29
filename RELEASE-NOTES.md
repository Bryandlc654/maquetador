# Velocita Builder 1.1.1

Fecha: 2026-11-29 · Licencia: GPLv2 o posterior · WordPress 6.0+ · PHP 8.0+.

## Novedades 1.1.1 — Modales y chrome

- **Modales del editor** migrados al shell `vbe-*`: Revisions, ClassManager,
  Variables, Popup Triggers, Conditions y Components Manager. Un solo patrón de
  cabecera, cuerpo con scroll y pie de acciones.
- **Accesibilidad de modal**: foco inicial, trampa de foco, Escape con soporte
  de diálogos anidados, bloqueo de scroll y retorno de foco al disparador
  (`useModalA11y`).
- **Chrome de WordPress limpio**: el editor ocupa el viewport bajo la barra de
  admin, sin avisos no críticos, `#screen-meta` ni pie de wp-admin; los errores
  reales (`.notice-error`) siguen visibles.
- **Barra de admin en una fila** dentro del editor: con muchos plugins su menú
  derecho se partía y se montaba sobre el header.
- **Administración**: `admin-ui.css` cubre también Ajustes → Velocita Forms;
  tablas con scroll real, CTAs y medios responsive, y acentos/ñ corregidos en
  el texto visible.

## Novedades 1.1 — Interfaz

Pulido visual completo de la administración y del maquetador. Sin cambios de
lógica, datos ni render del sitio: el Canvas y el frontend siguen intactos.

- **Editor · sistema visual `vbe-*`**: tokens de superficie, borde, texto,
  acento, éxito, peligro y foco; escala 4/8/12/16/24; radios y sombras
  coherentes; tipografía compacta con jerarquía real.
- **Header** agrupado en tres bloques (identidad/página, herramientas, acción),
  con divisores, un único botón primario y menús alineados.
- **Sidebar** de 320 px con tabs segmentadas, buscador unificado, paleta de
  widgets en tiles uniformes, títulos de sección y estados vacíos compartidos.
- **Inspector** con cabecera de elemento (icono/tipo/id), acciones de 28 px,
  pestañas legibles y campos normalizados por CSS sin tocar los paneles.
- **Modales principales** (Page Settings, Page Manager, Element Manager,
  Design Kit) con un shell único: overlay difuminado, cabecera con icono,
  cuerpo con scroll y pie tintado.
- **Administración WordPress** (`assets/admin-ui.css`, cargado solo en las
  pantallas de Velocita): cabeceras de página, cards, tablas, formularios,
  botones, notices, empty states, foco visible y responsive 960/782 px.
- **Dark mode corregido**: campos del editor, buscador del sidebar, popover de
  estructura y chrome flotante dentro del lienzo. El aislamiento claro se
  aplica ahora solo al marco de la página (`.velocita-canvas-scope`), no a todo
  `#velocita-canvas-container`.
- **Dashboard** con contador de widgets dinámico (86) en lugar de la lista
  hardcodeada; corregidas las interpolaciones PHP que se imprimían literales.

## Base 1.0.0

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
  contraste, foco visible y dark mode con toggle.

## Calidad

- 41 tests PHP unitarios.
- 46/46 comprobaciones de principios.
- WordPress: smoke 28/0 · widgets 86/430 renders/0 warnings · stage1 23/0 ·
  landing 23/0 · element-manager 20/0 · design-kit 75/0 · SEO 50/0 ·
  shortcode 3/0 · cookies 61/0.
- PHP lint 41 archivos; `tsc --noEmit` y `npm run build:wp` sin errores.
- QA visual real en WordPress de pruebas: admin (Inicio, Ajustes, Formularios,
  Roles, Breakpoints, Envíos, CRM, Auditoría) y editor en claro/oscuro con los
  modales migrados, sin overflow ni errores de consola.
- Chrome del editor verificado a 912×670: `#root` a 32 px, alto exacto y barra
  de admin en una sola fila.
- CI GitHub Actions en verde (tests + build + ZIP).

## Instalación

1. `npm run package:wp`.
2. Instalar `dist-plugin/velocita-builder.zip` en WordPress o
   `wp plugin install dist-plugin/velocita-builder.zip --force --activate`.
3. Verificar home, una página con Section/Container, tienda (si WooCommerce) y
   el editor.

## Límites conocidos (previstos para 1.2)

- **RTL/multisite**: no completos; el editor y el frontend asumen LTR.
- **Dark mode**: el chrome del editor y todos los modales principales están
  cubiertos. `ExportModal` conserva su estructura de panel hasta decidir su
  retirada o añadirle un cierre.
- **SEO avanzado**: AIOSEO/SEOPress/The SEO Framework solo evitan duplicados;
  falta mapear sus meta keys.
- **WCAG**: accesibilidad implementada en Estructura/Canvas/Inspector; falta
  checklist formal y prueba con lector de pantalla.
- **Cookies**: no es un CMP certificado; solo activa scripts
  `type="text/plain" data-vb-consent="..."`. No bloquea scripts no marcados.
- **E2E**: no hay suite de navegador automatizada; la regresión se ejecuta con
  tests WP + QA manual.
- **Catálogo**: P1-19 sigue ampliándose.
- **Rendimiento**: el editor aún recibe todas las páginas en `saved_pages`;
  conviene paginar/diferir en 1.2.
- **A/B testing (P2-08)**: no incluido.

## Rollback

- Respaldos previos en el servidor (`vb-*-backup-*.tar.gz`).
- El ZIP anterior se puede reinstalar con `wp plugin install --force`.
- Datos de usuario: revisar `velocita_design_kit_backup` antes de importar un
  kit y restaurar la opción si es necesario.
