# Publicación en WordPress.org

> **Objetivo:** preparar una edición de Velocity Builder apta para el directorio
> de WordPress.org sin mezclarla con la edición comercial de EDD. Este documento
> es una guía de cumplimiento y submission; **no implica que el plugin ya esté
> enviado ni aprobado**.

## 1. Decisión de canal: tienda propia, WordPress.org o ambos

Se puede usar el mismo núcleo GPL en ambos canales, pero **no el mismo paquete**
si la edición comercial incluye cliente de licencias y actualizador propio.

| Elemento | Distribución propia (EDD) | WordPress.org |
|---|---|---|
| Actualizaciones | Tienda EDD + licencia | Actualizador de WordPress.org |
| Cliente de licencias | Incluido | **Excluido** del paquete |
| `pre_set_site_transient_update_plugins`, `plugins_api`, `auto_update_plugin` | Permitidos | **No permitidos** como actualizador propio |
| Precio | Planes anuales | Gratuito; todo el código del paquete debe ser funcional |
| `readme.txt` | Recomendado | **Obligatorio** y validado |
| Assets (icono, banner, capturas) | Tienda propia | SVN `/assets` |
| Revisión | Interna | Revisión del equipo de plugins |
| Soporte | Propio | Foros de WordPress.org + propio |
| Código | Núcleo + capa comercial | Núcleo GPL, sin capa comercial |

**Recomendación:** publicar en WordPress.org el núcleo gratuito y mantener la
venta de actualizaciones/soporte o un add-on Pro separado. No publiques dos
códigos divergentes: usa un build que excluya la capa comercial y prueba ambos.

## 2. Requisitos de envío

### 2.1 Identidad del plugin

- [ ] Slug: `velocity-builder`.
- [ ] Carpeta del ZIP: `velocity-builder/`.
- [ ] Archivo principal: `velocity-builder.php` (mismo nombre que la carpeta).
- [ ] Text domain: `velocity-builder` (idéntico al slug).
- [ ] `Domain Path: /languages`.
- [ ] Cabeceras completas: `Plugin Name`, `Plugin URI`, `Description`, `Version`,
      `Author`, `Author URI`, `License`, `License URI`, `Text Domain`.
- [ ] `Requires at least`, `Tested up to`, `Requires PHP` y `Stable tag`
      coherentes entre `readme.txt` y la cabecera.
- [ ] Versión de `Stable tag` = versión del archivo principal. Si no coinciden,
      WordPress.org no sirve el ZIP correcto.

### 2.2 Licencia

- [ ] GPLv2 o posterior en la cabecera, en `readme.txt` y en `composer.json`.
- [ ] Todo el código, imágenes y datos incluidos son GPL-compatibles.
- [ ] Dependencias de terceros compatibles y atribuidas. Revisión inicial:
      React (MIT), React DOM (MIT), Zustand (MIT), Motion (MIT), Lucide (ISC),
      Tailwind (MIT), Vite (MIT, solo build). Confirmar versiones y avisos.
- [ ] No incluir librerías “premium” cuya licencia prohíba redistribuir.
- [ ] No incluir código ofuscado ni binarios sin fuente.
- [ ] Si se usa Composer, incluir `composer.json` o enlazar el repositorio
      público; el script de empaquetado actual lo excluye, así que decide qué
      build se envía a WordPress.org.

### 2.3 `readme.txt`

El `readme.txt` es el contrato con el directorio. `README.md` no lo sustituye.

- [ ] Cabecera válida (`=== Velocity Builder ===`, Contributors, Tags, Requires
      at least, Tested up to, Requires PHP, Stable tag, License, License URI).
- [ ] `== Description ==` con qué hace, para quién y qué no hace.
- [ ] `== Installation ==` con pasos reales.
- [ ] `== Frequently Asked Questions ==` con las dudas de soporte.
- [ ] `== Screenshots ==` con una lista numerada que coincida con
      `screenshot-1.png`, `screenshot-2.png`, etc.
- [ ] `== Changelog ==` con la versión estable.
- [ ] `== External services ==` si hay llamadas externas (ver sección 4).
- [ ] Validar con el validador oficial:
      `https://wordpress.org/plugins/about/validator/`.
- [ ] No usar HTML complejo ni Markdown que el parser no entienda.

### 2.4 Assets del directorio

Van en SVN `/assets`, **no** dentro del ZIP del plugin.

