#!/usr/bin/env node
/**
 * Ayuda de traduccion: genera la traduccion inglesa (en_US) del plugin.
 *
 * NO forma parte del build ni de CI. Es una utilidad manual y reproducible
 * para arrancar la traduccion; el resultado debe revisarse antes de publicar
 * (es traduccion automatica de Google Translate, sin contexto de producto).
 *
 * Fuente:
 *   languages/velocity-builder.pot       (PHP + editor, generado por `npm run i18n:pot`)
 *   languages/editor-strings.json        (textos del editor)
 *
 * Salida:
 *   languages/velocity-builder-en_US.po
 *   languages/velocity-builder-en_US.mo  (compilado por scripts/i18n-mo.mjs)
 *   languages/velocity-builder-en_US.json
 *
 * Reproducible:
 *   - El orden de salida es estable (mismo que el POT).
 *   - Si el .po ya existe, se reutilizan sus msgstr no vacios: las
 *     correcciones manuales se conservan. Usa --force para retraducir todo.
 *   - Los textos con marcadores (%s, %d, {name}, {email}, {site}) o etiquetas
 *     HTML solo se aceptan si la traduccion conserva exactamente esos tokens;
 *     si no, se deja el texto original.
 *
 * Uso:
 *   node scripts/translate-en.mjs
 *   node scripts/translate-en.mjs --force
 */
import fs from "node:fs";
import path from "node:path";
import { compileMo, parseMo, parsePo } from "./i18n-mo.mjs";

const root = process.cwd();
const languagesDir = path.join(root, "languages");
const DOMAIN = "velocity-builder";
const LOCALE = "en_US";
const POT_PATH = path.join(languagesDir, `${DOMAIN}.pot`);
const EDITOR_PATH = path.join(languagesDir, "editor-strings.json");
const PO_PATH = path.join(languagesDir, `${DOMAIN}-${LOCALE}.po`);
const MO_PATH = path.join(languagesDir, `${DOMAIN}-${LOCALE}.mo`);
const JSON_PATH = path.join(languagesDir, `${DOMAIN}-${LOCALE}.json`);
const ENDPOINT = "https://translate.googleapis.com/translate_a/single";
const MAX_BATCH_CHARS = 1600;
const MAX_BATCH_LINES = 40;
const FORCE = process.argv.includes("--force");

if (!fs.existsSync(POT_PATH)) {
  console.error("Falta languages/velocity-builder.pot. Ejecuta antes: npm run i18n:pot");
  process.exit(1);
}

const pot = parsePo(fs.readFileSync(POT_PATH, "utf8"));
const editorStrings = new Set(
  Object.keys(JSON.parse(fs.readFileSync(EDITOR_PATH, "utf8")))
);
const sourceIds = new Set(pot.entries.map((e) => e.msgid));
// Por si el JSON tuviera algun texto que el POT aun no recoge.
for (const key of editorStrings) sourceIds.add(key);

const previous = new Map();
if (fs.existsSync(PO_PATH) && !FORCE) {
  try {
    for (const entry of parsePo(fs.readFileSync(PO_PATH, "utf8")).entries) {
      // Las entradas fuzzy son fallbacks pendientes: se reintentan.
      if (entry.msgstr && !entry.flags.includes("fuzzy")) previous.set(entry.msgid, entry.msgstr);
    }
  } catch {
    console.warn("Aviso: no se pudo leer el .po anterior; se retraduce todo.");
  }
}

const hasLetters = (text) => /\p{L}/u.test(text);
const tokens = (text) => {
  const placeholders = text.match(/%(\d+\$)?[sd]/g) ?? [];
  const braces = text.match(/\{[a-zA-Z_][\w.-]*\}/g) ?? [];
  const tags = (text.match(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b/g) ?? []).map((tag) =>
    tag.replace(/[<\s/]/g, "").toLowerCase()
  );
  return {
    placeholders: placeholders.sort().join("|"),
    braces: braces.sort().join("|"),
    tags: tags.sort().join("|"),
  };
};

