# Quality & Release 2.5 — CI y publicación

Alcance: workflows, `composer.json`, `package.json`, `scripts/package-wp.mjs`,
`.distignore`, `.gitignore`, Dependabot. Sin tocar `src/`, `includes/`, tests ni
docs funcionales; sin commit.

## CI (`ci.yml`)

| Job | Bloqueante | Contenido |
| --- | --- | --- |
| `test` | Sí | `npm audit --omit=dev --audit-level=high`, build, `npm test`, `lint:js:gate`, `format:check`, `package:wp`, `sha256sum -c` y ZIP. Audit npm completo advisory. |
| `php-lint` | Sí | Matriz 8.0–8.4; 8.4 solo `php -l`, `continue-on-error`. |
| `quality` | Sí | `composer validate --strict`, `composer audit --locked`, PHPCS y PHPStan del código nuevo. |
| `php-legacy` (nuevo) | No | PHPCS de `includes/` con `--warning-severity=0 --error-severity=1`; informe como artifact. |
| `wordpress` | Sí | Plugin Check sin `continue-on-error` y con `--severity=error`; falla con mensaje claro si el comando no existe. |

`plugin-check.yml` (nuevo): PR, push a `main` y manual. Build, wp-env con caché
de `~/.wp-env`, instalación de `plugin-check`, verificación del comando, check
bloqueante e informe advisory.

## Release (`release.yml`)

Tags `v*`: exige que `Version:`, `VELOCITY_BUILDER_VERSION` y `Stable tag`
coincidan con el tag; si no, no publica. Luego build, `npm test`, gates PHP,
`package:wp`, `velocity-builder.zip.sha256`, informe de presupuesto y
`gh release create --verify-tag` con ZIP, checksum y `budget-<versión>.txt`.

## Empaquetado

`package-wp.mjs` mantiene su lista blanca y añade: `.distignore` aplicado al
copiar (omite `assets/.aistudio/.gitignore`, `dist-wp/index.html`,
`languages/README.md`), poda de directorios vacíos, `uninstall.php` presente y
no vacío, veto a composer/phpcs/phpstan/`package.json`/`.github/`/credenciales y
límite de 5 MB. `.distignore` documenta la intención.

## Umbrales

- ZIP ≤ 5 MB (hoy 795,5 KB, 101 entradas).
- Plugin Check: cualquier `severity=error` rompe; warnings no.
- `npm audit`: high/critical en producción bloquea; dev se reporta.
- `composer audit`: cualquier advisory bloquea.
- PHPCS/PHPStan bloquean solo el código nuevo.
- Presupuesto: inicial 900 KB (actual 834,8 KB, 92,7 %).

## Advisory

- PHPCS legacy: 1.882 errores en 41 archivos (0 warnings) → artifact 30 d.
- `npm audit` completo: 2 critical + 1 moderate, todas dev (`vitest`/`tinypool`).
- PHP 8.4: solo lint.
- Informe completo de Plugin Check.

## Artifacts

CI: ZIP + sha256, `phpcs-legacy-report`, `npm-audit-report`,
`plugin-check-report`. Release: ZIP, checksum, presupuesto y notas (90 d).

## Verificación local (sin wp-env)

`package-wp.mjs`, `composer validate --strict`, `composer audit`, PHPCS, PHPStan,
`npm test` (79 JS, 92 PHP, 46/46), `lint:js:gate` (0 errores/57 warnings),
`format:check` y YAML: todo OK.

## Riesgos

1. Plugin Check bloqueante no se ejecutó aquí: puede aflorar errores del legado
   y romper CI en el primer PR.
2. Release fallará hasta que el header pase a 2.5.0 (hoy 2.4.0) — intencional.
3. Bundle inicial al 92,7 % del presupuesto.
4. Primera ejecución de wp-env sin caché es lenta.
5. Dependabot Composer es nuevo (antes solo npm y Actions).
