# Seguridad de Velocity Builder

Este documento describe el alcance de seguridad del plugin, cómo reportar
problemas, las cabeceras recomendadas, la retención de datos y la limpieza al
desinstalar.

## Alcance

Aplica al código de este repositorio: plugin de WordPress `velocity-builder`
(versión 2.4.0), su editor React en `src/`, los módulos PHP en `includes/` y
los assets de `assets/`.

Quedan fuera del alcance:

- WordPress core, el tema activo y otros plugins.
- El servidor web, la base de datos, el CDN o el proxy del sitio.
- Configuraciones de cliente (reglas WAF, backups, secretos de integraciones).
- Entornos de demostración o instalaciones sin HTTPS.

Si encuentras una vulnerabilidad en una dependencia de terceros, repórtala
también al proyecto correspondiente.

## Cómo reportar

| Canal | Estado | Uso |
|---|---|---|
| **GitHub Security Advisory** (`Security → Report a vulnerability`) | **Activo; canal principal** | Vulnerabilidades con detalle explotable |
| Buzón `security@...` | **Pendiente de configurar y atender** | No lo publiques ni lo uses todavía |
| Issues públicos | No usar para vulnerabilidades | Solo dudas no sensibles |

El canal principal es el **aviso privado de seguridad del repositorio en
GitHub**. No abras un issue público con detalles explotables.

El correo de seguridad del proyecto está **pendiente**. No se publica una
dirección que no esté atendida, y no se promete un SLA por un buzón que aún no
existe. Mientras siga pendiente, GitHub Security Advisory es el único canal
formal. Si el aviso privado de GitHub no está disponible en tu copia, contacta
con el mantenedor por el canal privado que indique el propio repositorio.

Incluye:

- Versión del plugin y de WordPress/PHP.
- Descripción del impacto y pasos de reproducción.
- Prueba de concepto (capturas, peticiones o vídeo) si es posible.
- Si quieres que te acreditemos, indica cómo.

Acusaremos recibo en un plazo orientativo de 3 días laborables. Mantén la
confidencialidad hasta que publiquemos una corrección. No realices pruebas
contra sitios de terceros, no accedas a datos de otros usuarios y no ejecutes
ataques de denegación de servicio.

## Secretos y licencias

Velocity Builder **no incluye credenciales, claves ni URLs de tienda reales**.
La configuración de licencias vive en `wp-config.php`:

```php
define( 'VELOCITY_LICENSE_STORE_URL', 'https://tu-tienda.example' );
define( 'VELOCITY_LICENSE_ITEM_ID', '123' );
define( 'VELOCITY_LICENSE_ITEM_NAME', 'Velocity Builder' );
// Opcional: prioridad sobre la clave guardada en la opción.
define( 'VELOCITY_LICENSE_KEY', 'tu-clave' );
// Opcional: botón de renovación; URL estática sin clave por cliente.
define( 'VELOCITY_LICENSE_RENEW_URL', 'https://tu-tienda.example/cuenta' );
// Solo desarrollo/staging.
define( 'VELOCITY_LICENSE_DEV_MODE', true );
```

La tienda **no está configurada en este repositorio** y su operación requiere una
cuenta externa de EDD con Software Licensing. La guía de producto, precios,
pruebas, reembolsos y checklist legal está en
[`docs/COMMERCIAL-SETUP.md`](docs/COMMERCIAL-SETUP.md). Ese documento también
recoge un bloqueante conocido: a fecha de este documento, el cliente de 2.5 usa
un contrato de endpoints distinto del estándar de EDD y debe corregirse o
adaptarse antes de vender.

Buenas prácticas:

- La clave de licencia **no es un secreto de API**, pero tampoco debe
  publicarse. El admin la muestra siempre enmascarada y no se escribe en logs,
  HTML ni URLs.
- No guardes la clave en el repositorio ni en capturas. Si se filtra, desactiva
  la licencia y solicita una nueva a la tienda.
- Usa HTTPS en la tienda de licencias. `VELOCITY_LICENSE_DEV_MODE` desactiva esa
  exigencia y solo debe estar activo en local/staging.
