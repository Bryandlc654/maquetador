#!/usr/bin/env node
/**
 * Genera el ZIP instalable de WordPress sin mantener una copia del plugin en
 * el repositorio. El staging vive en .build/ y el paquete en dist-plugin/.
 *
 * Uso: npm run package:wp
 *
 * Comprobaciones (bloqueantes):
 * - Presence de los archivos esenciales, incluido uninstall.php no vacio.
 * - ZIP portable (siempre "/") y con las entradas minimas.
 * - Nada de desarrollo, agentes, tests, docs ni credenciales.
 * - Coincidencia con .distignore (documenta la intencion del paquete).
 * - Tamano maximo razonable del ZIP (5 MB).
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stageRoot = join(root, ".build", "plugin");
const pluginDir = join(stageRoot, "velocity-builder");
const outDir = join(root, "dist-plugin");
const outFile = join(outDir, "velocity-builder.zip");
const distignoreFile = join(root, ".distignore");

/** Limite de seguridad: un plugin WordPress sano no deberia acercarse. */
const MAX_ZIP_BYTES = 5 * 1024 * 1024;

const entries = [
  "velocity-builder.php",
  "uninstall.php",
  "includes",
  "assets",
  "dist-wp",
  "languages",
  "template-velocity.php",
  "template-velocity-full.php",
  "template-velocity-page-full.php",
  "template-velocity-maintenance.php",
  "readme.txt",
];

const required = [
  "velocity-builder.php",
  "uninstall.php",
  "includes",
  "dist-wp/velocity-builder.js",
  "dist-wp/velocity-builder.css",
];

for (const entry of required) {
  if (!existsSync(join(root, entry))) {
    console.error(`Falta ${entry}. Ejecuta "npm run build:wp" antes de empaquetar.`);
    process.exit(1);
  }
}

if (statSync(join(root, "uninstall.php")).size === 0) {
  console.error("uninstall.php esta vacio; WordPress no limpiaria los datos al desinstalar.");
  process.exit(1);
}

rmSync(stageRoot, { recursive: true, force: true });
mkdirSync(pluginDir, { recursive: true });

// --- .distignore ---------------------------------------------------------
// `.distignore` se aplica al copiar: los archivos de desarrollo que vivan
// dentro de una carpeta distribuible (p. ej. assets/.aistudio/.gitignore) se
// omiten en lugar de viajar al ZIP.
function globToRegExp(pattern) {
  const raw = pattern.replace(/^!/, "").replace(/^\/+/, "");
  const body = raw.replace(/\/+$/, "");
  let out = "^";
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === "*" && body[i + 1] === "*") {
      i += 1;
      if (body[i + 1] === "/") {
        i += 1;
        out += "(?:.*/)?";
      } else {
        out += ".*";
      }
    } else if (ch === "*") {
      out += "[^/]*";
    } else if (ch === "?") {
      out += "[^/]";
    } else if (ch === "/") {
      out += "/";
    } else if ("\\^$+.()|{}[]".includes(ch)) {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  out += "(?:/.*)?$";
  return {
    pattern,
    regex: new RegExp(out, "i"),
    basenameOnly: !body.includes("/"),
  };
}

function loadDistignore(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && !line.startsWith("!"))
    .map(globToRegExp);
}

function walk(dir, base = dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full, base));
    else files.push(full.slice(base.length + 1).replace(/\\/g, "/"));
  }
  return files;
}

const distignore = loadDistignore(distignoreFile);
if (!distignore.length) {
  console.warn("Aviso: no se encontro .distignore; se omite la validacion de exclusiones.");
}

function matchDistignore(relativePath) {
  const segments = relativePath.split("/");
  for (const rule of distignore) {
    const target = rule.basenameOnly ? segments[segments.length - 1] : relativePath;
    if (
      rule.regex.test(target) ||
      (rule.basenameOnly && segments.some((segment) => rule.regex.test(segment)))
    ) {
      return rule.pattern;
    }
  }
  return null;
}

const skipped = [];
function copyEntry(from, to, relativePath) {
  if (matchDistignore(relativePath)) {
    skipped.push(relativePath);
    return;
  }
  const stats = statSync(from);
  if (stats.isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      copyEntry(join(from, entry.name), join(to, entry.name), `${relativePath}/${entry.name}`);
    }
    return;
  }
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}

for (const entry of entries) {
  const from = join(root, entry);
  if (!existsSync(from)) {
    console.error(`Falta ${entry}.`);
    process.exit(1);
  }
  copyEntry(from, join(pluginDir, entry), entry);
}

