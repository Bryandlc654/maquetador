# Velocity Builder — Documentacion Tecnica Oficial

> **Version:** 2.5.0  
> **Arquitectura:** React (Vite) + PHP Server-Side Rendering  
> **Requisitos:** WordPress 6.0+ | PHP 8.0+ | Node 20+ (solo para desarrollo)  
> **Licencia:** GPLv2 o posterior

---

## Tabla de Contenidos

1. [Resumen Ejecutivo](#1-resumen-ejecutivo)
2. [Arquitectura del Sistema](#2-arquitectura-del-sistema)
3. [Estructura de Archivos](#3-estructura-de-archivos)
4. [Flujo de Datos](#4-flujo-de-datos)
5. [Pipeline de Estilos](#5-pipeline-de-estilos)
6. [Sistema de Widgets](#6-sistema-de-widgets)
7. [Componentes del Editor](#7-componentes-del-editor)
8. [Backend PHP](#8-backend-php)
9. [Seguridad](#9-seguridad)
10. [Rendimiento y Optimizacion](#10-rendimiento-y-optimizacion)
11. [Popup Builder](#11-popup-builder)
12. [Advanced Forms](#12-advanced-forms)
13. [Motion Effects](#13-motion-effects)
14. [Version History](#14-version-history-wordpress-revisions)
15. [Dynamic Binding](#15-dynamic-binding-etiquetas-dinamicas)
16. [WooCommerce Integration](#16-woocommerce-integration)
17. [API de Extension](#17-api-de-extension)
18. [Referencia de Estilos](#18-referencia-de-estilos)
19. [Referencia de Widgets](#19-referencia-de-widgets)
20. [Referencia de Hooks](#20-referencia-de-hooks)
21. [Despliegue y Operaciones](#21-despliegue-y-operaciones)
22. [Resolucion de Problemas](#22-resolucion-de-problemas)
23. [A/B Testing](#23-ab-testing-p2-08)
24. [MCP (Abilities API)](#24-mcp-abilities-api)
25. [Internacionalizacion](#25-internacionalizacion)
26. [Biblioteca de secciones y compatibilidad](#26-biblioteca-de-secciones-y-compatibilidad)
27. [Licencias, seguridad y escala 2.4](#27-licencias-seguridad-y-escala-24)
25. [Internacionalizacion (i18n) y RTL](#25-internacionalizacion-i18n-y-rtl)

---

## 1. Resumen Ejecutivo

### Que es Velocity Builder

Velocity Builder es un constructor visual de paginas para WordPress disenado con un principio fundamental: **cero JavaScript en el frontend**. A diferencia de otros page builders que cargan cientos de kilobytes de JavaScript para renderizar el contenido al visitante, Velocity utiliza un enfoque hibrido:

- **Editor:** Aplicacion React de una sola pagina (SPA) para la experiencia de diseno.
- **Frontend:** PHP puro que lee el JSON almacenado y genera HTML + CSS estatico en el servidor.

### Metricas Clave

| Metrica | Valor |
|---------|-------|
| Widgets disponibles | 93 |
| Propiedades de estilo | 98 |
| JavaScript en frontend | **0 KB** |
| JavaScript en editor | ~830 KB (~219 KB gzip) en chunks |
| CSS del editor | ~66 KB (~11 KB gzip) |
| CSS por pagina | Cacheado en `/uploads/velocita/css/` |
| Tiempo de renderizado PHP | O(n) donde n = numero de elementos |
| Historial de cambios | 50 niveles (undo/redo) |
| Tests | 82 PHP unit + smoke WP (28) + widgets (465 renders) |
| CI | GitHub Actions: tests + build + ZIP |

### Principios de Diseno

1. **Server-Side Rendering (SSR):** Todo el HTML se genera en PHP. El visitante nunca descarga JavaScript del builder.
2. **CSS Estatico Cacheado:** Los estilos se compilan al guardar y se sirven como archivos estaticos con cache-busting nativo del navegador.
3. **Editor React Minimalista:** La SPA del editor solo se carga en `wp-admin`. Usa Vite para compilacion optimizada con tree-shaking.
4. **Seguridad por Diseno:** Nonces en todos los endpoints AJAX, `wp_kses` personalizado para SVG/iframe/video, sanitizacion recursiva del JSON antes de guardar.

---

## 2. Arquitectura del Sistema

### 2.1 Diagrama de Alto Nivel

```
┌──────────────────────────────────────────────────────────────────┐
│                     WORDPRESS ADMIN (wp-admin)                    │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  React SPA en chunks (entrada 780 B + app/vendor/modales)   │ │
│  │                                                              │ │
│  │  ┌──────────┐  ┌──────────────┐  ┌───────────────────────┐ │ │
│  │  │  Header  │  │   Sidebar    │  │       Canvas          │ │ │
│  │  │          │  │              │  │                       │ │ │
│  │  │ • Undo   │  │ • Widgets    │  │ • RenderElement       │ │ │
│  │  │ • Redo   │  │   Panel      │  │   (93 widgets)        │ │ │
│  │  │ • Device │  │   (grid 2col)│  │ • inlineStyle         │ │ │
│  │  │ • Save   │  │              │  │ • Drag & Drop          │ │ │
│  │  │ • CSS    │  │ • Inspector  │  │   (reorder + insert)   │ │ │
│  │  │   Regen  │  │   (3 tabs)   │  │ • calcInsertIndex      │ │ │
│  │  │          │  │   - Contenido│  │   (horizontal + vert) │ │ │
│  │  │          │  │   - Estilo   │  │ • Hover outlines      │ │ │
│  │  │          │  │   - Avanzado │  │ • Selection rings     │ │ │
│  │  └──────────┘  └──────────────┘  └───────────────────────┘ │ │
│  │                                                              │ │
│  │  Estado: Zustand (12 stores) + AppContext como fachada      │ │
│  │  • pagesStore   — paginas y pagina activa                  │ │
│  │  • canvasStore  — arbol de elementos                       │ │
│  │  • ui/selection/history — device, seleccion, undo/redo     │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                              │                                    │
│              AJAX POST (admin-ajax.php + nonce)                   │
│                              ▼                                    │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  PHP: includes/ (32 modulos, bootstrap minimo)              │ │
│  │                                                              │ │
│  │  Endpoints AJAX:                                             │ │
│  │  • velocita_save_page       — guardar pagina                │ │
│  │  • velocita_autosave        — autoguardado silencioso       │ │
│  │  • velocita_delete_page     — eliminar pagina               │ │
│  │  • velocita_save_template   — guardar plantilla CPT         │ │
│  │  • velocita_list_templates  — listar plantillas             │ │
│  │  • velocita_delete_template — eliminar plantilla            │ │
│  │  • velocita_make_global     — crear widget global           │ │
│  │  • velocita_get_globals     — listar widgets globales       │ │
│  │  • velocita_regenerate_css  — regenerar cache CSS           │ │
│  │                                                              │ │
│  │  Seguridad: check_ajax_referer + current_user_can           │ │
│  │  Sanitizacion: velocita_builder_kses (SVG+iframe+video)    │ │
│  └─────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
                               │
                               │ post_meta
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                     BASE DE DATOS (wp_postmeta)                   │
│                                                                   │
│  _velocita_elements_json    → JSON del arbol de elementos        │
│  _velocita_css_path         → Ruta relativa al CSS cacheado       │
│  _velocita_template_type    → header | footer | single | archive  │
│  _velocita_template_conditions → JSON array de condiciones        │
│  _velocita_global_element   → JSON del widget global (CPT)        │
└──────────────────────────────────────────────────────────────────┘
                               │
                               │ the_content filter (priority 1)
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                       FRONTEND (visitante)                        │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  PHP Renderer (velocity-builder.php)                         │ │
│  │                                                              │ │
│  │  velocita_builder_frontend_render($content)                  │ │
│  │    → get_post_meta('_velocita_elements_json')                │ │
│  │    → json_decode()                                           │ │
│  │    → velocita_builder_render_elements($elements, $post_id)   │ │
│  │    → Recursion sobre el arbol de elementos                   │ │
│  │    → Cada widget ejecuta su renderer PHP registrado          │ │
│  │    → HTML puro sin JavaScript                                │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  CSS Cache (archivo estatico)                                │ │
│  │                                                              │ │
│  │  /uploads/velocita/css/post-{id}.css                         │ │
│  │    → Generado al guardar                                     │ │
│  │    → Servido con cache-busting via filemtime()               │ │
│  │    → Limpiado al eliminar la pagina (before_delete_post)    │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                                                                   │
│  JavaScript cargado: 0 KB                                         │
│  Core Web Vitals: optimo (sin JS que bloquee el render)          │
└──────────────────────────────────────────────────────────────────┘
```

### 2.2 Stack Tecnologico

| Capa | Tecnologia | Justificacion |
|------|-----------|--------------|
| Editor | React 19 + TypeScript 5.8 | Componentes reutilizables, tipado estricto |
| Bundler | Vite 6.4 (ES modules + chunks) | Carga diferida de modales y vendor cacheable |
| Estilos editor | Tailwind CSS 4 | Utilidades atomicas, PurgeCSS en produccion |
| Iconos | Lucide React 0.546 | 1000+ iconos, tree-shakeable |
| Estado | Zustand + AppContext (fachada) | Selectores por store; sin reducers duplicados |
| Backend | PHP 8.0+ nativo de WordPress | Sin dependencias de composer, maxima compatibilidad |
| CSS frontend | Generado dinamicamente por PHP | Sin preprocesadores, CSS puro cacheado |
| Templates | PHP templates nativos de WP | `template_include` filter, sin overriding de tema |

---

## 3. Estructura de Archivos

```
velocity-builder/
│
├── velocity-builder.php              # Bootstrap: header WP + constantes + requires (~40 lineas)
│
├── includes/                         # Backend PHP por responsabilidad
│   ├── admin/                        # menu.php, dashboard.php, site-settings.php
│   ├── core/                         # helpers, security, permissions, post-types, sanitize, audit-log, element-index
│   ├── design/                       # design-system, global-classes, variables
│   ├── editor/                       # app, ajax-pages, ajax-design, ajax-templates, revisions
│   ├── features/                     # breakpoints, components, forms, maintenance, menus, popups, theme-builder, woocommerce
│   └── render/                       # css-generator, custom-code, dynamic, element-extras, frontend, loop, widgets
│
├── template-velocity.php             # Template override full-page
├── template-velocity-full.php        # Template header/footer wrapper
├── template-velocity-page-full.php   # Template de pagina completa
├── template-velocity-maintenance.php # Template standalone de mantenimiento
├── assets/                           # JS vanilla de frontend (motion, interactions, transitions)
├── languages/                        # Catalogo .pot/.po/.mo/.json de traduccion
├── tests/                            # PHP unit + integracion WordPress
├── agents/                           # Charters de los 5 roles y reportes
├── .github/workflows/ci.yml          # CI: tests + build + ZIP
├── PLAN-ETAPAS.md                    # Roadmap y gates
├── dist-wp/                          # Output de Vite build (entrada + chunks + CSS)
├── dist-plugin/                      # ZIP generado por `npm run package:wp` (ignorado por git)
├── scripts/
│   ├── verify-principles.mjs         # Guardrails estaticos
│   └── package-wp.mjs                # Empaquetado instalable sin copia duplicada
│
└── src/                              # Codigo fuente React/TypeScript
    │
    ├── App.tsx                        # Punto de entrada, handlers CRUD, keyboard shortcuts
    ├── main.tsx                       # Montaje, hidratacion de stores y plugins
    ├── i18n.ts                        # __()/sprintf() para el editor
    ├── editor-theme.css               # Tokens y dark mode del shell
    ├── types.ts                       # Enums + Interfaces
    ├── data.ts                        # defaultStyles y generateWPBlockMarkup
    │
    ├── components/
    │   ├── Canvas.tsx                 # Renderer unico de widgets nativos
    │   ├── Sidebar.tsx                # Paleta + inspector
    │   ├── canvas/ sidebar/           # Modulos extraidos del editor
    │   ├── widgets/
    │   │   ├── FormPreview.tsx        # Preview interactivo del formulario
    │   │   └── ThemePreviews.tsx      # Menu y widgets dinamicos de tema
    │   └── inspector/                 # Controles del inspector
    │
    ├── state/                         # Tipos de estado y helpers de arbol
    │   ├── pages.ts                   # Page / PagesState / PagesAction
    │   └── editor.ts                  # EditorState / EditorAction / helpers
    │
    ├── store/                         # Zustand (fuente unica de estado)
    │   ├── canvasStore.ts
    │   ├── pagesStore.ts
    │   ├── selectionStore.ts
    │   ├── uiStore.ts
    │   └── ... (theme, classes, variables, components, templates, globals...)
    │
    ├── context/
    │   └── AppContext.tsx             # Fachada de compatibilidad sobre los stores
    │
    ├── hooks/                         # useLocalStorage, useWpMedia
    ├── core/                          # Registry de plugins, comandos, clipboard, propiedades
    └── utils/                         # styleBuilder, initWidgets, sanitize, customAttributes, autosave, migrations
```

**Estado:** los stores de Zustand son la fuente unica. `AppContext` mantiene la API
histórica (`editorState`, `editorDispatch`, `pagesDispatch`) sin duplicar datos ni
reducers. Los widgets nativos se renderizan en `Canvas.tsx`; `FormPreview` y
`ThemePreviews` son componentes de presentacion y el `ComponentRegistry` queda
reservado a plugins de terceros.

**Empaquetado:** `npm run package:wp` compila, monta un staging temporal y genera
`dist-plugin/velocity-builder.zip`. No se versiona ninguna copia del plugin.

---

## 4. Flujo de Datos

### 4.1 Ciclo de Vida de una Pagina

```
CREACION
  Usuario arrastra widget al canvas
    → handleAddElement(type, parentId, insertIndex)
    → Crea PageElement con defaultStyles[type] + contenido por defecto
    → insertAt() recorre el arbol y coloca el elemento
    → setElementsForActivePage() actualiza el estado
    → Canvas re-renderiza con buildInlineStyle(style)

EDICION
  Usuario modifica propiedad en Sidebar
    → updateStyle({ paddingTop: "20px" }) o updateContent({ text: "Hola" })
    → onUpdateElement(id, { style: { ...style, ...partial } })
    → pushHistory(activeElements) guarda snapshot para undo
    → setElementsForActivePage() actualiza el estado
    → Canvas re-renderiza el elemento afectado

PUBLICACION (GUARDADO MANUAL)
  Usuario hace clic en "Publicar"
    → handleSavePage()
    → Construye FormData con action=velocita_save_page + nonce
    → POST a admin-ajax.php
    → PHP: check_ajax_referer('velocita_builder_action', 'nonce')
    → PHP: current_user_can('edit_posts')
    → PHP: velocita_builder_sanitize_elements() — wp_kses con SVG/iframe
    → PHP: update_post_meta('_velocita_elements_json', $json)
    → PHP: velocita_builder_save_css_file($post_id, $elements)
    → CSS guardado en /uploads/velocita/css/post-{id}.css

AUTOGUARDADO
  Solo con cambios reales (isDirty) y snapshot distinto al ultimo guardado
    → debounce 2s POR PAGINA (la pagina se captura al programar)
    → REST /page/{id} si existe; AJAX velocita_autosave como fallback
    → PHP: valida nonce + capability + JSON; update_post_meta() + CSS
    → Solo confirma con HTTP 2xx y success:true
    → 403/500/JSON invalido => estado "Error al guardar", dirty intacto y copia local
    → Paginas nuevas: localStorage (pages-state + elements-<id>) y restauracion al abrir
    → Cambio de pagina: flush de la pagina anterior antes de cargar la nueva
    → UI: Guardando / Guardado / Error al guardar (aria-live)

VISITA (FRONTEND)
  Visitante abre la URL
    → the_content filter (priority 1)
    → velocita_builder_frontend_render($content)
    → get_post_meta('_velocita_elements_json')
    → json_decode() → arbol de elementos
    → velocita_builder_render_elements($elements, $post_id)
    → Recorre recursivamente, cada widget ejecuta su renderer PHP
    → HTML puro → insertado en the_content
    → CSS: wp_enqueue_style() del archivo cacheado en /uploads/
    → 0 KB de JavaScript cargado
```

### 4.2 Modelo de Datos

```typescript
// types.ts

enum ElementType {
  SECTION, HEADING, PARAGRAPH, BUTTON, IMAGE, VIDEO, AUDIO,
  DIVIDER, SPACER, ICON_BOX, TESTIMONIAL, COUNTER, STAT_CARD,
  POST_LIST, HTML_BLOCK, SITE_LOGO, ACCORDION, TABS, PROGRESS_BAR,
  ALERT, PRICE_TABLE, FLIP_BOX, STAR_RATING, SHARING_BUTTONS,
  MENU_ANCHOR, GOOGLE_MAPS, CTA, TEAM_MEMBER, COUNTDOWN,
  SOCIAL_ICONS, GALLERY, CAROUSEL, IMAGE_SLIDER,
  FORM, LOGIN, TABLE_WIDGET, BLOCKQUOTE, SEARCH,
  BREADCRUMBS, SCROLL_TOP, WHATSAPP, NEWSLETTER,
  PRODUCT_GRID, ADD_TO_CART, POPUP
}

interface ElementStyle {
  // Espaciado (8)
  paddingTop, paddingBottom, paddingLeft, paddingRight: string;
  marginTop, marginBottom, marginLeft, marginRight: string;

  // Tipografia (10)
  textAlign, textColor, fontSize, fontWeight, fontFamily,
  lineHeight, letterSpacing, textTransform, textDecoration,
  textShadow?: string;

  // Colores y fondo (8)
  backgroundColor, hoverBackgroundColor?: string;
  backgroundImage, backgroundPosition, backgroundAttachment,
  backgroundRepeat, backgroundSize, backgroundOverlay?: string;

  // Bordes (8)
  borderRadius, borderWidth, borderColor, borderStyle: string;
  borderRadiusTopLeft, borderRadiusTopRight,
  borderRadiusBottomRight, borderRadiusBottomLeft?: string;

  // Efectos (3)
  opacity, boxShadow: string;

  // Dimensiones (6)
  width, minWidth, height, maxHeight, minHeight, maxWidth: string;

  // Layout (10)
  gap, flexDirection, justifyContent, alignItems, alignSelf,
  flexWrap, order, flexGrow, flexShrink?: string;
  contentWidth?: "boxed" | "full_width";
  columnsLayout?: "1-col" | "2-col" | "3-col" | "4-col" | "sidebar-left" | "sidebar-right";

  // Posicionamiento (3)
  position, zIndex, overflow: string;

  // Transform (6)
  rotate, scale, translateX, translateY, skewX, skewY, transform?: string;

  // Filtros CSS (5)
  filterBlur, filterBrightness, filterContrast, filterGrayscale, filterSepia?: string;

  // Hover (3)
  hoverTransform, hoverBoxShadow, hoverOpacity?: string;

  // Animacion (3)
  animationType?: "none" | "fadeIn" | "slideUp" | "slideDown" | "slideLeft" | "slideRight" | "zoomIn" | "zoomOut";
  animationDuration, animationDelay?: string;

  // Visibilidad (1)
  hiddenOn?: "none" | "desktop" | "tablet" | "mobile" | "tablet-mobile";

  // Responsible (1)
  responsive?: { tablet?: Partial<ElementStyle>; mobile?: Partial<ElementStyle> };

  // Motion Effects (7)
  motionSticky?: string;
  motionStickyOffset?: string;
  motionParallax?: string;
  motionParallaxSpeed?: string;
  motionEntrance?: "none" | "fade" | "slide-up" | "slide-left" | "slide-right" | "zoom";
  motionEntranceOffset?: string;

  // Meta (4)
  htmlTag, cssId?: string;
  customCss, customClass: string;

  // Especificos (2)
  linkTarget: "_self" | "_blank";
  objectFit: "cover" | "contain" | "fill" | "none" | "scale-down";
}

interface PageElement {
  id: string;
  type: ElementType;
  globalId?: string;
  schemaVersion?: number;
  content: {
    text?, subtext?, url?, linkUrl?, alt?, label?,
    icon?, html?, queryCategory?, queryLimit?,
    statValue?, statSuffix?, bgColor?, gradient?: string;
    webhookUrl?, emailTo?, emailSubject?, redirectUrl?, mailchimpList?, steps?: number;
  };
  style: ElementStyle;
  dynamicBinding?: DynamicBinding;
  children?: PageElement[];
}

interface DynamicBinding {
  enabled: boolean;
  fieldKey: "post_title" | "post_author" | "post_date" | "post_excerpt"
    | "post_featured_image" | "post_categories" | "post_tags"
    | "site_title" | "site_tagline" | "current_year" | "custom_meta"
    | "acf_text" | "acf_image" | "acf_url"
    | "woo_price" | "woo_title";
  fallbackValue: string;
  acfFieldName?: string;
}
```

---

## 5. Pipeline de Estilos

### 5.1 Flujo Completo

```
ElementStyle (JSON en memoria)
  │
  ├──► buildInlineStyle(s) → React.CSSProperties  [EDITOR]
  │    • Mapea 98 props a CSS camelCase
  │    • Combina rotate/scale/translate/skew → transform
  │    • Combina filterBlur/Brightness/Contrast → filter
  │    • backgroundImage: detecta gradient vs url
  │    • boxShadow + backgroundOverlay → combinados con coma
  │    • Aplica borderRadius individual (TL/TR/BR/BL)
  │
  └──► style_to_css($style, $id) → string CSS  [FRONTEND PHP]
       • $map: 57 entradas (paddingTop → padding-top, etc.)
       • $prefix: --vb-{id}-{key} para CSS variables (opt-in con el filtro `velocita_emit_css_variables`)
       • backgroundImage: gradient → esc_attr(); url → url(esc_attr())
       • boxShadow + backgroundOverlay combinados
```

### 5.2 buildInlineStyle() — Editor

```typescript
// src/utils/styleBuilder.ts

export function buildInlineStyle(s: ElementStyle): React.CSSProperties {
  const css: React.CSSProperties = {};

  // Skip default values: "transparent", "none", "0", "1", "static", "visible"
  if (s.backgroundColor && s.backgroundColor !== "transparent")
    css.backgroundColor = s.backgroundColor;
  if (s.textColor && s.textColor !== "transparent")
    css.color = s.textColor;
  // ... 90+ propiedades mas ...

  // Transform combination
  const transforms: string[] = [];
  if (s.rotate) transforms.push(`rotate(${s.rotate})`);
  if (s.scale) transforms.push(`scale(${s.scale})`);
  if (s.translateX) transforms.push(`translateX(${s.translateX})`);
  if (s.translateY) transforms.push(`translateY(${s.translateY})`);
  if (s.skewX) transforms.push(`skewX(${s.skewX})`);
  if (s.skewY) transforms.push(`skewY(${s.skewY})`);
  if (transforms.length > 0) css.transform = transforms.join(" ");

  // Filter combination
  const filters: string[] = [];
  if (s.filterBlur) filters.push(`blur(${s.filterBlur})`);
  // ... brightness, contrast, grayscale, sepia ...
  if (filters.length > 0) (css as any).filter = filters.join(" ");

  // Gradient detection
  if (s.backgroundImage) {
    css.backgroundImage = s.backgroundImage.startsWith("linear-gradient")
      || s.backgroundImage.startsWith("radial-gradient")
      ? s.backgroundImage
      : `url(${s.backgroundImage})`;
  }

  // Animation
  if (s.animationType && s.animationType !== "none") {
    (css as any).animation = `${s.animationType} ${s.animationDuration || "0.5s"} ${s.animationDelay || "0s"} both`;
  }

  return css;
}
```

### 5.3 style_to_css() — Frontend PHP

```php
// velocity-builder.php

function velocita_builder_style_to_css($style, $id = '') {
  $map = array(
    'paddingTop'    => 'padding-top',
    'paddingBottom' => 'padding-bottom',
    // ... 57 entries total ...
    'textShadow'    => 'text-shadow',
  );

  $css = '';
  foreach ($map as $key => $prop) {
    if (isset($style[$key]) && $style[$key] !== '' && $style[$key] !== null) {
      // Gradient detection for backgroundImage
      if ($key === 'backgroundImage') {
        if (strpos($style[$key], 'gradient') !== false) {
          $value = esc_attr($style[$key]);
        } else {
          $value = 'url(' . esc_attr($style[$key]) . ')';
        }
      } else {
        $value = esc_attr($style[$key]);
      }
      // CSS Variables (opt-in: false por defecto para no duplicar propiedades)
      if ($id !== '' && apply_filters('velocita_emit_css_variables', false, $style, $id)) {
        $css .= '--vb-' . sanitize_html_class($id) . '-' . $key . ':' . $value . ';';
      }
      $css .= $prop . ':' . $value . ';';
    }
  }

  // boxShadow + backgroundOverlay combination
  $has_shadow  = !empty($style['boxShadow']) && $style['boxShadow'] !== 'none';
  $has_overlay = !empty($style['backgroundOverlay']) && $style['backgroundOverlay'] !== 'transparent';
  if ($has_shadow && $has_overlay) {
    $css .= 'box-shadow:' . esc_attr($style['boxShadow'])
         . ',inset 0 0 0 9999px ' . esc_attr($style['backgroundOverlay']) . ';';
  } elseif ($has_overlay) {
    $css .= 'box-shadow:inset 0 0 0 9999px ' . esc_attr($style['backgroundOverlay']) . ';';
  }

  return $css;
}
```

### 5.4 CSS Generation Pipeline (Section)

Cada seccion genera:

```css
/* 1. Elemento base */
.vb-el-abc123 {
  min-width: 0;
  padding-top: 64px;
  background-color: #f8fafc;
  /* ... 50+ propiedades del style_to_css map ... */
}

/* 2. Inner container (flex/grid layout) */
.vb-el-abc123-inner {
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  align-items: stretch;
  gap: 24px;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
}

/* 3. Equal-width children (flex row) */
.vb-el-abc123-inner > * {
  flex: 1 1 0%;
  min-width: 0;
}

/* 4. Transform */
.vb-el-abc123 {
  transform: rotate(45deg) scale(1.2) translateX(10px);
}

/* 5. CSS Filters */
.vb-el-abc123 {
  filter: blur(2px) brightness(1.1);
}

/* 6. Hover states */
.vb-el-abc123:hover {
  background-color: #f1f5f9;
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

/* 7. Animation */
.vb-el-abc123 {
  animation: fadeIn 0.5s 0s both;
}

/* 8. Responsive — grid → single column */
@media (max-width: 768px) {
  .vb-el-abc123-inner {
    grid-template-columns: 1fr !important;
  }
}

/* 9. Responsive — flex row → column */
@media (max-width: 768px) {
  .vb-el-abc123-inner {
    flex-direction: column !important;
  }
  .vb-el-abc123-inner > * {
    flex: auto !important;
    width: 100% !important;
  }
}

/* 10. Visibility */
@media (max-width: 768px) {
  .vb-el-abc123 {
    display: none !important;
  }
}

/* 11. Responsive overrides */
@media (max-width: 768px) {
  .vb-el-abc123 {
    padding-top: 20px;
    font-size: 14px;
  }
}
```

---

## 6. Sistema de Widgets

### 6.1 Widgets por Grupo

| Grupo | Widgets | Total |
|-------|---------|-------|
| **Estructura** | Section, Container, Template, Carousel, Divider, Spacer, MenuAnchor | 7 |
| **Texto** | Heading, Paragraph, Blockquote, Button, IconBox, Accordion, Tabs, CTA, Icon List, Animated Headline, Site Title | 11 |
| **Medios** | Image, Video, ImageSlider, Audio, Gallery, SiteLogo, FlipBox, Image Box, Hotspot, SoundCloud | 10 |
| **Dinamicos** | StatCard, Counter, ProgressBar, StarRating, Countdown, Testimonial, Testimonial Carousel, Progress Tracker, Price List, PriceTable, TeamMember, PostList, LoopGrid, HTML | 14 |
| **Utilidades** | Alert, SocialIcons, SharingButtons, GoogleMaps, Table of Contents, Shortcode | 6 |
| **Formularios** | Form, Login, Newsletter, Search, TableWidget | 5 |
| **Navegacion** | Menu, Breadcrumbs, ScrollTop, WhatsApp, Sitemap | 5 |
| **Tema** | PostTitle, PostContent, PostExcerpt, PostFeaturedImage, PostInfo, PostComments, PostNavigation, AuthorBox, ArchivePosts, Portfolio | 10 |
| **WooCommerce** | 24 widgets de tienda (producto, carrito, checkout, cuenta...) | 24 |
| **Popups** | Popup | 1 |
| **Total** | | **93** |

### 6.1.1 Fuera de alcance (P1-19)

Estos widgets no se incorporan en 1.6.0 y quedan documentados para no prometer paridad inexistente:

- **Lottie:** requiere cargar un runtime externo (lottie-web) y romperia el presupuesto de 0 KB de JavaScript en frontend. Se puede valorar como integracion opt-in con consentimiento y carga diferida en una fase posterior.
- **Video Playlist:** implicaria construir un reproductor propio (controles, subtitulos, estados, analitica y accesibilidad de video), un coste alto y fuera del alcance de un widget SSR ligero. Se pospone.
- **Slides:** ya esta cubierto por los widgets **Carrusel** e **Image Slider**; no se duplica.

### 6.2 Widget Registration API

```typescript
// Registro JS de metadatos (src/core/registry/ComponentRegistry.ts)
import { ComponentRegistry } from "velocity-builder/core/registry/ComponentRegistry";

ComponentRegistry.register({
  type: ElementType.ACCORDION,
  name: "Acordeon",
  label: "Acordeon",
  desc: "Contenido plegable FAQ",
  group: "Texto",
  icon: "ChevronDown",
  defaultContent: { text: "Pregunta", subtext: "Respuesta" },
});
```

Los widgets nativos se renderizan en `Canvas.tsx`. Un plugin externo puede
registrar además un `render` y Canvas lo usará en el caso por defecto.

```php
// Registro PHP (velocity-builder.php)
velocita_register_widget('accordion', function($el, $children_html, $base_class, $resolve_text, $post_id) {
  $content = $el['content'] ?? [];
  $title = esc_html($content['text'] ?? 'Pregunta');
  $body  = wp_kses_post($content['subtext'] ?? 'Respuesta');
  return '<div class="' . esc_attr($base_class) . '">'
    . '<div class="accordion-header">' . $title . '</div>'
    . '<div class="accordion-body">' . $body . '</div>'
    . '</div>';
});
```

### 6.3 Canvas RenderContent

Cada widget tiene un caso en el switch de `renderContent()` en `Canvas.tsx`:

```typescript
const renderContent = () => {
  switch (element.type) {
    case ElementType.HEADING:
      return <h2 style={inlineStyle}>{element.content.text}</h2>;
    case ElementType.BUTTON:
      return <div style={inlineStyle}><a href={...}>{element.content.label}</a></div>;
    case ElementType.IMAGE:
      return <div style={inlineStyle}><img src={...} /></div>;
    // ... casos para los widgets nativos (93 en total) ...
    default:
      return <div>Tipo desconocido</div>;
  }
};
```

---

## 7. Componentes del Editor

### 6.4 Element Manager

Opciones:

- `velocita_disabled_widgets`: tipos desactivados en todo el sitio. Su HTML no se
  imprime en el frontend (`velocita_builder_is_widget_disabled`).
- `velocita_hidden_widgets_roles`: mapa rol → tipos ocultos **solo** en la
  paleta/Finder. El contenido publicado sigue renderizando.
- `section`, `container`, `template` y `carousel` son estructurales y no se
  pueden desactivar.

Cada categoría del manager tiene un toggle tri-state que aplica el cambio a los
widgets actuales del grupo (Sitio: activos/algunos/desactivados; Rol:
visibles/algunos/ocultos) y pide confirmación agregada si hay uso. Los widgets
nuevos futuros quedan activos por defecto.

El editor expone la configuración en `velocita_wp_config.widget_visibility` y
el uso se calcula bajo demanda (`velocita_widget_usage`, máximo 100 documentos).
El modal vive en `src/components/ElementManagerModal.tsx` y el store en
`src/store/widgetVisibilityStore.ts`. El guardado exige nonce y permiso
`design`; el backend está en `includes/features/element-manager.php`.

### 6.5 Design kit

`includes/editor/ajax-design-kit.php` exporta e importa un JSON
`velocita-design-kit` v1:

- `designSystem` (colores, tipografía, spacing, radios, sombras, theme style y
  ajustes de sitio), `classes` y `variables`.
- `manifest` con esquema, versión, fecha, origen, conteos y hash SHA-256.
- No incluye páginas, plantillas, componentes, fuentes/iconos binarios, CSS/JS
  global, logo/favicon ni mantenimiento.

La importación valida esquema, tipos y tamaño (≤5 MB), muestra preview y aplica
por sección con estrategia `keep`, `overwrite` o `copy`. `copy` usa sufijos
`-copy-N` y remapea referencias `var(--vb-*)`. El proceso guarda backup, es
atómico y hace rollback ante cualquier error. Permisos: `export + design` para
exportar, `import + design` para importar.

### 6.6 Widgets Etapa 2D

Cinco widgets nativos con paridad editor ↔ PHP (registro en `initWidgets.ts` y
`velocita_register_widget` con el mismo slug):

| Widget | Slug | Contenido principal |
|---|---|---|
| Lista de iconos | `icon_list` | Items icono + texto (3 por defecto), añadir/quitar/reordenar; color y tamaño desde Estilo |
| Image Box | `image_box` | Imagen + alt + título + descripción + enlace opcional; media picker y `loading="lazy"` |
| Titular animado | `animated_headline` | Texto normal + resaltado; animación `fade` o `underline` con `prefers-reduced-motion` |
| Tabla de contenidos | `table_of_contents` | Anclas editables con nivel principal/subnivel; lista semántica `nav > ol` |
| Shortcode | `shortcode` | Un shortcode de WordPress; solo insertable con permiso `code`, preview de texto en el editor y `do_shortcode` saneado en frontend |

Los items de Icon List y TOC se editan con `ListItemsPanel` (inspector). El
renderer PHP escapa texto/atributos, filtra URLs con
`velocita_builder_sanitize_url_value` y rechaza HTML libre en el shortcode
(`velocita_builder_sanitize_shortcode_text`).

### 6.6 Widgets 2D

- `icon_list`: lista semántica icono + texto; allow-list cerrada de SVG.
- `image_box`: imagen con alt/lazy, enlace opcional y target.
- `animated_headline`: texto + resaltado con `fade`/`underline` y
  `prefers-reduced-motion`.
- `table_of_contents`: anclas editables con nivel principal/subnivel.
- `shortcode`: un único shortcode, sin HTML, 500 caracteres y permiso `code`.
  El shortcode existente se conserva al guardar sin `code`; las altas y cambios
  se rechazan.

Los 5 tienen renderer nativo en Canvas y PHP; no usan React en frontend.

### 7.1 Canvas.tsx - RenderElement

```typescript
function RenderElement({
  element, depth, activeElement,
  onSelectElement, onUpdateElement, onDeleteElement,
  onMoveElement, onMoveElementTo, onAddElement,
  onDrop, calcInsertIndex, onCopyStyle, onPasteStyle,
}: RenderElementProps) {

  // Estados locales
  const [isHovered, setIsHovered] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const inlineStyle = buildInlineStyle(s);

  // Drop handlers
  const handleDropLocal  = (e) => { onDrop(e, element.id); };
  const handleDropWrapper = (e) => {
    // Busca .vb-drop-container padre → determina parentId + insertIndex
    // Maneja reorder:{} y nuevos widgets
  };

  // Wrapper: solo editor chrome
  //   position: relative, minWidth: 0, maxWidth: 100%
  //   outline: indigo en hover, doble anillo en seleccion
  //   overflowWrap: anywhere, wordBreak: break-word

  // Content element: inlineStyle + minHeight
  //   Section: <SectionTag><div.vb-drop-container>{children}</div></SectionTag>
  //   Heading: <h2>{text}</h2>
  //   etc.
}
```

### 7.2 Sidebar.tsx — Sistema de Inspeccion

```
Sidebar
│
├── WidgetsPanel (cuando no hay elemento activo)
│   └── Grid 2-columnas con 93 widgets por grupo
│       └── Cada widget: icono + nombre + descripcion
│       └── Draggable para soltar en el canvas
│       └── Click para agregar al final
│
└── InspectorPanel (cuando hay elemento activo)
    │
    ├── Cabecera: tipo de elemento + botones (X, ↑, ↓, copy, delete)
    │
    ├── Tabs: Contenido | Estilo | Avanzado
    │
    ├── Device Selector: Desktop | Tablet | Mobile (solo en Estilo)
    │   └── Al seleccionar tablet/mobile, updateStyle guarda en responsive.tablet/mobile
    │
    ├── ContentTab: campos especificos del widget
    │   ├── HEADING/PARAGRAPH: textarea + Dynamic Tags (12 campos)
    │   ├── BUTTON: label + linkUrl
    │   ├── IMAGE: URL input + Media Library button + preview + alt
    │   ├── SITE_LOGO: file upload + crop + linkUrl + alt
    │   └── ... contenido especifico de cada widget ...
    │
    ├── StyleTab (collapsible sections):
    │   ├── Tipografia: font, size, weight, align, line-height, letter-spacing
    │   ├── Colores: bg, text
    │   ├── Borde: radius, width, style, color
    │   ├── Efectos: opacity, box-shadow (decomposed x/y/blur/spread/color/inset), CSS filters
    │   ├── Tamano: width (mode selector), height, min/max width, min/max height
    │   ├── Espaciado: margin + padding (4-lados con unidad)
    │   └── Avanzado: transform (rotate/scale/translate), hover (opacity/shadow/transform),
    │       animacion (type + duration + delay), border-radius individual (4 esquinas),
    │       text shadow
    │
    └── AdvancedTab:
        ├── Visibilidad (hiddenOn selector)
        ├── HTML Tag (section, div, main, article, header, footer, nav, etc.)
        ├── Clase CSS personalizada
        ├── CSS ID
        └── CSS personalizado (textarea)
```

### 7.3 Keyboard Shortcuts

| Tecla | Accion | Ambito |
|-------|--------|--------|
| `Ctrl+Z` | Deshacer | Global |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Rehacer | Global |
| `Delete` / `Backspace` | Eliminar elemento activo | Global |
| `Escape` | Deseleccionar elemento | Global |
| `Ctrl+D` | Duplicar elemento activo | Global |
| `Ctrl+Shift+C` | Copiar estilos del elemento activo | Global |
| `Ctrl+Shift+V` | Pegar estilos al elemento activo | Global |

Se ignoran cuando el foco esta en `INPUT`, `TEXTAREA` o `contenteditable`.

---

### 7.3 Accesibilidad del árbol

`StructurePanel` implementa `role="tree"` / `treeitem` con roving tabindex,
`aria-level`, `aria-expanded` y `aria-selected`. Atajos: flechas para moverse y
expandir/colapsar, Home/End, Enter/Espacio para seleccionar y Supr/Backspace
para eliminar (respetando locked/readOnly). Las acciones solo-icono tienen
`aria-label` y el foco visible usa `--vbe-focus` (compatible con dark mode).

El Canvas aplica el mismo criterio: wrappers `role="group"`, `tabIndex=0`,
`aria-label` con tipo/extracto/estado, Enter/Espacio para seleccionar, Escape
para limpiar y Supr para borrar con guardas de locked/readOnly. No intercepta
inputs ni `contenteditable`.

El inspector usa tablists con `aria-selected/controls`, labels `htmlFor/id`,
`aria-describedby`, ColorPicker como diálogo con Esc/foco y etiquetas de
contraste `slate-600`. Pendiente: checklist WCAG formal y lector de pantalla.

## 8. Backend PHP

### 8.1 Endpoints AJAX

| Action | Nonce | Capability | Metodo | Descripcion |
|--------|-------|------------|--------|-------------|
| `velocita_save_page` | ✓ | `edit_posts` | POST | Guarda pagina (crea o actualiza) + regenera CSS |
| `velocita_autosave` | ✓ | `edit_posts` | POST | Autoguardado silencioso (debounce 2s) |
| `velocita_delete_page` | ✓ | `delete_posts` | POST | Envia pagina a papelera |
| `velocita_save_template` | ✓ | `edit_posts` | POST | Guarda plantilla como CPT `velocita_template` |
| `velocita_list_templates` | ✓ | `edit_posts` | POST | Lista plantillas del usuario |
| `velocita_delete_template` | ✓ | `edit_posts` | POST | Elimina plantilla por ID |
| `velocita_make_global` | ✓ | `edit_posts` | POST | Convierte elemento en widget global |
| `velocita_get_globals` | ✓ | `edit_posts` | POST | Lista widgets globales |
| `velocita_regenerate_css` | ✓ | `manage_options` | POST | Purga y regenera todo el CSS cacheado |
| `velocita_submit_form` | ✓ | public | POST | Procesa envio de formulario (webhook, email, CRM, redirect) |

### 8.2 Frontend Render Flow

```php
// 1. the_content filter (priority 1)
add_filter('the_content', 'velocita_builder_frontend_render', 1);

function velocita_builder_frontend_render($content) {
  if (is_admin() || !in_the_loop() || !is_main_query()) return $content;

  $post = get_queried_object();
  if (!$post || $post->post_type === 'velocita_layout') return $content;

  $elements_json = get_post_meta($post->ID, '_velocita_elements_json', true);
  if (empty($elements_json)) return $content;

  // Remove wpautop and other content filters
  remove_filter('the_content', 'wpautop');
  remove_filter('the_content', 'wptexturize');

  $elements = json_decode(wp_unslash($elements_json), true);
  if (!is_array($elements)) return $content;

  return velocita_builder_render_elements($elements, $post->ID);
}

// 2. Recursive renderer
function velocita_builder_render_elements($elements, $post_id) {
  $html = '';
  foreach ($elements as $el) {
    $html .= velocita_builder_render_element($el, $post_id);
  }
  return $html;
}

// 3. Single element renderer
function velocita_builder_render_element($el, $post_id) {
  $type = $el['type'] ?? '';
  $id   = $el['id'] ?? '';
  $base_class = 'vb-el-' . esc_attr($id);

  // Render children recursively
  $children_html = '';
  if (!empty($el['children'])) {
    foreach ($el['children'] as $child) {
      $children_html .= velocita_builder_render_element($child, $post_id);
    }
  }

  // Dispatch to registered widget renderer
  $registry = $GLOBALS['velocita_widget_registry'] ?? [];
  if (isset($registry[$type])) {
    return call_user_func($registry[$type], $el, $children_html, $base_class, $resolve_text, $post_id);
  }

  return '<div class="' . $base_class . '">Elemento desconocido</div>';
}
```

### 8.3 CSS Caching Strategy

```
GUARDAR
  velocita_builder_save_css_file($post_id, $elements)
    → wp_mkdir_p(/uploads/velocita/css/)
    → genera CSS via velocita_builder_generate_css_from_elements()
    → file_put_contents(/uploads/velocita/css/post-{id}.css)
    → update_post_meta('_velocita_css_path', 'velocita/css/post-{id}.css')

CARGAR (FRONTEND)
  velocita_builder_enqueue_public_assets()
    → get_post_meta('_velocita_css_path')
    → file_exists() check
    → Si no existe: regenerar via save_css_file()
    → wp_enqueue_style() con version = filemtime() (cache busting)

REGENERAR (ADMIN)
  velocita_builder_ajax_regenerate_css()
    → glob(/uploads/velocita/css/post-*.css) → unlink todos
    → get_posts() con meta_key=_velocita_elements_json
    → Re-generar cada CSS file
    → Retorna conteo: { deleted: N, regenerated: M }

LIMPIAR (DELETE PAGE)
  velocita_builder_delete_css_file($post_id) — hook: before_delete_post
    → unlink(/uploads/velocita/css/post-{id}.css)
    → delete_post_meta('_velocita_css_path')
    → delete_post_meta('_velocita_elements_json')
```

---

### 8.4 SEO por página

`includes/features/seo.php` gestiona:

- Meta: `_velocita_seo_title`, `_velocita_seo_description`,
  `_velocita_seo_canonical`, `_velocita_seo_image`, `_velocita_seo_noindex`.
- Sin plugin SEO imprime title, description, canonical, robots, Open Graph y
  Twitter desde `wp_head` (prioridad 0), solo en singulares y fuera de
  admin/feed/REST.
- Con un plugin SEO soportado no se imprime nada propio: se usan sus filtros
  públicos y, si el campo de Velocity está vacío, se conserva el valor del
  plugin (sin duplicar etiquetas).

| Plugin | Detección | Title | Description | Canonical | Robots | OG/Twitter |
|--------|-----------|-------|-------------|-----------|--------|------------|
| Yoast SEO | `WPSEO_VERSION` | `wpseo_title` | `wpseo_metadesc` | `wpseo_canonical` | `wpseo_robots` | `wpseo_opengraph_*`, `wpseo_twitter_*` |
| Rank Math | `RANK_MATH_VERSION` | `rank_math/frontend/title` | `rank_math/frontend/description` | `rank_math/frontend/canonical` | `rank_math/frontend/robots` | `rank_math/opengraph/facebook/*`, `rank_math/opengraph/twitter/*` |
| AIOSEO 4/5 | `AIOSEO_VERSION` | `aioseo_title` | `aioseo_description` | `aioseo_canonical_url` | `aioseo_robots_meta` | `aioseo_facebook_tags`, `aioseo_twitter_tags` |
| SEOPress | `SEOPRESS_VERSION` | `seopress_titles_title` | `seopress_titles_desc` | `seopress_titles_canonical` | `seopress_titles_robots` | `seopress_social_og_*`, `seopress_social_twitter_card_*` |
| The SEO Framework | `THE_SEO_FRAMEWORK_VERSION` | `the_seo_framework_pre_get_document_title` | `the_seo_framework_custom_field_description` / `the_seo_framework_generated_description` | `the_seo_framework_meta_generators` (generador canonical) | `the_seo_framework_robots_meta_array` | Indirecto vía title/description; imagen no se mapea |
| SmartCrawl | `SMARTCRAWL_VERSION` | — | — | — | — | — |
| Slim SEO | `SLIM_SEO_VERSION` | — | — | — | — | — |

- AIOSEO: `aioseo_robots_meta`, `aioseo_facebook_tags` y `aioseo_twitter_tags`
  son arrays; se reemplazan claves, no se añaden etiquetas.
- SEOPress entrega la etiqueta HTML completa en sus filtros sociales y de
  canonical/robots; se sustituye el atributo `content`/`href` para no duplicar.
- The SEO Framework no expone un filtro público específico de canonical: en
  5.x se reemplaza su generador en `the_seo_framework_meta_generators` (o se
  agrega uno si no está), conservando prev/next y shortlink; si el campo está
  vacío, TSF mantiene su canonical normal. En 4.x solo se integran title,
  description y robots.
- SmartCrawl y Slim SEO se detectan y se omite la salida propia, pero no se
  integran sus campos: no se verificaron filtros públicos estables para los
  cinco metadatos en esta fase. Quedan fuera sitemaps nativos, schema,
  redirecciones, breadcrumbs y análisis de contenido de cada plugin; Velocity
  no los genera ni los modifica.
- Canonical: ruta relativa del sitio o URL http(s) del mismo host (con o sin
  `www`); se rechazan externos, `//host` y esquemas peligrosos.
- Page Settings envía los campos en `velocita_save_page`; el servidor revalida
  `edit_post` y sanea cada valor.

### 8.5 Consentimiento de cookies

`includes/features/cookie-consent.php` y `assets/cookies.js` implementan un
banner SSR opcional (`site.cookieConsent`): mensaje, botones, política,
posición, categorías analítica/marketing y caducidad 30–365 días.

- Guarda `velocita_consent` JSON (`necessary`, `analytics`, `marketing`,
  `version`) con `path=/`, `SameSite=Lax` y expiración configurable.
- API `window.VelocityConsent { get, has, set, clear }` y evento
  `velocita:consent`.
- Activa una vez scripts con `type="text/plain"` y
  `data-vb-consent="analytics|marketing"`.
- No se imprime en admin, feeds ni REST; el JS solo se encola si está activo.
- **No es un CMP certificado**: no bloquea scripts no marcados, iframes, píxeles
  ni cookies de tema/plugins, y `clear()` no deshace scripts ya ejecutados.

## 9. Seguridad

### 9.1 Capas de Proteccion

| Capa | Implementacion | Archivo/Linea |
|------|---------------|---------------|
| CSRF | `check_ajax_referer('velocita_builder_action', 'nonce')` en los 9 endpoints | velocity-builder.php |
| Capabilities | `current_user_can('edit_posts')` / `delete_posts` / `manage_options` | velocity-builder.php |
| Output escaping | `esc_attr()`, `esc_html()`, `esc_url()`, `wp_kses_post()` | velocity-builder.php |
| Input sanitization | `sanitize_text_field()`, `sanitize_title()`, `intval()`, `wp_unslash()` | velocity-builder.php |
| SQL Injection | APIs de WordPress: `WP_Query`, `wp_insert_post`, `update_post_meta`, `get_posts` | velocity-builder.php |
| JSON validation | `json_last_error() !== JSON_ERROR_NONE` antes de usar datos | velocity-builder.php |
| XSS prevention | `velocita_builder_kses()` — custom kses con SVG + iframe + video | velocity-builder.php |
| CSS injection | `wp_strip_all_tags()` en `customCss` | velocity-builder.php |
| REST API | `permission_callback` con `current_user_can()` | velocity-builder.php |
| File cleanup | `before_delete_post` → elimina CSS cacheado + post_meta | velocity-builder.php |

### 9.2 Custom KSES — SVG + iframe + video + audio

`wp_kses_post()` elimina `<svg>`, `<path>`, `<iframe>`, `<video>`, `<audio>`. Velocity extiende los tags permitidos:

```php
function velocita_builder_allowed_html() {
  $allowed = wp_kses_allowed_html('post');

  // iframe (Google Maps, YouTube, Vimeo)
  $allowed['iframe'] = array(
    'src' => true, 'width' => true, 'height' => true,
    'frameborder' => true, 'allow' => true, 'allowfullscreen' => true,
    'loading' => true, 'referrerpolicy' => true, 'style' => true, 'title' => true,
  );

  // SVG elements
  $allowed['svg']    = array('xmlns' => true, 'viewBox' => true, 'width' => true, 'height' => true, 'fill' => true, 'stroke' => true, 'class' => true, 'style' => true);
  $allowed['path']   = array('d' => true, 'fill' => true, 'stroke' => true, 'stroke-width' => true);
  $allowed['circle'] = array('cx' => true, 'cy' => true, 'r' => true, 'fill' => true);
  $allowed['rect']   = array('x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true, 'fill' => true);
  $allowed['line']   = array('x1' => true, 'y1' => true, 'x2' => true, 'y2' => true, 'stroke' => true);
  $allowed['polygon'] = array('points' => true, 'fill' => true);
  $allowed['g']      = array('transform' => true, 'fill' => true, 'stroke' => true);
  $allowed['defs']   = array();
  $allowed['use']    = array('href' => true);

  // video + audio
  $allowed['video']  = array('src' => true, 'controls' => true, 'autoplay' => true, 'loop' => true, 'muted' => true, 'poster' => true, 'width' => true, 'height' => true, 'style' => true, 'class' => true);
  $allowed['source'] = array('src' => true, 'type' => true);
  $allowed['audio']  = array('src' => true, 'controls' => true, 'autoplay' => true, 'loop' => true, 'muted' => true, 'style' => true, 'class' => true);

  return $allowed;
}

function velocita_builder_kses($content) {
  return wp_kses($content, velocita_builder_allowed_html());
}
```

### 9.3 Sanitizacion Recursiva del JSON

```php
function velocita_builder_sanitize_elements($elements) {
  if (!is_array($elements)) return $elements;
  foreach ($elements as &$el) {
    if (isset($el['content']) && is_array($el['content'])) {
      // Sanitize text fields
      if (!empty($el['content']['text']))    $el['content']['text']    = velocita_builder_kses($el['content']['text']);
      if (!empty($el['content']['subtext'])) $el['content']['subtext'] = velocita_builder_kses($el['content']['subtext']);
      if (!empty($el['content']['html']))    $el['content']['html']    = velocita_builder_kses($el['content']['html']);
    }
    // Recurse into children
    if (!empty($el['children']) && is_array($el['children'])) {
      $el['children'] = velocita_builder_sanitize_elements($el['children']);
    }
  }
  return $elements;
}
add_filter('velocita_before_save_elements', 'velocita_builder_sanitize_elements');
```

---

## 10. Rendimiento y Optimizacion

### 10.0 Panel Velocity > Rendimiento

La pantalla `velocity-performance` mide solo con datos locales: CSS generado en uploads/velocita/css, JSON de _velocita_elements_json (total, media y maximo), imagenes base64 > 100 KB y assets de dist-wp. Cada metrica se compara con su presupuesto (CSS < 120 KB, entry JS < 10 KB, chunk < 700 KB, base64 < 100 KB) y muestra PASS/WARN/FAIL. No hace peticiones HTTP ni bloquea el admin.

### 10.1 Metricas

| Metrica | Valor |
|---------|-------|
| JS del editor | ~830 KB sin comprimir, ~219 KB gzip (entrada + chunks) |
| JS en frontend | **0 KB** |
| CSS global inline | ~2.5 KB |
| CSS por pagina | Archivo estatico cacheado en `/uploads/velocita/css/` |
| CSS cache busting | `filemtime()` como version del stylesheet |
| Tiempo renderizado PHP | O(n), n = numero de elementos |
| Autosave debounce | 2 segundos |
| History (undo/redo) | 50 niveles maximo |
| Media queries | 768px (tablet), 480px (mobile) |
| Limpieza de archivos | `before_delete_post` hook elimina CSS + post_meta |

### 10.2 Estrategia de Code Splitting

```
┌─────────────────────────────────────────┐
│  ADMIN (wp-admin)                        │
│  ┌─────────────────────────────────────┐│
│  │ velocity-builder.js (780 B)          ││
│  │ └ chunks/app-*.js (React + editor)   ││
│  │ └ chunks/vendor-*.js (React/lucide)  ││
│  │ └ chunks/*Modal-*.js (lazy al abrir) ││
│  │ • 93 widgets en Canvas              ││
│  └─────────────────────────────────────┘│
│  CSS: velocity-builder.css (~66 KB)      │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│  FRONTEND (visitante)                    │
│  ┌─────────────────────────────────────┐│
│  │ velocity-builder.js: NO SE CARGA    ││
│  └─────────────────────────────────────┘│
│  CSS: post-{id}.css (cacheado)          │
│  HTML: PHP puro (server-side)           │
└─────────────────────────────────────────┘
```

Los modales ya se cargan con imports dinamicos. Para nuevos widgets, mantener el
renderer en Canvas y evitar registrar un segundo sistema de widgets:

```typescript
// Carga perezosa de widgets pesados
const AccordionEditor = React.lazy(() => import('./widgets/AccordionEditor'));
const CarouselEditor  = React.lazy(() => import('./widgets/CarouselEditor'));
```

---

## 11. Popup Builder

### 11.1 Arquitectura

```
CPT: velocita_popup → _velocita_elements_json (mismo formato que paginas)
Metabox: trigger (load/exit/scroll/inactivity), animacion, frecuencia, auto-cierre, targeting
Frontend: HTML puro + ~2KB JS vanilla con triggers, ESC, scroll lock, cookies
```

### 11.2 Triggers

| Trigger | Config | Comportamiento |
|---------|--------|---------------|
| `load` | delay (seg) | Muestra tras X segundos |
| `exit` | — | Muestra al salir el cursor del viewport |
| `scroll` | scroll % | Muestra al hacer scroll al X% |
| `inactivity` | delay (seg) | Muestra tras X segundos de inactividad |

### 11.3 Frecuencia

| Valor | Cookies |
|-------|---------|
| `0` | Siempre (sin cookie) |
| `1` | 1 vez al dia |
| `7` | 1 vez por semana |
| `30` | 1 vez al mes |
| `session` | sessionStorage (por sesion) |

---

## 12. Advanced Forms

### 12.1 Pipeline de Envio

Usuario → JS intercepta submit (.vb-form) → AJAX POST admin-ajax.php (velocita_submit_form) →
Webhook (wp_remote_post) + Email (wp_mail) + Mailchimp (API) + Redirect

### 12.2 Config por Formulario

| Campo | Descripcion |
|-------|-------------|
| `webhookUrl` | URL de Zapier/Make para webhook |
| `emailTo` | Email destino (default: admin_email) |
| `emailSubject` | Asunto del email |
| `redirectUrl` | URL de redireccion post-envio |
| `mailchimpList` | ID de lista Mailchimp |
| `steps` | Numero de pasos (1-4, multi-step) |

### 12.3 Mailchimp

Settings page: `Ajustes > Velocity Forms` → API Key.
Usa `api.mailchimp.com/3.0/lists/{id}/members` con merge_fields.

---

## 13. Motion Effects

### 13.1 Propiedades

| Propiedad | CSS/JS |
|-----------|--------|
| `motionSticky` + `motionStickyOffset` | `position:sticky; top:Xpx` |
| `motionParallax` + `motionParallaxSpeed` | `translate3d()` via scroll JS |
| `motionEntrance` (fade/slide/zoom) | `IntersectionObserver` con rootMargin |
| `motionEntranceOffset` | Offset del trigger |

### 13.2 JS (~900B vanilla)

Sticky aplica CSS inline. Parallax usa `will-change:transform`. Entrance usa IntersectionObserver.

---

## 14. Version History

`post_updated` → save revision with JSON. `wp_restore_post_revision` → restore JSON + regenerate CSS.
Limit: 15 revisions per page. Admin bar: "Historial (N revisiones)".

---

## 15. Dynamic Binding (16 fields)

Post: title/author/date/excerpt/featured_image/categories/tags.
Site: title/tagline/current_year.
ACF: acf_text/acf_image/acf_url (usa `acfFieldName`).
WooCommerce: woo_price/woo_title (usa `fallbackValue` como product_id).
Custom: custom_meta.

---

## 16. WooCommerce Widgets

`product_grid` (wc_get_products, grid responsivo) + `add_to_cart` (boton ?add-to-cart={id}).
Registrados condicionalmente: `class_exists('WooCommerce')`.

La biblioteca de kits incluye **Tienda**, **Producto**, **Carrito** y **Checkout** (16-20 nodos), ocultos y bloqueados si WooCommerce no esta activo.
"

---

## 17. API de Extension

### 17.1 Widgets Personalizados

```typescript
// 1. Registrar en el editor (JS)
import { ComponentRegistry } from "velocity-builder/core/registry/ComponentRegistry";
import { ElementType } from "velocity-builder/types";

const MI_WIDGET = "mi_widget" as ElementType;

ComponentRegistry.register({
  type: MI_WIDGET,
  name: "Mi Widget",
  label: "Mi Widget",
  desc: "Widget personalizado",
  group: "Personalizado",
  icon: "Star",
  defaultContent: { text: "Contenido por defecto" },
  // Opcional: render de preview para el editor.
  render: ({ element }) => <div>{element.content.text}</div>,
});
```

```php
// 2. Registrar renderer PHP
add_action('init', function() {
  velocita_register_widget('mi_widget', function($el, $children_html, $base_class, $resolve_text, $post_id) {
    $content = $el['content'] ?? [];
    $text = esc_html($content['text'] ?? 'Default');
    return '<div class="' . esc_attr($base_class) . '">'
         . '<h3>' . $text . '</h3>'
         . $children_html
         . '</div>';
  });
}, 20);

// 3. CSS especifico del widget (opcional)
add_action('wp_enqueue_scripts', function() {
  wp_add_inline_style('velocita-base', '.vb-el-abc .mi-clase { color: red; }');
});
```

### 17.2 Sistema de Hooks (Middlewares)

```javascript
// window.velocitaHooks expuesto globalmente

// Actions: ejecutar codigo en momentos especificos
velocitaHooks.addAction('velocita/element/created', (element) => {
  console.log('Elemento creado:', element.type, element.id);
});

velocitaHooks.addAction('velocita/element/deleted', (id) => {
  console.log('Elemento eliminado:', id);
});

velocitaHooks.addAction('velocita/editor/ready', () => {
  console.log('Editor inicializado');
});

// Filters: modificar datos antes de que se usen
velocitaHooks.addFilter('velocita/inspector/tabs', (tabs) => {
  return [...tabs, { id: 'mi_tab', label: 'Mi Pestana' }];
});

velocitaHooks.addFilter('velocita/widgets/list', (widgets) => {
  return widgets.filter(w => w.group !== 'Oculto');
});
```

```php
// PHP hooks
add_filter('velocita_render_element_html', function($html, $el) {
  // Agregar atributos SEO a headings
  if (($el['type'] ?? '') === 'heading') {
    $html = str_replace('<h2', '<h2 itemprop="headline"', $html);
  }
  return $html;
}, 10, 2);

add_filter('velocita_before_save_elements', function($elements) {
  // Sanitizar o modificar antes de guardar
  return $elements;
});
```

### 17.3 Hooks Disponibles

**Actions (JS):**

| Hook | Argumentos | Descripcion |
|------|-----------|-------------|
| `velocita/editor/ready` | — | Editor inicializado |
| `velocita/element/selected` | element | Elemento seleccionado |
| `velocita/element/deselected` | — | Elemento deseleccionado |
| `velocita/element/created` | element | Elemento creado |
| `velocita/element/deleted` | id | Elemento eliminado |
| `velocita/element/updated` | id, partial | Elemento actualizado |
| `velocita/save/before` | pageData | Antes de guardar |
| `velocita/save/after` | result | Despues de guardar |

**Filters (JS):**

| Hook | Argumentos | Descripcion |
|------|-----------|-------------|
| `velocita/inspector/tabs` | tabs[] | Modificar pestanas del inspector |
| `velocita/widgets/list` | widgets[] | Modificar lista de widgets |
| `velocita/render/content` | html, element | Modificar HTML renderizado |
| `velocita/style/defaults` | defaults | Modificar estilos por defecto |

**Filters (PHP):**

| Hook | Argumentos | Descripcion |
|------|-----------|-------------|
| `velocita_render_element_html` | html, el | Modificar HTML de salida |
| `velocita_before_save_elements` | elements | Sanitizar/modificar antes de guardar |

---

## 18. Referencia de Estilos

### 18.1 Mapa Completo JSON → CSS (PHP)

```
paddingTop       → padding-top
paddingBottom    → padding-bottom
paddingLeft      → padding-left
paddingRight     → padding-right
marginTop        → margin-top
marginBottom     → margin-bottom
marginLeft       → margin-left
marginRight      → margin-right
textAlign        → text-align
backgroundColor  → background-color
textColor        → color
borderRadius     → border-radius
fontSize         → font-size
fontWeight       → font-weight
borderWidth      → border-width
borderColor      → border-color
maxWidth         → max-width
fontFamily       → font-family
lineHeight       → line-height
letterSpacing    → letter-spacing
textTransform    → text-transform
textDecoration   → text-decoration
opacity          → opacity
boxShadow        → box-shadow
borderStyle      → border-style
position         → position
zIndex           → z-index
overflow         → overflow
width            → width
height           → height
minWidth         → min-width
minHeight        → min-height
maxHeight        → max-height
gap              → gap
flexDirection    → flex-direction
justifyContent   → justify-content
alignItems       → align-items
alignSelf        → align-self
flexWrap         → flex-wrap
order            → order
flexGrow         → flex-grow
flexShrink       → flex-shrink
backgroundImage  → background-image (gradient: raw, url: url())
backgroundPosition → background-position
backgroundAttachment → background-attachment
backgroundRepeat → background-repeat
backgroundSize   → background-size
borderRadiusTopLeft     → border-top-left-radius
borderRadiusTopRight    → border-top-right-radius
borderRadiusBottomRight → border-bottom-right-radius
borderRadiusBottomLeft  → border-bottom-left-radius
textShadow       → text-shadow
```

### 18.2 Propiedades Computadas (No 1:1)

| Grupo | Propiedades | CSS generado |
|-------|------------|-------------|
| Transform | rotate + scale + translateX/Y + skewX/Y | `transform: rotate(45deg) scale(1.2) translateX(10px)` |
| Filtros | filterBlur + brightness + contrast + grayscale + sepia | `filter: blur(2px) brightness(1.1)` |
| Animacion | animationType + duration + delay | `animation: fadeIn 0.5s 0s both` |
| Hover | hoverOpacity + hoverBoxShadow + hoverTransform | `:hover { opacity:0.8; box-shadow:...; transform:... }` |
| Visibilidad | hiddenOn | `@media { display:none !important }` |
| Responsive | responsive.tablet/mobile | `@media { ...overrides... }` |
| Overlay | backgroundOverlay + boxShadow | `box-shadow: SHADOW, inset 0 0 0 9999px COLOR` |

---

## 19. Referencia de Widgets

### 19.1 Seccion (Section)

| Campo | Tipo | Descripcion |
|-------|------|-------------|
| `children` | PageElement[] | Elementos hijos dentro de la seccion |
| `columnsLayout` | string | "1-col", "2-col", "3-col", "4-col", "sidebar-left", "sidebar-right" |
| `flexDirection` | string | "row", "column", "row-reverse", "column-reverse" |
| `contentWidth` | string | "boxed" o "full_width" |
| `htmlTag` | string | "section" (default), "div", "main", "article", "header", "footer", etc. |

### 13.2 Encabezado (Heading) / Parrafo (Paragraph)

| Campo | Tipo | Descripcion |
|-------|------|-------------|
| `content.text` | string | Texto del encabezado/parrafo |
| `dynamicBinding` | object | Enlace dinamico (post_title, site_title, etc.) |

### 13.3 Imagen (Image)

| Campo | Tipo | Descripcion |
|-------|------|-------------|
| `content.url` | string | URL de la imagen |
| `content.alt` | string | Texto alternativo |
| `objectFit` | string | "cover", "contain", "fill", "none", "scale-down" |

### 13.4 Boton (Button)

| Campo | Tipo | Descripcion |
|-------|------|-------------|
| `content.label` | string | Texto del boton |
| `content.linkUrl` | string | URL del enlace |
| `linkTarget` | string | "_self" o "_blank" |

### 13.5 Contador / Estadistica / Rating / Progreso

| Campo | Tipo | Descripcion |
|-------|------|-------------|
| `content.statValue` | string | Valor numerico |
| `content.statSuffix` | string | Sufijo (%, +, etc.) |
| `content.text` | string | Etiqueta |

### 13.6 Testimonio (Testimonial)

| Campo | Tipo | Descripcion |
|-------|------|-------------|
| `content.text` | string | Texto del testimonio |
| `content.subtext` | string | Nombre del autor |
| `content.url` | string | URL del avatar |

---

## 20. Referencia de Hooks

### 20.1 Hooks de WordPress (PHP)

```php
// Acciones
add_action('admin_menu', 'velocita_builder_add_admin_menu');
add_action('admin_enqueue_scripts', 'velocita_builder_enqueue_admin_assets');
add_action('init', 'velocita_init_widgets', 5);
add_action('init', 'velocita_builder_register_cpt');
add_action('wp_ajax_velocita_save_page', 'velocita_builder_ajax_save_page');
add_action('wp_ajax_velocita_autosave', 'velocita_builder_ajax_autosave');
add_action('wp_ajax_velocita_regenerate_css', 'velocita_builder_ajax_regenerate_css');
add_action('before_delete_post', 'velocita_builder_delete_css_file');
add_action('wp_enqueue_scripts', 'velocita_builder_enqueue_public_assets');

// Filtros
add_filter('the_content', 'velocita_builder_frontend_render', 1);
add_filter('velocita_before_save_elements', 'velocita_builder_sanitize_elements');
add_filter('velocita_render_element_html', 'velocita_builder_add_motion_attrs', 20, 2);
add_filter('velocita_render_element_html', 'velocita_builder_section_wrapper', 10, 2);
add_filter('wp_revisions_to_keep', 'velocita_builder_limit_revisions', 10, 2);
add_filter('wp_get_post_revisions', 'velocita_builder_revision_title');

// Acciones
add_action('wp_ajax_velocita_submit_form', 'velocita_builder_submit_form');
add_action('wp_ajax_nopriv_velocita_submit_form', 'velocita_builder_submit_form');
add_action('wp_restore_post_revision', 'velocita_builder_restore_revision', 10, 2);
add_action('admin_bar_menu', 'velocita_builder_admin_bar_revisions', 100);
```

---

## 21. Despliegue y Operaciones

### 21.1 Archivos a Desplegar

```
wp-content/plugins/velocity-builder/
├── velocity-builder.php          # Plugin principal
├── velocity-builder.js           # Bundle React compilado
├── template-velocity.php         # Template override
└── template-velocity-full.php    # Template wrapper
```

### 21.2 Comandos

```bash
# Desarrollo
npm run dev           # Vite dev server con HMR

# Compilacion para WP
npm run build:wp      # Vite build → dist-wp/

# Verificacion
npx tsc --noEmit      # TypeScript type checking
php -l velocity-builder.php  # PHP syntax check

# Sync a carpeta deploy
Copy-Item dist-wp/velocity-builder.js plugin-test/velocity-builder/ -Force
Copy-Item velocity-builder.php plugin-test/velocity-builder/ -Force
```

### 21.3 Modo Fullscreen

Anade `&velocita_fullscreen=1` a la URL del builder para ocultar el menu de WordPress:

```
admin.php?page=velocity-builder&velocita_post_id=9&velocita_fullscreen=1
```

### 21.4 Regeneracion Manual de CSS

Desde el editor: boton `RefreshCw` en el Header → regenera todos los archivos CSS cacheados.

Desde codigo:
```php
do_action('wp_ajax_velocita_regenerate_css');
```

---

## 22. Resolucion de Problemas

### 22.1 Error 503 en Hosting Compartido

**Causa:** El generador de CSS consume demasiado tiempo de CPU en shared hosting.

**Solucion:**
1. El CSS se cachea como archivo estatico despues del primer guardado
2. Si el CSS no existe, se genera bajo demanda (solo la primera vez)
3. Usa el boton "Regenerar CSS" para forzar la regeneracion
4. Verifica que `/uploads/velocita/css/` tenga permisos de escritura

### 16.2 Los cambios no se ven en el Frontend

1. Purga la cache del hosting (Hostinger: LiteSpeed Cache)
2. Accede con `?nocache=1` para bypass de cache
3. Verifica que `_velocita_css_path` exista en `wp_postmeta`
4. Verifica que el archivo CSS exista en `/uploads/velocita/css/`

### 16.3 Error "Unmatched }" en PHP

Verifica la sintaxis:
```bash
php -l velocity-builder.php
```

### 16.4 Widgets nuevos no aparecen en el panel

1. Verifica que `ElementType` este en `src/types.ts`
2. Verifica que `defaultStyles[type]` exista en `src/data.ts`
3. Verifica que el widget este en `WidgetsPanel` (Sidebar.tsx)
4. Verifica que `renderContent` tenga el caso en Canvas.tsx
5. Re-compila: `npm run build:wp`

---

## 23. A/B Testing (P2-08)

Modulo opt-in por pagina. **Por defecto esta desactivado**: si una pagina no tiene un experimento valido no se asigna cookie, no se redirige y no se escribe en la base de datos.

### 23.1 Configuracion

En `Ajustes de pagina` → `Experimento A/B`:

- Activar experimento.
- Seleccionar la pagina variante (B): otra pagina publicada y editable; nunca la misma.
- Trafico a B (1-99 %); el resto ve A.
- URL objetivo: ruta (`/gracias`) o URL del mismo dominio.

Se guarda en el meta `_velocita_ab_experiment` de la pagina control (A) con el guardado normal:

```json
{ "enabled": true, "variant_id": 123, "split": 50, "goal_url": "https://ejemplo.com/gracias" }
```

El servidor normaliza el split a 1-99, descarta URLs de otros dominios o esquemas peligrosos y desactiva el experimento si la variante no es una pagina publicada editable.

### 23.2 Flujo de asignacion

- Solo peticiones GET de frontend; se excluyen admin, AJAX, REST, cron, preview, feed, 404 y WP-CLI.
- Los usuarios con `edit_posts` ven siempre A y no reciben cookie.
- Cookie `vb_ab_{control_id}` = `a|b`, 30 dias, `path=/`, `SameSite=Lax`, `HttpOnly` y `Secure` con SSL.
- Sin cookie se reparte segun `split`; se guarda y se cuenta una impresion. Con bucket B se hace `wp_safe_redirect` 302 a la variante (sin query adicional que pueda provocar bucles).
- La variante no vuelve a ejecutar experimentos; recibe `noindex` via `wp_robots` y canonical hacia el control (salvo que tenga un canonical propio configurado).
- Conversion: al visitar `goal_url` con cookie se incrementa una vez por cookie (`vb_ab_conv_{control_id}`).
- El filtro `velocita_ab_force_bucket` permite forzar `a` o `b` en QA/tests.

### 23.3 Metricas

Tabla `{prefix}velocita_ab_stats` (`experiment_id`, `bucket`, `impressions`, `conversions`, indice unico `experiment_id+bucket`). Los incrementos usan `INSERT ... ON DUPLICATE KEY UPDATE`; no se escribe ninguna option por visita. Helpers: `velocita_ab_get_stats($id)` y `velocita_ab_reset_stats($id)`. La seccion del editor muestra A/B por AJAX (`velocita_ab_stats`, nonce + `edit_post`).

Prueba de integracion: `wp eval-file tests/wp/ab-testing.php --user=<id-admin>`.

### 23.4 Privacidad y limites

- Si el banner de consentimiento esta activo y la categoria `analytics` no fue aceptada, se sirve A, no se asigna cookie y no se cuenta impresion.
- No hay significancia estadistica, segmentacion, pruebas multi-variante ni experimentos en entradas: solo paginas y dos variantes.
- No gestiona caches externas: si una cache sirve HTML sin pasar por PHP, el reparto y las metricas no se ejecutan. Configura `Vary: Cookie` o excluye la pagina de la cache.
- Los editores y las peticiones de QA no contaminan las metricas.

---

## 24. MCP (Abilities API)

Fase 2 del MCP de Velocity Builder. Incluye un **servidor MCP propio** sobre las abilities nativas de WordPress y mantiene la integración con adaptadores externos. El servidor propio no depende de easy-mcp.

### 24.1 Abilities

| Ability | Tipo |
|---|---|
| `velocita/get-site-info` | lectura |
| `velocita/list-documents` | lectura, filtros `type/status/search/page/per_page` |
| `velocita/get-document` | lectura |
| `velocita/create-document` | escritura, draft por defecto |
| `velocita/update-document` | escritura, conflicto 409 con `expected_modified` |
| `velocita/manage-elements` | escritura, `insert/update/move/duplicate/remove/replace` |
| `velocita/get-design-system` | lectura |
| `velocita/create-preview-link` | lectura |
| `velocita/list-widgets` | lectura |
| `velocita/validate-document` | lectura, valida un arbol y devuelve errores |
| `velocita/list-widget-schemas` | lectura, 93 widgets con `schemaVersion`/`requires` y sin defaults |
| `velocita/get-widget-schema` | lectura, `contentSchema`/defaults/`requires` por tipo; 404 si no existe |
| `velocita/publish-document` | escritura, exige `publish_pages`/`publish_posts` + `allow_publish` |
| `velocita/update-design-system` | escritura, design system/global classes/variables |
| `velocita/delete-document` | escritura, trash o force+confirm |
| `velocita/duplicate-document` | escritura, copia draft sin código/A-B |

Categoría `velocita`. Registro en `wp_abilities_api_init` y `abilities_api_init` (compatibilidad), con guard anti-doble. Cada ability declara `meta.mcp.public = true`, `meta.mcp.type = tool` y anotaciones `readonly/destructive/idempotent`.

`assets/widget-catalog.json` usa `schemaVersion: 2` y contiene los 93 widgets con `type`, `label`, `group`, `requires`, `defaultContent`, `contentSchema` y `structural`; se genera con `npm run catalog:widgets` y alimenta `list-widget-schemas`/`get-widget-schema`.

- `contentSchema` es un JSON Schema inferido de `defaultContent`: objeto con `properties` por clave (string/number/boolean/array/object/null), `items` en arrays, `additionalProperties: true` y enums/formato cuando el valor por defecto lo permite. Los widgets sin `defaultContent` usan `{type:"object", properties:{}, additionalProperties:true}`. No se inventan campos `required`.
- `requires` indica dependencias opcionales. Los 24 widgets de WooCommerce se publican con `requires: "woocommerce"`; el resto usa cadena vacía o `code` para `shortcode`. Así el catálogo sigue teniendo 93 widgets aunque WooCommerce no esté activo.
- `list-widget-schemas` devuelve `schemaVersion`, `count` y, por widget, `schemaVersion`/`type`/`label`/`group`/`requires`/`structural` (sin defaults). `get-widget-schema` devuelve el objeto completo con `contentSchema`, `requires`, `structural`, `defaultContent` y `schemaVersion`; un tipo desconocido responde 404 `velocita_mcp_widget_not_found`.
- Si falta el JSON, el fallback PHP mantiene `schemaVersion: 2` y `contentSchema` vacío para no romper clientes.

### 24.2 Permisos y seguridad

- Solo Application Password (Basic) sobre HTTPS; las cookies no se aceptan. Sin header Basic → 401 y `WWW-Authenticate`. HTTPS se exige salvo `local`/`development`.
- Lectura: `velocita_mcp_enabled` + usuario autenticado + (`builder` o `manage_options`) + `edit_posts`.
- Escritura: lectura + `velocita_mcp_read_only` desactivado + `edit_post`/`edit_pages` + builder. Publicar/private exige además `velocita_mcp_allow_publish` y `publish_pages`/`publish_posts`.
- Rate limit por usuario+IP: 120 lecturas/min y 30 escrituras/min (transient). Devuelve `mcp_rate_limited` con `retry_after`.
- Payload máximo 2 MB y profundidad JSON limitada. Cabeceras `X-Content-Type-Options: nosniff` y `Referrer-Policy: no-referrer`.
- Solo se aceptan `page`, `post`, `velocita_layout`, `velocita_loop_item` y `velocita_popup`; revisiones, autosaves, attachments y productos quedan fuera.
- `html_block`/`shortcode` exigen `velocita_builder_user_can('code')`; se elimina `vbTrusted` de la entrada y no se aceptan `customCss`/`customJs*`.
- `get-document`/`get-design-system` ocultan CSS/JS salvo `include_code=true` con capability `code`.
- `manage-elements operation=replace` y `delete-document force=true` exigen `confirm=true`.
- Los writes y denegaciones se auditan como `mcp_<operation>`/`mcp_denied`.

### 24.3 Pantalla Velocity > MCP

Requiere `manage_options`. Muestra el **Servidor MCP de Velocity** activo en `rest_url('velocity/v1/mcp')`, estado, versión de WordPress, toggles `velocita_mcp_enabled` / `velocita_mcp_read_only` / `velocita_mcp_allow_publish` (nonce + `admin_post`), panel de seguridad (HTTPS, Application Passwords, read-only, allow_publish, revoke de passwords de Velocity), prompt copiable con configuración JSON base64 y `claude mcp add`, tabla de las 16 tools con nombre MCP y modo, y un bloque avanzado para generar una Application Password (se muestra una vez, caduca a los 5 minutos y nunca se guarda en options). Si hay password en el transient, el prompt incluye el header Basic ya codificado en base64; si no, deja `<APP_PASSWORD_BASE64>`.

Ejemplo de configuración:

```json
{
  "mcpServers": {
    "velocity-builder": {
      "type": "http",
      "url": "https://sitio.com/wp-json/velocity/v1/mcp",
      "headers": { "Authorization": "Basic <APP_PASSWORD_BASE64>" }
    }
  }
}
```

### 24.4 Servidor MCP propio

Endpoint: `/wp-json/velocity/v1/mcp` (Streamable HTTP, POST JSON-RPC 2.0).

- `initialize` negocia `protocolVersion` (`2025-06-18`, `2025-03-26`, `2024-11-05`; por defecto `2025-06-18`).
- `notifications/initialized` responde 202 sin cuerpo.
- `tools/list` publica solo abilities `velocita/*` con `meta.mcp.public`; nombre MCP con guiones (`velocity-get-site-info`).
- `tools/call` ejecuta `wp_get_ability(...)->execute($args)` y devuelve `content`, `structuredContent` e `isError`.
- `ping` devuelve `{}`. Método desconocido `-32601`, JSON inválido `-32700`, params inválidos `-32602`.
- GET/HEAD devuelven 405; no hay SSE en v1. Una petición por llamada (sin batch).
- Autenticación: solo Application Password de WordPress (Basic) sobre HTTPS; se rechazan cookies. Sin header Basic o sin sesión → 401 con `WWW-Authenticate`. Si `velocita_mcp_enabled` está off → 403 `mcp_disabled`; sin HTTPS → 403 `https_required`. No hay tokens ni OAuth propios.
- Las abilities siguen validando permisos, read-only, allow_publish, rate limit, conflicto, tipos, código y confirmaciones.

### 24.5 Adaptadores externos

La pantalla mantiene una sección secundaria para easy-mcp y otros adaptadores detectados con `rest_get_server()->get_routes()`. En staging se reconoce `/wp-json/easy-mcp/v1/mcp`. El servidor propio no los necesita; el adaptador oficial sigue enlazado para quien lo prefiera.

### 24.6 Tests y límites

Pruebas de integración:

```bash
npm run catalog:widgets
wp eval-file tests/wp/mcp.php --user=<id-admin>
wp eval-file tests/wp/mcp-server.php --user=<id-admin>
wp eval-file tests/wp/mcp-security.php --user=<id-admin>
```

Los helpers puros (status, merge, IDs, conflicto, límites, tipos permitidos, código, rate key, payload, confirmación, mapeo de nombres y JSON-RPC) se prueban en `tests/php/unit.php`.

`npm run catalog:widgets` genera `assets/widget-catalog.json` (schemaVersion 2, `contentSchema` y `requires`) desde `src/utils/initWidgets.ts` con esbuild y `initWidgetRegistry({ woocommerce: true })`; el JSON se versiona y es la fuente de `list-widget-schemas`/`get-widget-schema` (fallback al registro PHP si falta). `npm run catalog:check` verifica que el JSON esté sincronizado.

Límites v1: solo POST JSON-RPC (sin SSE), una petición por llamada, sin batch y sin UI específica para multisite. Las escrituras están en read-only por defecto, `allow_publish` está apagado por defecto y `create-document` crea draft salvo que se pida publish con capacidad y allow_publish.

---

## 25. Internacionalizacion (i18n) y RTL

El idioma de origen es el **espanol**. El plugin incluye una traduccion
automatica al **ingles (`en_US`)** revisable y la infraestructura **RTL**, sin
traduccion al arabe. Si falta una traduccion, WordPress muestra el texto
original en espanol.

### 25.1 Archivos

| Archivo | Contenido |
|---|---|
| `languages/velocity-builder.pot` | Plantilla con los textos PHP y del editor. Se regenera con `npm run i18n:pot`. |
| `languages/editor-strings.json` | Plantilla `{ "texto": "" }` de los textos del editor. |
| `languages/velocity-builder-en_US.po` | Traduccion inglesa editable (fuente de la revision). |
| `languages/velocity-builder-en_US.mo` | Binario gettext que carga WordPress. |
| `languages/velocity-builder-en_US.json` | Diccionario del editor React (`window.velocitaI18n`). |

### 25.2 Regenerar la plantilla POT

```bash
npm run i18n:pot
```

Recorre `velocity-builder.php`, `includes/**/*.php` (`__`, `_e`, `esc_html__`,
etc. con el dominio `velocity-builder`) y los `__()`/`sprintf()` de `src/`.
Regenera tambien `editor-strings.json`. No editar el `.pot` a mano.

### 25.3 Traducir (ayuda automatica)

```bash
node scripts/translate-en.mjs          # solo traduce lo que falta
node scripts/translate-en.mjs --force  # retraduce todo
```

El script es una **ayuda de traduccion**, no forma parte del build ni de CI.
Usa el endpoint publico de Google Translate (sin claves ni API), en lotes, y
genera los tres archivos `en_US`. Es reproducible:

- reutiliza los `msgstr` no vacios del `.po` existente, de modo que las
  correcciones manuales se conservan;
- valida que cada traduccion mantiene `%s`, `%d`, `{name}`, `{email}`,
  `{site}` y las etiquetas HTML; si no coinciden, deja el texto original;
- si la red falla, conserva el original y continua.

Es **traduccion automatica sin contexto de producto**: hay que revisarla antes
de publicar. Para otro idioma, copia el `.po`, traduce y compila con el mismo
compilador.

### 25.4 Compilar `.po` a `.mo` sin gettext

```bash
node scripts/i18n-mo.mjs                                   # todos los languages/*.po
node scripts/i18n-mo.mjs languages/velocity-builder-en_US.po
node scripts/i18n-mo.mjs --verify languages/velocity-builder-en_US.mo
```

`scripts/i18n-mo.mjs` implementa el formato MO de GNU gettext (magic
`0x950412de`, tablas de originales/traducciones, cabecera y cadenas UTF-8
terminadas en NUL). No requiere `msgfmt` ni dependencias. El comando
`--verify` relee el binario y resume cabecera y numero de entradas.

### 25.5 Probar `en_US`

```bash
wp eval-file tests/wp/i18n.php --user=<id-admin>
```

El test (solo en un WordPress de pruebas) comprueba que el `.mo` existe y tiene
cabecera, que `load_plugin_textdomain()` lo encuentra, que con
`determine_locale()` en `en_US` se traducen al menos 10 cadenas y que el
diccionario del editor tiene al menos 10 textos. Usa
`switch_to_locale()`/`restore_previous_locale()`: no cambia el idioma global
del sitio.

Carga en runtime:

- PHP: `load_plugin_textdomain( 'velocity-builder', false, 'velocity-builder/languages' )`
  en `velocity-builder.php`; WordPress busca
  `languages/velocity-builder-{locale}.mo`.
- Editor: `includes/editor/app.php` lee
  `languages/velocity-builder-{locale}.json` (primero el locale completo y
  luego el idioma) y lo publica como `window.velocitaI18n`.

### 25.6 RTL

La direccion no se deduce del texto traducido, sino del locale de WordPress:

- `includes/editor/app.php` publica `is_rtl()` en `velocita_wp_config` y pone
  `dir="rtl"` en el contenedor `#root`;
- el editor lee `is_rtl` en `src/hooks/useEditorDirection.ts` y aplica
  `dir`/`data-vbe-dir` al shell;
- `assets/velocity-rtl.css` cubre los detalles fisicos del **frontend**
  (listas, blockquote, flechas de carrusel, popups) y solo se encola con
  `is_rtl()` en `includes/render/frontend.php`;
- `assets/admin-ui.css` tiene reglas `:root[dir="rtl"]` para las pantallas
  propias del admin;
- `src/editor-theme.css` incluye el bloque RTL del editor
  (`[data-vbe-dir="rtl"]`), y el resto usa propiedades logicas.

El test anterior tambien cambia a locale `ar` (sin traducir el plugin) y exige
`is_rtl() === true` y direccion `rtl` en el editor.

### 25.7 Limites conocidos

- La traduccion `en_US` es automatica y revisable; los textos de marketing o
  con mucho contexto pueden requerir ajuste manual.
- Las cadenas con marcadores o HTML se protegen, pero no se valida el
  significado ni la longitud (puede afectar a botones estrechos).
- Quedan textos del editor sin envolver en `__()` (por ejemplo, algunos
  mensajes de `alert()` o etiquetas dentro de arrays de opciones).

---

## 26. Biblioteca de secciones y compatibilidad

### 26.1 Biblioteca de secciones

`src/templates/marketplace.ts` contiene 13 secciones tipadas (`MARKETPLACE_TEMPLATES`)
con IDs deterministas `mkt-*`, tokens `var(--velocita-*)` y sin URLs externas.
`src/components/TemplateMarketplace.tsx` es un modal cargado bajo demanda (~29 KB)
con búsqueda, filtros por categoría, wireframe de vista previa e inserción.

La inserción la ejecuta `App.handleUseMarketplaceTemplate`: clona con IDs nuevos
(`cloneWithNewIds`), apila historial, marca la página como dirty, selecciona el
primer nodo y muestra un aviso temporal. Nunca guarda ni publica.

Accesos: botón **Explorar biblioteca de secciones** en el lienzo vacío y
**Global > Biblioteca de secciones**. Requiere `capabilities.templates`.

### 26.2 Compatibilidad de claves `velocita_*`

`includes/features/legacy-keys.php` ofrece una migración **opt-in** y reversible:

| Comando | Efecto |
|---|---|
| `wp velocity keys status` | Inventario de opciones/meta/CPT/tablas sin escribir |
| `wp velocity keys plan` | Qué copiaría, con contadores |
| `wp velocity keys migrate [--dry-run] [--scope=options,meta] [--force]` | Copia y activa copia dual |
| `wp velocity keys rollback [--backup=<ruta>]` | Restaura desde backup y borra el flag |
| `wp velocity keys cleanup [--keep=<n>]` | Rota backups (10 por defecto) |

- Copia opciones y post meta a `velocity_*`/`_velocity_*` por SQL, conservando
  el valor original. Las claves `velocita_*` siguen siendo las que lee el plugin.
- Tras migrar, `added_option`/`updated_option`/`deleted_option` y los hooks de
  post meta replican cada escritura en la clave nueva (copia dual).
- Backup JSON en `uploads/velocita-private/backups/legacy-keys-*.json`,
  protegido con `.htaccess`/`index.php`; incluye valores crudos de la BD.
- Lock de 15 minutos para evitar ejecuciones concurrentes; `--dry-run` no
  escribe ni crea backup.
- CPT (`velocita_layout`, `velocita_template`, `velocita_loop_item`,
  `velocita_global`, `velocita_popup`) y tablas (`velocita_audit_log`,
  `velocita_ab_stats`, `velocita_form_submissions`) solo se informan en
  `status`: renombrarlos exige una migración específica y no forma parte de 2.3.

---

## 27. Licencias, seguridad y escala 2.4

### 27.1 Licencias y actualizaciones

Cliente EDD Software Licensing en `includes/features/licensing.php`. Constantes
en `wp-config.php`: `VELOCITY_LICENSE_STORE_URL`, `VELOCITY_LICENSE_ITEM_ID`,
`VELOCITY_LICENSE_ITEM_NAME`, `VELOCITY_LICENSE_KEY` (opcional) y
`VELOCITY_LICENSE_DEV_MODE`. Sin tienda configurada no hay llamadas ni
actualizaciones. La pantalla **Velocity > Licencia** activa, desactiva y
comprueba; las actualizaciones se inyectan solo con licencia activa y caché de
12 horas.

### 27.2 Seguridad

- SSRF: `velocita_builder_safe_remote_post/get()` valida IPv4/IPv6, usa
  `reject_unsafe_urls` y `redirection=0`.
- Secretos: `velocita_builder_secret()` prioriza constantes y el admin muestra
  valores enmascarados.
- Confirmación de formularios desactivada por defecto, exige captcha y no
  interpola texto libre.
- `{custom_field:_clave}` bloquea metadatos protegidos.
- Archivos privados por PHP; Site Health avisa en Nginx.
- Rate limit en tabla `{prefix}velocity_rate_limits`.

### 27.3 Escala

- Integraciones de formularios en cola (Action Scheduler o cron).
- Índice de elementos incremental + rebuild con lock en segundo plano.
- CSS por lotes con progreso (`velocita_regenerate_css_status`).
- A/B con `DONOTCACHEPAGE`, `no-store`, `Vary: Cookie` y muestreo.

### 27.4 Distribución

`uninstall.php` limpia datos, tablas, CPT, archivos y cron; `dist-wp/` no se
versiona y el ZIP se genera en CI. `agents/`, tests, docs internas y el
checklist no entran en el paquete.

---

### 28. Release Candidate 2.5

- `src/App.tsx` dividido en hooks de persistencia, acciones, import/export,
  entidades enlazadas, Finder, atajos y modales; el archivo baja a ~700 líneas.
- Licencias EDD con acciones estándar (`activate_license`, `check_license`),
  checksum SHA-256 del paquete y periodo de gracia configurable.
- CI bloqueante de Plugin Check, PHPCS/PHPStan del código nuevo, auditorías y
  release por tag con ZIP + SHA-256.
- Pruebas de upgrade 2.3→2.5, desinstalación real y multisite en wp-env.

---

*Documentacion actualizada el 13 de Diciembre de 2026. Velocity Builder v2.5.0*