- Las claves de integraciones (reCAPTCHA, CRM, webhooks) se guardan en opciones
  del sitio; limítalas a administradores y no las incluyas en exportaciones.
- Rota las Application Passwords de MCP cuando cambies de cliente o de equipo.

## Servicios externos

El plugin **no envía datos por defecto**. Las peticiones salientes solo existen
si el administrador configura la integración correspondiente:

| Servicio | Datos que salen | Cuándo | Políticas |
|---|---|---|---|
| Google reCAPTCHA v3 | Token, secreto e IP del visitante | Formulario con reCAPTCHA y claves | [Privacidad](https://policies.google.com/privacy) · [Términos](https://policies.google.com/terms) |
| Mailchimp | Email, nombre y apellidos | Lista y API key configuradas | [Privacidad](https://mailchimp.com/legal/privacy/) · [Términos](https://mailchimp.com/legal/terms/) |
| ConvertKit | Email y nombre | Formulario y API key | [Privacidad](https://convertkit.com/privacy) · [Términos](https://convertkit.com/terms) |
| ActiveCampaign | Email, nombre y apellidos | API URL, key y lista | [Privacidad](https://www.activecampaign.com/privacy-policy/) · [Términos](https://www.activecampaign.com/terms/) |
| Brevo | Email, nombre y apellidos | API key y lista | [Privacidad](https://www.brevo.com/legal/privacypolicy/) · [Términos](https://www.brevo.com/legal/termsofuse/) |
| Tienda EDD | URL del sitio, clave, item ID/nombre, entorno | Constantes de licencia definidas | Políticas de la tienda configurada |
| Webhook | Todos los campos del formulario | URL de webhook configurada | Políticas del destino |
| Google Maps / embeds | Dirección/consulta e IP; el iframe lo carga el navegador | Widget de mapa o embed insertado | [Privacidad](https://policies.google.com/privacy) · [Términos](https://policies.google.com/terms) |

El listado completo, con el detalle de qué se envía y cuándo, está en
[`readme.txt`](readme.txt) (`== External services ==`) y en
[`docs/WORDPRESS-ORG.md`](docs/WORDPRESS-ORG.md).
El correo de formularios usa `wp_mail()` y el proveedor de correo del sitio; el
plugin no envía nada a un CRM salvo que se configure.

## Cabeceras y CSP recomendadas

Velocity Builder no impone cabeceras de seguridad: configúralas en el servidor
web, el proxy o el CDN. Recomendaciones:

```http
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: SAMEORIGIN
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Para `Content-Security-Policy`, empieza en modo solo informe para detectar
recursos del tema y del builder:

```http
Content-Security-Policy-Report-Only: default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' https://www.google.com https://www.gstatic.com; frame-src 'self' https://www.google.com; connect-src 'self'; report-uri /csp-report
```

Notas:

- El editor y el frontend generan estilos inline; por eso `style-src` incluye
  `'unsafe-inline'`. Si necesitas una CSP estricta, migra a nonces/hashes y
  valida el editor y los widgets antes de pasar a modo bloqueo.
- reCAPTCHA v3 requiere `https://www.google.com` y `https://www.gstatic.com`.
  Ajusta `connect-src` si usas CRM, webhooks o analítica de terceros.
- No apliques `X-Frame-Options: DENY` al panel de administración si usas
  previsualizaciones que necesitan iframes del propio sitio; usa `SAMEORIGIN`.
- Fuerza HTTPS en `wp-config.php` (`FORCE_SSL_ADMIN`) y en el servidor.

## MCP y Application Passwords

El servidor MCP expone `rest_url( 'velocity/v1/mcp' )` y se autentica con
Application Passwords (Basic Auth) o la sesión de WordPress. Buenas prácticas:

- Activa MCP solo si lo usas y mantenlo en **solo lectura** salvo necesidad
  puntual; `velocita_mcp_allow_publish` debe quedar desactivado por defecto.
- Exige HTTPS: las Application Passwords viajan en cada petición Basic Auth.
- Crea una Application Password exclusiva para MCP, con el rol mínimo
  necesario, y revócala cuando cambies de cliente o de equipo.
- No pegues la contraseña en tickets, capturas, prompts compartidos ni en el
  frontend. Rótala si sospechas una filtración (Usuarios → Perfil →
  Application Passwords, o el panel MCP del plugin).
- Restringe el acceso a `/wp-json/velocity/v1/mcp` por IP, WAF o Basic Auth
  adicional si el sitio es público.
- Revisa el log de auditoría del plugin para detectar llamadas inesperadas.

## Retención de datos

- **Envíos de formularios:** se purgan a diario por antigüedad (365 días por
  defecto). Ajusta con la opción `velocita_forms_retention_days` o el filtro
  `velocita_forms_retention_days` (1–3650 días).
- **Archivos de formularios:** se guardan en `uploads/velocita-private/` con
  acceso directo bloqueado y solo se descargan desde el admin con permiso y
  nonce. Las exportaciones CSV son respuestas privadas del admin; no se crean
  archivos públicos.
- **Derechos del interesado (DSAR):** la pantalla de envíos permite exportar y
  borrar por email. El borrado elimina filas y archivos privados; no toca
  archivos públicos antiguos ni datos de otras personas.
- **Métricas A/B:** se guardan por experimento en
  `{prefijo}velocita_ab_stats`. Una limpieza diaria borra las métricas de
  experimentos que ya no existen (página borrada, en papelera o sin
  configuración); nunca borra las de experimentos activos o pausados.
- **Cookies A/B:** `vb_ab_*` y `vb_ab_conv_*` duran 30 días y solo se crean con
  consentimiento de analítica cuando el banner está activo.
- **Log de auditoría:** 90 días por defecto (`velocita_audit_retention_days`).
- **Licencia:** la opción `velocity_license` guarda la clave, estado, expiración,
  fecha de activación, última comprobación y, si la tienda lo devuelve, el email
  del cliente. No se envía a terceros; solo se consulta la tienda configurada.

Para ejercer acceso, rectificación o supresión, usa la pantalla de envíos o
contacta con el responsable del sitio. El plugin no envía datos a servicios
externos salvo las integraciones que configures (reCAPTCHA, CRM, webhooks) y la
tienda de licencias que definas.

## Desinstalación y conservación de datos

`uninstall.php` limpia por defecto **todos** los datos del plugin, en todos los
sitios de una red multisite:

- Opciones y transients `velocita_*` y `velocity_*` (incluidos
  `_transient_*` y `_site_transient_*`).
- Post meta `_velocita_*` y `_velocity_*`.
- Posts de los CPT `velocita_layout`, `velocita_template`,
  `velocita_loop_item`, `velocita_global`, `velocita_popup` y
  `velocita_component`, con sus revisiones.
- Tablas `velocita_audit_log`, `velocita_ab_stats`,
  `velocita_form_submissions` y `velocity_rate_limits`.
- Directorios `uploads/velocita` y `uploads/velocita-private` (borrado
  recursivo sin seguir enlaces simbólicos).
- Eventos cron propios.

No se borra contenido de usuarios, páginas, entradas, medios ni opciones de
otros plugins.

Si necesitas conservar los datos (por ejemplo, para reinstalar o migrar),
define antes de desinstalar:

```php
define( 'VELOCITY_KEEP_DATA_ON_UNINSTALL', true );
```

La rutina admite un modo de simulación (`--dry-run`) que cuenta lo que se
borraría sin tocar nada. Úsalo para auditar una instalación antes de
desinstalar.

## Copias de seguridad

Antes de actualizar, desinstalar o ejecutar una migración de claves:

1. Copia la base de datos completa (o al menos `wp_options`, `wp_postmeta`,
   `wp_posts` y las tablas `velocita_*`).
2. Copia `wp-content/uploads/velocita` y `wp-content/uploads/velocita-private`.
3. Guarda una exportación del design system y de las plantillas que necesites.
4. Verifica la restauración en un entorno de staging.

Las actualizaciones descargan el paquete desde la tienda de licencias
configurada. Mantén HTTPS, revisa los avisos del actualizador y no instales
paquetes de origen desconocido.
