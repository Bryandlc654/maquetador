# Plan de migración a Velocity Builder 3.0

> **Estado:** plan de diseño. **No hay nada implementado en 2.5.0.** Este
> documento no cambia código, esquema, datos ni comandos. Sirve para decidir el
> alcance de 3.0, estimar riesgos y ejecutar la migración sin perder contenido.
>
> **Objetivo:** dejar de depender de los identificadores internos `velocita_*`
> (CPT, tablas, opciones, meta, directorios, endpoints y comandos) y pasar a
> `velocity_*` **sin romper datos, extensiones, clientes MCP ni automatizaciones
> WP-CLI**.

## 1. Principios no negociables

1. **Copiar, no mover,** mientras exista una ventana de compatibilidad. La copia
   nueva convive con la antigua; la antigua no se borra hasta que el rollback ya
   no sea necesario.
2. **Doble lectura y doble escritura** durante la transición. Nunca un big-bang
   de datos en un solo request.
3. **Idempotencia y reanudación.** Cada fase se puede repetir y continuar por
   lotes; un timeout no deja el sitio a medias.
4. **Dry-run obligatorio.** Todo comando de migración tiene `--dry-run` con
   conteos, sin escrituras.
5. **Backup verificable antes de tocar nada.** No basta con “hay un backup”:
   debe probarse la restauración en staging.
6. **Feature flag y kill switch.** Poder volver a lectura legacy sin restaurar
   la base de datos, al menos para opciones, meta y tablas.
7. **Por sitio, no por red.** En multisite cada sitio tiene sus opciones, meta,
   tablas y uploads; la migración se ejecuta sitio a sitio, con inventario y
   backup por sitio.
8. **Nada automático al activar o actualizar.** La migración es explícita, con
   ventana de mantenimiento y confirmación.
9. **La API pública no se rompe en 3.0.** Los hooks, endpoints y comandos con
   alias se mantienen; el renombrado de hooks es un tema separado y posterior.
10. **Observabilidad.** Cada fase registra conteos, checksums, duración, errores
    y un identificador de migración en el log de auditoría.

## 2. Inventario de identificadores

### 2.1 Custom Post Types

| Actual | Uso | Notas |
|---|---|---|
| `velocita_layout` | Plantillas del theme builder | `public=false`, sin REST, sin sitemap |
| `velocita_template` | Plantillas guardadas | `show_ui=false` |
| `velocita_loop_item` | Loop Items | `show_in_rest=true` |
| `velocita_global` | Widgets globales reutilizables | `show_ui=false` |
| `velocita_popup` | Popups | `public=false`, `show_ui=true` |
| `velocita_component` | Componentes reutilizables | `show_ui=false` |
| `velocita_global_widget` | Nombre legacy >20 caracteres | Ya se renombra a `velocita_global` al `init`; opción `velocita_global_post_type_migrated` |

Riesgos específicos de CPT:

- El `post_type` vive en `wp_posts`; renombrarlo **en sitio** conserva el ID,
  revisiones, meta y relaciones, pero el código 2.x deja de verlo. El rollback a
  2.x exigiría restaurar la base de datos.
- `velocita_loop_item` tiene `show_in_rest=true`; hay que mantener el contrato
  REST durante la transición.
- El índice de elementos, los conteos y las consultas de plantillas/popups
  asumen los nombres actuales. Un rename sin actualizar todas las consultas deja
  contenido invisible.
- Las revisiones tienen `post_type='revision'` y `post_parent`; no se renombran.
- No hay taxonomías propias que migrar, pero sí meta y opciones asociadas.

### 2.2 Tablas

| Tabla (con prefijo) | Contenido | Volumen esperado |
|---|---|---|
| `{prefix}velocita_audit_log` | Auditoría | Medio; retención 90 días |
| `{prefix}velocita_ab_stats` | Métricas A/B | Bajo/medio |
| `{prefix}velocita_form_submissions` | Envíos de formularios | Alto; retención 365 días |
| `{prefix}velocity_rate_limits` | Rate limit | Bajo; ya usa el prefijo nuevo |

