export const CURRENT_SCHEMA_VERSION = 1;

export const VELOCITY_SCHEMA_KEY = "_velocita_schema";

export enum ElementType {
  SECTION = "section",
  HEADING = "heading",
  PARAGRAPH = "paragraph",
  BUTTON = "button",
  IMAGE = "image",
  STAT_CARD = "stat_card",
  POST_LIST = "post_list",
  HTML_BLOCK = "html_block",
  SITE_LOGO = "site_logo",
  DIVIDER = "divider",
  SPACER = "spacer",
  VIDEO = "video",
  ICON_BOX = "icon_box",
  TESTIMONIAL = "testimonial",
  COUNTER = "counter",
  ACCORDION = "accordion",
  TABS = "tabs",
  PROGRESS_BAR = "progress_bar",
  ALERT = "alert",
  PRICE_TABLE = "price_table",
  FLIP_BOX = "flip_box",
  STAR_RATING = "star_rating",
  SHARING_BUTTONS = "sharing_buttons",
  MENU_ANCHOR = "menu_anchor",
  GOOGLE_MAPS = "google_maps",
  CTA = "cta",
  TEAM_MEMBER = "team_member",
  COUNTDOWN = "countdown",
  SOCIAL_ICONS = "social_icons",
  AUDIO = "audio",
  GALLERY = "gallery",
  CAROUSEL = "carousel",
  IMAGE_SLIDER = "image_slider",
  FORM = "form",
  LOGIN = "login",
  TABLE_WIDGET = "table_widget",
  BLOCKQUOTE = "blockquote",
  SEARCH = "search",
  BREADCRUMBS = "breadcrumbs",
  SCROLL_TOP = "scroll_top",
  WHATSAPP = "whatsapp",
  NEWSLETTER = "newsletter",
  PRODUCT_GRID = "product_grid",
  ADD_TO_CART = "add_to_cart",
  POPUP = "popup",
  COMPONENT = "component",
  TEMPLATE = "template",
  MENU = "menu",
  CONTAINER = "container",
  LOOP_GRID = "loop_grid",
  WC_PRODUCT_TITLE = "wc_product_title",
  WC_PRODUCT_PRICE = "wc_product_price",
  WC_PRODUCT_RATING = "wc_product_rating",
  WC_PRODUCT_DESCRIPTION = "wc_product_description",
  WC_PRODUCT_GALLERY = "wc_product_gallery",
  WC_PRODUCT_ADD_TO_CART = "wc_product_add_to_cart",
  WC_PRODUCT_META = "wc_product_meta",
  WC_PRODUCT_TABS = "wc_product_tabs",
  WC_RELATED_PRODUCTS = "wc_related_products",
  WC_CART_PAGE = "wc_cart_page",
  WC_CHECKOUT_PAGE = "wc_checkout_page",
  WC_BREADCRUMBS = "wc_breadcrumbs",
  WC_MINI_CART = "wc_mini_cart",
  WC_NOTICES = "wc_notices",
  WC_ACCOUNT_PAGE = "wc_account_page",
  WC_PRODUCT_STOCK = "wc_product_stock",
  WC_PRODUCT_ADDITIONAL_INFO = "wc_product_additional_info",
  WC_PURCHASE_SUMMARY = "wc_purchase_summary",
  WC_MENU_CART = "wc_menu_cart",
  WC_PRODUCT_CATEGORIES = "wc_product_categories",
  WC_CROSS_SELLS = "wc_cross_sells",
  WC_UPSELLS = "wc_upsells",
  POST_TITLE = "post_title",
  POST_CONTENT = "post_content",
  POST_EXCERPT = "post_excerpt",
  POST_FEATURED_IMAGE = "post_featured_image",
  POST_INFO = "post_info",
  POST_COMMENTS = "post_comments",
  POST_NAVIGATION = "post_navigation",
  AUTHOR_BOX = "author_box",
  ARCHIVE_POSTS = "archive_posts",
  PORTFOLIO = "portfolio",
  ICON_LIST = "icon_list",
  IMAGE_BOX = "image_box",
  ANIMATED_HEADLINE = "animated_headline",
  TABLE_OF_CONTENTS = "table_of_contents",
  TESTIMONIAL_CAROUSEL = "testimonial_carousel",
  PROGRESS_TRACKER = "progress_tracker",
  SITEMAP = "sitemap",
  SITE_TITLE = "site_title",
  PRICE_LIST = "price_list",
  HOTSPOT = "hotspot",
  SOUNDCLOUD = "soundcloud",
  SHORTCODE = "shortcode",
}

