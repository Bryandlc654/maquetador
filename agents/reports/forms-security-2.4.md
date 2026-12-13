# Formularios: seguridad, integraciones y rate limiting (2.4)

Sin commit ni despliegue. Solo archivos asignados.

## SSRF real e IPv6 (`core/security.php`)
`velocita_builder_validate_external_url()` exige http/https, host no vacío, rechaza credenciales embebidas, `localhost`, `*.local/.internal/.lan/.home.arpa` y metadatos, resuelve A y AAAA (`dns_get_record`, fallback `gethostbynamel`) y rechaza si **cualquier** IP es privada, loopback, link-local, CGNAT, reservada o multicast: `::1`, `fe80::/10`, `fc00::/7`, IPv4-mapped. Sin resolución ⇒ rechazo. Filtro `velocita_builder_resolved_host_ips` para tests/resolvers propios.

`safe_remote_post/get()` validan la URL y llaman a `wp_safe_remote_post/get` con `reject_unsafe_urls`, `redirection=0`, `timeout`≤15 (respeta menor) y `limit_response_size` 1 MB; URL inválida ⇒ `WP_Error('velocity_unsafe_url')`. `forms.php` ya no usa `wp_remote_*` (reCAPTCHA + integraciones). ActiveCampaign exige HTTPS salvo `VELOCITY_LICENSE_DEV_MODE` o `WP_DEBUG` local.

## Email de confirmación
Desactivado por defecto: exige `formConfirmation.enabled === true`, `$captcha_ok` (reCAPTCHA configurado y verificado en ese envío) y email válido. Filtro `velocita_form_confirmation_enabled`; kill switch con opción `velocita_form_confirmation_enabled='0'` o constante `VELOCITY_FORM_CONFIRMATION_ENABLED=false`.

**Contrato para `src` (no tocado):** inicializar `formConfirmation.enabled=false` (hoy `App.tsx` pone `true` y el panel usa `!== false`) y retirar `{name}` de la UI. En PHP solo se sustituyen `{site}` y `{email}`; cuerpo = mensaje configurado saneado. El correo al admin sigue, en texto plano.

## Secretos
`velocita_builder_secret($option,$constant='',$default='')`: constante primero, luego opción (mapa en `velocita_builder_secret_constants()`), usado en envíos y render. CRM: `type=password` con `value=""`, placeholder `•••••••• (guardada)`; vacío conserva; checkbox “Borrar clave”; constante definida ⇒ campo deshabilitado + explicación. Nunca se reenvía ni registra el secreto.

## Cola (`features/form-queue.php`)
`velocita_builder_enqueue_form_integrations(array $payload): string|false` guarda `velocita_form_job_{id}` (24 h) y encola **una** acción `velocita_process_form_integrations` con `[$job_id]` vía `as_enqueue_async_action(...,'velocity-builder')` o `wp_schedule_single_event(time()+1,...)`.

Payload: `form_data`, `display_data`, `form_email`, `files_data`, `config`, `submission_id`, `captcha_ok`. Si el JSON >256 KB se omiten adjuntos (`attachments_skipped=true`) y se recortan textos/campos. El handler ejecuta webhook, email admin, confirmación y Mailchimp/ConvertKit/ActiveCampaign/Brevo, borra el transient y dispara `do_action('velocita_form_integrations_processed',$job_id,$payload,$ok)` (job inexistente ⇒ `$ok=false`). La petición pública solo guarda y encola; reCAPTCHA sigue síncrono como barrera.

## Rate limit (`core/rate-limit.php`)
Tabla `{prefix}velocity_rate_limits` (PK `bucket`, `count`, `expires` + índice), `dbDelta` en activación (hook registrado desde el archivo), lazy y limpieza diaria `velocita_rate_limits_cleanup`.

**Contrato MCP:** `velocita_builder_rate_limit_consume_key($key,$max,$period): array{allowed:bool,count:int,retry_after:int}`; siempre consume. En `abilities.php`:
`$r = velocita_builder_rate_limit_consume_key( velocita_mcp_rate_limit_key(...), $limit, 60 ); if (!$r['allowed']) return new WP_Error('mcp_rate_limited','Rate limit exceeded.',array('status'=>429,'retry_after'=>$r['retry_after']));`

Fallback a transients si la tabla no se crea (nunca fatal). Formularios y refresh-nonce usan la tabla; el transient homónimo queda como testigo de ventana para compatibilidad.

## Archivos privados y Site Health
`site-health.php`: “recommended” en Nginx con `uploads/velocita-private` (`.htaccess` no aplica; descarga por PHP con permiso+nonce) y test de existencia de `.htaccess`/`index.php`. Descarga: `nosniff`, `Content-Disposition: attachment`, `Cache-Control: private, no-store`, CSP `sandbox` y realpath dentro de la carpeta privada. Ruta de subida intacta.

## Interfaz
CRM consolida Mailchimp/ConvertKit/Brevo/ActiveCampaign/reCAPTCHA con estado Configurado/Sin configurar y “Probar conexión” (AJAX `velocita_builder_test_integration`, nonce + `manage_options`, GET no destructivo; reCAPTCHA valida claves localmente). “Velocity Forms” redirige a CRM con enlace de fallback.

## Tests y verificación
`tests/wp/form-security.php`: IPv4/IPv6 privadas y públicas, DNS mixto, wrapper y `velocity_unsafe_url` sin petición, sin seguir 3xx, timeout, confirmación (default, captcha, sin `{name}`), secretos por constante/máscara, rate limit 1..6 y reset, cabeceras y traversal. `tests/wp/forms-queue.php`: cero HTTP síncrono, un job, handler ejecuta/limpia/hook, AS o cron, payload >256 KB, job inexistente. Usan `pre_http_request`; sin red real. `php -l` OK en los 7 archivos; PHPStan y PHPCS (archivos nuevos) sin errores; `php tests/php/unit.php` ⇒ 92 OK. Tests WP no ejecutados (sin WordPress local).

## Riesgos
- El integrador añade los tres `require_once`; el orden no es crítico para funciones.
- Sin DNS el wrapper rechaza URLs (incluido Google): los tests inyectan IPs con el filtro.
- Si `set_transient` falla no se encola (no hay llamadas síncronas): se pierde la notificación, no la submission.
- MCP queda pendiente de conectar en `abilities.php`.
