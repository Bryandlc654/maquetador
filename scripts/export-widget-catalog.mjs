#!/usr/bin/env node
/**
 * Genera assets/widget-catalog.json desde el registro real del editor.
 *
 * Bundlea un entry temporal con esbuild (dependencia de Vite), ejecuta
 * initWidgetRegistry({ woocommerce: true }) y serializa los widgets en orden
 * estable. No modifica src/ ni deja el entry temporal en el repositorio.
 *
 * schemaVersion 2 añade contentSchema (JSON Schema inferido de defaultContent),
 * controlHints (control/tipo/enum/min/max/format por clave), requires y
 * mantiene defaultContent/structural para get-widget-schema.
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

// woocommerce: true mantiene los widgets Woo en el catálogo. Si la versión
// actual del registro aún no acepta opciones, el argumento es ignorado.
initWidgetRegistry({ woocommerce: true });

const structural = new Set(["section", "container", "template", "carousel"]);
const widgets = ComponentRegistry.getAll()
  .map((widget) => ({
    type: String(widget.type),
    name: widget.name || String(widget.type),
    label: widget.label || widget.name || String(widget.type),
    description: widget.desc || "",
    group: widget.group || "General",
    requires: widget.requires || (widget.group === "WooCommerce" ? "woocommerce" : ""),
    defaultContent: widget.defaultContent || {},
    structural: structural.has(String(widget.type)),
  }))
  .sort((a, b) => a.type.localeCompare(b.type));

process.stdout.write(JSON.stringify(widgets));
`;

const EMPTY_CONTENT_SCHEMA = {
  type: "object",
  properties: {},
  additionalProperties: true,
};

const STRING_ENUMS = {
  orientation: ["horizontal", "vertical"],
  postType: ["page", "post"],
  orderBy: ["menu_order", "title"],
};

const HEADING_LEVEL_ENUM = ["h1", "h2", "h3", "h4", "h5", "h6"];
const TOC_LEVEL_ENUM = [1, 2, 3];

/** Controles reales del editor que se pueden inferir de defaultContent. */
const CONTROL_ENUMS = {
  orientation: ["horizontal", "vertical"],
  postType: ["page", "post"],
  orderBy: ["menu_order", "title"],
};

const TOGGLE_KEYS = new Set(["autoplay", "showDots", "showPosts", "linkHome", "showDividers"]);

function isHexColor(value) {
  return typeof value === "string" && /^#?[0-9a-fA-F]{6}$/.test(value.trim());
}

function inferControlHint(key, value, widgetType = "") {
  if (Array.isArray(value)) {
    const items = value.filter((item) => item !== undefined && item !== null);
    const itemTypes = Array.from(new Set(items.map(jsonType)));
    const hint = { control: "repeater", type: "array" };

    if (itemTypes.length === 1) {
      hint.itemType = itemTypes[0];
    }

    const objects = items.filter((item) => item && "object" === typeof item && !Array.isArray(item));
    const keys = new Set();
    objects.forEach((object) => Object.keys(object).forEach((itemKey) => keys.add(itemKey)));

    const itemProperties = {};
    Array.from(keys)
      .sort()
      .forEach((itemKey) => {
        const values = objects
          .map((object) => object[itemKey])
          .filter((itemValue) => itemValue !== undefined);
        const itemHint = inferControlHint(itemKey, values[0], widgetType);
        if (itemHint) {
          itemProperties[itemKey] = itemHint;
        }
      });
    if (Object.keys(itemProperties).length > 0) {
      hint.itemProperties = itemProperties;
    }

    return hint;
  }

  const type = jsonType(value);

  if ("boolean" === type) {
    return { control: "toggle", type: "boolean", responsive: false };
  }

  if ("number" === type) {
    if ("height" === key && "soundcloud" === widgetType) {
      return { control: "select", type: "integer", enum: [166, 300, 450], responsive: false };
    }
    if ("level" === key) {
      return { control: "number", type: "number", enum: TOC_LEVEL_ENUM.slice(), minimum: 1, maximum: 3, responsive: false };
    }
    if ("depth" === key) {
      return { control: "number", type: "integer", minimum: 0, maximum: 10, responsive: false };
    }
    if ("activeStep" === key) {
      return { control: "number", type: "integer", minimum: 1, responsive: false };
    }
    return { control: "number", type: "number", responsive: false };
  }

  if ("null" === type) {
    return { control: "text", type: "null", responsive: false };
  }

  if ("string" !== type) {
    return null;
  }

  if (Object.prototype.hasOwnProperty.call(CONTROL_ENUMS, key)) {
    return { control: "select", type: "string", enum: CONTROL_ENUMS[key].slice(), responsive: false };
  }

  if ("level" === key) {
    const enumValues = "site_title" === widgetType ? ["h1", "h2", "h3"] : HEADING_LEVEL_ENUM.slice();
    return { control: "select", type: "string", enum: enumValues, responsive: false };
  }

  if ("height" === key && "soundcloud" === widgetType) {
    return { control: "select", type: "integer", enum: [166, 300, 450], responsive: false };
  }

  if ("color" === key || /(color|background)/i.test(key)) {
    const hint = {
      control: "color",
      type: "string",
      pattern: "^#?[0-9a-fA-F]{6}$",
      responsive: false,
    };
    if (isHexColor(value)) {
      hint.format = "hex-color";
    }
    return hint;
  }

  if ("imageAlt" === key) {
    return { control: "text", type: "string", responsive: false };
  }

  if (/image/i.test(key)) {
    const hint = { control: "image", type: "string", responsive: false };
    if (typeof value === "string" && value !== "") {
      hint.format = isHttpUrl(value) ? "uri" : "uri-reference";
    }
    return hint;
  }

  if (/(url|link)/i.test(key)) {
    const hint = { control: "url", type: "string", responsive: false };
    if (typeof value === "string" && value !== "") {
      hint.format = isHttpUrl(value) ? "uri" : "uri-reference";
    }
    return hint;
  }

  if (TOGGLE_KEYS.has(key)) {
    return { control: "toggle", type: "boolean", responsive: false };
  }

  return { control: "text", type: "string", responsive: false };
}

