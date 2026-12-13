# Guía comercial: vender Velocity Builder 2.5 con EDD

> **Estado:** documento operativo preparado para la release 2.5.0. El árbol de
> trabajo puede seguir marcando 2.4.0 hasta el commit de release; no confundas
> la versión del documento con la del código.
>
> **La tienda no está configurada en este repositorio.** Velocity Builder no
> incluye cuenta, producto, precios, claves, credenciales ni URL de tienda. Para
> vender necesitas una instalación propia de **Easy Digital Downloads (EDD)** con
> la extensión **Software Licensing**, dominio HTTPS, pasarela de pago, correo
> transaccional y páginas legales. Esta guía describe cómo montarlo y probarlo;
> no afirma que ya exista.

## 0. Bloqueante técnico antes de vender

A fecha de este documento, el cliente de licencias de 2.5.0
(`includes/features/licensing.php`) **no usa el contrato HTTP estándar de EDD
Software Licensing**:

| Acción | Lo que envía el cliente 2.5 | EDD Software Licensing estándar |
|---|---|---|
| Activar | `POST {store}/edd-sl/activate` con `edd_action=activate` | `POST {store}/` o `{store}/?edd_action=activate_license` |
| Desactivar | `POST {store}/edd-sl/deactivate` con `edd_action=deactivate` | `edd_action=deactivate_license` |
| Comprobar | `POST {store}/edd-sl/check` con `edd_action=check` | `edd_action=check_license` |
| Última versión | `POST {store}/edd-sl/get_version` con `edd_action=get_version` | `edd_action=get_version` |

Con una tienda EDD estándar, la activación devolverá **404 o un JSON no válido**;
no es un problema de constantes ni de la clave. Antes de abrir ventas hay que:

1. **Recomendado:** corregir el cliente para que use el endpoint y las acciones
   estándar de EDD (`activate_license`, `deactivate_license`, `check_license`,
   `get_version`) y volver a pasar la matriz de pruebas. Es un cambio de código
   fuera del alcance de este documento.
2. **No recomendado:** poner un adaptador propio en `{store}/edd-sl/{action}` que
   traduzca a EDD. Añade superficie de ataque, mantenimiento y un contrato que no
   es el de EDD. Si se hace, debe auditarse y probarse igual que el cliente.

**No vendas ni publiques una tienda con este cliente sin resolver este punto.**
Si el commit de release cambia el contrato, actualiza esta tabla, vuelve a pasar
la matriz de pruebas y retira el bloqueante.

La alternativa de adaptar la tienda solo es válida si el adaptador está probado
contra las cuatro acciones, no solo contra la activación.

Sobre la renovación: `VELOCITY_LICENSE_RENEW_URL` **sí existe en el árbol 2.5**
(es opcional). Si se define una URL `http(s)` válida, la pantalla de licencia
muestra el botón **Renovar licencia**. El plugin **no añade** la clave, el
`payment_id` ni el email a esa URL: es un enlace estático. Para una renovación
por cliente, apunta a la página de cuenta de la tienda o usa el filtro
`velocita_license_renew_url`, que puede construir la URL a partir de
`velocita_license_get_data()`. El plugin nunca inventa una URL de renovación.

## 1. Qué incluye el plugin y qué contrata el vendedor

**Incluido en el código:**

- Pantalla **Velocity > Licencia** para activar, desactivar y comprobar.
- Cliente que lee constantes de `wp-config.php` y guarda el estado en la opción
  `velocity_license` (sin autoload).
- Cron diario `velocity_license_daily_check` y caché de actualizaciones de 12 h.
- Integración con el actualizador de WordPress cuando la licencia está activa.
- Enmascarado de la clave y ausencia de la clave en logs.

**Fuera del código (lo contrata y opera el vendedor):**

- Cuenta y hosting de EDD, extensión Software Licensing y pasarela de pago.
- Producto, precios, impuestos, facturas, emails de compra y renovación.
- Generación y entrega de claves, límites de activación y revocaciones.
- Páginas de términos, privacidad, reembolsos y contacto.
- Buzón de seguridad atendido y proceso de respuesta.

Sin `VELOCITY_LICENSE_STORE_URL` e `VELOCITY_LICENSE_ITEM_ID`, el plugin queda en
**modo no configurado**: funciona con normalidad, no llama a ninguna API y no
recibe actualizaciones automáticas.

## 2. Modelo comercial y precios (propuesta)

