import { ElementType, PageElement } from "../types";
import { getDefaultStyle } from "../utils/styleBuilder";

/**
 * Biblioteca de secciones del editor (marketplace local).
 *
 * Cada plantilla es un arbol de elementos con IDs deterministas `mkt-*`.
 * App clona el arbol con IDs nuevos antes de insertarlo, igual que los kits
 * de arranque. Todo usa tokens `var(--velocita-*)`, asi que respeta el tema,
 * el modo claro/oscuro y RTL.
 *
 * No hay dependencias externas: las imagenes sin URL muestran el placeholder
 * del editor y nunca se descarga nada al insertar.
 */

export type MarketplaceCategory =
  | "hero"
  | "features"
  | "pricing"
  | "testimonials"
  | "cta"
  | "contact"
  | "content"
  | "footer";

export interface MarketplaceTemplate {
  id: string;
  name: string;
  description: string;
  category: MarketplaceCategory;
  tags: string[];
  badge?: string;
  /** Arbol listo para clonar. Nunca se muta. */
  elements: PageElement[];
}

type Style = Partial<PageElement["style"]>;
type Content = PageElement["content"];

export const MARKETPLACE_CATEGORIES: { id: MarketplaceCategory; label: string }[] = [
  { id: "hero", label: "Heros" },
  { id: "features", label: "Caracteristicas" },
  { id: "pricing", label: "Precios" },
  { id: "testimonials", label: "Testimonios" },
  { id: "cta", label: "Llamadas a la accion" },
  { id: "contact", label: "Contacto" },
  { id: "content", label: "Contenido" },
  { id: "footer", label: "Pie de pagina" },
];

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
  node(
    id,
    ElementType.SECTION,
    {},
    {
      paddingTop: "64px",
      paddingBottom: "64px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
      ...style,
    },
    children,
  );

const columns = (
  id: string,
  layout: "2-col" | "3-col" | "4-col",
  children: PageElement[],
  style: Style = {},
) =>
  node(
    id,
    ElementType.SECTION,
    {},
    {
      paddingTop: "56px",
      paddingBottom: "56px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.background,
      maxWidth: T.content,
      columnsLayout: layout,
      gap: "24px",
      ...style,
    },
    children,
  );

const column = (id: string, children: PageElement[], style: Style = {}) =>
  node(
    id,
    ElementType.CONTAINER,
    {},
    {
      paddingTop: "0px",
      paddingBottom: "0px",
      paddingLeft: "0px",
      paddingRight: "0px",
      backgroundColor: "transparent",
      ...style,
    },
    children,
  );

const heading = (id: string, text: string, style: Style = {}) =>
  node(id, ElementType.HEADING, { text }, {
    fontSize: "38px",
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
    maxWidth: "620px",
    paddingTop: "0px",
    paddingBottom: "8px",
    ...style,
  });

const button = (id: string, label: string, style: Style = {}) =>
  node(id, ElementType.BUTTON, { label, linkUrl: "#" }, {
    backgroundColor: T.primary,
    textColor: T.onPrimary,
    fontSize: "14px",
    fontWeight: "700",
    paddingTop: "11px",
    paddingBottom: "11px",
    paddingLeft: "20px",
    paddingRight: "20px",
    borderRadius: "10px",
    textAlign: "center",
    maxWidth: "240px",
    ...style,
  });

const buttons = (id: string, children: PageElement[], style: Style = {}) =>
  node(id, ElementType.CONTAINER, {}, {
    paddingTop: "8px",
    paddingBottom: "8px",
    paddingLeft: "0px",
    paddingRight: "0px",
    backgroundColor: "transparent",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: "12px",
    ...style,
  }, children);

