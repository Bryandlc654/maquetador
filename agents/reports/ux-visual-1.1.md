# Pulido visual 1.1 — shell del editor

## Hallazgos (8 fricciones)
1. **Header sin jerarquía**: 20+ controles con el mismo peso, texto de 9–11 px y botones de 26 px; publicar competía con utilidades.
2. **Cinco recetas de botón** (slate-900, indigo-600, borde, ghost, ámbar) y alturas de 24–30 px: targets y estados inconsistentes.
3. **Inputs mezclados**: `bg-white` y `bg-slate-50` alternos, radios 6–10 px y foco de 1 px indigo poco visible.
4. **Tipografía diminuta**: etiquetas de 9 px y ayudas de 8–9 px en slate-600; jerarquía plana.
5. **Sidebar**: pestañas subrayadas sobre slate-50, tiles y filas con bordes distintos, buscador y banner de selección ad hoc.
6. **Inspector**: cabecera sin contraste, pestañas de 9 px e iconos de 12 px sin hover definido.
7. **Modales**: cuatro cabeceras/pies distintos, paddings 12–20 px, títulos 12–14 px, cuerpos con `70vh/78vh/86vh` y overlays con z-index divergente.
8. **Dark mode**: utilidades sin token (inputs blancos, chips) generaban parches claros.

## Sistema visual
- **Tokens**: superficie, superficie-2, borde, texto, muted, acento, on-accent, éxito, peligro, foco y overlay; derivados internos para chips y hover.
- **Escala**: espaciado 4/8/12/16/24; radios 6/8/10/14/18; sombras 1/2/pop; cabecera 52 px; sidebar 320 px.
- **Tipografía**: títulos 13/700, cuerpo 11,5, etiquetas y ayudas 10, mono 9,5.
- **Clases**: `vbe-header`, `vbe-btn` (+primary/ghost/danger/warning/sm/xs), `vbe-iconbtn`, `vbe-segment`, `vbe-tabs`/`vbe-tabs-underline`, `vbe-card`, `vbe-section-title`, `vbe-label`/`vbe-help`/`vbe-field`, `vbe-badge`, `vbe-empty`, `vbe-menu`, `vbe-modal-{header,body,footer,icon,title,sub}`, `vbe-row-item`, `vbe-tile`.

## Archivos
`src/editor-theme.css` (tokens + kit + compatibilidad oscura), `Header.tsx`, `Sidebar.tsx`, `sidebar/{SidebarHeader,WidgetsPanel,InspectorPanel,AIPanel,shared,StyleTab,ContentTab}.tsx`, `inspector/panelControls.tsx`, `PageSettingsModal`, `PageManagerModal`, `ElementManagerModal`, `DesignKitModal`.

## Antes / después
- **Header**: lista plana → tres grupos (identidad/página, herramientas, acción) con divisores y un único botón primario; menús alineados a la derecha y `aria-expanded`.
- **Sidebar**: pestañas subrayadas → segmentado; paleta con tiles uniformes, títulos de sección y estados vacíos compartidos.
- **Inspector**: cabecera con avatar/tipo/id y acciones de 28 px; pestañas de 32 px; campos normalizados por CSS, sin tocar los paneles.
- **Modales**: un shell único (overlay difuminado, cabecera con icono, cuerpo con scroll, pie tintado) y botones coherentes.

## Verificación
- `npx tsc --noEmit`: OK.
- `npm run build:wp`: OK (CSS 95,07 kB; aviso de chunk >500 kB ya existente).
- `npm test`: 41 PHP OK / 0 fallos, 46/46 principios.

## Riesgos
- Las clases `vbe-*` no van en capas: ganan a utilidades Tailwind; revisar overrides puntuales en rejillas densas.
- La cabecera crece 4 px y los targets pasan a 28 px: validar a 1280 px.
- La normalización de inputs del inspector excluye `bg-slate-900`; otro editor oscuro requeriría ampliar el `:not()`.
- Modales no migrados (Export, Revisions, ClassManager, Variables, popup, condiciones) mantienen el estilo previo.
- Sin navegador: pendiente QA visual y contraste de chips sky/rose en oscuro.
