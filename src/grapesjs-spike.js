import grapesjs from 'grapesjs';
import 'grapesjs/dist/css/grapes.min.css';
import './grapesjs-spike.css';

const status = document.querySelector('#spike-status');
const htmlSource = document.querySelector('#html-source');
const cssSource = document.querySelector('#css-source');

const starterHtml = `
  <main class="demo-page">
    <section class="hero">
      <h1>Visual-first editing</h1>
      <p>GrapesJS is being evaluated inside DamnEditor's Android WebView.</p>
      <a class="cta" href="#details">Explore the page</a>
    </section>
    <section id="details" class="details">
      <h2>One model, two views</h2>
      <p>Try selecting, moving, styling, and editing these components.</p>
    </section>
  </main>
`;
const starterCss = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, sans-serif; color: #20242c; }
  .demo-page { max-width: 900px; margin: 0 auto; padding: 24px; }
  .hero { padding: 36px 28px; border-radius: 16px; background: #edf3ff; }
  h1 { font-size: clamp(28px, 5vw, 44px); margin: 0 0 12px; }
  p { line-height: 1.6; }
  .cta { display: inline-block; margin-top: 10px; padding: 11px 16px; color: white; background: #245da8; border-radius: 8px; text-decoration: none; }
  .details { padding: 28px 4px; }
`;

const editor = grapesjs.init({
  container: '#gjs',
  height: '100%',
  width: 'auto',
  fromElement: false,
  storageManager: false,
  noticeOnUnload: false,
  autorender: true,
  components: starterHtml,
  style: starterCss,
  parser: {
    options: {
      allowScripts: false,
      allowUnsafeAttr: false
    }
  },
  canvas: {
    styles: []
  },
  blockManager: {
    appendTo: '#blocks'
  }
});

editor.BlockManager.add('de-section', {
  label: 'Section',
  category: 'DamnEditor',
  content: '<section style="padding:24px"><h2>New section</h2><p>Section content</p></section>'
});
editor.BlockManager.add('de-card', {
  label: 'Card',
  category: 'DamnEditor',
  content: '<article style="padding:18px;border:1px solid #d6dce6;border-radius:12px"><h3>Card title</h3><p>Card description</p></article>'
});
editor.BlockManager.add('de-button', {
  label: 'Button',
  category: 'DamnEditor',
  content: '<a href="#" style="display:inline-block;padding:10px 16px;background:#245da8;color:#fff;border-radius:8px">Button</a>'
});

function refreshSource() {
  htmlSource.value = editor.getHtml();
  cssSource.value = editor.getCss();
}
function report(message, isError = false) {
  status.textContent = message;
  status.dataset.state = isError ? 'error' : 'ok';
}

document.querySelector('#refresh-source').addEventListener('click', () => {
  refreshSource();
  report('Export refreshed from the GrapesJS component model.');
});

document.querySelector('#apply-source').addEventListener('click', () => {
  const html = htmlSource.value;
  const css = cssSource.value;
  try {
    if (/<\\s*(?:script|iframe|object|embed)\\b/i.test(html)
      || /\\son[a-z]+\\s*=/i.test(html)
      || /(?:href|src)\\s*=\\s*[\"']?\\s*javascript:/i.test(html)) {
      throw new Error('Scripts, embedded content, inline event handlers, and javascript: URLs are unsupported in this spike.');
    }
    // Parse first with scripts and unsafe inline event attributes disabled.
    // Only commit the parsed result after parsing completes.
    const parsed = editor.Parser.parseHtml(html, {
      allowScripts: false,
      allowUnsafeAttr: false
    });
    const nextHtml = typeof parsed === 'string' ? parsed : parsed.html;
    if (typeof nextHtml !== 'string' || !nextHtml.trim()) {
      throw new Error('The HTML parser returned no usable document.');
    }
    editor.setComponents(nextHtml);
    const parsedCss = typeof parsed === 'object' && parsed ? parsed.css || '' : '';
    editor.setStyle([parsedCss, css].filter(Boolean).join('\n'));
    refreshSource();
    report('Source applied. Compare the exported HTML/CSS to inspect normalization and fidelity.');
  } catch (error) {
    report('Source was not applied: ' + error.message, true);
  }
});

editor.on('update', () => {
  report('Canvas changed. Use Refresh export to inspect the generated HTML/CSS.');
});

refreshSource();
report('GrapesJS initialized. Try the canvas and source round-trip controls.');