const iconBox = (id: string, text: string, subtext: string, style: Style = {}) =>
  node(id, ElementType.ICON_BOX, { text, subtext }, {
    backgroundColor: T.background,
    borderWidth: "1px",
    borderColor: T.border,
    borderStyle: "solid",
    borderRadius: "14px",
    paddingTop: "22px",
    paddingBottom: "22px",
    paddingLeft: "20px",
    paddingRight: "20px",
    textColor: T.text,
    textAlign: "left",
    ...style,
  });

const image = (id: string, alt: string, style: Style = {}) =>
  node(id, ElementType.IMAGE, { url: "", alt }, {
    width: "100%",
    height: "320px",
    objectFit: "cover",
    borderRadius: "16px",
    backgroundColor: T.surface,
    ...style,
  });

const statCard = (id: string, label: string, value: string, suffix = "", style: Style = {}) =>
  node(id, ElementType.STAT_CARD, { text: label, statValue: value, statSuffix: suffix }, {
    backgroundColor: T.background,
    borderWidth: "1px",
    borderColor: T.border,
    borderStyle: "solid",
    borderRadius: "12px",
    textColor: T.primary,
    paddingTop: "20px",
    paddingBottom: "20px",
    ...style,
  });

const testimonial = (id: string, text: string, author: string, style: Style = {}) =>
  node(id, ElementType.TESTIMONIAL, { text, subtext: author }, {
    backgroundColor: T.background,
    borderWidth: "1px",
    borderColor: T.border,
    borderStyle: "solid",
    borderRadius: "14px",
    paddingTop: "24px",
    paddingBottom: "24px",
    paddingLeft: "22px",
    paddingRight: "22px",
    textColor: T.text,
    ...style,
  });

const priceTable = (
  id: string,
  plan: string,
  price: string,
  features: string,
  style: Style = {},
) =>
  node(id, ElementType.PRICE_TABLE, {
    text: plan,
    statValue: price,
    statSuffix: "$",
    subtext: features,
    label: "Empezar",
    linkUrl: "#",
  }, {
    backgroundColor: T.background,
    borderWidth: "1px",
    borderColor: T.border,
    borderStyle: "solid",
    borderRadius: "16px",
    paddingTop: "26px",
    paddingBottom: "26px",
    paddingLeft: "22px",
    paddingRight: "22px",
    textColor: T.text,
    ...style,
  });

const accordion = (id: string, title: string, text: string) =>
  node(id, ElementType.ACCORDION, { text: title, subtext: text }, {
    backgroundColor: T.background,
    borderWidth: "1px",
    borderColor: T.border,
    borderStyle: "solid",
    borderRadius: "10px",
    paddingTop: "4px",
    paddingBottom: "4px",
  });

function heroSplit(): PageElement[] {
  return [
    section("mkt-hero-split-01", [
      column("mkt-hero-split-02", [
        node("mkt-hero-split-03", ElementType.ALERT, {
          text: "Nuevo: plantillas de seccion listas para editar",
        }, {
          backgroundColor: T.surface,
          textColor: T.primary,
          borderWidth: "1px",
          borderColor: T.border,
          borderStyle: "solid",
          borderRadius: "999px",
          paddingTop: "6px",
          paddingBottom: "6px",
          paddingLeft: "12px",
          paddingRight: "12px",
          fontSize: "12px",
          fontWeight: "600",
          maxWidth: "360px",
          textAlign: "center",
        }),
        heading("mkt-hero-split-04", "Publica mas rapido sin sacrificar control", {
          fontSize: "46px",
        }),
        paragraph(
          "mkt-hero-split-05",
          "Un hero preparado para lanzamientos: mensaje claro, dos acciones y una prueba visual. Cambia textos, colores y orden sin tocar codigo.",
        ),
        buttons("mkt-hero-split-06", [
          button("mkt-hero-split-07", "Empezar ahora"),
          button("mkt-hero-split-08", "Ver demo", {
            backgroundColor: "transparent",
            textColor: T.text,
            borderWidth: "1px",
            borderColor: T.border,
            borderStyle: "solid",
          }),
        ]),
        node("mkt-hero-split-09", ElementType.ICON_LIST, {
          items: [
            { text: "Sin tarjeta de credito" },
            { text: "Cancela cuando quieras" },
            { text: "Soporte en espanol" },
          ],
        }, {
          textColor: T.muted,
          fontSize: "13px",
          paddingTop: "8px",
        }),
      ]),
      column("mkt-hero-split-10", [
        image("mkt-hero-split-11", "Captura del producto"),
        node("mkt-hero-split-12", ElementType.STAT_CARD, {
          text: "Equipos activos",
          statValue: "2.400",
          statSuffix: "+",
        }, {
          backgroundColor: T.background,
          borderWidth: "1px",
          borderColor: T.border,
          borderStyle: "solid",
          borderRadius: "12px",
          textColor: T.primary,
          paddingTop: "16px",
          paddingBottom: "16px",
          marginTop: "-28px",
          marginLeft: "20px",
          marginRight: "20px",
        }),
      ]),
    ], { columnsLayout: "2-col", gap: "48px", paddingTop: "72px" }),
  ];
}

