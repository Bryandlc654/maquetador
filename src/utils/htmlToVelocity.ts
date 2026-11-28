

// HTML-to-Velocity converter (used by import)
export function convertHtmlToVelocity(html: string): any[] {
  const div = document.createElement("div");
  div.innerHTML = html.trim();
  const id = () => "el-" + Math.random().toString(36).substring(2, 10);

  function getType(el: HTMLElement): string {
    const tag = el.tagName.toLowerCase();
    if (tag === "section" || tag === "header" || tag === "footer" || tag === "main" || tag === "article" || tag === "nav" || tag === "aside") return "section";
    if (["h1","h2","h3","h4","h5","h6"].includes(tag)) return "heading";
    if (tag === "p") return "paragraph";
    if (tag === "span" && el.textContent && el.textContent.trim()) return "paragraph";
    if (tag === "img") return "image";
    if (tag === "video") return "video";
    if (tag === "audio") return "audio";
    if (tag === "hr") return "divider";
    if (tag === "a" || tag === "button") return "button";
    if (tag === "form") return "form";
    if (tag === "div") {
      const s = el.getAttribute("style") || "";
      if (s.includes("display:flex") || s.includes("display: flex")) return "container";
      if (s.includes("display:grid") || s.includes("display: grid")) return "container";
      if (el.children.length === 0 && el.textContent && el.textContent.trim()) return "paragraph";
      return "section";
    }
    return "section";
  }

  function parseStyle(el: HTMLElement): any {
    const raw = el.getAttribute("style") || "";
    if (!raw.trim()) return {};
    const s: any = {};
    const map: Record<string,string> = {
      "background-color":"backgroundColor","color":"textColor","font-size":"fontSize",
      "font-weight":"fontWeight","text-align":"textAlign","font-family":"fontFamily",
      "line-height":"lineHeight","border-radius":"borderRadius","border-width":"borderWidth",
      "border-color":"borderColor","border-style":"borderStyle","padding-top":"paddingTop",
      "padding-bottom":"paddingBottom","padding-left":"paddingLeft","padding-right":"paddingRight",
      "margin-top":"marginTop","margin-bottom":"marginBottom","margin-left":"marginLeft",
      "margin-right":"marginRight","width":"width","max-width":"maxWidth","height":"height",
      "min-height":"minHeight","gap":"gap","opacity":"opacity","box-shadow":"boxShadow",
      "flex-direction":"flexDirection","justify-content":"justifyContent","align-items":"alignItems",
      "flex-wrap":"flexWrap","position":"position","overflow":"overflow","z-index":"zIndex",
      "object-fit":"objectFit","text-decoration":"textDecoration","text-transform":"textTransform",
    };
    for (const prop of raw.split(";")) {
      const parts = prop.split(":").map(p => p.trim());
      if (parts.length < 2) continue;
      const key = parts[0];
      const val = parts.slice(1).join(":");
      if (key === "display" && (val === "flex" || val === "grid")) continue;
      if (key === "background" && val && !val.includes("url")) { s.backgroundColor = val; continue; }
      if (map[key]) s[map[key]] = val;
    }
    return s;
  }

  function convert(node: ChildNode, depth: number): any {
    if (depth > 25) return null;
    if (node.nodeType === 3) {
      const t = node.textContent?.trim();
      return t ? { id: id(), type: "paragraph", content: { text: t }, style: {}, children: [] } : null;
    }
    if (node.nodeType !== 1) return null;
    const el = node as HTMLElement;
    const type = getType(el);
    const vel: any = { id: id(), type, content: {}, style: parseStyle(el), children: [] };
    const tag = el.tagName.toLowerCase();
    if (["heading","paragraph"].includes(type)) vel.content.text = el.textContent?.trim() || "";
    if (type === "heading") vel.style.htmlTag = tag;
    if (type === "image") { vel.content.url = el.getAttribute("src") || ""; vel.content.alt = el.getAttribute("alt") || ""; }
    if (type === "video") vel.content.url = el.getAttribute("src") || "";
    if (type === "audio") vel.content.url = el.getAttribute("src") || "";
    if (type === "button") { vel.content.label = el.textContent?.trim() || "Boton"; vel.content.linkUrl = el.getAttribute("href") || "#"; vel.style.linkTarget = el.getAttribute("target") || "_self"; }
    for (const child of node.childNodes) { const c = convert(child, depth + 1); if (c) vel.children.push(c); }
    return vel;
  }

  const elements: any[] = [];
  for (const child of Array.from(div.children)) {
    // Unwrap unnecessary outer divs: if a div only wraps a single element, use that element directly
    const el = child as HTMLElement;
    if (el.tagName === "DIV" && el.children.length === 1 && !el.getAttribute("style")) {
      const converted = convert(el.children[0] as ChildNode, 0);
      if (converted) elements.push(converted);
    } else {
      const converted = convert(child as ChildNode, 0);
      if (converted) elements.push(converted);
    }
  }
  return elements;
}
