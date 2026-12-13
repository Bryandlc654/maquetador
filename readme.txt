=== Velocity Builder ===
Contributors: velocitycore
Tags: page builder, visual builder, ssr, wordpress
Requires at least: 6.0
Tested up to: 7.0
Requires PHP: 8.0
Stable tag: 2.5.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Constructor visual de paginas con editor React y frontend SSR en PHP.

== Description ==

Velocity Builder permite maquetar paginas en WordPress con un editor visual y
publicarlas sin cargar React en el frontend. El HTML se genera en PHP y el CSS
se cachea por pagina.

Incluye:

* 93 widgets (estructura, texto, medios, dinamicos, formularios, tema, WooCommerce).
* Section y Container con Flexbox/Grid, fondos, divisores y responsive.
* Theme Builder (header, footer, single, archive, 404, shop, cart, checkout).
* Popups, formularios avanzados, loop grid y widgets de WooCommerce.
* Design system, clases globales, variables y plantillas reutilizables.
* Historial de cambios, revisiones de WordPress y autoguardado.
* Cliente de licencias y actualizaciones compatible con EDD Software Licensing,
  desactivado mientras no se configure una tienda.

El editor solo se carga en `wp-admin`. El visitante no descarga JavaScript del
constructor.

== Installation ==

1. Sube `velocity-builder.zip` en Plugins > Anadir nuevo > Subir plugin, o
   ejecuta `wp plugin install velocity-builder.zip --activate`.
2. Abre **Velocity Builder** en el menu de administracion.
3. Crea o edita una pagina y publica.

Requiere PHP 8.0 o superior. WooCommerce es opcional. La licencia y las
actualizaciones desde una tienda externa son opcionales: el plugin funciona sin
tienda configurada.

== Frequently Asked Questions ==

= Carga React en el frontend? =

No. El frontend se renderiza en PHP; React solo se usa en el editor.

= Puedo desactivar widgets? =

Si. En **Mas > Gestor de elementos** puedes activar/desactivar widgets por
sitio y ocultarlos por rol. Un widget desactivado en el sitio deja de imprimir
su HTML, pero el contenido guardado se conserva y se puede reactivar.

= Puedo mover el design system entre sitios? =

Si. En **Global > Design kit** puedes exportar colores, tipografia, clases y
variables a un JSON con manifiesto, e importarlo con preview y estrategias
Mantener, Sobrescribir o Copia.

= Donde se guarda el CSS? =

En `wp-content/uploads/velocita/css/`, con versionado por `filemtime`.

= Como se activan las licencias y las actualizaciones? =

El plugin no incluye credenciales ni una tienda por defecto. Define en
`wp-config.php`:

```
define( 'VELOCITY_LICENSE_STORE_URL', 'https://tu-tienda.example' );
define( 'VELOCITY_LICENSE_ITEM_ID', '123' );
define( 'VELOCITY_LICENSE_ITEM_NAME', 'Velocity Builder' );
```

Despues abre **Velocity > Licencia** y activa la clave. La clave se muestra
siempre enmascarada. Opcionalmente puedes definir `VELOCITY_LICENSE_KEY`,
`VELOCITY_LICENSE_RENEW_URL` (boton de renovacion; no anade la clave a la URL) y,
solo en desarrollo, `VELOCITY_LICENSE_DEV_MODE`. La comprobacion automatica es
diaria y la respuesta se cachea 12 horas. Sin tienda configurada el plugin funciona
igual, pero no comprueba licencias ni recibe actualizaciones. Vender con EDD
requiere una cuenta externa; el plugin no incluye tienda, precios, credenciales
ni claves, y la integracion debe verificarse antes de abrir ventas.

= Se conecta con servicios externos? =

No por defecto. Solo hay peticiones salientes si el administrador configura una
integracion: reCAPTCHA, Mailchimp, ConvertKit, ActiveCampaign, Brevo, webhooks,
una tienda EDD para licencias o un mapa/embed de terceros. El detalle esta en
la seccion External services.

= Donde reporto una vulnerabilidad? =

En el aviso privado de seguridad del repositorio en GitHub (Security > Report a
vulnerability). El correo de seguridad esta pendiente de configurar; no se
publica una direccion que no este atendida. No abras un issue publico con
detalles explotables.

= Puedo vender el plugin o usarlo en sitios de clientes? =

Si. El codigo es GPLv2 o posterior y puedes instalarlo en sitios de clientes.
La tienda de licencias solo gestiona actualizaciones y soporte; no restringe los
derechos GPL ni bloquea el funcionamiento del plugin.

= Que pasa al desinstalar el plugin? =

Se eliminan opciones, transients, post meta, los tipos de contenido propios con
sus revisiones, las tablas del plugin, los directorios `uploads/velocita*` y los
eventos cron, en todos los sitios de una red multisite. No se borra contenido de
usuarios ni de otros plugins.

Si quieres conservar los datos, define antes de desinstalar:

```
define( 'VELOCITY_KEEP_DATA_ON_UNINSTALL', true );
```

= Se pueden borrar los datos de otro plugin o de usuarios? =

No. La limpieza solo toca prefijos, tipos de contenido, tablas y directorios
propios de Velocity Builder.

== External services ==

Velocity Builder no envia datos a ningun servicio por defecto. Solo realiza
peticiones externas cuando el administrador configura una integracion. Si no se
configura, no se envia nada.

= Google reCAPTCHA v3 =

