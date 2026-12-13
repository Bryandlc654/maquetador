# Velocity Builder

Page builder para WordPress con editor React y **frontend 100% SSR en PHP**.
El bundle del editor solo se carga en `wp-admin`; las visitas públicas no
descargan React.

## Requisitos

- WordPress 6.x+ (probado en 7.x), PHP 8.0+.
- Node.js 20+ para compilar el editor.
- WooCommerce opcional para los widgets de tienda.

## Desarrollo

```bash
npm install
npm run build:wp     # compila el editor en dist-wp/
npm test             # tsc + tests PHP + reglas del proyecto
npm run package:wp   # compila y genera dist-plugin/velocity-builder.zip
```

El ZIP de `dist-plugin/` es el único artefacto instalable. No se versiona
ninguna copia del plugin. `dist-wp/` no se versiona: tras clonar ejecuta `npm ci && npm run build:wp`.

### Tests

| Nivel | Comando | Requiere |
|---|---|---|
| Tipos + PHP unit + principios | `npm test` | Node + PHP |
| Integración WordPress | `wp eval-file tests/wp/smoke.php --user=<id>` | WP-CLI + staging |
| Widgets en WordPress | `wp eval-file tests/wp/widgets.php --user=<id>` | WP-CLI + staging |
| MCP | `wp eval-file tests/wp/mcp-server.php --user=<id>` + `tests/wp/mcp-security.php` | WP-CLI + staging |
| Licencias | `wp eval-file tests/wp/licensing.php --user=<id>` | WP-CLI + staging |
| Desinstalación (dry-run) | `wp eval-file tests/wp/uninstall.php --user=<id> -- --dry-run` | WP-CLI + staging |
| i18n + RTL | `wp eval-file tests/wp/i18n.php --user=<id>` | WP-CLI + staging |

Más detalle en [`tests/README.md`](tests/README.md).

## Medios

Las imagenes se guardan en la biblioteca de medios; el editor no persiste
`data:` base64. Si una instalacion heredada tiene imagenes embebidas:

```bash
wp velocity migrate-media --dry-run
wp velocity migrate-media
```

El comando las sube a medios, actualiza el JSON y regenera el CSS. El limite
de seguridad para data URI es 64 KB.

## Estructura

```
velocity-builder.php       Bootstrap del plugin (header + requires)
includes/                  Backend PHP por responsabilidad (core, editor, render, features)
src/                       Editor React/TypeScript
  components/              Canvas, Sidebar, inspector, previews
  store/                   Zustand (fuente única de estado)
  state/                   Tipos y helpers de estado
  core/                    Registry, comandos, clipboard
assets/                    JS vanilla de frontend
dist-wp/                   Build del editor (se compila; no se versiona)
tests/                     PHP unit + integración WordPress
agents/                    Charter del equipo de trabajo por etapas
scripts/                   Verificación y empaquetado
```

## Idiomas (i18n) y RTL

El idioma de origen es el español. Se incluye inglés (`en_US`) generado de
forma automática y revisable, además de la infraestructura RTL (sin traducción
al árabe). Si falta una traducción se muestra el texto original.

```bash
npm run i18n:pot                       # regenera languages/velocity-builder.pot
node scripts/translate-en.mjs          # traduce lo pendiente y genera .po/.mo/.json
node scripts/translate-en.mjs --force  # retraduce todo
node scripts/i18n-mo.mjs               # compila .po -> .mo sin gettext/msgfmt
node scripts/i18n-mo.mjs --verify languages/velocity-builder-en_US.mo
wp eval-file tests/wp/i18n.php --user=<id>   # valida en_US y RTL en WordPress
```

