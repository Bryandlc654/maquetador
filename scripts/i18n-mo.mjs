#!/usr/bin/env node
/**
 * Compilador .po -> .mo sin gettext (sin msgfmt).
 *
 * Genera un .mo binario valido (GNU gettext, little-endian) a partir de un
 * .po, y puede releerlo para verificar cabecera y entradas. Lo usa
 * scripts/translate-en.mjs y tambien se puede ejecutar a mano:
 *
 *   node scripts/i18n-mo.mjs                          # compila languages/*.po
 *   node scripts/i18n-mo.mjs languages/foo-en_US.po   # compila un .po concreto
 *   node scripts/i18n-mo.mjs --verify foo.mo          # relee y resume un .mo
 *
 * Formato: magic 0x950412de, revision 0, tablas de originales/traducciones,
 * cadena vacia de cabecera y cadenas terminadas en NUL. Sin hash table
 * (hash size 0), que gettext acepta y WordPress no necesita.
 *
 * No depende de dependencias externas.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MO_MAGIC = 0x950412de;

/** Desescapa un literal entre comillas de un .po. */
function unescapePo(value) {
  return value.replace(/\\(.)/g, (m, ch) => {
    switch (ch) {
      case "n": return "\n";
      case "t": return "\t";
      case "r": return "\r";
      case "\\": return "\\";
      case '"': return '"';
      case "a": return "\x07";
      case "b": return "\b";
      case "f": return "\f";
      case "v": return "\v";
      default: return ch;
    }
  });
}

/** Extrae el contenido de un literal "..." (la linea ya viene sin salto). */
function readQuoted(line) {
  const first = line.indexOf('"');
  const last = line.lastIndexOf('"');
  if (first === -1 || last <= first) return null;
  return unescapePo(line.slice(first + 1, last));
}

/**
 * Parsea un .po y devuelve { header, entries }.
 * Cada entrada: { msgid, msgstr, refs: string[], flags: string[], comments: string[] }.
 * Soporta msgid/msgstr multilinea y comentarios; no soporta msgctxt (el POT
 * del plugin no lo genera).
 */
