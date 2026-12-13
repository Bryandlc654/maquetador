# API pública de hooks — Velocity Builder 2.4

Inventario **congelado** de los hooks que Velocity Builder considera API
pública en la versión 2.4.0. Un hook listado aquí como `stable` no se elimina
ni cambia de firma dentro de la serie 2.x.

- **Acciones:** se ejecutan y no devuelven valor.
- **Filtros:** reciben un valor y deben devolverlo.
- **PHP:** se registran con `add_action()` / `add_filter()`.
- **JS:** se registran con `window.velocitaHooks.addAction()` /
  `window.velocitaHooks.addFilter()` y solo existen dentro del editor.

## Política de cambios

1. Los hooks `stable` mantienen nombre, argumentos y orden. Se pueden añadir
   argumentos nuevos **solo al final** y siempre con un valor por defecto.
2. Un hook `stable` solo se deprecia con un aviso en el changelog y, como
   mínimo, durante una versión menor completa antes de retirarse (nunca antes
   de 3.0).
3. Los hooks `experimental` pueden cambiar; no se recomienda depender de ellos
   en producción.
4. Las familias con comodín (`velocita_ab_*`, `velocita_form_*`,
   `velocita_mcp_*`) documentan el prefijo reservado. Un hook concreto solo es
   API pública si aparece en la tabla.
5. Los nombres de opciones, metas, CPT y tablas **no** son API pública salvo
   que se indiquen expresamente.

## Acciones PHP

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_builder_audit_log` | `do_action( 'velocita_builder_audit_log', array $entry )` | 1.10 | stable |
| `velocita_builder_network_activated` | `do_action( 'velocita_builder_network_activated' )` | 1.0 | stable |
| `velocita_license_activated` | `do_action( 'velocita_license_activated', array $license )` | 2.4 | stable |
| `velocita_license_deactivated` | `do_action( 'velocita_license_deactivated', array $license )` | 2.4 | stable |
| `velocita_license_checked` | `do_action( 'velocita_license_checked', array $license, array $response )` | 2.4 | stable |
| `velocita_license_status_changed` | `do_action( 'velocita_license_status_changed', string $status, array $license )` | 2.4 | stable |

`$license` contiene `key`, `status`, `expires`, `activated_at`, `last_check` y
`customer_email`. **Nunca** se emite la clave completa en un log: usa
`velocita_license_masked_key()` si necesitas identificarla.

## Filtros PHP

### Editor y guardado

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_before_save_elements` | `apply_filters( 'velocita_before_save_elements', array $elements )` | 1.0 | stable |
| `velocita_max_data_uri_bytes` | `apply_filters( 'velocita_max_data_uri_bytes', int $bytes )` | 1.10 | stable |
| `velocita_emit_css_variables` | `apply_filters( 'velocita_emit_css_variables', bool $emit, array $style, string $id )` | 1.3 | stable |

### Límites y rendimiento

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_builder_active_popups_limit` | `apply_filters( 'velocita_builder_active_popups_limit', int $limit )` | 1.5 | stable |
| `velocita_builder_components_limit` | `apply_filters( 'velocita_builder_components_limit', int $limit )` | 2.0 | stable |
| `velocita_builder_global_widgets_batch_size` | `apply_filters( 'velocita_builder_global_widgets_batch_size', int $batch )` | 2.0 | stable |
| `velocita_builder_loop_items_limit` | `apply_filters( 'velocita_builder_loop_items_limit', int $limit )` | 1.9 | stable |
| `velocita_builder_matching_templates_batch` | `apply_filters( 'velocita_builder_matching_templates_batch', int $batch )` | 1.7 | stable |
| `velocita_builder_site_settings_pages_limit` | `apply_filters( 'velocita_builder_site_settings_pages_limit', int $limit )` | 1.7 | stable |
| `velocita_builder_sitemap_posts_limit` | `apply_filters( 'velocita_builder_sitemap_posts_limit', int $limit )` | 1.6 | stable |

### Privacidad, retención y seguridad

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_audit_retention_days` | `apply_filters( 'velocita_audit_retention_days', int $days )` | 1.10 | stable |
| `velocita_forms_retention_days` | `apply_filters( 'velocita_forms_retention_days', int $days )` | 1.10 | stable |
| `velocita_cookie_consent_version` | `apply_filters( 'velocita_cookie_consent_version', int $version )` | 1.2 | stable |
| `velocita_client_ip` | `apply_filters( 'velocita_client_ip', string $ip )` | 1.10 | stable |
| `velocita_trusted_proxies` | `apply_filters( 'velocita_trusted_proxies', array $ranges )` | 1.10 | stable |

