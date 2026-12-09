# Backlog 1.7 — Product Owner

Base 1.6.2 (93 widgets, E2E 20/20).

## 1. Estado

- **Listo:** 93 widgets editor/PHP, Theme Builder, popups, formularios, 24 widgets Woo, design system, Element Manager, roles y landings.
- **Frágil:** A/B opt-in sin significancia y con PHP por visita; consentimiento propio, no CMP; multisite/RTL probados por test, no en red ni locale reales.
- **Prometido sin verificar:** WCAG 2.2 AA auditado en código y axe, pero sin NVDA/VoiceOver ni zoom 400 %.
- **Sin arranque:** la biblioteca guarda plantillas del usuario y exporta kits, pero el plugin no trae ninguno: lienzo vacío.
- **Techo:** el boot carga todos los posts editables (`posts_per_page => -1`, `app.php:381`); con miles de páginas escala mal.

## 2. Iniciativas

### I1. Kits de arranque + onboarding (1.7.0)
- Problema: 93 widgets sin punto de partida alargan el tiempo hasta publicar.
- Alcance: 8 kits (landing, corporativo, blog, tienda), primer arranque con 3 caminos y undo completo tras insertar.
- Aceptación: 8 kits importan sin warnings; insertar ≤3 s y ≤2 clics; usuario nuevo publica home en ≤10 min (5 personas); E2E 20/20.
- Esfuerzo M (el código existe; cuesta contenido y QA). Riesgo: un kit mediocre daña más que ninguno. Depende de: nada.

### I2. i18n completa (1.7.1)
- Problema: POT con 1.049 cadenas y cero traducciones; sin plurales (`_n`), sin contexto y con admin sin envolver.
- Alcance: `_n`/`_x` en editor, envolver todo el texto visible, locales JSON en CI y traducción EN.
- Aceptación: 0 cadenas hardcodeadas en 10 pantallas; EN cubre el POT; cambio a EN sin restos; RTL QA con `ar_SA`; diff de POT en CI = 0.
- Esfuerzo M. Riesgo: traducir copy que I1 cambiará. Depende de: I1 (copy congelado).

### I3. Accesibilidad runtime (1.7.2)
- Problema: se anuncia AA sin prueba con lector de pantalla ni zoom 400 %; una auditoría externa puede tumbar la afirmación.
- Alcance: NVDA y VoiceOver en 3 flujos (crear, configurar widget, publicar), zoom 400 %, fixes y checklist con evidencia.
- Aceptación: 0 bloqueos NVDA; 400 % sin contenido ni controles perdidos; 0 violaciones axe nuevas; checklist actualizado con fecha.
- Esfuerzo S/M. Riesgo: rediseñar foco en Canvas. Depende de: nada; es puerta de la promesa AA.

### I4. Plantillas WooCommerce (1.7.3)
- Problema: 24 widgets Woo, pero shop/producto/carrito/checkout se montan desde cero; ahí está el presupuesto.
- Alcance: 4 plantillas Theme Builder coherentes con los kits, sobre tienda real con variables.
- Aceptación: importan y renderizan; add-to-cart, variaciones y checkout E2E verdes; 0 notices con `WP_DEBUG`; Lighthouse móvil ≥85 en shop.
- Esfuerzo M/L. Riesgo: acoplarse a versiones de Woo. Depende de: I1.

### I5. Rendimiento de listados (1.7.0)
- Problema: consulta sin límite en cada boot; con 2.000+ páginas hay lentitud y timeouts.
- Alcance: paginación 50/página, búsqueda server-side, contador cacheado, sin `-1`.
- Aceptación: boot con 2.000 páginas ≤800 ms y payload ≤250 KB; 0 consultas sin límite; encontrar la página 1.500 en ≤1 s.
- Esfuerzo S. Riesgo: romper abrir/duplicar. Depende de: nada.

## 3. Decisiones

- **A/B: beta congelada.** Sin segmentación, variantes ni significancia. Sin datos de adopción, incompatible con caché y atado al consentimiento. Medir experimentos activos; si <5 %, retirar en 1.8.
- **Lottie: fuera.** Rompe los 0 KB de JS y añade consentimiento. Solo opt-in diferido si un cliente lo paga.
- **Video Playlist: fuera.** Reproductor propio con subtítulos y a11y es otro producto; Carrusel/Slider cubren la necesidad.

## 4. Qué NO haría

- Más widgets: 93 ya exigen 465 renders; retorno bajo y regresión alta.
- Canvas oscuro, IA real, CMP certificado, sitemap/schema nativos: duplican plugins o no hay demanda.
- Permisos por página: el Role Manager cubre el 90 %; sin clientes, solo bugs.
- Más CRM: hay 5; el soporte no compensa.

## 5. Orden

- 1.7.0: I1 + I5 en paralelo (no comparten código); congelar copy.
- 1.7.1: I2 sobre copy congelado.
- 1.7.2: I3 antes de repetir AA en marketing.
- 1.7.3: I4, línea de corte: si aprieta, pasa a 1.8.

Nada entra sin criterio medido y `npm test` en verde.
