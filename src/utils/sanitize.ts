const ALLOWED_TAGS = new Set([
  "div", "span", "p", "h1", "h2", "h3", "h4", "h5", "h6",
  "a", "img", "figure", "figcaption", "section", "article", "header", "footer", "nav", "main",
  "ul", "ol", "li", "blockquote", "pre", "code",
  "table", "thead", "tbody", "tr", "th", "td",
  "strong", "em", "b", "i", "u", "small", "sub", "sup",
  "br", "hr", "svg", "path", "circle", "rect",
  "input", "textarea", "select", "option", "label", "button",
  "video", "audio", "source", "picture",
  "dl", "dt", "dd", "details", "summary",
]);

const ALLOWED_ATTRIBUTES: Record<string, Set<string>> = {
  "*": new Set(["class", "style", "id", "role", "tabindex", "title", "hidden"]),
  "a": new Set(["href", "target", "rel", "download"]),
  "img": new Set(["src", "alt", "width", "height", "loading", "decoding", "referrerpolicy", "srcset", "sizes"]),
  "source": new Set(["src", "type", "media", "srcset"]),
  "video": new Set(["src", "autoplay", "loop", "muted", "controls", "poster", "width", "height"]),
  "audio": new Set(["src", "autoplay", "loop", "muted", "controls"]),
  "picture": new Set([]),
  "svg": new Set(["viewBox", "fill", "stroke", "stroke-width", "xmlns", "width", "height"]),
  "path": new Set(["d", "fill", "stroke", "stroke-width"]),
  "circle": new Set(["cx", "cy", "r", "fill", "stroke"]),
  "rect": new Set(["x", "y", "width", "height", "rx", "fill", "stroke"]),
  "input": new Set(["type", "name", "value", "placeholder", "checked", "disabled", "required"]),
  "textarea": new Set(["name", "placeholder", "disabled", "required", "rows", "cols"]),
  "select": new Set(["name", "disabled", "required"]),
  "option": new Set(["value", "selected", "disabled"]),
  "label": new Set(["for"]),
  "button": new Set(["type", "disabled"]),
  "td": new Set(["colspan", "rowspan"]),
  "th": new Set(["colspan", "rowspan", "scope"]),
};

const DANGEROUS_CSS_PROPERTIES = [
  "expression", "javascript:", "vbscript:", "data:text/html",
];

const EVENT_HANDLER_REGEX = /^on/i;
const DANGEROUS_URL_REGEX = /(javascript|vbscript|data):/i;

function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (DANGEROUS_URL_REGEX.test(trimmed)) {
    return "";
  }
  return trimmed;
}

function sanitizeStyle(style: string): string {
  return style.split(";").filter(prop => {
    const lower = prop.toLowerCase();
    return !DANGEROUS_CSS_PROPERTIES.some(d => lower.includes(d));
  }).join(";");
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseAttributes(attrString: string): [string, string][] {
  const attrs: [string, string][] = [];
  const regex = /([a-zA-Z_][\w\-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+)))?/g;
  let match;
  while ((match = regex.exec(attrString)) !== null) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attrs.push([name, value]);
  }
  return attrs;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, "");
}

export function sanitizeHTML(html: string): string {
  if (!html || typeof html !== "string") return "";

  let decoded = decodeHtmlEntities(html);
  let result = "";
  let i = 0;

  while (i < decoded.length) {
    if (decoded[i] !== "<") {
      const nextTag = decoded.indexOf("<", i);
      const textContent = nextTag === -1 ? decoded.substring(i) : decoded.substring(i, nextTag);
      result += textContent;
      if (nextTag === -1) break;
      i = nextTag;
      continue;
    }

    const commentEnd = decoded.indexOf("-->", i);
    if (commentEnd !== -1 && decoded.substring(i, i + 4) === "<!--") {
      i = commentEnd + 3;
      continue;
    }

    const tagEnd = decoded.indexOf(">", i);
    if (tagEnd === -1) {
      result += decoded.substring(i);
      break;
    }

    const fullTag = decoded.substring(i, tagEnd + 1);
    const isClosing = fullTag[1] === "/";
    const isSelfClosing = fullTag[tagEnd - 1] === "/";

    const tagContent = fullTag.substring(isClosing ? 2 : 1, isSelfClosing ? tagEnd : tagEnd).trim();
    const spaceIdx = tagContent.search(/\s/);
    const tagName = (spaceIdx === -1 ? tagContent : tagContent.substring(0, spaceIdx)).toLowerCase();
    const attrStr = spaceIdx === -1 ? "" : tagContent.substring(spaceIdx);

    if (!ALLOWED_TAGS.has(tagName)) {
      i = tagEnd + 1;
      continue;
    }

    if (isClosing) {
      result += `</${tagName}>`;
      i = tagEnd + 1;
      continue;
    }

    const attributes = parseAttributes(attrStr);
    const allowedAttrs = ALLOWED_ATTRIBUTES[tagName] ?? ALLOWED_ATTRIBUTES["*"];
    let sanitizedAttrs = "";

    for (const [attrName, attrValue] of attributes) {
      if (EVENT_HANDLER_REGEX.test(attrName)) continue;

      if (!allowedAttrs.has(attrName) && !ALLOWED_ATTRIBUTES["*"].has(attrName)) {
        continue;
      }

      let cleanValue = attrValue;

      if (attrName === "href" || attrName === "src" || attrName === "data-src" || attrName === "poster" || attrName === "srcset") {
        cleanValue = sanitizeUrl(attrValue);
        if (!cleanValue) continue;
      }

      if (attrName === "style") {
        cleanValue = sanitizeStyle(attrValue);
        if (!cleanValue) continue;
      }

      sanitizedAttrs += ` ${attrName}="${cleanValue.replace(/"/g, "&quot;")}"`;
    }

    if (isSelfClosing) {
      result += `<${tagName}${sanitizedAttrs} />`;
    } else {
      result += `<${tagName}${sanitizedAttrs}>`;
    }

    i = tagEnd + 1;
  }

  return result.trim();
}

export function sanitizeText(text: string): string {
  if (!text || typeof text !== "string") return "";
  return text.replace(/[<>&"']/g, (char) => {
    switch (char) {
      case "<": return "&lt;";
      case ">": return "&gt;";
      case "&": return "&amp;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return char;
    }
  });
}

export function sanitizePluginName(name: string): string {
  return name.replace(/[<>'";?=&]/g, "").replace(/\s+/g, " ").trim().substring(0, 100);
}

export function sanitizeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
