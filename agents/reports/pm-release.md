# PM · Checklist de release — Velocita Builder

Versión objetivo: **1.0.0** (provisional, ver decisión D1 en `PLAN-ETAPAS.md`).
Licencia: **GPLv2 or later**.
Estado: **NO-GO** hasta cerrar Stage 1B/1C y los gates de este documento.

Regla de oro: nada se marca `[x]` sin evidencia enlazada (run de CI, comando y
salida, URL, captura o commit). “Funciona en mi máquina” no es evidencia.

## 1. Checklist de release

### 1.1 Código y alcance

- [ ] Alcance congelado por escrito; todo lo demás va a la etapa siguiente.
- [ ] Sin cambios sin revisar en el árbol (`git status` limpio o justificado).
- [ ] `main` sincronizada con `origin/main`; release cortado desde un commit.
- [ ] Sin secretos, `.env`, backups ni `node_modules` en el paquete.
- [ ] Sin TODOs/FIXMEs bloqueantes nuevos en rutas críticas.
- [ ] Cambios de la etapa con revisión de al menos otra persona/rol.

**Dueño:** Dev. **Evidencia:** commit/tag + diff revisado.

### 1.2 Tests

- [ ] `npm test` verde (tsc + 25 tests PHP + principios).
- [ ] Tests nuevos por cada corrección de la etapa (no bajar el contador).
- [ ] Smoke WP: 28 asserts, 0 fallos, sin warnings del plugin.
- [ ] Widgets WP: 81 widgets, 405 asserts, 0 fallos.
- [ ] Reproducción manual de guardado: editar → esperar → recargar → cambiar de
      página, sin pérdida.
- [ ] Fallo de red simulado: estado de error visible y reintento correcto.
- [ ] JSON inválido/ausente no vacía el meta (regresión de 1A).
- [ ] Salida de los tests WP archivada junto al release.

**Dueño:** QA. **Evidencia:** logs fechados y versión del build.

### 1.3 CI

- [ ] Workflow de CI ejecutado al menos una vez sobre el commit de release.
- [ ] Job de tests, build y ZIP en verde.
- [ ] Artefacto `velocita-builder.zip` descargado del run y verificado.
- [ ] Protección de rama o regla equivalente para no publicar con CI rojo.

**Dueño:** Dev. **Nota:** hoy el workflow existe pero no tiene ejecuciones
registradas (`main` va 1 commit por delante). Es gate obligatorio, no opcional.

### 1.4 ZIP portable

- [ ] `npm run package:wp` ejecutado desde el commit de release.
- [ ] El ZIP contiene `velocita-builder.php`, `includes/`, `assets/`, `dist-wp/`,
      `languages/` y plantillas; sin `tests/`, `src/`, `node_modules/`.
- [ ] Cabecera del plugin con versión y licencia correctas.
- [ ] Instalación limpia (no actualización) y activación sin errores.
- [ ] Actualización sobre versión anterior sin perder contenido ni ajustes.
- [ ] Tamaño y contenido del ZIP comparados con el release anterior.

**Dueño:** Dev + QA. **Evidencia:** `unzip -l` + hash del ZIP.

### 1.5 Instalación en staging

- [ ] Staging identificado y con backup verificado antes de instalar.
- [ ] ZIP instalado y plugin activado sin fatal errors ni notices.
- [ ] Home, “nosotros”, landing y shop responden **200**.
- [ ] Editor abre una página existente y una nueva sin errores de consola.
- [ ] Guardar, publicar, duplicar y cambiar de página funcionan.
- [ ] Theme Builder y popups renderizan sin errores.
- [ ] WooCommerce (si activo): shop, producto, carrito y checkout OK.
- [ ] Desactivación/reactivación no rompe datos.

**Dueño:** QA.

### 1.6 Frontend

- [ ] SSR sin React: ninguna visita pública descarga el bundle del editor.
- [ ] CSS por página generado y cacheado; sin duplicados evidentes.
- [ ] Responsive revisado en desktop, tablet y móvil en 3 páginas clave.
- [ ] Widgets interactivos (tabs, acordeón, carrusel, countdown) funcionan.
- [ ] Formularios envían, guardan submission y respetan honeypot/rate limit.
- [ ] Sin errores 404 de assets ni mixed content.

**Dueño:** QA + UX.

### 1.7 Editor

- [ ] Sin errores ni warnings en consola al abrir, editar y publicar.
- [ ] Undo/redo, multiselección, copiar/pegar y arrastrar funcionan.
- [ ] Autosave no escribe al abrir y muestra estado veraz.
- [ ] Cambio de página no guarda en la página equivocada.
- [ ] Inspector refleja cambios en vivo; estilos no se pierden.
- [ ] Chunks cargan bajo el build de producción (no solo dev).
- [ ] Usuario sin capability no accede a código/ajustes críticos.

**Dueño:** Dev + QA.

### 1.8 i18n

- [ ] `languages/velocita-builder.pot` regenerado tras cambios de strings.
- [ ] Text Domain correcto en PHP y editor.
- [ ] Cadenas nuevas envueltas en funciones de traducción.
- [ ] Fechas/números no dependen del locale del servidor.
- [ ] (Si aplica al alcance) revisión RTL no incluida por defecto en 1.0.

