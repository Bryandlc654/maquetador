=== Velocita Builder ===
Contributors: velocitacore
Tags: page builder, visual builder, ssr, wordpress
Requires at least: 6.0
Tested up to: 7.0
Requires PHP: 8.0
Stable tag: 1.6.2
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Constructor visual de páginas con editor React y frontend SSR en PHP.

== Description ==

Velocita Builder permite maquetar páginas en WordPress con un editor visual y
publicarlas sin cargar React en el frontend. El HTML se genera en PHP y el CSS
se cachea por página.

Incluye:

* 86 widgets (estructura, texto, medios, dinámicos, formularios, tema, WooCommerce).
* Section y Container con Flexbox/Grid, fondos, divisores y responsive.
* Theme Builder (header, footer, single, archive, 404, shop, cart, checkout).
* Popups, formularios avanzados, loop grid y widgets de WooCommerce.
* Design system, clases globales, variables y plantillas reutilizables.
* Historial de cambios, revisiones de WordPress y autoguardado.

El editor solo se carga en `wp-admin`. El visitante no descarga JavaScript del
constructor.

== Installation ==

1. Sube `velocita-builder.zip` en Plugins > Añadir nuevo > Subir plugin, o
   ejecuta `wp plugin install velocita-builder.zip --activate`.
2. Abre **Velocita Builder** en el menú de administración.
3. Crea o edita una página y publica.

Requiere PHP 8.0 o superior. WooCommerce es opcional.

== Frequently Asked Questions ==

= ¿Carga React en el frontend? =

No. El frontend se renderiza en PHP; React solo se usa en el editor.

= ¿Puedo desactivar widgets? =

Sí. En **Más → Gestor de elementos** puedes activar/desactivar widgets por
sitio y ocultarlos por rol. Un widget desactivado en el sitio deja de imprimir
su HTML, pero el contenido guardado se conserva y se puede reactivar.

= ¿Puedo mover el design system entre sitios? =

Sí. En **Global → Design kit** puedes exportar colores, tipografía, clases y
variables a un JSON con manifiesto, e importarlo con preview y estrategias
Mantener, Sobrescribir o Copia.

= ¿Dónde se guarda el CSS? =

En `wp-content/uploads/velocita/css/`, con versionado por `filemtime`.

== Changelog ==

= 1.0.0 =
* Editor visual, 81 widgets, Theme Builder, popups, formularios y WooCommerce.
* Frontend SSR sin React y CSS cacheado por página.
* Endurecimiento de guardado, redirects y permisos.