export function parsePo(text) {
  const normalized = String(text).replace(/\r\n?/g, "\n");
  const blocks = normalized.split(/\n[ \t]*\n/);
  const entries = [];
  let header = "";

  for (const block of blocks) {
    const lines = block.split("\n");
    let msgid = null;
    let msgstr = null;
    let field = null;
    const refs = [];
    const flags = [];
    const comments = [];

    for (const line of lines) {
      if (line.startsWith("#:")) {
        refs.push(...line.slice(2).trim().split(/\s+/).filter(Boolean));
        field = null;
        continue;
      }
      if (line.startsWith("#,")) {
        flags.push(...line.slice(2).split(",").map((f) => f.trim()).filter(Boolean));
        field = null;
        continue;
      }
      if (line.startsWith("#")) {
        comments.push(line.replace(/^#\s?/, ""));
        field = null;
        continue;
      }
      if (line.startsWith("msgid ")) {
        msgid = readQuoted(line) ?? "";
        field = "msgid";
        continue;
      }
      if (line.startsWith("msgstr ")) {
        msgstr = readQuoted(line) ?? "";
        field = "msgstr";
        continue;
      }
      if (line.startsWith('"')) {
        const chunk = readQuoted(line) ?? "";
        if (field === "msgid") msgid += chunk;
        else if (field === "msgstr") msgstr += chunk;
        continue;
      }
      // msgctxt u otras directivas: se ignoran (no aparecen en este POT).
    }

    if (msgid === null || msgstr === null) continue;
    if (msgid === "") {
      header = msgstr;
      continue;
    }
    entries.push({ msgid, msgstr, refs, flags, comments });
  }

  return { header, entries };
}

/** Asegura las cabeceras minimas que WordPress/gettext esperan. */
function normalizeHeader(header, language) {
  const lines = String(header || "").replace(/\r\n?/g, "\n").split("\n").filter(Boolean);
  const has = (name) => lines.some((l) => l.toLowerCase().startsWith(name.toLowerCase() + ":"));
  if (!has("MIME-Version")) lines.push("MIME-Version: 1.0");
  if (!has("Content-Type")) lines.push("Content-Type: text/plain; charset=UTF-8");
  if (!has("Content-Transfer-Encoding")) lines.push("Content-Transfer-Encoding: 8bit");
  if (language && !has("Language")) lines.push(`Language: ${language}`);
  if (!has("Plural-Forms")) lines.push("Plural-Forms: nplurals=2; plural=(n != 1);");
  return lines.join("\n") + "\n";
}

/**
 * Compila texto .po a un Buffer .mo.
 * `language` se usa solo si la cabecera no trae `Language:`.
 */
export function compileMo(poText, { language = "" } = {}) {
  const { header, entries } = parsePo(poText);
  const messages = entries
    .filter((e) => e.msgid !== "" && e.msgstr !== "" && !e.flags.includes("fuzzy"))
    .map((e) => [e.msgid, e.msgstr]);
  messages.push(["", normalizeHeader(header, language)]);

  // gettext exige las tablas ordenadas por msgid (comparacion de bytes).
  messages.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const count = messages.length;
  const headerSize = 28;
  const originalTableOffset = headerSize;
  const translationTableOffset = headerSize + count * 8;
  const dataOffset = translationTableOffset + count * 8;

  const originals = [];
  const translations = [];
  let cursor = dataOffset;

  for (const [msgid, msgstr] of messages) {
    const idBytes = Buffer.from(msgid, "utf8");
    const strBytes = Buffer.from(msgstr, "utf8");
    originals.push({ bytes: idBytes, offset: cursor });
    cursor += idBytes.length + 1;
    translations.push({ bytes: strBytes, offset: cursor });
    cursor += strBytes.length + 1;
  }

  const out = Buffer.alloc(cursor);
  out.writeUInt32LE(MO_MAGIC, 0);
  out.writeUInt32LE(0, 4); // revision
  out.writeUInt32LE(count, 8);
  out.writeUInt32LE(originalTableOffset, 12);
  out.writeUInt32LE(translationTableOffset, 16);
  out.writeUInt32LE(0, 20); // hash table size
  out.writeUInt32LE(0, 24); // hash table offset

  for (let i = 0; i < count; i++) {
    out.writeUInt32LE(originals[i].bytes.length, originalTableOffset + i * 8);
    out.writeUInt32LE(originals[i].offset, originalTableOffset + i * 8 + 4);
    out.writeUInt32LE(translations[i].bytes.length, translationTableOffset + i * 8);
    out.writeUInt32LE(translations[i].offset, translationTableOffset + i * 8 + 4);
    originals[i].bytes.copy(out, originals[i].offset);
    translations[i].bytes.copy(out, translations[i].offset);
  }

  return out;
}

/** Relee un .mo (para verificar). Devuelve { header, entries }. */
export function parseMo(buffer) {
  const buf = Buffer.from(buffer);
  if (buf.length < 28 || buf.readUInt32LE(0) !== MO_MAGIC) {
    throw new Error("MO invalido: magic incorrecto");
  }
  const count = buf.readUInt32LE(8);
  const originalTableOffset = buf.readUInt32LE(12);
  const translationTableOffset = buf.readUInt32LE(16);
  if (28 + count * 16 > buf.length) throw new Error("MO invalido: tablas fuera del archivo");

  const readString = (tableOffset, index) => {
    const length = buf.readUInt32LE(tableOffset + index * 8);
    const offset = buf.readUInt32LE(tableOffset + index * 8 + 4);
    if (offset + length > buf.length) throw new Error("MO invalido: cadena fuera del archivo");
    return buf.toString("utf8", offset, offset + length);
  };

  let header = "";
  const entries = [];
  for (let i = 0; i < count; i++) {
    const msgid = readString(originalTableOffset, i);
    const msgstr = readString(translationTableOffset, i);
    if (msgid === "") header = msgstr;
    else entries.push({ msgid, msgstr });
  }
  return { header, entries };
}

/** Compila un .po a .mo en disco. Devuelve el numero de entradas. */
export function compilePoFile(poPath, moPath = poPath.replace(/\.po$/i, ".mo")) {
  const poText = fs.readFileSync(poPath, "utf8");
  const language = path.basename(poPath).replace(/^.*-([a-z]{2}(?:_[A-Z]{2})?)\.po$/i, "$1");
  const buffer = compileMo(poText, { language: language === path.basename(poPath) ? "" : language });
  fs.writeFileSync(moPath, buffer);
  const check = parseMo(buffer);
  if (!check.header.includes("Content-Type:")) throw new Error(`${poPath}: cabecera sin Content-Type`);
  return check.entries.length;
}

function main(argv) {
  const args = argv.slice(2);
  if (args[0] === "--verify") {
    const file = args[1];
    if (!file) {
      console.error("Uso: node scripts/i18n-mo.mjs --verify <archivo.mo>");
      process.exit(1);
    }
    const parsed = parseMo(fs.readFileSync(file));
    console.log(`${file}: cabecera OK, ${parsed.entries.length} entradas`);
    return;
  }

  const root = process.cwd();
  const files = args.length
    ? args.map((f) => path.resolve(f))
    : fs.readdirSync(path.join(root, "languages"))
        .filter((f) => f.endsWith(".po"))
        .map((f) => path.join(root, "languages", f));

  if (!files.length) {
    console.log("No hay archivos .po en languages/.");
    return;
  }

  for (const po of files) {
    if (!fs.existsSync(po)) {
      console.error(`No existe: ${po}`);
      process.exit(1);
    }
    const mo = po.replace(/\.po$/i, ".mo");
    try {
      const count = compilePoFile(po, mo);
      console.log(`${path.relative(root, po)} -> ${path.relative(root, mo)} (${count} entradas)`);
    } catch (error) {
      console.error(`Error compilando ${po}: ${error.message}`);
      process.exit(1);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main(process.argv);
}
