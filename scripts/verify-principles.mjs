#!/usr/bin/env node
/**
 * Guardrails for the non-negotiable Velocity principles.
 *
 * Run: npm run verify:principles
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const phpPath = path.join(root, "velocity-builder.php");

/**
 * El plugin esta dividido en modulos bajo includes/. Las comprobaciones
 * estaticas deben leer el bootstrap y todos los modulos como una sola fuente.
 */
function readPhpSource() {
  const files = [phpPath];
  const includesDir = path.join(root, "includes");
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".php")) files.push(full);
    }
  };
  walk(includesDir);
  return files.map((file) => fs.readFileSync(file, "utf8")).join("\n");
}

const php = readPhpSource();

const results = [];
function check(name, fn) {
  try {
    const detail = fn();
    if (detail === false) {
      results.push({ name, ok: false, detail: "incumplido" });
      return;
    }
    results.push({ name, ok: true, detail: typeof detail === "string" ? detail : "OK" });
  } catch (error) {
    results.push({ name, ok: false, detail: error.message });
  }
}

/**
 * Algunos componentes grandes se dividieron en modulos. Las comprobaciones
 * leen el archivo principal junto con los modulos extraidos de el.
 */
const SPLIT_MODULES = {
  "src/components/Sidebar.tsx": ["src/components/sidebar"],
  "src/components/Canvas.tsx": ["src/components/canvas", "src/components/canvas/renderers"],
  "src/App.tsx": [
    "src/utils/elementTree.ts",
    "src/utils/htmlToVelocity.ts",
    "src/utils/editorUrl.ts",
    "src/hooks/editor",
    "src/components/editor",
  ],
};
function readSourceGroup(rel) {
  const parts = [fs.readFileSync(path.join(root, rel), "utf8")];
  for (const extra of SPLIT_MODULES[rel] || []) {
    const abs = path.join(root, extra);
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
      for (const f of fs.readdirSync(abs).sort()) if (/\.tsx?$/.test(f)) parts.push(fs.readFileSync(path.join(abs, f), "utf8"));
    } else if (fs.existsSync(abs)) {
      parts.push(fs.readFileSync(abs, "utf8"));
    }
  }
  return parts.join("\n");
}

function functionBody(source, name) {
  const re = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\}`);
  const match = source.match(re);
  return match ? match[1] : "";
}

function addActionMap(source) {
  const map = new Map();
  const re = /add_action\(\s*'wp_ajax(?:_nopriv)?_([^']+)'\s*,\s*'([^']+)'/g;
  for (const match of source.matchAll(re)) {
    if (!map.has(match[2])) map.set(match[2], []);
    map.get(match[2]).push(match[1]);
  }
  return map;
}

function enumValues(source) {
  const map = new Map();
  const re = /(\w+)\s*=\s*"([^"]+)"/g;
  for (const match of source.matchAll(re)) map.set(match[1], match[2]);
  return map;
}

const enumMap = enumValues(fs.readFileSync(path.join(root, "src/types.ts"), "utf8"));
const jsWidgetFiles = [
  path.join(root, "src/utils/initWidgets.ts"),
  ...fs.readdirSync(path.join(root, "src/components/widgets"))
    .filter((file) => file.endsWith(".tsx") || file.endsWith(".ts"))
    .map((file) => path.join(root, "src/components/widgets", file)),
];
const jsWidgetTypes = new Set();
for (const file of jsWidgetFiles) {
  const source = fs.readFileSync(file, "utf8");
  for (const match of source.matchAll(/type:\s*ElementType\.([A-Z0-9_]+)/g)) {
    jsWidgetTypes.add(enumMap.get(match[1]) || match[1]);
  }
}
const phpWidgetTypes = new Set(
  [...php.matchAll(/velocita_register_widget\(\s*'([^']+)'/g)].map((match) => match[1]),
);

// ---------------------------------------------------------------------------
check("1.1 El bundle React del editor no se carga en el frontend", () => {
  const enqueues = (php.match(/wp_enqueue_script\([\s\S]{0,240}?dist-wp\/velocity-builder\.js/g) || []).length;
  if (enqueues !== 1) {
    throw new Error(`el bundle del editor se enqueuea ${enqueues} veces; solo debe hacerlo en admin`);
  }
  const publicAssets = functionBody(php, "velocita_builder_enqueue_public_assets");
  if (publicAssets.includes("velocity-builder.js")) {
    throw new Error("velocita_builder_enqueue_public_assets enqueuea el bundle del editor");
  }
  return "solo admin";
});

check("1.2 Los scripts frontend nuevos son condicionales", () => {
  const rules = [
    ["velocita_builder_form_script", "context_has_widget( 'form' )"],
    ["velocita_builder_loop_script", "context_has_loop_features()"],
    ["velocita_builder_mini_cart_script", "context_has_widget( 'wc_mini_cart' )"],
    ["velocita_builder_motion_script", "context_has_motion()"],
    ["velocita_builder_motion_effects_script", "context_has_viewport_animation()"],
  ];
  const missing = [];
  for (const [fn, token] of rules) {
    const body = functionBody(php, fn);
    if (!body) missing.push(`${fn}: no encontrada`);
    else if (!body.includes(token)) missing.push(`${fn}: falta ${token}`);
  }
  if (missing.length) throw new Error(missing.join("; "));
  return `${rules.length} scripts condicionados`;
});

check("1.3 La interactividad no usa React en frontend", () => {
  const publicAssets = functionBody(php, "velocita_builder_enqueue_public_assets");
  if (/velocity-builder\.(js|css|jsx|tsx)/.test(publicAssets)) {
    throw new Error("assets del editor detectados en enqueue público");
  }
  const frontendHooks = php.match(/add_action\(\s*'wp_enqueue_scripts'[\s\S]{0,120}/g) || [];
  if (!frontendHooks.length) throw new Error("no se encontraron hooks frontend");
  return "sin bundle React";
});

check("2. El CSS base se emite también en Theme Builder", () => {
  if (!functionBody(php, "velocita_builder_add_base_inline_css")) {
    throw new Error("falta velocita_builder_add_base_inline_css");
  }
  if (!php.includes("velocita_builder_add_base_inline_css()")) {
    throw new Error("la capa base no se invoca");
  }
  const override = functionBody(php, "velocita_builder_override_template");
  const setup = functionBody(php, "velocita_builder_setup_template_globals");
  if (!override.includes("add_base_inline_css") && !setup.includes("add_base_inline_css")) {
    throw new Error("Theme Builder no enqueuea la capa base");
  }
  return "base + Theme Builder";
});

check("3. Las CSS variables son opt-in (sin duplicar propiedades)", () => {
  const marker = /apply_filters\(\s*'velocita_emit_css_variables'\s*,\s*false/.test(php);
  if (!marker) throw new Error("las variables CSS no están desactivadas por defecto");
  return "off por defecto";
});

check("4. El CSS por página se cachea y versiona con filemtime", () => {
  const body = functionBody(php, "velocita_builder_enqueue_public_assets");
  if (!body.includes("_velocita_css_path")) throw new Error("no lee _velocita_css_path");
  if (!body.includes("filemtime")) throw new Error("no usa filemtime");
  if (!functionBody(php, "velocita_builder_save_css_file")) throw new Error("falta save_css_file");
  return "cache por página";
});

check("5.1 Todos los handlers AJAX validan nonce", () => {
  const handlers = addActionMap(php);
  const nonceExempt = new Set(["velocita_builder_refresh_nonce"]);
  const missing = [];
  for (const [fn, actions] of handlers) {
    const body = functionBody(php, fn);
    if (!body) {
      missing.push(`${fn}: no encontrada`);
      continue;
    }
    if (nonceExempt.has(fn)) {
      // Endpoint publico para recuperar un nonce caducado en paginas
      // cacheadas: no puede exigir el nonce que viene a renovar, pero si
      // limita por IP.
      if (!/velocita_builder_client_ip\s*\(|get_transient\s*\(/.test(body)) {
        missing.push(`${fn} (${actions.join(",")}): exento de nonce sin rate limit`);
      }
      continue;
    }
    if (!/check_ajax_referer\s*\(/.test(body) && !/wp_verify_nonce\s*\(/.test(body)) {
      missing.push(`${fn} (${actions.join(",")}): sin nonce`);
    }
  }
  if (missing.length) throw new Error(missing.join("; "));
  return `${handlers.size} handlers`;
});

check("5.2 Todos los handlers AJAX validan capability (salvo públicos)", () => {
  const publicHandlers = new Set([
    "velocita_builder_submit_form",
    "velocita_builder_ajax_load_more_posts",
    "velocita_builder_refresh_nonce",
  ]);
  const handlers = addActionMap(php);
  const missing = [];
  for (const [fn, actions] of handlers) {
    if (publicHandlers.has(fn)) continue;
    const body = functionBody(php, fn);
    if (!body) continue;
    if (!/current_user_can\s*\(|velocita_builder_user_can\s*\(/.test(body)) {
      missing.push(`${fn} (${actions.join(",")}): sin capability`);
    }
  }
  if (missing.length) throw new Error(missing.join("; "));
  return `${handlers.size - publicHandlers.size} handlers privados`;
});

check("5.3 Load More (público) exige nonce", () => {
  const body = functionBody(php, "velocita_builder_ajax_load_more_posts");
  if (!body.includes("check_ajax_referer( 'velocita_load_more'")) {
    throw new Error("falta check_ajax_referer en load more");
  }
  if (!php.includes("wp_create_nonce( 'velocita_load_more' )")) {
    throw new Error("el botón no genera el nonce");
  }
  return "nonce de load more";
});

check("6. Endpoints sensibles sanitizan y filtran datos", () => {
  const conditions = functionBody(php, "velocita_builder_ajax_save_layout_conditions");
  if (!conditions.includes("sanitize_text_field") || !conditions.includes("wp_json_encode")) {
    throw new Error("condiciones sin sanitizar");
  }
  const popup = functionBody(php, "velocita_builder_ajax_save_popup_triggers");
  if (!popup.includes("velocita_builder_sanitize_popup_config") || !popup.includes("wp_json_encode")) {
    throw new Error("popup triggers sin sanitizar");
  }
  const template = functionBody(php, "velocita_builder_ajax_save_template");
  if (!template.includes("velocita_before_save_elements") || !template.includes("wp_json_encode")) {
    throw new Error("plantilla guardada sin filtrar");
  }
  const revision = functionBody(php, "velocita_builder_ajax_restore_revision");
  if (!revision.includes("wp_get_post_revision") || !revision.includes("post_parent")) {
    throw new Error("restore revision no valida la pertenencia");
  }
  const delTemplate = functionBody(php, "velocita_builder_ajax_delete_template");
  if (!delTemplate.includes("get_post_type") || !delTemplate.includes("velocita_template")) {
    throw new Error("delete_template no valida el post type");
  }
  return "condiciones, popup, plantillas y revisiones";
});

check("7. Los CPT de plantillas/globales están registrados", () => {
  if (!php.includes("register_post_type( 'velocita_template'")) {
    throw new Error("velocita_template no está registrado");
  }
  if (!php.includes("register_post_type( 'velocita_global'")) {
    throw new Error("velocita_global no está registrado");
  }
  return "CPT registrados";
});

check("8. Paridad de widgets editor ↔ PHP", () => {
  const jsOnly = [...jsWidgetTypes].filter((type) => !phpWidgetTypes.has(type)).sort();
  const phpOnly = [...phpWidgetTypes].filter((type) => !jsWidgetTypes.has(type)).sort();
  if (jsOnly.length || phpOnly.length) {
    throw new Error(
      `solo editor: [${jsOnly.join(", ")}]; solo PHP: [${phpOnly.join(", ")}]`,
    );
  }
  return `${jsWidgetTypes.size} widgets en ambos lados`;
});

check("9. Los scripts del editor y del frontend siguen usando hooks de WordPress", () => {
  if (!php.includes("add_action( 'admin_enqueue_scripts'")) {
    throw new Error("falta admin_enqueue_scripts");
  }
  if (!php.includes("add_action( 'wp_enqueue_scripts'")) {
    throw new Error("falta wp_enqueue_scripts");
  }
  if (!php.includes("add_filter( 'template_include'")) {
    throw new Error("falta template_include");
  }
  return "hooks admin/frontend/template";
});

check("10. Responsive, undo/redo y revisiones siguen conectados", () => {
  const canvas = readSourceGroup("src/components/Canvas.tsx");
  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  const history = fs.readFileSync(path.join(root, "src/store/historyStore.ts"), "utf8");
  if (!canvas.includes("responsiveOverrides")) throw new Error("Canvas no aplica overrides responsive");
  if (!sidebar.includes("device !== \"desktop\"")) throw new Error("Sidebar no guarda overrides por dispositivo");
  if (!history.includes("captureRedo")) throw new Error("historyStore no soporta redo");
  // La instantanea se toma DESPUES de guardar el meta (en post_updated aun es
  // el anterior) y con update_metadata (update_post_meta redirige al padre).
  if (php.includes("add_action( 'post_updated', 'velocita_builder_save_revision'")) {
    throw new Error("revisiones enganchadas a post_updated (guardan el estado anterior)");
  }
  if (!functionBody(php, "velocita_builder_ajax_save_page").includes("velocita_builder_save_revision( $post_id )")) {
    throw new Error("no se guardan revisiones desde el editor");
  }
  if (!functionBody(php, "velocita_builder_save_revision").includes("update_metadata( 'post', $revision_id")) {
    throw new Error("la revision no usa update_metadata (se escribiria en el post padre)");
  }
  if (!php.includes("add_action( 'wp_restore_post_revision'")) {
    throw new Error("no se restauran revisiones");
  }
  return "responsive + undo/redo + revisiones";
});

check("11. El flujo WordPress (row action / save / autosave) sigue intacto", () => {
  if (!php.includes("velocita_post_id=")) throw new Error("row action sin velocita_post_id");
  if (!php.includes("wp_ajax_velocita_save_page")) throw new Error("falta save_page");
  if (!php.includes("wp_ajax_velocita_autosave")) throw new Error("falta autosave");
  if (!php.includes("register_rest_route( 'velocita/v1'")) throw new Error("falta REST de autosave");
  if (!php.includes("update_post_meta( $post_id, '_velocita_elements_json'")) {
    throw new Error("no se persiste el JSON de elementos");
  }
  return "row action + save + autosave + REST";
});

check("12. PHP lint", () => {
  const probe = spawnSync("php", ["-v"], { encoding: "utf8" });
  if (probe.error || probe.status !== 0) {
    return "php no disponible, omitido";
  }
  const phpFiles = [phpPath];
  const includesDir = path.join(root, "includes");
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".php")) phpFiles.push(full);
    }
  };
  walk(includesDir);
  for (const file of phpFiles) {
    const lint = spawnSync("php", ["-l", file], { encoding: "utf8" });
    if (lint.status !== 0) {
      throw new Error((lint.stdout || "") + (lint.stderr || ""));
    }
  }
  return `${phpFiles.length} archivos PHP sin errores de sintaxis`;
});

check("13. P0-01 Page Settings está conectado", () => {
  const required = [
    "_velocita_page_layout",
    "_velocita_hide_title",
    "_wp_page_template",
    "set_post_thumbnail",
    "page_templates",
    "velocita_builder_get_page_templates",
    "velocita_builder_page_settings_body_class",
    "velocita_builder_hide_page_title",
    "template-velocity-page-full.php",
    "page_layout",
    "hide_title",
    "page_template",
    "featured_image_id",
  ];
  const missing = required.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan: ${missing.join(", ")}`);
  if (!fs.existsSync(path.join(root, "template-velocity-page-full.php"))) {
    throw new Error("no existe template-velocity-page-full.php");
  }
  const modal = path.join(root, "src/components/PageSettingsModal.tsx");
  if (!fs.existsSync(modal)) throw new Error("no existe PageSettingsModal.tsx");
  const app = readSourceGroup("src/App.tsx");
  if (!app.includes("PageSettingsModal")) throw new Error("App no monta PageSettingsModal");
  if (!app.includes('formData.append("page_layout"')) throw new Error("save no envía page_layout");
  return "modelo + UI + save + frontend";
});

