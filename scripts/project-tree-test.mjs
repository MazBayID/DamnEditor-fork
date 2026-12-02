import assert from "node:assert/strict";
import { buildProjectTree } from "../src/project-tree.mjs";

const tree = buildProjectTree([
  { path: "z-last.js", name: "z-last.js", type: "file", size: 12 },
  { path: "assets/icons/logo.svg", name: "logo.svg", type: "file", size: 40 },
  { path: "index.html", name: "index.html", type: "file", size: 20 },
  { path: "assets", name: "assets", type: "folder" },
  { path: "styles", name: "styles", type: "folder" },
  { path: "styles/main.css", name: "main.css", type: "file", size: 50 },
  { path: "assets/icons", name: "icons", type: "folder" }
]);

assert.deepEqual(tree.map(node => node.name), ["assets", "styles", "index.html", "z-last.js"]);
assert.equal(tree[0].children[0].name, "icons");
assert.equal(tree[0].children[0].children[0].name, "logo.svg");
assert.equal(tree[1].children[0].name, "main.css");

const orphanTree = buildProjectTree([
  { path: "missing/nested/file.txt", name: "file.txt", type: "file" }
]);
assert.equal(orphanTree[0].name, "missing");
assert.equal(orphanTree[0].synthetic, true);
assert.equal(orphanTree[0].children[0].name, "nested");
assert.equal(orphanTree[0].children[0].children[0].name, "file.txt");

assert.deepEqual(buildProjectTree([]), []);
console.log("Project file tree tests passed.");