function inferControlHints(defaultContent, widgetType) {
  if (!defaultContent || "object" !== typeof defaultContent || Array.isArray(defaultContent)) {
    return {};
  }
  const hints = {};
  Object.keys(defaultContent)
    .sort()
    .forEach((key) => {
      const hint = inferControlHint(key, defaultContent[key], widgetType);
      if (hint) {
        hints[key] = hint;
      }
    });
  return hints;
}

function jsonType(value) {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  return typeof value === "object" ? "object" : typeof value;
}

function isHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\//i.test(value);
}

function isUriReference(value) {
  return typeof value === "string" && /^(#|\/|mailto:|tel:)/i.test(value);
}

function inferStringSchema(values, key) {
  const schema = { type: "string" };
  const strings = values.filter((value) => typeof value === "string" && value !== "");

  if (Object.prototype.hasOwnProperty.call(STRING_ENUMS, key)) {
    schema.enum = STRING_ENUMS[key].slice();
  } else if ("level" === key && strings.length > 0 && strings.every((value) => /^h[1-6]$/i.test(value))) {
    schema.enum = HEADING_LEVEL_ENUM.slice();
  }

  if (strings.length > 0 && /(url|link|image)/i.test(key)) {
    if (strings.every(isHttpUrl)) {
      schema.format = "uri";
    } else if (strings.every((value) => isHttpUrl(value) || isUriReference(value))) {
      schema.format = "uri-reference";
    }
  }

  return schema;
}

function inferSchema(values, key = "") {
  const defined = values.filter((value) => value !== undefined);
  if (defined.length === 0) {
    return {};
  }

  const nonNull = defined.filter((value) => value !== null);
  if (nonNull.length === 0) {
    return { type: "null" };
  }

  const types = Array.from(new Set(nonNull.map(jsonType)));
  if (types.length > 1) {
    // Contenido mixto: no imponemos un tipo que pueda romper contenido valido.
    return {};
  }

  const type = types[0];
  if ("string" === type) {
    return inferStringSchema(nonNull, key);
  }
  if ("number" === type) {
    if ("level" === key && nonNull.every((value) => TOC_LEVEL_ENUM.includes(value))) {
      return { type: "number", enum: TOC_LEVEL_ENUM.slice() };
    }
    return { type: "number" };
  }
  if ("boolean" === type) {
    return { type: "boolean" };
  }
  if ("null" === type) {
    return { type: "null" };
  }

  if ("array" === type) {
    const items = nonNull.flatMap((value) => (Array.isArray(value) ? value : []));
    const itemSchema = inferSchema(items, key);
    return Object.keys(itemSchema).length > 0 ? { type: "array", items: itemSchema } : { type: "array" };
  }

  if ("object" === type) {
    const objects = nonNull.filter((value) => value && "object" === typeof value && !Array.isArray(value));
    const keys = new Set();
    objects.forEach((object) => Object.keys(object).forEach((childKey) => keys.add(childKey)));

    const properties = {};
    Array.from(keys)
      .sort()
      .forEach((childKey) => {
        properties[childKey] = inferSchema(
          objects.map((object) => object[childKey]).filter((value) => value !== undefined),
          childKey
        );
      });

    return {
      type: "object",
      properties,
      additionalProperties: true,
    };
  }

  return {};
}

function inferContentSchema(defaultContent) {
  if (!defaultContent || "object" !== typeof defaultContent || Array.isArray(defaultContent)) {
    return { ...EMPTY_CONTENT_SCHEMA };
  }
  if (Object.keys(defaultContent).length === 0) {
    return { ...EMPTY_CONTENT_SCHEMA };
  }
  const schema = inferSchema([defaultContent]);
  return schema && "object" === schema.type ? schema : { ...EMPTY_CONTENT_SCHEMA };
}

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
  const registered = JSON.parse(raw);
  if (!Array.isArray(registered) || registered.length === 0) {
    throw new Error("El registro no devolvio widgets.");
  }

  const widgets = registered
    .map((widget) => {
      const defaultContent = widget.defaultContent && "object" === typeof widget.defaultContent ? widget.defaultContent : {};
      return {
        schemaVersion: 2,
        type: widget.type,
        name: widget.name,
        label: widget.label,
        description: widget.description,
        group: widget.group,
        requires: widget.requires || "",
        defaultContent,
        contentSchema: inferContentSchema(defaultContent),
        controlHints: inferControlHints(defaultContent, widget.type),
        structural: Boolean(widget.structural),
      };
    })
    .sort((a, b) => a.type.localeCompare(b.type));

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