/**
 * P1-09: estados visuales editables por elemento y por clase.
 * "normal" es el estado base; el resto son pseudo-clases CSS.
 */
export type ElementStateName =
  | "normal"
  | "hover"
  | "active"
  | "focus"
  | "visited"
  | "checked";
export type ElementPseudoState = Exclude<ElementStateName, "normal">;

/**
 * P0-04: Clase local. Vive dentro de un unico elemento y se emite con un
 * selector propio, por lo que no se comparte con el resto de la pagina.
 */
export interface LocalClass {
  name: string;
  styles: Partial<ElementStyle>;
  hover?: Partial<ElementStyle>;
  active?: Partial<ElementStyle>;
  focus?: Partial<ElementStyle>;
  visited?: Partial<ElementStyle>;
  checked?: Partial<ElementStyle>;
}

/**
 * P0-04: Clase global reutilizable. Se emite una sola vez como CSS
 * `.vb-class-{id}` y se aplica a cualquier elemento que la liste en
 * `ElementStyle.classes`.
 */
export interface GlobalClass {
  id: string;
  name: string;
  styles: Partial<ElementStyle>;
  hover: Partial<ElementStyle>;
  active: Partial<ElementStyle>;
  focus?: Partial<ElementStyle>;
  visited?: Partial<ElementStyle>;
  checked?: Partial<ElementStyle>;
  responsive: {
    tablet: Partial<ElementStyle>;
    mobile: Partial<ElementStyle>;
  };
}

export interface ElementStyle {
  /** IDs de clases globales asignadas (se aplican una sola vez como CSS). */
  classes?: string[];
  /** Clase local del elemento (solo afecta a este elemento). */
  localClass?: LocalClass;
  /**
   * Propiedades editadas manualmente en este elemento. Tienen prioridad sobre
   * las clases globales, igual que los estilos locales en Elementor.
   */
  localOverrides?: string[];
  paddingTop: string;
  paddingBottom: string;
  paddingLeft: string;
  paddingRight: string;
  marginTop: string;
  marginBottom: string;
  marginLeft: string;
  marginRight: string;
  textAlign: "left" | "center" | "right" | "justify";
  backgroundColor: string;
  textColor: string;
  borderRadius: string;
  fontSize: string;
  fontWeight: string;
  borderWidth: string;
  borderColor: string;
  maxWidth: string;
  contentWidth?: "boxed" | "full_width";
  columnsLayout?:
    | "1-col"
    | "2-col"
    | "3-col"
    | "4-col"
    | "sidebar-left"
    | "sidebar-right";

  fontFamily: string;
  lineHeight: string;
  letterSpacing: string;
  textTransform: "none" | "uppercase" | "lowercase" | "capitalize";
  textDecoration: "none" | "underline" | "line-through";
  opacity: string;
  boxShadow: string;
  borderStyle: "solid" | "dashed" | "dotted" | "none";
  position: "static" | "relative" | "absolute" | "fixed" | "sticky";
  zIndex: string;
  overflow: "visible" | "hidden" | "auto" | "scroll";
  width: string;
  minWidth: string;
  height: string;
  maxHeight: string;
  minHeight: string;
  gap: string;
  rowGap?: string;
  columnGap?: string;

  flexDirection?: string;
  justifyContent?: string;
  alignItems?: string;
  alignSelf?: string;
  justifyItems?: string;
  flexWrap?: string;
  order?: string;
  flexGrow?: string;
  flexShrink?: string;

  backgroundImage?: string;
  backgroundPosition?: string;
  backgroundAttachment?: string;
  backgroundRepeat?: string;
  backgroundSize?: string;
  backgroundOverlay?: string;
  hoverBackgroundColor?: string;
  hoverTextColor?: string;
  hoverTransform?: string;
  hoverBoxShadow?: string;
  hoverOpacity?: string;

