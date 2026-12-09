# PM · Plan 1.7.0 — Consolidación

Base 1.6.2: CI `46282909734`, E2E 20/20, axe 0, 63 PHP, 93 widgets (465 renders).
Objetivo: base distribuible y medible **sin producto nuevo sin firma**; sin
fechas, por hitos H9–H11 de `PLAN-ETAPAS.md`.

## 1. Alcance recomendado

| ID | Workstream | Motivo |
|---|---|---|
| **W1** (M) | i18n y POT | Más de 1.000 `msgid` y textos sin envolver: sin esto no hay distribución fuera de `es_ES`. |
| **W2** (M) | Listado + deuda | `app.php` usa `posts_per_page => -1`; `ExportModal.tsx` no se importa. |
| **W3** (M) | A11y runtime | P2-03 sin NVDA/zoom 400 %; `a11y.spec` excluye `#canvas-inner`. |
| **W4** (M) | Privacidad A/B y cachés | R11: retención, consentimiento y page cache sin definir. |
| **W5** (M) | Plantillas y kits | Kit v1 sin round-trip en instalación limpia. |
| **W6** (L) | WooCommerce avanzado | Solo si D9 lo autoriza; antes, auditoría de lo actual. |

**Fuera de alcance:** Lottie, Video Playlist, Slides, segundo proveedor de IA,
multisite con 2+ subsitios y rediseño del editor; altas de widgets congeladas
(R13).

## 2. Dependencias y secuencia

1. **H9:** D7, D8 y D9 decididas y plan congelado; sin H9 no se escribe código.
2. **W1 antes de W3/W4:** el POT estabiliza los textos para NVDA/axe y para el
   aviso de privacidad.
3. **W2 antes de W3**, en paralelo con W1: specs más fiables y menos payload.
4. **W5/W6 al final:** se recortan primero y se declaran en notas.

## 3. Matriz de pruebas

| Workstream | Prueba obligatoria | Evidencia |
|---|---|---|
| W1 | `i18n:pot` sin diff; `en_US` en editor y admin; RTL | POT + captura |
| W2 | Listado con 500 y 2.000 páginas; crear, abrir, duplicar, autosave | Medición antes/después |
| W3 | NVDA en árbol, canvas, inspector y modales; zoom 400 %; axe sin exclusión | Grabación + checklist WCAG |
| W4 | Consentimiento denegado/aceptado y caché activa; borrado de métricas | Retención + salidas |
| W5 | Kit exportado → importado en sitio limpio (3 estrategias) | Hash + páginas comparadas |
| W6 | Shop, producto, carrito, checkout y cuenta en 200; axe por plantilla | Logs y capturas |
| Transversal | `npm test`, `test:e2e`, `smoke.php`, `widgets.php`, PHP lint | Runs fechados |

Ningún workstream se cierra sin log o captura.

## 4. GO / NO-GO (1.7.0)

**GO** solo con los seis:

1. `npm test` verde (≥ 63 PHP, 46/46 principios) y CI success en el commit de
   release.
2. E2E ≥ 20 tests en verde, sin skips por build sin desplegar; axe 0 graves.
3. Smoke 28/0 y widgets 93/465/0; PHP lint de todo módulo tocado.
4. W1–W4 cerrados con evidencia; W5/W6 cerrados o recortados.
5. Docs, `readme.txt`, `CHANGELOG.md` y notas en 1.7.0; checklist sin “61”.
6. Backup verificado y rollback ensayado en staging.

**NO-GO automático:** pérdida de contenido, fatal de activación/frontend,
endpoint sin nonce/capability, E2E rojo o no ejecutado, cookie de A/B sin
consentimiento, o documentación que prometa lo no entregado.

## 5. Deploy y rollback

Deploy (staging → producción):

1. Backup de BD y `wp-content`; anotar versión y hash del ZIP actual.
2. `npm run package:wp` desde el tag; `unzip -l` sin `src/`, `tests/` ni
   `node_modules/`.
3. `wp plugin install ... --force --activate`; revisar home, landing, shop y
   editor; smoke, widgets y E2E contra staging. Nunca con CI rojo.

Rollback (< 15 min):

1. Reinstalar el ZIP anterior con `--force`; si hubo migración, restaurar backup
   y limpiar cachés (`wp cache flush`, CSS de `uploads/velocita/css/`).
2. Verificar home, shop y editor, registrar causa y duración. Se aborta ante
   fatal error, 500 o pérdida de contenido.

## 6. Checklist de release 1.7.0

- [ ] D7/D8/D9 decididas y H9 firmado.
- [ ] W1–W6 con dueño, evidencia y estado final.
- [ ] Versión 1.7.0 coherente en `package.json`, cabecera, `readme.txt` y docs;
      POT, `editor-strings.json` y locale de prueba en el ZIP.
- [ ] Checklist de paridad sin conteos obsoletos (61 → 93).
- [ ] `pm-risk-log.md` revisado: R11/R12 cerrados o aceptados.
- [ ] Notas con límites (Lottie/Slides, IA, multisite, A/B).
- [ ] Tag tras `GO`; ZIP y hash publicados; rollback ensayado.