Riesgos:

- `velocita_form_submissions` puede ser la tabla más grande; un `ALTER TABLE ...
  RENAME` es rápido, pero bloquea y deja al código antiguo sin tabla.
- `velocita_ab_stats` y `velocita_audit_log` tienen escrituras en cron/frontend;
  hay que pausar o tolerar escrituras durante la ventana.
- `velocity_rate_limits` ya es “nueva”; no requiere rename, pero sí revisar que
  uninstall y dbDelta la cubran.
- Cualquier tabla nueva debe entrar en `velocita_builder_uninstall_tables()` y
  en la limpieza por prefijo.

### 2.3 Opciones

Inventario mínimo (el mapa de `legacy-keys.php` es la fuente principal):

```
velocita_ab_db_version            velocita_ac_api_key
velocita_ac_api_url               velocita_audit_db_version
velocita_breakpoints              velocita_brevo_api_key
velocita_convertkit_api_key       velocita_design_kit_backup
velocita_design_system            velocita_disabled_widgets
velocita_element_index            velocita_element_index_lock
velocita_element_index_rebuild_state
velocita_form_confirmation_enabled
velocita_forms_last_migration     velocita_forms_retention_days
velocita_global_classes           velocita_global_post_type_migrated
velocita_hidden_widgets_roles     velocita_mailchimp_api_key
velocita_mcp_allow_publish        velocita_mcp_enabled
velocita_mcp_read_only            velocita_recaptcha_secret_key
velocita_recaptcha_site_key       velocita_rewrite_version
velocita_role_permissions         velocita_submissions_db_version
velocita_variables                _velocita_audit_logs
```

Además: `velocity_license` ya es canónica, pero las funciones que la leen siguen
llamándose `velocita_license_*`. No confundir nombre de opción con nombre de
función.

Riesgos:

- `alloptions` y la caché de objetos: no usar filtros `pre_option_*` para
  “redirigir” lectura; pueden devolver valores obsoletos y romper la
  serialización. Usar una capa explícita `get_option_compat()`.
- Opciones `autoload=yes` vs `no`: al copiar, preservar el autoload. Una opción
  pesada que pasa a autoload puede degradar todas las peticiones.
- Valores `false`, `''`, `'0'` y arrays vacíos son válidos; la detección de
  “existe la nueva” no puede basarse solo en truthiness.

### 2.4 Post meta

Inventario mínimo:

```
_velocita_elements_json           _velocita_page_layout
_velocita_hide_title              _velocita_css_path
_velocita_page_custom_css         _velocita_page_custom_js_head
_velocita_page_custom_js_body     _velocita_element_count
_velocita_global_element          _velocita_template_type
_velocita_template_conditions     _velocita_template_category
_velocita_template_description    _velocita_template_kind
_velocita_template_tags           _velocita_popup_enabled
_velocita_popup_trigger           _velocita_popup_triggers
_velocita_popup_delay             _velocita_popup_scroll
_velocita_popup_frequency         _velocita_popup_pages
_velocita_popup_animation         _velocita_popup_auto_close
_velocita_seo_title               _velocita_seo_description
_velocita_seo_canonical           _velocita_seo_image
_velocita_seo_noindex             _velocita_ab_experiment
_velocita_ab_variant_of           _velocita_custom_meta
```

Riesgos:

- Meta duplicada: `update_post_meta` sobre la clave nueva puede crear una fila
  nueva; hay que decidir si se copia una vez y se mantiene dual-write o si se
  usa `metadata_exists()` para evitar duplicados.
- Consultas por `meta_key` (popups, A/B, índice, plantillas) deben incluir ambas
  claves durante la transición o migrar los índices a la vez.
