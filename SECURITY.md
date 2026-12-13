# Seguridad de Velocity Builder

Este documento describe el alcance de seguridad del plugin, cómo reportar
problemas, las cabeceras recomendadas y la retención de datos personales.

## Alcance

Aplica al código de este repositorio: plugin de WordPress `velocity-builder`
(versión 2.0.0), su editor React en `src/`, los módulos PHP en `includes/` y
los assets de `assets/`.

Quedan fuera del alcance:

- WordPress core, el tema activo y otros plugins.
- El servidor web, la base de datos, el CDN o el proxy del sitio.
- Configuraciones de cliente (reglas WAF, backups, secretos de integraciones).
- Entornos de demostración o instalaciones sin HTTPS.

Si encuentras una vulnerabilidad en una dependencia de terceros, repórtala
también al proyecto correspondiente.

## Cómo reportar

No abras un issue público con detalles explotables. Usa el aviso privado de
seguridad del repositorio en GitHub (**Security → Report a vulnerability**).
Si no tienes acceso, escribe a **security@velocitybuilder.com** con:

- Versión del plugin y de WordPress/PHP.
- Descripción del impacto y pasos de reproducción.
- Prueba de concepto (capturas, peticiones o vídeo) si es posible.
- Si quieres que te acreditemos, indica cómo.

Acusaremos recibo en un plazo orientativo de 3 días laborables. Mantén la
confidencialidad hasta que publiquemos una corrección. No realices pruebas
contra sitios de terceros, no accedas a datos de otros usuarios y no ejecutes
ataques de denegación de servicio.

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

Para ejercer acceso, rectificación o supresión, usa la pantalla de envíos o
contacta con el responsable del sitio. El plugin no envía datos a servicios
externos salvo las integraciones que configures (reCAPTCHA, CRM, webhooks).