`translate-en.mjs` es una ayuda manual (no se ejecuta en CI): usa el endpoint
público de Google Translate sin claves, reutiliza las correcciones del `.po`
existente y deja el original si una traducción no conserva `%s`, `%d`,
`{name}`, `{email}`, `{site}` o las etiquetas HTML. La traducción es automática
y debe revisarse antes de publicar. Detalles en
[`DOCUMENTACION.md`](DOCUMENTACION.md#25-internacionalizacion-i18n-y-rtl) y
[`languages/README.md`](languages/README.md).

## Despliegue

1. `npm run package:wp`.
2. Instalar `dist-plugin/velocity-builder.zip` desde WordPress o con
   `wp plugin install dist-plugin/velocity-builder.zip --force --activate`.
3. Verificar home, una página con Section/Container y la tienda (si WooCommerce).

Checklist completo de build, pruebas, tag, staging y rollback en
[`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md).

## Kits de arranque

El lienzo vacío ofrece cuatro kits insertables en un clic: SaaS, Corporativo,
Blog y Tienda. Reemplazan la página vacía, se pueden deshacer con Ctrl+Z y no
publican nada. Funcionan en claro/oscuro, RTL y móvil.

## Biblioteca de secciones

El botón **Explorar biblioteca de secciones** del lienzo vacío (y **Global >
Biblioteca de secciones**) abre 13 secciones insertables: heros, características,
precios, testimonios, CTA, contacto, FAQ, métricas, newsletter y pie. Tienen
búsqueda, filtros por categoría y vista previa. Se insertan al final de la página
como copia con IDs nuevos; Ctrl+Z lo revierte y no se publica nada.

## Rendimiento

**Velocity > Rendimiento** mide CSS generado, JSON del editor, imágenes
base64 y assets, con presupuestos PASS/WARN/FAIL.

## Compatibilidad de claves

Las claves `velocita_*` siguen siendo las que el plugin lee y escribe. La
migración a `velocity_*` es explícita y reversible:

```bash
wp velocity keys status
wp velocity keys plan
wp velocity keys migrate --dry-run
wp velocity keys migrate
wp velocity keys rollback
```

`migrate` copia opciones y post meta a las claves nuevas, mantiene las antiguas,
activa la copia dual y guarda un backup JSON en
`uploads/velocita-private/backups/`. No toca CPT ni tablas: solo las informa.
Requiere PHP 8.0+ y WP-CLI; no se ejecuta al activar ni al actualizar. El plan
para migrar CPT, tablas y el resto de identificadores en 3.0 está en
[`docs/MIGRATION-3.0.md`](docs/MIGRATION-3.0.md).

## MCP

El plugin expone un servidor MCP propio en `POST /wp-json/velocity/v1/mcp`
(JSON-RPC 2.0, Streamable HTTP) con 16 tools para leer y editar documentos,
elementos, design system, previews y esquemas de los 93 widgets. Se activa en **Velocity > MCP**, usa
**Application Password (Basic) sobre HTTPS** —nunca cookies— y es **read-only
por defecto**; publicar exige además `allow_publish`.

```json
{
  "mcpServers": {
    "velocity-builder": {
      "type": "http",
      "url": "https://sitio.com/wp-json/velocity/v1/mcp",
      "headers": { "Authorization": "Basic <APP_PASSWORD_BASE64>" }
    }
  }
}
```

Requiere WordPress 6.9+ (Abilities API). Límites v1: solo POST, sin SSE ni
batch, sin OAuth propio, payload máximo 2 MB, rate limit 120 lecturas/30
escrituras por minuto, solo tipos de documento de Velocity, `html_block` /
`shortcode` requieren permiso `code` y las operaciones destructivas exigen
`confirm=true`.

## Licencia y actualizaciones

El plugin es GPLv2 o posterior. El cliente de licencias sirve para recibir
actualizaciones desde una tienda compatible con **EDD Software Licensing**; no
incluye credenciales ni apunta a ninguna tienda real por defecto.

> **Estado comercial:** este repositorio no incluye tienda, precios, claves ni
> credenciales. Vender con EDD requiere una cuenta externa y verificar antes la
> integración: a fecha de este documento, el cliente de 2.5 usa un contrato de
> endpoints distinto del estándar de EDD. Consulta
> [`docs/COMMERCIAL-SETUP.md`](docs/COMMERCIAL-SETUP.md) antes de abrir ventas.

Configura en `wp-config.php`:

```php
define( 'VELOCITY_LICENSE_STORE_URL', 'https://tu-tienda.example' );
define( 'VELOCITY_LICENSE_ITEM_ID', '123' );
define( 'VELOCITY_LICENSE_ITEM_NAME', 'Velocity Builder' );
// Opcional: tiene prioridad sobre la clave guardada en la opción.
define( 'VELOCITY_LICENSE_KEY', 'tu-clave' );
// Opcional: botón "Renovar licencia"; URL estática, sin clave por cliente.
define( 'VELOCITY_LICENSE_RENEW_URL', 'https://tu-tienda.example/cuenta' );
// Solo desarrollo/staging: permite una tienda sin HTTPS.
define( 'VELOCITY_LICENSE_DEV_MODE', true );
```

Sin `VELOCITY_LICENSE_STORE_URL` el plugin queda en modo **no configurado**:
funciona con normalidad, no llama a ninguna API y no recibe actualizaciones
automáticas. La operación completa de la tienda (producto, precios, licencias,
pruebas, reembolsos y checklist legal) está en
[`docs/COMMERCIAL-SETUP.md`](docs/COMMERCIAL-SETUP.md).

La pantalla **Velocity > Licencia** permite activar, desactivar y comprobar la
licencia. La clave se guarda en la opción `velocity_license`, se muestra siempre
enmascarada y nunca se escribe en logs. Las actualizaciones se consultan como
máximo una vez al día por cron (`velocity_license_daily_check`) y la respuesta
se cachea 12 horas; el admin no llama a la tienda en cada carga. Sin licencia
activa no se inyectan actualizaciones ni se habilita `auto_update_plugin`.

## Servicios externos

Velocity Builder **no envía datos a ningún servicio por defecto**. Solo hay
peticiones salientes cuando el administrador configura una integración:

- **Google reCAPTCHA v3** en formularios (token, secreto e IP del visitante).
- **Mailchimp, ConvertKit, ActiveCampaign o Brevo** para altas de email marketing
  (email y nombre).
- **Tienda EDD** para licencias y actualizaciones (URL del sitio, clave e
  identificador del producto).
- **Webhooks** definidos por el administrador (todos los campos del formulario).
- **Google Maps y embeds** de YouTube/Vimeo insertados en el contenido (el
  navegador carga el iframe del proveedor).

El detalle de qué se envía, cuándo y los enlaces legales está en
[`readme.txt`](readme.txt) y en [`SECURITY.md`](SECURITY.md#servicios-externos).

## Seguridad

El canal principal para vulnerabilidades es el **aviso privado de GitHub**
(`Security > Report a vulnerability`). El buzón de correo de seguridad está
**pendiente de configurar**; no se publica una dirección sin atender. Consulta
[`SECURITY.md`](SECURITY.md).

## Desinstalación

Al desinstalar desde WordPress se eliminan opciones, transients, post meta, los
CPT del plugin (con revisiones), sus tablas, los directorios
`uploads/velocita*` y los eventos cron propios, en todos los sitios de una red
multisite. No se toca contenido de usuarios ni de otros plugins.

Para conservar los datos antes de reinstalar o migrar:

```php
define( 'VELOCITY_KEEP_DATA_ON_UNINSTALL', true );
```

Puedes auditar el alcance sin borrar nada:

```bash
wp eval-file tests/wp/uninstall.php --user=<id> -- --dry-run
```

Más detalle en [`SECURITY.md`](SECURITY.md) y en el inventario de hooks
[`docs/HOOKS.md`](docs/HOOKS.md).

## Documentación

- [`DOCUMENTACION.md`](DOCUMENTACION.md) — arquitectura, pipeline y referencias.
- [`PRINCIPIOS-DESARROLLO.md`](PRINCIPIOS-DESARROLLO.md) — reglas no negociables.
- [`docs/HOOKS.md`](docs/HOOKS.md) — API pública de hooks (2.4).
- [`docs/COMMERCIAL-SETUP.md`](docs/COMMERCIAL-SETUP.md) — venta, licencias EDD, precios y checklist legal.
- [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md) — release 2.5.0, build, pruebas, tag y rollback.
- [`docs/MIGRATION-3.0.md`](docs/MIGRATION-3.0.md) — plan de migración de identificadores internos.
- [`docs/WORDPRESS-ORG.md`](docs/WORDPRESS-ORG.md) — requisitos y diferencias de WordPress.org.
- [`CHECKLIST-PARIDAD.md`](CHECKLIST-PARIDAD.md) — estado funcional.
- [`SECURITY.md`](SECURITY.md) — reporte, retención, desinstalación y backups.
- [`agents/README.md`](agents/README.md) — equipo y etapas.

## Licencia

GPLv2 o posterior.