  borderRadiusTopLeft?: string;
  borderRadiusTopRight?: string;
  borderRadiusBottomRight?: string;
  borderRadiusBottomLeft?: string;
  textShadow?: string;

  transform?: string;
  rotate?: string;
  scale?: string;
  translateX?: string;
  translateY?: string;
  skewX?: string;
  skewY?: string;

  filterBlur?: string;
  filterBrightness?: string;
  filterContrast?: string;
  filterGrayscale?: string;
  filterSepia?: string;

  animationType?: "none" | "fadeIn" | "slideUp" | "slideDown" | "slideLeft" | "slideRight" | "zoomIn" | "zoomOut";
  animationDuration?: string;
  animationDelay?: string;
  animationTrigger?: "load" | "viewport";

  hiddenOn?: "none" | "tablet" | "mobile" | "tablet-mobile" | "desktop";
  responsive?: { tablet?: Partial<ElementStyle>; mobile?: Partial<ElementStyle> };

  motionSticky?: string;
  motionStickyOffset?: string;
  motionParallax?: string;
  motionParallaxSpeed?: string;
  motionParallaxAxis?: "y" | "x";
  motionEntrance?: "none" | "fade" | "slide-up" | "slide-left" | "slide-right" | "zoom";
  motionEntranceOffset?: string;

  /** P1-11: efectos de scroll progresivos. */
  motionScrollVertical?: string;
  motionScrollHorizontal?: string;
  motionScrollRotate?: string;
  motionScrollScale?: string;
  motionScrollBlur?: string;
  motionScrollOpacity?: string;

  /** P1-11: efectos de ratón. */
  motionMouseTilt?: string;
  motionMouseTrack?: string;

  /** P1-11: scroll snap y responsive. */
  motionScrollSnap?: "none" | "container" | "item";
  motionScrollSnapAxis?: "y" | "x";
  motionScrollSnapAlign?: "start" | "center" | "end";
  motionMobile?: boolean;

  shapeDividerTop?: "none" | "wave" | "triangle" | "curve" | "tilt" | "arrow";
  shapeDividerBottom?: "none" | "wave" | "triangle" | "curve" | "tilt" | "arrow";
  shapeDividerColor?: string;
  shapeDividerHeight?: string;
  sectionLink?: string;
  sectionLinkTarget?: "_self" | "_blank";
  backgroundVideo?: string;
  backgroundVideoFallback?: string;
  alignContent?: string;
  columnCount?: string;

  htmlTag?: string;
  cssId?: string;
  customCss: string;
  customClass: string;

  linkTarget: "_self" | "_blank";
  objectFit: "cover" | "contain" | "fill" | "none" | "scale-down";
  aspectRatio?: string;
  
  // Pseudo-states
  hover?: Partial<ElementStyle>;
  active?: Partial<ElementStyle>;
  focus?: Partial<ElementStyle>;
  visited?: Partial<ElementStyle>;
  checked?: Partial<ElementStyle>;
}

/** P0-06: override de una instancia de componente, por id de elemento. */
export interface ComponentOverride {
  text?: string;
  subtext?: string;
  label?: string;
  style?: Partial<ElementStyle>;
}

/** P0-06: componente reutilizable (arbol de elementos). */
export interface ComponentDef {
  id: string;
  title: string;
  elements: PageElement[];
}

/** P0-06: global widget almacenado en WordPress. */
export interface GlobalWidgetDef {
  id: string;
  globalId: string;
  title: string;
  element: PageElement;
}

/** P0-07: item de menu para previews del editor. */
export interface MenuPreviewItem {
  id: string;
  title: string;
  url: string;
  children?: MenuPreviewItem[];
}

export interface MenuPreview {
  id: string;
  name: string;
  slug?: string;
  items: MenuPreviewItem[];
}

/** P0-08: campo de formulario configurable. */
export type FormFieldType =
  | "text"
  | "email"
  | "tel"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "date"
  | "number"
  | "file"
  | "hidden";