function heroCentered(): PageElement[] {
  return [
    section("mkt-hero-center-01", [
      heading("mkt-hero-center-02", "La forma mas simple de lanzar tu proxima pagina", {
        fontSize: "48px",
        textAlign: "center",
        maxWidth: "820px",
        marginLeft: "auto",
        marginRight: "auto",
      }),
      paragraph(
        "mkt-hero-center-03",
        "Disena, revisa y publica desde un solo lugar. Sin plugins pesados y sin pelearte con el maquetado.",
        { textAlign: "center", marginLeft: "auto", marginRight: "auto" },
      ),
      buttons("mkt-hero-center-04", [
        button("mkt-hero-center-05", "Crear pagina gratis"),
        button("mkt-hero-center-06", "Hablar con ventas", {
          backgroundColor: "transparent",
          textColor: T.text,
          borderWidth: "1px",
          borderColor: T.border,
          borderStyle: "solid",
        }),
      ], {
        justifyContent: "center",
        paddingTop: "12px",
      }),
      node("mkt-hero-center-07", ElementType.STAR_RATING, {
        text: "4,9 de 5 en 320 valoraciones",
      }, {
        textColor: T.muted,
        textAlign: "center",
        fontSize: "13px",
        paddingTop: "14px",
      }),
    ], { paddingTop: "88px", paddingBottom: "72px" }),
  ];
}

function featuresGrid(): PageElement[] {
  return [
    columns("mkt-features-grid-01", "3-col", [
      iconBox("mkt-features-grid-02", "Diseno visual", "Arrastra, suelta y ajusta sin escribir CSS. Todo se ve como en el frontend."),
      iconBox("mkt-features-grid-03", "Rendimiento real", "HTML y CSS estaticos por pagina. Cero JavaScript innecesario en el visitante."),
      iconBox("mkt-features-grid-04", "Control total", "Tokens, clases y componentes reutilizables para mantener coherencia."),
    ], { backgroundColor: T.surface }),
    section("mkt-features-grid-05", [
      heading("mkt-features-grid-06", "Todo lo que necesitas para publicar", {
        fontSize: "30px",
        textAlign: "center",
      }),
      paragraph(
        "mkt-features-grid-07",
        "Una biblioteca de widgets nativos, condiciones de visualizacion y un editor pensado para equipos.",
        { textAlign: "center", marginLeft: "auto", marginRight: "auto" },
      ),
      columns("mkt-features-grid-08", "3-col", [
        iconBox("mkt-features-grid-09", "Formularios", "Campos, validacion y envios sin salir del editor."),
        iconBox("mkt-features-grid-10", "SEO", "Titulos, descripcion, canonical y control de indexacion."),
        iconBox("mkt-features-grid-11", "Accesibilidad", "Foco visible, etiquetas y navegacion por teclado."),
      ], { paddingTop: "24px", backgroundColor: T.background }),
    ]),
  ];
}

