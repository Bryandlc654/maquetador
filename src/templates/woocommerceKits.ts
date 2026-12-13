import { ElementType, PageElement } from "../types";
import { getDefaultStyle } from "../utils/styleBuilder";

/**
 * Kits de arranque específicos de WooCommerce (2.2.0).
 *
 * Se insertan igual que los kits base: copia profunda con IDs nuevos en App.
 * Los IDs de origen son deterministas (`kit-woo-<kit>-NN`) para tests y para
 * que el undo no dependa de contadores globales.
 *
 * Todos los estilos usan tokens del sitio (`--velocita-*`), así que respetan
 * claro/oscuro, RTL y móvil. No se incluyen imágenes externas obligatorias:
 * los widgets de WooCommerce muestran sus propios placeholders hasta conectar
 * datos reales.
 */

type Style = Partial<PageElement["style"]>;
type Content = PageElement["content"];

export type WooStarterKitId = "woo-store" | "woo-product" | "woo-cart" | "woo-checkout";

export interface WooStarterKit {
  id: WooStarterKitId;
  name: string;
  description: string;
  badge: string;
  /** App y UI ocultan/bloquean estos kits si WooCommerce no está activo. */
  requires: "woocommerce";
  elements: PageElement[];
}

const T = {
  primary: "var(--velocita-primary)",
  onPrimary: "var(--velocita-on-primary)",
  accent: "var(--velocita-accent)",
  text: "var(--velocita-text)",
  muted: "var(--velocita-muted)",
  surface: "var(--velocita-surface)",
  background: "var(--velocita-background)",
  border: "var(--velocita-border)",
  content: "var(--velocita-content-width)",
};

function node(
  id: string,
  type: ElementType,
  content: Content = {},
  style: Style = {},
  children?: PageElement[],
): PageElement {
  return {
    id,
    type,
    content,
    style: getDefaultStyle(style),
    ...(children ? { children } : {}),
  };
}

const section = (id: string, children: PageElement[], style: Style = {}) =>
  node(id, ElementType.SECTION, {}, {
    paddingTop: "56px",
    paddingBottom: "56px",
    paddingLeft: "24px",
    paddingRight: "24px",
    backgroundColor: T.background,
    maxWidth: T.content,
    ...style,
  }, children);

const heading = (id: string, text: string, style: Style = {}) =>
  node(id, ElementType.HEADING, { text }, {
    fontSize: "36px",
    fontWeight: "800",
    lineHeight: "1.15",
    textColor: T.text,
    textAlign: "left",
    paddingTop: "0px",
    paddingBottom: "10px",
    ...style,
  });

const paragraph = (id: string, text: string, style: Style = {}) =>
  node(id, ElementType.PARAGRAPH, { text }, {
    fontSize: "16px",
    lineHeight: "1.7",
    textColor: T.muted,
    textAlign: "left",
    maxWidth: "680px",
    paddingTop: "0px",
    paddingBottom: "0px",
    ...style,
  });

const button = (id: string, label: string, link = "#", style: Style = {}) =>
  node(id, ElementType.BUTTON, { label, linkUrl: link }, {
    backgroundColor: T.primary,
    textColor: T.onPrimary,
    fontSize: "15px",
    fontWeight: "700",
    paddingTop: "12px",
    paddingBottom: "12px",
    paddingLeft: "22px",
    paddingRight: "22px",
    borderRadius: "10px",
    textAlign: "center",
    maxWidth: "260px",
    marginTop: "8px",
    ...style,
  });

const column = (id: string, children: PageElement[], style: Style = {}) =>
  node(id, ElementType.CONTAINER, {}, {
    backgroundColor: "transparent",
    paddingTop: "0px",
    paddingBottom: "0px",
    paddingLeft: "0px",
    paddingRight: "0px",
    gap: "14px",
    flexDirection: "column",
    ...style,
  }, children);

