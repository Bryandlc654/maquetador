# Checklist de release: Velocity Builder 2.5.0

> **Uso:** ejecuta este documento de arriba abajo en el commit de release. No
> sustituye a CI, pero sí define qué se considera bloqueante. Las marcas son:
>
> - **B = bloqueante.** Si falla, no se publica.
> - **A = advisory.** Se puede publicar con una excepción documentada y un
>   seguimiento con fecha.
> - **O = operativo.** Lo ejecuta una persona concreta; no es un test.
>
> Este documento **no cambia la versión ni el changelog**. El commit de release
> los actualiza; el árbol de trabajo puede seguir en 2.4.0 mientras se prepara
> 2.5.0.

## 0. Congelación y responsabilidades

- [ ] **B** Anunciar congelación de `main` para cambios de alcance 2.5.0.
- [ ] **B** Confirmar responsable de release, backup y rollback.
- [ ] **B** Revisar que no haya secretos, `.env`, claves de licencia ni ZIP en el
      diff (`git diff --stat`, `git grep`).
- [ ] **B** Partir de `main` actualizado y árbol limpio:
      `git switch main && git pull --ff-only && git status --short`.
- [ ] **A** Revisar issues/PRs abiertos y etiquetar lo que queda fuera de 2.5.0.

## 1. Versión y metadatos — **B**

La versión debe ser idéntica en todos estos sitios. Un desajuste rompe el
actualizador o el paquete de WordPress.org.

- [ ] `velocity-builder.php`: cabecera `Version:`.
- [ ] `velocity-builder.php`: constante `VELOCITY_BUILDER_VERSION`.
- [ ] `package.json`: `version`.
- [ ] `package-lock.json`: `version` (si se actualizó con `npm version`).
- [ ] `readme.txt`: `Stable tag:`.
- [ ] `readme.txt`: sección `== Changelog ==` con 2.5.0.
- [ ] `CHANGELOG.md`: entrada 2.5.0.
- [ ] `RELEASE-NOTES.md`: notas de 2.5.0.
- [ ] `docs/HOOKS.md`: versión y hooks nuevos, si los hay.
- [ ] **A** Buscar restos de la versión anterior:
      `rg "2\.4\.0" --glob '!node_modules/**' --glob '!vendor/**'`.

Comprobación rápida:

```bash
rg -n "Version:|VELOCITY_BUILDER_VERSION|Stable tag|\"version\"" \
  velocity-builder.php package.json readme.txt
```

> **No** publiques con `Stable tag` distinto de la versión del archivo principal.
> WordPress.org rechaza esa combinación y los clientes no reciben la versión
> correcta.

## 2. Build — **B**

Requisitos: Node.js 20+, PHP 8.0+ y `zip`/`tar` disponible.

```bash
npm ci
npm run build:wp
npm run package:wp
```

- [ ] **B** `npm ci` termina sin errores (no uses `npm install` para el release).
- [ ] **B** `npm run build:wp` genera `dist-wp/velocity-builder.js` y
      `dist-wp/velocity-builder.css`.
- [ ] **B** `npm run package:wp` genera `dist-plugin/velocity-builder.zip`.
- [ ] **B** El ZIP contiene `velocity-builder/velocity-builder.php`,
      `includes/`, `assets/`, `dist-wp/` y `readme.txt`.
- [ ] **B** El ZIP **no** contiene `docs/`, `tests/`, `agents/`, `node_modules/`,
      `vendor/`, `.env`, `composer.json`, `phpcs.xml*` ni `phpstan.neon*`.
      `package-wp.mjs` ya lo comprueba; verifica el resultado igualmente.
