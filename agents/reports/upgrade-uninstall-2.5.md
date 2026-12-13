# Upgrade, desinstalación real y multisite 2.5

## Alcance

Se añaden pruebas de integración WP-CLI para el salto 2.3/2.4 → 2.5 y para
multisite, sin tocar `src/`, `includes/`, el CI principal ni documentación de
release. La cabecera y `VELOCITY_BUILDER_VERSION` siguen en `2.4.0` porque el
bump no estaba en este alcance; los tests validan la ruta actual del plugin que
será la base de 2.5.

Archivos:

- `tests/wp/uninstall-real.php` (nuevo): desinstalación real con guard.
- `tests/wp/upgrade-2.5.php` (nuevo): upgrade desde datos 2.3/2.4.
- `tests/wp/multisite.php` (ampliado): se conservan los tests P2-05 de hooks,
  RTL y aislamiento; se añaden activación en red, creación de subsitio, rate
  limits por sitio y desinstalación en dry-run.
- `.wp-env.multisite.json` (nuevo): wp-env multisite en el puerto 8890.
- `.github/workflows/multisite.yml` (nuevo): CI dedicado de multisite.
- `agents/reports/upgrade-uninstall-2.5.md` (este informe).

## 1. Desinstalación real

`tests/wp/uninstall-real.php` solo ejecuta el borrado si
`getenv('VB_ALLOW_UNINSTALL') === '1'`. Antes de esa comprobación no crea ni
modifica nada; sin la variable llama a `WP_CLI::error`. También rechaza la
ejecución si `VELOCITY_KEEP_DATA_ON_UNINSTALL=true` o si falta
`velocita_builder_uninstall_data()`.

Datos que crea antes de llamar a `velocita_builder_uninstall_data(false)`:

- Opciones y transients con prefijo `velocita_*` y `velocity_*`.
- Meta `_velocita_*` y `_velocity_*` en un post de cada CPT del plugin.
- Un post de control de tipo `page`, una opción de control sin prefijo, meta de
  control y un cron ajeno.
- Tabla `{prefix}velocity_test_uninstall_<sufijo>`.
- Directorio `uploads/velocita/vb-uninstall-real-<sufijo>/` con un archivo.
- Evento cron propio `velocita_builder_audit_purge` con argumentos únicos.

Comprueba que desaparecen opciones, transients, meta, posts de CPT, tabla,
directorio/archivo y cron propio; y que **no** se borran la opción, el post, la
meta ni el cron ajenos. No restaura nada: está pensado para un wp-env
desechable.

### Ejecución

En un WordPress desechable con WP-CLI directo:

```sh
VB_ALLOW_UNINSTALL=1 wp --user=1 eval-file tests/wp/uninstall-real.php
```

Dentro de wp-env la variable debe entrar al contenedor; `wp-env run` no hereda
automáticamente el entorno del host. Usa `env` como primer comando:

```sh
npx --yes @wordpress/env@10.0.0 run cli \
  env VB_ALLOW_UNINSTALL=1 \
  wp --user=1 eval-file wp-content/plugins/<slug>/tests/wp/uninstall-real.php
```

No se añadió al workflow principal por alcance. Es un test destructivo y no
debe ejecutarse en staging compartido ni en producción.

## 2. Upgrade 2.3/2.4 → 2.5

`tests/wp/upgrade-2.5.php` siembra datos de versión anterior y ejecuta la ruta
actual de activación/instalación (`velocita_builder_activate(false)`), que es la
que cubre un upgrade real al cargar el plugin actualizado:

- Opciones legacy `velocita_role_permissions`, `velocita_variables`,
  `velocita_design_system`, `velocita_element_index`, `velocita_license`,
  `velocita_rewrite_version` y `velocita_audit_db_version`.
- `_velocita_audit_logs` con una entrada para comprobar su migración a la tabla
  de auditoría.
- Meta legacy y nueva en una página y en un CPT `velocita_layout`.
- Licencia actual `velocity_license` y caché `velocity_license_update`.
- Job/lock de CSS e índice en estado anterior.

Comprobaciones:

- Opciones y meta legacy/nuevas conservan sus valores (salvo la migración
  documentada de `_velocita_audit_logs`, que se verifica en la tabla).
- Los CPT y sus posts siguen existiendo.
- Se crea `{prefix}velocity_rate_limits` con columnas `bucket`, `count` y
  `expires`; el consumo atómico funciona y el cron de limpieza queda programado.
- El índice se reconstruye y contiene el formulario y el loop sembrados.
- Una petición pública (filtro `velocita_builder_element_index_allow_sync_rebuild`
  a false) no crea el índice en línea: sirve uno vacío, programa el evento y
  toma el lock.
- Con tienda/item vacíos, `velocita_license_check()`, `get_update_data()`,
  `pre_set_site_transient_update_plugins`, `plugins_api`, `auto_update_plugin`
  y el cron diario no hacen ninguna petición HTTP (se intercepta con
  `pre_http_request` y se cuenta).
