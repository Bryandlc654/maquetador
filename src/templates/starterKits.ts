import { ElementType, PageElement } from "../types";
import { getDefaultStyle } from "../utils/styleBuilder";
import { WOOCOMMERCE_KITS, type WooStarterKitId } from "./woocommerceKits";

/**
 * Kits de arranque del editor.
 * Se insertan como copia profunda con IDs nuevos (ver App.handleUseStarterKit).
 * Los IDs de origen son deterministas (`kit-<id>-NN`) para tests.
 * Los estilos usan tokens del sitio, así que respetan claro/oscuro y RTL.
 */

type Style = Partial<PageElement["style"]>;
type Content = PageElement["content"];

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

const heroSection = (id: string, style: Style = {}, children: PageElement[] = []) =>
  node(id, ElementType.SECTION, {}, {
    paddingTop: "72px",
    paddingBottom: "64px",
    paddingLeft: "24px",
    paddingRight: "24px",
    backgroundColor: T.surface,
    maxWidth: T.content,
    ...style,
  }, children);

const heading = (id: string, text: string, style: Style = {}) =>
  node(id, ElementType.HEADING, { text }, {
    fontSize: "40px",
    fontWeight: "800",
    lineHeight: "1.15",
    textColor: T.text,
    textAlign: "center",
    paddingTop: "0px",
    paddingBottom: "12px",
    ...style,
  });

