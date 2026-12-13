# Licencias, actualizaciones y desinstalación 2.4

## API de licencia

`includes/features/licensing.php` implementa un cliente EDD Software Licensing
sin credenciales ni tienda por defecto. Constantes: `VELOCITY_LICENSE_STORE_URL`
(vacía = modo “no configurado”), `VELOCITY_LICENSE_ITEM_ID`,
`VELOCITY_LICENSE_ITEM_NAME`, `VELOCITY_LICENSE_KEY` (opcional, prioridad sobre
la opción) y `VELOCITY_LICENSE_DEV_MODE`. La opción `velocity_license` guarda
`key`, `status`, `expires`, `activated_at`, `last_check` y `customer_email`; la
clave solo se expone enmascarada.

Funciones públicas: `velocita_license_get_key()`,
`velocita_license_is_active()` (valida estado y expiración),
`velocita_license_activate()`, `velocita_license_deactivate()`,
`velocita_license_check($force)`, `velocita_license_masked_key()`, además de
helpers de datos y configuración. `is_active()` exige clave y estado `active`.
La máscara conserva 4 caracteres iniciales y 4 finales (`ABCD-****-WXYZ`).

Endpoints POST (timeout 15, `redirection=0`, `wp_safe_remote_post`):
`{store}/edd-sl/activate|deactivate|check|get_version`, con `edd_action`,
`item_id`, `item_name`, `license`, `url` y `environment` (`home_url`). HTTPS es
obligatorio salvo dev mode o host local; la respuesta se valida y sanea
(`success`, `license/status`, `expires`, `new_version`, `download_link`,
`package`, `tested`, `requires`, `customer_email`). Nunca se registra la clave.

Actualizaciones: filtros `pre_set_site_transient_update_plugins`, `plugins_api`
y `auto_update_plugin`; solo inyectan con licencia activa y caché
`velocity_license_update` de 12 h. El cron diario
`velocity_license_daily_check` es la única vía automática de API. La pantalla
`velocity-license` (`manage_options`, `admin_post` + nonce) muestra estado,
clave enmascarada, expiración, avisos y constantes; está en el menú tras MCP y
con tarjeta en Inicio.

## Limpieza al desinstalar

`uninstall.php` solo valida `WP_UNINSTALL_PLUGIN`, carga
`includes/features/uninstall.php` y llama a `velocita_builder_uninstall_data(false)`.
La función admite `true` (dry-run) y devuelve contadores e inventario
(`table_names`, `post_types`, `cron_events`). Limpia opciones/transients
`velocita_*` y `velocity_*` (incluidos `_transient_*`, `_site_transient_*` y sus
timeouts), post meta `_velocita_*`/`_velocity_*`, los seis CPT con revisiones,
las tablas `velocita_audit_log`, `velocita_ab_stats`, `velocita_form_submissions`
y `velocity_rate_limits`, los directorios `uploads/velocita` y
`uploads/velocita-private` (recursivo, sin seguir symlinks) y los siete eventos
cron. Recorre todos los sitios con `get_sites`/`switch_to_blog` y usa el prefijo
de cada sitio; no toca contenido ajeno. `VELOCITY_KEEP_DATA_ON_UNINSTALL=true`
conserva todo.

## Tests

`tests/wp/licensing.php` (WP-CLI, `pre_http_request`): no configurado, HTTPS y
dev mode, activación correcta/errónea, expiración, check, inyección solo con
licencia activa, `auto_update_plugin` bloqueado, capability y máscara. Guarda y
restaura la licencia original del staging.

`tests/wp/uninstall.php`: verifica el guard estático, el inventario de CPT,
tablas y cron, crea datos `velocity_test_uninstall_*`, ejecuta el dry-run y
comprueba que no borra; después elimina solo esos datos. Rechaza `--execute`.

## Verificación

`php -l` OK en los ocho archivos tocados. El lint global falla únicamente en
`includes/features/forms.php` (parse error línea 241), archivo de otro agente
que no está en mi alcance. No se ejecutaron tests WP ni wp-env/E2E. Los tests WP
requieren staging.

## Distribución y riesgos

`scripts/package-wp.mjs` solo copia `velocity-builder.php`, `includes`,
`assets`, `dist-wp`, `languages`, plantillas y `readme.txt`; confirma que
`agents/` y el checklist **no** entran en el ZIP. Ya incluye `uninstall.php`.
Checklist renombrado a `CHECKLIST-PARIDAD.md` y referencias actualizadas en
README/PRINCIPIOS; descripción del plugin sin marcas ajenas.

Riesgos: (1) la cabecera/constante de versión sigue en 2.3.0 porque el bump no
estaba en mi alcance; queda para el release. (2) El endpoint EDD se asume como
`{store}/edd-sl/{action}`; una tienda con otra ruta requerirá ajuste. (3) La
desactivación del plugin no elimina el cron (sí la desactivación de licencia y
la desinstalación); es inerte sin callback. (4) `php -l` global queda bloqueado
por `forms.php` hasta que su autor lo corrija.
