import assert from "node:assert/strict";
import { buildProjectTree, filterProjectTree, getProjectTreeIcon, isActiveProjectFilePath } from "../src/project-tree.mjs";

const tree = buildProjectTree([
  { path: "z-last.js", name: "z-last.js", type: "file", size: 12 },
  { path: "assets/icons/logo.svg", name: "logo.svg", type: "file", size: 40 },
  { path: "index.html", name: "index.html", type: "file", size: 20 },
  { path: "assets", name: "assets", type: "folder" },
  { path: "styles", name: "styles", type: "folder" },
  { path: "styles/main.css", name: "main.css", type: "file", size: 50 },
  { path: "assets/icons", name: "icons", type: "folder" },
  { path: ".gitignore", name: ".gitignore", type: "file" },
  { path: "assets/.cache/hidden.json", name: "hidden.json", type: "file" }
]);

assert.deepEqual(tree.map(node => node.name), ["assets", "styles", ".gitignore", "index.html", "z-last.js"]);
const assetsChildren = tree[0].children;
const iconsFolder = assetsChildren.find(node => node.name === "icons");
assert.equal(iconsFolder.name, "icons");
assert.equal(iconsFolder.children[0].name, "logo.svg");
assert.equal(tree[1].children[0].name, "main.css");

const orphanTree = buildProjectTree([
  { path: "missing/nested/file.txt", name: "file.txt", type: "file" }
]);
assert.equal(orphanTree[0].name, "missing");
assert.equal(orphanTree[0].synthetic, true);
assert.equal(orphanTree[0].children[0].name, "nested");
assert.equal(orphanTree[0].children[0].children[0].name, "file.txt");

assert.deepEqual(buildProjectTree([]), []);
assert.deepEqual(filterProjectTree(tree, "logo").map(node => node.name), ["assets"]);
assert.equal(filterProjectTree(tree, "logo")[0].children[0].children[0].name, "logo.svg");
const visibleTree = filterProjectTree(tree, "", false);
assert.equal(visibleTree.some(node => node.name.startsWith(".")), false);
assert.equal(visibleTree.find(node => node.name === "assets").children.some(node => node.name === ".cache"), false);
assert.equal(getProjectTreeIcon({ name: "index.html", type: "file" }).type, "html");
assert.equal(getProjectTreeIcon({ name: "main.css", type: "file" }).label, "#");
assert.equal(getProjectTreeIcon({ name: "assets", type: "folder" }, true).type, "folder-open");
console.log("Project file tree tests passed.");

assert.equal(isActiveProjectFilePath("index.html", "index.html"), true);
assert.equal(isActiveProjectFilePath("pages/index.html", "pages/index.html"), true);
assert.equal(isActiveProjectFilePath("pages/index.html", "index.html"), false,
  "Nested files with the same basename must not be marked active");
assert.equal(isActiveProjectFilePath("/pages\\\\index.html/", "pages/index.html"), true,
  "Active file matching must normalize relative path separators");
