# Editor hardening 1.10 — correcciones React (1.9.0)

## Archivos tocados
- `includes/editor/app.php` (solo media/Woo/config)
- `src/hooks/useWpMedia.ts`
- `src/main.tsx`, `src/App.tsx`, `src/context/AppContext.tsx`
- `src/utils/initWidgets.ts`, `src/core/registry/types.ts`
- `src/components/StarterKits.tsx`, `src/components/sidebar/WidgetsPanel.tsx` (tipos)
- `src/components/ErrorBoundary.tsx` (nuevo), `src/utils/notify.ts` (nuevo)
- `src/editor-theme.css`
- Restaurado `src/utils/htmlToVelocity.ts` (estaba borrado en el árbol de trabajo y `App.tsx` aún lo importaba; sin él `tsc` fallaba).

## Cambios
1. **Media/base64**: `wp_enqueue_media()` en la pantalla del builder y `media_can_upload` en `velocita_wp_config`. `useWpMedia` ya no usa `FileReader`/`readAsDataURL`: si falta `wp.media` o el usuario no puede subir archivos avisa por toast y no inserta nada; entrega URL + id del adjunto. Logo/favicon e imagen destacada ya guardaban `logoId`/`faviconId`/`featuredImageId`; SEO image mantiene solo `seoImageUrl` porque el contrato actual no tiene id. No se cambió ningún campo existente.
2. **WooCommerce opcional**: `woocommerce_active` (class_exists) en config. `initWidgetRegistry({ woocommerce })` con default `true`; los 24 registros Woo quedan condicionados y con `requires: "woocommerce"` (tipo ampliado). El runtime pasa el flag real. Finder filtra los Woo si no aplica y `StarterKits` oculta el kit `store`; `handleUseStarterKit` también lo bloquea con aviso. Sin cambios en el script de catálogo (llama sin opciones y mantiene Woo).
3. **Demo**: eliminado el import de `./plugins/demoPlugin` en `main.tsx`; la API de plugins sigue. Verificado por ejecución del registro: **93 widgets con Woo activo**, 69 sin Woo, 0 de plugins.
4. **Errores**: nuevo `ErrorBoundary` envolviendo `<App />`, con Recargar, descarga de backup local si existe (`velocita-backup` o `velocita-elements-backup`) y detalles plegables. `notify`/`NotifyHost` (toast no bloqueante, aria-live) sustituye los `alert()` de `App.tsx` y `AppContext.tsx`. Los fallos de localStorage por falta de espacio muestran un aviso claro y mantienen el estado en memoria (autosave local, alta de página y `persistPages`).
5. **Conflictos de guardado**: `expected_modified` en guardado manual y autosave solo para páginas WP con `modified` conocido. Se añadió `modified` al detalle de `app.php`; el detalle fusionado actualiza la marca. En éxito se actualiza `modified` con la respuesta (compatible con respuestas sin ese campo). Un 409/`velocita_conflict` no marca dirty como guardado, no sobrescribe y muestra aviso de recarga. Páginas locales no envían la marca.
6. **Escala**: **pendiente**. Las páginas ya arrancan como summary y cargan detalle bajo demanda, pero `templates` y `loop_items` siguen enviando hasta 200 árboles completos desde `includes/editor/ajax-templates.php` (fuera del alcance asignado). Los stores de plantillas/loop items no soportan summaries ni hay endpoint de detalle por plantilla; cambiarlo sin tocar backend rompería `SavedTemplatesPanel` e inserción. Queda documentado para una tarea backend+frontend coordinada.

## Comandos y resultados
- `npx tsc --noEmit` → OK.
- `php -l includes/editor/app.php` → sin errores.
- Conteo del registro ejecutando `initWidgetRegistry` con esbuild: 93 (Woo on) / 69 (Woo off).
- No se ejecutó build ni se tocó `dist-wp`.

## Riesgos
- El árbol de trabajo tiene cambios de otros agentes en paralelo (incluida la eliminación de `demoPlugin`, que ya no se importa). Un `tsc` intermedio falló de forma transitoria por esa eliminación; la siguiente ejecución pasó.
- El aviso de conflicto puede repetirse si el usuario sigue editando sin recargar; es intencional para no sobrescribir.
- `media_can_upload` es una clave nueva de config; clientes antiguos sin ella mantienen el comportamiento permisivo.