function featuresSplit(): PageElement[] {
  return [
    section("mkt-features-split-01", [
      column("mkt-features-split-02", [
        heading("mkt-features-split-03", "Menos ruido, mas conversion", { fontSize: "32px" }),
        paragraph(
          "mkt-features-split-04",
          "Cada seccion tiene un objetivo. Esta combinacion elimina distracciones y deja una sola accion clara.",
        ),
        node("mkt-features-split-05", ElementType.ICON_LIST, {
          items: [
            { text: "Jerarquia visual probada en movil" },
            { text: "Contraste AA en textos y botones" },
            { text: "Carga por debajo de un segundo" },
          ],
        }, {
          textColor: T.text,
          fontSize: "15px",
          paddingTop: "6px",
        }),
        button("mkt-features-split-06", "Ver como funciona", {
          backgroundColor: "transparent",
          textColor: T.primary,
          borderWidth: "1px",
          borderColor: T.primary,
          borderStyle: "solid",
        }),
      ]),
      column("mkt-features-split-07", [
        image("mkt-features-split-08", "Panel de metricas", { height: "360px" }),
      ]),
    ], { columnsLayout: "2-col", gap: "48px", backgroundColor: T.surface }),
  ];
}

function pricingThree(): PageElement[] {
  return [
    section("mkt-pricing-01", [
      heading("mkt-pricing-02", "Precios que crecen contigo", { fontSize: "34px", textAlign: "center" }),
      paragraph(
        "mkt-pricing-03",
        "Sin costes ocultos. Cambia de plan cuando lo necesites.",
        { textAlign: "center", marginLeft: "auto", marginRight: "auto" },
      ),
      columns("mkt-pricing-04", "3-col", [
        priceTable("mkt-pricing-05", "Starter", "0", "1 sitio · 5 paginas · Soporte por email"),
        priceTable("mkt-pricing-06", "Pro", "29", "5 sitios · Paginas ilimitadas · Soporte prioritario · Plantillas premium", {
          borderColor: T.primary,
          borderWidth: "2px",
        }),
        priceTable("mkt-pricing-07", "Agencia", "79", "Sitios ilimitados · Multiusuario · Marca blanca · Soporte dedicado"),
      ], { paddingTop: "16px", backgroundColor: T.surface }),
    ]),
  ];
}

function testimonialFeature(): PageElement[] {
  return [
    section("mkt-testimonial-feature-01", [
      column("mkt-testimonial-feature-02", [
        testimonial(
          "mkt-testimonial-feature-03",
          "Pasamos de una agencia a tres personas del equipo. Publicamos el doble y el sitio carga mucho mejor.",
          "Lucia Fernandez, responsable digital",
          { borderWidth: "0px", paddingLeft: "0px", paddingRight: "0px" },
        ),
        buttons("mkt-testimonial-feature-04", [
          button("mkt-testimonial-feature-05", "Leer el caso completo"),
        ]),
      ]),
      column("mkt-testimonial-feature-06", [
        statCard("mkt-testimonial-feature-07", "Tiempo de carga", "0,8", " s"),
        statCard("mkt-testimonial-feature-08", "Conversión", "+38", "%"),
        statCard("mkt-testimonial-feature-09", "Paginas creadas", "64", ""),
      ], { gap: "12px" }),
    ], { columnsLayout: "2-col", gap: "48px", backgroundColor: T.surface }),
  ];
}

