# Endurecimiento de licencias y actualizaciones 2.5

## Contratos

Se mantienen `VELOCITY_LICENSE_*`, la opción `velocity_license` y las funciones
públicas existentes. Se añaden `VELOCITY_LICENSE_RENEW_URL` y
`VELOCITY_LICENSE_API_BASE` (vacías por defecto) y `last_error` en la opción. La
caché `velocity_license_update` guarda `checksum`, `sha256` y `signature`.

Nuevas funciones: `velocita_license_grace_days()`,
`velocita_license_effective_status()`, `velocita_license_days_left()`,
`velocita_license_renew_url()`, `velocita_license_api_base()`,
`velocita_license_validate_package_url()` y `velocita_license_pre_download()`,
entre otras. `is_active()` acepta `active` y `grace`; con gracia 0 conserva la
semántica 2.4.

## Contrato EDD

Las acciones enviadas son `activate_license`, `deactivate_license`,
`check_license` y `get_version`. El endpoint por defecto es `{store}/` y la
acción viaja en `edd_action` dentro del cuerpo POST. Si la raíz devuelve 404 se
reintenta una sola vez en `{store}/edd-sl/{acción}` con la misma acción
estándar; nunca se llama a `/edd-sl/activate`. `VELOCITY_LICENSE_API_BASE` o el
filtro `velocita_license_api_base` permiten una base propia; vacía usa la raíz.
Se mantienen `wp_safe_remote_post`, HTTPS obligatorio (salvo dev/local),
`redirection` 0, timeout 15 y validación de tienda y base.

## Integridad del paquete

`get_version` acepta `checksum`, `sha256` y `signature`. Se normalizan hashes de
64 caracteres (sha256) y de 32 (checksum MD5 legacy de EDD).

`upgrader_pre_download` actúa solo sobre este plugin y una licencia activa o en
gracia. Si hay checksum, descarga con `wp_safe_remote_get` (timeout 30,
`redirection` 0, límite de 64 MB filtrable), escribe un temporal, calcula el
hash y devuelve la ruta solo si coincide. Un hash distinto devuelve
`WP_Error('velocity_license_checksum')` sin instalar. El temporal se elimina en
`upgrader_process_complete`, `upgrader_post_install`, `shutdown` o al fallar.
Sin checksum se conserva la descarga normal, pero se exige HTTPS y host público
con `velocita_builder_validate_external_url` en producción. La clave y los
hashes completos no se registran.

## Ciclo de licencia

La gracia se configura con `velocita_license_grace_days` (0 por defecto) y se
aplica a `active`/`expired` según la fecha. `check()` conserva el último estado
válido ante timeouts, errores HTTP o respuestas vacías, y marca `last_error`;
solo las respuestas concluyentes sustituyen estado y expiración. `deactivate()`
limpia `velocity_license_update` y el transient de actualizaciones aunque la API
falle. `revoked`, `expired`, `disabled`, `site_inactive`,
`item_name_mismatch`, `missing` e `invalid` tienen mensajes en español. El
enlace de renovación solo aparece si se define la constante o el filtro.

La pantalla muestra gracia, días restantes, último aviso y renovación sin llamar
a la API al cargar: usa la caché de 12 h y el cron diario.

## Hooks nuevos

`velocita_license_grace_days`, `velocita_license_renew_url`,
`velocita_license_api_base`, `velocita_license_update_max_bytes`, el filtro
`upgrader_pre_download` y las acciones de limpieza del upgrader.

## Tests

`tests/wp/licensing.php` cubre con `pre_http_request` (sin red): URL raíz y
`edd_action` exactos, éxito/error, `check_license`, `deactivate_license`,
`get_version`, base configurable, fallback 404 único sin `/edd-sl/activate`,
hashes, checksum correcto/incorrecto, sin checksum, paquete HTTP, gracia, días,
revocación, `site_inactive`, timeout/vacío conservando estado, limpieza de caché
y renovación. Sin tests WP, wp-env ni E2E.

## Verificación y riesgos

`php -l` OK, `npm run lint:php` sin errores y PHPStan OK en `licensing.php`.

Riesgos: la firma EDD no se valida (solo se almacena); un checksum SHA-1 de 40
caracteres se ignora; el fallback asume `{store}/edd-sl/{acción}` y solo cubre
404; la limpieza del temporal depende de los hooks o del `shutdown`; los hosts
privados requieren modo desarrollo; la versión sigue en 2.4.0 (fuera de alcance).
