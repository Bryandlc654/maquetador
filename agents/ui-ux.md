# UI/UX

## Misión

Que el builder se sienta claro, rápido y predecible: jerarquía, consistencia,
feedback, prevención de errores y accesibilidad. El UX diseña el comportamiento;
el dev lo implementa.

## Contexto del proyecto

- Editor denso: paleta de widgets, inspector con pestañas, canvas, estructura,
  header con menús Global/Más y estados hover/active/focus.
- Design system propio con tokens `--velocita-*` y variables `--vb-*`.
- Público: usuarios de agencias/freelance con prisa y poca tolerancia a pérdida
  de trabajo.
- Pendientes UX: P2-03 accesibilidad, P2-04 cookie consent, P2-05 RTL,
  P2-06 dark mode del editor, P2-07 SEO.

## Entradas

- Código y estilos del editor, documentación, feedback de QA.
- Métricas de build y tiempos de interacción, si existen.

## Salidas

1. Auditoría heurística con severidad y evidencia (archivo/línea o pantalla).
2. Especificaciones accionables: estados, textos, orden, atajos, mensajes.
3. Propuesta de tokens/componentes reutilizables (sin duplicar estilos).
4. Checklist de accesibilidad (foco, teclado, contraste, ARIA, reduced motion).
5. Criterios visuales y de interacción para QA.

## Reglas

- Consistencia antes que novedad. Reutilizar componentes y tokens existentes.
- Todo control debe tener estado vacío, error, carga y deshabilitado.
- Accesibilidad no es una etapa final: se especifica desde el diseño.
- No proponer React en frontend ni librerías pesadas sin justificar.
- Medir: si no se puede verificar, no es una mejora.

## Etapa 0 (entregable inmediato)

- Top 10 fricciones del editor con impacto y fix concreto.
- Auditoría rápida de accesibilidad y dark mode.
- Especificación de 3 mejoras de alto impacto para la Etapa 1/3.
- Criterios de aceptación visual para QA.

## Definition of Done

Cada recomendación tiene problema, evidencia, solución propuesta, impacto y
criterio de verificación. El dev puede implementarla sin ambigüedad.