Los precios son una propuesta de partida, no una obligación. Ajústalos a tu
mercado, impuestos, coste de soporte y competencia. No prometas “de por vida” si
las actualizaciones son anuales: sepáralo con claridad.

| Plan | Sitios | Actualizaciones y soporte | Precio anual (sin IVA) | Renovación (30 %) |
|---|---:|---|---:|---:|
| Personal | 1 | 12 meses | 79 € | 55 € |
| Professional | 5 | 12 meses | 179 € | 125 € |
| Agency | 25 | 12 meses | 399 € | 279 € |

Recomendaciones:

- Vende **suscripción anual** de actualizaciones y soporte, no una “licencia de
  código”. El código es GPL y el cliente puede redistribuirlo; lo que vendes es
  acceso a actualizaciones, soporte y, si quieres, servicios.
- Un límite de activaciones por clave (1, 5, 25) es razonable. No lo uses para
  bloquear el funcionamiento del plugin: el cliente debe seguir funcionando si la
  licencia expira o se revoca.
- Evita “lifetime” al principio: complica la caja y el soporte. Si lo ofreces,
  define qué incluye y durante cuánto tiempo.
- Publica precios con impuestos o con la mención “IVA no incluido” y explica la
  renovación automática, la cancelación y el reembolso.

## 3. Crear el producto en EDD

Los nombres de menús cambian entre versiones de EDD. La secuencia es esta:

1. Instala EDD y la extensión **Software Licensing** en la tienda. Activa HTTPS
   antes de crear el producto.
2. **Downloads > Add New**:
   - Nombre del producto: exactamente el valor de `VELOCITY_LICENSE_ITEM_NAME`
     (`Velocity Builder`). Si cambias el nombre, cambia también la constante.
   - Descripción, categoría, imagen y notas de la versión.
   - Archivo descargable: el ZIP `velocity-builder.zip` generado por
     `npm run package:wp`. No subas el repositorio ni `dist-plugin/` completo.
   - Versión del archivo: `2.5.0` (debe coincidir con la versión del plugin).
3. **Pricing**:
   - Crea una opción por plan (Personal, Professional, Agency) o una sola opción
     si vendes un único plan.
   - Asigna el límite de activaciones por opción si tu versión de EDD SL lo
     permite; si no, se configura a nivel de producto.
4. **Software Licensing** (metabox del producto o
   **Downloads > Settings > Extensions > Software Licensing**):
   - Activa la licencia para este producto.
   - Límite de activaciones: 1 / 5 / 25 según el plan.
   - Duración: 365 días (o “1 año”).
   - Descuento de renovación: 30 % (opcional pero recomendable).
   - Comprobación de URL: activada. No la desactives para “que funcione”.
   - Actualizaciones: el ZIP del producto debe ser el paquete que descargue el
     actualizador. Mantén una versión por release; no reemplaces el archivo de
     una versión ya publicada.
5. Guarda y anota el **Download ID** que EDD muestra junto al producto. Ese
   número es `VELOCITY_LICENSE_ITEM_ID`.
6. Haz una compra de prueba con un cupón del 100 % o un modo test de la pasarela.
   Comprueba que EDD genera la clave y que el email de compra la incluye.

## 4. Endpoint y contrato HTTP

### 4.1 Lo que espera el cliente 2.5.0

```http
POST https://tienda.example.com/edd-sl/activate
Content-Type: application/x-www-form-urlencoded

edd_action=activate
item_id=123
item_name=Velocity+Builder
license=CLAVE
url=https%3A%2F%2Fcliente.example.com%2F
environment=https%3A%2F%2Fcliente.example.com%2F
```

El cliente usa `wp_safe_remote_post`, exige HTTPS salvo en desarrollo, no sigue
redirecciones y acepta JSON. Si la tienda responde con HTML, un 404 o un JSON con
otra forma, la activación falla.

### 4.2 Lo que espera EDD estándar

```http
POST https://tienda.example.com/
Content-Type: application/x-www-form-urlencoded

edd_action=activate_license
item_id=123
item_name=Velocity+Builder
license=CLAVE
url=https%3A%2F%2Fcliente.example.com
```

EDD también expone rutas `/edd-sl/...` para la descarga de paquetes
(`package_download`), pero las acciones de licencia (`activate_license`,
`deactivate_license`, `check_license`, `get_version`) siguen siendo parámetros
`edd_action` sobre la raíz de la tienda.