- `_velocita_elements_json` es el corazón del contenido. Cualquier corrupción
  aquí es pérdida de diseño; validar JSON y checksum antes/después.
- `_velocita_css_path` apunta a un archivo físico; si se mueve el directorio,
  hay que regenerar CSS y actualizar la meta.

### 2.5 Archivos y CSS

- `wp-content/uploads/velocita/` (CSS cacheado y assets públicos).
- `wp-content/uploads/velocita-private/` (archivos de formularios y backups de
  claves).
- `wp-content/uploads/velocita-private/backups/` (backups JSON del migrador de
  claves).
- La meta `_velocita_css_path` guarda la ruta relativa; el frontend la usa para
  encolar el CSS.

Plan: **no renombrar directorios en caliente**. Copiar a `uploads/velocity*`,
verificar checksums, escribir nuevas rutas y regenerar CSS; mantener el
directorio antiguo en solo lectura hasta el cleanup. Un enlace simbólico no es
portable en todos los hostings.

### 2.6 Endpoints, MCP y REST

| Superficie | Estado actual | Compatibilidad 3.0 |
|---|---|---|
| MCP | `POST /wp-json/velocity/v1/mcp` (canónico) y `/velocita/v1/mcp` (alias) | Mantener ambos; deprecar el alias con aviso y fecha |
| Tools MCP | `velocity-*` (público) y `velocita-*` (legacy aceptado) | Mantener ambos; el nombre público no cambia |
| Ability names | `velocita/<ability>` | Interno; se puede mapear, pero no romper la resolución |
| REST editor | `velocita/v1/page/{id}` | Añadir `velocity/v1/page/{id}` y mantener alias |
| Auth MCP | Application Password + HTTPS | No cambia |
| Rate limit | `velocity_rate_limits` | Ya nuevo |

Riesgos: clientes MCP configurados con la URL o el nombre de tool legacy;
automatizaciones que comparan códigos de error (`velocita_mcp_*`); proxies/WAF
con reglas sobre `/velocita/`. La compatibilidad se prueba con
`tests/wp/mcp*.php`.

### 2.7 WP-CLI

Comandos actuales, con alias en ambos espacios:

```
wp velocity migrate-media        wp velocita migrate-media
wp velocity index rebuild        wp velocita index rebuild
wp velocity index status         wp velocita index status
wp velocity css regenerate       wp velocita css regenerate
wp velocity css status           wp velocita css status
wp velocity keys status|plan|migrate|rollback|cleanup
wp velocita keys ...
```

No cambiar la salida JSON existente (`--format=json`) sin versionarla. Los
scripts de operadores dependen de claves como `status`, `counts`, `backup`.

### 2.8 Hooks y API pública

`docs/HOOKS.md` congela los hooks `stable` de 2.x. En 3.0:

- **No renombrar** los hooks `velocita_*` existentes. Siguen siendo la API
  canónica de 3.0.
- Si se añaden alias `velocity_*`, deben emitirse **una sola vez** y documentar
  cuál es el canónico; no duplicar acciones (doble ejecución de integraciones).
- Los namespaces `velocita_builder_*`, `velocita_mcp_*`, `velocita_form_*` y
  `velocita_ab_*` se mantienen.
- La retirada de hooks, si ocurre, será en 4.0 con un ciclo completo de aviso.

### 2.9 Constantes, globals y API JS

- `VELOCITY_BUILDER_DIR`, `VELOCITY_BUILDER_URL`, `VELOCITY_BUILDER_VERSION` ya
  son canónicas; `VELOCITA_BUILDER_*` son alias. Mantener los alias.
- `VELOCITY_LICENSE_*` ya es canónico.
- Globals PHP (`$velocita_*`) son internos; se pueden renombrar con cuidado, pero
  extensiones podrían leerlos. No son API pública; aun así, buscar usos.
- JS del editor: `window.velocitaHooks` y `velocita_wp_config` son API de facto.
  Mantener alias si se introduce `velocityHooks`; no romper extensiones.