check("14. P0-02 Gestión de páginas está conectado", () => {
  const required = [
    "velocita_list_pages",
    "velocita_duplicate_page",
    "velocita_builder_get_saved_pages_data",
    "velocita_builder_get_page_data",
    "wp_ajax_velocita_duplicate_page",
  ];
  const missing = required.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan: ${missing.join(", ")}`);
  if (!php.includes("velocita_builder_delete_css_file( $post_id, false )")) {
    throw new Error("la papelera elimina el JSON de elementos");
  }
  const modal = path.join(root, "src/components/PageManagerModal.tsx");
  if (!fs.existsSync(modal)) throw new Error("no existe PageManagerModal.tsx");
  const app = readSourceGroup("src/App.tsx");
  const store = fs.readFileSync(path.join(root, "src/context/AppContext.tsx"), "utf8");
  if (!app.includes("PageManagerModal")) throw new Error("App no monta PageManagerModal");
  if (!app.includes("handleSelectPage") || !app.includes("handleCreatePage")) {
    throw new Error("faltan handlers de paginas");
  }
  if (!store.includes("case \"ADD_PAGE\"") || !store.includes("case \"DELETE_PAGE\"")) {
    throw new Error("pagesDispatch no carga el canvas al crear/borrar");
  }
  return "listado + crear + seleccionar + duplicar + papelera";
});

check("15. P0-03 Design System está conectado", () => {
  const requiredPhp = [
    "velocita_builder_get_design_system",
    "velocita_builder_design_system_css",
    "velocita_builder_sanitize_design_system",
    "velocita_save_design_system",
    "--velocita-font-body",
    "--velocita-content-width",
    "velocita_builder_add_base_inline_css",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);
  const baseBody = functionBody(php, "velocita_builder_add_base_inline_css");
  if (!baseBody.includes("velocita_builder_design_system_css()")) {
    throw new Error("la capa base no emite el Design System");
  }
  const designCss = functionBody(php, "velocita_builder_design_system_css");
  if (!designCss.includes(":root{") || !designCss.includes("var(--velocita-body-color)")) {
    throw new Error("el CSS del Design System está incompleto");
  }
  const themeStore = fs.readFileSync(path.join(root, "src/store/themeStore.ts"), "utf8");
  const panel = fs.readFileSync(path.join(root, "src/components/inspector/GlobalDesignPanel.tsx"), "utf8");
  const app = readSourceGroup("src/App.tsx");
  for (const token of ["themeVariablesCSS", "themeStyleCSS", "saveDesignSystemNow"]) {
    if (!themeStore.includes(token)) throw new Error(`themeStore sin ${token}`);
  }
  if (!panel.includes("useThemeStore") || !panel.includes("updateSite")) {
    throw new Error("GlobalDesignPanel no usa el store");
  }
  if (!app.includes("velocita-canvas-scope") || !app.includes("themeStyleCSS")) {
    throw new Error("el editor no aplica el Theme Style");
  }
  return "tokens + theme style + site settings + editor + CSS";
});

check("16. P0-04 Clases globales están conectadas", () => {
  const requiredPhp = [
    "velocita_builder_get_global_classes",
    "velocita_builder_global_classes_css",
    "velocita_builder_sanitize_global_classes",
    "velocita_builder_filtered_element_style",
    "velocita_builder_class_controlled_keys",
    "velocita_builder_regenerate_all_css",
    "velocita_save_global_classes",
    "vb-class-",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const baseBody = functionBody(php, "velocita_builder_add_base_inline_css");
  if (!baseBody.includes("velocita_builder_global_classes_css()")) {
    throw new Error("la capa base no emite las clases globales una sola vez");
  }
  const cssBody = functionBody(php, "velocita_builder_global_classes_css");
  if (!cssBody.includes(":hover") || !cssBody.includes("class_css_rules")) {
    throw new Error("el CSS de clases no emite estados normal/hover/active");
  }
  const filterBody = functionBody(php, "velocita_builder_filtered_element_style");
  if (!filterBody.includes("localOverrides")) {
    throw new Error("el filtrado de clases no respeta las sobrescrituras locales");
  }
  const rendererBody = functionBody(php, "velocita_builder_render_element");
  if (!rendererBody.includes("vb-class-")) {
    throw new Error("el renderer no aplica las clases al HTML");
  }

  const storePath = path.join(root, "src/store/classesStore.ts");
  if (!fs.existsSync(storePath)) throw new Error("no existe classesStore.ts");
  const store = fs.readFileSync(storePath, "utf8");
  for (const token of [
    "createClass",
    "renameClass",
    "duplicateClass",
    "deleteClass",
    "moveClass",
    "saveGlobalClassesNow",
    "globalClassesCSS",
    "localClassCSS",
  ]) {
    if (!store.includes(token)) throw new Error(`classesStore sin ${token}`);
  }

  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["GlobalClass", "LocalClass", "classes?: string[]", "localOverrides"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const manager = path.join(root, "src/components/ClassManagerModal.tsx");
  if (!fs.existsSync(manager)) throw new Error("no existe ClassManagerModal.tsx");
  const managerSource = fs.readFileSync(manager, "utf8");
  for (const token of ["Subir prioridad", "Duplicar", "Eliminar", "ClassStyleEditor"]) {
    if (!managerSource.includes(token)) throw new Error(`ClassManagerModal sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  if (!sidebar.includes("Clases globales") || !sidebar.includes("elementClassIds")) {
    throw new Error("el inspector no permite asignar clases");
  }
  if (!sidebar.includes("Clase local") || !sidebar.includes("mergeLocalOverrides")) {
    throw new Error("el inspector no soporta clase local / prioridad");
  }

  const app = readSourceGroup("src/App.tsx");
  if (!app.includes("globalClassesCSS") || !app.includes("ClassManagerModal")) {
    throw new Error("App no emite el CSS de clases o no monta el manager");
  }

  const serializer = fs.readFileSync(path.join(root, "src/core/styles/StyleEngine.ts"), "utf8");
  if (!serializer.includes("globalClassesCSS") || !serializer.includes("buildEffectiveInlineStyle")) {
    throw new Error("el export no incluye clases/prioridad");
  }

  return "CRUD + asignación + prioridad + local + estados + CSS único + frontend";
});

