import React from "react";
import { ElementType, PageElement } from "../types";

export interface WidgetRegistration {
  type: ElementType | string;
  label: string;
  desc?: string;
  group: string;
  icon: string;
  renderEditor?: (element: PageElement, inlineStyle: React.CSSProperties, resolveText: (t?: string) => string) => React.ReactNode;
  renderContentTab?: (element: PageElement, updateContent: (p: Partial<PageElement["content"]>) => void) => React.ReactNode;
  defaultContent?: Partial<PageElement["content"]>;
}

const registry: Map<string, WidgetRegistration> = new Map();

export function registerWidget(widget: WidgetRegistration) {
  registry.set(widget.type, widget);
}

export function getWidget(type: string): WidgetRegistration | undefined {
  return registry.get(type);
}

export function getAllWidgets(): WidgetRegistration[] {
  return Array.from(registry.values());
}

export function getWidgetsByGroup(): Map<string, WidgetRegistration[]> {
  const groups = new Map<string, WidgetRegistration[]>();
  registry.forEach((w) => {
    const list = groups.get(w.group) || [];
    list.push(w);
    groups.set(w.group, list);
  });
  return groups;
}
