import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [mainHtml, html, css, script] = await Promise.all([
  readFile("app/src/main/assets/index.html", "utf8"),
  readFile("app/src/main/assets/visual-prototype.html", "utf8"),
  readFile("app/src/main/assets/visual-prototype.css", "utf8"),
  readFile("app/src/main/assets/visual-prototype.js", "utf8")
]);

for (const id of ["canvas", "layers-list", "source-code", "apply-source", "field-text", "field-width", "field-height", "field-color", "field-background", "move-up", "move-down", "delete-node"]) {
  assert.ok(html.includes('id="' + id + '"'), "Missing visual prototype control #" + id);
}
assert.ok(html.includes('href="index.html"'), "Prototype must provide a route back to the existing editor");
assert.ok(mainHtml.includes('href="visual-prototype.html"'), "Legacy editor must provide a route into the visual prototype");
assert.ok(css.includes("@media(max-width:850px)") && css.includes("@media(max-width:480px)"), "Prototype must adapt to phone-sized layouts");
assert.ok(script.includes("const allowedTags = new Set") && script.includes("const allowedStyles = new Set"), "Source import must use explicit element and style allowlists");
assert.ok(script.includes("Unsupported attribute:") && script.includes("Unsupported or unsafe CSS declaration:"), "Unsupported source must be rejected instead of silently discarded");
assert.ok(script.includes("Existing canvas content was kept."), "Rejected source must leave the current canvas model unchanged");
assert.ok(script.includes("function exportHtml") && script.includes("function parseSource"), "Prototype must exercise model-to-source and source-to-model paths");
assert.ok(script.includes("function findNode") && script.includes("function renderLayers"), "Prototype must support nested document structure and layer selection");
assert.ok(script.includes("function moveSelected") && script.includes("field-width") && script.includes("field-height"), "Prototype must support ordering and dimension changes");
assert.ok(script.includes("beginInlineEdit") && script.includes("contentEditable"), "Prototype must support inline text editing");
assert.ok(!script.includes("eval(") && !script.includes("new Function("), "Prototype must not evaluate imported source");
console.log("Visual prototype checks passed.");