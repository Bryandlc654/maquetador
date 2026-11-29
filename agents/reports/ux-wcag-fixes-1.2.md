# Correcciones WCAG 2.2 AA del editor (1.2)

## P0 corregidos

**1. Labels asociados (1.3.1 / 4.1.2)**
- `PageSettingsModal.tsx`: `useId()` para Título, Estado, Slug, CSS, JS head, JS body y Plantilla; `htmlFor`/`id` y `aria-describedby` en slug, bloque de código, plantilla y “Ocultar título”. “Layout” e “Imagen destacada” pasan a `role="group"` + `aria-labelledby`.
- `SiteSettingsPanel.tsx`: ancho de contenido, fuente del cuerpo, fuente de títulos, tamaño base y altura de línea con `id`/`htmlFor`.
- `SavedTemplatesPanel.tsx`: tipo, categoría, nombre, etiquetas y descripción. Textos y orden intactos.

**2. Contraste de texto auxiliar (1.4.3)**
`text-slate-400` (#94a3b8, 2,56:1) se sustituyó por `vbe-text-muted` (`--vbe-muted` #5b6b82: **5,43:1** sobre blanco y **4,95:1** sobre `#f1f5f9`) en Page Settings, Page Manager, Site Settings, Templates, Finder, Canvas y modales. Se eligió el token y no `slate-500` (4,34:1 sobre `#f1f5f9`, insuficiente). `slate-400` queda solo en iconos decorativos.

**3. Borde de campo (1.4.11)**
Nuevo `--vbe-border-field: #7c8aa0` en claro: **3,50:1** sobre blanco y **3,19:1** sobre `#f1f5f9`. Se aplica a `.vbe-field`, a los campos del inspector y a las carcasas de slug/buscador; hover usa `--vbe-muted`. En oscuro se mantiene `#33425f` (sin cambios visuales).

## P1 corregidos

- **Estados (4.1.3):** toast de guardado en `App.tsx` con `role="status"` + `aria-live="polite"`; error de `PageManagerModal` con `role="alert"` y clase `.vbe-alert-danger`.
- **Finder (4.1.2):** input `role="combobox"` con `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` y `aria-activedescendant` al `id` de la opción; listbox con `id`; contador `role="status"`.
- **Menú contextual (`Canvas.tsx`):** abre con Shift+F10 o tecla Menú vía evento sintético, `role="menu"`/`menuitem`, foco al primer ítem, ↑/↓/Home/End, Escape y retorno de foco.
- **Objetivos táctiles (2.5.8):** conmutador de dispositivo 28×24, acciones del árbol y de la barra del canvas con padding `p-1.5` (24×24), botones-icono de 24.
- **Reflow (1.4.10):** cabecera con `flex-wrap` y `min-height`, grupos que envuelven; workspace apilado a ≤700 px (sidebar 45 vh, ancho completo) y `min-height: 0`; sidebar `min(320px, 100%)`.
- **Text spacing (1.4.12):** `min-height` + `line-height: 1.2` en botones y pestañas; se retiró `height` fijo y `white-space: nowrap` salvo en kbd/badges.
- **Encabezado:** la marca pasa a `<h1 class="vbe-brand">` (misma apariencia).

Page Settings y Page Manager ya usan `useModalA11y` con `role="dialog"`, `aria-modal` y `aria-labelledby` (el informe QA estaba desfasado en ese punto).

## Queda pendiente y por qué

- `permissions.php` (`<th scope="row">`, `caption`): fuera de `src/`.
- Alternativa al arrastre para reparentar (2.5.7): requiere lógica/nuevos comandos, no presentación.
- Verificación real de zoom 400 %, NVDA/VoiceOver y foco no tapado: necesita runtime.
- El menú contextual dentro del canvas sigue claro en oscuro por aislamiento del lienzo (decisión previa).

## Archivos
`App.tsx`, `Header.tsx`, `Finder.tsx`, `Canvas.tsx`, `StructurePanel.tsx`, `PageSettingsModal.tsx`, `PageManagerModal.tsx`, `SiteSettingsPanel.tsx`, `SavedTemplatesPanel.tsx`, `DesignKitModal.tsx`, `ElementManagerModal.tsx`, `Class/Variables/Components/DisplayConditions`, `ColorPicker.tsx`, `editor-theme.css`.

## Comandos
- `npx tsc --noEmit`: OK.
- `npm run build:wp`: OK (CSS 97,14 kB).
- `npm test`: 48 PHP OK / 0 fallos, 46/46 principios.
