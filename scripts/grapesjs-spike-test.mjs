import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'app/src/main/assets/grapesjs-spike.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'src/grapesjs-spike.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/grapesjs-spike.css'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

assert.match(html, /grapesjs-spike\.bundle\.css/);
assert.match(html, /grapesjs-spike\.bundle\.js/);
assert.match(html, /visual-prototype\.html/);
assert.match(js, /storageManager:\s*false/);
assert.match(js, /allowScripts:\s*false/);
assert.match(js, /allowUnsafeAttr:\s*false/);
assert.match(js, /editor\.getHtml\(\)/);
assert.match(js, /editor\.getCss\(\)/);
assert.match(js, /editor\.Parser\.parseHtml/);
assert.match(js, /editor\.setComponents/);
assert.match(js, /editor\.setStyle/);
assert.doesNotMatch(js, /eval\s*\(|new Function\s*\(/);
assert.match(css, /@media \(max-width: 680px\)/);
assert.match(pkg.devDependencies.grapesjs, /^0\.23\.9$/);
assert.match(pkg.scripts.build, /grapesjs-spike\.js/);
console.log('GrapesJS spike checks passed.');
