import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'app/src/main/assets/vvvebjs/editor.html'), 'utf8');
const starter = fs.readFileSync(path.join(root, 'app/src/main/assets/vvvebjs/demo/damn-editor-starter/index.html'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const script = fs.readFileSync(path.join(root, 'scripts/copy-vvvebjs.mjs'), 'utf8');

assert.equal(pkg.devDependencies.vvvebjs, '2.0.9');
assert.match(html, /DamnEditor · VvvebJs Spike/);
assert.match(html, /demo\/damn-editor-starter\/index\.html/);
assert.doesNotMatch(html, /demo\/landing\/index\.html/);
assert.match(html, /\.save-btn, #showChangesBtn/);
assert.match(html, /href="\.\.\/index\.html" aria-label="Back to DamnEditor"/);
assert.match(html, /@media \(max-width: 480px\)/);
assert.match(html, /Vvveb\.Builder\.init/);
assert.match(html, /Vvveb\.Gui\.init/);
assert.match(html, /Vvveb\.TreeList\.init/);
assert.match(starter, /Build visually with DamnEditor/);
assert.match(script, /fs\.cpSync\(upstream, destination, \{ recursive: true \}\)/);
assert.match(script, /Back to DamnEditor/);
console.log('VvvebJs spike checks passed.');
