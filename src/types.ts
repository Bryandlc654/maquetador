export const CURRENT_SCHEMA_VERSION = 1;

export const VELOCITA_SCHEMA_KEY = "_velocita_schema";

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
}

export interface ElementStyle {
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

  flexDirection?: string;
  justifyContent?: string;
  alignItems?: string;
  alignSelf?: string;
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
  motionEntrance?: "none" | "fade" | "slide-up" | "slide-left" | "slide-right" | "zoom";
  motionEntranceOffset?: string;

  shapeDividerTop?: "none" | "wave" | "triangle" | "curve" | "tilt" | "arrow";
  shapeDividerBottom?: "none" | "wave" | "triangle" | "curve" | "tilt" | "arrow";
  shapeDividerColor?: string;
  sectionLink?: string;
  backgroundVideo?: string;
  alignContent?: string;
  columnCount?: string;

  htmlTag?: string;
  cssId?: string;
  customCss: string;
  customClass: string;

  linkTarget: "_self" | "_blank";
  objectFit: "cover" | "contain" | "fill" | "none" | "scale-down";
  aspectRatio?: string;
}

export interface DynamicBinding {
  enabled: boolean;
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
    | "woo_title";
  fallbackValue: string;
  acfFieldName?: string;
}

export interface PageElement {
  id: string;
  type: ElementType;
  schemaVersion?: number;
  globalId?: string;
  content: {
    text?: string;
    subtext?: string;
    url?: string;
    linkUrl?: string;
    alt?: string;
    label?: string;
    icon?: string;
    html?: string;
    queryCategory?: string;
    queryLimit?: number;
    queryPostType?: string;
    queryTaxonomy?: string;
    queryTerm?: string;
    queryOrderBy?: "date" | "title" | "modified" | "rand" | "menu_order" | "comment_count";
    queryOrder?: "DESC" | "ASC";
    queryOffset?: number;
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
    steps?: number;
    cartIcon?: "shopping-bag" | "shopping-cart" | "basket";
    showBadge?: boolean;
    showSubtotal?: boolean;
    drawerPosition?: "right" | "left";
    checkoutButtonText?: string;
    cartButtonText?: string;
  };
  style: ElementStyle;
  dynamicBinding?: DynamicBinding;
  gutenbergComments?: {
    open: string;
    close: string;
  };
  children?: PageElement[];
}

export interface Page {
  id: string;
  title: string;
  slug: string;
  status: "publish" | "draft";
  type?: string;
  elements: PageElement[];
  permalink: string;
  template_type?: string;
  template_conditions?: Array<{ type: string; rule: string; label: string }>;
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