function testimonialsGrid(): PageElement[] {
  return [
    section("mkt-testimonials-01", [
      heading("mkt-testimonials-02", "Equipos que ya publican con Velocity", {
        fontSize: "32px",
        textAlign: "center",
      }),
      columns("mkt-testimonials-03", "3-col", [
        testimonial("mkt-testimonials-04", "La curva de aprendizaje fue de una tarde. Al dia siguiente ya teniamos la landing en produccion.", "Andres M., fundador"),
        testimonial("mkt-testimonials-05", "Lo que mas usamos son las condiciones y los componentes. Mantener diez landings ahora es trivial.", "Paula R., marketing"),
        testimonial("mkt-testimonials-06", "El soporte respondio en menos de una hora y nos ayudo a migrar las plantillas antiguas.", "Diego S., desarrollo"),
      ], { paddingTop: "16px", backgroundColor: T.background }),
    ]),
  ];
}

function ctaBand(): PageElement[] {
  return [
    section("mkt-cta-band-01", [
      node("mkt-cta-band-02", ElementType.CTA, {
        text: "Tu proxima pagina puede estar lista hoy",
        subtext: "Crea una cuenta, elige una plantilla y publica. Sin permanencia.",
        label: "Empezar gratis",
        linkUrl: "#",
      }, {
        backgroundColor: "transparent",
        textColor: T.onPrimary,
        textAlign: "center",
        maxWidth: "760px",
        marginLeft: "auto",
        marginRight: "auto",
      }),
    ], { backgroundColor: T.primary, paddingTop: "56px", paddingBottom: "56px" }),
  ];
}

function contactSplit(): PageElement[] {
  return [
    section("mkt-contact-01", [
      column("mkt-contact-02", [
        heading("mkt-contact-03", "Hablemos de tu proyecto", { fontSize: "32px" }),
        paragraph(
          "mkt-contact-04",
          "Cuentanos que necesitas y te respondemos en menos de 48 horas laborables.",
        ),
        node("mkt-contact-05", ElementType.ICON_LIST, {
          items: [
            { text: "hola@ejemplo.com" },
            { text: "+34 600 000 000" },
            { text: "Lunes a viernes, 9:00-18:00" },
          ],
        }, { textColor: T.text, fontSize: "14px", paddingTop: "10px" }),
      ]),
      column("mkt-contact-06", [
        node("mkt-contact-07", ElementType.FORM, {
          text: "Solicitar informacion",
          subtext: "Los campos con * son obligatorios.",
          formSubmitLabel: "Enviar solicitud",
          formFields: [
            { id: "mkt-contact-name", type: "text", label: "Nombre", name: "nombre", required: true, width: "50", step: 1 },
            { id: "mkt-contact-email", type: "email", label: "Email", name: "email", required: true, width: "50", step: 1 },
            { id: "mkt-contact-company", type: "text", label: "Empresa", name: "empresa", required: false, width: "100", step: 1 },
            { id: "mkt-contact-message", type: "textarea", label: "Mensaje", name: "mensaje", required: true, width: "100", step: 1 },
          ],
        }, {
          backgroundColor: T.background,
          borderWidth: "1px",
          borderColor: T.border,
          borderStyle: "solid",
          borderRadius: "16px",
          paddingTop: "24px",
          paddingBottom: "24px",
          paddingLeft: "22px",
          paddingRight: "22px",
          textColor: T.text,
        }),
      ]),
    ], { columnsLayout: "2-col", gap: "48px" }),
  ];
}

function faq(): PageElement[] {
  return [
    section("mkt-faq-01", [
      heading("mkt-faq-02", "Preguntas frecuentes", { fontSize: "32px", textAlign: "center" }),
      paragraph(
        "mkt-faq-03",
        "Lo que suele preguntar el equipo antes de empezar.",
        { textAlign: "center", marginLeft: "auto", marginRight: "auto" },
      ),
      column("mkt-faq-04", [
        accordion("mkt-faq-05", "Puedo usar mi tema actual?", "Si. Velocity solo sustituye el contenido de las paginas que edites; el resto del tema sigue igual."),
        accordion("mkt-faq-06", "Que pasa si desactivo el plugin?", "Tu contenido sigue en WordPress. Los shortcodes y el HTML generado dejan de renderizarse hasta que lo reactives."),
        accordion("mkt-faq-07", "Necesito saber CSS?", "No. Puedes ajustar todo desde el panel. Si quieres, tambien puedes anadir clases y CSS propio."),
        accordion("mkt-faq-08", "Funciona con WooCommerce?", "Si. Hay widgets nativos para producto, carrito y checkout, y se ocultan si Woo no esta activo."),
      ], { gap: "10px", maxWidth: "760px", marginLeft: "auto", marginRight: "auto" }),
    ]),
  ];
}