**Dueño:** Dev.

### 1.9 Seguridad

- [ ] Todo endpoint: nonce + capability + sanitización verificados.
- [ ] Redirect de formularios bloquea `//host`, `/\host` y esquemas peligrosos.
- [ ] Popups requieren permiso `templates`.
- [ ] Rate limit activo en AJAX y REST autosave.
- [ ] Escape en salida y allowlist de HTML en contenido rico.
- [ ] Código global/CSS/JS solo editable con capability y saneado.
- [ ] Submissions de formularios: acceso restringido y retención definida (PII).
- [ ] Dependencias sin vulnerabilidades críticas conocidas (`npm audit`).

**Dueño:** Dev + QA.

### 1.10 Documentación

- [ ] README con requisitos, instalación, tests y despliegue correctos.
- [ ] `DOCUMENTACION.md` sincronizada (81 widgets, no 47).
- [ ] `CHECKLIST-PARIDAD-ELEMENTOR.txt` actualizado (61 → 81 donde aplique).
- [ ] `CHANGELOG.md` con la versión y los cambios de la etapa.
- [ ] `readme.txt` de distribución (si se publica en WP.org).
- [ ] Guía de rollback y de restauración de backup en el repo.

**Dueño:** PM + Dev.

### 1.11 Versión y licencia

- [ ] Versión idéntica en `package.json`, cabecera PHP y `readme.txt`.
- [ ] Licencia GPLv2+ coherente en cabecera, README y `readme.txt`.
- [ ] Sin assets de terceros con licencia incompatible.
- [ ] Sin uso de marcas de terceros (“Elementor”) en textos de distribución.
- [ ] Tag de git creado solo después del `GO`.

**Dueño:** PM.

### 1.12 Backup y rollback

- [ ] Backup de base de datos y `wp-content` verificado antes del deploy.
- [ ] Versión anterior del plugin conservada para reinstalar.
- [ ] Rollback probado en staging: restaurar plugin + backup y verificar sitio.
- [ ] Ventana de deploy acordada y responsable de ejecución identificado.
- [ ] Criterio de aborto definido (fatal error, páginas en 500, pérdida de datos).

**Dueño:** Dev + PM.

### 1.13 Notas de release

- [ ] Notas redactadas con la plantilla de la sección 4.
- [ ] Cambios visibles para usuario separados de los internos.
- [ ] Limitaciones conocidas y workarounds incluidos.
- [ ] Instrucciones de actualización y requisitos mínimos claros.

**Dueño:** PM.

## 2. Criterios GO / NO-GO

**GO** solo si se cumplen todos:

1. `npm test` y CI en verde sobre el commit de release.
2. Smoke WP 28/0 y widgets 81/405/0, sin warnings del plugin.
3. Guardado verificado sin pérdida (incluido cambio de página y fallo de red).
4. ZIP instalado en staging: home, landing, shop y editor OK.
5. Sin bugs abiertos de severidad crítica ni alta sin workaround.
6. Documentación, versión y licencia coherentes.
7. Backup verificado y rollback probado.
8. QA firma `GO` por escrito y PM acepta el alcance congelado.

**NO-GO** automático si ocurre cualquiera:

- Pérdida o corrupción de contenido reproducible.
- Fatal error en activación o en frontend.
- Endpoint sin nonce/capability o bypass de permisos.
- CI rojo o sin ejecutar en el commit de release.
- Documentación que promete funciones inexistentes.
- Sin backup o sin rollback viable.
- Bug crítico abierto sin dueño ni mitigación.

## 3. Responsables (RACI resumido)

| Área | Responsable | Aprueba |
|---|---|---|
| Código y paquete | Dev | PM |
| Tests y smoke | QA | PM |
| CI y despliegue | Dev | PM |
| Frontend y editor | Dev | QA |
| A11y y UX | UX | QA |
| Docs, versión, notas | PM | PO |
| Seguridad y PII | Dev | PM |
| Veredicto final | QA | PM + PO |

## 4. Plantilla de notas de release

```markdown
# Velocita Builder vX.Y.Z

Fecha: DD/MM/AAAA
Tipo: major | minor | patch | release candidate

## Resumen
Una o dos frases sobre el valor principal de esta versión.

## Cambios visibles
- ...

## Correcciones
- ...

## Seguridad
- ...

## Compatibilidad
- WordPress X.X+, PHP 8.0+, WooCommerce (opcional) X.X+.
- Actualización desde vX.Y.Z probada / no probada.

## Limitaciones conocidas
- ...

## Instalación / actualización
1. Backup de base de datos y wp-content.
2. Instalar el ZIP o `wp plugin install ... --force --activate`.
3. Verificar home, landing, shop y editor.

## Rollback
Reinstalar el ZIP anterior y restaurar el backup si hay pérdida de datos.

## Evidencia
- CI: <url del run>
- Smoke: <resultado>
- Widgets: <resultado>
- ZIP: <hash/tamaño>
```

## 5. Definición de “release listo”

Un ZIP reproducible, instalado y verificado en staging, con CI verde, tests WP en
0 fallos, guardado sin pérdida, seguridad revisada, documentación y versión
coherentes, backup y rollback probados, y notas publicables. Todo lo demás es
una etapa futura, no un release.
