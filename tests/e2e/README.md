# E2E de Velocita Builder

Arnés de [Playwright](https://playwright.dev/) + [axe-core](https://github.com/dequelabs/axe-core)
contra un **WordPress de pruebas real**. No forma parte de `npm test`: se
ejecuta a demanda y nunca descarga navegadores por sí solo.

## Requisitos

- Node 20+ y dependencias instaladas (`npm install`).
- Chromium de Playwright instalado **solo en la máquina que ejecuta E2E**:

  ```bash
  npx playwright install chromium
  ```

- Un WordPress accesible con Velocita Builder activo y un usuario con permiso
  para abrir el editor (`edit_posts` + capacidad `builder`).

## Variables de entorno

| Variable | Obligatoria | Qué hace |
|---|---|---|
| `VB_E2E_BASE_URL` | Sí | URL raíz del sitio, sin `/wp-admin` (p. ej. `https://staging.example.com`). |
| `VB_E2E_STORAGE_STATE` | Una de las dos | Ruta al JSON de sesión autenticada. Relativa al directorio desde el que lanzas el comando. |
| `VB_E2E_USER` + `VB_E2E_PASS` | Una de las dos | Login por `wp-login.php` si no hay storage state. |

Si falta la URL, o no hay ni storage state ni credenciales, **todos los specs se
omiten** con un mensaje claro. `npx playwright test --list` sigue listándolos.

## Crear el storage state (recomendado)

Así no se guardan credenciales en el shell ni se hace login en cada test:

```bash
npx playwright codegen --save-storage=tests/e2e/.auth/admin.json https://mi-staging.test/wp-admin/
```

Inicia sesión en la ventana que se abre, ciérrala y el archivo quedará
guardado. Está ignorado por git (`.auth/`). Después:

```bash
# macOS/Linux
VB_E2E_BASE_URL=https://mi-staging.test \
VB_E2E_STORAGE_STATE=tests/e2e/.auth/admin.json \
npm run test:e2e

# Windows PowerShell
$env:VB_E2E_BASE_URL="https://mi-staging.test"
$env:VB_E2E_STORAGE_STATE="tests/e2e/.auth/admin.json"
npm run test:e2e
```

Con usuario y contraseña:

```powershell
$env:VB_E2E_BASE_URL="https://mi-staging.test"
$env:VB_E2E_USER="qa"
$env:VB_E2E_PASS="********"
npm run test:e2e
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run test:e2e` | Ejecuta los specs en Chromium (workers=1, sin paralelismo). |
| `npm run test:e2e:list` | Lista specs y tests sin abrir navegador ni tocar el sitio. |

Artefactos de fallo en `tests/e2e/test-results/` (trazas, capturas). No se
versionan.

## Qué cubre

| Spec | Comprobaciones |
|---|---|
| `editor.spec.ts` | Shell, cabecera, barra lateral, paleta, canvas, command palette (desde Buscar + Escape), Design kit (Global → abrir/cerrar) y panel Estructura. Falla si hay errores de consola o `pageerror`. **No guarda ni publica contenido.** |
| `widgets.spec.ts` | Interacciones: click de tile (Section, Container, Heading, Price List), drag de Heading a Section, drag entre contenedores, duplicar Section con hijos, borrar + undo/redo, insertar + undo/redo y paneles nuevos (Price List, Hotspot, SoundCloud, Testimonial Carousel, Progress Tracker). Crea **páginas locales** desde Page Manager. |
| `a11y.spec.ts` | axe con etiquetas WCAG 2.0/2.1/2.2 A y AA sobre el dashboard (`#velocita-dashboard`), el chrome del editor (`#app-root` sin `#canvas-inner`) y las seis pantallas de administración (`.velocita-admin`): Ajustes, Roles, Breakpoints, Envíos, CRM y Auditoría. Valida el empty state de Envíos/Auditoría cuando no hay filas. Imprime el resumen y falla ante cualquier impacto `serious` o `critical`; sin baseline. |
| `dark-mode.spec.ts` | Activa Tema oscuro desde Más, comprueba `data-vbe-theme="dark"`, el fondo oscuro del shell y la persistencia en `localStorage` tras recargar; termina volviendo a claro. |
| `mobile.spec.ts` | Viewport 360×800: shell/cabecera/sidebar/canvas visibles, sin overflow horizontal, sidebar con búsqueda y pestañas usables, botones del chrome ≥24 px, command palette que cabe y cierra con Escape y Page Manager por encima de la barra de WordPress. No guarda contenido. |
| `mcp.spec.ts` | Pantalla `Velocita > MCP`: endpoint propio visible, 15 tools con nombre `velocita-*`, maestro apagado, modo read-only y generador de Application Password. Solo lectura; se omite si el sitio aún expone 13 tools (esquemas 1.9 sin desplegar). |
| `starter-kits.spec.ts` | Página local vacía: 4 tarjetas `[data-vb-kit]`, cada kit inserta >10 nodos y Ctrl+Z vuelve al estado vacío sin guardar, y comprobación claro/oscuro a 360×800. Se omite si los kits aún no están desplegados. |
| `regressions.spec.ts` | Regresiones de hardening 1.10: plantillas privadas sin sesión (REST 401/403/404, `?post_type=velocita_layout` y `wp-sitemap.xml` sin exponerlas), home < 500 KB y sin base64 > 100 KB, `wp.media` disponible en el editor, plugin demo ausente y etiquetas de `form.vb-form` en una página publicada existente. Los tests públicos solo requieren `VB_E2E_BASE_URL`; si no hay página con formulario se omiten sin crear contenido. Los 15 tools MCP siguen cubiertos por `mcp.spec.ts`. |

## Páginas de prueba

`widgets.spec.ts` no pulsa Publicar/Actualizar. Crea una página nueva desde
Page Manager: `handleCreatePage` la añade solo al estado del editor
(`page-<id>` local), así que no existe en WordPress y desaparece al cerrar el
contexto del navegador. No se editan ni borran páginas reales.

## Casos manuales (no automatizables con DragEvent sintético)

- Arrastre real con ratón: imagen de arrastre, auto-scroll cerca de los bordes y
  soltar en una posición concreta (el test usa `clientX/clientY = 0`).
- Arrastre táctil en tablet/móvil (HTML5 DnD no aplica igual).
- Orden exacto al soltar entre hijos (antes/después) y reordenar dentro del
  mismo contenedor.
- Barra flotante del nodo cuando el elemento está en el borde superior del
  canvas: el scroll interno la recorta; usar el inspector como alternativa.
- Render real de SoundCloud en frontend (el editor solo muestra el placeholder
  del iframe) y tooltips de Hotspot.
- Guardar/publicar, recargar y comprobar persistencia (fuera del alcance de
  estos tests por seguridad del sitio).
- Lector de pantalla anunciando el resultado de un drag y del undo/redo.
- Estrés: dobles clicks rápidos, drag-and-drop repetido y duplicar varios
  elementos con multiselección.

El caso “duplicar un hijo se deshace en un solo paso” está marcado `fixme`
hasta desplegar el build con el fix de historial (el staging actual sirve un
build anterior); se valida en local con el src corregido.

## Notas

- El editor requiere sesión: un 302 a `wp-login.php` hará fallar el spec con
  “elemento no visible”. Revisa cookies/credenciales.
- `a11y.spec.ts` analiza solo el marcado de Velocita; el chrome de WordPress
  (menú, barra de admin, avisos de otros plugins) queda fuera del gate.
- Un fallo de axe `serious`/`critical` es un bug de accesibilidad: abre una
  entrada con el `id` de la regla, el selector y la captura de la traza.
