import { PageElement } from '../../types';
import { StyleEngine } from '../styles/StyleEngine';

export class PageSerializer {
  
  /**
   * Serializes the page to a clean JSON string, suitable for storage in DB.
   */
  static toJSON(elements: PageElement[]): string {
    return JSON.stringify(elements, null, 2);
  }

  /**
   * Serializes the page to raw static HTML with embedded CSS.
   */
  static toHTML(elements: PageElement[], tokens?: Record<string, string>): string {
    const css = StyleEngine.generatePageCSS(elements, tokens);
    const htmlBody = this.generateElementsHTML(elements);
    
    return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Exported Page</title>
  <style>
    /* Reset base */
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: sans-serif; }
    
    /* Generated Styles */
${css}
  </style>
</head>
<body>
${htmlBody}
</body>
</html>
    `.trim();
  }

  private static generateElementsHTML(elements: PageElement[]): string {
    let html = '';
    for (const el of elements) {
      const tag = this.getTagForElementType(el.type);
      const content = el.content?.text || el.content?.label || el.content?.html || '';
      
      let attrs = `class="${StyleEngine.elementClassList(el).join(" ")}"`;
      if (el.content?.linkUrl) attrs += ` href="${el.content.linkUrl}"`;
      if (el.content?.url) attrs += ` src="${el.content.url}" alt="${el.content.alt || ''}"`;
      
      if (el.children && el.children.length > 0) {
        html += `<${tag} ${attrs}>\n${this.generateElementsHTML(el.children)}\n</${tag}>\n`;
      } else {
        if (tag === 'img' || tag === 'hr' || tag === 'br') {
          html += `<${tag} ${attrs} />\n`;
        } else {
          html += `<${tag} ${attrs}>${content}</${tag}>\n`;
        }
      }
    }
    return html;
  }
  
  private static getTagForElementType(type: string): string {
    switch(type) {
      case 'heading': return 'h2';
      case 'paragraph': return 'p';
      case 'image': return 'img';
      case 'button': return 'a';
      case 'section': return 'section';
      case 'container': return 'div';
      case 'html-block': return 'div';
      default: return 'div';
    }
  }
}
