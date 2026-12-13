=== Velocity Builder ===
Contributors: velocitycore
Tags: page builder, visual builder, ssr, wordpress
Requires at least: 6.0
Tested up to: 7.0
Requires PHP: 8.0
Stable tag: 2.4.0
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

Requiere PHP 8.0 o superior. WooCommerce es opcional.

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
siempre enmascarada. Opcionalmente puedes definir `VELOCITY_LICENSE_KEY` y, solo
en desarrollo, `VELOCITY_LICENSE_DEV_MODE`. La comprobacion automatica es diaria
y la respuesta se cachea 12 horas. Sin tienda configurada el plugin funciona
igual, pero no comprueba licencias ni recibe actualizaciones.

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

== Changelog ==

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




