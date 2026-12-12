=== Velocita Builder ===
Contributors: velocitacore
Tags: page builder, visual builder, ssr, wordpress
Requires at least: 6.0
Tested up to: 7.0
Requires PHP: 8.0
Stable tag: 1.10.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Constructor visual de pÃƒÂ¡ginas con editor React y frontend SSR en PHP.

== Description ==

Velocita Builder permite maquetar pÃƒÂ¡ginas en WordPress con un editor visual y
publicarlas sin cargar React en el frontend. El HTML se genera en PHP y el CSS
se cachea por pÃƒÂ¡gina.

Incluye:

* 86 widgets (estructura, texto, medios, dinÃƒÂ¡micos, formularios, tema, WooCommerce).
* Section y Container con Flexbox/Grid, fondos, divisores y responsive.
* Theme Builder (header, footer, single, archive, 404, shop, cart, checkout).
* Popups, formularios avanzados, loop grid y widgets de WooCommerce.
* Design system, clases globales, variables y plantillas reutilizables.
* Historial de cambios, revisiones de WordPress y autoguardado.

El editor solo se carga en `wp-admin`. El visitante no descarga JavaScript del
constructor.

== Installation ==

1. Sube `velocita-builder.zip` en Plugins > AÃƒÂ±adir nuevo > Subir plugin, o
   ejecuta `wp plugin install velocita-builder.zip --activate`.
2. Abre **Velocita Builder** en el menÃƒÂº de administraciÃƒÂ³n.
3. Crea o edita una pÃƒÂ¡gina y publica.

Requiere PHP 8.0 o superior. WooCommerce es opcional.

== Frequently Asked Questions ==

= Ã‚Â¿Carga React en el frontend? =

No. El frontend se renderiza en PHP; React solo se usa en el editor.

= Ã‚Â¿Puedo desactivar widgets? =

SÃƒÂ­. En **MÃƒÂ¡s Ã¢â€ â€™ Gestor de elementos** puedes activar/desactivar widgets por
sitio y ocultarlos por rol. Un widget desactivado en el sitio deja de imprimir
su HTML, pero el contenido guardado se conserva y se puede reactivar.

= Ã‚Â¿Puedo mover el design system entre sitios? =

SÃƒÂ­. En **Global Ã¢â€ â€™ Design kit** puedes exportar colores, tipografÃƒÂ­a, clases y
variables a un JSON con manifiesto, e importarlo con preview y estrategias
Mantener, Sobrescribir o Copia.

= Ã‚Â¿DÃƒÂ³nde se guarda el CSS? =

En `wp-content/uploads/velocita/css/`, con versionado por `filemtime`.

== Changelog ==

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

