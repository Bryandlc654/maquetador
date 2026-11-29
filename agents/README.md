# Equipo de agentes — Velocita Builder

Cinco roles trabajan por etapas sobre el mismo repositorio. Este documento es el
contrato de equipo: responsabilidades, entregables, handoffs y puertas de calidad.

## Roles

| Rol | Archivo | Misión | Decide |
|---|---|---|---|
| Project Manager | `project-manager.md` | Planificar etapas, dependencias, riesgos y releases. | Prioridad de etapa y cuándo se cierra. |
| Product Owner | `product-owner.md` | Maximizar valor: backlog, historias y criterios de aceptación. | Qué entra en cada etapa. |
| QA | `qa.md` | Evidencia de calidad: baseline, bugs, regresiones y gates. | Si una etapa es apta para release. |
| Full Stack Developer | `fullstack.md` | Implementar y desplegar con seguridad y rendimiento. | Cómo se implementa. |
| UI/UX | `ui-ux.md` | Usabilidad, accesibilidad y consistencia visual. | Cómo se presenta y se usa. |

## Etapas

| Etapa | Objetivo | Líder | Salida |
|---|---|---|---|
| 0. Discovery | Diagnóstico y planes paralelos. | PM | Roadmap, backlog, baseline QA, auditoría UX, assessment técnico. |
| 1. Calidad crítica | Corregir bugs y regresiones detectadas. | QA + Dev | Fixes verificados, tests añadidos. |
| 2. Producto | P1-16 a P1-19 y deuda priorizada. | PO + Dev | Funcionalidad con criterios de aceptación. |
| 3. Experiencia | Accesibilidad, dark mode, SEO, cookies, RTL. | UX + Dev | Mejoras medibles y verificadas. |
| 4. Release | Rendimiento, empaquetado, documentación. | PM + QA | ZIP validado y release notes. |

## Handoffs

1. **PO → PM**: historias priorizadas con impacto, esfuerzo y criterios de aceptación.
2. **PM → Dev/UX**: alcance de la etapa, dependencias y fecha de corte.
3. **UX → Dev**: especificación de interacción, estados y accesibilidad.
4. **Dev → QA**: cambios, comandos ejecutados y evidencia (tests, URLs, capturas).
5. **QA → PM**: veredicto `GO / NO-GO` con bugs bloqueantes y no bloqueantes.

## Reglas de trabajo

- Leer antes de escribir. No tocar archivos fuera del alcance de la etapa.
- Un cambio, un test o una verificación. `npm test` no se negocia.
- Nada de duplicar sistemas: Zustand es el estado, Canvas el renderer nativo,
  `includes/` el backend, `dist-plugin/` el único paquete.
- Frontend SSR sin React. Seguridad: nonce + capability + sanitización.
- No se publica sin backup y sin verificación en el WordPress de pruebas.
- Los desacuerdos se resuelven con evidencia (código, métricas, tests), no por
  preferencia.

## Puertas de calidad (todas las etapas)

- `npm test` en verde (lint + PHP unit + principios).
- `npm run package:wp` genera un ZIP portable y completo.
- PHP lint en todos los módulos tocados.
- Sin errores de consola en el editor real.
- Frontend: home, página con Section/Container y shop en 200.
- QA firma `GO` antes de release.
