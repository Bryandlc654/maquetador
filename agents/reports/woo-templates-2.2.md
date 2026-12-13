# Plantillas WooCommerce 2.2.0

## Kits añadidos

IDs nuevos con prefijo `kit-woo-*` y `requires: "woocommerce"`:

| Kit | ID | Nodos | Contenido |
| --- | --- | --- | --- |
| Tienda | `woo-store` | 17 | Hero, grid de productos, categorías, ventajas y CTA |
| Producto | `woo-product` | 18 | Breadcrumbs, galería, título, rating, precio, stock, descripción, add-to-cart, meta, pestañas y relacionados |
| Carrito | `woo-cart` | 16 | Cabecera, avisos, página de carrito, cross-sells, garantías y CTA |
| Checkout | `woo-checkout` | 20 | Breadcrumbs, avisos, checkout, resumen de compra, ayuda y garantías |

Los kits base siguen siendo 4. `store` se renombró a **Escaparate** y su
`product_grid` pasó a `price_list` para que no dependa de WooCommerce. Así no
hay dos “Tienda” y sin Woo siguen viéndose 4 kits base.

## Tipos y estilos

Se usan tipos reales del registro: `product_grid`, `wc_product_title`,
`wc_product_price`, `wc_product_rating`, `wc_product_description`,
`wc_product_gallery`, `wc_product_add_to_cart`, `wc_product_meta`,
`wc_product_stock`, `wc_product_tabs`, `wc_related_products`,
`wc_breadcrumbs`, `wc_cart_page`, `wc_checkout_page`, `wc_notices`,
`wc_cross_sells`, `wc_product_categories` y `wc_purchase_summary`.

Todo el contenido está en español. Los estilos usan tokens
`var(--velocita-*)`; los widgets Woo mantienen sus placeholders internos hasta
conectar datos reales. No se añaden imágenes externas desde los kits.

## Gating

- `StarterKit.requires` marca los cuatro kits Woo.
- `StarterKits` filtra `requires` cuando `woocommerceActive` es falso.
- `App.handleUseStarterKit` valida `kit.requires` antes de clonar, muestra aviso
  con `notifyWarning` y no inserta. Undo, dirty y toast se mantienen.
- `data-vb-kit-requires="woocommerce"` expone el requisito a los tests.

## Verificación

- `npx tsc --noEmit`: OK.
- `npx eslint` sobre plantillas, `StarterKits` y el spec: OK. `App.tsx` mantiene
  3 errores previos de `rules-of-hooks` en el bloque del canvas (líneas
  ~2162), ajenos a este cambio.
- `npx playwright test --list`: 3 tests detectados.
- Conteo/nodos e IDs únicos de los cuatro kits verificado con bundle temporal:
  17/18/16/20 nodos, sin IDs duplicados.
- No se ejecutó build ni la suite E2E completa.
- Sin cambios en PHP, CI ni `tests/wp/` (no aplica).

`tests/e2e/starter-kits.spec.ts` espera 4 tarjetas base, u 8 con Woo activo.
Inserta y deshace los 4 base. Un test separado se omite si
`velocita_wp_config.woocommerce_active === false`; con Woo activo valida los 4
kits Woo, el atributo de requisito, 10–20 nodos y undo a cero.

## Riesgos

- Los internos de los widgets Woo (galería, checkout, carrito) conservan el
  render de demostración y colores fijos del renderer existente; en temas muy
  oscuros el contraste de esos bloques depende de una mejora posterior en
  `renderWidgetContent`/renderers, fuera de este alcance.
- La galería usa la imagen de demostración ya existente en el renderer; no es
  un asset requerido por el kit, pero puede intentar cargarse si el widget se
  inserta en producción sin producto real.
- El E2E no se ejecutó aquí; el conteo de tarjetas asume el bundle con los 8
  kits desplegado.
