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
  height: string;
  minHeight: string;
  gap: string;
  customCss: string;
  customClass: string;

  linkTarget: "_self" | "_blank";
  objectFit: "cover" | "contain" | "fill" | "none" | "scale-down";
}

export interface DynamicBinding {
  enabled: boolean;
  fieldKey:
    | "post_title"
    | "post_author"
    | "post_date"
    | "site_title"
    | "custom_meta";
  fallbackValue: string;
}

export interface PageElement {
  id: string;
  type: ElementType;
  schemaVersion?: number;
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
    statValue?: string;
    statSuffix?: string;
    bgColor?: string;
    gradient?: string;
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
  elements: PageElement[];
  permalink: string;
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
