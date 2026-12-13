# Traducciones de Velocity Builder

Los textos están escritos en **español** (idioma de origen) y se traducen a
otros idiomas con estos archivos. Si falta una traducción, se muestra el texto
original.

| Archivo | Para qué |
|---|---|
| `velocity-builder.pot` | Plantilla con todos los textos (PHP y editor). Se regenera con `npm run i18n:pot`. |
| `editor-strings.json` | Plantilla `{ "texto": "" }` con los textos del editor. |
| `velocity-builder-en_US.po` | Traducción inglesa editable (fuente de la revisión). |
| `velocity-builder-en_US.mo` | Binario gettext que carga WordPress. |
| `velocity-builder-en_US.json` | Diccionario del editor React. |
| `velocity-builder-{locale}.po` / `.mo` | Cualquier otra traducción de PHP (admin, mensajes, frontend). |
| `velocity-builder-{locale}.json` | Diccionario de cualquier otro idioma del editor. |

El inglés incluido (`en_US`) es una **traducción automática revisable**, no una
traducción profesional. Revísala antes de publicar.

## Flujo completo

### 1. Regenerar la plantilla

```bash
npm run i18n:pot
```

Actualiza `velocity-builder.pot` y `editor-strings.json`. No edites el `.pot` a
mano: se sobrescribe.

### 2. Traducir al inglés

```bash
node scripts/translate-en.mjs          # solo lo pendiente
node scripts/translate-en.mjs --force  # retraduce todo
```

`scripts/translate-en.mjs` es una **ayuda de traducción**: no forma parte del
build ni de CI. Usa el endpoint público de Google Translate (sin claves ni API)
en lotes y genera `.po`, `.mo` y `.json`.

- Reutiliza los `msgstr` no vacíos del `.po` existente: las correcciones
  manuales sobreviven a las regeneraciones. Usa `--force` para ignorarlas.
- Valida que se conservan `%s`, `%d`, `{name}`, `{email}`, `{site}` y las
  etiquetas HTML. Si no coinciden, deja el texto original.
- Si la red falla, conserva el original y continúa.

Para otro idioma: copia `velocity-builder-en_US.po` como
`velocity-builder-{locale}.po`, traduce los `msgstr` y compila (paso 3).

### 3. Compilar `.po` a `.mo` (sin gettext)

```bash
node scripts/i18n-mo.mjs                                   # todos los .po de languages/
node scripts/i18n-mo.mjs languages/velocity-builder-en_US.po
node scripts/i18n-mo.mjs --verify languages/velocity-builder-en_US.mo
```

`scripts/i18n-mo.mjs` implementa el formato MO de GNU gettext (little-endian,
cabecera gettext y cadenas UTF-8 terminadas en NUL). No necesita `msgfmt` ni
dependencias externas. `--verify` relee el binario y comprueba cabecera y
entradas.

### 4. Probar `en_US` y RTL en WordPress

```bash
wp eval-file tests/wp/i18n.php --user=<id-admin>
```

Comprueba que:

- el `.mo` existe, tiene magic gettext y cabecera `Content-Type`;
- `load_plugin_textdomain()` encuentra el archivo;
- con `determine_locale()` en `en_US` se traducen al menos 10 cadenas;
- el diccionario del editor tiene al menos 10 textos;
- con locale `ar`, `is_rtl()` es `true` y el editor recibe dirección `rtl`.

Usa `switch_to_locale()`/`restore_previous_locale()`, así que no cambia el
idioma global del sitio. No se traduce el plugin al árabe: solo se prueba la
infraestructura RTL.

### 5. Empaquetar

```bash
npm run package:wp
```

El ZIP incluye `languages/` (los `.po` también, para facilitar revisiones).

## Cómo funciona en runtime

- **PHP:** `velocity-builder.php` llama a
  `load_plugin_textdomain( 'velocity-builder', false, 'velocity-builder/languages' )`.
  WordPress busca `languages/velocity-builder-{locale}.mo` según
  `determine_locale()`.
- **Editor:** `includes/editor/app.php` lee
  `languages/velocity-builder-{locale}.json` (primero el locale completo, luego
  el idioma) y lo publica como `window.velocitaI18n`.
- **RTL:** `is_rtl()` se publica en `velocita_wp_config` y se aplica como
  `dir="rtl"` en `#root`; `src/hooks/useEditorDirection.ts` lo propaga al shell
  React. `assets/velocity-rtl.css` cubre el frontend y
  `src/editor-theme.css`/`assets/admin-ui.css` los detalles del editor y del
  admin.

## Para desarrolladores

- PHP: usa `__( 'Texto', 'velocity-builder' )`, `esc_html__()`, etc. Para
  valores variables, `sprintf()` con marcadores y un comentario
  `/* translators: %s: ... */` justo antes.
- Editor: `import { __, sprintf } from "../i18n";` y `__("Texto")`.
- No llames a `__()` del plugin antes del hook `init` (WordPress 6.7+ lo avisa).
- No edites `.mo` a mano: se genera desde el `.po`.
- Si una cadena lleva marcadores o HTML, revisa la traducción aunque el script
  la acepte: la validación comprueba los tokens, no el significado.

Aún quedan sin envolver algunos textos del editor que no son JSX (por ejemplo,
mensajes de `alert()` o etiquetas dentro de arrays de opciones).