// Un directorio puede quedar vacio si todo su contenido estaba excluido
// (assets/.aistudio/ solo contenia un .gitignore). No lo empaquetamos.
function pruneEmptyDirs(dir) {
  let hasFiles = false;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (pruneEmptyDirs(full)) hasFiles = true;
      else rmSync(full, { recursive: true, force: true });
    } else {
      hasFiles = true;
    }
  }
  return hasFiles;
}
pruneEmptyDirs(pluginDir);

// Cinturon y tirantes: tras copiar no debe quedar ninguna ruta excluida.
const distignoreViolations = walk(pluginDir).filter((relativePath) => matchDistignore(relativePath));
if (distignoreViolations.length) {
  console.error("El staging contiene archivos que .distignore excluye del paquete:");
  for (const violation of distignoreViolations.slice(0, 20)) console.error(`  - ${violation}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
rmSync(outFile, { force: true });

if (process.platform === "win32") {
  // Compress-Archive y ZipFile (PowerShell 5.1) escriben separadores "\" y
  // rompen la instalacion en Linux. bsdtar (tar.exe) genera "/" correctamente.
  // Ruta absoluta: desde Git Bash "tar.exe" resuelve al GNU tar de Git, que
  // no crea ZIP e interpreta "C:" como host remoto.
  const systemTar = join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
  const tarBin = existsSync(systemTar) ? systemTar : "tar.exe";
  const result = spawnSync(tarBin, ["-a", "-c", "-f", outFile, "-C", stageRoot, "velocity-builder"], {
    stdio: "inherit",
  });
  if (result.error) {
    console.error("No se encontro tar.exe (Windows 10+ lo incluye).");
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
} else {
  const result = spawnSync("zip", ["-r", "-q", outFile, "velocity-builder"], {
    cwd: stageRoot,
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

rmSync(stageRoot, { recursive: true, force: true });

// Verifica que el ZIP sea portable (siempre "/") y contenga lo esencial.
const zipBytes = readFileSync(outFile);
const zipText = zipBytes.toString("latin1");
if (zipText.includes("velocity-builder\\")) {
  console.error("El ZIP contiene separadores \\ y no es instalable en Linux.");
  process.exit(1);
}
const entriesToCheck = [
  "velocity-builder/velocity-builder.php",
  "velocity-builder/uninstall.php",
  "velocity-builder/includes/render/widgets.php",
  "velocity-builder/dist-wp/velocity-builder.js",
  "velocity-builder/dist-wp/velocity-builder.css",
];
for (const entry of entriesToCheck) {
  if (!zipText.includes(entry)) {
    console.error(`El ZIP no contiene ${entry}.`);
    process.exit(1);
  }
}

// Nunca distribuir desarrollo, agentes, tests, documentacion interna ni
// credenciales. Se comprueba sobre el nombre de cada entrada del ZIP.
const forbidden = [
  "velocity-builder/agents/",
  "velocity-builder/tests/",
  "velocity-builder/docs/",
  "velocity-builder/.github/",
  "velocity-builder/scripts/",
  "velocity-builder/node_modules/",
  "velocity-builder/vendor/",
  "velocity-builder/.git",
  "velocity-builder/.distignore",
  "velocity-builder/.env",
  "velocity-builder/.wp-env.json",
  "velocity-builder/composer.json",
  "velocity-builder/composer.lock",
  "velocity-builder/package.json",
  "velocity-builder/package-lock.json",
  "velocity-builder/phpcs.xml",
  "velocity-builder/phpstan.neon",
  "velocity-builder/CHECKLIST-",
  "velocity-builder/DOCUMENTACION",
  "velocity-builder/CHANGELOG",
];
for (const entry of forbidden) {
  if (zipText.includes(entry)) {
    console.error(`El ZIP contiene un archivo no distribuible: ${entry}`);
    process.exit(1);
  }
}

const size = statSync(outFile).size;
if (size > MAX_ZIP_BYTES) {
  console.error(
    `El ZIP pesa ${(size / 1024 / 1024).toFixed(2)} MB y supera el maximo de ${(
      MAX_ZIP_BYTES / 1024 / 1024
    ).toFixed(0)} MB. Revisa que dist-wp/ no incluya source maps ni artefactos de desarrollo.`,
  );
  process.exit(1);
}

console.log(`uninstall.php presente y no vacio (${statSync(join(root, "uninstall.php")).size} bytes).`);
console.log(`Exclusiones .distignore aplicadas (${distignore.length} reglas, ${skipped.length} rutas omitidas).`);
if (skipped.length) {
  for (const path of skipped.slice(0, 10)) console.log(`  omitido: ${path}`);
}
console.log(`ZIP generado: ${outFile} (${(size / 1024).toFixed(1)} KB)`);
