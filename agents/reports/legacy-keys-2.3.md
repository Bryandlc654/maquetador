# Migrador de claves legacy `velocita_*` → `velocity_*` (2.3)

## Alcance

Solo se tocaron los archivos asignados: nuevo `includes/features/legacy-keys.php`, nuevo `tests/wp/legacy-keys.php`, el `require_once` en `velocity-builder.php` y este informe. Sin cambios en `src/`, admin, CSS, CI ni docs de release. Sin commit ni deploy.

## Diseno

La migracion copia `velocita_*` → `velocity_*` y `_velocita_*` → `_velocity_*`, conserva siempre la clave antigua y no registra filtros de lectura. Con el flag `velocity_legacy_keys` activo, cada `added_option`/`updated_option` replica el valor actual por SQL y cada `deleted_option` borra la nueva; `added_post_meta`/`updated_post_meta` releen los valores reales del post y `deleted_post_meta` borra la nueva. Las claves nuevas no estan en el mapa: sin recursion.

Registro: 27 opciones (incluida `_velocita_audit_logs`) y 32 post meta, validados con prefijo y mismo sufijo. El filtro `velocita_legacy_keys_registry` permite tests/extensiones y descarta pares invalidos o duplicados.

## API

- `velocita_legacy_keys_option_map()`, `..._meta_map()`, `..._registry()`.
- `velocita_legacy_keys_is_active()`, `..._flag_info()`.
- `velocita_legacy_keys_status_data()`, `..._plan_data( $scope )`.
- `velocita_legacy_keys_migrate( $args )` (`dry_run`, `scope`, `force`, `batch`) y `..._rollback( $backup, $dry_run )`.
- `velocita_legacy_keys_latest_backup()`, `..._resolve_backup_path()`, `..._rotate_backups( $keep )`.
- Lock `velocity_legacy_keys_lock` (autoload `no`, TTL 15 min) con token y liberacion en `finally`.

Opciones: `INSERT ... SELECT` con `ON DUPLICATE KEY UPDATE` en dual-write/`--force`; sin `--force` no sobrescribe. Meta: lotes por `meta_id` (200 por defecto), borra las nuevas del post e inserta el valor crudo; `_velocita_elements_json` no se carga entero. Tablas `{prefix}velocita_*` y CPT `velocita_*` solo se inventarian.

## Comandos

- `wp velocity keys status [--format=table|json]`
- `wp velocity keys plan [--scope=options,meta] [--format=...]`
- `wp velocity keys migrate [--dry-run] [--scope=...] [--force] [--batch=<n>]`
- `wp velocity keys rollback [--backup=<ruta>] [--dry-run]`
- `wp velocity keys cleanup [--keep=<n>]`

Alias `wp velocita keys`. `--dry-run` no escribe ni crea backup. `status`/`plan` no exponen valores. Los comandos solo se registran si `WP_CLI` esta definido; nada se ejecuta en activacion.

## Backup

`uploads/velocita-private/backups/legacy-keys-YYYYmmdd-HHMMSS.json`, escritura atomica (tmp + rename), permisos 0600 si el sistema lo permite, retencion de 10 (filtro `velocita_legacy_keys_backup_keep` para tests). Incluye `version`, `site_url`, `created`, `counts`, `options` (`old → {value, autoload}`), `meta` (`{post_id, meta_key, meta_value}`) y `written` (claves/posts copiados) para que el rollback solo borre lo que creo la migracion. El rollback valida `realpath`/lectura, restaura old y no borra old ajenas.

## Tests

`tests/wp/legacy-keys.php` (`wp eval-file ... --user=1`) usa un filtro con `velocita_test_*` / `_velocita_test_*`: registro y prefijos, status/plan sin escrituras, dry-run, backup, migracion, dual-write add/update/delete, idempotencia/`--force`, completado de claves ausentes, lock, rollback y limpieza. Restaura flag/lock y borra sus backups. No se ejecuto en WordPress real; `php -l` OK en los tres PHP y funciones puras (mapas, prefijos, alcance, filtro) probadas con PHP CLI.

## Riesgos

- El rollback carga el JSON completo en memoria; backups con `_velocita_elements_json` grandes pueden consumir RAM.
- `--force` sobrescribe claves nuevas preexistentes y el rollback no puede restaurar su valor anterior, solo eliminarlas.
- Restaurar meta reemplaza los pares `(post, clave)` del backup; filas old posteriores para ese par no sobreviven.
- `VALUES()` esta deprecado en MySQL 8.0.20+ aunque funciona en MySQL/MariaDB.
- La rotacion borra backups antiguos: conviene copiar el backup fuera del sitio antes de operaciones masivas.