| Asset | Tamaño | Obligatorio |
|---|---|---|
| Icono | `icon-128x128.png` | Sí (recomendado) |
| Icono retina | `icon-256x256.png` | Recomendado |
| Banner | `banner-772x250.png` | Recomendado |
| Banner retina | `banner-1544x500.png` | Recomendado |
| Capturas | `screenshot-1.png` … `screenshot-N.png` (1200×900 recomendado) | Recomendado |

- [ ] PNG/JPG optimizados; sin texto diminuto; legibles en retina.
- [ ] Las capturas muestran la UI real, sin datos personales ni claves.
- [ ] Los pies de foto están en `readme.txt` y coinciden en número.
- [ ] No incluir capturas de funcionalidades que no existen en la versión
      publicada.
- [ ] Evitar marcas de terceros sin permiso.

### 2.5 Tamaño y contenido del ZIP

- [ ] ZIP de subida inicial **por debajo de 10 MB** (límite del formulario de
      WordPress.org). El directorio puede alojar paquetes mayores, pero no lo
      asumas para la primera subida.
- [ ] Sin `node_modules/`, `vendor/` de desarrollo, `tests/`, `docs/`, `agents/`,
      `.build/`, `dist-plugin/`, `.env`, `composer.lock` innecesario.
- [ ] Incluir `dist-wp/` compilado y `assets/` de runtime.
- [ ] Incluir `languages/` con `.pot` y traducciones revisadas.
- [ ] Enlazar en el readme el repositorio público y las instrucciones de build
      para que el JavaScript/CSS minificado sea revisable (requisito de código
      legible).
- [ ] Verificar que el ZIP se instala en un WordPress limpio y que el plugin
      activa sin fatal errors.

### 2.6 Requisitos técnicos

- [ ] `Requires PHP: 8.0` (soportado en 2.5; PHP 8.0 está al final de su vida,
      valora subir el mínimo en 3.0).
- [ ] `Requires at least: 6.0`.
- [ ] `Tested up to:` debe reflejar una versión realmente probada. No pongas una
      versión futura “por si acaso”.
- [ ] MCP requiere WordPress 6.9+ (Abilities API). En versiones anteriores debe
      degradar sin fatal error y sin mostrar el panel como si funcionara.
- [ ] WooCommerce es opcional; no lo declares como dependencia obligatoria.
- [ ] Sin `ALLOW_UNFILTERED_UPLOADS`, sin `error_reporting()` global, sin
      `ini_set()` global, sin short tags, sin HEREDOC/NOWDOC.
- [ ] Sanitización, escape, nonces y capacidades en todas las entradas/salidas.
- [ ] Sin acceso directo a archivos PHP sin `ABSPATH`.
- [ ] Usar HTTP API (`wp_remote_*`), no cURL propio.
- [ ] Encolar JS/CSS con `wp_enqueue_*`, no imprimir etiquetas sueltas.
- [ ] Sin llamadas a archivos remotos de JS/CSS; todo el runtime va local.
- [ ] Sin telemetría, tracking ni “phone home” no divulgado.
- [ ] Sin actualizador propio ni modificación del actualizador de WordPress.

## 3. Diferencias entre distribución propia y WordPress.org

### 3.1 Actualizaciones

WordPress.org **no permite** que un plugin alojado en el directorio revise
actualizaciones contra otro servidor. El código actual incluye filtros de
actualización y un cliente EDD; para la edición WP.org hay que **excluir o
desactivar**:

- `includes/features/licensing.php` y `includes/admin/license.php` (o todo el
  bloque comercial).
- `pre_set_site_transient_update_plugins` y la inyección de `package`.
- `plugins_api` para la ficha del plugin.
- `auto_update_plugin` específico del plugin.
- El menú **Velocity > Licencia** y cualquier llamada a la tienda.
- Las constantes `VELOCITY_LICENSE_*` en la documentación de la edición WP.org.

No basta con dejar el cliente “inactivo sin constantes”: el revisor puede
considerarlo un update checker. El paquete de WordPress.org debe actualizarse
solo con WordPress.org.

### 3.2 Licencia y modelo de negocio

- En WordPress.org, el plugin debe ser **funcional y gratuito**. No se permite
  trialware, código bloqueado, funciones que solo se desbloquean con una clave,
  ni avisos que impidan usar el plugin.
- Se puede vender soporte, servicios, un add-on Pro separado o una edición
  comercial. El add-on debe ser GPL-compatible y no puede instalar código desde
  un servidor ajeno.
