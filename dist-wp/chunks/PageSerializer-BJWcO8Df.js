import{u as y,b as C,g as b,t as p,w as v,x as T,y as k,z as x,A as j,E as w,G as E,H as L,I as P,d as O,J as G}from"../velocita-builder.js";import"./vendor-FGJj3N6n.js";class d{static cssPropertiesToString(t){return Object.entries(t).map(([s,a])=>{const o=s.replace(/([A-Z])/g,"-$1").toLowerCase();return typeof a=="string"&&a.startsWith("var(")?`${o}: ${a};`:`${o}: ${a};`}).join(" ")}static generateGlobalCSS(t){return`:root {
  ${Object.entries(t).map(([a,o])=>`--velocita-${a}: ${o};`).join(`
  `)}
}
`}static generatePageCSS(t,s){const a=y.getState().design,o=C.getState().classes,h=b.getState().variables;let n=`${p(a,v(h))}
${T()}
`;s&&Object.keys(s).length>0&&(n+=this.generateGlobalCSS(s));const c=k(o);c&&(n+=`${c}
`);const r=new Set;function l(g){for(const e of g){if(e.style){const $=L(e.style,o),m=d.cssPropertiesToString($);if(m&&(n+=`.${e.id} { ${m} }
`),e.style.localClass&&!r.has(e.id)){r.add(e.id);const i=P(e.id,e.style.localClass);i&&(n+=`${i}
`)}for(const i of["hover","active","focus","visited","checked"]){const S=e.style[i];if(!S||Object.keys(S).length===0)continue;const f=d.cssPropertiesToString(O(S));if(!f)continue;const u=G(`.${e.id}`,i);n+=`${u.join(",")} { ${f} }
`}if(e.style.hoverBackgroundColor||e.style.hoverTextColor){let i="";e.style.hoverBackgroundColor&&(i+=`background-color: ${e.style.hoverBackgroundColor} !important; `),e.style.hoverTextColor&&(i+=`color: ${e.style.hoverTextColor} !important; `),n+=`.${e.id}:hover { ${i} }
`}}e.children&&l(e.children)}}return l(t),n+=`
${x(a)}`,n}static elementClassList(t){var a;const s=[t.id];for(const o of j(t.style))s.push(w(o));return(a=t.style)!=null&&a.localClass&&s.push(E(t.id)),s}}class I{static toJSON(t){return JSON.stringify(t,null,2)}static toHTML(t,s){const a=d.generatePageCSS(t,s),o=this.generateElementsHTML(t);return`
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
${a}
  </style>
</head>
<body>
${o}
</body>
</html>
    `.trim()}static generateElementsHTML(t){var a,o,h,n,c;let s="";for(const r of t){const l=this.getTagForElementType(r.type),g=((a=r.content)==null?void 0:a.text)||((o=r.content)==null?void 0:o.label)||((h=r.content)==null?void 0:h.html)||"";let e=`class="${d.elementClassList(r).join(" ")}"`;(n=r.content)!=null&&n.linkUrl&&(e+=` href="${r.content.linkUrl}"`),(c=r.content)!=null&&c.url&&(e+=` src="${r.content.url}" alt="${r.content.alt||""}"`),r.children&&r.children.length>0?s+=`<${l} ${e}>
${this.generateElementsHTML(r.children)}
</${l}>
`:l==="img"||l==="hr"||l==="br"?s+=`<${l} ${e} />
`:s+=`<${l} ${e}>${g}</${l}>
`}return s}static getTagForElementType(t){switch(t){case"heading":return"h2";case"paragraph":return"p";case"image":return"img";case"button":return"a";case"section":return"section";case"container":return"div";case"html-block":return"div";default:return"div"}}}export{I as PageSerializer};