export interface FormField {
  id: string;
  type: FormFieldType;
  label: string;
  name: string;
  placeholder?: string;
  required?: boolean;
  width?: "100" | "50" | "33";
  options?: string[];
  defaultValue?: string;
  accept?: string;
  help?: string;
  step?: number;
}

export interface FormStepConfig {
  title?: string;
  description?: string;
}

/** P0-10: plantilla guardada (pagina, seccion o elemento). */
export type TemplateKind = "page" | "section" | "element";

export interface SavedTemplate {
  id: string;
  name: string;
  elements: PageElement[];
  createdAt: string;
  kind?: TemplateKind;
  category?: string;
  tags?: string[];
  description?: string;
  /** 2.1: recuento de elementos aun sin cargar el arbol. */
  elementCount?: number;
  /** false = summary del servidor; true/undefined = arbol disponible. */
  elementsLoaded?: boolean;
}

export interface DynamicBinding {  enabled: boolean;
  fieldKey:
    | "post_title"
    | "post_author"
    | "post_date"
    | "post_excerpt"
    | "post_featured_image"
    | "post_categories"
    | "post_tags"
    | "site_title"
    | "site_tagline"
    | "current_year"
    | "custom_meta"
    | "acf_text"
    | "acf_image"
    | "acf_url"
    | "woo_price"
    | "woo_title"
    | "woo_sku"
    | "woo_rating"
    | "woo_stock"
    | "woo_stock_qty"
    | "woo_short_description"
    | "woo_categories";
  fallbackValue: string;
  acfFieldName?: string;
}

/** P1-08: atributo HTML personalizado (solo data-* y aria-*). */
export interface ElementCustomAttribute {
  id: string;
  name: string;
  value: string;
}

/** P1-10: interacción configurable sin escribir código. */
export type InteractionTrigger = "click" | "hover" | "scroll";
export type InteractionAction =
  | "open_popup"
  | "scroll_to"
  | "show"
  | "hide"
  | "toggle_visibility"
  | "add_class"
  | "remove_class"
  | "toggle_class"
  | "play_animation";

export interface ElementInteraction {
  id: string;
  trigger: InteractionTrigger;
  action: InteractionAction;
  /** "self", un id de elemento o un selector CSS. */
  target?: string;
  popupId?: string;
  className?: string;
  animation?: "fadeIn" | "slideUp" | "slideDown" | "slideLeft" | "slideRight" | "zoomIn" | "zoomOut";
  duration?: string;
  delay?: string;
  once?: boolean;
}

/** Etapa 2D: item de listas nativas (Icon List / Table of Contents). */
export interface WidgetListItem {
  id?: string;
  icon?: string;
  text?: string;
  linkUrl?: string;
  /** Solo TOC: 1 = principal, 2 = subnivel. */
  level?: 1 | 2;
  /** Testimonial Carousel. */
  author?: string;
  role?: string;
  rating?: number;
  imageUrl?: string;
  /** P1-19 cierre: Price List. */
  name?: string;
  description?: string;
  price?: string;
  badge?: string;
  /** P1-19 cierre: Hotspot (porcentajes 0-100). */
  x?: number;
  y?: number;
  label?: string;
}

/** P1-19: paso del Progress Tracker. */
export interface ProgressStep {
  id?: string;
  label?: string;
  description?: string;
}

/** P2-08: experimento A/B por pagina (meta `_velocita_ab_experiment`). */
export interface AbExperiment {
  enabled: boolean;
  variant_id: number;
  split: number;
  goal_url: string;
}