Prueba primero con `curl` contra la tienda real o staging:

```bash
curl -sS -X POST 'https://tienda.example.com/' \
  -d 'edd_action=activate_license' \
  -d 'item_id=123' \
  -d 'item_name=Velocity Builder' \
  -d 'license=CLAVE_DE_PRUEBA' \
  -d 'url=https://cliente.example.com'
```

Respuesta correcta (resumida):

```json
{
  "success": true,
  "license": "valid",
  "item_id": 123,
  "item_name": "Velocity Builder",
  "expires": "2027-12-13 23:59:59",
  "license_limit": 1,
  "site_count": 1,
  "activations_left": 0,
  "customer_email": "cliente@example.com"
}
```

El código normaliza `license: "valid"` a `active`. También acepta que `license`
sea un objeto con `status` y `expires`. Los estados `expired`, `disabled`,
`invalid`, `key_mismatch`, `no_activations_left`, `invalid_item_id` y
`item_name_mismatch` se guardan como estado no activo y la UI muestra el error.

### 4.3 `get_version`

```bash
curl -sS -X POST 'https://tienda.example.com/' \
  -d 'edd_action=get_version' \
  -d 'item_id=123' \
  -d 'license=CLAVE_DE_PRUEBA' \
  -d 'url=https://cliente.example.com'
```

Debe devolver `new_version`, `package` o `download_link`, y opcionalmente
`tested` y `requires`. El plugin solo pide esta información si la licencia está
activa y cachea la respuesta 12 horas. Si `new_version` no es mayor que
`VELOCITY_BUILDER_VERSION`, WordPress no muestra actualización.

## 5. Constantes de `wp-config.php`

| Constante | Obligatoria | Qué significa | Ejemplo |
|---|---|---|---|
| `VELOCITY_LICENSE_STORE_URL` | Sí | Raíz HTTPS de la tienda EDD, sin `/edd-sl` ni barra final | `https://tienda.example.com` |
| `VELOCITY_LICENSE_ITEM_ID` | Sí | Download ID del producto en EDD | `123` |
| `VELOCITY_LICENSE_ITEM_NAME` | Recomendada | Nombre exacto del producto | `Velocity Builder` |
| `VELOCITY_LICENSE_KEY` | No | Clave fija; tiene prioridad sobre la opción guardada | `vb-...` |
| `VELOCITY_LICENSE_DEV_MODE` | No | Solo local/staging: permite tienda HTTP | `true` |
| `VELOCITY_LICENSE_RENEW_URL` | No | URL del botón “Renovar licencia”; debe ser HTTPS en producción y no admite claves por cliente | `https://tienda.example.com/cuenta` |

```php
define( 'VELOCITY_LICENSE_STORE_URL', 'https://tienda.example.com' );
define( 'VELOCITY_LICENSE_ITEM_ID', '123' );
define( 'VELOCITY_LICENSE_ITEM_NAME', 'Velocity Builder' );

// Opcional: si se define, manda sobre la clave guardada en la opción.
// define( 'VELOCITY_LICENSE_KEY', 'clave-de-prueba' );

// Opcional: botón "Renovar licencia". URL estática, sin clave por cliente.
// define( 'VELOCITY_LICENSE_RENEW_URL', 'https://tienda.example.com/cuenta' );

// Solo desarrollo/staging. Nunca en producción.
// define( 'VELOCITY_LICENSE_DEV_MODE', true );
```

Con WP-CLI:

```bash
wp config set VELOCITY_LICENSE_STORE_URL 'https://tienda.example.com'
wp config set VELOCITY_LICENSE_ITEM_ID '123'
wp config set VELOCITY_LICENSE_ITEM_NAME 'Velocity Builder'
```

Notas:

- `VELOCITY_LICENSE_STORE_URL` debe ser la raíz de la tienda. El cliente añade
  `/edd-sl/{accion}`. Si la tienda vive en un subdirectorio, inclúyelo.
- Si defines `VELOCITY_LICENSE_KEY`, la pantalla de licencia deshabilita el campo
  y no podrás cambiarla desde el admin. Úsalo para instalaciones gestionadas.
- `VELOCITY_LICENSE_DEV_MODE` solo relaja HTTPS. **No** permite tiendas en
  `localhost` ni IP privadas: `wp_safe_remote_post` rechaza destinos internos.
  Para probar, usa una tienda staging pública con HTTPS.
