// Test HTML-to-Velocity converter
const fs = require("fs");
const path = require("path");

// Read the compiled JS to extract the converter
const js = fs.readFileSync(path.join(__dirname, "dist-wp", "velocita-builder.js"), "utf8");

// Extract convertHtmlToVelocity function
const match = js.match(/function convertHtmlToVelocity\(html\)\{[\s\S]*?return elements\}/);
if (!match) { console.log("Converter NOT FOUND in bundle!"); process.exit(1); }

// Create a fake document.createElement
global.document = { createElement: () => ({ innerHTML: "", children: [], getAttribute: () => "" }) };

// The converter uses DOMParser or innerHTML - let's test with simple HTML
// Since we can't run browser APIs, let's check if the function exists in the bundle
console.log("Converter found in bundle: YES");
console.log("Length:", match[0].length, "chars");
console.log("Function uses:", match[0].includes("innerHTML") ? "innerHTML" : "DOMParser");
console.log("Has getType:", match[0].includes("getType") ? "YES" : "NO");
console.log("Has parseStyle:", match[0].includes("parseStyle") ? "YES" : "NO");
console.log("Has section mapping:", match[0].includes('"section"') ? "YES" : "NO");
console.log("Has heading mapping:", match[0].includes('"heading"') ? "YES" : "NO");
console.log("Has button mapping:", match[0].includes('"button"') ? "YES" : "NO");
console.log("Has container mapping:", match[0].includes('"container"') ? "YES" : "NO");
console.log("html_block remaining:", (match[0].match(/html_block/g) || []).length, "references");