function statsBand(): PageElement[] {
  return [
    section("mkt-stats-01", [
      heading("mkt-stats-02", "Numeros que hablan por si solos", {
        fontSize: "30px",
        textAlign: "center",
      }),
      columns("mkt-stats-03", "4-col", [
        statCard("mkt-stats-04", "Sitios publicados", "12.000", "+"),
        statCard("mkt-stats-05", "Paginas creadas", "180.000", ""),
        statCard("mkt-stats-06", "Carga media", "0,6", " s"),
        statCard("mkt-stats-07", "Satisfaccion", "98", "%"),
      ], { paddingTop: "16px", backgroundColor: T.surface }),
    ]),
  ];
}

function newsletterSplit(): PageElement[] {
  return [
    section("mkt-newsletter-01", [
      column("mkt-newsletter-02", [
        heading("mkt-newsletter-03", "Una idea util cada semana", { fontSize: "30px" }),
        paragraph(
          "mkt-newsletter-04",
          "Rendimiento, contenido y producto. Sin relleno y sin enviar mas de un correo por semana.",
        ),
      ]),
      column("mkt-newsletter-05", [
        node("mkt-newsletter-06", ElementType.NEWSLETTER, {
          text: "Suscribete",
          subtext: "Puedes darte de baja en cualquier momento.",
        }, {
          backgroundColor: T.primary,
          textColor: T.onPrimary,
          borderRadius: "16px",
          paddingTop: "26px",
          paddingBottom: "26px",
          paddingLeft: "24px",
          paddingRight: "24px",
          textAlign: "center",
        }),
      ]),
    ], { columnsLayout: "2-col", gap: "48px" }),
  ];
}

function footerColumns(): PageElement[] {
  const linkList = (id: string, items: string[]) =>
    node(id, ElementType.ICON_LIST, { items: items.map((text) => ({ text })) }, {
      textColor: T.muted,
      fontSize: "13px",
      paddingTop: "6px",
    });

  return [
    node("mkt-footer-01", ElementType.SECTION, {}, {
      paddingTop: "56px",
      paddingBottom: "40px",
      paddingLeft: "24px",
      paddingRight: "24px",
      backgroundColor: T.surface,
      maxWidth: T.content,
      columnsLayout: "4-col",
      gap: "28px",
    }, [
      column("mkt-footer-02", [
        heading("mkt-footer-03", "Velocity", { fontSize: "20px" }),
        paragraph("mkt-footer-04", "Paginas rapidas, equipo tranquilo.", { fontSize: "13px" }),
        node("mkt-footer-05", ElementType.SOCIAL_ICONS, {}, { paddingTop: "8px" }),
      ]),
      column("mkt-footer-06", [
        heading("mkt-footer-07", "Producto", { fontSize: "14px" }),
        linkList("mkt-footer-08", ["Editor", "Plantillas", "Precios", "Novedades"]),
      ]),
      column("mkt-footer-09", [
        heading("mkt-footer-10", "Recursos", { fontSize: "14px" }),
        linkList("mkt-footer-11", ["Documentacion", "Guias", "Soporte", "Estado"]),
      ]),
      column("mkt-footer-12", [
        heading("mkt-footer-13", "Legal", { fontSize: "14px" }),
        linkList("mkt-footer-14", ["Privacidad", "Terminos", "Cookies", "Contacto"]),
      ]),
    ]),
  ];
}