- `velocita_builder_regenerate_css_batch(0, 5)` devuelve la estructura esperada
  sin fatal.
- `velocity_legacy_keys` no existe ni se activa solo.

Guarda y restaura opciones, cron, índice, licencia y flag originales. La tabla
de rate limits se renombra temporalmente para probar su creación y se restaura
con sus filas si existía. La tabla de auditoría solo se elimina si no existía
antes; las filas de prueba se borran por acción.

### Ejecución

```sh
npx --yes @wordpress/env@10.0.0 run cli \
  wp --user=1 eval-file wp-content/plugins/<slug>/tests/wp/upgrade-2.5.php
```

Ejecutar en un sitio desechable: el lote de CSS puede regenerar hojas de posts
reales y la prueba toca opciones/tablas del plugin. Si el proceso muere a mitad,
puede quedar una tabla `*_vbup_*` de respaldo y algunas opciones sin restaurar;
el `finally` cubre el caso normal.

## 3. Multisite

`.wp-env.multisite.json` activa `"multisite": true` y usa `port: 8890`
(`testsPort: 8891`) para no chocar con el entorno principal en 8888/8889.

`tests/wp/multisite.php` conserva las comprobaciones P2-05 y añade:

- Plugin activo en toda la red (`velocita_builder_is_network_active()` y
  `active_sitewide_plugins`).
- Creación de un subsitio desechable con `wpmu_create_blog()` (subdirectorio o
  subdominio según la red) y verificación de que queda inicializado.
- Tabla `velocity_rate_limits` con prefijo propio en cada sitio y contadores
  aislados (una fila insertada en el subsitio no se ve en el sitio principal).
- Opciones, roles/permisos, índice de elementos y uploads aislados por sitio.
- `velocita_builder_uninstall_data(true)` recorre al menos dos sitios, cuenta
  opciones de prueba y **no** borra opciones, posts del plugin ni la tabla de
  rate limits durante el dry-run.
- El subsitio creado se elimina al final; el bucket de rate limit, las opciones
  de prueba y el post de prueba también se limpian.

### Ejecución

```sh
npx --yes @wordpress/env@12.3.0 start --config=.wp-env.multisite.json
npx --yes @wordpress/env@12.3.0 run cli wp plugin activate <slug> --network
npx --yes @wordpress/env@12.3.0 run cli \
  wp --user=1 eval-file wp-content/plugins/<slug>/tests/wp/multisite.php
npx --yes @wordpress/env@12.3.0 stop --config=.wp-env.multisite.json
```

El workflow `.github/workflows/multisite.yml` hace exactamente eso en CI y
ejecuta `stop` con `if: always()` para no dejar contenedores.

### Versión de wp-env

El CI principal usa `@wordpress/env@10.0.0`. Esa versión no admite `multisite`
(añadido en 10.15) ni `--config` (añadido en 11.0), por lo que el workflow
dedicado fija `12.3.0` y Node 22, que soportan ambas cosas. No se modificó el
CI principal.

## Verificación local

```sh
php -l tests/wp/uninstall-real.php
php -l tests/wp/upgrade-2.5.php
php -l tests/wp/multisite.php
node -e "JSON.parse(require('fs').readFileSync('.wp-env.multisite.json','utf8'))"
```

Resultado: los tres PHP sin errores de sintaxis y JSON válido. No se ejecutaron
wp-env, WordPress ni E2E localmente; los tests quedan listos para CI/entorno
desechable.

## Riesgos y notas

1. `uninstall-real.php` es irreversible: borra todos los datos del plugin,
   todos sus CPT y `uploads/velocita`, no solo los datos de prueba. En multisite
   `velocita_builder_uninstall_data(false)` recorre y borra todos los sitios de
   la red. El único guard es `VB_ALLOW_UNINSTALL=1`; no debe existir en
   producción ni en un staging con datos que importen.
2. `upgrade-2.5.php` renombra temporalmente la tabla de rate limits y restaura
   opciones/cron en `finally`; una interrupción brusca puede dejar un respaldo
   `*_vbup_*`. El lote de CSS puede regenerar CSS real. Usar entorno desechable.
3. `multisite.php` crea y elimina un subsitio real. Si el proceso falla antes
   del `finally`, el subsitio puede quedar en la red; el entorno es desechable.
4. El workflow multisite depende de wp-env 12.3.0 (Node ≥ 22.13). Si se quiere
   unificar con el CI principal, habría que subir también ese pin; no se hizo
   aquí para no tocar el CI principal.
5. El test de desinstalación real no está conectado al CI principal por
   alcance; queda documentado cómo ejecutarlo y puede añadirse a un job
   desechable cuando el equipo lo decida.
6. `tests/wp/uninstall.php` (dry-run) sigue existiendo y no se modificó.