const iconBox = (id: string, title: string, text: string) =>
  node(id, ElementType.ICON_BOX, { text: title, subtext: text }, {
    backgroundColor: T.surface,
    borderWidth: "1px",
    borderColor: T.border,
    borderRadius: "14px",
    paddingTop: "22px",
    paddingBottom: "22px",
    paddingLeft: "20px",
    paddingRight: "20px",
    textColor: T.text,
    textAlign: "left",
  });

const ctaSection = (id: string, title: string, text: string, label: string) =>
  node(id, ElementType.SECTION, {}, {
    paddingTop: "56px",
    paddingBottom: "56px",
    paddingLeft: "24px",
    paddingRight: "24px",
    backgroundColor: T.primary,
    maxWidth: T.content,
  }, [
    node(`${id}-cta`, ElementType.CTA, {
      text: title,
      subtext: text,
      label,
      linkUrl: "#",
    }, {
      backgroundColor: "transparent",
      textColor: T.onPrimary,
      textAlign: "center",
      maxWidth: "720px",
    }),
  ]);

/** Tienda: escaparate con grid de productos, categorías y ventajas de compra. */
function storeKit(): PageElement[] {
  return [
    section("kit-woo-store-01", [
      heading("kit-woo-store-02", "La tienda de la temporada", { fontSize: "46px", textAlign: "center" }),
      paragraph(
        "kit-woo-store-03",
        "Piezas seleccionadas, stock real y envío en 48 horas. Todo lo que ves está disponible hoy.",
        { textAlign: "center", marginLeft: "auto", marginRight: "auto" },
      ),
      button("kit-woo-store-04", "Ver novedades", "#", {
        marginLeft: "auto",
        marginRight: "auto",
      }),
    ], { backgroundColor: T.surface, paddingTop: "72px", paddingBottom: "64px" }),

    section("kit-woo-store-05", [
      heading("kit-woo-store-06", "Explora la colección"),
      paragraph(
        "kit-woo-store-07",
        "Filtra por categoría, talla o color desde el propio catálogo de WooCommerce.",
        { paddingBottom: "18px" },
      ),
      node("kit-woo-store-08", ElementType.PRODUCT_GRID, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ]),

    section("kit-woo-store-09", [
      heading("kit-woo-store-10", "Compra por categoría", { fontSize: "26px", textAlign: "center" }),
      node("kit-woo-store-11", ElementType.WC_PRODUCT_CATEGORIES, {
        categoriesLayout: "grid",
        categoriesColumns: "3",
        categoriesShowCount: true,
      }, { backgroundColor: "transparent", maxWidth: "100%" }),
    ], { backgroundColor: T.surface }),

    section("kit-woo-store-12", [
      iconBox("kit-woo-store-13", "Envío en 48 h", "Preparamos tu pedido el mismo día si entra antes de las 14:00."),
      iconBox("kit-woo-store-14", "Devolución sin coste", "Tienes 30 días para cambiar de opinión, sin justificarlo."),
      iconBox("kit-woo-store-15", "Pago protegido", "Tarjeta, Bizum y pago a plazos con cifrado de extremo a extremo."),
    ], { columnsLayout: "3-col", gap: "20px" }),

    ctaSection(
      "kit-woo-store-16",
      "Únete a la lista privada",
      "Acceso anticipado a nuevas colecciones y descuentos solo para suscriptores.",
      "Quiero entrar",
    ),
  ];
}

/** Producto: ficha completa con galería, compra y relacionados. */
function productKit(): PageElement[] {
  return [
    section("kit-woo-product-01", [
      node("kit-woo-product-02", ElementType.WC_BREADCRUMBS, {}, {
        backgroundColor: "transparent",
        textColor: T.muted,
        maxWidth: "100%",
      }),
    ], { paddingTop: "20px", paddingBottom: "8px" }),

    section("kit-woo-product-03", [
      column("kit-woo-product-04", [
        node("kit-woo-product-05", ElementType.WC_PRODUCT_GALLERY, {}, {
          backgroundColor: "transparent",
          maxWidth: "100%",
        }),
      ]),
      column("kit-woo-product-06", [
        node("kit-woo-product-07", ElementType.WC_PRODUCT_TITLE, {
          text: "Chaqueta técnica Velocity",
        }, {
          fontSize: "32px",
          fontWeight: "800",
          textColor: T.text,
        }),
        node("kit-woo-product-08", ElementType.WC_PRODUCT_RATING, {}, {
          backgroundColor: "transparent",
        }),
        node("kit-woo-product-09", ElementType.WC_PRODUCT_PRICE, {}, {
          fontSize: "26px",
          fontWeight: "700",
          textColor: T.primary,
        }),
        node("kit-woo-product-10", ElementType.WC_PRODUCT_STOCK, {
          stockShowQuantity: true,
        }, { backgroundColor: "transparent" }),
        node("kit-woo-product-11", ElementType.WC_PRODUCT_DESCRIPTION, {
          text: "Chaqueta ligera y transpirable, pensada para media estación. Costuras selladas, capucha ajustable y bolsillos interiores. Disponible en tres colores.",
        }, {
          fontSize: "15px",
          textColor: T.muted,
          lineHeight: "1.7",
        }),
        node("kit-woo-product-12", ElementType.WC_PRODUCT_ADD_TO_CART, {}, {
          backgroundColor: T.primary,
          textColor: T.onPrimary,
          borderRadius: "12px",
          maxWidth: "100%",
        }),
        node("kit-woo-product-13", ElementType.WC_PRODUCT_META, {}, {
          backgroundColor: "transparent",
          textColor: T.muted,
          paddingTop: "12px",
        }),
      ]),
    ], { columnsLayout: "2-col", gap: "40px", alignItems: "start" }),

    section("kit-woo-product-14", [
      node("kit-woo-product-15", ElementType.WC_PRODUCT_TABS, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ], { backgroundColor: T.surface }),

    section("kit-woo-product-16", [
      heading("kit-woo-product-17", "Combina con estas piezas", { fontSize: "26px" }),
      node("kit-woo-product-18", ElementType.WC_RELATED_PRODUCTS, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ]),
  ];
}

/** Carrito: página de carrito, avisos y cross-sells. */
function cartKit(): PageElement[] {
  return [
    section("kit-woo-cart-01", [
      heading("kit-woo-cart-02", "Tu carrito", { fontSize: "40px", textAlign: "center" }),
      paragraph(
        "kit-woo-cart-03",
        "Revisa las cantidades y los totales antes de continuar. Los precios incluyen impuestos.",
        { textAlign: "center", marginLeft: "auto", marginRight: "auto" },
      ),
    ], { backgroundColor: T.surface, paddingTop: "56px", paddingBottom: "40px" }),

    section("kit-woo-cart-04", [
      node("kit-woo-cart-05", ElementType.WC_NOTICES, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ], { paddingTop: "20px", paddingBottom: "20px" }),

    section("kit-woo-cart-06", [
      node("kit-woo-cart-07", ElementType.WC_CART_PAGE, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ], { paddingTop: "0px", paddingBottom: "40px" }),

    section("kit-woo-cart-08", [
      heading("kit-woo-cart-09", "Añade el último detalle", { fontSize: "26px" }),
      node("kit-woo-cart-10", ElementType.WC_CROSS_SELLS, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ], { backgroundColor: T.surface }),

    section("kit-woo-cart-11", [
      iconBox("kit-woo-cart-12", "Pago seguro", "No almacenamos los datos de tu tarjeta."),
      iconBox("kit-woo-cart-13", "Envío en 48 h", "Seguimiento incluido en todos los pedidos."),
      iconBox("kit-woo-cart-14", "30 días para devolver", "Gestiona la devolución desde tu cuenta."),
    ], { columnsLayout: "3-col", gap: "20px" }),

    ctaSection(
      "kit-woo-cart-15",
      "¿Tienes dudas con tu pedido?",
      "Escríbenos y te respondemos en menos de 24 horas laborables.",
      "Contactar con soporte",
    ),
  ];
}

/** Checkout: pago, resumen y garantías. */
function checkoutKit(): PageElement[] {
  return [
    section("kit-woo-checkout-01", [
      node("kit-woo-checkout-02", ElementType.WC_BREADCRUMBS, {}, {
        backgroundColor: "transparent",
        textColor: T.muted,
        maxWidth: "100%",
      }),
      heading("kit-woo-checkout-03", "Finalizar compra", { fontSize: "38px" }),
      paragraph(
        "kit-woo-checkout-04",
        "Completa tus datos y elige el método de envío. No se realizará ningún cargo hasta confirmar el pedido.",
      ),
    ], { paddingTop: "32px", paddingBottom: "28px" }),

    section("kit-woo-checkout-05", [
      node("kit-woo-checkout-06", ElementType.WC_NOTICES, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ], { paddingTop: "0px", paddingBottom: "24px" }),

    section("kit-woo-checkout-07", [
      node("kit-woo-checkout-08", ElementType.WC_CHECKOUT_PAGE, {}, {
        backgroundColor: "transparent",
        maxWidth: "100%",
      }),
    ], { paddingTop: "0px", paddingBottom: "40px" }),

    section("kit-woo-checkout-09", [
      column("kit-woo-checkout-10", [
        heading("kit-woo-checkout-11", "Resumen del pedido", { fontSize: "24px" }),
        node("kit-woo-checkout-12", ElementType.WC_PURCHASE_SUMMARY, {
          summaryContext: "checkout",
        }, {
          backgroundColor: T.surface,
          borderWidth: "1px",
          borderColor: T.border,
          borderRadius: "14px",
          paddingTop: "20px",
          paddingBottom: "20px",
          paddingLeft: "20px",
          paddingRight: "20px",
          maxWidth: "100%",
        }),
      ]),
      column("kit-woo-checkout-13", [
        heading("kit-woo-checkout-14", "¿Necesitas ayuda?", { fontSize: "24px" }),
        paragraph(
          "kit-woo-checkout-15",
          "Si tienes un cupón, una dirección distinta de facturación o un pedido especial, estamos al otro lado.",
        ),
        button("kit-woo-checkout-16", "Contactar con soporte", "#", {
          backgroundColor: T.background,
          textColor: T.primary,
          borderWidth: "1px",
          borderColor: T.primary,
        }),
      ]),
    ], { backgroundColor: T.surface, columnsLayout: "2-col", gap: "36px", alignItems: "start" }),

    section("kit-woo-checkout-17", [
      iconBox("kit-woo-checkout-18", "Pago cifrado", "Tus datos viajan con cifrado TLS y pasarela certificada."),
      iconBox("kit-woo-checkout-19", "Envío asegurado", "Cada pedido sale con seguimiento y seguro incluido."),
      iconBox("kit-woo-checkout-20", "Factura automática", "Recibirás la factura por correo al confirmar el pago."),
    ], { columnsLayout: "3-col", gap: "20px" }),
  ];
}

export const WOOCOMMERCE_KITS: WooStarterKit[] = [
  {
    id: "woo-store",
    name: "Tienda",
    description: "Portada de tienda con grid de productos, categorías y ventajas de compra.",
    badge: "WooCommerce",
    requires: "woocommerce",
    elements: storeKit(),
  },
  {
    id: "woo-product",
    name: "Producto",
    description: "Galería, título, precio, stock, variaciones y productos relacionados.",
    badge: "WooCommerce",
    requires: "woocommerce",
    elements: productKit(),
  },
  {
    id: "woo-cart",
    name: "Carrito",
    description: "Página de carrito con avisos, totales, cross-sells y garantías.",
    badge: "WooCommerce",
    requires: "woocommerce",
    elements: cartKit(),
  },
  {
    id: "woo-checkout",
    name: "Checkout",
    description: "Finalización de compra con formulario, resumen y señales de confianza.",
    badge: "WooCommerce",
    requires: "woocommerce",
    elements: checkoutKit(),
  },
];
