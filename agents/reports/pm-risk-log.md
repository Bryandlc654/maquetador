# PM · Registro de riesgos — Velocita Builder

Actualizado: 10/12/2026 (cierre 1.8.0). Revisión obligatoria al cerrar cada hito
del `PLAN-ETAPAS.md` (H1–H14). Sin fechas inventadas: se revisa por hito.

## Escalas

- **Probabilidad:** Baja (<20 %), Media (20–60 %), Alta (>60 %).
- **Impacto:** Bajo (molestia), Medio (retrasa un hito), Alto (bloquea release o
  pérdida de datos/seguridad).
- **Estado:** Abierto · Mitigado · Aceptado · Cerrado.
- **Prioridad:** P0 (bloquea release), P1 (bloquea etapa), P2 (vigilar).

## Registro de riesgos (R1–R16)

| # | Riesgo | Prob. | Impacto | Mitigación y evidencia | Dueño | Estado |
|---|---|---|---|---|---|---|
| R1 | **Pérdida de datos en autosave**: guardar sin cambios, guardar la página equivocada o mostrar “Guardado” sin respuesta del servidor. | Baja | Alto | **Cerrado en 1B**: `isDirty`, captura de página al programar, estado `idle/saving/saved/error`, borrador local y aviso al salir; QA real en `qa-stage1b-autosave.md`. Sin regresiones en 1.2–1.8.0 (1.6.3 cambió la consulta del summary, no el guardado). | Dev + QA | **Cerrado (P2 residual)** |
| R2 | **Cobertura E2E incompleta**: la regresión se detecta tarde y el E2E no corre en CI. | Media | Medio | **Rebajado**: 34 tests en 6 specs (a11y con 6 pantallas admin, dark mode, editor, MCP, móvil, widgets). Huecos: el workflow `ci.yml` no ejecuta Playwright (falta staging y credenciales), sin publicar → recargar y `a11y.spec` excluye `#canvas-inner`. | QA + Dev | **Mitigado (P2)** |
| R3 | **Payload del editor**: un cambio en el JSON inicial, tipos o guardado parcial corrompe páginas existentes sin aviso. | Baja | Alto | **Rebajado**: 1.3 dejó resúmenes + detalle bajo demanda (`pages_payload_version: 2`) y 1.6.3 quitó el meta de elementos del summary (50 MB → 24 KB en 500 páginas); 81 tests PHP y `tests/wp/pages-lazy.php` cubren hidratación y permisos. Sin incidentes en 1.4–1.8.0. El fallo de hidratación vive en R12. | Dev | **Mitigado (P2)** |
| R4 | **CI sin ejecución registrada**: el gate “CI verde” no tenía evidencia. | Baja | Alto | **Cerrado**: runs success de 1.6.3 a 1.8.0 (`48429074523`, `48470609293`, `48472877013`, `48478860600`); `main` al día. Residual verificado el 10/12: la rama **no tiene protección** (HTTP 404) → gate manual pre-push en `pm-release.md`. | Dev | **Cerrado (residual P2)** |
| R5 | **Documentación desfasada**: conteos de widgets/tests distintos entre docs, checklist y producto. | Baja | Medio | **Cerrado**: `DOCUMENTACION.md`, `readme.txt`, `CHANGELOG.md`, checklist y cabecera coinciden en 93 widgets / 81 tests / 1.8.0; el checklist ya dice 93 en §0, §1 y §8. Vigilar solo al añadir tools o widgets. | PM + Dev | **Cerrado** |
| R6 | **PII en formularios**: submissions con datos personales sin retención, exportación ni borrado definidos. | Media | Alto | Definir retención y acceso (D6), limitar exportación por capability, borrado por formulario y aviso de privacidad. Sin cambios desde 1.0; MCP no expone submissions. | PO + Dev | **Abierto (P1)** |
| R7 | **Bus factor 1**: un solo mantenedor conoce backend, editor, build y despliegue. | Alta | Alto | Runbook de deploy/rollback en `pm-1.9-plan.md`; decisiones en plan y este log. La superficie creció con MCP: el runbook debe incluir revocación de app passwords. Falta un segundo responsable formado. | PM | **Abierto (P1)** |
| R8 | **Rollback no ensayado**: se publica sobre staging real y no hay restore probado. | Media | Alto | D5 resuelta de facto (staging `darkblue-flamingo-706734`, E2E sin publicar). Cuatro releases desde 1.6.3 sin incidente, pero la restauración de plugin + backup sigue sin ensayo documentado. | Dev + PM | **Abierto (P1)** |
| R9 | **Superficie de seguridad**: código global/CSS/JS, popups, REST, formularios, A/B y ahora MCP. | Media | Alto | **Rebajado en 1.8**: MCP solo con Application Password (401 con cookie), rate limit 120/30 por minuto, payload 2 MB, profundidad 32, tipos permitidos, publicación off por defecto y 19 tests de seguridad. Mantener `code` para HTML/shortcode y revisar cada tool nueva. | Dev + QA | **Mitigado (P2)** |
| R10 | **Identidad de release confusa**: versión/licencia/distribución incoherentes. | Baja | Medio | **Cerrado**: 1.8.0 coherente en `package.json`, cabecera, `readme.txt`, `CHANGELOG.md` y tag `v1.8.0`; GPLv2+. Residual: canal de distribución (WP.org vs venta directa) sigue en D2. | PM + PO | **Cerrado (residual P2)** |
| R11 | **A/B y privacidad/cachés**: cookie de 30 días, métricas sin retención y consentimiento `analytics`; una caché de página completa desactiva el experimento y el `noindex` de la variante puede filtrarse. | Media | Alto | 1.6.3 añadió capability `builder`, validación de que el control es página y tests de nonce/URLs. Falta lo esencial: retención y borrado de `velocita_ab_stats` (D8), consentimiento probado con caché activa y aviso de privacidad. | PO + Dev | **Abierto (P1)** |
| R12 | **Carga perezosa bajo fallo REST**: si el detalle no hidrata (REST 500/timeout y AJAX caído), edición y autosave quedan bloqueados. | Media | Medio | Hay overlay con reintento y `tests/wp/pages-lazy.php` cubre jerarquía y permisos, pero no inyecta fallos. Añadir timeout explícito, E2E con 500 simulado y log con `post_id`; no bloquear página nueva/local. | Dev + QA | **Abierto (P2)** |
| R13 | **Complejidad del catálogo (93 widgets)**: cada widget multiplica paridad editor↔PHP, CSS/JS condicional y accesibilidad. | Alta | Medio | Catálogo congelado desde 1.6 (solo fixes) y `widgets.php` en 93/465/0 como gate. La presión vuelve con los esquemas MCP (R15): un widget con controles nuevos debe actualizar tres lados. | Dev + QA | **Abierto (P2)** |
| R14 | **Kits de contenido**: importar kits (propios o de terceros) añade HTML/CSS/licencias de dudosa procedencia, IDs que colisionan y la expectativa de “funciona como Elementor kits”. | Media | Alto | Kits solo desde fuentes propias y versionadas; pasar cada kit por el import v1 con backup y preview; allowlist de tipos y sanitización ya existente; declarar límites (sin licencias de terceros) en notas. Gate W1 de 1.9. | PO + Dev + UX | **Abierto (P1)** |
| R15 | **Catálogo de esquemas desincronizado**: `list-widgets` solo devuelve tipos (sin controles), así que clientes MCP adivinan settings; al publicar esquemas, JS/PHP/MCP/docs pueden divergir con 93 widgets. | Alta | Alto | Definir el contrato (D11), generar el esquema desde una fuente única y añadir test de paridad esquema↔registro en CI; versión de esquema y error claro ante control inválido. Gate W2 de 1.9. | Dev + QA | **Abierto (P1)** |
| R16 | **MCP v2 y compatibilidad de clientes**: el protocolo evoluciona (hoy 2025-06-18), los clientes (Claude, Cursor, Codex) cambian y no hay OAuth propio ni SSE/batch. | Media | Medio | Fijar la versión negociada y probar `initialize`/`tools/list` con dos clientes reales por release; documentar límites; no prometer OAuth ni streaming; mantener el servidor independiente de easy-mcp. | Dev + PM | **Abierto (P2)** |

