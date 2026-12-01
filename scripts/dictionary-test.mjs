import assert from "node:assert/strict";
import { dictionaryEntries, namedColors } from "../src/dictionary-data.js";
import { colorFormats } from "../src/dictionary.js";

const categories = new Set(dictionaryEntries.map(entry => entry.category));
for (const category of ["HTML", "CSS", "JavaScript"]) {
  assert.ok(categories.has(category), `Missing ${category} dictionary category`);
}
assert.ok(dictionaryEntries.length >= 40, "Dictionary should include a useful learning reference set");

const cssNames = dictionaryEntries.filter(entry => entry.category === "CSS").map(entry => entry.name);
for (const property of ["font-size", "text-align", "display", "position", "justify-content", "grid-template-columns", "background-color"]) {
  assert.ok(cssNames.some(name => name.includes(property)), `Missing CSS reference: ${property}`);
}
for (const entry of dictionaryEntries) {
  assert.ok(entry.description && entry.description.length > 15, `Missing Indonesian explanation for ${entry.name}`);
  assert.ok(entry.syntax, `Missing syntax for ${entry.name}`);
  assert.ok(entry.example, `Missing example for ${entry.name}`);
}
assert.equal(Object.keys(namedColors).length, 148, "Include all 148 standard CSS named colors");
for (const [name, hex] of Object.entries(namedColors)) {
  assert.match(name, /^[a-z]+$/, `Invalid CSS color keyword: ${name}`);
  assert.match(hex, /^#[0-9A-F]{6}$/, `Invalid HEX value for ${name}`);
}
for (const name of ["rebeccapurple", "cornflowerblue", "transparent"]) {
  if (name === "transparent") continue;
  assert.ok(namedColors[name], `Missing expected CSS named color: ${name}`);
}
assert.equal(colorFormats("#6495ed", 0.4).rgba, "rgba(100, 149, 237, 0.4)");
assert.equal(colorFormats("#6495ed", 0.4).hsla.endsWith(", 0.4)"), true);
console.log(`DamnEditor dictionary tests passed: ${dictionaryEntries.length} learning entries and ${Object.keys(namedColors).length} named colors.`);