- La clave se guarda en `velocity_license` y se muestra enmascarada. No la
  escribas en logs, tickets, capturas ni en el repositorio.
- `VELOCITY_LICENSE_RENEW_URL` solo se muestra si es una URL `http(s)` válida.
  No añade la clave ni el `payment_id`; si necesitas una URL por cliente, usa el
  filtro `velocita_license_renew_url` o la página de cuenta de la tienda.
- El periodo de gracia es **0 días por defecto**. Se puede ampliar con el filtro
  `velocita_license_grace_days`; durante la gracia el estado es `grace` y la
  licencia sigue considerándose activa.

## 6. Activación, expiración y revocación

Flujo real:

1. El administrador pega la clave en **Velocity > Licencia**.
2. El plugin envía la activación a la tienda y guarda `status`, `expires`,
   `activated_at`, `last_check`, `last_error` y, si la tienda lo devuelve,
   `customer_email`.
3. Si la respuesta es `valid`/`active`, programa el cron diario.
4. Cada día el cron comprueba la licencia y la última versión. La respuesta se
   cachea 12 horas.
5. Si la licencia no está activa, no se inyectan actualizaciones y
   `auto_update_plugin` queda desactivado para este plugin. **El plugin sigue
   funcionando**: no hay bloqueo de contenido, admin ni frontend.
6. Si la tienda no responde o devuelve un error transitorio, se conserva el
   último estado válido y se guarda `last_error`; un timeout no debe desactivar
   una licencia que era válida.

Estados que verás:

| Estado guardado | Significado | ¿Actualiza? |
|---|---|---|
| `active` | Clave válida y no expirada | Sí |
| `grace` | Expirada, dentro del periodo de gracia configurado | Sí |
| `inactive` | Sin activar o desactivada localmente | No |
| `expired` | EDD devolvió expiración | No |
| `disabled` | EDD revocó/deshabilitó la clave | No |
| `invalid`, `key_mismatch`, etc. | Clave o producto incorrecto | No |

## 7. Matriz de pruebas obligatoria

Ejecuta todo en staging con una tienda EDD real o de pruebas. Guarda evidencia
(captura, respuesta JSON y fecha) de cada fila.

| # | Escenario | Cómo | Resultado esperado |
|---:|---|---|---|
| 1 | Sin tienda configurada | No definas constantes | Admin y frontend funcionan; no hay peticiones salientes; no hay actualizaciones |
| 2 | Tienda configurada, sin clave | Define URL e ITEM_ID | La UI pide clave; no hay error fatal |
| 3 | Clave válida | Compra de prueba | Estado `active`, expiración visible, cron programado |
| 4 | Clave inválida | Clave inventada | Error claro; no se guarda como activa |
| 5 | Producto incorrecto | `ITEM_ID` de otro producto | Error `invalid_item_id` o `key_mismatch`; no activa |
| 6 | Expiración | En EDD, pon la licencia expirada y fuerza comprobación | Estado `expired`; no se ofrecen actualizaciones |
| 7 | Revocación | En EDD, revoca/deshabilita la licencia y fuerza comprobación | Estado `disabled`; cron se desprograma |
| 8 | Reembolso | Reembolsa la compra y revoca la licencia en EDD | Deja de actualizar; el plugin sigue operativo |
| 9 | Cambio de dominio | Desactiva en el dominio viejo y activa en el nuevo | Activa si quedan activaciones; si no, EDD lo indica |
| 10 | Límite agotado | Activa en más sitios de los permitidos | Error `no_activations_left`; no activa |
| 11 | Actualización disponible | Sube un ZIP 2.5.1 de prueba a EDD | WordPress muestra la versión nueva tras refrescar caché |
| 12 | Instalar actualización | Instala desde el actualizador | Actualiza sin pedir credenciales y conserva datos |
| 13 | Rollback | Reinstala el ZIP 2.5.0 | Plugin vuelve a funcionar; licencia sigue guardada |
| 14 | Desactivar | Pulsa “Desactivar en este sitio” | Estado `inactive`; se libera la activación en EDD |
| 15 | Multisite | Activa en dos sitios de la red | Cada sitio tiene su propia opción y activación |
| 16 | Enlace de renovación | Define `VELOCITY_LICENSE_RENEW_URL` con una URL válida | Aparece “Renovar licencia”; no se añade la clave a la URL |
| 17 | Periodo de gracia | Define `velocita_license_grace_days` (p. ej. 7) y expira la licencia | Estado `grace`; sigue actualizando durante la gracia |
| 18 | Error transitorio | Bloquea la tienda o provoca timeout y fuerza comprobación | Se conserva el último estado válido y se muestra `last_error` |

