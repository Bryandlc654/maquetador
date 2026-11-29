# Plan por etapas — Velocita Builder

Actualizado: 28/11/2026. Basado en la Etapa 0 de los cinco roles
(`agents/`) y en el estado real del repositorio.

## Diagnóstico

- `npm test`: 46/46 principios, 25 tests PHP y `tsc` en verde.
- 33 módulos PHP, 97 archivos TS/TSX, 12 stores Zustand, build por chunks.
- 81 widgets con paridad editor↔frontend; 32 handlers AJAX revisados.
- Repositorio limpio, sin CI ni tests E2E. Documentación y README desfasados.
- **NO-GO de release**: el autoguardado puede perder trabajo o mostrar
  “Guardado” sin confirmación del servidor.

## Roadmap

| Etapa | Objetivo | Dueño | Gate |
|---|---|---|---|
| **1. Calidad crítica** | Evitar pérdida de trabajo, cerrar seguridad y crear CI. | QA + Dev | `npm test` + smoke WP + CI verdes. |
| **2. Producto** | Element Manager, landing pages verificadas, import/export de kit y widgets de alto uso. | PO + Dev | Criterios de aceptación del PO. |
| **3. Experiencia** | Teclado/ARIA, dark mode, cookies, SEO y RTL. | UX + Dev | Auditoría UX y checks de accesibilidad. |
| **4. Release** | Rendimiento, documentación, ZIP y notas. | PM + QA | QA `GO` + ZIP instalado en staging. |

## Etapa 1 — alcance

### Bloque A · Datos y guardado (en curso)

1. Autosave solo con cambios reales (`isDirty`) y sin escrituras al abrir.
2. Guardado por página capturada en el momento de programar (evita guardar la
   página equivocada al cambiar de página).
3. Estado de guardado veraz: `idle / saving / saved / error`, sin “Guardado”
   antes de la respuesta del servidor.
4. Persistencia local para páginas nuevas no publicadas y aviso al salir.
5. Rechazar JSON inválido/ausente sin vaciar el meta (hecho).
6. Rate limit también en REST autosave (hecho).

### Bloque B · Seguridad (hecho parcial)

- Redirect de formularios sin `//evil.com`, `/\evil.com` ni esquemas peligrosos.
- Popups exigen permiso `templates`.
- Tests unitarios de payload y redirect.

### Bloque C · Ingeniería

- CI en GitHub Actions: tests + build + ZIP (hecho).
- 5 tests nuevos para los fallos del último release.
- Ejecutar `tests/wp/smoke.php` y `widgets.php` en staging y archivar salida.
- Documentación: README real (hecho), versión/licencia y conteo de widgets.

### Fuera de alcance

Element Manager, ampliación de catálogo, dark mode, cookies, SEO, A11y
completa, rediseño del editor y refactor del payload inicial.

## Supuestos de trabajo

- Versión canónica: **1.0.0** hasta cortar release; licencia **GPLv2**.
- El WordPress de pruebas es el sitio actual, con backup previo.
- El presupuesto de bundle se mide; no se exige reducirlo en esta etapa.
- La pestaña de IA se mantiene deshabilitada con motivo visible (no se
  implementa endpoint en esta etapa).

## Criterios de salida de Etapa 1

1. `npm test` y CI verdes.
2. Smoke WP (`smoke.php`, `widgets.php`) en 0, sin warnings del plugin.
3. Editar, esperar, recargar y cambiar de página no pierde datos.
4. Un fallo de red deja estado de error visible y permite reintentar.
5. JSON inválido no modifica la página.
6. ZIP portable instalado en staging; home, landing, shop y editor en 200/OK.
7. Checklist de regresión firmada con evidencia.

## Siguiente incremento

Implementar el Bloque A en `src/context/AppContext.tsx` y `src/App.tsx`,
con prueba manual guiada y, si es viable, un test E2E mínimo de
guardar → recargar → recuperar.
