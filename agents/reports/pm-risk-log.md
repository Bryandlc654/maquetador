# PM · Registro de riesgos — Velocita Builder

Actualizado: 29/11/2026 (cierre 1.6.2). Revisión obligatoria al cerrar cada hito
del `PLAN-ETAPAS.md` (H1–H11). Sin fechas inventadas: se revisa por hito.

## Escalas

- **Probabilidad:** Baja (<20 %), Media (20–60 %), Alta (>60 %).
- **Impacto:** Bajo (molestia), Medio (retrasa un hito), Alto (bloquea release o
  pérdida de datos/seguridad).
- **Estado:** Abierto · Mitigado · Aceptado · Cerrado.
- **Prioridad:** P0 (bloquea release), P1 (bloquea etapa), P2 (vigilar).

## Registro de riesgos (R1–R13)

| # | Riesgo | Prob. | Impacto | Mitigación y evidencia | Dueño | Estado |
|---|---|---|---|---|---|---|
| R1 | **Pérdida de datos en autosave**: guardar sin cambios, guardar la página equivocada o mostrar “Guardado” sin respuesta del servidor. | Baja | Alto | **Cerrado en 1B**: `isDirty`, captura de página al programar, estado `idle/saving/saved/error`, borrador local, aviso al salir; QA real y `qa-stage1b-autosave.md`. Sin regresiones en 1.2–1.6.2. Residual: el E2E no publica → recargar (vive en R2). | Dev + QA | **Cerrado (P2 residual)** |
| R2 | **Cobertura E2E incompleta**: la regresión se detecta tarde y el E2E no corre en CI. | Media | Medio | **Rebajado**: 20 tests en 3 specs (editor, widgets, a11y), 13 de interacción, login único con storage state y `data-vb-dropzone`. Huecos: CI sin staging (`VB_E2E_BASE_URL` + credenciales), sin publicar/recargar, `DragEvent` sintético con `clientX/Y = 0` y `a11y.spec` excluye `#canvas-inner`. | QA + Dev | **Mitigado (P2)** |
| R3 | **Payload del editor**: un cambio en el JSON inicial, tipos o guardado parcial corrompe páginas existentes sin aviso. | Baja | Alto | **Rebajado**: 1.3 dejó resúmenes + detalle bajo demanda (`pages_payload_version: 2`, 2.105 B → 193 B), validación estricta en servidor y 63 tests PHP; sin incidentes en 1.4–1.6.2. El fallo de hidratación se separa en R12. | Dev | **Mitigado (P2)** |
| R4 | **CI sin ejecución registrada**: el gate “CI verde” no tenía evidencia. | Baja | Alto | **Cerrado**: runs success `46250439188` (1.6.0), `46277619865` (1.6.1) y `46282909734` (1.6.2); `main` sincronizada (0/0). Residual verificado el 29/11: la rama **no tiene protección** (HTTP 404) → se compensa con el gate manual de `pm-release.md`. | Dev | **Cerrado (residual P2)** |
| R5 | **Documentación desfasada**: conteos de widgets/tests distintos entre docs, checklist y producto. | Media | Medio | **Rebajado**: `DOCUMENTACION.md` (93 widgets, 63 tests), `readme.txt` (Stable tag 1.6.2) y `CHANGELOG.md` coinciden. Pendiente real: `CHECKLIST-PARIDAD-ELEMENTOR.txt` conserva “61 widgets” en §0, §1 y §8 (fuera de P1-19). | PM + Dev | **Abierto (P2)** |
| R6 | **PII en formularios**: submissions con datos personales sin retención, exportación ni borrado definidos. | Media | Alto | Definir retención y acceso (D6), limitar exportación por capability, borrado por formulario y aviso de privacidad. No hay cambios desde 1.0. | PO + Dev | **Abierto (P1)** |
| R7 | **Bus factor 1**: un solo mantenedor conoce backend, editor, build y despliegue. | Alta | Alto | Runbook iniciado en `pm-1.7-plan.md` (deploy/rollback paso a paso); decisiones registradas en plan y este log. Falta un segundo responsable formado. | PM | **Abierto (P1)** |
| R8 | **Rollback no ensayado**: se publica sobre staging real y no hay restore probado. | Media | Alto | **Rebajado**: D5 resuelta de facto (staging `darkblue-flamingo-706734`, usado por E2E, sin tocar páginas reales). Falta ensayar restauración de plugin + backup antes del `GO` de 1.7. | Dev + PM | **Abierto (P1)** |
| R9 | **Superficie de seguridad**: código global/CSS/JS, popups, REST, formularios y ahora A/B son vectores de XSS/CSRF/bypass. | Media | Alto | Nonce + capability + sanitización en cada endpoint; tests de redirect, popups, rate limit y A/B; añadir al alcance de revisión los endpoints nuevos de hidratación y el hit de A/B. | Dev + QA | **Mitigado parcial** |
| R10 | **Identidad de release confusa**: versión/licencia/distribución incoherentes. | Baja | Medio | **Cerrado**: 1.6.2 coherente en `package.json`, cabecera, `readme.txt` y docs; GPLv2+; D1 resuelta. Residual: canal de distribución (WP.org vs venta directa) sigue en D2. | PM + PO | **Cerrado (residual P2)** |
| R11 | **A/B y privacidad/cachés**: cookie de 30 días, métricas de impresiones/conversiones y consentimiento `analytics`; una caché de página completa desactiva el experimento y el `noindex` de la variante puede filtrarse a buscadores; los datos no tienen retención definida. | Media | Alto | Fijar retención y borrado de `velocita_ab_stats` (D8); exigir consentimiento antes de asignar cookie; mantener `noindex` + canonical al control; documentar que page cache invalida el test; probar con caché activa y con consentimiento denegado; añadir el aviso de privacidad al alcance de W4. | PO + Dev | **Abierto (P1)** |
| R12 | **Carga perezosa bajo fallo REST**: si el detalle de página no hidrata (REST 500/timeout y AJAX de fallback caído), la edición y el autosave quedan bloqueados y el usuario ve el editor inservible. | Media | Alto | Overlay de error con reintento (ya existe), timeout explícito, fallback AJAX probado y no bloquear página nueva/local; añadir E2E con 500 simulado en hidratación; registrar el error con `post_id` para diagnóstico. | Dev + QA | **Abierto (P1)** |
| R13 | **Complejidad del catálogo (93 widgets)**: cada widget nuevo multiplica paridad editor↔PHP, CSS/JS condicional, accesibilidad y documentación; el riesgo de regresión crece más rápido que la suite. | Alta | Medio | Congelar altas en 1.7 (solo fixes); mantener `widgets.php` en 93/465/0 como gate; checklist de 11 puntos por widget (sección 7 del checklist); carga condicional de CSS/JS ya en uso; auditar peso y axe por widget en W3. | Dev + QA | **Abierto (P2)** |

