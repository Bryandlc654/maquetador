# Backlog 1.9 — Product Owner

Base 1.8.0 (MCP endurecido, 13 tools, 93 widgets, 34 E2E).

## 1. Estado

- **Listo:** editor con 93 widgets y paridad PHP, Theme Builder, popups, formularios, 24 widgets Woo, design system con clases/variables/kits, roles, landings, zoom 400 % y móvil (1.6.3).
- **Listo como infraestructura:** MCP con 13 tools, app passwords, read-only y publicación off por defecto. Nadie ha demostrado todavía que un agente construya una página correcta.
- **Beta:** A/B (una variante, sin significancia, PHP por visita) y consentimiento propio, que no es CMP. Multisite/RTL siguen sin red ni locale reales.
- **Falta de verdad:** cero kits (sigue abriendo en lienzo vacío) y cero traducciones: solo POT de 1.486 cadenas.
- **Deuda:** el boot pide todos los posts editables (`app.php:382`) y `list-widgets` solo devuelve nombres de tipo, sin props ni defaults.

## 2. Decisión 1.9.0: (a) kits + esquemas MCP

**Elijo (a).** Convierte dos inversiones ya pagadas en valor visible: 93 widgets (activación humana) y el MCP de 1.7–1.8 (corrección del agente).

- **(b) paginación:** riesgo latente, sin incidencias registradas; cabe como hardening en 1.9.1 (S).
- **(c) i18n:** necesita copy congelado; los kits lo cambian y obligaría a retraducir.
- **(d) Woo:** depende del lenguaje visual de los kits y es la superficie más frágil. Va después, con QA dedicada.

**Alcance mínimo 1.9.0:** esquema por widget (props, defaults y claves de estilo permitidas) expuesto en `list-widgets` y validado en `manage-elements` con 422 por campo; 4 kits (landing, corporativo, blog, tienda); entrada de onboarding con tres caminos.

**Aceptación medible:**
- 93/93 widgets con esquema y `schemaVersion`; diff CI entre `src/data.ts` y MCP = 0.
- 10 árboles inválidos devuelven 422 con widget y campo; 0 props ignoradas en silencio.
- Agente construye sección + 5 widgets desde prompt en ≥4 de 5 ejecuciones sin corrección.
- 4 kits importan en sitio limpio con 0 warnings e inserción ≤3 s; axe 0 en 3 breakpoints.
- Usuario nuevo publica home en ≤10 min (5 personas); 34 E2E + 81 PHP en verde.

## 3. Backlog 1.9–1.10

| Release | Ítem | Esf. | Depende de |
|---|---|---|---|
| 1.9.0 | Esquemas MCP + validación | M | — |
| 1.9.0 | 4 kits + onboarding | M | — |
| 1.9.1 | 4 kits restantes | S | 1.9.0 |
| 1.9.1 | Paginación de listados (50/pág.) | S | — |
| 1.9.2 | i18n real: `_n`/`_x`, EN 100 %, RTL `ar_SA` | M | copy congelado |
| 1.9.3 | A11y runtime con NVDA/VoiceOver | S/M | — |
| 1.10.0 | 4 plantillas Woo (shop, single, cart, checkout) | M/L | kits |

## 4. Qué NO entra

- **Más widgets y Lottie/Video Playlist:** 93 ya cuestan 465 renders; Lottie rompe los 0 KB de JS y Video Playlist es otro producto.
- **Más tools MCP, OAuth o SSE:** 13 tools sin esquemas ya generan errores; primero adopción.
- **CMP certificado, canvas oscuro, sitemap/schema nativos, permisos por página:** duplican plugins o no tienen demanda pagando.
- **Rediseño de UI:** sin evidencia de que el problema sea visual.

## 5. Éxito y riesgos

**Éxito 1.9.0:** 100 % de widgets con esquema; 0 props inválidas silenciosas; ≥80 % de construcciones de agente válidas a la primera; 4 kits usados en ≥30 % de instalaciones nuevas (medible por importaciones); tiempo hasta primera publicación ≤10 min; sin regresiones en E2E, PHP ni axe.

**Riesgos:**
1. **Kits mediocres** dañan la percepción más que el lienzo vacío → revisión de diseño externa y gate axe antes de publicar.
2. **Deriva TS/PHP** del esquema → generador en CI, no mantenimiento manual.
3. **Secuestro del roadmap por el MCP** (peticiones de tools) → congelar en 13 hasta medir adopción.
4. **Paginación postergada** → si un sitio con 1.000+ páginas reporta lentitud, se adelanta como parche de 1.9.0.
5. **Copy congelado tarde** → bloquea i18n; congelar al cerrar 1.9.0, no al empezar 1.9.2.