- Clases CSS `vb-*` y variables `--vb-*` **no** se tocan; no forman parte del
  prefijo de datos.

### 2.10 Cron y slugs de administración

Eventos cron propios que deben seguir existiendo o migrarse con alias:

```
velocita_builder_forms_purge
velocita_builder_audit_purge
velocita_builder_ab_stats_cleanup
velocita_builder_rebuild_element_index_event
velocita_license_daily_check
velocita_rate_limits_cleanup
velocita_process_form_integrations
```

Los slugs de administración (`velocity-builder`, `velocity-license`,
`velocity-mcp`, etc.) ya usan el prefijo nuevo; los slugs antiguos se redirigen.
No es necesario renombrarlos, pero hay que mantener los redirects y no romper
enlaces guardados.

## 3. Estrategia por tipo de dato

| Dato | Estrategia recomendada | Rollback |
|---|---|---|
| Opciones | Copia + dual-write + lectura nueva con fallback | Flag a legacy; no restaurar DB |
| Post meta | Copia + dual-write + `metadata_exists` | Flag a legacy; no restaurar DB |
| Tablas | Tabla nueva + backfill por lotes + dual-write + switch de lectura | Volver a tabla vieja; conservar ambas |
| CPT | **Fase separada**; rename en sitio en ventana o no renombrar en 3.0 | Restaurar DB; no hay rollback barato |
| Uploads/CSS | Copia + nueva ruta + regenerar CSS | Volver a ruta vieja |
| MCP/REST/CLI | Alias bidireccional y deprecación | Mantener alias |
| Hooks | No renombrar en 3.0 | N/A |

### 3.1 Decisión sobre CPT

Hay dos opciones y no son equivalentes. Un CPT no admite el mismo patrón de doble
escritura que una opción: un post tiene un solo `post_type`, y duplicarlo cambia
IDs y rompe referencias. Por eso se trata aparte.

**A. No renombrar CPT en 3.0 (recomendada).** Se mantienen `velocita_layout`,
`velocita_template`, etc. como almacenamiento. Se puede añadir una capa de
“nombres públicos” y documentar que el prefijo interno cambia en 4.0. Es la
opción con menor riesgo de pérdida y la única que permite rollback de código sin
restaurar la base de datos.

**B. Renombrar CPT en 3.0.** Actualiza `wp_posts.post_type` por lotes en una
ventana de mantenimiento, conservando IDs. Requiere actualizar consultas,
registro, REST, MCP, índice, uninstall y cachés en el mismo release. El rollback
a 2.x exige restaurar la base de datos. Solo es aceptable si el equipo asume ese
coste y prueba la restauración.

Si se elige B, el rename debe ser **lo último** de la ventana, después de copiar
opciones/meta/tablas y con el sitio en mantenimiento.

## 4. Fases

### Fase 0 — Descubrimiento y línea base (1–2 semanas)

- Inventariar en una instalación real: número de posts por CPT, filas por tabla,
  tamaño de `wp_postmeta`, opciones `velocita_*`, meta `_velocita_*`, archivos en
  uploads y eventos cron.
- Buscar en el ecosistema: temas/plugins que consulten CPT o meta, scripts
  propios, clientes MCP, comandos WP-CLI y paneles externos.
- Definir el mapa exacto antiguo → nuevo y la matriz de compatibilidad.
- Probar backup/restore en staging. Medir tiempos de export/import.
- Escribir el manifiesto de migración (JSON) con conteos y checksums.

**Salida:** inventario cerrado, mapa aprobado, backup/restore validado.

### Fase 1 — Andamiaje y feature flag (2 semanas)

- Introducir una capa de acceso (`*_compat`) para opciones y meta, y un flag de
  modo: `legacy`, `dual`, `canonical` (nombre propuesto, no implementado).
- Añadir escritura dual en las rutas de guardado, sin cambiar todavía la lectura
  por defecto.
