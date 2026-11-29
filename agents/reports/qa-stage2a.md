# QA · Evidencia Stage 2A — Element Manager

Fecha: 2026-11-29. WordPress de pruebas con backup previo.

## Integración

`tests/wp/element-manager.php` → **20 OK, 0 fallidos**.

Cubre: guardado sin permiso, guardado con permiso, sanitización de tipos/roles,
estructurales protegidos, helper de frontend, widget desactivado sin HTML,
widget activo y estructura renderizando, rol oculto sin suprimir frontend, y
configuración expuesta sin el escaneo de uso.

## Editor real

- Modal accesible desde **Más → Gestor de elementos**; 82 switches, pestañas
  Sitio/Por rol, búsqueda, uso (“Usado en N página(s)” / “Sin uso”) y aviso
  estructural.
- Desactivar **Titulo**: aviso por uso, “Desactivar igualmente”, guardar.
  - Canvas: “Widget desactivado”, JSON intacto.
  - Paleta y Recientes: Título desaparece; el Título del tema sigue disponible
    (tipo distinto).
  - Frontend: `vb-el-em-h` ausente; párrafo y página 200.
- Reactivar: paleta/canvas vuelven; frontend vuelve a imprimir el H2.
- Rol **Author**: ocultar **Parrafo** persiste en
  `velocita_hidden_widgets_roles={"author":["paragraph"]}` y el frontend sigue
  renderizando el párrafo.
- Opciones restauradas a `[]` / `{}`; página y usuario temporales eliminados.

## Observaciones

- El filtrado se comprueba de forma fiable tras guardar y tras recargar.
- El contador escanea como máximo 100 páginas/entradas con meta.
- El CSS de widgets desactivados permanece (aceptado en esta etapa).
- Falta un E2E automatizado del modal; la verificación fue manual + test WP.
