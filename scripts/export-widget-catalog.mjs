#!/usr/bin/env node
/**
 * Genera assets/widget-catalog.json desde el registro real del editor.
 *
 * Bundlea un entry temporal con esbuild (dependencia de Vite), ejecuta
 * initWidgetRegistry() y serializa los widgets en orden estable. No modifica
 * src/ ni deja el entry temporal en el repositorio.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmpRoot = fs.mkdtempSync(path.join(root, ".widget-catalog-"));
const entry = path.join(tmpRoot, "entry.ts");
const bundle = path.join(tmpRoot, "bundle.cjs");
const output = path.join(root, "assets", "widget-catalog.json");
const checkOnly = process.argv.includes("--check");

const entrySource = `
import { initWidgetRegistry } from "../src/utils/initWidgets";
import { ComponentRegistry } from "../src/core/registry/ComponentRegistry";

initWidgetRegistry();

const structural = new Set(["section", "container", "template", "carousel"]);
const widgets = ComponentRegistry.getAll()
  .map((widget) => ({
    schemaVersion: 1,
    type: String(widget.type),
    name: widget.name || String(widget.type),
    label: widget.label || widget.name || String(widget.type),
    description: widget.desc || "",
    group: widget.group || "General",
    requires: widget.requires || "",
    defaultContent: widget.defaultContent || {},
    structural: structural.has(String(widget.type)),
  }))
  .sort((a, b) => a.type.localeCompare(b.type));

process.stdout.write(JSON.stringify(widgets));
`;

fs.mkdirSync(tmpRoot, { recursive: true });
fs.mkdirSync(path.dirname(output), { recursive: true });

try {
  fs.writeFileSync(entry, entrySource, "utf8");
  await build({
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: bundle,
    external: ["react", "react-dom"],
    logLevel: "silent",
  });

  const raw = execFileSync(process.execPath, [bundle], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  const widgets = JSON.parse(raw);
  if (!Array.isArray(widgets) || widgets.length === 0) {
    throw new Error("El registro no devolvio widgets.");
  }

  const next = JSON.stringify(widgets, null, 2) + "\n";
  if (checkOnly) {
    const current = fs.existsSync(output) ? fs.readFileSync(output, "utf8") : "";
    if (current !== next) {
      console.error("assets/widget-catalog.json está desactualizado. Ejecuta: npm run catalog:widgets");
      process.exitCode = 1;
    } else {
      console.log(`assets/widget-catalog.json: ${widgets.length} widgets (OK)`);
    }
  } else {
    fs.writeFileSync(output, next, "utf8");
    console.log(`assets/widget-catalog.json: ${widgets.length} widgets`);
  }
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