### A/B testing (`velocita_ab_*`)

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_ab_has_analytics_consent` | `apply_filters( 'velocita_ab_has_analytics_consent', bool $consent )` | 1.2 | stable |
| `velocita_ab_visitor_is_editor` | `apply_filters( 'velocita_ab_visitor_is_editor', bool $is_editor )` | 1.2 | stable |
| `velocita_ab_force_bucket` | `apply_filters( 'velocita_ab_force_bucket', string $bucket, int $control_id, array $experiment )` | 1.2 | stable |

### Formularios y cola (`velocita_form_*`)

| Hook | Tipo | Firma | Desde | Estabilidad |
|---|---|---|---|---|
| `velocita_form_integrations_processed` | action | `do_action( 'velocita_form_integrations_processed', int $job_id, array $payload, bool $ok )` | 2.4 | stable |
| `velocita_form_job_max_bytes` | filter | `apply_filters( 'velocita_form_job_max_bytes', int $bytes )` | 2.4 | stable |
| `velocita_form_confirmation_enabled` | filter | `apply_filters( 'velocita_form_confirmation_enabled', bool $enabled, array $config )` | 2.4 | experimental |

### MCP (`velocita_mcp_*`)

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_mcp_require_https` | `apply_filters( 'velocita_mcp_require_https', bool $required )` | 2.1 | stable |
| `velocita_mcp_skip_rate_limit` | `apply_filters( 'velocita_mcp_skip_rate_limit', bool $skip )` | 2.1 | stable |
| `velocita_mcp_rate_limit_{kind}` | `apply_filters( 'velocita_mcp_rate_limit_read', int $limit )` (también `write`) | 2.1 | experimental |

### Claves legacy

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_legacy_keys_registry` | `apply_filters( 'velocita_legacy_keys_registry', array $registry )` | 2.3 | stable |
| `velocita_legacy_keys_backup_keep` | `apply_filters( 'velocita_legacy_keys_backup_keep', int $keep )` | 2.3 | stable |

### Licencias y actualizaciones

| Hook | Firma | Desde | Estabilidad |
|---|---|---|---|
| `velocita_license_store_url` | `apply_filters( 'velocita_license_store_url', string $url )` | 2.4 | stable |
| `velocita_license_item_id` | `apply_filters( 'velocita_license_item_id', string $item_id )` | 2.4 | stable |
| `velocita_license_item_name` | `apply_filters( 'velocita_license_item_name', string $name )` | 2.4 | stable |
| `velocita_license_dev_mode` | `apply_filters( 'velocita_license_dev_mode', bool $dev )` | 2.4 | experimental |

Los filtros anteriores existen para pruebas e integraciones; en producción la
configuración recomendada son las constantes de `wp-config.php`.

## Integración con el actualizador de WordPress

Velocity no sustituye el actualizador: se engancha a sus filtros estándar.

| Hook | Uso | Desde |
|---|---|---|
| `pre_set_site_transient_update_plugins` | Inyecta `package`, `new_version`, `url`, `tested` y `requires` **solo** con licencia activa y caché de 12 h. | 2.4 |
| `plugins_api` | Ficha de `plugin_information` para el modal de detalles. | 2.4 |
| `auto_update_plugin` | Devuelve `false` para este plugin si la licencia no está activa. | 2.4 |

## Acciones y filtros JS (editor)

Solo disponibles dentro del editor React (`window.velocitaHooks`).

| Hook | Tipo | Argumentos | Desde | Estabilidad |
|---|---|---|---|---|
| `velocita/editor/ready` | action | — | 1.0 | stable |
| `velocita/element/selected` | action | `element` | 1.0 | stable |
| `velocita/element/deselected` | action | — | 1.0 | stable |
| `velocita/element/created` | action | `element` | 1.0 | stable |
| `velocita/element/deleted` | action | `id` | 1.0 | stable |
| `velocita/element/updated` | action | `id`, `partial` | 1.0 | stable |
| `velocita/save/before` | action | `pageData` | 1.0 | stable |
| `velocita/save/after` | action | `result` | 1.0 | stable |
| `velocita/inspector/tabs` | filter | `tabs[]` | 1.0 | stable |
| `velocita/widgets/list` | filter | `widgets[]` | 1.0 | stable |
| `velocita/render/content` | filter | `html`, `element` | 1.0 | stable |
| `velocita/style/defaults` | filter | `defaults` | 1.0 | stable |

Ejemplo:

```javascript
window.velocitaHooks.addAction('velocita/element/created', function (element) {
  console.log('Elemento creado', element.type, element.id);
});
```

## Namespaces reservados (no son API todavía)

Estos prefijos están reservados para evitar colisiones. Los hooks concretos que
no aparecen en las tablas **no se emiten** en 2.4.0 y no deben consumirse:

- `velocita_builder_*`: extensión interna (índices, lotes y límites). Solo los
  listados arriba son API pública.
- `velocita_render_element_html`: aparece en documentación antigua; en 2.4 el
  render se personaliza con `velocita_before_save_elements`, clases globales o
  un widget propio registrado con `velocita_register_widget()`.

## Cola y tareas programadas

La cola interna no expone hooks propios. Los eventos de cron documentados para
integraciones y limpieza son:

| Evento | Cadencia | Desde |
|---|---|---|
| `velocita_builder_audit_purge` | diaria | 1.10 |
| `velocita_builder_forms_purge` | diaria | 1.10 |
| `velocita_builder_ab_stats_cleanup` | diaria | 2.1 |
| `velocita_builder_rebuild_element_index_event` | bajo demanda | 1.9 |
| `velocita_license_daily_check` | diaria | 2.4 |
| `velocita_rate_limits_cleanup` | diaria | 2.4 |
| `velocita_process_form_integrations` | bajo demanda | 2.4 |

Todos se eliminan al desinstalar el plugin.

## Buenas prácticas

- Comprueba `function_exists()` si tu extensión puede cargarse antes que
  Velocity.
- No guardes la clave de licencia en logs, HTML ni parámetros de URL.
- Devuelve siempre el valor recibido en un filtro; no lo sustituyas por `null`.
- Para añadir widgets usa `velocita_register_widget()` y los hooks JS del
  editor; no modifiques opciones ni metas internas directamente.
