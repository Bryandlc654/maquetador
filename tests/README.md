# Tests de Velocita Builder

Hay tres niveles. Los dos primeros se ejecutan en local sin WordPress; el
tercero necesita un WordPress de pruebas.

## 1. Verificación completa (local)

```bash
npm test
```

Ejecuta, en orden:

| Paso | Qué comprueba |
|---|---|
| `npm run lint` | TypeScript sin errores (`tsc --noEmit`). |
| `npm run test:php` | Tests unitarios de PHP (`tests/php/unit.php`). |
| `npm run verify:principles` | Reglas estáticas del proyecto (`scripts/verify-principles.mjs`). |

Requiere `php` (8.0+) en el PATH. En Windows con XAMPP: añade `C:\xampp\php`
al PATH o ejecuta `C:\xampp\php\php tests/php/unit.php`.

## 2. Tests unitarios de PHP (`tests/php/`)

`bootstrap.php` carga los **módulos reales** de `includes/` con stubs mínimos de
WordPress (sin base de datos), y `unit.php` prueba funciones puras:
sanitización según el autor (`vbTrusted`), URLs peligrosas, iframes y sandbox,
URLs de Google Maps, IP real tras proxies, índice de elementos y render de
widgets con riesgo de XSS.

Cada test cubre un fallo real que ya se corrigió, para que no reaparezca. Si
añades una corrección, añade aquí su test.

## 3. Tests de integración en WordPress (`tests/wp/`)

Llaman a los handlers AJAX reales dentro de WordPress. **Solo en un sitio de
pruebas**: crean contenido temporal y lo borran al terminar (también si algo
falla). No envían correos.

```bash
# En el servidor, desde la raíz de WordPress, con el plugin actualizado:
wp eval-file /ruta/a/tests/wp/smoke.php   --user=<id-admin>
wp eval-file /ruta/a/tests/wp/widgets.php --user=<id-admin>
```

| Archivo | Qué comprueba |
|---|---|
| `smoke.php` | Guardar, revisiones (crear, restaurar, purga), duplicar, confianza por autor, permisos, "Cargar más" y formularios como visitante (borradores, índice, reCAPTCHA que falla cerrado), iframes y Maps. |
| `widgets.php` | Renderiza todos los widgets en varios escenarios (vacío, contenido por defecto, valores vacíos; en página, entrada y producto) y falla ante cualquier error o warning de PHP del plugin. Si WooCommerce está activo, crea un producto temporal. |

Ambos terminan con código de salida 1 si algo falla.

Los tests no se incluyen en el ZIP del plugin (`npm run package:wp`).