const paragraph = (id: string, text: string, style: Style = {}) =>
  node(id, ElementType.PARAGRAPH, { text }, {
    fontSize: "17px",
    lineHeight: "1.7",
    textColor: T.muted,
    textAlign: "center",
    maxWidth: "680px",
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

const card = (id: string, children: PageElement[], style: Style = {}) =>
  node(id, ElementType.CONTAINER, {}, {
    backgroundColor: T.background,
    borderWidth: "1px",
    borderColor: T.border,
    borderRadius: "14px",
    paddingTop: "24px",
    paddingBottom: "24px",
    paddingLeft: "20px",
    paddingRight: "20px",
    ...style,
  }, children);

const column = (id: string, children: PageElement[], style: Style = {}) =>
  node(id, ElementType.CONTAINER, {}, {
    backgroundColor: "transparent",
    paddingTop: "0px",
    paddingBottom: "0px",
    paddingLeft: "0px",
    paddingRight: "0px",
    ...style,
  }, children);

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

const feature = (id: string, title: string, text: string) =>
  iconBox(id, title, text);

const iconBox = (id: string, title: string, text: string, style: Style = {}) =>
  node(id, ElementType.ICON_BOX, { text: title, subtext: text }, {
    backgroundColor: T.background,
    borderWidth: "1px",
    borderColor: T.border,
    borderRadius: "14px",
    paddingTop: "22px",
    paddingBottom: "22px",
    paddingLeft: "20px",
    paddingRight: "20px",
    textColor: T.text,
    textAlign: "left",
    ...style,
  });

export type BaseStarterKitId = "saas" | "corporate" | "blog" | "store";
export type StarterKitId = BaseStarterKitId | WooStarterKitId;

export interface StarterKit {
  id: StarterKitId;
  name: string;
  description: string;
  badge: string;
  /** Los kits de WooCommerce solo se muestran/insertan si Woo está activo. */
  requires?: "woocommerce";
  elements: PageElement[];
}

function saasKit(): PageElement[] {
  return [
    heroSection("kit-saas-01", {}, [
      heading("kit-saas-02", "El software que crece con tu equipo", { fontSize: "46px" }),
      paragraph(
        "kit-saas-03",
        "Gestiona proyectos, clientes y métricas en un solo lugar. Sin hojas de cálculo, sin fricción y con informes listos para decidir.",
      ),
      button("kit-saas-04", "Solicitar una demo"),
    ]),
    node("kit-saas-05", ElementType.SECTION, {}, {
      paddingTop: "56px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
      columnsLayout: "3-col",
      gap: "20px",
    }, [
      feature("kit-saas-06", "Velocidad real", "Cada pantalla responde en menos de 100 ms, incluso con miles de registros."),
      feature("kit-saas-07", "Seguridad por diseño", "Roles, permisos y registros de auditoría desde el primer día."),
      feature("kit-saas-08", "Integraciones", "Conecta tu CRM, tu facturación y tus herramientas de soporte."),
    ]),
    node("kit-saas-09", ElementType.SECTION, {}, {
      paddingTop: "48px",
      paddingBottom: "48px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.surface,
      maxWidth: T.content,
      columnsLayout: "3-col",
      gap: "20px",
    }, [
      node("kit-saas-10", ElementType.STAT_CARD, { text: "Disponibilidad", statValue: "99,9", statSuffix: "%" }, { backgroundColor: T.background, borderWidth: "1px", borderColor: T.border, borderRadius: "12px", textColor: T.primary, paddingTop: "20px", paddingBottom: "20px" }),
      node("kit-saas-11", ElementType.STAT_CARD, { text: "Equipos", statValue: "1.200", statSuffix: "+" }, { backgroundColor: T.background, borderWidth: "1px", borderColor: T.border, borderRadius: "12px", textColor: T.primary, paddingTop: "20px", paddingBottom: "20px" }),
      node("kit-saas-12", ElementType.STAT_CARD, { text: "Soporte", statValue: "24", statSuffix: " h" }, { backgroundColor: T.background, borderWidth: "1px", borderColor: T.border, borderRadius: "12px", textColor: T.primary, paddingTop: "20px", paddingBottom: "20px" }),
    ]),
    node("kit-saas-13", ElementType.SECTION, {}, {
      paddingTop: "56px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
    }, [
      heading("kit-saas-14", "Lo que dicen los equipos", { fontSize: "30px" }),
      card("kit-saas-15", [
        node("kit-saas-16", ElementType.TESTIMONIAL, {
          text: "Pasamos de tres herramientas a una. El equipo comercial dejó de pedir informes y empezó a usar el producto.",
          subtext: "Marta Ruiz · Directora de operaciones",
        }, { textColor: T.text, backgroundColor: "transparent" }),
      ], { maxWidth: "760px", marginLeft: "auto", marginRight: "auto" }),
    ]),
    ctaSection(
      "kit-saas-17",
      "¿Listo para ordenar tu operación?",
      "Prueba el espacio de trabajo durante 14 días. No pedimos tarjeta.",
      "Crear cuenta gratis",
    ),
  ];
}

function corporateKit(): PageElement[] {
  return [
    heroSection("kit-corporate-01", { backgroundColor: T.background, paddingTop: "80px" }, [
      heading("kit-corporate-02", "Ingeniería y estrategia para crecer con criterio", { fontSize: "44px" }),
      paragraph(
        "kit-corporate-03",
        "Acompañamos a empresas industriales y de servicios en la modernización de sus procesos, con equipos senior y objetivos medibles.",
      ),
      button("kit-corporate-04", "Conoce la empresa"),
    ]),
    node("kit-corporate-05", ElementType.SECTION, {}, {
      paddingTop: "56px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.surface,
      maxWidth: T.content,
      columnsLayout: "2-col",
      gap: "32px",
    }, [
      column("kit-corporate-06", [
        heading("kit-corporate-06-h", "20 años resolviendo problemas complejos", { fontSize: "26px", textAlign: "left" }),
        paragraph("kit-corporate-06-p", "Nacimos como un taller de automatización y hoy somos un socio tecnológico con presencia en cuatro países.", { textAlign: "left", maxWidth: "100%" }),
      ]),
      column("kit-corporate-07", [
        heading("kit-corporate-07-h", "Un equipo que se queda", { fontSize: "26px", textAlign: "left" }),
        paragraph("kit-corporate-07-p", "Cada proyecto lo lidera la misma persona de principio a fin. Sin rotación, sin traspasos a mitad de camino.", { textAlign: "left", maxWidth: "100%" }),
      ]),
    ]),
    node("kit-corporate-10", ElementType.SECTION, {}, {
      paddingTop: "56px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
      columnsLayout: "3-col",
      gap: "20px",
    }, [
      iconBox("kit-corporate-11", "Consultoría", "Diagnóstico, hoja de ruta y prioridades defendibles ante el comité."),
      iconBox("kit-corporate-12", "Implantación", "Equipos mixtos que entregan por iteraciones y miden el impacto."),
      iconBox("kit-corporate-13", "Soporte", "Un interlocutor técnico con acuerdos de servicio claros."),
    ]),
    node("kit-corporate-14", ElementType.SECTION, {}, {
      paddingTop: "56px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.surface,
      maxWidth: T.content,
      columnsLayout: "2-col",
      gap: "36px",
    }, [
      column("kit-corporate-15", [
        heading("kit-corporate-15-h", "Hablemos de tu próximo reto", { fontSize: "26px", textAlign: "left" }),
        paragraph("kit-corporate-15-p", "Cuéntanos el contexto y te propondremos una primera reunión sin compromiso.", { textAlign: "left", maxWidth: "100%" }),
      ]),
      column("kit-corporate-17", [
        node("kit-corporate-17-form", ElementType.FORM, {
          text: "Solicitar información",
          subtext: "Respondemos en menos de 48 horas laborables.",
          formSubmitLabel: "Enviar solicitud",
        }, {
          backgroundColor: T.background,
          borderWidth: "1px",
          borderColor: T.border,
          borderRadius: "14px",
          paddingTop: "22px",
          paddingBottom: "22px",
          paddingLeft: "20px",
          paddingRight: "20px",
          textColor: T.text,
        }),
      ]),
    ]),
    ctaSection(
      "kit-corporate-18",
      "Convertimos complejidad en un plan ejecutable",
      "Descubre cómo trabajamos y qué esperar en el primer mes.",
      "Ver metodología",
    ),
  ];
}

function blogKit(): PageElement[] {
  return [
    heroSection("kit-blog-01", { paddingTop: "64px", paddingBottom: "48px" }, [
      heading("kit-blog-02", "Ideas claras para publicar mejor", { fontSize: "38px" }),
      paragraph("kit-blog-03", "Notas sobre contenido, producto y rendimiento escritas para quien publica cada semana."),
    ]),
    node("kit-blog-04", ElementType.SECTION, {}, {
      paddingTop: "40px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
      columnsLayout: "sidebar-right",
      gap: "32px",
    }, [
      column("kit-blog-05", [
        heading("kit-blog-05-h", "Últimas entradas", { fontSize: "24px", textAlign: "left" }),
        node("kit-blog-06", ElementType.POST_LIST, {}, { backgroundColor: "transparent", textColor: T.text, maxWidth: "100%" }),
        divider("kit-blog-07"),
        heading("kit-blog-08", "Categorías", { fontSize: "20px", textAlign: "left" }),
        paragraph("kit-blog-09", "Diseño · SEO · Negocio · Herramientas", { textAlign: "left", fontSize: "15px", maxWidth: "100%" }),
      ]),
      card("kit-blog-10", [
        heading("kit-blog-11", "Sobre este blog", { fontSize: "18px", textAlign: "left" }),
        paragraph("kit-blog-12", "Una publicación independiente sobre cómo construir sitios rápidos y mantenibles.", { textAlign: "left", fontSize: "14px", maxWidth: "100%" }),
        node("kit-blog-13", ElementType.NEWSLETTER, {
          text: "Una idea cada viernes",
          subtext: "Sin ruido. Solo lo que aplicamos en proyectos reales.",
        }, {
          backgroundColor: T.surface,
          borderRadius: "10px",
          paddingTop: "16px",
          paddingBottom: "16px",
          paddingLeft: "14px",
          paddingRight: "14px",
          textColor: T.text,
        }),
      ], { backgroundColor: T.surface }),
    ]),
    ctaSection("kit-blog-14", "¿Escribes sobre producto?", "Cuéntanos tu proyecto y lo publicamos con contexto.", "Proponer un artículo"),
  ];
}

function divider(id: string): PageElement {
  return node(id, ElementType.DIVIDER, {}, {
    borderColor: T.border,
    borderWidth: "1px",
    marginTop: "12px",
    marginBottom: "12px",
  });
}

function storeKit(): PageElement[] {
  return [
    heroSection("kit-store-01", { paddingTop: "64px", paddingBottom: "56px" }, [
      heading("kit-store-02", "Objetos que duran más de lo que crees", { fontSize: "42px" }),
      paragraph("kit-store-03", "Una selección corta, fabricada en talleres cercanos y con garantía real de cinco años."),
      button("kit-store-04", "Ver catálogo"),
    ]),
    node("kit-store-05", ElementType.SECTION, {}, {
      paddingTop: "40px",
      paddingBottom: "48px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
    }, [
      heading("kit-store-06", "Selección destacada", { fontSize: "28px" }),
      node("kit-store-07", ElementType.PRICE_LIST, {
        showDividers: true,
        items: [
          { name: "Chaqueta de lino", description: "Corte recto, tres colores de temporada", price: "129 €", badge: "Nuevo" },
          { name: "Bolso de campo", description: "Cuero vegetal y herrajes de latón", price: "189 €" },
          { name: "Bufanda de lana", description: "Tejida en taller local, edición limitada", price: "59 €" },
        ],
      }, { backgroundColor: "transparent", textColor: T.text, maxWidth: "100%" }),
    ]),
    node("kit-store-08", ElementType.SECTION, {}, {
      paddingTop: "48px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.surface,
      maxWidth: T.content,
      columnsLayout: "3-col",
      gap: "20px",
    }, [
      iconBox("kit-store-09", "Envío en 48 h", "Salimos el mismo día si el pedido entra antes de las 14:00."),
      iconBox("kit-store-10", "Devolución sencilla", "30 días para probar sin justificar nada."),
      iconBox("kit-store-11", "Pago seguro", "Tarjeta, transferencia y pago a plazos sin intereses."),
    ]),
    node("kit-store-12", ElementType.SECTION, {}, {
      paddingTop: "40px",
      paddingBottom: "48px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
    }, [
      heading("kit-store-13", "Lo que cuentan quienes compran", { fontSize: "26px" }),
      card("kit-store-14", [
        node("kit-store-15", ElementType.TESTIMONIAL, {
          text: "El detalle de las costuras se nota. Compré una y volví por dos más para regalar.",
          subtext: "Lucía M. · Cliente desde 2024",
        }, { textColor: T.text, backgroundColor: "transparent" }),
      ], { maxWidth: "720px", marginLeft: "auto", marginRight: "auto" }),
    ]),
    ctaSection("kit-store-16", "Consigue el tuyo antes de que se agote", "Producción limitada por temporada.", "Comprar ahora"),
  ];
}

export const STARTER_KITS: StarterKit[] = [
  {
    id: "saas",
    name: "SaaS Landing",
    description: "Hero, beneficios, métricas, testimonio y cierre para presentar un producto digital.",
    badge: "Landing",
    elements: saasKit(),
  },
  {
    id: "corporate",
    name: "Corporativo",
    description: "Presentación institucional, servicios, formulario de contacto y cierre.",
    badge: "Corporativo",
    elements: corporateKit(),
  },
  {
    id: "blog",
    name: "Blog editorial",
    description: "Portada con últimas entradas, barra lateral y captación de suscriptores.",
    badge: "Blog",
    elements: blogKit(),
  },
  {
    id: "store",
    name: "Escaparate",
    description: "Portada de marca con selección de producto, ventajas de compra, reseña y cierre.",
    badge: "Escaparate",
    elements: storeKit(),
  },
  ...WOOCOMMERCE_KITS,
];

export function getStarterKit(id: string): StarterKit | undefined {
  return STARTER_KITS.find((kit) => kit.id === id);
}