Comandos útiles:

```bash
# Ver el estado guardado (la clave aparece en claro: no compartas la salida)
wp option get velocity_license --format=json

# Forzar la comprobación diaria (licencia + versión)
wp cron event run velocity_license_daily_check

# Borrar la caché de actualizaciones y volver a consultar
wp option delete velocity_license_update
wp cron event run velocity_license_daily_check
```

Para probar la expiración o la revocación, usa la UI de EDD. **No edites la
opción `velocity_license` a mano**: puedes dejar el estado y la caché incoherentes.

### Cambio de dominio o de staging

1. Desactiva la licencia en el sitio antiguo (libera la activación).
2. Clona el sitio al dominio nuevo y actualiza `home`/`siteurl`.
3. Activa la licencia en el dominio nuevo.
4. Si EDD dice `no_activations_left`, entra en la licencia en la tienda y elimina
   la activación del dominio antiguo; vuelve a intentarlo.

No copies la opción `velocity_license` entre sitios como forma de “reutilizar” la
licencia: la tienda valida la URL y el límite de activaciones.

## 8. Actualizaciones y rollback

- El actualizador solo recibe el paquete si la licencia está activa, la caché
  tiene `new_version` y esa versión es mayor que la instalada.
- La comprobación automática es **una vez al día**; el admin no llama a la tienda
  en cada carga. La caché dura 12 horas.
- Tras publicar una versión, sube el ZIP a EDD, actualiza la versión del archivo y
  espera a que el cron de los clientes refresque la caché. No reemplaces el ZIP de
  una versión ya publicada: rompe la reproducibilidad.
- Para un rollback: conserva el ZIP anterior y la licencia; reinstala con
  `wp plugin install ruta/velocity-builder-2.5.0.zip --force --activate`. Si la
  caché sigue ofreciendo la versión nueva, bórrala (`velocity_license_update`) y
  evita pulsar “actualizar” hasta que la tienda publique una versión superior.
- Un rollback de código no requiere tocar la licencia. Si el problema es de datos,
  restaura la copia de seguridad; consulta `SECURITY.md`.

## 9. Operación recurrente

- **Renovaciones:** EDD envía los recordatorios según su configuración. Al
  renovar, la nueva expiración llega en la siguiente comprobación (máximo 24 h o
  al pulsar “Comprobar ahora”). Si defines `VELOCITY_LICENSE_RENEW_URL`, el botón
  “Renovar licencia” lleva a esa URL; si necesitas identificar al cliente, usa la
  página de cuenta de EDD o el filtro `velocita_license_renew_url`.
- **Reembolsos y contracargos:** decide si revocas la licencia. EDD no siempre
  revoca automáticamente al reembolsar; hazlo manualmente y documenta el criterio.
- **Soporte:** pide siempre la clave enmascarada o el email de compra, nunca la
  clave completa en un ticket público.
- **Monitorización:** vigila los 404 de `/edd-sl/*`, los fallos de activación y la
  ejecución del cron. Un 404 repetido es el síntoma del bloqueante del punto 0.
- **Seguridad:** si una clave se filtra, desactívala en EDD y emite otra. Rota las
  credenciales de la tienda y revisa accesos.

## 10. Checklist legal antes de abrir ventas

Esto es una lista de trabajo, no asesoramiento jurídico. Valida con un abogado o
gestor de tu jurisdicción.

### Marca y titularidad

- [ ] Busca “Velocity Builder” en el registro de marcas de tu mercado (EUIPO,
      USPTO u oficina local) y en el registro mercantil. Si hay conflicto, cambia
      el nombre comercial antes de vender.
- [ ] Verifica que controlas el dominio y las URLs del plugin
      (`velocitybuilder.com` aparece en la cabecera). Si no es tuyo, no lo uses
      como canal oficial.
- [ ] Define el titular legal (persona o empresa), NIF/VAT, dirección y email de
      contacto.
- [ ] Registra la marca si el presupuesto lo permite; como mínimo, documenta el
      uso y la fecha de primera publicación.

### Términos y licencia

- [ ] Publica **Términos de servicio** con: objeto, precio, impuestos, duración,
      renovación, cancelación, soporte, actualizaciones, límites de activación,
      garantías, responsabilidad, ley aplicable y resolución de conflictos.
