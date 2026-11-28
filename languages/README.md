# Traducciones de Velocita Builder

Los textos están escritos en **español** (idioma de origen) y se traducen a
otros idiomas con estos archivos. Si falta una traducción, se muestra el texto
original.

| Archivo | Para qué |
|---|---|
| `velocita-builder.pot` | Plantilla con todos los textos (PHP y editor). Se regenera con `npm run i18n:pot`. |
| `editor-strings.json` | Plantilla `{ "texto": "" }` con los textos del editor. |
| `velocita-builder-{locale}.po` / `.mo` | Traducción de los textos de PHP (admin, mensajes, frontend). |
| `velocita-builder-{locale}.json` | Traducción del editor (React). |

## Traducir a un idioma nuevo (por ejemplo, inglés `en_US`)

1. Ejecuta `npm run i18n:pot` para tener la plantilla al día.
2. **PHP:** abre `velocita-builder.pot` en Poedit (o usa Loco Translate en
   WordPress), traduce y guarda como `velocita-builder-en_US.po`. Poedit genera
   también el `.mo`, que es el que carga WordPress.
3. **Editor:** copia `editor-strings.json` como `velocita-builder-en_US.json`
   (o `velocita-builder-en.json` para todas las variantes del idioma) y rellena
   los valores. Los textos vacíos se quedan en español.
4. Vuelve a empaquetar el plugin (`npm run package:wp`).

El idioma se toma del perfil del usuario en WordPress (`determine_locale()`).

## Para desarrolladores

- PHP: usa `__( 'Texto', 'velocita-builder' )`, `esc_html__()`, etc. Para
  valores variables, `sprintf()` con marcadores y un comentario
  `/* translators: %s: ... */` justo antes.
- Editor: `import { __, sprintf } from "../i18n";` y `__("Texto")`.
- No llames a `__()` del plugin antes del hook `init` (WordPress 6.7+ lo avisa).

Aún quedan sin envolver algunos textos del editor que no son JSX (por ejemplo,
mensajes de `alert()` o etiquetas dentro de arrays de opciones) y fragmentos
que llevan espacios en los bordes junto a variables.
