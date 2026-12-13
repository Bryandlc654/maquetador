# Informe: documentación comercial, release 2.5 y migración 3.0

## Entregado

- `docs/COMMERCIAL-SETUP.md`: guía EDD (producto, precios, licencias, endpoint,
  constantes, pruebas de activación/expiración/revocación/reembolso/dominio/
  upgrade/rollback) y checklist legal.
- `docs/RELEASE-CHECKLIST.md`: release 2.5.0 con build, `npm test`, PHPCS/
  PHPStan, Plugin Check, ZIP+SHA-256, tag, GitHub Release, staging, upgrade
  2.3→2.5, uninstall en clon, smoke y rollback; bloqueante vs advisory.
- `docs/MIGRATION-3.0.md`: inventario de CPT, tablas, opciones, meta, uploads,
  REST/MCP, CLI, hooks y constantes; fases, doble lectura/escritura, ventana,
  backup, rollback y criterios de aceptación. Sin implementar.
- `docs/WORDPRESS-ORG.md`: requisitos de envío, assets, readme, GPL, servicios
  externos, privacidad, tamaño, mínimos PHP/WP, diferencias con la tienda propia
  y lista de “no hacer”.
- `README.md`, `SECURITY.md` y `readme.txt`: enlaces, estado del canal de
  seguridad y divulgación de servicios externos.

## Decisiones y hallazgos

- La tienda requiere cuenta externa de EDD; no está configurada.
- **Bloqueante P0:** el cliente 2.5 llama a `{store}/edd-sl/{acción}` con
  `edd_action=activate|deactivate|check`, pero EDD estándar usa la raíz de la
  tienda y `activate_license`, `deactivate_license`, `check_license`. Con EDD
  estándar la activación fallará; hay que corregir el cliente o adaptar la
  tienda antes de vender.
- `VELOCITY_LICENSE_RENEW_URL` sí existe: es opcional, estática (no añade clave
  ni `payment_id`), se muestra como botón y admite el filtro
  `velocita_license_renew_url`. La gracia es 0 por defecto
  (`velocita_license_grace_days`).
- WordPress.org no admite el actualizador propio: la edición WP.org debe excluir
  `licensing.php`, `admin/license.php`, los filtros de actualización y el menú de
  licencia. Pendiente.
- La migración 3.0 no debe ser un big-bang. Opciones/meta/tablas admiten copia y
  doble escritura; el rename de CPT es una fase aparte y su rollback exige
  restaurar la base de datos. Recomendación: no renombrar CPT en 3.0.
- La GPL no se restringe con la clave: se venden actualizaciones y soporte.

## Pendientes operativos

1. Corregir/probar el contrato EDD (bloqueante).
2. Crear cuenta EDD, producto, precios, claves y páginas legales.
3. Configurar buzón `security@`; hasta entonces, GitHub Security Advisory.
4. Publicar política de privacidad y enlaces a servicios externos.
5. Crear iconos, banner y capturas para WordPress.org.
6. Decidir build WP.org sin capa comercial y probarlo con Plugin Check.
7. Cerrar bump de versión/`Stable tag` y validar changelog/tag `v2.5.0` en
   release, fuera de este cambio documental.
8. Ejecutar staging, upgrade 2.3→2.5 y rollback antes de publicar.

## Alcance

Solo toqué los docs asignados y las secciones permitidas de `README.md`,
`SECURITY.md` y `readme.txt`. Mis cambios no incluyen `src/`, `includes/`, CI,
tests ni `velocity-builder.php`. Sin commit ni deploy.
