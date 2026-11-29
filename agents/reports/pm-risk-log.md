# PM · Registro de riesgos — Velocita Builder

Actualizado: 28/11/2026. Revisión obligatoria al cerrar cada hito del
`PLAN-ETAPAS.md` (H1–H8). Sin fechas inventadas: se revisa por hito.

## Escalas

- **Probabilidad:** Baja (<20 %), Media (20–60 %), Alta (>60 %).
- **Impacto:** Bajo (molestia), Medio (retrasa un hito), Alto (bloquea release o
  pérdida de datos/seguridad).
- **Estado:** Abierto · Mitigado · Aceptado · Cerrado.
- **Prioridad:** P0 (bloquea release), P1 (bloquea etapa), P2 (vigilar).

## Top 10 riesgos

| # | Riesgo | Prob. | Impacto | Mitigación | Dueño | Estado |
|---|---|---|---|---|---|---|
| R1 | **Pérdida de datos en autosave**: guardar sin cambios, guardar la página equivocada al cambiar de página o mostrar “Guardado” sin respuesta del servidor. | Alta | Alto | Stage 1B: `isDirty`, captura de página al programar, estado `idle/saving/saved/error`, borrador local y aviso al salir. Test de guardar → recargar → recuperar. | Dev + QA | **Abierto (P0)** |
| R2 | **Sin tests E2E de navegador**: la regresión se detecta tarde, en staging o en producción; los tests PHP no cubren el editor. | Alta | Alto | Añadir un E2E mínimo en 1C (abrir, editar, guardar, recargar, cambiar de página). Mientras tanto, checklist manual firmada y grabación de la reproducción. | QA + Dev | **Abierto (P0)** |
| R3 | **Payload del editor**: un cambio en el JSON inicial, tipos o guardado parcial corrompe páginas existentes sin aviso. | Media | Alto | Validación estricta servidor (ya en 1A), versión de esquema, prueba con páginas reales antes/después, backup previo y round-trip de guardado. Refactor del payload fuera de la Etapa 1. | Dev | **Abierto (P0)** |
| R4 | **CI nunca ejecutado**: el workflow existe pero `main` va 1 commit por delante y no hay runs; el “gate CI verde” no tiene evidencia. | Alta | Alto | Hacer push del commit, ejecutar CI, descargar el ZIP del run y archivar la URL. Protección de rama para no publicar con CI rojo. | Dev | **Abierto (P0)** |
| R5 | **Documentación desfasada**: `DOCUMENTACION.md` dice 47 widgets, el checklist 61 y el producto tiene 81; confunde a soporte y a QA. | Alta | Medio | Sincronizar conteos y secciones en 1C; añadir verificación de docs al checklist de release; `CHANGELOG.md` desde este release. | PM + Dev | **Abierto (P1)** |
| R6 | **PII en formularios**: submissions con datos personales sin retención, exportación ni borrado definidos; riesgo legal y de privacidad. | Media | Alto | Definir retención y acceso (D6), limitar exportación por capability, documentar en aviso de privacidad y añadir borrado por formulario. | PO + Dev | **Abierto (P1)** |
| R7 | **Bus factor 1**: un solo mantenedor conoce backend, editor, build y despliegue; enfermedad o ausencia detiene el release. | Alta | Alto | Documentar runbook de build/deploy/rollback, revisiones cruzadas por rol, decisiones en `PLAN-ETAPAS.md` y este log. Formar a un segundo responsable. | PM | **Abierto (P1)** |
| R8 | **Sin staging dedicado ni rollback probado**: se valida en el sitio actual; un fallo de release afecta contenido real. | Media | Alto | Decidir D5; backup verificado antes de cada deploy y rollback ensayado en staging antes del `GO`. | Dev + PM | **Abierto (P1)** |
| R9 | **Superficie de seguridad**: código global/CSS/JS, popups, REST y formularios son vectores de XSS/CSRF/bypass si se relaja un check. | Media | Alto | Mantener nonce + capability + sanitización en cada endpoint; tests de redirect, popups y rate limit; revisión de seguridad como gate de release. | Dev + QA | **Mitigado parcial** |
| R10 | **Identidad de release confusa**: versión `1.0.0` prematura, licencia/distribución sin decidir y sin `readme.txt`; expectativas incorrectas. | Media | Medio | Resolver D1/D2 antes del RC; unificar versión en `package.json`, cabecera y docs; no usar marcas de terceros en la distribución. | PM + PO | **Abierto (P1)** |

## Los 3 que más bloquean el release

1. **R1 · Pérdida de datos** — es el NO-GO declarado; sin 1B no hay release,
   aunque todo lo demás esté verde.
2. **R3 · Payload del editor** — un fallo aquí convierte el release en pérdida
   de contenido de clientes; exige round-trip con páginas reales y backup.
3. **R2/R4 · Verificación sin evidencia** — sin E2E y sin un run de CI sobre el
   commit de release, el `GO` sería una opinión, no un hecho.

## Riesgos aceptados conscientemente (vigilar)

- **Bundle del editor** por encima del ideal: se mide, no se optimiza en 1.0.
- **IA deshabilitada**: se mantiene con motivo visible; no se promete endpoint.
- **RTL y multisite** fuera de 1.0 salvo que el PO los reclasifique.
- **Cobertura A11y parcial**: se documenta como limitación conocida.

## Registro de cambios

| Hito | Qué se revisó | Decisión |
|---|---|---|
| H1 (1A cerrada) | R1–R10 con evidencia de deploy | Se abre 1B; release sigue NO-GO por R1, R2, R3 y R4 |

## Reglas de seguimiento

- Un riesgo P0 no se cierra sin evidencia reproducible adjunta.
- Todo riesgo nuevo entra con dueño y siguiente hito de revisión.
- Los riesgos aceptados se revisan en cada RC, no se olvidan.
- Si un P0 cambia de estado, se actualiza este archivo y `PLAN-ETAPAS.md`.
