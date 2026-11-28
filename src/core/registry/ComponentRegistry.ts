import { ElementType } from "../../types";
import { WidgetDefinition } from "./types";

class Registry {
  private widgets: Map<ElementType | string, WidgetDefinition> = new Map();

  register(widget: WidgetDefinition) {
    if (this.widgets.has(widget.type)) {
      const existing = this.widgets.get(widget.type)!;
      this.widgets.set(widget.type, { ...existing, ...widget });
    } else {
      this.widgets.set(widget.type, widget);
    }
  }

  get(type: ElementType | string): WidgetDefinition | undefined {
    return this.widgets.get(type);
  }

  getAll(): WidgetDefinition[] {
    return Array.from(this.widgets.values());
  }

  getWidgetsByGroup(): Map<string, WidgetDefinition[]> {
    const groups = new Map<string, WidgetDefinition[]>();
    this.widgets.forEach((w) => {
      const groupName = w.group || "General";
      const list = groups.get(groupName) || [];
      list.push(w);
      groups.set(groupName, list);
    });
    return groups;
  }
}

export const ComponentRegistry = new Registry();
