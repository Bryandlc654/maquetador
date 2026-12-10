# Rediseño de la administración (wp-admin)

## Alcance
Solo presentación: markup semántico y CSS. Sin cambios de lógica, nonces, nombres de campo, IDs, endpoints ni datos. No se regeneró `dist-wp` ni se ejecutó build.

## Menú y chrome
- `includes/admin/dashboard.php`: hook tardío `admin_menu` (999) que reordena `$submenu['velocita-builder']` a Inicio, Formularios, Integraciones CRM, Ajustes del sitio, Roles y permisos, Breakpoints, MCP, Auditoría. Se elimina el submenú duplicado del editor; el enlace superior sigue operativo. Slugs y capacidades intactos.
- Filtro `admin_body_class` añade `velocita-admin-screen` solo en pantallas Velocita (incluida Ajustes → Velocita Forms).
- CSS oculta únicamente `.update-nag` dentro de esa clase; los avisos propios y `.notice-error` se conservan.

## Sistema visual (`assets/admin-ui.css`)
- Tipografía 13/12/11 y títulos 20/16/13; labels sentence case 11–12 px/600; ayudas 11 px con `--vb-slate-500` (#5b6b82, 5,4:1 sobre blanco).
- Escala 4/8/12/16/24, cards radio 14 con borde y sombra suave, cabecera de página con borde inferior e icono/título/descripción en cards.
- Componentes: `vb-form-grid` (2/3 columnas), `vb-switch` accesible con foco visible, `vb-badge` neutra/éxito/peligro/aviso/acento AA, `vb-toolbar`, `vb-code-block`, `vb-stat`, `vb-fieldset`, media y swatches.
- Controles de 36 px, radio 8, borde `--vb-border`, foco indigo visible; checkbox de tabla 24 px centrado.
- Tablas: cabecera sticky 10 px mayúsculas, filas 42–48 px, primera columna fija en Roles, scroll horizontal en móvil, badges de rol.
- Responsive 1280/960/782: grids a una columna, stats apiladas, paddings reducidos. Badges del hero con contraste propio.

## Pantallas
- **Ajustes del sitio**: seis cards (Identidad, Tipografía, Colores, Breakpoints, Código global/transiciones, Mantenimiento/Cookies) con grids y fieldsets. Se conservaron los 33 `name`, los `for/id` y los 27 IDs (13 nuevos solo para asociar labels). “Quitar” pasa a botón ghost.
- **Formularios/Envíos y Velocita Forms**: cards con icono, tabla envuelta y badges.
- **CRM**: tres cards (Email marketing, ActiveCampaign, reCAPTCHA) sustituyendo `form-table`.
- **Roles**: matriz con icono, tabla desplazable, badge por rol y checkbox 24 px.
- **Breakpoints**: tabla sin `form-table`, toolbar de acciones.
- **Auditoría**: toolbar de filtro integrada, contador en cabecera, tabla y paginación.
- **MCP**: seis cards con icono, switches reales, badges semánticos, tabla de 15 tools con Lectura/Escritura y prompt base64 copiable (textarea oscura). Lógica, nonces y endpoint intactos.

## Verificación
- `php -l` en los siete PHP tocados: sin errores.
- `lightningcss` parsea `admin-ui.css` (35.329 bytes).
- `npm test`: 82 tests PHP OK, 0 fallos; 46/46 comprobaciones.
- Sin cambios en `src/`, tests, `dist-wp`, PLAN/RELEASE/CHANGELOG.

## Riesgos
- `:has()` en cabeceras con icono requiere navegadores modernos (soportado por wp-admin actual); sin él, el header pierde el layout flex, no el contenido.
- El submenú duplicado del editor se elimina: se accede por el enlace superior y el resaltado del menú se mantiene.
- Los assets siguen encolados por hook suffix; una pantalla nueva debe añadirse a `velocita_builder_admin_ui_screen_hooks()`.
