# PM · Plan 1.9.0 — Adopción

Base 1.8.0: tag `v1.8.0`, CI `48478860600`, 34 E2E, 81 PHP, 13 tools MCP.
Objetivo: publicar en minutos con kits, evitar que un cliente MCP adivine
controles y aguantar catálogos grandes.

## 1. Alcance recomendado

| ID | Workstream | Motivo |
|---|---|---|
| **W1** (L) | Kits y onboarding | No existen; mayor palanca de adopción. |
| **W2** (M) | Esquemas MCP | `list-widgets` da tipos sin controles. |
| **W3** (M) | Paginación | El listado sigue con `posts_per_page => -1`. |
| **W4** (M–L) | i18n o WooCommerce | Condicionado a D12; POT listo, falta locale. |

**Fuera de alcance:** Lottie, Video Playlist, Slides, OAuth/SSE para MCP,
segundo proveedor de IA, multisite real y rediseño del editor.

## 2. Dependencias y secuencia

1. **H12:** D10 (kits), D11 (esquemas) y D12 (i18n/Woo) decididas.
2. **W3 primero:** independiente; su medición es la línea base.
3. **W2 después:** el esquema se genera desde el registro de widgets.
4. **W1 al final:** usa el import de kit v1; W4 solo con capacidad.

## 3. Matriz de pruebas

| Workstream | Prueba | Evidencia |
|---|---|---|
| W1 | Cada kit en sitio limpio (3 estrategias); onboarding 3 pasos | Hash + E2E |
| W2 | Paridad esquema↔registro en 93 tipos; control válido e inválido | Test + MCP |
| W3 | Listado con 500 y 2.000 páginas; abrir, duplicar, autosave | Antes/después |
| W4 | `i18n:pot` sin diff y `en_US` con RTL, **o** Woo en 200 con axe | POT + capturas |
| Transversal | `npm test`, `test:e2e`, `smoke.php`, `widgets.php`, `mcp-security.php` | Runs fechados |

Ningún workstream se cierra sin log o captura.

## 4. GO / NO-GO (1.9.0)

**GO** solo con los seis:

1. `npm test` verde (≥ 81 PHP, 46/46 principios) y CI success en el commit de
   release.
2. E2E ≥ 34 tests más uno por workstream cerrado; axe 0 graves.
3. Smoke 28/0, widgets 93/465/0 y `mcp-security.php` sin fallos.
4. W1–W3 cerrados con evidencia; W4 cerrado o recortado.
5. Docs, checklist y notas en 1.9.0.
6. Backup verificado y rollback ensayado en staging.

**NO-GO automático:** kit con HTML o licencias de terceros sin declarar, esquema
que no coincide con el registro, pérdida de contenido, fatal de
activación/frontend, endpoint sin nonce/capability, E2E rojo o documentación que
prometa lo no entregado.

## 5. Deploy y rollback

Deploy (staging → producción):

1. Backup de BD y `wp-content`; anotar versión y hash del ZIP actual.
2. `npm run package:wp` desde el tag; `unzip -l` sin `src/`, `tests/` ni
   `node_modules/`.
3. `wp plugin install ... --force --activate`; revisar home, landing, shop,
   editor y `Velocita > MCP`; smoke, widgets y E2E en staging.
4. Revocar app passwords de prueba y confirmar publicación desactivada.

Rollback (< 15 min):

1. Reinstalar el ZIP anterior con `--force`; si hubo migración, restaurar backup
   y limpiar cachés (`wp cache flush`, CSS de `uploads/velocita/css/`).
2. Verificar home, shop, editor y MCP; registrar causa. Se aborta ante fatal
   error, 500, pérdida de contenido o auth MCP abierta.

## 6. Checklist de release 1.9.0

- [ ] D10/D11/D12 decididas y H12 firmado.
- [ ] W1–W4 con dueño, evidencia y estado final.
- [ ] Versión 1.9.0 coherente (package, cabecera, readme, docs).
- [ ] Kits en el ZIP con hash y origen propios.
- [ ] Esquema MCP versionado y documentado.
- [ ] `pm-risk-log.md` revisado: R11, R14–R16.
- [ ] Notas con límites (MCP v1, IA, multisite, A/B).
- [ ] Tag tras `GO`; ZIP y hash publicados; rollback ensayado.
