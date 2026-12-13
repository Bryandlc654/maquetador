#!/usr/bin/env node
/**
 * Presupuesto del build de WordPress.
 *
 * Falla si:
 * - falta el build (`dist-wp/velocity-builder.js` o el CSS),
 * - la fachada de entrada crece por encima de 10 KB,
 * - el CSS único supera 120 KB,
 * - el chunk de la app supera 700 KB,
 * - se cuela algún source map en `dist-wp/`.
 *
 * No compila: valida lo que hay en disco. En CI se ejecuta después de
 * `npm run build:wp`; en local, después de construir.
 */
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const DIST = join(ROOT, "dist-wp");

const KB = 1024;
const BUDGETS = {
  entry: 10 * KB,
  css: 120 * KB,
  appChunk: 700 * KB,
  initial: 900 * KB,
};

function exists(path) {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

function format(bytes) {
  return `${(bytes / KB).toFixed(1)} KB`;
}

const failures = [];
const warnings = [];

if (!exists(DIST)) {
  console.error("✖ No existe dist-wp/. Ejecuta `npm run build:wp` antes del presupuesto.");
  process.exit(1);
}

const files = walk(DIST);
const rel = (file) => relative(ROOT, file).replace(/\\/g, "/");

const entryPath = join(DIST, "velocity-builder.js");
const cssPath = join(DIST, "velocity-builder.css");

if (!exists(entryPath)) failures.push("Falta dist-wp/velocity-builder.js (entrada del editor).");
if (!exists(cssPath)) failures.push("Falta dist-wp/velocity-builder.css (CSS único).");

const entrySize = exists(entryPath) ? statSync(entryPath).size : 0;
const cssSize = exists(cssPath) ? statSync(cssPath).size : 0;

const appChunks = files.filter((file) => /\/chunks\/app-[^/]+\.js$/.test(rel(file)));
const appSize = appChunks.reduce((total, file) => total + statSync(file).size, 0);
if (!appChunks.length) {
  failures.push("No se encontro ningun chunk chunks/app-*.js en dist-wp/.");
}

// Carga inicial real: entrada + app + vendor. Los modales son chunks lazy.
const vendorChunks = files.filter((file) => /\/chunks\/vendor-[^/]+\.js$/.test(rel(file)));
const vendorSize = vendorChunks.reduce((total, file) => total + statSync(file).size, 0);
const initialSize = entrySize + appSize + vendorSize;

const maps = files.filter((file) => file.endsWith(".map"));

if (entrySize > BUDGETS.entry) {
  failures.push(
    `Entrada ${format(entrySize)} > presupuesto ${format(BUDGETS.entry)} (velocity-builder.js).`,
  );
}
if (cssSize > BUDGETS.css) {
  failures.push(
    `CSS ${format(cssSize)} > presupuesto ${format(BUDGETS.css)} (velocity-builder.css).`,
  );
}
if (appSize > BUDGETS.appChunk) {
  failures.push(
    `App chunk ${format(appSize)} > presupuesto ${format(BUDGETS.appChunk)} (app-*.js).`,
  );
}
if (initialSize > BUDGETS.initial) {
  failures.push(
    `Carga inicial ${format(initialSize)} > presupuesto ${format(BUDGETS.initial)} (entry + app + vendor).`,
  );
}
if (maps.length) {
  failures.push(`Source maps no permitidos: ${maps.map(rel).join(", ")}`);
}

// Aviso temprano: al 90 % del presupuesto conviene revisar el crecimiento.
if (entrySize > BUDGETS.entry * 0.9)
  warnings.push(`Entrada al ${format(entrySize)} (límite ${format(BUDGETS.entry)}).`);
if (cssSize > BUDGETS.css * 0.9)
  warnings.push(`CSS al ${format(cssSize)} (límite ${format(BUDGETS.css)}).`);
if (appSize > BUDGETS.appChunk * 0.9)
  warnings.push(`App chunk al ${format(appSize)} (limite ${format(BUDGETS.appChunk)}).`);
if (initialSize > BUDGETS.initial * 0.9)
  warnings.push(`Carga inicial al ${format(initialSize)} (limite ${format(BUDGETS.initial)}).`);

console.log("Presupuesto del build (dist-wp):");
console.log(`  velocity-builder.js   ${format(entrySize).padStart(10)} / ${format(BUDGETS.entry)}`);
console.log(`  velocity-builder.css  ${format(cssSize).padStart(10)} / ${format(BUDGETS.css)}`);
console.log(
  `  chunks/app-*.js       ${format(appSize).padStart(10)} / ${format(BUDGETS.appChunk)}`,
);
console.log(
  `  inicial (app+vendor)  ${format(initialSize).padStart(10)} / ${format(BUDGETS.initial)}`,
);
console.log(`  source maps           ${String(maps.length).padStart(10)} / 0`);

for (const warning of warnings) console.warn(`⚠ ${warning}`);

if (failures.length) {
  for (const failure of failures) console.error(`✖ ${failure}`);
  process.exit(1);
}

console.log("✓ Presupuesto OK.");