- La licencia GPL permite redistribuir el código; los términos comerciales no
  pueden prohibirlo. Vende actualizaciones/soporte, no “propiedad” del código.
- No incluyas en el paquete WP.org código “premium” que luego se activa por
  licencia.

### 3.3 Soporte y documentación

- WordPress.org exige un readme claro y soporte razonable en los foros.
- La edición comercial puede tener SLA, pero la gratuita no puede quedar
  abandonada ni sin documentación.
- No redirijas a los usuarios a un muro de pago para funciones básicas descritas
  en el readme.

## 4. Servicios externos: divulgación obligatoria

El plugin **no envía datos por defecto**. Solo llama a un servicio si el
administrador configura la integración. Aun así, WordPress.org exige declararlo
en el readme con qué se envía, cuándo y enlaces a términos/privacidad.

| Servicio | Cuándo se usa | Datos que salen | Destino | Enlaces |
|---|---|---|---|---|
| Google reCAPTCHA v3 | Formulario con reCAPTCHA y claves configuradas | Token, secreto, IP del visitante; el navegador carga el script | `google.com`, `gstatic.com` | [Privacidad](https://policies.google.com/privacy) · [Términos](https://policies.google.com/terms) |
| Mailchimp | Formulario con lista y API key | Email, nombre y apellidos | `*.api.mailchimp.com` | [Privacidad](https://mailchimp.com/legal/privacy/) · [Términos](https://mailchimp.com/legal/terms/) |
| ConvertKit | Formulario con formulario y API key | Email y nombre | `api.convertkit.com` | [Privacidad](https://convertkit.com/privacy) · [Términos](https://convertkit.com/terms) |
| ActiveCampaign | Formulario con lista, API URL y key | Email, nombre y apellidos | La URL de la cuenta | [Privacidad](https://www.activecampaign.com/privacy-policy/) · [Términos](https://www.activecampaign.com/terms/) |
| Brevo | Formulario con lista y API key | Email, nombre y apellidos | `api.brevo.com` | [Privacidad](https://www.brevo.com/legal/privacypolicy/) · [Términos](https://www.brevo.com/legal/termsofuse/) |
| Tienda EDD | Solo si se definen `VELOCITY_LICENSE_*` | URL del sitio, clave, item ID/nombre, entorno; IP en la petición HTTP | La tienda configurada | Las políticas de la tienda |
| Webhook | Formulario con URL de webhook | Todos los campos del formulario | La URL configurada | Las políticas del destino |
| Google Maps | Widget de mapa con dirección/URL | La dirección/consulta y la IP del visitante; el navegador carga el iframe | `maps.google.com` | [Privacidad](https://policies.google.com/privacy) · [Términos](https://policies.google.com/terms) |
| YouTube/Vimeo/embeds | Contenido insertado por el editor | El navegador carga el iframe del proveedor | El proveedor | Las políticas del proveedor |

Notas:

- El correo de formularios usa `wp_mail()`; el proveedor de correo lo define el
  hosting/sitio, no el plugin.
- La traducción automática con Google Translate es una herramienta de
  desarrollo; **no se ejecuta ni se envía en el paquete de producción**.
- Si añades una integración nueva, actualiza esta tabla, `readme.txt` y la
  política de privacidad antes de publicar.

## 5. Privacidad y GDPR

- [ ] Publica una política de privacidad del **sitio del vendedor** y enlázala en
      el readme/checkout. Hoy no hay una URL pública en el repositorio: es un
      pendiente de operaciones.
- [ ] Declara: envíos de formularios, archivos privados, cookies A/B y de
      consentimiento, logs de auditoría, licencia (email, clave, URL) y datos
      enviados a integraciones.
- [ ] Retención por defecto: envíos 365 días, auditoría 90 días, cookies A/B 30
      días. Documenta cómo cambiarla.
- [ ] DSAR: la pantalla de envíos permite exportar/borrar por email. Enlaza el
      procedimiento.
- [ ] No incluyas datos personales en logs, ejemplos, capturas ni fixtures.
- [ ] Si usas reCAPTCHA, Mailchimp, ConvertKit, ActiveCampaign, Brevo o EDD,
      firma/verifica sus DPA y enlaza sus políticas.
- [ ] Añade consentimiento de cookies si la analítica/A-B lo requiere; el plugin
      ya sirve A sin cookie si no hay consentimiento.

## 6. Build para WordPress.org

El build comercial y el de WordPress.org deben salir del mismo commit, con una
lista de exclusión explícita. Propuesta (pendiente de implementar; **no** se ha
tocado el empaquetado en 2.5.0):

1. Compilar `npm run build:wp`.
2. Copiar solo runtime: `velocity-builder.php`, `uninstall.php`, `includes/`,
   `assets/`, `dist-wp/`, `languages/`, plantillas y `readme.txt`.
3. Excluir la capa comercial:
   - `includes/features/licensing.php`
   - `includes/admin/license.php`
   - el `require_once` y el menú correspondientes
   - los filtros de actualización
4. Verificar que la edición WP.org no tiene constantes, menús ni llamadas a
   `edd-sl`.
5. Pasar Plugin Check, PHPCS/PHPStan y la suite de integración sobre **ese**
   paquete, no solo sobre el comercial.
6. Generar `velocity-builder-wporg.zip` y su SHA-256.

Si no se quiere mantener dos builds, la alternativa es no publicar en WordPress.org
y vender solo por tienda propia. Lo que **no** es aceptable es enviar el cliente
EDD al directorio y esperar que la revisión lo ignore.

## 7. Proceso de envío

1. Crear cuenta en WordPress.org y completar el perfil de desarrollador.
2. Enviar el ZIP en el formulario de plugins; esperar la revisión (puede tardar
   semanas).
3. Responder a las observaciones del revisor; no discutas el cumplimiento,
   corrige o explica con evidencia.
4. Si se aprueba, recibirás acceso SVN:
   ```bash
   svn co https://plugins.svn.wordpress.org/velocity-builder/ velocity-builder-svn
   ```
5. Copiar el contenido a `trunk/`, añadir archivos nuevos con `svn add`, commit.
6. Crear el tag de release:
   ```bash
   svn cp trunk tags/2.5.0
   svn ci -m "Release 2.5.0"
   ```
7. Subir icono, banner y capturas a `assets/` (no a `trunk/`).
8. Verificar la ficha pública, la versión, el changelog y la descarga.
9. Actualizar `Stable tag` en `trunk/readme.txt` y repetir el ciclo en cada
   release.

No subas `dist-plugin/`, `node_modules/`, `vendor/` de desarrollo, `tests/`,
`docs/` ni `agents/` al SVN.

## 8. Qué no hacer

- **No** incluir un actualizador propio ni llamar a una tienda para actualizar.
- **No** hacer “phone home” ni telemetría sin consentimiento y divulgación.
- **No** bloquear funciones con una licencia en la edición WP.org.
- **No** incluir trialware, código ofuscado o funcionalidad “premium” oculta.
- **No** cargar JS/CSS desde CDNs externos; inclúyelos localmente.
- **No** insertar iframes de administración o paneles remotos.
- **No** rastrear usuarios, ni usar píxeles/analítica sin consentimiento.
- **No** cambiar el estado de otros plugins ni instalar plugins/temas.
- **No** mostrar avisos invasivos, popups de marketing ni “powered by”
  obligatorios.
- **No** incluir enlaces de afiliado ocultos.
- **No** declarar `Tested up to` sin haber probado esa versión.
- **No** incluir `tests/`, `docs/`, `node_modules/` o `vendor/` de desarrollo.
- **No** enviar la clave de licencia a terceros ni registrarla en logs.
- **No** usar `VELOCITY_LICENSE_DEV_MODE` en producción.

## 9. Checklist final antes de enviar

- [ ] **B** Paquete WP.org sin cliente EDD ni filtros de actualización propia.
- [ ] **B** `readme.txt` válido y con servicios externos divulgados.
- [ ] **B** GPLv2+ coherente en cabecera, readme y composer.
- [ ] **B** `Stable tag` = versión del plugin.
- [ ] **B** ZIP < 10 MB, instalable, sin carpetas de desarrollo.
- [ ] **B** Plugin Check sin errores.
- [ ] **B** PHPCS/PHPStan y tests de integración en verde sobre el paquete WP.org.
- [ ] **B** Assets y capturas en `/assets`, con pies de foto.
- [ ] **A** Enlace público al código fuente y instrucciones de build.
- [ ] **A** Política de privacidad pública y enlaces a servicios.
- [ ] **A** Revisión de textos en español/inglés y capturas sin datos reales.
- [ ] **A** Plan de soporte en foros y tiempos de respuesta.

> La revisión de WordPress.org es manual y puede rechazar un plugin por un riesgo
> no listado aquí. Si hay dudas, consulta las guías oficiales y al equipo de
> plugins antes de enviar; no publiques el paquete comercial “a ver si pasa”.
