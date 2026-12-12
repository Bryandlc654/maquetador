# QA hardening 1.10 — Regresiones E2E (plantillas privadas, peso, editor y formularios)

Fecha: 2026-12-12
Alcance: preparación de tests E2E de regresión para los defectos detectados en
Velocita Builder 1.9.0. **No se ha ejecutado la suite completa** (los fixes aún
no están desplegados). Solo se ha validado sintaxis, tipos del spec y `--list`.

## Archivos tocados

| Archivo | Cambio |
|---|---|
| `tests/e2e/regressions.spec.ts` | Nuevo spec con 6 tests de regresión. |
| `tests/e2e/support/env.ts` | Nuevo helper `baseUrlSkipReason()` para specs públicos que no necesitan sesión. `skipReason()` lo reutiliza sin cambiar su comportamiento. |
| `tests/e2e/README.md` | Fila del nuevo spec en la tabla “Qué cubre”. |
| `agents/reports/qa-hardening-1.10.md` | Este informe. |

No se ha tocado `src/`, PHP, `dist-wp`, CI ni documentación. No hay commits,
deploys ni SSH.

## Cobertura

### 1. Plantillas privadas (`velocita_layout`)

Describe: **Regresión · plantillas privadas sin sesión** (solo requiere
`VB_E2E_BASE_URL`; usa un `APIRequestContext` nuevo **sin storage state**).

| Test | Comprobación |
|---|---|
| `la API REST pública no expone velocita_layout` | `GET /wp-json/wp/v2/velocita_layout` anónimo debe devolver **401, 403 o 404**; un 200 hace fallar el test. |
| `el listado por query y el sitemap de WordPress no publican plantillas` | `GET /?post_type=velocita_layout` debe ser 404/redirección o un 200 sin `post-type-archive-velocita_layout` ni enlaces `href` a `/velocita_layout/`. `wp-sitemap.xml` no debe contener `wp-sitemap-posts-velocita_layout`; el sub-sitemap directo del CPT debe ser 401/403/404. |

No se depende de títulos ni de contenido concreto: solo de estados HTTP,
marcadores estructurales y del índice de sitemaps.

### 2. Peso de la home y base64

Describe: **Regresión · peso de la home y base64** (anónimo).

| Test | Comprobación |
|---|---|
| `la home está por debajo del presupuesto y no embebe base64 gigante` | Descarga `/` con un contexto limpio. Falla si el HTML supera **500 KB** (medidos en bytes UTF-8) o si algún `data:image/...;base64,...` tiene un payload de más de **100 KB**. |

La home actual de 1.9 (~1,9 MB) fallará hasta desplegar el fix, que es el
objetivo del test. Si `/` no responde 200, no es HTML o el cuerpo tiene menos de
200 caracteres (shell dinámico/vacío), el test se **omite** con motivo.

### 3. Editor

Describe: **Regresión · editor** (requiere sesión; `ensureAuthenticated`).

| Test | Comprobación |
|---|---|
| `wp.media está disponible para la biblioteca de medios` | En `/wp-admin/admin.php?page=velocita-builder`, `typeof window.wp?.media === "function"`. Detecta la falta de `wp_enqueue_media()`. |
| `el plugin de demostración ya no se inyecta en el editor` | El texto visible del editor no contiene `Plugin Widget` ni `Hola desde Plugin`. |

Los **15 tools MCP no se duplican aquí**: ya están cubiertos por
`mcp.spec.ts:40` (`expone 15 tools con nombre MCP`), que se omite de forma
explícita si el sitio todavía sirve 13. No se generan Application Passwords ni
se activa MCP.

### 4. Formularios accesibles

Describe: **Regresión · formularios accesibles**.

| Test | Comprobación |
|---|---|
| `los campos de un formulario publicado tienen etiqueta asociada` | Localiza una página **ya publicada** con `form.vb-form` usando home + sitemaps + REST de páginas. Sobre esa página: axe (WCAG 2.0/2.1/2.2 A y AA) no debe reportar la regla `label` con impacto `serious`/`critical`; además, cada `input`/`textarea`/`select` debe tener etiqueta asociada (`label[for=id]`, `aria-label`/`aria-labelledby`, o estar envuelto en `<label>`). Se excluyen hidden, botones, `aria-hidden="true"` (honeypot). |

Si no existe ninguna página publicada con formulario, el test se **omite** con
motivo y **no se crea contenido**. Checkbox/radio envueltos en `<label>` se
aceptan como asociación válida.