- [ ] **B** El ZIP usa separadores `/` (no `\`) y se instala en Linux.
- [ ] **B** Tamaño del ZIP por debajo de **10 MB** si se enviará a WordPress.org.
      Para tienda propia no hay límite de directorio, pero mantén el paquete
      razonable.
- [ ] **A** Revisar que no se hayan colado source maps, ficheros de editor o
      artefactos de desarrollo.

## 3. Tests automáticos — **B** salvo lo marcado

### 3.1 Verificación local

```bash
npm test
npm run lint:js:gate
npm run format:check
```

`npm test` ejecuta, en este orden: TypeScript (`tsc --noEmit`), tests PHP
unitarios, Vitest, reglas del proyecto, comprobación del catálogo de widgets y
presupuesto de assets. No lo reduzcas a `npm run test:php`.

- [ ] **B** `npm test` en verde.
- [ ] **B** `npm run lint:js:gate` en verde.
- [ ] **B** `npm run format:check` en verde (si falla, formatea solo la capa de
      calidad y repite).
- [ ] **B** `npm run budget` sin FAIL; los WARN se revisan y se documentan.

### 3.2 PHP estático

```bash
composer install --no-interaction --prefer-dist
vendor/bin/phpcs -q --report=summary --warning-severity=0
vendor/bin/phpstan analyse --no-progress
```

- [ ] **B** PHPCS sin errores en los archivos incluidos en `phpcs.xml.dist`.
- [ ] **B** PHPStan nivel 4 sin errores en las rutas de `phpstan.neon.dist`.
- [ ] **B** `composer validate --strict --no-interaction`.
- [ ] **B** `composer audit --locked --no-interaction --format=summary`.
- [ ] **B** PHP lint en PHP 8.0, 8.1, 8.2 y 8.3 (matriz de CI o local):

```bash
find includes -name '*.php' -print0 | xargs -0 -n1 php -l
php -l velocity-builder.php
php -l uninstall.php
```

- [ ] **A** PHP 8.4: solo lint sintáctico (`php -l`); CI lo marca advisory hasta
      validar el runtime completo.

> PHPCS y PHPStan cubren una selección de archivos, no todo `includes/`. No
> interpretes un verde como cobertura total. Si 2.5.0 toca otros módulos, añade
> esos archivos al alcance o ejecuta una revisión manual.

### 3.3 Dependencias

```bash
npm audit --omit=dev --audit-level=high
npm audit --audit-level=high          # advisory: incluye devDependencies
composer validate --strict --no-interaction
composer audit --locked --no-interaction --format=summary
```

- [ ] **B** `npm audit --omit=dev --audit-level=high` sin vulnerabilidades
      high/critical en producción.
- [ ] **A** La auditoría completa (devDependencies) se revisa; las advisories de
      tooling de test no bloquean si no se distribuyen.
- [ ] **B** `composer validate --strict` sin errores.
- [ ] **B** `composer audit` sin vulnerabilidades conocidas en dependencias
      bloqueantes.

### 3.4 Integración WordPress

```bash
npx --yes @wordpress/env@10.0.0 start
npx --yes @wordpress/env@10.0.0 run cli wp plugin activate velocity-builder
```

- [ ] **B** Ejecutar la matriz de `tests/wp/` del workflow `wordpress` de CI
      (smoke, pages-lazy, widgets, landing, seo, shortcode-preserve, design-kit,
      element-manager, cookies, ab-testing, backend-hardening, editor-scale,
      i18n, ab-retention, forms-dsar, performance, legacy-keys, form-security,
      forms-queue, licensing, uninstall, element-index-scale, css-regen-scale,
      ab-cache).
- [ ] **B** Ejecutar los tests de upgrade/uninstall reales del árbol
      (`tests/wp/upgrade-2.5.php`, `tests/wp/uninstall-real.php`) en un clon.
- [ ] **B** Ejecutar MCP (`mcp`, `mcp-v3`, `mcp-server`, `mcp-security`) si
      `wp_get_abilities()` existe; si no, documentar la omisión por versión de
      WordPress.
- [ ] **A** Ejecutar la suite E2E de humo (`regressions`, `starter-kits`,
      `marketplace`, `dialogs`, `dark-mode`, `mobile`, `a11y`).
- [ ] **A** Suite E2E completa contra staging (43 tests) si el tiempo lo permite.
- [ ] **B** `WP_DEBUG=true` sin notices, warnings ni deprecations del plugin en
      las pantallas principales y en el frontend.

## 4. Plugin Check — **B** para errores, **A** para warnings

```bash
npx --yes @wordpress/env@10.0.0 run cli wp plugin install plugin-check --activate
npx --yes @wordpress/env@10.0.0 run cli wp plugin check velocity-builder \
  --format=table --severity=error
```

- [ ] **B** Cero errores de severidad `ERROR` en el paquete que se publica.
- [ ] **A** Los warnings se triagean: corregir, justificar o abrir issue. Guarda
      la salida como evidencia del release.
- [ ] **A** Repetir Plugin Check sobre el ZIP instalado, no solo sobre el
      directorio de trabajo.

> En CI este paso es `continue-on-error: true`. Para un release, el criterio es
> más estricto: **no publiques con errores**. Si Plugin Check no está disponible,
> deja constancia y haz una revisión manual equivalente.

## 5. ZIP y SHA-256 — **B**

```powershell
Get-Item dist-plugin/velocity-builder.zip | Select-Object Name, Length
Get-FileHash dist-plugin/velocity-builder.zip -Algorithm SHA256 | Format-List
```

Linux/macOS:

```bash
sha256sum dist-plugin/velocity-builder.zip
```

- [ ] **B** Guardar el hash en `dist-plugin/velocity-builder.zip.sha256` o en las
      notas del release.
- [ ] **B** Verificar el hash después de copiar el ZIP al medio de publicación
      (descarga, artefacto de CI o adjunto de GitHub).
- [ ] **B** Probar la instalación del ZIP en un WordPress limpio antes de
      etiquetar.
- [ ] **B** No versionar `dist-plugin/` ni `dist-wp/` en git.

## 6. Tag y GitHub Release — **B**

```bash
git tag -a v2.5.0 -m "Velocity Builder 2.5.0"
git push origin main
git push origin v2.5.0
```

- [ ] **B** El tag `v2.5.0` apunta al commit exacto que se empaquetó.
- [ ] **B** El workflow `release.yml` valida versión/tag/`Stable tag`, construye,
      genera SHA-256 y crea el GitHub Release al empujar el tag.
- [ ] **B** GitHub Release `v2.5.0` publicado (no draft), con:
      - ZIP `velocity-builder.zip`.
      - SHA-256.
      - Notas de release y presupuesto del build.
      - Aviso de la versión mínima de PHP/WordPress.
- [ ] **B** Verificar que el ZIP adjunto es idéntico al probado (hash).
- [ ] **A** Adjuntar el informe de Plugin Check y la matriz de pruebas.

```bash
git push origin v2.5.0
gh release view v2.5.0
```

No ejecutes `gh release create` si `release.yml` ya lo creó: fallará por release
duplicado. Si el workflow no está activo, crea el release manualmente con el ZIP,
el `.sha256` y `RELEASE-NOTES.md`.

## 7. Instalación limpia en staging — **B**

Matriz mínima: PHP 8.0 + WordPress 6.0, y PHP 8.3 + última versión estable de
WordPress. Si hay tiempo, añade PHP 8.2 + WordPress 6.9 (MCP/Abilities).

- [ ] **B** Instalar el ZIP en un WordPress limpio y activarlo.
- [ ] **B** Crear una página con Section/Container, texto, imagen y un formulario;
      publicar y ver el frontend.
- [ ] **B** Confirmar que el frontend **no carga React** ni el bundle del editor.
- [ ] **B** Abrir el editor, guardar, recargar y comprobar que el contenido y el
      CSS persisten.
- [ ] **B** Crear una plantilla de theme builder, un popup y un widget global;
      comprobar que se aplican y no aparecen en sitemap/REST público.
- [ ] **B** Probar el design system: color, tipografía, clase global y variable.
- [ ] **B** Probar un formulario con y sin reCAPTCHA; verificar retención y
      exportación/borrado DSAR.
- [ ] **B** Probar el cliente de licencias **sin tienda configurada**: debe
      funcionar, no llamar a ninguna API y no ofrecer actualizaciones.
- [ ] **B** Si 2.5 toca licencias, probar contra una tienda EDD staging:
      activación, comprobación, renovación, expiración, revocación y actualización.
- [ ] **A** Probar WooCommerce (tienda, producto, carrito, checkout) si está
      instalado.
- [ ] **A** Probar MCP en WordPress 6.9+ con Application Password y modo read-only.
- [ ] **B** Ejecutar los smoke tests de `tests/wp/` contra esta instalación.

## 8. Actualización 2.3 → 2.5 — **B**

Esta es la ruta de upgrade más larga que se soporta en 2.5.0. No la sustituyas
por una instalación limpia.

1. Crear un WordPress staging con **2.3.0**.
2. Crear contenido representativo:
   - página con Section/Container, imagen y formulario;
   - plantilla de theme builder (header/footer/single);
   - popup y widget global;
   - design system con clases y variables;
   - claves legacy `velocita_*` (opciones y post meta).
3. Guardar copia de la base de datos y de `uploads/`.
4. Anotar conteos: posts por CPT, filas de tablas, opciones `velocita_*`,
   post meta `_velocita_*`.
5. Actualizar a 2.5.0 con el ZIP (`wp plugin install ... --force --activate`).
6. Verificar:
   - [ ] **B** El sitio carga y el editor abre sin errores.
   - [ ] **B** El contenido, CSS, plantillas, popups y globales siguen ahí.
   - [ ] **B** Las claves legacy siguen leyéndose y escribiéndose.
   - [ ] **B** `wp velocity keys status` refleja el estado esperado; no se ejecuta
         una migración automática.
   - [ ] **B** `wp velocity index status` y `wp velocity css status` no muestran
         corrupción.
   - [ ] **B** Los formularios y envíos existentes siguen accesibles.
   - [ ] **B** No hay tablas, opciones ni meta duplicados o huérfanos.
   - [ ] **B** La licencia (si estaba configurada) conserva estado y clave
         enmascarada.
7. Repetir la misma ruta desde **2.4.0 → 2.5.0**.
8. **A** Repetir en multisite con dos sitios.

## 9. Desinstalación en un clon — **B**

Nunca pruebes el borrado en el staging que quieres conservar. Clona el sitio o
restaura una copia.

```bash
# 1. Auditoría sin borrar
wp eval-file tests/wp/uninstall.php --user=1 -- --dry-run

# 2. Desinstalación real en el clon
wp plugin deactivate velocity-builder
wp plugin uninstall velocity-builder
```

- [ ] **B** El `--dry-run` cuenta opciones, transients, post meta, posts, tablas,
      archivos y cron sin borrar nada.
- [ ] **B** Tras desinstalar, no quedan opciones `velocita_*`/`velocity_*`,
      `_transient_*` ni `_site_transient_*` del plugin.
- [ ] **B** No quedan CPT `velocita_layout`, `velocita_template`,
      `velocita_loop_item`, `velocita_global`, `velocita_popup` ni
      `velocita_component`, ni sus revisiones.
- [ ] **B** No quedan tablas `velocita_audit_log`, `velocita_ab_stats`,
      `velocita_form_submissions` ni `velocity_rate_limits`.
- [ ] **B** No quedan `uploads/velocita` ni `uploads/velocita-private`.
- [ ] **B** No quedan eventos cron del plugin.
- [ ] **B** El contenido de usuarios, páginas, entradas, medios y otros plugins
      sigue intacto.
- [ ] **A** Probar `VELOCITY_KEEP_DATA_ON_UNINSTALL=true` en otro clon y confirmar
      que conserva todo.
- [ ] **B** Repetir en multisite si se publica con soporte de red.

## 10. Smoke final y rollback — **B**

### 10.1 Smoke posterior a la instalación/upgrade

- [ ] Home, página con builder, entrada, archivo y 404.
- [ ] Header/footer del theme builder.
- [ ] Formulario: envío válido, error de validación, anti-spam y email.
- [ ] Búsqueda, sitemap y SEO (title, description, canonical, noindex).
- [ ] Admin móvil y escritorio; menús de Velocity.
- [ ] MCP (si aplica) y WP-CLI (`wp velocity ...`).
- [ ] Sin errores en `debug.log`, consola del navegador ni logs del servidor.

### 10.2 Ensayo de rollback

Antes de publicar, ensaya el rollback en staging:

1. Guarda el ZIP 2.4.0 (o 2.3.0) y un dump de la base de datos.
2. Instala 2.5.0 y comprueba el sitio.
3. Reinstala el ZIP anterior con `--force --activate`.
4. Restaura la base de datos solo si el rollback de código no basta.
5. Limpia cachés de objeto, opcache y CDN.
6. Verifica home, editor y formularios.

- [ ] **B** El rollback de código deja el sitio operativo en menos de 30 minutos.
- [ ] **B** El rollback no pierde contenido creado antes del upgrade.
- [ ] **B** Si se restauró la base de datos, el ZIP y el dump son de la misma
      versión.
- [ ] **B** El equipo sabe dónde están el ZIP anterior, el dump y el hash.

**Disparadores de rollback:** fatal error, pérdida/corrupción de datos, editor
inutilizable, checkout roto, fallo de seguridad, o más del 5 % de páginas con
errores en staging.

## 11. Comunicación y cierre — **A/O**

- [ ] **B** Actualizar el producto en la tienda EDD con el ZIP y la versión 2.5.0
      (si se vende por tienda propia).
- [ ] **B** Publicar las notas de release y el enlace de descarga.
- [ ] **A** Preparar macros de soporte para los cambios de 2.5.0.
- [ ] **A** Actualizar `docs/` y la documentación de usuario.
- [ ] **A** Avisar a clientes con licencia si hay cambios de comportamiento.
- [ ] **A** Abrir un issue de seguimiento con los WARN/excepciones del release.
- [ ] **B** Confirmar que el tag, el ZIP y el SHA-256 coinciden.

## 12. Resumen de bloqueantes

| Área | Bloqueante |
|---|---|
| Versión | Cabecera, constante, `package.json`, `Stable tag`, changelog |
| Build | `npm ci`, `build:wp`, `package:wp`, ZIP correcto |
| Tests | `npm test`, PHPCS, PHPStan, PHP lint 8.0–8.3, integración WP |
| Dependencias | `npm audit` producción, `composer validate`, `composer audit` |
| Plugin Check | Cero errores |
| Paquete | SHA-256, instalación limpia, sin archivos internos |
| Distribución | Tag `v2.5.0`, GitHub Release con ZIP y hash |
| Datos | Upgrade 2.3→2.5 y 2.4→2.5 sin pérdida |
| Limpieza | Uninstall en clon sin residuos ni daño colateral |
| Recuperación | Rollback ensayado y documentado |

## 13. Firma del release

| Rol | Nombre | Fecha | Firma/confirmación |
|---|---|---|---|
| Release owner | | | |
| QA | | | |
| Seguridad | | | |
| Producto | | | |

> Si algún bloqueante no se puede cumplir, **no se publica**. Se documenta la
> excepción, el riesgo aceptado y la fecha de corrección; no se rebaja el criterio
> sobre la marcha.