- Añadir comandos de migración con `--dry-run`, `--batch`, `--resume` y
  `--site` (propuestos).
- Instrumentar conteos y checksums; no registrar valores sensibles.

**Salida:** código con dual-write detrás de flag; migración dry-run que no
escribe; tests unitarios de la capa de compatibilidad.

### Fase 2 — Backfill en sombra (1–3 semanas)

- Copiar opciones y meta por lotes, preservando autoload y tipos.
- Crear tablas nuevas y copiar por rangos de ID; validar conteos y checksums.
- Copiar uploads a la nueva ruta; verificar hashes; no borrar la antigua.
- **No cambiar lecturas.** El sitio sigue usando lo antiguo.
- Reejecutar el backfill: debe ser idempotente y no duplicar meta.

**Salida:** copia sombra completa y verificada; diferencias = 0.

### Fase 3 — Lectura dual y canario (1–2 semanas)

- Leer primero la clave/tabla nueva y caer a la antigua si no existe.
- Comparar resultados en tests y en un sitio canario (no en todos a la vez).
- Medir query count, latencia y errores.
- Si hay divergencia, volver a `legacy` sin restaurar datos.

**Salida:** paridad funcional en staging y canario; sin regresiones de
rendimiento; rollback de flag probado.

### Fase 4 — Cutover (ventana de mantenimiento)

- Activar mantenimiento y pausar cron/cola.
- Ejecutar la migración final (backfill incremental + verificación).
- Cambiar el flag a `canonical`.
- Smoke completo (frontend, editor, formularios, MCP, CLI, licencia).
- Desactivar mantenimiento; monitorizar 72 h.

**Salida:** sitio en modo nuevo, con datos antiguos conservados.

### Fase 5 — Limpieza (2 releases menores o 90 días después)

- Mantener lectura de fallback y tablas antiguas durante al menos una versión
  menor completa.
- Ofrecer un comando explícito de limpieza con `--dry-run`, backup previo y
  confirmación.
- Borrar opciones/meta/tablas/directorios antiguos solo si no hay referencias y
  el periodo de rollback ha terminado.

**Salida:** deuda técnica eliminada; backup de la versión antigua archivado.

### Fase 6 — Deprecación (4.0)

- Retirar alias MCP/REST/CLI y hooks legacy con aviso previo y changelog.
- No retirar nada en 3.0 que un cliente pueda estar usando.

## 5. Ventana de mantenimiento

### Antes

- [ ] Aviso a clientes con fecha, duración y alcance.
- [ ] Congelar contenido y cambios de esquema.
- [ ] Backup completo: base de datos, `uploads/`, `wp-config.php` (sin secretos en
      el ticket) y ZIP de la versión actual.
- [ ] Verificar restauración en staging.
- [ ] Ejecutar la migración en staging con el mismo volumen y medir tiempos.
- [ ] Guardar el manifiesto: versión, counts, checksums, ID de migración.
- [ ] Tener el ZIP anterior y el comando de rollback a mano.

### Durante

1. Activar mantenimiento (`wp maintenance-mode activate` o el mecanismo del
   hosting).
2. Pausar cron y colas de formularios/integraciones.
3. Ejecutar migración con `--dry-run` y revisar el diff de conteos.
4. Ejecutar migración real por lotes; registrar cada lote.
5. Verificar invariantes (sección 7) antes de cambiar el flag.
6. Cambiar a lectura canónica.
7. Reconstruir índice de elementos y CSS
   (`wp velocity index rebuild`, `wp velocity css regenerate`) si cambió el
   almacenamiento o las rutas.
8. Smoke: home, página, editor, formulario, plantilla, popup, MCP, CLI.
9. Desactivar mantenimiento y reactivar cron/colas.
10. Limpiar cachés de objeto, opcache y CDN.

### Después

