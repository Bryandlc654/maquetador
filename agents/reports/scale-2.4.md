# Escalabilidad y caché — Velocity Builder 2.4

## 1. Índice de elementos (`includes/core/element-index.php`)

- `velocita_builder_get_element_index()` no reconstruye en peticiones públicas. Si falta o está obsoleto devuelve `['v'=>1,'form'=>[],'loop_grid'=>[]]`, programa `velocita_builder_rebuild_element_index_event` (`wp_schedule_single_event(time()+1, …)`) y toma `velocita_element_index_lock` (`add_option`, TTL 900 s; un lock viejo se reemplaza).
- El handler procesa 8 lotes de 200/15 s, guarda avance en `velocita_element_index_rebuild_state`, se reprograma y libera el lock. La reconstrucción síncrona queda para admin/CLI/cron (filtro `velocita_builder_element_index_allow_sync_rebuild`; los tests lo desactivan).
- Guardado incremental: `added_post_meta`/`updated_post_meta` actualizan solo las entradas de ese post (`velocita_builder_sync_index_for_post`); si no hay índice, programan rebuild sin crearlo. `deleted_post_meta`, transición a no publicado y `deleted_post` eliminan sus entradas (`velocita_builder_remove_post_from_index`).
- `velocita_builder_invalidate_element_index()` queda para CLI/upgrade (sigue en `post-types.php`), fuera de los hooks de guardado.
- `velocita_builder_find_indexed_element()` devuelve `null` sin rebuild si no hay entrada; una entrada obsoleta se descarta. Un formulario/loop de plantilla puede servirse sin configuración hasta que el evento/cron complete o se ejecute el comando manual.
- CLI: `wp velocity index rebuild|status` (alias `velocita`), por lotes y con lock.

## 2. CSS por lotes (`includes/render/css-generator.php`)

- `velocita_builder_regenerate_css_batch($offset=0,$limit=100)` → `{processed,total,done,regenerated,deleted}`; `total` con `WP_Query` (page/post/velocita_layout con `_velocita_elements_json`).
- `velocita_builder_start_css_regeneration()` guarda el job en `velocita_css_regen_job` (`id, offset, total, processed, status, started, updated, batch_size, regenerated`; status idle|queued|running|done), usa `velocita_css_regen_lock` y programa `velocita_builder_css_regen_event` (Action Scheduler si existe; si no, cron).
- `velocita_builder_process_css_regen_job()` procesa un lote, actualiza progreso, se reprograma y libera el lock. `velocita_builder_get_css_regen_status()` añade `progress` 0-100.
- `velocita_builder_regenerate_all_css()` mantiene la firma (int), corta a 20 s (`max_execution_time - 5`) y si no termina arranca el job de fondo.

### Contrato AJAX (para `src/App.tsx`)

Nonce `velocita_builder_action`, capability `manage_options`.

- `action=velocita_regenerate_css` → `{success:true,data:{queued:true,job:{…},deleted:0,regenerated:0,message}}` (límite 10/60).
- `action=velocita_regenerate_css_status` → `{success:true,data:{job:{…}}}` (límite 120/60); sin job, `status:"idle"`.
- Job: `id, offset, total, processed, status, started, updated, batch_size, regenerated, progress`.

`site-settings.php` añade `#velocita-regenerate-css` y `#velocita-regenerate-css-status` (`role="status"`, `aria-live="polite"`): inicia el job, consulta cada 1,5 s con `fetch`, muestra «X de Y (N %)» y se deshabilita mientras corre.

## 3. A/B compatible con caché (`includes/features/ab-testing.php`)

- `send_headers` (prioridad 0) resuelve una vez (`velocita_ab_resolve_request`, cacheada): define `DONOTCACHEPAGE`, llama a `nocache_headers()` y envía `Cache-Control: private, no-cache, no-store, must-revalidate`, `Pragma: no-cache`, `Vary: Cookie` (sin duplicados), `X-Velocity-AB: control|variant`, `X-Velocity-AB-Experiment: <id>`. Cubre control y variante.
- `template_redirect` reenvía y la 302 lleva `Cache-Control: no-store`.
- Impresiones solo al asignar cookie nueva o convertir. Filtro `velocita_ab_impression_sampling` (0-100, 100 por defecto).
- `noindex` de la variante (`wp_robots`) intacto.

## 4. Tests

- `element-index-scale.php`: índice vacío no reconstruye, evento/lock, lock obsoleto, incremental (alta, despublicar, borrar meta, republicar), `find` sin rebuild, handler y status.
- `css-regen-scale.php`: lotes/offset/límite, job, handler completo, `progress`, estado y wrapper acotado.
- `ab-cache.php`: cabeceras puras, `Vary` sin duplicados, sampling, `DONOTCACHEPAGE`, hooks.
- No ejecutados (sin WordPress local). `php -l` OK en los 9 PHP; `npm run test:php` 92 OK. `verify:principles` falla solo en P0-08 por `forms.php` de otro agente.

## 5. Riesgos

- Formularios/loops de plantillas degradados hasta el rebuild.
- Índice grande: cada guardado reescribe la option completa.
- WP-Cron sin tráfico no ejecuta eventos; usar los comandos CLI.
- Llamadores no asignados de `regenerate_all_css` quedan acotados a 20 s; el job de continuación cubre el resto, con ventana de CSS previo.
- Toda página con experimento deja de ser cacheable (también el control: `private`).