/** La traduccion es aceptable si conserva marcadores y etiquetas HTML. */
function keepsTokens(source, translated) {
  if (!translated) return false;
  const a = tokens(source);
  const b = tokens(translated);
  return a.placeholders === b.placeholders && a.braces === b.braces && a.tags === b.tags;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Conserva los espacios iniciales/finales del original en la traduccion. */
function preserveWhitespace(source, translated) {
  if (translated === null || translated === undefined) return translated;
  const leading = source.match(/^\s*/)[0];
  const trailing = source.match(/\s*$/)[0];
  return leading + String(translated).trim() + trailing;
}

/** Traduce un lote de textos separados por \n. Devuelve array o null. */
async function translateBatch(texts, attempt = 0) {
  const body = new URLSearchParams({
    client: "gtx",
    sl: "es",
    tl: "en",
    dt: "t",
    q: texts.join("\n"),
  });

  let response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body,
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    if (attempt < 2) {
      await sleep(800 * (attempt + 1));
      return translateBatch(texts, attempt + 1);
    }
    throw new Error(`red: ${error.message}`);
  }

  if (!response.ok) {
    if (attempt < 2) {
      await sleep(800 * (attempt + 1));
      return translateBatch(texts, attempt + 1);
    }
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json();
  const translated = (data?.[0] ?? []).map((segment) => segment?.[0] ?? "").join("");
  const lines = translated.split("\n");
  if (lines.length !== texts.length) {
    // El servicio puede fusionar lineas: se parte el lote y se reintenta.
    if (texts.length === 1) return null;
    const middle = Math.ceil(texts.length / 2);
    const left = await translateBatch(texts.slice(0, middle), 0);
    const right = await translateBatch(texts.slice(middle), 0);
    // Los tramos que fallen quedan a null para marcarse como fuzzy.
    return [
      ...(left ?? texts.slice(0, middle).map(() => null)),
      ...(right ?? texts.slice(middle).map(() => null)),
    ];
  }
  return lines;
}

/** Traduce todos los textos pendientes en lotes; conserva el original si falla. */
async function translateAll(pending) {
  const result = new Map();
  let batch = [];
  let chars = 0;

  const flush = async () => {
    if (!batch.length) return;
    const current = batch;
    batch = [];
    chars = 0;
    let lines = null;
    try {
      lines = await translateBatch(current);
    } catch (error) {
      console.warn(`  aviso: lote fallido (${error.message}); se conserva el original`);
    }
    current.forEach((text, index) => {
      const translated = preserveWhitespace(text, lines?.[index]);
      if (keepsTokens(text, translated)) result.set(text, translated);
      // Si no pasa la validacion no se guarda: se dejara el texto original.
    });
    await sleep(200);
  };

  let done = 0;
  for (const text of pending) {
    if (!hasLetters(text)) {
      result.set(text, text);
      done++;
      continue;
    }
    batch.push(text);
    chars += text.length + 1;
    if (chars >= MAX_BATCH_CHARS || batch.length >= MAX_BATCH_LINES) await flush();
    done++;
    if (done % 100 === 0) console.log(`  ${done}/${pending.length} textos procesados`);
  }
  await flush();
  return result;
}

const allIds = [...sourceIds].filter((id) => id !== "");
const pending = allIds.filter((id) => !previous.has(id));
console.log(`POT: ${allIds.length} textos; reutilizados del .po: ${allIds.length - pending.length}; a traducir: ${pending.length}`);

const fresh = await translateAll(pending);
const translations = new Map();
const fuzzy = new Set();
for (const id of allIds) {
  // Manual/reutilizado > traduccion nueva validada > original marcado fuzzy
  // (se reintenta en la proxima ejecucion; el .mo lo omite y se usa el original).
  if (previous.has(id)) translations.set(id, previous.get(id));
  else if (fresh.has(id)) translations.set(id, fresh.get(id));
  else {
    translations.set(id, id);
    fuzzy.add(id);
  }
}

const esc = (value) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");

const headerLines = [
  `# Velocity Builder ${LOCALE} - traduccion automatica revisable.`,
  "# Generado por scripts/translate-en.mjs (Google Translate) y compilado con scripts/i18n-mo.mjs.",
  "# Revisar antes de publicar; las correcciones manuales se conservan al regenerar.",
  'msgid ""',
  'msgstr ""',
  `"Project-Id-Version: Velocity Builder ${JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version}\\n"`,
  '"Report-Msgid-Bugs-To: \\n"',
  `"Language: ${LOCALE}\\n"`,
  '"MIME-Version: 1.0\\n"',
  '"Content-Type: text/plain; charset=UTF-8\\n"',
  '"Content-Transfer-Encoding: 8bit\\n"',
  '"Plural-Forms: nplurals=2; plural=(n != 1);\\n"',
  `"X-Domain: ${DOMAIN}\\n"`,
  '"X-Source-Language: es\\n"',
  '"X-Generator: scripts/translate-en.mjs (Google Translate, revision manual)\\n"',
  "",
];

const potById = new Map(pot.entries.map((entry) => [entry.msgid, entry]));
const body = allIds.map((id) => {
  const entry = potById.get(id);
  const flags = entry ? [...entry.flags] : [];
  if (fuzzy.has(id) && !flags.includes("fuzzy")) flags.push("fuzzy");
  const lines = [];
  if (entry) {
    for (const comment of entry.comments) lines.push(`#. ${comment}`);
    if (entry.refs.length) lines.push(`#: ${entry.refs.slice(0, 8).join(" ")}`);
  }
  if (flags.length) lines.push(`#, ${flags.join(", ")}`);
  lines.push(`msgid "${esc(id)}"`, `msgstr "${esc(translations.get(id))}"`, "");
  return lines.join("\n");
});

const poText = headerLines.join("\n") + "\n" + body.join("\n");
fs.writeFileSync(PO_PATH, poText, "utf8");

const moBuffer = compileMo(poText, { language: LOCALE });
fs.writeFileSync(MO_PATH, moBuffer);
const mo = parseMo(moBuffer);
if (!mo.header.includes("Content-Type:") || !mo.entries.length) {
  console.error("El .mo generado no tiene cabecera o entradas.");
  process.exit(1);
}

const editorDictionary = {};
for (const id of [...editorStrings].sort((a, b) => a.localeCompare(b))) {
  editorDictionary[id] = translations.get(id) ?? id;
}
fs.writeFileSync(JSON_PATH, JSON.stringify(editorDictionary, null, 2) + "\n", "utf8");

const translatedCount = allIds.filter((id) => translations.get(id) !== id).length;
console.log(`Escritos:`);
console.log(`  ${path.relative(root, PO_PATH)} (${allIds.length} entradas)`);
console.log(`  ${path.relative(root, MO_PATH)} (${mo.entries.length} entradas, cabecera OK)`);
console.log(`  ${path.relative(root, JSON_PATH)} (${Object.keys(editorDictionary).length} textos del editor)`);
console.log(`Traducidos distintos del original: ${translatedCount}/${allIds.length}`);
