# QA · Evidencia Stage 2C — Design kit

Fecha: 2026-11-29. WordPress de pruebas con backup previo.

## Integración

`tests/wp/design-kit.php` → **75 OK, 0 fallidos**.

Cubre: export con/sin permiso, manifiesto/hash, preview sin escrituras,
estrategias keep/overwrite/copy, `-copy-2` sin IDs duplicados, remapeo
`var(--vb-*)`, sobrescritura con eliminados, JSON/esquema/versión/tamaño/tipos
inválidos, permisos de import, backup/rollback, auditoría y limpieza.

## UI real

- **Global → Design kit** abre el modal con pestañas Exportar/Importar.
- Exportación: manifiesto de 5.883 bytes; conteos 12 colores, 11 fuentes,
  6 espaciados, 5 radios, 3 sombras; aviso de que no incluye páginas,
  plantillas, componentes ni binarios.
- Importación: input de archivo disponible, estados/preview y sin errores de
  consola.
- Sin `alert`/`confirm` nativos.

## Observaciones

- El test WP se ejecutó contra el plugin desplegado y restauró las opciones.
- La importación real por UI no se completó manualmente; la lógica está cubierta
  por 75 aserciones de integración.
- Sobrescribir es destructivo por diseño y muestra conteos de eliminados.
- Archivos >5 MB dependen también de `post_max_size` del host.
