import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const upstream = path.join(root, 'node_modules', 'vvvebjs');
const destination = path.join(root, 'app', 'src', 'main', 'assets', 'vvvebjs');

if (!fs.existsSync(path.join(upstream, 'editor.html'))) {
  throw new Error('VvvebJs 2.0.9 package is missing editor.html');
}

fs.rmSync(destination, { recursive: true, force: true });
fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.cpSync(upstream, destination, { recursive: true });

const sampleDirectory = path.join(destination, 'demo', 'damn-editor-starter');
fs.mkdirSync(sampleDirectory, { recursive: true });
fs.writeFileSync(path.join(sampleDirectory, 'index.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>DamnEditor VvvebJs test page</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, sans-serif; color: #172033; background: #f4f7fb; }
    .hero { padding: 48px 24px; background: linear-gradient(135deg, #172b4d, #2864a5); color: white; }
    .hero h1 { margin: 0 0 12px; font-size: clamp(28px, 5vw, 48px); }
    .hero p { max-width: 620px; line-height: 1.65; }
    .button { display: inline-block; margin-top: 12px; padding: 12px 18px; border-radius: 9px; background: white; color: #17345b; text-decoration: none; }
    .content { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; padding: 24px; }
    .card { padding: 20px; border: 1px solid #dce3ed; border-radius: 12px; background: white; }
  </style>
</head>
<body>
  <header class="hero">
    <h1>Build visually with DamnEditor</h1>
    <p>Test selecting elements, changing text and styles, adding components, arranging sections, and switching responsive previews.</p>
    <a class="button" href="#features">Explore components</a>
  </header>
  <main id="features" class="content">
    <article class="card"><h2>Visual canvas</h2><p>Select and edit page elements directly.</p></article>
    <article class="card"><h2>Reusable blocks</h2><p>Insert structured page sections and components.</p></article>
    <article class="card"><h2>Responsive layout</h2><p>Inspect the page at different viewport sizes.</p></article>
  </main>
</body>
</html>`, 'utf8');

const editorPath = path.join(destination, 'editor.html');
let editor = fs.readFileSync(editorPath, 'utf8');
const defaultPagesPattern = /\tlet defaultPages = \{[\s\S]*?\n\tlet pages = defaultPages;/;
if (!defaultPagesPattern.test(editor)) {
  throw new Error('Could not locate the pinned VvvebJs defaultPages initialization');
}
editor = editor.replace(defaultPagesPattern, `\tlet defaultPages = {
    "damn-editor-starter": {
      name: "damn-editor-starter",
      filename: "index.html",
      file: "demo/damn-editor-starter/index.html",
      url: "demo/damn-editor-starter/index.html",
      title: "DamnEditor starter page",
      folder: null,
      description: "Local in-memory WebView evaluation page"
    }
  };
  let pages = defaultPages;`);

const menuButton = '<button class="btn px-2 menu-toggle"';
if (!editor.includes(menuButton)) {
  throw new Error('Could not locate the VvvebJs top-panel menu button for navigation insertion');
}
editor = editor.replace(menuButton, '<a class="btn btn-light btn-sm damn-editor-back" href="../index.html" aria-label="Back to DamnEditor" title="Back to DamnEditor">←</a>\n            ' + menuButton);
editor = editor.replace('<title>VvvebJs</title>', '<title>DamnEditor · VvvebJs Spike</title>');
editor = editor.replace('</head>', `<style>
  .save-btn, #showChangesBtn { display: none !important; }
  .damn-editor-back {
    min-width: 36px;
    min-height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 10px;
    margin-right: 4px;
    text-decoration: none;
    font-size: 18px;
    font-weight: 700;
    line-height: 1;
  }
  @media (max-width: 480px) {
    #top-panel { gap: 2px; }
    #top-panel .damn-editor-back { min-width: 34px; padding: 0 8px; }
    #top-panel .btn-group { margin-right: 2px !important; }
  }
</style>
</head>`);
fs.writeFileSync(editorPath, editor, 'utf8');

console.log('Copied pinned VvvebJs 2.0.9 assets, prepared a local starter page, and added an in-editor return link.');
