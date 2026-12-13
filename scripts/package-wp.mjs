#!/usr/bin/env node
/**
 * Genera el ZIP instalable de WordPress sin mantener una copia del plugin en
 * el repositorio. El staging vive en .build/ y el paquete en dist-plugin/.
 *
 * Uso: npm run package:wp
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stageRoot = join(root, ".build", "plugin");
const pluginDir = join(stageRoot, "velocity-builder");
const outDir = join(root, "dist-plugin");
const outFile = join(outDir, "velocity-builder.zip");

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

const required = ["velocity-builder.php", "uninstall.php", "includes", "dist-wp/velocity-builder.js", "dist-wp/velocity-builder.css"];
for (const entry of required) {
  if (!existsSync(join(root, entry))) {
    console.error(`Falta ${entry}. Ejecuta "npm run build:wp" antes de empaquetar.`);
    process.exit(1);
  }
}

rmSync(stageRoot, { recursive: true, force: true });
mkdirSync(pluginDir, { recursive: true });
for (const entry of entries) {
  const from = join(root, entry);
  if (!existsSync(from)) {
    console.error(`Falta ${entry}.`);
    process.exit(1);
  }
  cpSync(from, join(pluginDir, entry), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
rmSync(outFile, { force: true });

if (process.platform === "win32") {
  // Compress-Archive y ZipFile (PowerShell 5.1) escriben separadores "\" y
  // rompen la instalacion en Linux. bsdtar (tar.exe) genera "/" correctamente.
  // Ruta absoluta: desde Git Bash "tar.exe" resuelve al GNU tar de Git, que
  // no crea ZIP e interpreta "C:" como host remoto.
  const systemTar = join(process.env.SystemRoot || "C:\Windows", "System32", "tar.exe");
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
  "velocity-builder/CHECKLIST-",
  "velocity-builder/node_modules/",
  "velocity-builder/vendor/",
  "velocity-builder/.env",
  "velocity-builder/composer.json",
  "velocity-builder/phpcs.xml",
  "velocity-builder/phpstan.neon",
];
for (const entry of forbidden) {
  if (zipText.includes(entry)) {
    console.error(`El ZIP contiene un archivo no distribuible: ${entry}`);
    process.exit(1);
  }
}

const size = statSync(outFile).size;
console.log(`ZIP generado: ${outFile} (${(size / 1024).toFixed(1)} KB)`);