export interface PageElement {
  id: string;
  type: ElementType;
  schemaVersion?: number;
  globalId?: string;
  customAttributes?: ElementCustomAttribute[];
  interactions?: ElementInteraction[];
  content: {
    text?: string;
    subtext?: string;
    url?: string;
    linkUrl?: string;
    alt?: string;
    label?: string;
    icon?: string;
    html?: string;
    /** Etapa 2D: items de Icon List, Table of Contents y Testimonial Carousel. */
    items?: WidgetListItem[];
    /** P1-19: Progress Tracker (array) o Form Builder (número). */
    steps?: number | ProgressStep[];
    activeStep?: number;
    orientation?: "horizontal" | "vertical";
    autoplay?: boolean;
    showDots?: boolean;
    postType?: "page" | "post";
    showPosts?: boolean;
    orderBy?: "menu_order" | "title";
    depth?: number;
    level?: "h1" | "h2" | "h3";
    linkHome?: boolean;
    /** P1-19 cierre: Price List y Hotspot. */
    showDividers?: boolean;
    imageUrl?: string;
    imageAlt?: string;
    /** SoundCloud: altura del reproductor y color hex sin #. */
    height?: 166 | 300 | 450;
    color?: string;
    /** Etapa 2D: animación del texto resaltado (fade | underline). */
    headlineAnimation?: "fade" | "underline";
    /** Etapa 2D: shortcode de WordPress (solo usuarios con permiso `code`). */
    shortcode?: string;
    componentId?: string;
    componentName?: string;
    componentOverrides?: Record<string, ComponentOverride>;
    componentSlot?: string;
    menuId?: string;
    menuLocation?: string;
    menuLayout?: "horizontal" | "vertical";
    mobileBehavior?: "hamburger" | "offcanvas" | "none";
    submenuStyle?: "dropdown" | "mega";
    megaColumns?: number;
    offcanvasPosition?: "left" | "right";
    mobileBreakpoint?: string;
    menuToggleLabel?: string;
    formFields?: FormField[];
    formSteps?: FormStepConfig[];
    formSubmitLabel?: string;
    formSuccessMessage?: string;
    formConfirmation?: {
      enabled?: boolean;
      subject?: string;
      message?: string;
    };
    formPopup?: {
      enabled?: boolean;
      title?: string;
      message?: string;
    };
    formRecaptcha?: boolean;
    formHoneypot?: boolean;
    formMaxFileSize?: number;
    tabTitles?: string[];
    tabContents?: string[];
    templateId?: string;
    templateName?: string;
    showDate?: boolean;
    showAuthor?: boolean;
    showCategories?: boolean;
    showAvatar?: boolean;
    showBio?: boolean;
    showImage?: boolean;
    showExcerpt?: boolean;
    archivePagination?: boolean;
    archivePostType?: string;
    archiveColumns?: "1" | "2" | "3" | "4";
    archiveLimit?: number;
    queryCategory?: string;
    queryLimit?: number;
    queryPostType?: string;
    queryTaxonomy?: string;
    queryTerm?: string;
    queryOrderBy?: "date" | "title" | "modified" | "rand" | "menu_order" | "comment_count" | "meta_value" | "meta_value_num";
    queryOrder?: "DESC" | "ASC";
    queryOffset?: number;
    queryContext?: "custom" | "current";
    queryAcfField?: string;
    queryMetaKey?: string;
    queryMetaValue?: string;
    queryMetaCompare?: "=" | "!=" | ">" | ">=" | "<" | "<=" | "LIKE" | "NOT LIKE" | "IN" | "NOT IN" | "EXISTS" | "NOT EXISTS" | "REGEXP" | "NOT REGEXP";
    queryMetaType?: "CHAR" | "NUMERIC" | "DATE" | "DATETIME" | "TIME" | "BINARY";
    loopTemplateId?: string;
    loopTemplateAltId?: string;
    loopAltEvery?: number;
    loopAltPositions?: string;
    filtersEnabled?: boolean;
    filtersTaxonomies?: string;
    filtersLabel?: string;
    filtersAllLabel?: string;
    emptyStateShow?: boolean;
    emptyStateText?: string;
    emptyStateTemplateId?: string;
    loadMoreText?: string;
    paginationType?: "none" | "numeric" | "load_more";
    loopLayout?: "grid" | "carousel";
    loopColumns?: "1" | "2" | "3" | "4" | "6";
    loopGap?: string;
    statValue?: string;
    statSuffix?: string;
    bgColor?: string;
    gradient?: string;
    webhookUrl?: string;
    emailTo?: string;
    emailSubject?: string;
    redirectUrl?: string;
    mailchimpList?: string;
    crmProvider?: "none" | "mailchimp" | "convertkit" | "activecampaign" | "brevo";
    convertkitFormId?: string;
    activecampaignListId?: string;
    brevoListId?: string;
    cartIcon?: "shopping-bag" | "shopping-cart" | "basket";
    /** Boton carrito: ID del producto (vacio = producto actual). */
    productId?: number;
    showBadge?: boolean;
    showSubtotal?: boolean;
    drawerPosition?: "right" | "left";
    checkoutButtonText?: string;
    iconId?: string;
    cartButtonText?: string;
    categoriesLayout?: "grid" | "list";
    categoriesColumns?: "2" | "3" | "4";
    categoriesShowCount?: boolean;
    stockShowQuantity?: boolean;
    summaryContext?: "auto" | "cart" | "checkout";
    menuCartShowCount?: boolean;
    menuCartShowSubtotal?: boolean;
  };
  style: ElementStyle;
  dynamicBinding?: DynamicBinding;
  gutenbergComments?: {
    open: string;
    close: string;
  };
  children?: PageElement[];
  isLocked?: boolean;
  isHidden?: boolean;
}

