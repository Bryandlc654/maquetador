# Velocita Builder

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
npm run package:wp   # compila y genera dist-plugin/velocita-builder.zip
```

El ZIP de `dist-plugin/` es el único artefacto instalable. No se versiona
ninguna copia del plugin.

### Tests

| Nivel | Comando | Requiere |
|---|---|---|
| Tipos + PHP unit + principios | `npm test` | Node + PHP |
| Integración WordPress | `wp eval-file tests/wp/smoke.php --user=<id>` | WP-CLI + staging |
| Widgets en WordPress | `wp eval-file tests/wp/widgets.php --user=<id>` | WP-CLI + staging |
| MCP | `wp eval-file tests/wp/mcp-server.php --user=<id>` + `tests/wp/mcp-security.php` | WP-CLI + staging |

Más detalle en [`tests/README.md`](tests/README.md).

## Medios

Las imagenes se guardan en la biblioteca de medios; el editor no persiste
`data:` base64. Si una instalacion heredada tiene imagenes embebidas:

```bash
wp velocita migrate-media --dry-run
wp velocita migrate-media
```

El comando las sube a medios, actualiza el JSON y regenera el CSS. El limite
de seguridad para data URI es 64 KB.

## Estructura

```
velocita-builder.php       Bootstrap del plugin (header + requires)
includes/                  Backend PHP por responsabilidad (core, editor, render, features)
src/                       Editor React/TypeScript
  components/              Canvas, Sidebar, inspector, previews
  store/                   Zustand (fuente única de estado)
  state/                   Tipos y helpers de estado
  core/                    Registry, comandos, clipboard
assets/                    JS vanilla de frontend
dist-wp/                   Build del editor (se versiona para el ZIP)
tests/                     PHP unit + integración WordPress
agents/                    Charter del equipo de trabajo por etapas
scripts/                   Verificación y empaquetado
```

## Despliegue

1. `npm run package:wp`.
2. Instalar `dist-plugin/velocita-builder.zip` desde WordPress o con
   `wp plugin install dist-plugin/velocita-builder.zip --force --activate`.
3. Verificar home, una página con Section/Container y la tienda (si WooCommerce).

## Kits de arranque

El lienzo vacío ofrece cuatro kits insertables en un clic: SaaS, Corporativo,
Blog y Tienda. Reemplazan la página vacía, se pueden deshacer con Ctrl+Z y no
publican nada. Funcionan en claro/oscuro, RTL y móvil.

## MCP

El plugin expone un servidor MCP propio en `POST /wp-json/velocita/v1/mcp`
(JSON-RPC 2.0, Streamable HTTP) con 15 tools para leer y editar documentos,
elementos, design system, previews y esquemas de los 93 widgets. Se activa en **Velocita > MCP**, usa
**Application Password (Basic) sobre HTTPS** —nunca cookies— y es **read-only
por defecto**; publicar exige además `allow_publish`.

```json
{
  "mcpServers": {
    "velocita-builder": {
      "type": "http",
      "url": "https://sitio.com/wp-json/velocita/v1/mcp",
      "headers": { "Authorization": "Basic <APP_PASSWORD_BASE64>" }
    }
  }
}
```

Requiere WordPress 6.9+ (Abilities API). Límites v1: solo POST, sin SSE ni
batch, sin OAuth propio, payload máximo 2 MB, rate limit 120 lecturas/30
escrituras por minuto, solo tipos de documento de Velocita, `html_block` /
`shortcode` requieren permiso `code` y las operaciones destructivas exigen
`confirm=true`.

## Documentación

- [`DOCUMENTACION.md`](DOCUMENTACION.md) — arquitectura, pipeline y referencias.
- [`PRINCIPIOS-DESARROLLO.md`](PRINCIPIOS-DESARROLLO.md) — reglas no negociables.
- [`CHECKLIST-PARIDAD-ELEMENTOR.txt`](CHECKLIST-PARIDAD-ELEMENTOR.txt) — estado funcional.
- [`agents/README.md`](agents/README.md) — equipo y etapas.

## Licencia

GPLv2 o posterior.
