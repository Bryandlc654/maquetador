# Informe PO — Etapa 2

**Decisión:** Etapa 2 cierra P1-16/17 y el núcleo de P1-18 sin reconstruir; P1-19 condicional. 13–19 d-persona sin D.

| Orden | Bloque | Talla |
|---|---|---|
| 1 | B Landing | S 2–3 d |
| 2 | A Element Manager | M 4–6 d |
| 3 | C Design kit | L 7–10 d |
| 4 | D 5 widgets | M 5–7 |

B y A paralelizan tras congelar datos; C empieza al cerrar B (backend puede solaparse con A); D exige A.

## B. Landing pages (P1-16)

**Problema:** Page Settings existe sin evidencia de landing limpia; usuario: maquetador.
**Historia:** Como maquetador quiero una landing sin cabecera/pie, a ancho completo o con título oculto, para que se vea como la armé.
**AC:** **Canvas** sin header/footer/sidebar, con `wp_head`/`wp_footer`, sin scroll horizontal a 360/768/1440; **ancho completo** mantiene cabecera/pie y quita boxed, solo con `full_width`; **título** oculto en tema y Theme Builder sin tocar encabezados, reversible; **persistencia** tras guardar/recargar, body class correcta, slug/estado intactos; **vacío** página nueva usa tema y título, template ausente cae al tema sin fatal; **permisos** sin `edit_post` el servidor rechaza y el control queda deshabilitado; **error** visible, nunca “Guardado”.
**Fuera:** plantillas nuevas, rediseño de Page Settings, layout por breakpoint.
**Deps:** `PageSettingsModal`, `pagesStore`, `ajax-pages.php`, `theme-builder.php`, templates, guardado E1.
**Métrica:** 5 páginas (home, campaña, precios, gracias, 404) sin cromo ni regresión.

## A. Element Manager (P1-17)

**Problema:** 81 widgets saturan la paleta; la agencia necesita catálogo por cliente/rol.
**Historia:** Como admin quiero activar/desactivar widgets y categorías por sitio y rol, para mostrar solo lo que ese equipo usa.
**AC:** **sitio** categorías/widgets persistentes en otra sesión; **paleta** desactivado fuera de paleta, búsqueda y Finder, servidor rechaza API/URL; **instancias** “Widget desactivado”, JSON intacto y reversible; **frontend** sin HTML/CSS/JS, página 200; **rol** oculto no lo ve, pero el contenido publicado sigue; **vacío** mensaje y enlace al manager; **permisos** manager con `manage_options`/`design`, sin permiso 403, error con rollback; **uso** aviso con conteo.
**Fuera:** reglas por página/usuario, marketplace, permisos por widget.
**Deps:** `ComponentRegistry`, `WidgetsPanel`, Finder, `app.php`, `widgets.php`/`frontend.php`, `permissions.php`.
**Métrica:** encontrar widget <5 s; 0 desactivados en paleta; 0 warnings PHP.

## C. Design kit (P1-18)

**Problema:** El import actual reemplaza design system/clases/variables sin avisar; la agencia pierde el destino.
**Historia:** Como agencia quiero exportar el design system y importarlo eligiendo qué copiar y cómo resolver conflictos, para replicar la marca sin destruir el destino.
**Alcance:** JSON `velocita-design-kit` v1 con tokens, clases y variables; páginas/plantillas/componentes usan el kit actual.
**AC:** **export** manifiesto, versión, origen, conteos y hash, reexportación estable; **preview** nuevo/cambiado/igual, nada se escribe hasta “Aplicar”; **conflicto** Mantener/Sobrescribir/Copia (`-copy-2`) remapeando `var(--vb-*)` y clases, sin IDs duplicados; **error** JSON inválido, esquema o tamaño, cero escrituras, fallo parcial con rollback; **vacío** “nada que importar”, todo igual con Aplicar off; **permisos** export `export`, import `import`+`design`, sin `design` no escribe y lo explica; **CSS** regenerado, `:root`/clases una vez, páginas 200.
**Fuera:** fuentes/iconos binarios, páginas/plantillas/componentes aquí, merge automático, multisite.
**Deps:** stores tema/clases/variables, PHP de design system, `ajax-design.php`, `ajax-templates.php`, `permissions.php`, CSS regen.
**Métrica:** A→B con hash CSS idéntico; 0 sobrescrituras silenciosas; 50 clases + 30 variables <3 s; ≥90 % sin edición.

## D. 5 widgets (condicional)

Solo si B–C cierran antes del corte: **Icon List, Image Box, Animated Headline, Table of Contents y Shortcode** (este solo con `code`). Sin librerías ni medios; registro JS/PHP, render, responsive y paridad.

## Secundarias

- **A11y mínima** (alt, foco, labels, contraste): Etapa 3 posee la auditoría; aquí solo criterio.
- **SEO** (meta, canonical, Yoast/Rank Math): Etapa 3; depende de Page Settings y del plugin.
- **Cookies** (banner, categorías, bloqueo): Etapa 3; arquitectura legal.

## No haremos

Reconstruir landing/Page Settings; reglas por página/usuario; marketplace; fuentes/iconos en kit; merge sin preview; multisite/RTL; dark mode; A/B; A11y completa; SEO; CMP; IA.

## Supuestos

Etapa 1 merged (si no, B se bloquea). `type` es ID estable en ambos registros. WP de pruebas con backup, sin multisite; kit ≤5 MB; admins con acceso total; contenido desactivado se preserva.

## Preguntas (bloquean A y C)

1. **Widget desactivado ya usado:** ¿suprimir HTML en frontend o solo ocultar de paleta? Recomiendo suprimir tras confirmación; en rol, solo ocultar.
2. **¿Kit con fuentes/iconos?** Recomiendo no: JSON de tokens/clases/variables; binarios en ZIP, Etapa 3.
