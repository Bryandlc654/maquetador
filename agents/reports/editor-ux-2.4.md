# Editor UX 2.4 — backup, diálogos e IA

Fecha: 2026-12-13. Sin commit ni despliegue.

## Backup local por sitio/usuario/página

- `src/utils/editorBackup.ts` introduce claves `velocita-backup:<hashSitio>:<userId>:<pageId>`. La huella FNV-1a usa `velocita_wp_config.site_url` o `location.origin`; el usuario sale de `user_id` y cae a `0`.
- `saveEditorBackup` serializa una instantánea, aplica debounce de 750 ms, limita a 4 MB y no lanza nunca. Si falla el almacenamiento o se supera el límite, avisa con `notifyWarning` una sola vez por sesión.
- `readEditorBackup`, `clearEditorBackup` y `flushEditorBackup` completan la API. `flush` se invoca en `beforeunload` y al desmontar `App`.
- `App.tsx` ya no escribe `velocita-backup` ni `velocita-elements-backup`: las cinco llamadas usan el helper con la página activa del store. `handleRestoreBackup` lee solo esa página, valida `Array.isArray` y avisa si no existe copia.
- `includes/editor/app.php` expone `site_url` y `user_id` en `velocita_wp_config`.
- `tests/js/editorBackup.test.ts`: 11 casos (aislamiento sitio/usuario/página, debounce con fake timers, flush, límite 4 MB, error de cuota, lectura/limpieza y JSON inválido).

## Diálogos accesibles

- `src/utils/dialogs.ts` ofrece `confirmDialog` y `promptDialog` basados en promesas, con store externo, un diálogo activo y cola.
- `src/components/ui/DialogHost.tsx` se monta una vez en `main.tsx`: `role="dialog"`, `aria-modal`, título/descripción, foco inicial, trampa de foco vía `useModalA11y`, Enter confirma, Escape cancela y devuelve el foco. Incluye `data-vb-dialog` para pruebas.
- Se sustituyeron todos los `window.confirm`/`window.prompt` de los archivos asignados: reset de diseño, Loop Items, enlace y plantilla del canvas, clases, componentes, papelera de páginas, plantillas guardadas, fuentes/iconos, variables e importación JSON/HTML de `App`.
- `tests/e2e/dialogs.spec.ts` cubre papelera (cancelar no borra) e importación (prompt accesible, Escape). Se omite sin `VB_E2E_*` y si el rol no ofrece el flujo.

## IA

- Eliminada la pestaña «IA», el render de `AIPanel`, sus estados y el handler/props de IA de `Sidebar`/`App`. `AIPanel.tsx` sigue en disco pero no se importa y no queda ningún texto de «no disponible».
- Navegación por teclado de pestañas mantenida solo con «Bloques» e «Inspector».

## Formularios

- El FORM por defecto nace con `formConfirmation.enabled: false` y mensaje «Gracias por contactar con {site}…».
- `FormBuilderPanel` usa `enabled === true` para el checkbox y el bloque de asunto/mensaje; añade la ayuda de captcha/texto libre y corrige tildes visibles.

## i18n y marca

- `src/data.ts` ya no menciona Elementor ni Divi: «otros constructores».
- Textos nuevos o corregidos van con `__()`; se corrigieron tildes en diseño, página, añade, sección, configuración, envío, tamaño, número y válido.
- No se tocaron claves ni contenido de usuario.

## Verificación

- `npx vitest run tests/js/editorBackup.test.ts`: 11/11.
- `npx vitest run tests/js`: 77/77.
- `npx eslint` de los archivos nuevos y `App.tsx`: sin errores nuevos; quedan errores/warnings preexistentes (hooks dentro de callback y dependencias en `App`, imports sin usar en `Canvas` y `GlobalDesignPanel`).
- `npx tsc --noEmit`: falla por causas ajenas a este cambio: `tsconfig.json` sin `include` compila `vendor/squizlabs` y el proyecto no tiene `@types/react`/`@types/react-dom` instalados. Se comprobó con `esbuild --bundle` (resolución/sintaxis) y `tsc` sobre los módulos puros.
- No se ejecutaron build ni E2E completos.

## Riesgos

- `ErrorBoundary` sigue leyendo únicamente las claves antiguas; un fallo tras esta versión solo ofrecerá el backup legado, no las copias nuevas. Documentado fuera de alcance.
- El debounce serializa en cada llamada para capturar una instantánea inmutable; en páginas muy grandes puede costar CPU antes de escribir.
- Una copia guardada con el formato anterior no se migra automáticamente: cada página empieza sin backup hasta la primera edición.
- Los E2E nuevos requieren WordPress real; no se validaron en esta sesión.