export interface EditorState {
  activeElement: PageElement | null;
  selectedIds?: string[];
  device: "desktop" | "tablet" | "mobile";
  activeTab?: string;
  isGeneratingAI?: boolean;
  aiReportMessage?: string | null;
  showKeyAlert?: boolean;
  isSaving?: boolean;
  saveStatus?: "idle" | "saving" | "saved" | "error";
  isDirty?: boolean;
  historyPast?: any[];
  historyFuture?: any[];
}

export type PageStatus = "publish" | "draft" | "private" | "pending";

/** P1-03: configuración avanzada de popups. */
export interface PopupTriggerConfig {
  triggerType: "load" | "scroll" | "exit" | "click" | "inactivity";
  delaySeconds: number;
  scrollPercentage: number;
  clickSelector: string;
  inactivitySeconds: number;
  frequency: "always" | "session" | "days" | "impressions";
  cookieDays: number;
  maxImpressions: number;
  position: "center" | "top_bar" | "bottom_bar" | "slide_in" | "fullscreen" | "fly_in";
  animation: "fade" | "slideUp" | "slideDown" | "slideLeft" | "slideRight" | "zoom" | "none";
  autoCloseSeconds: number;
  closeOnOverlay: boolean;
  closeOnEsc: boolean;
  urlRule: "all" | "contains" | "exact" | "not_contains";
  urlValue: string;
  deviceRule: "all" | "desktop" | "tablet" | "mobile";
  visitorRule: "all" | "logged_in" | "logged_out";
  referrerRule: "all" | "contains" | "not_contains";
  referrerValue: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  startDate: string;
  endDate: string;
}

export interface Page {
  id: string;
  title: string;
  slug: string;
  status: PageStatus;
  type?: string;
  elements: PageElement[];
  permalink: string;
  template_type?: string;
  template_conditions?: Array<{ type: string; rule: string; label: string }>;
  layout?: "default" | "canvas" | "full_width";
  hideTitle?: boolean;
  pageTemplate?: string;
  featuredImageId?: number;
  featuredImageUrl?: string;
  popup_triggers?: Partial<PopupTriggerConfig>;
  popup_enabled?: boolean;
  /** P1-08: código personalizado de esta página. */
  customCss?: string;
  customJsHead?: string;
  customJsBody?: string;
  /** 1.3: summary ligero; `elements` llega al pedir el detalle. */
  elementCount?: number;
  modified?: string;
  loaded?: boolean;
}

export interface PerformanceMetrics {
  htmlSizeKb: number;
  domDepth: number;
  speedIndexMs: number;
  lighthousePerformance: number;
  lighthouseA11y: number;
  totalBlocks: number;
  coreJsSizeKb: number;
  totalCssSizeKb: number;
}

export interface AIBlockResponse {
  gutenbergMarkup: string;
  renderedHtml: string;
  inlineCss?: string;
  accessibilityReport: string;
}

export interface WPAdminWidget {
  id: string;
  title: string;
  type:
    | "quick_stats"
    | "recent_activity"
    | "performance_gauge"
    | "velocita_news";
  enabled: boolean;
  position: "normal" | "side";
  config: {
    showLegend?: boolean;
    limit?: number;
    colorTheme?: "blue" | "green" | "purple" | "amber";
  };
}