- [ ] Deja claro que el código es **GPLv2 o posterior**. La clave de EDD no
      restringe los derechos GPL; solo gestiona actualizaciones, soporte y
      servicios. No incluyas cláusulas que prohíban redistribuir el código.
- [ ] Explica qué pasa si expira o se revoca la licencia: el plugin sigue
      funcionando; dejan de recibirse actualizaciones.
- [ ] Define el soporte incluido (canal, horario, alcance) y lo que no cubre.
- [ ] Incluye aviso de renovación automática, precio de renovación, cómo
      cancelarla y qué pasa con el acceso al finalizar.

### Privacidad y datos

- [ ] Publica una **política de privacidad** con: responsable, datos recogidos
      (email, URL del sitio, clave, IP, logs de pago), finalidad, base legal,
      retención, destinatarios (EDD, pasarela, hosting, email), transferencias
      internacionales y derechos.
- [ ] Enlaza la política de privacidad y los términos en el checkout, en los
      emails y en la página del producto.
- [ ] Firma acuerdos de tratamiento de datos (DPA) con hosting, pasarela, email y
      proveedor de EDD si actúan como encargados.
- [ ] Define la retención de datos de clientes y licencias; borra lo que ya no
      necesites.
- [ ] Si usas analítica o píxeles en la tienda, añade consentimiento de cookies.

### Reembolsos y consumo

- [ ] Publica una **política de reembolsos** con plazo, condiciones, cómo
      solicitarlo y tiempo de respuesta.
- [ ] Si vendes a consumidores de la UE, revisa el derecho de desistimiento de 14
      días y la excepción para contenido digital descargado con consentimiento
      expreso. No lo ocultes en los términos.
- [ ] Define el tratamiento de contracargos, abuso de reembolsos y licencias ya
      usadas.
- [ ] Emite facturas conformes con IVA/OSS y guarda los justificantes.

### Seguridad y operación

- [ ] Configura un buzón de seguridad atendido (`security@...`) con forwarding,
      SLA y, si puedes, PGP. **Hoy está pendiente**: el canal principal es el
      aviso privado de GitHub (`Security > Report a vulnerability`) y no debes
      publicar una dirección que nadie lea.
- [ ] Define un SLA de acuse y corrección, y un proceso de divulgación coordinada.
- [ ] Revisa `SECURITY.md` y los servicios externos que declares en `readme.txt`.
- [ ] Haz copia de seguridad de la tienda, la base de datos y los ZIP publicados.

## 11. Go-live: orden exacto

1. [ ] Corregir y probar el contrato EDD del punto 0 (bloqueante).
2. [ ] Crear producto, precios, archivo 2.5.0 y límites de activación.
3. [ ] Configurar constantes en staging y pasar la matriz de pruebas completa.
4. [ ] Configurar constantes en producción; nunca `DEV_MODE`.
5. [ ] Publicar términos, privacidad, reembolsos y contacto; revisar checkout.
6. [ ] Configurar buzón de seguridad o mantener GitHub Advisory como canal.
7. [ ] Preparar el ZIP 2.5.0, su SHA-256 y un ZIP anterior para rollback.
8. [ ] Probar una compra real pequeña, activación, actualización y reembolso.
9. [ ] Monitorizar 404, activaciones fallidas y cron durante 72 horas.
10. [ ] Anunciar con precios, alcance de soporte y política de reembolso claros.

## 12. Anexo: errores de EDD y respuesta del plugin

| Respuesta de EDD | Estado local | Qué hacer |
|---|---|---|
| `license: "valid"` | `active` | Nada; comprobar expiración |
| `expired` | `expired` | Renovar en la tienda |
| `disabled` | `disabled` | Revisar revocación o abuso |
| `no_activations_left` | No activa | Liberar un sitio o ampliar el plan |
| `key_mismatch` / `item_name_mismatch` | No activa | Revisar `ITEM_ID` y nombre del producto |
| `invalid_item_id` | No activa | Corregir el Download ID |
| `site_inactive` | No activa | Activar la URL actual en EDD |
| `missing` / `invalid` | No activa | Revisar la clave y el email de compra |

Si la tienda devuelve un error HTTP, HTML o un JSON que no es objeto, el plugin
muestra un error genérico y no guarda la licencia como activa. Revisa el log del
servidor y la respuesta con `curl`; no pegues la clave en el ticket.
