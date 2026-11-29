# Tests de Velocita Builder

Hay cuatro niveles. Los dos primeros se ejecutan en local sin WordPress; el
tercero y el cuarto necesitan un WordPress de pruebas.

## 1. Verificación completa (local)

```bash
npm test
```

Ejecuta, en orden:

| Paso | Qué comprueba |
|---|---|
| `npm run lint` | TypeScript sin errores (`tsc --noEmit`). |
| `npm run test:php` | Tests unitarios de PHP (`tests/php/unit.php`). |
| `npm run verify:principles` | Reglas estáticas del proyecto (`scripts/verify-principles.mjs`). |

Requiere `php` (8.0+) en el PATH. En Windows con XAMPP: añade `C:\xampp\php`
al PATH o ejecuta `C:\xampp\php\php tests/php/unit.php`.

## 2. Tests unitarios de PHP (`tests/php/`)

`bootstrap.php` carga los **módulos reales** de `includes/` con stubs mínimos de
WordPress (sin base de datos), y `unit.php` prueba funciones puras:
sanitización según el autor (`vbTrusted`), URLs peligrosas, iframes y sandbox,
URLs de Google Maps, IP real tras proxies, índice de elementos, render de
widgets con riesgo de XSS, el payload de guardado (listas, unicode, anidados y
tipos inválidos) y el redirect seguro de formularios.

Cada test cubre un fallo real que ya se corrigió, para que no reaparezca. Si
añades una corrección, añade aquí su test.

## 3. Tests de integración en WordPress (`tests/wp/`)

Llaman a los handlers AJAX reales dentro de WordPress. **Solo en un sitio de
pruebas**: crean contenido temporal y lo borran al terminar (también si algo
falla). No envían correos.

```bash
# En el servidor, desde la raíz de WordPress, con el plugin actualizado:
wp eval-file /ruta/a/tests/wp/smoke.php   --user=<id-admin>
wp eval-file /ruta/a/tests/wp/widgets.php --user=<id-admin>
wp eval-file /ruta/a/tests/wp/stage1.php  --user=<id-admin>
wp eval-file /ruta/a/tests/wp/landing.php --user=<id-admin>
wp eval-file /ruta/a/tests/wp/element-manager.php --user=<id-admin>
wp eval-file /ruta/a/tests/wp/design-kit.php --user=<id-admin>
wp eval-file /ruta/a/tests/wp/seo.php --user=<id-admin>
wp eval-file /ruta/a/tests/wp/shortcode-preserve.php --user=<id-admin>
```

| Archivo | Qué comprueba |
|---|---|
| `smoke.php` | Guardar, revisiones (crear, restaurar, purga), duplicar, confianza por autor, permisos, "Cargar más" y formularios como visitante (borradores, índice, reCAPTCHA que falla cerrado), iframes y Maps. |
| `widgets.php` | Renderiza todos los widgets en varios escenarios (vacío, contenido por defecto, valores vacíos; en página, entrada y producto) y falla ante cualquier error o warning de PHP del plugin. Si WooCommerce está activo, crea un producto temporal. |
| `stage1.php` | Etapa 1: un payload inválido/ausente no vacía los elementos (save_page, autosave AJAX y REST 400), un popup sin permiso `templates` no se crea ni se guarda, y el redirect de formularios bloquea `//evil.com` pero acepta `/gracias`. Crea un autor temporal y lo borra. |
| `landing.php` | Etapa 2B: guarda `canvas`, `full_width` y un layout inválido con `save_page` y verifica el meta, las body classes, el filtro `the_title` y `template_include` (mecánica, no el H1 del tema). Un autor sin `edit_post` no puede guardar ajustes. Crea y borra una página y un autor temporal. |
| `element-manager.php` | Etapa 2A: guardado con/sin permiso, sanitización de tipos y roles, estructurales protegidos, supresión SSR del widget desactivado y rol oculto sin afectar frontend. |
| `design-kit.php` | Etapa 2C: export/import de design system, preview, estrategias keep/overwrite/copy, remapeo `var(--vb-*)`, rollback, permisos y limpieza. |
| `seo.php` | Etapa 3: persistencia de title/description/canonical/OG/noindex, salida sin duplicados, XSS, canonical inválido y permisos. |
| `shortcode-preserve.php` | Regresión: un autor sin `code` conserva el shortcode existente y no puede introducir/cambiar uno. |

`stage1.php` y `landing.php` necesitan un administrador (`--user`) porque
comprueban permisos con `wp_set_current_user`; los usuarios temporales se
eliminan al terminar.

Todos terminan con código de salida 1 si algo falla.

Los tests no se incluyen en el ZIP del plugin (`npm run package:wp`).

## 4. Tests E2E y accesibilidad automatizada (`tests/e2e/`)

Arnés de Playwright + axe contra un WordPress de pruebas. **No se ejecuta con
`npm test`**: requiere navegador y un sitio real.

```bash
npx playwright install chromium   # solo en la máquina que ejecuta E2E
npm run test:e2e:list             # lista specs sin abrir navegador
npm run test:e2e                  # ejecuta (requiere las variables VB_E2E_*)
```

Variables: `VB_E2E_BASE_URL` y `VB_E2E_STORAGE_STATE` o `VB_E2E_USER` +
`VB_E2E_PASS`. Sin ellas los specs se omiten limpiamente. Detalles, creación
del storage state y alcance en [`tests/e2e/README.md`](e2e/README.md).
