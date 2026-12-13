import { CURRENT_SCHEMA_VERSION, ElementType, type PageElement } from "../../types";
import { defaultStyles, generateId } from "../../data";
import { getDefaultStyle } from "../../utils/styleBuilder";

/**
 * Construcción de elementos nuevos con su contenido de ejemplo.
 *
 * Sale de `handleAddElement` en App.tsx: es catálogo de valores por defecto,
 * no flujo de UI, así que se mantiene aislado y reutilizable.
 */

export interface NewElementOptions {
  /** El elemento nuevo se inserta dentro de otro contenedor. */
  nested?: boolean;
}

export function buildNewElement(type: ElementType, options: NewElementOptions = {}): PageElement {
  const baseStyle = { ...(defaultStyles[type] || {}) };
  if (type === ElementType.SECTION && options.nested) {
    baseStyle.maxWidth = "100%";
  }

  const newEl: PageElement = {
    id: `el-${generateId()}`,
    type,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    content: {
      text: type === ElementType.HEADING ? "Nuevo Encabezado" : type === ElementType.PARAGRAPH ? "Texto de ejemplo optimizado para lectura." : type === ElementType.ICON_BOX ? "Titulo del Servicio" : type === ElementType.TESTIMONIAL ? "Excelente servicio, transformo completamente nuestro sitio web." : type === ElementType.ACCORDION ? "Pregunta frecuente" : type === ElementType.TABS ? "Contenido de la pestana" : type === ElementType.PROGRESS_BAR ? "Habilidad" : type === ElementType.ALERT ? "Informacion importante" : type === ElementType.PRICE_TABLE ? "Plan Basico" : type === ElementType.FLIP_BOX ? "Texto Frontal" : type === ElementType.MENU_ANCHOR ? "mi-seccion" : type === ElementType.CTA ? "Impulsa tu negocio hoy" : type === ElementType.TEAM_MEMBER ? "Carlos Rodriguez" : type === ElementType.COUNTDOWN ? "2027-01-01" : type === ElementType.GALLERY ? "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400,https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400,https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400" : type === ElementType.FORM ? "Formulario de contacto" : type === ElementType.LOGIN ? "Iniciar Sesion" : undefined,
      label: type === ElementType.BUTTON ? "Saber Mas" : type === ElementType.CTA ? "Empezar ahora" : undefined,
      linkUrl: type === ElementType.BUTTON ? "#" : type === ElementType.CTA ? "#" : undefined,
      url: type === ElementType.IMAGE ? "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800" : type === ElementType.SITE_LOGO ? "https://via.placeholder.com/180x60?text=Logo" : type === ElementType.VIDEO ? "https://www.w3schools.com/html/mov_bbb.mp4" : type === ElementType.GOOGLE_MAPS ? "https://maps.google.com/?q=New+York" : type === ElementType.TEAM_MEMBER ? "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200" : type === ElementType.AUDIO ? "https://www.w3schools.com/html/horse.mp3" : undefined,
      subtext: type === ElementType.ICON_BOX ? "Descripcion breve del servicio o caracteristica." : type === ElementType.TESTIMONIAL ? "Maria Garcia" : type === ElementType.ACCORDION ? "Respuesta a la pregunta frecuente con informacion detallada." : type === ElementType.ALERT ? "Detalles adicionales del mensaje informativo." : type === ElementType.PRICE_TABLE ? "Caracteristica 1, Caracteristica 2, Caracteristica 3" : type === ElementType.FLIP_BOX ? "Texto trasero al hacer hover." : type === ElementType.CTA ? "Descripcion del llamado a la accion." : type === ElementType.TEAM_MEMBER ? "CEO & Fundador" : type === ElementType.BLOCKQUOTE ? "Steve Jobs" : type === ElementType.NEWSLETTER ? "Recibe las ultimas noticias y actualizaciones." : type === ElementType.LOGIN ? "Accede a tu cuenta" : type === ElementType.FORM ? "Completa el formulario y te contactaremos." : undefined,
      statValue: type === ElementType.STAT_CARD ? "100" : type === ElementType.COUNTER ? "1500" : type === ElementType.PROGRESS_BAR ? "75" : type === ElementType.STAR_RATING ? "5" : type === ElementType.PRICE_TABLE ? "29" : undefined,
      statSuffix: type === ElementType.STAT_CARD ? "%" : type === ElementType.COUNTER ? "+" : type === ElementType.PRICE_TABLE ? "$" : undefined,
      queryCategory: type === ElementType.POST_LIST || type === ElementType.LOOP_GRID ? "" : undefined,
      queryLimit: type === ElementType.POST_LIST || type === ElementType.LOOP_GRID ? 3 : undefined,
      queryPostType: type === ElementType.LOOP_GRID ? "post" : undefined,
      queryOrderBy: type === ElementType.LOOP_GRID ? "date" : undefined,
      queryOrder: type === ElementType.LOOP_GRID ? "DESC" : undefined,
      queryOffset: type === ElementType.LOOP_GRID ? 0 : undefined,
      loopLayout: type === ElementType.LOOP_GRID ? "grid" : undefined,
      loopColumns: type === ElementType.LOOP_GRID ? "3" : undefined,
      loopGap: type === ElementType.LOOP_GRID ? "20px" : undefined,
      paginationType: type === ElementType.LOOP_GRID ? "none" : undefined,
      html: type === ElementType.HTML_BLOCK ? "<div style='padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;color:#166534;text-align:center'>Bloque HTML personalizado</div>" : undefined,
    },
    style: getDefaultStyle(baseStyle),
    children: type === ElementType.CAROUSEL ? [{ id: `el-${generateId()}`, type: ElementType.SECTION, content: {}, style: getDefaultStyle({ minHeight: "200px", backgroundColor: "#6366f1", paddingTop: "60px", paddingBottom: "60px", borderRadius: "0px" }), children: [{ id: `el-${generateId()}`, type: ElementType.HEADING, content: { text: "Diapositiva 1" }, style: getDefaultStyle({ fontSize: "28px", fontWeight: "800", textAlign: "center", textColor: "#ffffff" }) }, { id: `el-${generateId()}`, type: ElementType.PARAGRAPH, content: { text: "Contenido de la diapositiva." }, style: getDefaultStyle({ fontSize: "16px", textAlign: "center", textColor: "rgba(255,255,255,0.8)" }) }] }] : type === ElementType.LOOP_GRID ? [{
      id: `el-${generateId()}`,
      type: ElementType.CONTAINER,
      content: {},
      style: getDefaultStyle({
        backgroundColor: "#ffffff",
        borderRadius: "12px",
        paddingTop: "16px",
        paddingBottom: "16px",
        paddingLeft: "16px",
        paddingRight: "16px",
        borderWidth: "1px",
        borderColor: "#e2e8f0",
        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)",
        flexDirection: "column",
      }),
      children: [
        {
          id: `el-${generateId()}`,
          type: ElementType.IMAGE,
          content: { url: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800", alt: "Post Thumbnail" },
          dynamicBinding: { enabled: true, fieldKey: "post_featured_image", fallbackValue: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800" },
          style: getDefaultStyle({ borderRadius: "8px", height: "180px", objectFit: "cover", width: "100%", marginBottom: "12px" }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.HEADING,
          content: { text: "Título de la publicación" },
          dynamicBinding: { enabled: true, fieldKey: "post_title", fallbackValue: "Título de la publicación" },
          style: getDefaultStyle({ fontSize: "18px", fontWeight: "700", textAlign: "left", textColor: "#0f172a", marginBottom: "8px" }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.PARAGRAPH,
          content: { text: "Extracto optimizado de la entrada para mostrar contenido dinámico." },
          dynamicBinding: { enabled: true, fieldKey: "post_excerpt", fallbackValue: "Extracto optimizado de la entrada..." },
          style: getDefaultStyle({ fontSize: "13px", textColor: "#64748b", textAlign: "left", lineHeight: "1.5", marginBottom: "12px" }),
        },
        {
          id: `el-${generateId()}`,
          type: ElementType.BUTTON,
          content: { label: "Leer artículo", linkUrl: "#" },
          style: getDefaultStyle({ fontSize: "12px", backgroundColor: "#4f46e5", textColor: "#ffffff", borderRadius: "6px", paddingTop: "8px", paddingBottom: "8px", paddingLeft: "14px", paddingRight: "14px" }),
        },
      ],
    }] : undefined,
  };

  if (type === ElementType.ICON_LIST) {
    Object.assign(newEl.content, {
      items: [
        { icon: "check", text: "Primer beneficio destacado" },
        { icon: "check", text: "Segundo beneficio destacado" },
        { icon: "check", text: "Tercer beneficio destacado" },
      ],
    });
  }

  if (type === ElementType.IMAGE_BOX) {
    Object.assign(newEl.content, {
      url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800",
      alt: "Imagen de ejemplo",
      text: "Título de la imagen",
      subtext: "Describe brevemente lo que muestra esta imagen.",
    });
  }

  if (type === ElementType.ANIMATED_HEADLINE) {
    Object.assign(newEl.content, {
      text: "Diseña más rápido con",
      subtext: "Velocity Builder",
      headlineAnimation: "fade",
    });
  }

  if (type === ElementType.TABLE_OF_CONTENTS) {
    Object.assign(newEl.content, {
      items: [
        { text: "Introducción", linkUrl: "#introduccion", level: 1 },
        { text: "Primera sección", linkUrl: "#primera-seccion", level: 2 },
        { text: "Segunda sección", linkUrl: "#segunda-seccion", level: 2 },
      ],
    });
  }

  if (type === ElementType.SHORTCODE) {
    Object.assign(newEl.content, { shortcode: "" });
  }

  if (type === ElementType.MENU) {
    Object.assign(newEl.content, {
      menuId: "",
      menuLocation: "",
      menuLayout: "horizontal",
      mobileBehavior: "hamburger",
      submenuStyle: "dropdown",
      megaColumns: 3,
      offcanvasPosition: "right",
      mobileBreakpoint: "768",
      menuToggleLabel: "Menu",
    });
  }

  if (type === ElementType.FORM) {
    Object.assign(newEl.content, {
      formFields: [
        { id: "f-nombre", type: "text", label: "Nombre", name: "nombre", placeholder: "Tu nombre", required: true, width: "50", step: 1 },
        { id: "f-email", type: "email", label: "Email", name: "email", placeholder: "tu@email.com", required: true, width: "50", step: 1 },
        { id: "f-telefono", type: "tel", label: "Telefono", name: "telefono", placeholder: "+34 600 000 000", width: "50", step: 1 },
        { id: "f-asunto", type: "select", label: "Asunto", name: "asunto", options: ["Consulta general", "Soporte", "Ventas"], width: "50", step: 1 },
        { id: "f-mensaje", type: "textarea", label: "Mensaje", name: "mensaje", placeholder: "Escribe tu mensaje...", required: true, width: "100", step: 2 },
      ],
      formSteps: [
        { title: "Datos de contacto", description: "Cuentanos como contactarte." },
        { title: "Tu mensaje", description: "Detalla tu consulta." },
      ],
      formSubmitLabel: "Enviar formulario",
      formSuccessMessage: "Gracias, hemos recibido tu mensaje.",
      formConfirmation: {
        enabled: false,
        subject: "Hemos recibido tu mensaje",
        message: "Gracias por contactar con {site}. Te responderemos lo antes posible.",
      },
      formPopup: { enabled: false, title: "Mensaje enviado", message: "Gracias por contactarnos." },
      formRecaptcha: true,
      formHoneypot: true,
      formMaxFileSize: 5,
    });
  }

  return newEl;
}

interface ImportedElementLike {
  style?: Record<string, unknown>;
  type?: unknown;
  id?: unknown;
  children?: ImportedElementLike[];
  [key: string]: unknown;
}

/**
 * Aplica los valores por defecto a un árbol pegado importado (JSON).
 * Mismo comportamiento que el `mergeDefaults` histórico de App.tsx.
 */
export function prepareImportedElements(input: unknown[]): PageElement[] {
  const mergeDefaults = (el: ImportedElementLike): ImportedElementLike => {
    el.style = { ...getDefaultStyle(), ...(el.style || {}) };
    if (!el.type || typeof el.type !== "string") el.type = "section";
    el.id = el.id || `el-${generateId()}`;
    if (el.children) el.children.forEach(mergeDefaults);
    return el;
  };
  return input.map((item) => mergeDefaults(item as ImportedElementLike)) as unknown as PageElement[];
}