check("17. P0-05 Variables globales están conectadas", () => {
  const requiredPhp = [
    "velocita_builder_get_variables",
    "velocita_builder_variables_map",
    "velocita_builder_sanitize_variables",
    "velocita_builder_sanitize_variable_value",
    "velocita_save_variables",
    "--vb-",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const designCss = functionBody(php, "velocita_builder_design_system_css");
  if (!designCss.includes("velocita_builder_variables_map()")) {
    throw new Error("las variables no se emiten en el :root del Design System");
  }
  if ((designCss.match(/:root\{/g) || []).length !== 1) {
    throw new Error("el frontend debe emitir un unico :root");
  }

  const storePath = path.join(root, "src/store/variablesStore.ts");
  if (!fs.existsSync(storePath)) throw new Error("no existe variablesStore.ts");
  const store = fs.readFileSync(storePath, "utf8");
  for (const token of [
    "createVariable",
    "updateVariable",
    "duplicateVariable",
    "deleteVariable",
    "saveVariablesNow",
    "variablesDeclarations",
    "countVariableUsage",
  ]) {
    if (!store.includes(token)) throw new Error(`variablesStore sin ${token}`);
  }

  const manager = path.join(root, "src/components/VariablesManagerModal.tsx");
  if (!fs.existsSync(manager)) throw new Error("no existe VariablesManagerModal.tsx");
  const managerSource = fs.readFileSync(manager, "utf8");
  for (const token of ["Exportar", "Importar", "ColorPicker", "FontSelector", "Duplicar"]) {
    if (!managerSource.includes(token)) throw new Error(`VariablesManagerModal sin ${token}`);
  }

  const applier = path.join(root, "src/components/inspector/VariableApplier.tsx");
  if (!fs.existsSync(applier)) throw new Error("no existe VariableApplier.tsx");
  const applierSource = fs.readFileSync(applier, "utf8");
  if (!applierSource.includes("variableReference") || !applierSource.includes("onChange")) {
    throw new Error("VariableApplier no aplica var(--vb-*)");
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  if (!sidebar.includes("VariableApplier") || !sidebar.includes("onManageVariables")) {
    throw new Error("el inspector no permite usar variables");
  }

  const classEditor = fs.readFileSync(
    path.join(root, "src/components/inspector/ClassStyleEditor.tsx"),
    "utf8",
  );
  if (!classEditor.includes("VariableApplier")) {
    throw new Error("las clases no permiten usar variables");
  }

  const colorPicker = fs.readFileSync(
    path.join(root, "src/components/inspector/ColorPicker.tsx"),
    "utf8",
  );
  if (!colorPicker.includes("Variables de color") || !colorPicker.includes("var(--vb-")) {
    throw new Error("ColorPicker no ofrece variables de color");
  }

  const fontSelector = fs.readFileSync(
    path.join(root, "src/components/inspector/FontSelector.tsx"),
    "utf8",
  );
  if (!fontSelector.includes("Variable:") || !fontSelector.includes("var(--vb-")) {
    throw new Error("FontSelector no ofrece variables tipograficas");
  }

  const app = readSourceGroup("src/App.tsx");
  if (!app.includes("variablesDeclarations") || !app.includes("VariablesManagerModal")) {
    throw new Error("App no emite las variables o no monta el manager");
  }

  const styleEngine = fs.readFileSync(path.join(root, "src/core/styles/StyleEngine.ts"), "utf8");
  if (!styleEngine.includes("variablesDeclarations")) {
    throw new Error("el export no incluye variables");
  }

  return "tipos + CRUD + import/export + uso en estilos y clases + :root unico + frontend";
});

check("18. P0-06 Componentes y global widgets están conectados", () => {
  const requiredPhp = [
    "velocita_component",
    "velocita_builder_get_component_elements",
    "velocita_builder_get_components_data",
    "velocita_builder_get_global_widgets_map",
    "velocita_builder_apply_component_overrides",
    "velocita_builder_fill_component_slots",
    "velocita_create_component",
    "velocita_save_component",
    "velocita_delete_component",
    "velocita_update_global",
    "data-vb-instance",
    "velocita_builder_regenerate_all_css",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const rendererBody = functionBody(php, "velocita_builder_render_element");
  if (!rendererBody.includes("'component' === $type") || !rendererBody.includes("fill_component_slots")) {
    throw new Error("el renderer no resuelve componentes/slots");
  }
  if (!rendererBody.includes("globalId") || !rendererBody.includes("get_global_widgets_map")) {
    throw new Error("el renderer no resuelve widgets globales");
  }
  const cssBody = functionBody(php, "velocita_builder_generate_css_from_elements");
  if (!cssBody.includes("velocita_component_css_done") || !cssBody.includes("data-vb-instance")) {
    throw new Error("el CSS no deduplica componentes ni aplica overrides");
  }

  const storePath = path.join(root, "src/store/componentsStore.ts");
  if (!fs.existsSync(storePath)) throw new Error("no existe componentsStore.ts");
  const store = fs.readFileSync(storePath, "utf8");
  for (const token of [
    "createComponent",
    "updateComponent",
    "deleteComponent",
    "resolveComponentElements",
    "fillComponentSlots",
    "expandComponentInstance",
    "collectOverrideTargets",
  ]) {
    if (!store.includes(token)) throw new Error(`componentsStore sin ${token}`);
  }
  if (!fs.existsSync(path.join(root, "src/store/globalsStore.ts"))) {
    throw new Error("no existe globalsStore.ts");
  }

  const modal = path.join(root, "src/components/ComponentsManagerModal.tsx");
  if (!fs.existsSync(modal)) throw new Error("no existe ComponentsManagerModal.tsx");
  const modalSource = fs.readFileSync(modal, "utf8");
  for (const token of ["Crear componente desde seleccion", "Insertar", "Editar componente", "Widgets globales"]) {
    if (!modalSource.includes(token)) throw new Error(`ComponentsManagerModal sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["ElementType.COMPONENT", "resolveComponentElements", "fillComponentSlots", "readOnly"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const app = readSourceGroup("src/App.tsx");
  for (const token of [
    "handleInsertComponent",
    "handleInsertGlobal",
    "handleUnlinkComponent",
    "handleSyncGlobal",
    "startComponentEdit",
    "saveComponentEdits",
    "componentEditing",
  ]) {
    if (!app.includes(token)) throw new Error(`App sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["Instancia de componente", "Desvincular", "Sincronizar widget global", "Overrides de esta instancia"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  const context = fs.readFileSync(path.join(root, "src/context/AppContext.tsx"), "utf8");
  if (!context.includes('startsWith("component-")')) {
    throw new Error("el autosave no ignora la edicion de componentes");
  }

  return "componentes + slots + overrides + desvincular + global widgets + sync + CSS";
});

check("19. P0-07 Widget de menu está conectado", () => {
  const requiredPhp = [
    "velocita_builder_get_menus_data",
    "velocita_builder_render_menu_widget",
    "wp_nav_menu",
    "Velocity_Menu_Walker",
    "velocita_builder_menu_script",
    "data-vb-menu",
    "vb-menu-toggle",
    "vb-menu-overlay",
    "velocita_register_widget( 'menu'",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const baseBody = functionBody(php, "velocita_builder_add_base_inline_css");
  if (!baseBody.includes(".vb-menu-list") || !baseBody.includes(".vb-submenu")) {
    throw new Error("la capa base no incluye el CSS del menu");
  }
  const menuBody = functionBody(php, "velocita_builder_render_menu_widget");
  for (const token of ["wp_nav_menu", "breakpoint", "mobileBehavior", "submenuStyle", "offcanvas"]) {
    if (!menuBody.includes(token)) throw new Error(`el renderer del menu no contempla ${token}`);
  }
  const walkerStart = php.indexOf("class Velocity_Menu_Walker");
  if (walkerStart === -1) throw new Error("no existe Velocity_Menu_Walker");

  const navWidget = path.join(root, "src/components/widgets/ThemePreviews.tsx");
  if (!fs.existsSync(navWidget)) throw new Error("no existe ThemePreviews.tsx");
  const navSource = fs.readFileSync(navWidget, "utf8");
  for (const token of ["MenuPreview", "mobileBehavior", "submenuStyle", "offcanvas", "menuToggleLabel"]) {
    if (!navSource.includes(token)) throw new Error(`MenuPreview sin ${token}`);
  }

  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  if (!types.includes("MENU = \"menu\"") || !types.includes("MenuPreview")) {
    throw new Error("types.ts no define el widget de menu");
  }

  const registry = fs.readFileSync(path.join(root, "src/utils/initWidgets.ts"), "utf8");
  if (!registry.includes("ElementType.MENU")) throw new Error("el menu no está registrado en initWidgets");

  const canvasMenu = readSourceGroup("src/components/Canvas.tsx");
  if (!canvasMenu.includes("MenuPreview")) throw new Error("Canvas no monta MenuPreview");

  const data = fs.readFileSync(path.join(root, "src/data.ts"), "utf8");
  if (!data.includes("menu: getDefaultStyle")) throw new Error("faltan estilos por defecto del menu");

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["Menu de WordPress", "Comportamiento movil", "Mega menu", "off-canvas"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin control de menu: ${token}`);
  }

  return "wp_nav_menu + selector + submenus + mega + hamburguesa + off-canvas + CSS/JS";
});

check("20. P0-08 Form Builder está conectado", () => {
  const requiredPhp = [
    "velocita_builder_render_form_widget",
    "velocita_builder_sanitize_form_fields",
    "velocita_builder_render_form_field",
    "velocita_builder_submissions_table",
    "velocita_builder_insert_submission",
    "velocita_builder_maybe_create_submissions_table",
    "velocita_recaptcha_site_key",
    "velocita_recaptcha_secret_key",
    "formConfirmation",
    "formPopup",
    "vb-form-next",
    "grecaptcha.execute",
    "velocity-form-submissions",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const rendererBody = functionBody(php, "velocita_builder_render_form_widget");
  for (const token of ["formFields", "vb_hp_check", "vb_form_nonce", "data-popup", "vb-form-step"]) {
    if (!rendererBody.includes(token)) throw new Error(`el renderer del formulario no incluye ${token}`);
  }
  const handlerBody = functionBody(php, "velocita_builder_submit_form");
  for (const token of ["sanitize_form_fields", "insert_submission", "is_email", "vb_recaptcha"]) {
    if (!handlerBody.includes(token)) throw new Error(`el handler no incluye ${token}`);
  }
  if (!php.includes("velocita_builder_send_form_confirmation") || !php.includes("formConfirmation")) {
    throw new Error("falta la confirmacion de formulario (form-queue)");
  }
  if (!php.includes("CREATE TABLE") || !php.includes("velocita_form_submissions")) {
    throw new Error("no se crea la tabla de submissions");
  }

  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["FormFieldType", "interface FormField", "formFields?: FormField[]", "formPopup", "formConfirmation"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const formWidgets = fs.readFileSync(path.join(root, "src/components/widgets/FormPreview.tsx"), "utf8");
  for (const token of ["FormPreview", "formFields", "formSteps", "Siguiente", "formSubmitLabel"]) {
    if (!formWidgets.includes(token)) throw new Error(`FormPreview sin ${token}`);
  }

  const builderPanelPath = path.join(root, "src/components/inspector/FormBuilderPanel.tsx");
  if (!fs.existsSync(builderPanelPath)) throw new Error("no existe FormBuilderPanel.tsx");
  const builderPanel = fs.readFileSync(builderPanelPath, "utf8");
  for (const token of ["text", "email", "tel", "textarea", "select", "radio", "checkbox", "date", "number", "file", "hidden", "formSteps", "Obligatorio"]) {
    if (!builderPanel.includes(token)) throw new Error(`FormBuilderPanel sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  if (!sidebar.includes("FormBuilderPanel")) throw new Error("el inspector no monta el FormBuilderPanel");

  const app = readSourceGroup("src/App.tsx");
  if (!app.includes("formFields") || !app.includes("formConfirmation")) {
    throw new Error("los formularios nuevos no traen campos por defecto");
  }

  return "campos + pasos + validacion + submissions + recaptcha/honeypot + email + acciones";
});

check("21. P0-09 Interactividad real de widgets", () => {
  const requiredPhp = [
    "data-vb-accordion",
    "data-vb-tabs",
    "data-carousel-next",
    "data-slider-next",
    "data-vb-countdown",
    "data-vb-counter",
    "vb-flip-inner",
    "velocita_builder_enqueue_interactions",
    "assets/interactions.js",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const enqueueBody = functionBody(php, "velocita_builder_enqueue_interactions");
  if (!enqueueBody.includes("context_has_widget") || !enqueueBody.includes("velocita-interactions")) {
    throw new Error("el JS de interacciones no se carga de forma condicional");
  }

  const jsPath = path.join(root, "assets/interactions.js");
  if (!fs.existsSync(jsPath)) throw new Error("no existe assets/interactions.js");
  const js = fs.readFileSync(jsPath, "utf8");
  for (const token of [
    "vb-accordion-header",
    "data-vb-tab",
    "data-carousel-next",
    "data-slider-next",
    "data-vb-countdown",
    "data-vb-counter",
    "IntersectionObserver",
  ]) {
    if (!js.includes(token)) throw new Error(`interactions.js sin ${token}`);
  }
  if (/React|react-dom/.test(js)) throw new Error("interactions.js no debe depender de React");

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of [
    "setAccordionOpen",
    "setActiveTab",
    "setSliderIndex",
    "setCounterValue",
    "clockNow",
    "vb-flip",
  ]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["URLs de imagenes", "Pestanas", "Fecha objetivo"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin control ${token}`);
  }

  const css = fs.readFileSync(path.join(root, "src/index.css"), "utf8");
  if (!css.includes(".vb-flip-inner") || !css.includes("vb-flip-back")) {
    throw new Error("faltan estilos del flip box en el editor");
  }
  const baseCss = functionBody(php, "velocita_builder_add_base_inline_css");
  if (!baseCss.includes(".vb-flip-inner") || !baseCss.includes(".vb-accordion-panel[hidden]")) {
    throw new Error("faltan estilos de interacciones en el frontend");
  }

  return "accordion + tabs + carousel + slider + countdown + counter + flip + JS condicional";
});

check("22. P0-10 Biblioteca de plantillas y kits", () => {
  const requiredPhp = [
    "velocita_builder_get_templates_data",
    "velocita_builder_render_template_widget",
    "velocita_builder_ajax_update_template",
    "velocita_builder_ajax_import_kit",
    "_velocita_template_kind",
    "_velocita_template_category",
    "data-vb-template",
    "velocita_template_css_done",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const rendererBody = functionBody(php, "velocita_builder_render_template_widget");
  if (!rendererBody.includes("templateId") || !rendererBody.includes("velocita_template")) {
    throw new Error("el renderer de plantilla enlazada está incompleto");
  }
  const importBody = functionBody(php, "velocita_builder_ajax_import_kit");
  for (const token of ["designSystem", "templates", "components", "pages", "velocita_builder_save_css_file"]) {
    if (!importBody.includes(token)) throw new Error(`import kit sin ${token}`);
  }

  const storePath = path.join(root, "src/store/templatesStore.ts");
  if (!fs.existsSync(storePath)) throw new Error("no existe templatesStore.ts");
  const store = fs.readFileSync(storePath, "utf8");
  for (const token of ["saveTemplate", "updateTemplate", "deleteTemplate", "resolveTemplateElements", "loadTemplates"]) {
    if (!store.includes(token)) throw new Error(`templatesStore sin ${token}`);
  }

  const panel = fs.readFileSync(path.join(root, "src/components/SavedTemplatesPanel.tsx"), "utf8");
  for (const token of ["TemplatePreview", "Vista previa", "Insertar enlazada", "Guardar plantilla", "Exportar kit completo", "Importar kit", "Categoría", "Etiquetas"]) {
    if (!panel.includes(token)) throw new Error(`SavedTemplatesPanel sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  if (!canvas.includes("ElementType.TEMPLATE") || !canvas.includes("resolveTemplateElements")) {
    throw new Error("Canvas no renderiza plantillas enlazadas");
  }

  const app = readSourceGroup("src/App.tsx");
  for (const token of ["handleInsertLinkedTemplate", "startTemplateEdit", "saveTemplateEdits", "handleExportKit", "handleImportKit"]) {
    if (!app.includes(token)) throw new Error(`App sin ${token}`);
  }

  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["TEMPLATE = \"template\"", "interface SavedTemplate", "templateId"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const configIndex = php.indexOf("'templates' => velocita_builder_get_templates_data()");
  if (configIndex === -1) throw new Error("el config no expone las plantillas");

  return "guardar + insertar copia/enlazada + editar original + categorías + preview + kit";
});

check("23. P0-11 Ajustes del sitio unificados", () => {
  const requiredPhp = [
    "velocita_builder_site_settings_menu",
    "velocita_builder_render_site_settings_page",
    "site_global_css",
    "site_tablet_bp",
    "site_body_font",
    "site_color_primary",
    "velocita_builder_global_custom_css",
    "tabletBreakpoint",
    "mobileBreakpoint",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const sanitizer = functionBody(php, "velocita_builder_sanitize_design_system");
  for (const token of ["globalCss", "tabletBreakpoint", "mobileBreakpoint"]) {
    if (!sanitizer.includes(token)) throw new Error(`el sanitizer no guarda ${token}`);
  }
  const baseBody = functionBody(php, "velocita_builder_add_base_inline_css");
  if (!baseBody.includes("velocita_builder_global_custom_css()")) {
    throw new Error("el CSS global no se inyecta en la capa base");
  }
  const saveBody = functionBody(php, "velocita_builder_ajax_save_design_system");
  if (!saveBody.includes("velocita_breakpoints") || !saveBody.includes("regenerate_all_css")) {
    throw new Error("los breakpoints no se sincronizan al guardar ajustes");
  }
  const adminBody = functionBody(php, "velocita_builder_render_site_settings_page");
  for (const token of ["site_global_css", "site_tablet_bp", "site_body_font", "site_color_primary"]) {
    if (!adminBody.includes(token)) throw new Error(`la pantalla de ajustes no incluye ${token}`);
  }

  const themeStore = fs.readFileSync(path.join(root, "src/store/themeStore.ts"), "utf8");
  for (const token of ["tabletBreakpoint", "mobileBreakpoint", "globalCss", "siteGlobalCSS", "getSiteBreakpoints"]) {
    if (!themeStore.includes(token)) throw new Error(`themeStore sin ${token}`);
  }

  const panelPath = path.join(root, "src/components/SiteSettingsPanel.tsx");
  if (!fs.existsSync(panelPath)) throw new Error("no existe SiteSettingsPanel.tsx");
  const panel = fs.readFileSync(panelPath, "utf8");
  for (const token of ["Logo", "Favicon", "Ancho de contenido global", "Tipografía base", "Colores base", "Breakpoints", "CSS global"]) {
    if (!panel.includes(token)) throw new Error(`SiteSettingsPanel sin ${token}`);
  }

  const app = readSourceGroup("src/App.tsx");
  if (!app.includes("SiteSettingsPanel") || !app.includes("siteGlobalCSS")) {
    throw new Error("App no monta los ajustes del sitio o no inyecta el CSS global");
  }
  const header = fs.readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
  if (!header.includes("onToggleSiteSettings") || !header.includes("Ajustes del sitio")) {
    throw new Error("el header no ofrece los ajustes del sitio");
  }

  const cssGenerator = fs.readFileSync(path.join(root, "src/core/style/CSSGenerator.ts"), "utf8");
  if (!cssGenerator.includes("getSiteBreakpoints") || !cssGenerator.includes("siteGlobalCSS")) {
    throw new Error("el generador de CSS no usa breakpoints/CSS global");
  }
  const styleEngine = fs.readFileSync(path.join(root, "src/core/styles/StyleEngine.ts"), "utf8");
  if (!styleEngine.includes("siteGlobalCSS")) {
    throw new Error("el export no incluye el CSS global");
  }

  return "identidad + tipografía + colores + breakpoints + CSS global en una pantalla";
});

check("24. P1-01 Theme Builder completo", () => {
  const requiredPhp = [
    "'search'  => array",
    "case $rule === 'search'",
    "archive:post_type:",
    "archive:taxonomy:",
    "velocita_builder_render_archive_posts",
    "velocita_builder_theme_context_post_id",
    "post_title",
    "post_content",
    "post_excerpt",
    "post_featured_image",
    "post_info",
    "post_comments",
    "post_navigation",
    "author_box",
    "archive_posts",
    "portfolio",
    "theme_archives",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const matcher = functionBody(php, "velocita_builder_match_rule");
  for (const token of ["is_search()", "is_post_type_archive", "is_tax", "is_singular( $post_type )"]) {
    if (!matcher.includes(token)) throw new Error(`match_rule sin ${token}`);
  }
  const override = functionBody(php, "velocita_builder_override_template");
  if (!override.includes("is_search()") || !override.includes("$content_template") || !override.includes("has_header_footer")) {
    throw new Error("el override no resuelve search ni combina header/footer con contenido");
  }
  const fullTemplate = fs.readFileSync(path.join(root, "template-velocity-full.php"), "utf8");
  if (!fullTemplate.includes("velocita_builder_render_override_content") || !fullTemplate.includes("$has_builder_header")) {
    throw new Error("el wrapper de header/footer no renderiza la plantilla de contenido");
  }

  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["POST_TITLE", "POST_CONTENT", "POST_EXCERPT", "POST_FEATURED_IMAGE", "POST_INFO", "POST_COMMENTS", "POST_NAVIGATION", "AUTHOR_BOX", "ARCHIVE_POSTS", "PORTFOLIO"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const widgetsPath = path.join(root, "src/components/widgets/ThemePreviews.tsx");
  if (!fs.existsSync(widgetsPath)) throw new Error("no existe ThemePreviews.tsx");
  const widgets = fs.readFileSync(widgetsPath, "utf8");
  for (const token of ["PostTitle", "ArchivePreview", "AuthorBox", "ThemePreview"]) {
    if (!widgets.includes(token)) throw new Error(`ThemePreviews sin ${token}`);
  }
  const canvasTheme = readSourceGroup("src/components/Canvas.tsx");
  if (!canvasTheme.includes("ThemePreview")) throw new Error("Canvas no monta ThemePreview");

  const conditions = fs.readFileSync(path.join(root, "src/components/DisplayConditionsModal.tsx"), "utf8");
  for (const token of ["Resultados de Búsqueda", "archive:post_type:", "archive:taxonomy:", "buildRuleOptions"]) {
    if (!conditions.includes(token)) throw new Error(`condiciones sin ${token}`);
  }

  const header = fs.readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
  if (!header.includes("onPreviewContextChange") || !header.includes("Vista: Búsqueda")) {
    throw new Error("el header no permite previsualizar por tipo de contenido");
  }
  const app = readSourceGroup("src/App.tsx");
  if (!app.includes("setPreviewContext")) throw new Error("App no conecta previewContext");

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["Mostrar en la info", "Ajustes de listado", "Columnas"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  return "search + archivos por tipo/taxonomía + 10 widgets de post + preview por contenido";
});

check("25. P1-02 Loop Builder maduro", () => {
  const requiredPhp = [
    "register_post_type( 'velocita_loop_item'",
    "velocita_builder_get_loop_item_elements",
    "velocita_builder_render_loop_filters",
    "velocita_builder_render_loop_empty",
    "velocita_builder_render_loop_items",
    "velocita_builder_ajax_save_loop_item",
    "loopTemplateAltId",
    "loopAltEvery",
    "loopAltPositions",
    "queryAcfField",
    "queryMetaCompare",
    "filtersTaxonomies",
    "filtersEnabled",
    "emptyStateTemplateId",
    "vb-loop-carousel-track",
    "vb-load-more-btn",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const query = functionBody(php, "velocita_build_wp_query_args") || php;
  for (const token of ["meta_query", "tax_query", "vb_filter_", "queryContext", "is_search()"]) {
    if (!query.includes(token) && !php.includes(token)) throw new Error(`query builder sin ${token}`);
  }

  const renderer = functionBody(php, "velocita_builder_render_loop_items");
  for (const token of ["loopTemplateId", "loopTemplateAltId", "alt_every", "alt_positions"]) {
    if (!renderer.includes(token)) throw new Error(`renderer sin ${token}`);
  }

  const ajax = functionBody(php, "velocita_builder_ajax_load_more_posts");
  // Endpoint publico: la consulta, los hijos y las plantillas salen de la
  // configuracion guardada, nunca del cliente.
  for (const token of ["velocita_builder_find_public_loop_element", "filters", "start_index"]) {
    if (!ajax.includes(token)) throw new Error(`load more sin ${token}`);
  }
  for (const forbidden of ["$_POST['query']", "$_POST['children']", "$_POST['template_id']", "$_POST['alt_template_id']"]) {
    if (ajax.includes(forbidden)) throw new Error(`load more acepta ${forbidden} del cliente`);
  }

  const panel = fs.readFileSync(path.join(root, "src/components/inspector/QueryBuilderPanel.tsx"), "utf8");
  for (const token of ["Loop Item", "Plantilla alternativa", "Filtros en frontend", "Carrusel", "Empty State", "ACF / Campo personalizado", "queryMetaKey", "filtersTaxonomies"]) {
    if (!panel.includes(token)) throw new Error(`QueryBuilderPanel sin ${token}`);
  }

  const storePath = path.join(root, "src/store/loopItemsStore.ts");
  if (!fs.existsSync(storePath)) throw new Error("no existe loopItemsStore.ts");
  const store = fs.readFileSync(storePath, "utf8");
  for (const token of ["velocita_save_loop_item", "velocita_delete_loop_item", "hydrateLoopItemsFromConfig"]) {
    if (!store.includes(token)) throw new Error(`loopItemsStore sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["Loop Carousel", "loopTemplateId", "loopAltPositions", "filtersEnabled", "emptyStateText"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["loopTemplateId", "loopTemplateAltId", "queryMetaKey", "emptyStateTemplateId", "filtersTaxonomies"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const config = readPhpSource();
  if (!config.includes("'loop_items' => velocita_builder_get_loop_items_data()")) {
    throw new Error("la config no expone loop_items al editor");
  }

  return "CPT loop item + alternativa por posición + filtros + load more AJAX + carrusel + ACF + empty state";
});

check("26. P1-03 Popup Builder avanzado", () => {
  const requiredPhp = [
    "velocita_builder_popup_passes_targeting",
    "velocita_builder_popup_matches_url",
    "velocita_builder_popup_detect_device",
    "velocita_builder_popup_get_position",
    "velocita_builder_popup_print_styles",
    "velocita_builder_popup_print_script",
    "data-device-rule",
    "velocita-popup-pos-",
    "top_bar",
    "bottom_bar",
    "slide_in",
    "fullscreen",
    "fly_in",
    "maxImpressions",
    "startDate",
    "endDate",
    "utmSource",
    "referrerRule",
    "visitorRule",
  ];
  const missing = requiredPhp.filter((token) => !php.includes(token));
  if (missing.length) throw new Error(`faltan en PHP: ${missing.join(", ")}`);

  const targeting = functionBody(php, "velocita_builder_popup_passes_targeting");
  for (const token of ["deviceRule", "visitorRule", "referrerRule", "utmSource", "startDate"]) {
    if (!targeting.includes(token)) throw new Error(`targeting sin ${token}`);
  }

  const injected = functionBody(php, "velocita_builder_inject_popups");
  for (const token of ["velocita-popup-pos-", "data-device-rule", "data-max-impressions", "velocita_builder_popup_print_styles"]) {
    if (!injected.includes(token)) throw new Error(`inject_popups sin ${token}`);
  }

  const save = functionBody(php, "velocita_builder_ajax_save_popup_triggers");
  for (const token of ["velocita_builder_sanitize_popup_config", "_velocita_popup_triggers"]) {
    if (!save.includes(token)) throw new Error(`save popup sin ${token}`);
  }

  const sanitizer = functionBody(php, "velocita_builder_sanitize_popup_config");
  for (const token of ["position", "deviceRule", "urlRule", "startDate", "maxImpressions", "closeOnOverlay"]) {
    if (!sanitizer.includes(token)) throw new Error(`sanitizer sin ${token}`);
  }

  const modal = fs.readFileSync(path.join(root, "src/components/PopupTriggersModal.tsx"), "utf8");
  for (const token of ["Targeting", "Dispositivo", "Programación por fechas", "Frecuencia avanzada", "slide_in", "fullscreen", "utmSource", "deviceRule", "maxImpressions"]) {
    if (!modal.includes(token)) throw new Error(`PopupTriggersModal sin ${token}`);
  }

  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["PopupTriggerConfig", "urlRule", "deviceRule", "visitorRule", "startDate", "popup_triggers"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const manager = fs.readFileSync(path.join(root, "src/components/PageManagerModal.tsx"), "utf8");
  for (const token of ["velocita_popup", "Popups", "createType"]) {
    if (!manager.includes(token)) throw new Error(`PageManager sin ${token}`);
  }

  const app = readSourceGroup("src/App.tsx");
  for (const token of ["post_type", "initialConfig", "popup_triggers", "isPopupPage"]) {
    if (!app.includes(token)) throw new Error(`App sin ${token}`);
  }

  return "targeting URL/dispositivo/usuario/referrer/UTM + 6 posiciones + fechas + 5 triggers + frecuencia";
});

check("27. P1-04 Finder global", () => {
  const registryPath = path.join(root, "src/finder/FinderRegistry.ts");
  if (!fs.existsSync(registryPath)) throw new Error("no existe FinderRegistry.ts");
  const registry = fs.readFileSync(registryPath, "utf8");
  for (const token of ["FinderCommand", "setCommands", "search", "subscribe", "FinderCategory"]) {
    if (!registry.includes(token)) throw new Error(`FinderRegistry sin ${token}`);
  }

  const finderPath = path.join(root, "src/components/Finder.tsx");
  if (!fs.existsSync(finderPath)) throw new Error("no existe Finder.tsx");
  const finder = fs.readFileSync(finderPath, "utf8");
  for (const token of ["useSyncExternalStore", "ArrowDown", "ArrowUp", "Enter", "Escape", "role=\"option\"", "Buscar páginas"]) {
    if (!finder.includes(token)) throw new Error(`Finder sin ${token}`);
  }

  const app = readSourceGroup("src/App.tsx");
  for (const token of ["showFinder", "finderRegistry", "FinderCommand", "ComponentRegistry.getAll", "setting:site", "action:save", "e.key === \"k\""]) {
    if (!app.includes(token)) throw new Error(`App sin ${token}`);
  }

  const header = fs.readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
  if (!header.includes("onOpenFinder") || !header.includes("Buscador global")) {
    throw new Error("Header no expone el buscador");
  }

  return "Ctrl/Cmd+K + páginas/posts/plantillas/widgets/ajustes + navegación por teclado";
});

check("28. P1-05 Multiselección + copiar/pegar elementos", () => {
  const selection = fs.readFileSync(path.join(root, "src/store/selectionStore.ts"), "utf8");
  for (const token of ["selectedIds", "setSelectedIds", "multi"]) {
    if (!selection.includes(token)) throw new Error(`selectionStore sin ${token}`);
  }

  const clipboard = fs.readFileSync(path.join(root, "src/core/clipboard/ClipboardEngine.ts"), "utf8");
  for (const token of ["copyElements", "pasteElements", "memory", "withNewIds", "hasMemoryElements"]) {
    if (!clipboard.includes(token)) throw new Error(`ClipboardEngine sin ${token}`);
  }

  const app = readSourceGroup("src/App.tsx");
  for (const token of ["handleDeleteSelection", "handleDuplicateSelection", "handleMoveSelection", "handleCopySelection", "handlePasteElements", "collectTopLevelSelected", "duplicateElementsRecursive", "moveElementsRecursive"]) {
    if (!app.includes(token)) throw new Error(`App sin ${token}`);
  }
  for (const token of ['e.key.toLowerCase() === "c"', 'e.key.toLowerCase() === "v"', 'e.altKey && e.key === "ArrowUp"', 'e.key.toLowerCase() === "a"']) {
    if (!app.includes(token)) throw new Error(`atajos sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["isSelected", "data-selected", "bg-emerald-500"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const structure = fs.readFileSync(path.join(root, "src/components/StructurePanel.tsx"), "utf8");
  for (const token of ["selectedIds", "sel.", "bg-emerald-50", "multi"]) {
    if (!structure.includes(token)) throw new Error(`StructurePanel sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["onDeleteSelection", "onDuplicateSelection", "onMoveSelection", "onCopySelection", "onPasteElements", "Múltiples elementos"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  return "Ctrl/Shift+click + bloque (mover/duplicar/borrar) + portapapeles entre páginas + Navigator";
});

check("29. P1-06 Editor de texto rico", () => {
  const sanitize = fs.readFileSync(path.join(root, "src/utils/sanitize.ts"), "utf8");
  for (const token of ["sanitizeRichText", "RICH_INLINE_TAGS", "RICH_DANGEROUS_TAGS", "createLink", "noopener noreferrer"]) {
    if (!sanitize.includes(token) && token !== "createLink") throw new Error(`sanitize.ts sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["sanitizeRichText", "vb-rich-toolbar", "insertUnorderedList", "insertOrderedList", "createLink", "underline", "applyRichAlign", "handleRichPaste", "handleRichKeyDown"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const php = readPhpSource();
  for (const token of ["vb-rich-text", "velocita_builder_kses", "velocita_builder_sanitize_rich_text", "has_blocks", "'mark'", "'u'", "target'] = true"]) {
    if (!php.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["Acepta HTML", "barra de formato"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  return "edición inline + negrita/cursiva/enlaces/listas/alineación + saneado + render frontend";
});

check("30. P1-07 Custom fonts + custom icons", () => {
  const theme = fs.readFileSync(path.join(root, "src/store/themeStore.ts"), "utf8");
  for (const token of ["ThemeCustomFont", "ThemeCustomIcon", "customFonts", "customIcons", "customFontsCSS", "@font-face"]) {
    if (!theme.includes(token)) throw new Error(`themeStore sin ${token}`);
  }

  const settings = fs.readFileSync(path.join(root, "src/components/SiteSettingsPanel.tsx"), "utf8");
  for (const token of ["Fuentes personalizadas", "Iconos personalizados", "velocita_upload_font", "velocita_upload_icon", "Subir fuente", "Subir icono"]) {
    if (!settings.includes(token)) throw new Error(`SiteSettingsPanel sin ${token}`);
  }

  const picker = fs.readFileSync(path.join(root, "src/components/inspector/IconPicker.tsx"), "utf8");
  for (const token of ["customIcons", "onChange", "Sin icono", "svgs"]) {
    if (!picker.includes(token) && token !== "svgs") throw new Error(`IconPicker sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["customIcons", "element.content.iconId", "vb-icon-preview"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const php = readPhpSource();
  for (const token of ["velocita_builder_ajax_upload_font", "velocita_builder_ajax_upload_icon", "customFonts", "customIcons", "velocita_builder_sanitize_svg", "@font-face", "iconId"]) {
    if (!php.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  if (!sidebar.includes("IconPicker") || !sidebar.includes("iconId")) {
    throw new Error("Sidebar no conecta el selector de iconos");
  }

  return "subida woff/woff2/ttf/otf + familias/pesos/estilos + SVG sanitizado + selector + @font-face frontend";
});

check("31. P1-08 Custom attributes + global/page code", () => {
  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["ElementCustomAttribute", "customAttributes", "customCss", "customJsHead", "customJsBody"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["Atributos personalizados", "isValidCustomAttributeName", "addCustomAttribute", "data-* / aria-*"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["customAttributesToProps", "elementAttributes"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const settings = fs.readFileSync(path.join(root, "src/components/SiteSettingsPanel.tsx"), "utf8");
  for (const token of ["JavaScript global en el head", "globalJsHead", "globalJsBody"]) {
    if (!settings.includes(token)) throw new Error(`SiteSettingsPanel sin ${token}`);
  }

  const pageSettings = fs.readFileSync(path.join(root, "src/components/PageSettingsModal.tsx"), "utf8");
  for (const token of ["Código de esta página", "customCss", "customJsHead", "customJsBody", "canEditCode"]) {
    if (!pageSettings.includes(token)) throw new Error(`PageSettingsModal sin ${token}`);
  }

  const app = readSourceGroup("src/App.tsx");
  for (const token of ["page_custom_css", "page_custom_js_head", "page_custom_js_body", "sanitizePageCss"]) {
    if (!app.includes(token)) throw new Error(`App.tsx sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of [
    "velocita_builder_sanitize_custom_attributes",
    "velocita_builder_apply_custom_attributes",
    "velocita_builder_sanitize_custom_js",
    "velocita_builder_print_custom_code_head",
    "velocita_builder_print_custom_code_body",
    "_velocita_page_custom_css",
    "_velocita_page_custom_js_head",
    "_velocita_page_custom_js_body",
    "globalJsHead",
    "globalJsBody",
  ]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }
  if (!/function velocita_builder_ajax_save_design_system[\s\S]{0,700}velocita_builder_user_can\( 'design' \)/.test(phpSource)) {
    throw new Error("El código global no exige permiso de diseño/rol");
  }
  if (!/current_user_can\( 'edit_post', \$post_id \)/.test(functionBody(phpSource, "velocita_builder_ajax_save_page")) || !functionBody(phpSource, "velocita_builder_ajax_save_page").includes("velocita_builder_user_can( 'code', $post_id )")) {
    throw new Error("El código por página no exige edit_post");
  }

  return "data-*/aria-* renderizados + CSS/JS global con capability + código por página con edit_post";
});

check("32. P1-09 Element states", () => {
  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["ElementStateName", 'focus?: Partial<ElementStyle>', 'visited?: Partial<ElementStyle>', 'checked?: Partial<ElementStyle>']) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["INSPECTOR_STATE_TABS", '"focus"', '"visited"', '"checked"', "setStatePreview"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  const classEditor = fs.readFileSync(path.join(root, "src/components/inspector/ClassStyleEditor.tsx"), "utf8");
  for (const token of ['{ id: "focus"', '{ id: "visited"', '{ id: "checked"', "STATE_HINTS"]) {
    if (!classEditor.includes(token)) throw new Error(`ClassStyleEditor sin ${token}`);
  }

  const classes = fs.readFileSync(path.join(root, "src/store/classesStore.ts"), "utf8");
  for (const token of ["pseudoStateSelectors", "focus-within", "a:visited", "input:checked", "classStateRules(selector, cls.focus"]) {
    if (!classes.includes(token)) throw new Error(`classesStore sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["statePreview", "stateOverride", "pseudoStateSelectors"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of ["velocita_builder_pseudo_state_selectors", "focus-within", "a:visited", "input:checked", "'visited'", "'checked'"]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  return "normal/hover/active/focus/visited/checked + editor por elemento y clase + preview canvas + CSS frontend";
});

check("33. P1-10 Interactions engine", () => {
  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["ElementInteraction", "InteractionTrigger", "InteractionAction", "interactions?"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["InteractionsPanel", '"interactions"', '"Acciones"']) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  const panel = fs.readFileSync(path.join(root, "src/components/inspector/InteractionsPanel.tsx"), "utf8");
  for (const token of ["open_popup", "scroll_to", "toggle_visibility", "add_class", "play_animation", "Añadir interacción", "velocita_popup"]) {
    if (!panel.includes(token)) throw new Error(`InteractionsPanel sin ${token}`);
  }

  const engine = fs.readFileSync(path.join(root, "assets/interactions.js"), "utf8");
  for (const token of ["data-vb-interactions", "runInteraction", "IntersectionObserver", "velocitaOpenPopup", "toggle_visibility", "scrollIntoView", "playInteractionAnimation"]) {
    if (!engine.includes(token)) throw new Error(`interactions.js sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of [
    "velocita_builder_sanitize_interactions",
    "velocita_builder_apply_interactions",
    "velocita_builder_apply_element_extras",
    "velocita_builder_context_has_interactions",
    "data-vb-interactions",
    "velocitaOpenPopup",
  ]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  return "click/hover/scroll + popup/ancla/mostrar-ocultar/clase/animación + JS vanilla";
});

check("34. P1-11 Motion effects completo", () => {
  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["motionScrollVertical", "motionScrollHorizontal", "motionScrollRotate", "motionScrollScale", "motionScrollBlur", "motionScrollOpacity", "motionMouseTilt", "motionMouseTrack", "motionScrollSnap", "motionParallaxAxis", "motionMobile"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["Efectos de scroll", "Efectos de ratón", "Scroll snap", "motionScrollVertical", "motionMouseTilt", "motionSticky", "motionParallax", "Aplicar efectos en móvil"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  const engine = fs.readFileSync(path.join(root, "assets/motion.js"), "utf8");
  for (const token of ["data-vb-scroll-motion", "data-vb-parallax", "data-vb-mouse-tilt", "data-vb-mouse-track", "IntersectionObserver", "perspective(900px)", "prefers-reduced-motion", "velocitaInitMotion"]) {
    if (!engine.includes(token)) throw new Error(`motion.js sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of [
    "velocita_builder_motion_attributes_html",
    "velocita_builder_enqueue_motion",
    "velocita_builder_motion_number",
    "motionScrollSnap",
    "scroll-snap-type",
    "motionMouseTilt",
    "data-vb-scroll-motion",
  ]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  return "scroll vertical/horizontal/rotate/scale/blur/opacity + tilt/mouse track + sticky/parallax + scroll snap";
});

check("35. P1-12 Page transitions", () => {
  const theme = fs.readFileSync(path.join(root, "src/store/themeStore.ts"), "utf8");
  for (const token of ["PageTransitionSettings", "pageTransition", "PageTransitionStyle", '"fade"', '"wipe"']) {
    if (!theme.includes(token)) throw new Error(`themeStore sin ${token}`);
  }

  const settings = fs.readFileSync(path.join(root, "src/components/SiteSettingsPanel.tsx"), "utf8");
  for (const token of ["Transiciones de página", "pageTransition", "Activar transiciones", "Entrada", "Salida", "Barrido"]) {
    if (!settings.includes(token)) throw new Error(`SiteSettingsPanel sin ${token}`);
  }

  const engine = fs.readFileSync(path.join(root, "assets/page-transitions.js"), "utf8");
  for (const token of ["velocitaPageTransition", "vb-transition-exit", "prefers-reduced-motion", "location.assign", "pageshow"]) {
    if (!engine.includes(token)) throw new Error(`page-transitions.js sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of [
    "pageTransition",
    "velocita_builder_page_transition_css",
    "velocita_builder_page_transition_boot",
    "velocita_builder_enqueue_page_transitions",
    "site_transition_enabled",
    "vb-transition-exit",
    "velocitaPageTransition",
  ]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  return "entrada/salida entre páginas + 5 estilos + duración + ajustes globales + JS vanilla";
});

check("36. P1-13 WooCommerce completo", () => {
  const types = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
  for (const token of ["WC_NOTICES", "WC_ACCOUNT_PAGE", "WC_PRODUCT_STOCK", "WC_PRODUCT_ADDITIONAL_INFO", "WC_PURCHASE_SUMMARY", "WC_MENU_CART", "WC_PRODUCT_CATEGORIES", "WC_CROSS_SELLS", "WC_UPSELLS"]) {
    if (!types.includes(token)) throw new Error(`types.ts sin ${token}`);
  }

  const registry = fs.readFileSync(path.join(root, "src/utils/initWidgets.ts"), "utf8");
  for (const token of ["Avisos Woo", "Mi Cuenta", "Stock Producto", "Información Adicional", "Resumen de Compra", "Carrito de Menú", "Categorías de Producto", "Cross-sells", "Upsells"]) {
    if (!registry.includes(token)) throw new Error(`initWidgets sin ${token}`);
  }

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["WC_NOTICES", "WC_ACCOUNT_PAGE", "WC_PRODUCT_STOCK", "WC_PRODUCT_ADDITIONAL_INFO", "WC_PURCHASE_SUMMARY", "WC_MENU_CART", "WC_PRODUCT_CATEGORIES", "WC_CROSS_SELLS", "WC_UPSELLS"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const dynamicTags = fs.readFileSync(path.join(root, "src/components/inspector/DynamicTagPicker.tsx"), "utf8");
  for (const token of ["{product_sku}", "{product_stock}", "{product_categories}", "{cart_total}", "{shop_url}", "{account_url}"]) {
    if (!dynamicTags.includes(token)) throw new Error(`DynamicTagPicker sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of [
    "wc_notices",
    "wc_account_page",
    "wc_product_stock",
    "wc_product_additional_info",
    "wc_purchase_summary",
    "wc_menu_cart",
    "wc_product_categories",
    "wc_cross_sells",
    "wc_upsells",
    "velocita_builder_resolve_inline_tags",
    "is_product_taxonomy",
    "woocommerce_order_review",
    "woocommerce_cart_totals",
    "'account'",
  ]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  const conditions = fs.readFileSync(path.join(root, "src/components/DisplayConditionsModal.tsx"), "utf8");
  for (const token of ["single_product", "shop", "cart", "checkout", "account"]) {
    if (!conditions.includes(token)) throw new Error(`DisplayConditionsModal sin ${token}`);
  }

  return "notices + account + stock + additional info + purchase summary + menu cart + categories + cross-sells/upsells + dynamic tags Woo";
});

check("37. P1-14 Role manager", () => {
  const phpSource = readPhpSource();
  for (const token of [
    "velocita_builder_role_permission_keys",
    "velocita_builder_get_role_permissions",
    "velocita_builder_user_can",
    "velocita_builder_render_roles_page",
    "velocita_role_permissions",
    "advanced_can_edit",
    "export_can_use",
    "import_can_use",
    "builder_can_use",
  ]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }
  if (!/function velocita_builder_ajax_save_design_system[\s\S]{0,700}velocita_builder_user_can\( 'design' \)/.test(phpSource)) {
    throw new Error("El diseño global no exige permiso de rol design");
  }
  if (!/function velocita_builder_ajax_import_kit[\s\S]{0,500}velocita_builder_user_can\( 'import' \)/.test(phpSource)) {
    throw new Error("La importación no exige permiso de rol import");
  }
  if (!/velocita_builder_user_can\( 'code', \$post_id \)[\s\S]{0,400}page_custom_css/.test(phpSource)) {
    throw new Error("El código por página no exige permiso code");
  }

  const app = readSourceGroup("src/App.tsx");
  for (const token of ["capabilities", "export_can_use", "import_can_use", "advanced_can_edit", "capabilities.design", "capabilities.import", "capabilities.export"]) {
    if (!app.includes(token)) throw new Error(`App.tsx sin ${token}`);
  }

  const header = fs.readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
  for (const token of ["{onToggleDesign &&", "{onToggleSiteSettings &&", "{onToggleTemplates &&", "{onRestore &&", "{onImportJson &&"]) {
    if (!header.includes(token)) throw new Error(`Header sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["advanced_can_edit", "code_can_edit", "inspectorTabs", "canEditCode"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  const settings = fs.readFileSync(path.join(root, "src/components/SiteSettingsPanel.tsx"), "utf8");
  for (const token of ["code_can_edit", "canEditCode", "disabled={!canEditCode}"]) {
    if (!settings.includes(token)) throw new Error(`SiteSettingsPanel sin ${token}`);
  }

  return "permisos por rol + UI condicional + export/import/código restringidos + enforcement servidor";
});

check("38. P1-15 Maintenance / Coming soon", () => {
  const theme = fs.readFileSync(path.join(root, "src/store/themeStore.ts"), "utf8");
  for (const token of ["MaintenanceSettings", "maintenance", 'mode: "maintenance"', "excludeAdmins"]) {
    if (!theme.includes(token)) throw new Error(`themeStore sin ${token}`);
  }

  const settings = fs.readFileSync(path.join(root, "src/components/SiteSettingsPanel.tsx"), "utf8");
  for (const token of ["Mantenimiento / Próximamente", "maintenance", "Excluir administradores", "Próximamente (200)"]) {
    if (!settings.includes(token)) throw new Error(`SiteSettingsPanel sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of [
    "velocita_builder_get_maintenance_settings",
    "velocita_builder_maintenance_redirect",
    "template_redirect",
    "velocita_builder_prepare_maintenance_assets",
    "site_maintenance_enabled",
    "site_maintenance_page",
    "maintenance",
    "Retry-After",
  ]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  const templatePath = path.join(root, "template-velocity-maintenance.php");
  if (!fs.existsSync(templatePath)) throw new Error("Falta template-velocity-maintenance.php");
  const template = fs.readFileSync(templatePath, "utf8");
  for (const token of ["velocita-maintenance-content", "velocita_builder_render_elements", "wp_head", "wp_footer"]) {
    if (!template.includes(token)) throw new Error(`Template maintenance sin ${token}`);
  }

  return "mantenimiento 503 + coming soon 200 + página builder + exclusión de administradores";
});

check("39. UX quick wins", () => {
  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  for (const token of ["Buscar bloque o widget", "velocita-recent-widgets", "keepWidgetsOpenRef", "Seleccionado:", "Resultados (", "Recientes"]) {
    if (!sidebar.includes(token)) throw new Error(`Sidebar sin ${token}`);
  }

  const app = readSourceGroup("src/App.tsx");
  if (!/const statusToSave = activePage\.status === "draft" \? "publish"/.test(app)) {
    throw new Error("Publicar no fuerza el estado publish en borradores");
  }

  const variables = fs.readFileSync(path.join(root, "src/components/VariablesManagerModal.tsx"), "utf8");
  for (const token of ["export_can_use", "import_can_use", "canExport", "canImport"]) {
    if (!variables.includes(token)) throw new Error(`VariablesManager sin ${token}`);
  }

  const header = fs.readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
  for (const token of ["HeaderMenu", "previewUrl", "Ver página publicada"]) {
    if (!header.includes(token)) throw new Error(`Header sin ${token}`);
  }
  // Los textos de interfaz pueden ir envueltos en __() (src/i18n.ts).
  for (const label of ["Global", "Más"]) {
    if (!header.includes(`label="${label}"`) && !header.includes(`label={__("${label}")}`)) throw new Error(`Header sin label="${label}"`);
  }

  const structure = fs.readFileSync(path.join(root, "src/components/StructurePanel.tsx"), "utf8");
  for (const token of ["Buscar en la estructura", "elementDisplayName", "countMatchingElements", "Sin coincidencias"]) {
    if (!structure.includes(token)) throw new Error(`StructurePanel sin ${token}`);
  }

  return "buscador de widgets + recientes + seguir añadiendo + publicar borrador + export/import restringidos + header agrupado + búsqueda estructura";
});

check("40. Section widget completo", () => {
  const panelPath = path.join(root, "src/components/inspector/SectionPanel.tsx");
  if (!fs.existsSync(panelPath)) throw new Error("Falta SectionPanel.tsx");
  const panel = fs.readFileSync(panelPath, "utf8");
  for (const token of ["Pantalla completa", "Contenido centrado", "Video de fondo", "Divisores de forma", "Enlace de sección", "backgroundVideoFallback", "shapeDividerHeight", "backgroundPosition", "flexWrap", "alignContent"]) {
    if (!panel.includes(token)) throw new Error(`SectionPanel sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  if (!sidebar.includes("SectionPanel")) throw new Error("Sidebar no usa SectionPanel");

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["shapeDividerHeight", "backgroundVideoFallback", "vb-section-overlay", "sectionLinkTarget"]) {
    if (!canvas.includes(token)) throw new Error(`Canvas sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of ["shapeDividerHeight", "backgroundVideoFallback", "vb-section-overlay", "align-content", "sectionLinkTarget"]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }

  return "layout flex/grid + fondos + video + overlay + divisores + enlace + responsive";
});

check("42. Bundle del editor: los chunks nunca importan la entrada", () => {
  // WordPress carga velocity-builder.js?ver=N. Si un chunk importara
  // "../velocity-builder.js" (sin ?ver) el navegador evaluaria la app dos
  // veces (stores/contextos duplicados) o usaria una copia vieja de la cache.
  const dir = path.join(root, "dist-wp/chunks");
  if (!fs.existsSync(dir)) return "sin build (omitido)";
  const offenders = fs.readdirSync(dir).filter((f) => f.endsWith(".js") && fs.readFileSync(path.join(dir, f), "utf8").includes("velocity-builder.js"));
  if (offenders.length) throw new Error(`chunks que importan la entrada: ${offenders.join(", ")}`);
  const entry = fs.readFileSync(path.join(root, "dist-wp/velocity-builder.js"), "utf8");
  if (entry.length > 5000) throw new Error("la entrada deberia ser una fachada minima (codigo en chunks/app-*.js)");
  return `${fs.readdirSync(dir).length} chunks sin dependencia de la entrada`;
});

check("41. Container widget completo", () => {
  const panelPath = path.join(root, "src/components/inspector/ContainerPanel.tsx");
  if (!fs.existsSync(panelPath)) throw new Error("Falta ContainerPanel.tsx");
  const panel = fs.readFileSync(panelPath, "utf8");
  for (const token of ["Caja centrada", "Ancho completo", "justifyItems", "rowGap", "columnGap", "wrap-reverse", "backgroundPosition", "Overlay", "alignSelf"]) {
    if (!panel.includes(token)) throw new Error(`ContainerPanel sin ${token}`);
  }

  const sidebar = readSourceGroup("src/components/Sidebar.tsx");
  if (!sidebar.includes("ContainerPanel")) throw new Error("Sidebar no usa ContainerPanel");
  if (sidebar.includes("ContainerLayoutPanel")) throw new Error("Sidebar aun usa ContainerLayoutPanel");

  const canvas = readSourceGroup("src/components/Canvas.tsx");
  for (const token of ["vb-drop-container", "justifyItems", "rowGap", "columnGap", "contentWidth"]) {
    const section = canvas.slice(canvas.indexOf("case ElementType.CONTAINER"), canvas.indexOf("case ElementType.TEMPLATE"));
    if (!section.includes(token)) throw new Error(`Canvas Container sin ${token}`);
  }

  const phpSource = readPhpSource();
  for (const token of ["row-gap", "column-gap", "justify-items", "justifyItems"]) {
    if (!phpSource.includes(token)) throw new Error(`PHP sin ${token}`);
  }
  const containerRegs = phpSource.match(/velocita_register_widget\( 'container'/g) || [];
  if (containerRegs.length !== 1) throw new Error(`container registrado ${containerRegs.length} veces`);

  return "layout flex/grid + gap fila/columna + justify-items + ancho + fondo + responsive";
});

let failed = 0;
console.log("\nVelocity — verificación de principios\n");
for (const result of results) {
  const icon = result.ok ? "PASS" : "FAIL";
  if (!result.ok) failed++;
  console.log(`[${icon}] ${result.name}`);
  console.log(`       ${result.detail}`);
}
console.log(`\nResumen: ${results.length - failed}/${results.length} comprobaciones OK\n`);
process.exit(failed ? 1 : 0);