const builders: Array<Omit<MarketplaceTemplate, "elements"> & { build: () => PageElement[] }> = [
  {
    id: "hero-split",
    name: "Hero dividido",
    description: "Mensaje, dos acciones y una prueba visual en dos columnas.",
    category: "hero",
    tags: ["landing", "producto", "dos columnas"],
    badge: "Popular",
    build: heroSplit,
  },
  {
    id: "hero-centered",
    name: "Hero centrado",
    description: "Titulo grande, subtitulo y botones centrados para maximizar foco.",
    category: "hero",
    tags: ["landing", "centrado", "conversion"],
    build: heroCentered,
  },
  {
    id: "features-grid",
    name: "Caracteristicas en rejilla",
    description: "Seis beneficios en dos filas de tarjetas con iconos.",
    category: "features",
    tags: ["beneficios", "iconos", "rejilla"],
    build: featuresGrid,
  },
  {
    id: "features-split",
    name: "Beneficios con imagen",
    description: "Lista de beneficios a la izquierda y captura a la derecha.",
    category: "features",
    tags: ["beneficios", "imagen", "dos columnas"],
    build: featuresSplit,
  },
  {
    id: "pricing-three",
    name: "Tres planes",
    description: "Comparativa de precios con plan destacado y caracteristicas.",
    category: "pricing",
    tags: ["precios", "planes", "saas"],
    badge: "Nuevo",
    build: pricingThree,
  },
  {
    id: "testimonial-feature",
    name: "Testimonio destacado",
    description: "Cita grande junto a tres metricas de impacto.",
    category: "testimonials",
    tags: ["testimonio", "metricas", "caso"],
    build: testimonialFeature,
  },
  {
    id: "testimonials-grid",
    name: "Tres testimonios",
    description: "Prueba social en tres tarjetas para cierre de pagina.",
    category: "testimonials",
    tags: ["testimonios", "prueba social"],
    build: testimonialsGrid,
  },
  {
    id: "cta-band",
    name: "Banda de conversion",
    description: "Franja de color con una sola llamada a la accion.",
    category: "cta",
    tags: ["cta", "conversion", "franja"],
    build: ctaBand,
  },
  {
    id: "contact-split",
    name: "Contacto con formulario",
    description: "Datos de contacto y formulario validado en dos columnas.",
    category: "contact",
    tags: ["contacto", "formulario", "leads"],
    build: contactSplit,
  },
  {
    id: "faq",
    name: "Preguntas frecuentes",
    description: "Cuatro acordeones listos para resolver dudas habituales.",
    category: "content",
    tags: ["faq", "acordeon", "soporte"],
    build: faq,
  },
  {
    id: "stats-band",
    name: "Banda de metricas",
    description: "Cuatro cifras clave para reforzar credibilidad.",
    category: "content",
    tags: ["metricas", "numeros", "confianza"],
    build: statsBand,
  },
  {
    id: "newsletter-split",
    name: "Newsletter",
    description: "Texto de valor y captacion de email en una franja.",
    category: "content",
    tags: ["newsletter", "email", "captacion"],
    build: newsletterSplit,
  },
  {
    id: "footer-columns",
    name: "Pie de cuatro columnas",
    description: "Marca, enlaces y redes sociales en una rejilla ordenada.",
    category: "footer",
    tags: ["footer", "enlaces", "redes"],
    build: footerColumns,
  },
];

export const MARKETPLACE_TEMPLATES: MarketplaceTemplate[] = builders.map(
  ({ build, ...meta }) => ({ ...meta, elements: build() }),
);

export function getMarketplaceTemplate(id: string): MarketplaceTemplate | undefined {
  return MARKETPLACE_TEMPLATES.find((template) => template.id === id);
}

export function marketplaceNodeCount(elements: PageElement[]): number {
  let count = 0;
  for (const element of elements) {
    count += 1;
    if (element.children?.length) count += marketplaceNodeCount(element.children);
  }
  return count;
}
