#!/usr/bin/env node
/**
 * Extrae los textos traducibles del plugin.
 *
 *  - languages/velocita-builder.pot      PHP (__, _e, esc_html__, ...) + editor (__ de src/i18n.ts).
 *                                        Se traduce con Poedit / Loco Translate -> .po/.mo (PHP).
 *  - languages/editor-strings.json       Plantilla { "texto": "" } con los textos del editor.
 *                                        Copiala como velocita-builder-{locale}.json y rellenala.
 *
 * Uso: npm run i18n:pot
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const DOMAIN = "velocita-builder";
const entries = new Map(); // msgid -> { refs:Set, comments:Set }

function add(msgid, ref, comment) {
  if (!msgid) return;
  if (!entries.has(msgid)) entries.set(msgid, { refs: new Set(), comments: new Set() });
  const e = entries.get(msgid);
  e.refs.add(ref);
  if (comment) e.comments.add(comment);
}

function walk(dir, ext, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, ext, out);
    else if (ext.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}
const rel = (f) => path.relative(root, f).split(path.sep).join("/");
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

// PHP: funcion( 'texto', 'velocita-builder' ) con literal entre comillas simples.
const PHP_FUNCS = "__|_e|esc_html__|esc_attr__|esc_html_e|esc_attr_e";
const phpRe = new RegExp(`\\b(?:${PHP_FUNCS})\\(\\s*'((?:[^'\\\\]|\\\\.)*)'\\s*,\\s*'${DOMAIN}'\\s*\\)`, "g");
for (const file of [path.join(root, "velocita-builder.php"), ...walk(path.join(root, "includes"), [".php"])]) {
  const text = fs.readFileSync(file, "utf8");
  for (const m of text.matchAll(phpRe)) {
    const msgid = m[1].replace(/\\'/g, "'").replace(/\\\\/g, "\\");
    const before = text.slice(Math.max(0, m.index - 200), m.index);
    const tc = before.match(/\/\*\s*translators:\s*([^*]+?)\s*\*\/\s*$/);
    add(msgid, `${rel(file)}:${lineOf(text, m.index)}`, tc ? `translators: ${tc[1]}` : "");
  }
}

// Editor: __("texto") de src/i18n.ts (literal con comillas dobles, sintaxis JSON).
const editorStrings = new Set();
const jsRe = /\b(?:__|sprintf)\(\s*("(?:[^"\\]|\\.)*")/g;
for (const file of walk(path.join(root, "src"), [".ts", ".tsx"])) {
  if (rel(file).endsWith("src/i18n.ts") || rel(file).endsWith("ExportModal.tsx")) continue;
  const text = fs.readFileSync(file, "utf8");
  for (const m of text.matchAll(jsRe)) {
    let msgid;
    try { msgid = JSON.parse(m[1]); } catch { continue; }
    add(msgid, `${rel(file)}:${lineOf(text, m.index)}`, "");
    editorStrings.add(msgid);
  }
}

const esc = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\t/g, "\\t");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const header = [
  "# Velocita Builder - plantilla de traducciones.",
  "# Generado con npm run i18n:pot. No editar a mano.",
  'msgid ""',
  'msgstr ""',
  `"Project-Id-Version: Velocita Builder ${pkg.version}\\n"`,
  '"MIME-Version: 1.0\\n"',
  '"Content-Type: text/plain; charset=UTF-8\\n"',
  '"Content-Transfer-Encoding: 8bit\\n"',
  '"Language: \\n"',
  `"X-Domain: ${DOMAIN}\\n"`,
  '"X-Source-Language: es\\n"',
  "",
];
const body = [...entries.keys()].sort((a, b) => a.localeCompare(b)).map((msgid) => {
  const e = entries.get(msgid);
  const lines = [];
  for (const c of e.comments) lines.push(`#. ${c}`);
  lines.push(`#: ${[...e.refs].slice(0, 8).join(" ")}`);
  if (msgid.includes("%")) lines.push("#, php-format");
  lines.push(`msgid "${esc(msgid)}"`, 'msgstr ""', "");
  return lines.join("\n");
});

fs.mkdirSync(path.join(root, "languages"), { recursive: true });
fs.writeFileSync(path.join(root, "languages", `${DOMAIN}.pot`), header.join("\n") + "\n" + body.join("\n"));
const template = Object.fromEntries([...editorStrings].sort((a, b) => a.localeCompare(b)).map((s) => [s, ""]));
fs.writeFileSync(path.join(root, "languages", "editor-strings.json"), JSON.stringify(template, null, 2) + "\n");
console.log(`languages/${DOMAIN}.pot: ${entries.size} textos (${entries.size - editorStrings.size} solo PHP, ${editorStrings.size} del editor)`);
console.log(`languages/editor-strings.json: plantilla con ${editorStrings.size} textos del editor`);