## Los 3 que más bloquean el release

1. **R14 · Kits de contenido** — es el workstream estrella de 1.9 y el único que
   puede introducir contenido de terceros; sin alcance y licencias definidos, no
   se publica.
2. **R15 · Esquemas desincronizados** — si el contrato MCP no nace de una fuente
   única, cada widget nuevo rompe clientes en silencio.
3. **R11 · Privacidad de A/B** — sigue siendo la única exposición legal viva;
   exige D8 antes de 1.9.

## Riesgos aceptados conscientemente (vigilar)

- **Bundle del editor** por encima del ideal: se mide; solo se optimiza si W3 lo
  demuestra necesario.
- **IA deshabilitada**: MCP es la vía de automatización; no se promete endpoint
  de IA generativa.
- **Multisite y locale RTL**: cubiertos por código y tests, sin QA en red real.
- **A11y sin lector de pantalla**: axe 0 y zoom 400 % probados; NVDA/VoiceOver
  pendientes desde 1.7.
- **E2E fuera de CI**: se acepta con gate manual pre-release.
- **Rama sin protección**: se acepta con gate manual hasta tener un segundo
  mantenedor.
- **MCP sin OAuth/SSE**: se declara como límite v1 en docs y notas.

## Registro de cambios

| Hito | Qué se revisó | Decisión |
|---|---|---|
| H1 (1A cerrada) | R1–R10 con evidencia de deploy | Se abre 1B; release NO-GO por R1, R2, R3 y R4 |
| H4/H5 (1.0.0) | R1–R10 tras Stage 1B/1C, 2 y 3 | Release 1.0.0 `GO`; R1/R2/R4 pasan a seguimiento |
| 1.6.2 | R1–R10 con 20/20 E2E, axe 0, 63 PHP | R1, R4 y R10 cerrados; R2/R3 rebajados; entran R11–R13 |
| 1.8.0 (H11) | R1–R13 con 34 E2E, 81 PHP, CI `48478860600` y 13 tools | R5 y R9 cerrados/rebajados; R4 y R10 confirmados; R12 baja a P2; entran R14–R16 |
| H12 (1.9 abierta) | R14–R16 con dueño y gate | 1.9 no se abre sin D10/D11/D12 y sin plan firmado |

## Reglas de seguimiento

- Un riesgo P0 no se cierra sin evidencia reproducible adjunta.
- Todo riesgo nuevo entra con dueño y siguiente hito de revisión.
- Los riesgos aceptados se revisan en cada RC, no se olvidan.
- Si un P0 cambia de estado, se actualiza este archivo y `PLAN-ETAPAS.md`.
