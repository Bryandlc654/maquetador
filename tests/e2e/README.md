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
| `editor.spec.ts` | Shell, cabecera, barra lateral, paleta, canvas, command palette (Ctrl/Cmd+K + Escape), Design kit (Global → abrir/cerrar con Escape) y panel Estructura. Falla si hay errores de consola o `pageerror`. **No guarda ni publica contenido.** |
| `a11y.spec.ts` | axe con etiquetas WCAG 2.0/2.1/2.2 A y AA sobre el dashboard (`#velocita-dashboard`) y el chrome del editor (`#app-root` sin `#canvas-inner`, que es contenido del usuario). Imprime el resumen y falla solo con impacto `serious` o `critical`. |

## Notas

- El editor requiere sesión: un 302 a `wp-login.php` hará fallar el spec con
  “elemento no visible”. Revisa cookies/credenciales.
- `a11y.spec.ts` analiza solo el marcado de Velocita; el chrome de WordPress
  (menú, barra de admin, avisos de otros plugins) queda fuera del gate.
- Un fallo de axe `serious`/`critical` es un bug de accesibilidad: abre una
  entrada con el `id` de la regla, el selector y la captura de la traza.