## Los 3 que más bloquean el release

1. **R11 · Privacidad de A/B y cachés** — es lo único con exposición legal y de
   indexación; sin retención, consentimiento probado y límites escritos, 1.7 no
   se publica como “listo para clientes”.
2. **R12 · Hidratación bajo fallo REST** — convierte un fallo de red en un editor
   bloqueado; exige E2E con 500 simulado antes del `GO`.
3. **R2/R13 · Regresión sin red de seguridad** — el E2E no corre en CI y el
   catálogo sigue creciendo; ambos se mitigan con el gate de H10.

## Riesgos aceptados conscientemente (vigilar)

- **Bundle del editor** por encima del ideal: se mide; solo se optimiza si W2 lo
  demuestra necesario.
- **IA deshabilitada**: se mantiene con motivo visible; no se promete endpoint.
- **Multisite real y locale RTL**: cubiertos por código y tests, sin QA en una
  red real de 2+ subsitios (W1/W3 pueden recortarlo por escrito).
- **Cobertura A11y parcial**: auditada 2.2 AA y axe 0, pero sin NVDA/zoom real
  hasta W3.
- **E2E no cubre publicar**: se acepta temporalmente porque el flujo de guardado
  tiene tests de integración WP y QA manual firmada.
- **Rama sin protección**: se acepta con gate manual pre-push hasta que exista
  un segundo mantenedor.

## Registro de cambios

| Hito | Qué se revisó | Decisión |
|---|---|---|
| H1 (1A cerrada) | R1–R10 con evidencia de deploy | Se abre 1B; release NO-GO por R1, R2, R3 y R4 |
| H4/H5 (1.0.0) | R1–R10 tras Stage 1B/1C, 2 y 3 | Release 1.0.0 `GO`; R1/R2/R4 pasan a seguimiento |
| 1.6.2 (H8+) | R1–R10 con 20/20 E2E, axe 0, 63 PHP, CI `46282909734` | R1, R4 y R10 cerrados; R2/R3 rebajados; R5 y R8 rebajados; entran R11–R13 |
| H9 (1.7 abierta) | R11–R13 con dueño y gate | 1.7 no se abre sin D7/D8/D9 y sin plan firmado |

## Reglas de seguimiento

- Un riesgo P0 no se cierra sin evidencia reproducible adjunta.
- Todo riesgo nuevo entra con dueño y siguiente hito de revisión.
- Los riesgos aceptados se revisan en cada RC, no se olvidan.
- Si un P0 cambia de estado, se actualiza este archivo y `PLAN-ETAPAS.md`.
