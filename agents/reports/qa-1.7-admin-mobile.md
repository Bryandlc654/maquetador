# QA · Administración, tema oscuro y móvil — Velocita Builder 1.6.2

**Fecha:** 2026-11-29. **Entorno:** staging
`https://darkblue-flamingo-706734.hostingersite.com` con `qaadmin21`.
**Alcance:** tests E2E únicamente; no se modificó `src/` ni PHP. No se publicó
ni guardó contenido. Los flujos de editor usan páginas locales de Page Manager
en escritorio.

## Cobertura añadida

- `a11y.spec.ts`: axe (tags WCAG 2.0/2.1/2.2 A+AA, `.velocita-admin`) sobre
  Ajustes del sitio, Roles, Breakpoints, Envíos, CRM y Auditoría. En Envíos se
  validó el empty state (`.vb-empty` + título).
- `dark-mode.spec.ts`: abre Más → Tema oscuro, verifica
  `html[data-vbe-theme="dark"]`, fondo oscuro del shell, persistencia en
  `localStorage` tras recargar y vuelta final a claro.
- `mobile.spec.ts`: viewport 360×800, shell/cabecera/sidebar/canvas, overflow,
  sidebar usable y filtrado, targets del chrome ≥24 px y command palette.

## Resultados

- `npx tsc --noEmit`: OK.
- `npm run test:e2e`: **31 passed** (6,2 min), 0 skipped.
- axe: 0 violaciones nuevas graves/críticas en dashboard/editor; en las 6
  pantallas de admin solo aparece la baseline conocida de contraste (ver bug 1).
- Móvil: `documentElement`/cabecera/sidebar sin overflow (360/350 px); sidebar
  350×359; cabecera 189 px (envuelve en 3 filas); 0 botones del chrome <24 px;
  palette abre, cabe y cierra con Escape.
- Tema oscuro: preferencia inicial `system` (resuelta clara) → `dark` → reload
  conserva `dark` y fondo `rgb(17,24,39)` → vuelve a `light`.

## Bugs reales (no corregidos)

**1. Contraste insuficiente en las 6 pantallas de admin (serious).**
`.vb-page-desc` y `.description`: `#64748b` sobre el fondo `#f0f0f0` de
wp-admin = **4,17:1** (mínimo 4,5). Repro:
`/wp-admin/admin.php?page=velocita-site-settings` (y Roles, Breakpoints,
Envíos, CRM, Auditoría) + axe `color-contrast`. Causa probable: `--vb-slate-500`
en `assets/admin-ui.css` sobre el body de WP, no sobre tarjeta blanca.
Recomendación: `#475569` o fondo blanco en `.vb-page-desc`/`.description`.
El gate tolera solo esos selectores concretos (baseline); cualquier otro nodo
serious/critical falla.

**2. Modales tapados por la barra de WordPress en móvil.**
A 360 px, `.vbe-overlay` aplica `padding: 8px` (media ≤700), por lo que
`.vbe-modal` empieza en `top≈8px`. La cabecera y el botón “Nueva pagina”
(y≈14–48) quedan bajo `#wpadminbar` (46 px, z-index 99999);
`elementFromPoint` devuelve el menú de admin y el click no llega. Repro:
360×800 → Páginas → Nueva pagina. Afecta a todos los `.vbe-overlay`. Causa:
pierde el `padding-top: 64px` de escritorio. Recomendación: sumar la altura del
admin bar o subir el z-index del overlay.

**3. Targets de 16×16 px en el canvas móvil.**
Los controles “Agregar seccion”/“Eliminar seccion” de cada Section
(`src/components/canvas/renderWidgetContent.tsx:263,265`, `p-0.5` + `w-3 h-3`)
miden 16×16 px, por debajo de 24×24. El test de targets se limita al chrome
(cabecera/sidebar), que sí cumple; se documenta el canvas como deuda.

## Límites

- axe es automático: no sustituye lector de pantalla, zoom 400 % ni pruebas
  táctiles reales.
- La creación de página local en móvil no se automatizó por el bug 2; el test
  móvil solo inspecciona el editor sin guardar.
- El baseline de contraste solo silencia `.vb-page-desc`/`.description`; no
  desactiva la regla `color-contrast` completa.
- Queda fuera el chrome de WordPress y contenido de usuario del canvas.
