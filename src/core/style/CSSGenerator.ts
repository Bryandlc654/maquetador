import { ElementStyle, PageElement } from "../../types";
import { buildInlineStyle } from "../../utils/styleBuilder";
import { useThemeStore, themeVariablesCSS, themeStyleCSS, getSiteBreakpoints, siteGlobalCSS, type DesignSystem } from "../../store/themeStore";
import { globalClassesCSS, pseudoStateSelectors, useClassesStore } from "../../store/classesStore";
import { useVariablesStore, variablesDeclarations } from "../../store/variablesStore";

export class CSSGenerator {
  /**
   * Converts a camelCase string to kebab-case.
   */
  static camelToKebab(str: string): string {
    return str.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
  }

  /**
   * Converts a React CSS properties object to a CSS string block.
   */
  static propertiesToCSSBlock(properties: Record<string, any>): string {
    return Object.entries(properties)
      .filter(([_, value]) => value !== undefined && value !== "")
      .map(([key, value]) => {
        // Special case for webkit prefixes if any
        let kebabKey = this.camelToKebab(key);
        if (kebabKey.startsWith("webkit") || kebabKey.startsWith("moz") || kebabKey.startsWith("ms") || kebabKey.startsWith("o")) {
          kebabKey = `-${kebabKey}`;
        }
        return `  ${kebabKey}: ${value} !important;`;
      })
      .join("\n");
  }

  /**
   * Generates the complete CSS for a single element, including pseudo-states and responsive queries.
   */
  static generateElementCSS(element: PageElement): string {
    let css = "";
    const baseClass = `.vel-el-${element.id}`;
    const { tablet, mobile } = getSiteBreakpoints(useThemeStore.getState().design);

    const targetClass = `${baseClass} > *`;

    // Base Style
    const baseProperties = buildInlineStyle(element.style);
    const baseCSS = this.propertiesToCSSBlock(baseProperties);
    if (baseCSS) {
      css += `${targetClass} {\n${baseCSS}\n}\n`;
    }

    // Hover State
    if (element.style.hover) {
      // Build hover style combining specific hover overrides
      const hoverProperties = buildInlineStyle(element.style.hover as ElementStyle);
      const hoverCSS = this.propertiesToCSSBlock(hoverProperties);
      if (hoverCSS) {
        css += `${targetClass}:hover {\n${hoverCSS}\n}\n`;
      }
    }

    // Active State
    if (element.style.active) {
      const activeProperties = buildInlineStyle(element.style.active as ElementStyle);
      const activeCSS = this.propertiesToCSSBlock(activeProperties);
      if (activeCSS) {
        css += `${targetClass}:active {\n${activeCSS}\n}\n`;
      }
    }

    // P1-09: focus / visited / checked states.
    for (const state of ["focus", "visited", "checked"] as const) {
      const stateStyle = element.style[state];
      if (!stateStyle) continue;
      const stateProperties = buildInlineStyle(stateStyle as ElementStyle);
      const stateCSS = this.propertiesToCSSBlock(stateProperties);
      if (!stateCSS) continue;
      const selectors = pseudoStateSelectors(targetClass, state);
      css += `${selectors.join(",")} {\n${stateCSS}\n}\n`;
    }

    // Responsive: Tablet
    if (element.style.responsive?.tablet) {
      const tabletProperties = buildInlineStyle(element.style.responsive.tablet as ElementStyle);
      const tabletCSS = this.propertiesToCSSBlock(tabletProperties);
      if (tabletCSS) {
        css += `@media (max-width: ${tablet}px) {\n  ${targetClass} {\n${tabletCSS.split('\n').map(l => '  ' + l).join('\n')}\n  }\n}\n`;
      }
    }

    // Responsive: Mobile
    if (element.style.responsive?.mobile) {
      const mobileProperties = buildInlineStyle(element.style.responsive.mobile as ElementStyle);
      const mobileCSS = this.propertiesToCSSBlock(mobileProperties);
      if (mobileCSS) {
        css += `@media (max-width: ${mobile}px) {\n  ${targetClass} {\n${mobileCSS.split('\n').map(l => '  ' + l).join('\n')}\n  }\n}\n`;
      }
    }

    return css;
  }

  /**
   * Generates a global stylesheet string for a given list of elements (recursively).
   */
  static generateGlobalCSS(elements: PageElement[]): string {
    let css = "";
    
    function traverse(els: PageElement[]) {
      for (const el of els) {
        css += CSSGenerator.generateElementCSS(el);
        if (el.children && el.children.length > 0) {
          traverse(el.children);
        }
      }
    }
    
    traverse(elements);
    return css;
  }

  /**
   * P0-03: variables :root + Theme Style para el editor o exportaciones.
   */
  static generateDesignSystemCSS(
    design: DesignSystem = useThemeStore.getState().design,
    scope = "",
  ): string {
    const variables = useVariablesStore.getState().variables;
    return `${themeVariablesCSS(design, variablesDeclarations(variables))}\n${themeStyleCSS(design, scope)}`;
  }

  /**
   * P0-04: CSS de clases globales, una sola vez por clase (no por elemento).
   */
  static generateClassesCSS(): string {
    return globalClassesCSS(useClassesStore.getState().classes);
  }

  /**
   * CSS completo (design system + clases + elementos) para exportaciones.
   */
  static generateFullCSS(elements: PageElement[]): string {
    const design = useThemeStore.getState().design;
    return [
      this.generateDesignSystemCSS(),
      this.generateClassesCSS(),
      this.generateGlobalCSS(elements),
      siteGlobalCSS(design),
    ]
      .filter(Boolean)
      .join("\n");
  }
}
