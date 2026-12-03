import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const stale=[
  "app/src/main/assets/vvvebjs",
  "app/src/main/assets/editor.bundle.js",
  "app/src/main/assets/editor.bundle.css",
  "app/src/main/assets/grapesjs-spike.html",
  "app/src/main/assets/grapesjs-spike.bundle.js",
  "app/src/main/assets/grapesjs-spike.bundle.css",
  "app/src/main/assets/visual-prototype.html",
  "app/src/main/assets/visual-prototype.css",
  "app/src/main/assets/visual-prototype.js"
];
for(const relative of stale)fs.rmSync(path.join(root,relative),{recursive:true,force:true});
console.log("Removed stale legacy editor assets.");