Se usa solo en formularios que tienen reCAPTCHA activado y las claves
configuradas. El navegador carga el script de Google y el sitio envia el token,
el secreto y la IP del visitante a Google para verificar el envio. Politicas:
https://policies.google.com/privacy y https://policies.google.com/terms

= Mailchimp =

Se usa solo si hay una API key y una lista configuradas. Envia el email, el
nombre y los apellidos del formulario a la API de Mailchimp. Politicas:
https://mailchimp.com/legal/privacy/ y https://mailchimp.com/legal/terms/

= ConvertKit =

Se usa solo si hay una API key y un formulario configurados. Envia el email y el
nombre a la API de ConvertKit. Politicas: https://convertkit.com/privacy y
https://convertkit.com/terms

= ActiveCampaign =

Se usa solo si hay una URL de cuenta, una API key y una lista configuradas.
Envia el email, el nombre y los apellidos a la cuenta de ActiveCampaign.
Politicas: https://www.activecampaign.com/privacy-policy/ y
https://www.activecampaign.com/terms/

= Brevo =

Se usa solo si hay una API key y una lista configuradas. Envia el email, el
nombre y los apellidos a la API de Brevo. Politicas:
https://www.brevo.com/legal/privacypolicy/ y
https://www.brevo.com/legal/termsofuse/

= Tienda de licencias EDD =

Se usa solo si se definen VELOCITY_LICENSE_STORE_URL y
VELOCITY_LICENSE_ITEM_ID en wp-config.php. Envia la URL del sitio, la clave de
licencia, el identificador y el nombre del producto, y el entorno, a la tienda
configurada. La tienda la opera quien configura las constantes (el vendedor del
plugin o el integrador); sus politicas de privacidad y terminos se aplican a esa
relacion. El plugin no incluye tienda, credenciales ni claves por defecto.

= Webhooks =

Se usan solo si el administrador define una URL de webhook en un formulario. Se
envian todos los campos del formulario a esa URL. Las politicas del destino son
responsabilidad de quien configura el webhook.

= Mapas y embeds de terceros =

El widget de mapa puede cargar un iframe de Google Maps, y el contenido puede
incluir iframes de YouTube, Vimeo u otros proveedores. En esos casos el
navegador del visitante carga contenido del proveedor y este recibe su IP y
datos tecnicos. Las politicas del proveedor se aplican a esa carga.

= Correo de formularios =

Los avisos y confirmaciones usan wp_mail() y el proveedor de correo configurado
en el sitio o el hosting. El plugin no envia esos datos a un CRM salvo que se
configure una integracion.

== Changelog ==

= 2.5.0 =
* App.tsx dividido en modulos de persistencia, import/export y acciones.
* Licencias EDD estandar con checksum, gracia y revocacion; release con SHA-256.
* Plugin Check bloqueante, auditorias y pruebas reales de upgrade/desinstalacion/multisite.
* Documentacion comercial, WordPress.org y plan de migracion 3.0.

= 2.4.0 =
* Licencias EDD, actualizaciones por licencia y desinstalacion completa.
* SSRF IPv4/IPv6, secretos enmascarados y confirmacion de formularios sin spam.
* Cola de integraciones, rate limit atomico, indice y CSS por lotes, A/B sin cache.
* Backup local por pagina, dialogos accesibles y CI con PHPCS/PHPStan/Plugin Check.

= 2.3.0 =
* Biblioteca de 13 secciones insertables con busqueda, filtros, vista previa y undo.
* Comandos wp velocity keys (status, plan, migrate, rollback, cleanup) con backup y copia dual.
* Sin migracion automatica: las claves velocita_* siguen funcionando.

= 2.2.0 =
* Render de widgets modular y kits WooCommerce (Tienda, Producto, Carrito, Checkout).
* Panel Velocity > Rendimiento con presupuestos de assets/CSS/JSON/base64.

= 2.1.0 =
* Editor paginado y plantillas/loops bajo demanda.
* Ingles real (.po/.mo/JSON) y base RTL.
* MCP v3 con validate-document (16 tools).
* Retencion A/B, exportacion/DSAR y Roles movil.
* Vitest, presupuesto, CI con WordPress y E2E wp-env.

= 2.0.0 =
* Rebranding completo a Velocity Builder: plugin, slug, textos, assets, admin y MCP.
* Alias compatibles para endpoint/tools MCP, admin antiguo y comando WP-CLI.
* Datos, metas, CPT y opciones conservan sus claves.

= 1.10.1 =
* Contraste AA del boton de envio de formularios; axe 0.
* QA de seguridad MCP/formularios y E2E 43/43.

= 1.10.0 =
* Imagenes en biblioteca de medios; se elimina el base64 y se migra el existente.
* Plantillas del theme builder privadas (sin REST, sitemap ni URL publica).
* Formularios: borrado, retencion, purga, paginacion y archivos privados.
* Guardado con deteccion de conflictos, nonces refrescables y toasts.
* CSS por lotes, WooCommerce opcional, CPT global corregido y admin movil.
* MCP schema v2 con contentSchema y requires; 15 tools.
* CI: lint PHP, tests WordPress (wp-env) y workflow E2E.

= 1.0.0 =
* Editor visual, Theme Builder, popups, formularios y WooCommerce.
* Frontend SSR sin React y CSS cacheado por pagina.
* Endurecimiento de guardado, redirects y permisos.





