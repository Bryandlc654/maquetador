# Kits de arranque + onboarding (1.9)

## Archivos
- `src/templates/starterKits.ts`: 4 kits (`saas`, `corporate`, `blog`, `store`) con `id`, `name`, `description`, `badge` y `elements`. IDs deterministas `kit-<id>-NN`.
- `src/components/StarterKits.tsx`: cabecera, descripción y grid de tarjetas con badge, preview, CTA y `data-vb-kit`.
- `src/App.tsx`: `handleUseStarterKit`.
- `src/components/Canvas.tsx`: solo prop `starterKits` y render cuando `elements.length === 0`.
- `src/editor-theme.css`: estilos con tokens.

## Contenido de los kits
- **SaaS Landing** (18 nodos): hero, 3 beneficios, 3 métricas, testimonio y CTA.
- **Corporativo** (23): hero, dos columnas de presentación, 3 servicios, formulario y CTA.
- **Blog editorial** (16): portada, lista de posts con categorías, newsletter y CTA.
- **Tienda** (17): hero, product grid, ventajas, reseña y CTA.

Tipos reales verificados contra `renderWidgetContent`/`initWidgets` (`heading`, `paragraph`, `button`, `icon_box`, `stat_card`, `cta`, `testimonial`, `post_list`, `product_grid`, `form`, `divider`, `newsletter`, `container`, `section`). Sin imágenes externas: post list y product grid usan sus placeholders; el resto son fondos y bordes con tokens del sitio (`--velocita-*`).

## UX
Cabecera “Empieza con una plantilla”, texto de una línea y grid `auto-fit` (4 columnas en desktop, 1–2 en móvil). Tarjetas con preview degradado, badge, nombre, descripción y “Usar kit” (≥28 px). Usa tokens `--velocita-*` con fallback `--vbe-*`: claro/oscuro, RTL y móvil.

## Comportamiento
Al pulsar “Usar kit”: `pushHistory()` → copia profunda con IDs nuevos (`cloneWithNewIds`) → reemplaza los elementos de la página activa → selecciona el primer elemento → `SET_DIRTY` → toast `Kit insertado: <nombre>`. No se llama a guardar ni publicar. `Ctrl+Z` devuelve la página vacía y los kits vuelven a mostrarse. El estado vacío conserva “Arrastra widgets aqui”.

## Verificación
`npx tsc --noEmit` OK · `npm run build:wp` OK (CSS 103,96 kB) · `npm test` 82 PHP OK / 0 fallos y 46/46 principios.

Playwright (sin specs, solo medición):
- Página vacía: 4 tarjetas y 0 nodos. Clic en SaaS: 18 nodos, kits ocultos y toast correcto. `Ctrl+Z`: 0 nodos y 4 kits. Igual a 1280×900 y 360×800.
- Datos: 18/23/16/17 nodos por kit, IDs únicos con prefijo.

## Riesgos
- Los kits heredan la paleta del sitio: con temas muy personalizados el contraste depende de sus tokens.
- Post list y product grid muestran contenido de demostración hasta conectar datos reales.
- El formulario es visual; el envío depende del backend de Forms.
- Kits largos requieren scroll del canvas en pantallas pequeñas.
- Sin tests E2E: la evidencia es la medición manual con Playwright.