- Monitorizar 72 h: errores PHP, 404, latencia, envíos, cron, actualizaciones.
- Comparar conteos y checksums con el manifiesto.
- Documentar incidencias y decisiones.
- No borrar el backup ni las tablas antiguas hasta cerrar la ventana de rollback.

## 6. Backup, manifiesto y restauración

El backup debe incluir:

- `wp_posts`, `wp_postmeta`, `wp_options`, `wp_usermeta` (solo si se toca algo
  relacionado), tablas `velocita_*`/`velocity_*`.
- `wp-content/uploads/velocita*`.
- `wp-config.php` (referencia; no lo pegues en tickets).
- Lista de plugins/temas y versiones.
- ZIP del plugin actual y hash.

Manifiesto propuesto:

```json
{
  "migration_id": "2026-12-13T10:00:00Z-abc123",
  "plugin_version": "3.0.0",
  "site_url": "https://example.com",
  "counts": {
    "posts_by_type": {},
    "options_legacy": 0,
    "postmeta_legacy": 0,
    "tables": {}
  },
  "checksums": {
    "options": "",
    "postmeta": "",
    "uploads": ""
  },
  "backup": {
    "database": "ruta/al/dump.sql.gz",
    "uploads": "ruta/al/uploads.tar.gz",
    "sha256": ""
  }
}
```

Reglas:

- El backup va fuera del servidor o a un almacenamiento inmutable.
- Se prueba la restauración **antes** de la ventana, no durante.
- El manifiesto no contiene claves de licencia, contraseñas ni datos personales
  innecesarios.
- Retención mínima: 90 días después del cutover; más si hay obligaciones
  contractuales.

## 7. Criterios de aceptación

### 7.1 Datos

- [ ] Conteo de posts por CPT nuevo = conteo antiguo (o diferencia justificada).
- [ ] Conteo de filas por tabla nueva = antiguo; sin duplicados por ID.
- [ ] Conteo de opciones/meta nuevos = antiguos; sin huérfanos.
- [ ] Checksums de `_elements_json`, CSS y uploads coinciden.
- [ ] No hay meta duplicada ni valores `serialize` corruptos.
- [ ] No hay referencias a rutas antiguas en CSS/meta nuevas.
- [ ] Multisite: cada sitio cumple lo anterior por separado.

### 7.2 Funcional

- [ ] Frontend: HTML/CSS equivalente; sin React; sin 404 de assets.
- [ ] Editor: abrir, guardar, autoguardar, revisiones, restaurar.
- [ ] Theme builder, popups, loop grid, componentes y globales.
- [ ] Formularios: envío, validación, anti-spam, retención, DSAR.
- [ ] Design system: clases, variables, export/import.
- [ ] SEO, sitemap, canonical, noindex.
- [ ] A/B testing y cookies con consentimiento.
- [ ] WooCommerce (si aplica).
- [ ] MCP: tools, errores, rate limit, auditoría, read-only.
- [ ] WP-CLI: todos los comandos y `--format=json`.
- [ ] Licencia/actualizaciones: sin tienda no hay llamadas; con tienda, estado y
      caché se conservan.
- [ ] Desinstalación: limpia lo nuevo y lo antiguo según la fase.

### 7.3 Rendimiento y compatibilidad

- [ ] Sin regresión >10 % en tiempo de carga del editor ni en el frontend.
- [ ] Query count del frontend y del admin dentro del presupuesto.
- [ ] Migración por lotes sin timeouts; reanudable.
- [ ] PHP 8.0–8.3; WordPress 6.0, 6.9 y última estable.
- [ ] Multisite y object cache (Redis/Memcached) probados.
- [ ] Sin notices/warnings/deprecations con `WP_DEBUG`.

### 7.4 Rollback

- [ ] Rollback de flag probado en staging.
- [ ] Rollback de código probado con la base de datos migrada.
- [ ] Restauración completa probada desde el backup.
- [ ] Tiempo de rollback < 30 minutos para el código; documentado para datos.
- [ ] El equipo sabe qué datos se pierden si se vuelve a 2.x después de un
      rename de CPT (posible restauración de DB).