### 5. Conflictos de guardado (409 / `expected_modified`)

**No se automatiza en E2E en esta entrega.** Para provocar el guardado habría
que pulsar Publicar/Actualizar sobre una página (aunque fuese local); incluso
interceptando `admin-ajax.php`, un fallo del patrón de ruta podría publicar
contenido real. La regla de esta tarea prohíbe crear páginas publicadas, así que
se prefiere no asumir ese riesgo.

La detección optimista ya está cubierta en la capa PHP: `tests/wp/mcp.php:128`
y `tests/wp/mcp.php:135` validan `expected_modified` correcto y el 409 con un
timestamp obsoleto. El fix de guardado del editor debe acompañarse de su test
PHP equivalente; cuando exista una forma segura de simular dos sesiones sin
escribir (p. ej. un endpoint de staging o un flag de QA), se puede añadir aquí.

## Omisiones (skips) previstas

| Condición | Efecto |
|---|---|
| Falta `VB_E2E_BASE_URL` | Se omiten los 6 tests (motivo de `baseUrlSkipReason`/`skipReason`). |
| Specs públicos sin `VB_E2E_STORAGE_STATE` ni credenciales | **Siguen ejecutándose** los de plantillas, home y formularios: solo necesitan URL. Los de editor se omiten. |
| Home vacía, no HTML o no 200 | Test de peso omitido con motivo. |
| No hay página publicada con `form.vb-form` | Test de formularios omitido con motivo. |
| Sitio aún con 13 tools MCP | `mcp.spec.ts` se omite (comportamiento existente). |

## Riesgos y supuestos

1. **Supuesto de fix en plantillas:** los tests asumen que `velocita_layout`
   deja de ser público y de exponerse por REST. Si el fix solo oculta el CPT de
   la REST pero mantiene el sitemap o los enlaces, el test fallará a propósito:
   son las tres superficies del defecto.
2. **Umbral de 500 KB:** es un presupuesto de release, no una medición exacta
   del build. Si la home legítimamente crece por encima, hay que revisar el
   presupuesto en el mismo PR, no relajar el test sin justificarlo.
3. **Base64:** se mide el payload en caracteres (~100 KB); el tamaño decodificado
   es algo menor. Cualquier imagen embebida grande lo supera igualmente.
4. **Formularios:** si staging no tiene ninguna página publicada con formulario,
   el test queda omitido y el defecto de etiquetas no queda bloqueado en E2E.
   Recomendación: disponer de una página QA publicada con un formulario (sin
   crearla desde este spec) antes de ejecutar la suite tras el deploy.
5. **`wp.media`:** otro plugin podría encolar los medios y hacer pasar la
   comprobación aunque Velocita no lo haga. En el sitio de pruebas conviene
   tener solo Velocita + plugins mínimos; el test sigue siendo válido para el
   editor que se sirve al usuario.
6. **Autenticación ajena al harness:** si staging exige Basic auth, CDN o WAF
   para el sitio completo, los contextos anónimos recibirán 401/403 y los tests
   públicos fallarán. Hay que permitir acceso anónimo al WordPress de pruebas o
   pasar cabeceras adicionales en `withCleanApi`.
7. **Tipos:** en este worktree `npm run lint` falla por errores en `src/`
   (`htmlToVelocity`, `ErrorBoundary`, `WidgetsPanel`) introducidos por otros
   frentes de trabajo, ajenos a este cambio. El nuevo spec y `support/env.ts`
   compilan sin errores con `tsc --strict` aislado.

## Comandos

```powershell
# Listado (no abre navegador ni toca el sitio) — validado
npx playwright test --config tests/e2e/playwright.config.ts --list

# Tras desplegar los fixes, ejecutar solo las regresiones
$env:VB_E2E_BASE_URL="https://staging.example.com"
$env:VB_E2E_STORAGE_STATE="tests/e2e/.auth/admin.json"
npx playwright test --config tests/e2e/playwright.config.ts regressions.spec.ts

# Suite completa (solo cuando el deploy esté validado)
npm run test:e2e
```

Validación realizada en esta tarea: `--list` muestra **43 tests en 8 archivos**,
incluidos los 6 nuevos de `regressions.spec.ts`; `tsc --noEmit --strict` sobre
`regressions.spec.ts` + `support/env.ts` termina sin errores. La suite no se ha
ejecutado contra staging.
