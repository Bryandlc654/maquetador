import React from 'react';
import { PageElement, ElementStyle } from '../../types';
import { buildEffectiveInlineStyle, buildInlineStyle } from '../../utils/styleBuilder';
import { useThemeStore, themeVariablesCSS, themeStyleCSS, siteGlobalCSS } from '../../store/themeStore';
import { useVariablesStore, variablesDeclarations } from '../../store/variablesStore';
import {
  classDomName,
  elementClassIds,
  globalClassesCSS,
  localClassCSS,
  localClassDomName,
  pseudoStateSelectors,
  useClassesStore,
} from '../../store/classesStore';

export class StyleEngine {
  /**
   * Converts React CSSProperties to a raw CSS string.
   */
  static cssPropertiesToString(css: React.CSSProperties): string {
    return Object.entries(css).map(([key, value]) => {
      const kebabKey = key.replace(/([A-Z])/g, "-$1").toLowerCase();
      // Support CSS variables (tokens) if value starts with 'var('
      if (typeof value === 'string' && value.startsWith('var(')) {
        return `${kebabKey}: ${value};`;
      }
      return `${kebabKey}: ${value};`;
    }).join(" ");
  }

  /**
   * Generates CSS variables block based on Theme tokens.
   */
  static generateGlobalCSS(tokens: Record<string, string>): string {
    const vars = Object.entries(tokens).map(([key, value]) => `--velocita-${key}: ${value};`).join('\n  ');
    return `:root {\n  ${vars}\n}\n`;
  }

  /**
   * Generates a complete CSS stylesheet for the given element tree.
   * Creates a class for each element ID.
   *
   * P0-04: las clases globales se emiten una sola vez y, cuando una clase
   * controla una propiedad, el estilo del elemento deja de repetirla salvo que
   * exista una sobrescritura local.
   */
  static generatePageCSS(elements: PageElement[], tokens?: Record<string, string>): string {
    const design = useThemeStore.getState().design;
    const classes = useClassesStore.getState().classes;
    const variables = useVariablesStore.getState().variables;
    let cssString = `${themeVariablesCSS(design, variablesDeclarations(variables))}\n${themeStyleCSS(design)}\n`;
    if (tokens && Object.keys(tokens).length > 0) {
      cssString += this.generateGlobalCSS(tokens);
    }

    const classesCSS = globalClassesCSS(classes);
    if (classesCSS) {
      cssString += `${classesCSS}\n`;
    }

    const emittedLocalClasses = new Set<string>();

    function traverse(list: PageElement[]) {
      for (const el of list) {
        if (el.style) {
          const reactStyle = buildEffectiveInlineStyle(el.style, classes);
          const rawCss = StyleEngine.cssPropertiesToString(reactStyle);
          if (rawCss) {
            cssString += `.${el.id} { ${rawCss} }\n`;
          }

          // P0-04: clase local del elemento (nunca compartida).
          if (el.style.localClass && !emittedLocalClasses.has(el.id)) {
            emittedLocalClasses.add(el.id);
            const localCss = localClassCSS(el.id, el.style.localClass);
            if (localCss) cssString += `${localCss}\n`;
          }

          // P1-09: estados pseudo-clase (hover, active, focus, visited, checked).
          for (const state of ["hover", "active", "focus", "visited", "checked"] as const) {
            const stateStyle = el.style[state];
            if (!stateStyle || Object.keys(stateStyle).length === 0) continue;
            const stateCss = StyleEngine.cssPropertiesToString(
              buildInlineStyle(stateStyle as ElementStyle),
            );
            if (!stateCss) continue;
            const selectors = pseudoStateSelectors(`.${el.id}`, state);
            cssString += `${selectors.join(",")} { ${stateCss} }\n`;
          }

          // Hover styles
          if (el.style.hoverBackgroundColor || el.style.hoverTextColor) {
             let hoverCss = '';
             if (el.style.hoverBackgroundColor) hoverCss += `background-color: ${el.style.hoverBackgroundColor} !important; `;
             if (el.style.hoverTextColor) hoverCss += `color: ${el.style.hoverTextColor} !important; `;
             cssString += `.${el.id}:hover { ${hoverCss} }\n`;
          }
        }
        if (el.children) {
          traverse(el.children);
        }
      }
    }

    traverse(elements);
    cssString += `\n${siteGlobalCSS(design)}`;
    return cssString;
  }

  /** Nombres de clase que debe llevar el elemento en el HTML exportado. */
  static elementClassList(el: PageElement): string[] {
    const names = [el.id];
    for (const id of elementClassIds(el.style)) names.push(classDomName(id));
    if (el.style?.localClass) names.push(localClassDomName(el.id));
    return names;
  }
}