## 8. Compatibilidad MCP, CLI y extensiones

| Cliente | Qué debe seguir funcionando | Prueba |
|---|---|---|
| MCP con URL `/velocita/v1/mcp` | Handshake, tools, errores | `tests/wp/mcp*.php` |
| MCP con tool `velocita-*` | Resolución al ability | Test de alias |
| MCP con tool `velocity-*` | Contrato público | Test de tools |
| Scripts `wp velocita ...` | Comandos y JSON | Test CLI |
| Scripts `wp velocity ...` | Comandos y JSON | Test CLI |
| Extensión con hooks `velocita_*` | Acciones/filtros y firmas | Tests de hooks |
| Tema/plugin que consulta CPT | Contenido visible | Búsqueda + staging |
| Cliente REST `velocita/v1/page` | Guardado/carga | Test REST |
| Proxy/WAF con reglas | No bloquear rutas nuevas | Prueba de red |

Reglas de deprecación:

- Aviso en admin/changelog durante al menos una versión menor.
- Alias funcional, no un simple 301, cuando hay cuerpo/JSON.
- No cambiar códigos de error existentes sin mapear el antiguo.
- No duplicar hooks: una acción se ejecuta una vez.

## 9. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Pérdida de `_elements_json` | Crítico | Copia + checksum + validación JSON + restore probado |
| Meta duplicada | Alto | `metadata_exists`, claves únicas, auditoría SQL |
| CPT invisible tras rename | Crítico | Fase separada, ventana, restore; o no renombrar en 3.0 |
| Tabla bloqueada | Alto | Lotes, réplicas/staging, ventana, tabla nueva |
| Caché de objetos obsoleta | Alto | Invalidar por grupo/clave; no `pre_option_*` |
| Extensión consulta prefijo antiguo | Medio | Búsqueda, aliases, aviso, periodo de convivencia |
| Cliente MCP/CLI roto | Medio | Alias y tests de contrato |
| Multisite parcial | Alto | Inventario y ejecución por sitio; idempotencia |
| Rollback imposible tras cleanup | Crítico | No borrar hasta 90 días/2 releases; backup |
| Migración interrumpida | Alto | `--resume`, lotes, lock, log por lote |
| Fuga de datos en logs | Alto | No registrar claves, emails ni contenido |

## 10. Decisiones pendientes

1. ¿Se renombra el CPT en 3.0 (opción B) o se mantiene el almacenamiento
   `velocita_*` y se pospone a 4.0 (opción A)?
2. ¿Tablas nuevas con dual-write o rename atómico en la ventana? Recomendación:
   tabla nueva para envíos/auditoría; rename solo si el volumen y el tiempo de
   ventana lo justifican.
3. ¿Los hooks públicos se quedan como `velocita_*` en 3.0? Recomendación: sí.
4. ¿Se ofrece un comando único `wp velocity migrate 3.0` o comandos por dominio
   (`keys`, `meta`, `tables`, `cpt`)? Recomendación: por dominio, con un
   orquestador que llame a todos y `--dry-run`.
5. ¿Ventana de compatibilidad de 2 releases menores o 90 días? Recomendación: la
   mayor de las dos.
6. ¿Quién firma el manifiesto y el rollback? Release owner + operaciones.

## 11. Fuera de alcance

- Implementar la migración, cambiar el esquema o tocar `includes/` en 2.5.0.
- Renombrar hooks públicos o romper clientes MCP/CLI en 3.0.
- Migrar contenido de terceros o datos que no pertenezcan al plugin.
- Cambiar el modelo comercial o la licencia (ver `COMMERCIAL-SETUP.md`).

> Este plan se revisa al cerrar 2.5.0. Cualquier cambio de alcance debe actualizar
> el inventario, las fases y los criterios de aceptación antes de escribir código.
