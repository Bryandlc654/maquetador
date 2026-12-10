# QA · Kits de arranque y esquemas MCP — Velocita Builder 1.8.0

**Fecha:** 2026-12-10. **Entorno:** staging
`https://darkblue-flamingo-706734.hostingersite.com` con `qaadmin25`.
**Límites:** solo `tests/e2e/` y este informe; no se tocó `src/`, PHP ni
`dist-wp`. No se generaron application passwords, no se activó MCP y no se
publicó contenido.

## Cobertura y resultados

**MCP (2 tests, ambos PASS).** `page=velocita-mcp` muestra el endpoint propio y
**15 tools** `velocita-*`, incluidas las nuevas `get-widget-schema` y
`list-widget-schemas`. El maestro “Habilitar MCP” está apagado, “Solo lectura”
encendido y “Permitir publicar” apagado. Se comprobó la UI de Application
Password sin generarla ni revocarla. El sitio ya sirve las 15 abilities (cambio
de servidor); el test falla si vuelve a 13 o aparece un número distinto.

**Kits de arranque (2 tests, SKIPPED).** El staging sigue sirviendo el bundle
anterior (`app-C6q0qDiU.js`); no hay `[data-vb-kit]` en la página local vacía,
así que los tests se omiten con motivo explícito. El spec
`tests/e2e/starter-kits.spec.ts` queda preparado:
- Crea página local desde Page Manager (no guarda).
- Exige 4 tarjetas, inserta cada una, valida >10 nodos y Ctrl+Z a 0.
- Monitoriza POST de `save_page`/`autosave`/`wp/v2/pages` para probar que no
  publica.
- Repite la medición en claro/oscuro a 360×800 sin overflow.

**Validación local del spec (Vite, src actual):** 4 tarjetas
`saas/corporate/blog/store`; nodos insertados **18, 23, 16 y 17**; undo dejó 0
en los cuatro; a 360 px `documentElement`, cabecera y sidebar sin overflow
(360/360); Tema oscuro aplicado. No se detectaron bugs en la implementación
local de kits.

**Persistencia real (opcional):** no ejecutada. Los kits no están desplegados
en staging y crear un borrador real no aportaba evidencia; se evitó dejar
contenido en WordPress.

**Regresión completa:** `npm run test:e2e` → **35 passed, 2 skipped** (3,1 min,
37 tests). `npx tsc --noEmit` OK. axe: 0 violaciones graves/críticas en
dashboard, editor y seis pantallas de administración; empty state de Envíos
validado. El resto de specs (editor, widgets, móvil, tema oscuro, a11y)
siguen verdes.

## Bugs

No se encontró un bug de producto nuevo en lo desplegado. El único desfase es
de despliegue: las abilities MCP 1.9 ya están activas, pero el bundle del
editor con los kits no. El spec de kits se omitió en staging y se validó en
local; no se marca como fallo de producto.

## Riesgos y límites

- Los kits **no están verificados end-to-end en staging**; al publicar el
  bundle `app-5be7xvzT.js` (build local) hay que ejecutar
  `starter-kits.spec.ts` y retirar el skip.
- El spec de kits asume botón “Usar kit” dentro de `[data-vb-kit]`; si UX
  cambia el CTA, ajustar el selector.
- El caso de persistencia real queda pendiente y requiere crear y borrar un
  borrador con limpieza manual.
- No se probó MCP con un cliente real ni se generó token; solo UI y estado
  seguro.
