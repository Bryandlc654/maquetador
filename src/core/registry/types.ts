import React from "react";
import { ElementType, PageElement } from "../../types";

import { PropertySchema } from "../properties/types";

export interface WidgetRenderProps {
  element: PageElement;
  isEditing: boolean;
  isActive: boolean;
  isHovered: boolean;
  device?: "desktop" | "tablet" | "mobile";
  onBlur?: (e: React.FocusEvent<HTMLElement>) => void;
  // A helper function to process dynamic text inside the canvas (e.g., WP dynamic data)
  resolveText?: (text?: string) => string;
}

export interface WidgetDefinition {
  type: ElementType | string;
  name: string;
  label?: string;
  desc?: string;
  group?: string;
  icon?: string | React.ReactNode;
  properties?: PropertySchema[];
  defaultContent?: Partial<PageElement["content"]>;
  defaultStyle?: Partial<PageElement["style"]>;
  /**
   * Requisito adicional para insertar el widget: capacidad `code` o plugin
   * WooCommerce activo (`woocommerce`).
   */
  requires?: "code" | "woocommerce";
  render?: React.FC<WidgetRenderProps>;
}
