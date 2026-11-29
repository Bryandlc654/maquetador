# Etapa 3 · Base de dark mode y accesibilidad del shell

## Archivos nuevos
- `src/editor-theme.css` — tokens `--vbe-*`, base del shell, utilidades y capa de compatibilidad.
- `src/hooks/useEditorTheme.ts` — estado, persistencia y `data-vbe-theme`.
- `src/components/EditorThemeToggle.tsx` — botón accesible (toggle o ciclo).
- `agents/reports/ux-stage3.md` — este informe.

## API del hook
`useEditorTheme() → { preference, theme, isDark, setPreference, toggleTheme, cycleTheme }`
Preferencias `"light" | "dark" | "system"`; persiste en `localStorage["velocita-editor-theme"]`, escribe `data-vbe-theme` en `<html>` y escucha `prefers-color-scheme` y `storage` (multipestaña). Accesos a DOM con guardas (SSR-safe). Extras: `initEditorTheme()` (pre-paint), `applyEditorTheme`, `resolveEditorTheme`.

## Integración propuesta
1. `src/main.tsx`: `import "./editor-theme.css";` después de `index.css` y `initEditorTheme();` antes de `createRoot` (sin FOUC).
2. `App.tsx` línea 1592: añadir `vbe-shell` al `className` de `#app-root` (único cambio; sin él no hay ningún efecto visual).
3. Header, menú «Más»: `<div className="px-2.5 py-2"><EditorThemeToggle showLabel /></div>`. Ese menú solo existe si hay alguna acción; si no, colocar el botón junto a «Ver».

## Criterios de aceptación
- Contraste medido: texto 17,8:1 (claro) / 15,1:1 (oscuro); muted 4,9 / 6,7; on-accent 6,3 / 5,0; focus 8,9:1 en oscuro. Objetivo ≥4,5:1 texto y ≥3:1 UI/foco.
- Sin FOUC: `data-vbe-theme` aplicado antes del primer pintado; recarga en oscuro no destella claro.
- Canvas aislado: `#velocita-canvas-container` y `.velocita-canvas-scope` declaran sus propios tokens claros; en oscuro su fondo y el contenido del usuario no cambian. `color-scheme` se fija por ámbito.
- El modo claro no altera el editor (la capa Tailwind solo actúa en oscuro).
- Persistencia tras recarga y seguimiento del tema del sistema en vivo.

## Riesgos
- La capa de compatibilidad Tailwind (`bg-white`, `text-slate-*`, chips) es transitoria: retirar por bloques al migrar a `.vbe-*`.
- `bg-slate-900 → accent` afecta a paneles oscuros decorativos; revisar visualmente.
- Colores no cubiertos (sky, violet, rose) quedan claros.
- Un `createPortal` futuro a `body` quedaría fuera de `.vbe-shell` (zona clara puntual).

## Checklist de accesibilidad (Etapa 3)
- [ ] Foco visible y orden lógico en header, sidebar, menús y modales.
- [ ] `aria-expanded`/`aria-controls` en los botones de menú (hoy ausente).
- [ ] Toggle con `aria-label`, `title` y `aria-pressed`; ciclo anuncia el siguiente estado.
- [ ] `Esc` cierra menús sin trampas de foco.
- [ ] `prefers-reduced-motion` respetado en el chrome.
- [ ] Zoom 200 % y objetivos ≥24 px.
- [ ] Contraste de chips/avisos revisado en oscuro.

**Verificación:** `npx tsc --noEmit` en verde (sin build ni cambios en existentes).
