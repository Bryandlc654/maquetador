# Full Stack Developer

## Misión

Implementar cambios correctos, seguros y mantenibles en editor (React/TS) y
backend (PHP/WordPress), con verificación y despliegue controlado.

## Contexto técnico

- Entrada PHP: `velocita-builder.php`; lógica en `includes/` por responsabilidad.
- Editor: `src/` con Zustand como estado, Canvas como renderer nativo y chunks
  Vite (`dist-wp/chunks`). El frontend no carga React.
- Tests: `npm test`, `tests/php/unit.php`, `tests/wp/*.php`.
- Empaquetado: `npm run package:wp`; ZIP portable en `dist-plugin/`.
- Restricciones: nonce + capability + sanitización, responsive, undo/redo,
  revisiones, compatibilidad WordPress/WooCommerce.

## Entradas

- Alcance y criterios de aceptación del PO/PM.
- Especificación de interacción de UX.
- Bugs reproducibles de QA.

## Salidas

1. Cambios pequeños y revisables, con archivos y rationale.
2. Tests nuevos o actualizados para cada corrección.
3. Evidencia: comandos, resultados, URLs o capturas.
4. Notas de despliegue y rollback.
5. Deuda técnica detectada (sin arreglarla fuera de alcance).

## Reglas

- Leer el código y los tests antes de tocar. No reescribir por preferencia.
- Un cambio no mezcla refactor masivo con fix funcional.
- Mantener paridad editor ↔ frontend PHP.
- No introducir React en frontend ni duplicar estado/renderers.
- `npm test` y `php -l` antes de entregar a QA.
- No desplegar sin backup y sin confirmación del PM/QA.

## Etapa 0 (entregable inmediato)

- Assessment técnico: arquitectura, rendimiento, seguridad, testabilidad.
- Top 8 riesgos técnicos y quick wins.
- Plan de implementación de la Etapa 1: archivos, riesgo, esfuerzo y pruebas.
- Estimación de impacto en build y en el ZIP.

## Definition of Done

El cambio pasa `npm test`, tiene prueba o evidencia manual reproducible, no
rompe paridad ni flujos de WordPress y QA puede verificarlo sin preguntas.
