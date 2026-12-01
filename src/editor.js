import { basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";

const initialCode = {
  html: `<main class="card">
  <p class="eyebrow">YOUR WORKSPACE</p>
  <h1>Hello, web.</h1>
  <p>Edit the code and see your changes here.</p>
  <button id="hello">Test interaction</button>
  <p id="message"></p>
</main>`,
  css: `:root {
  font-family: system-ui, sans-serif;
  color: #f4f6fb;
  background: #111827;
}

body {
  min-height: 100vh;
  display: grid;
  place-items: center;
  margin: 0;
}

.card {
  width: min(82%, 420px);
  padding: 28px;
  border: 1px solid #334155;
  border-radius: 18px;
  background: #1e293b;
}

.eyebrow { color: #38bdf8; letter-spacing: .16em; font-size: 12px; }
button { padding: 10px 14px; border: 0; border-radius: 9px; background: #38bdf8; color: #082f49; }`,
  javascript: `document.querySelector("#hello").addEventListener("click", () => {
  document.querySelector("#message").textContent = "JavaScript is running!";
});`
};

const storageKey = "damneditor:draft:v1";
const defaults = initialCode;
let restored = defaults;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
  if (saved && saved.files && typeof saved.files.html === "string" &&
      typeof saved.files.css === "string" && typeof saved.files.javascript === "string") {
    restored = saved.files;
  }
} catch (_) {}

const langExtensions = { html: html(), css: css(), javascript: javascript() };
const editorTheme = EditorView.theme({
  "&": { height: "100%", backgroundColor: "#0d1425", color: "#dbeafe", fontSize: "12px" },
  ".cm-scroller": { fontFamily: "'Roboto Mono', 'SFMono-Regular', Consolas, monospace", lineHeight: "1.65", overflow: "auto" },
  ".cm-gutters": { backgroundColor: "#0d1425", color: "#52617a", border: "none" },
  ".cm-activeLine": { backgroundColor: "#172238" },
  ".cm-activeLineGutter": { backgroundColor: "#172238" },
  ".cm-cursor": { borderLeftColor: "#7dd3fc" },
  ".cm-selectionBackground": { backgroundColor: "#26486b !important" },
  "&.cm-focused .cm-selectionBackground": { backgroundColor: "#26486b !important" }
}, { dark: true });

const editorViews = {};
for (const language of Object.keys(initialCode)) {
  const host = document.querySelector(`#editor-${language}`);
  editorViews[language] = new EditorView({
    state: EditorState.create({
      doc: restored[language],
      extensions: [basicSetup, langExtensions[language], editorTheme, EditorView.updateListener.of(update => {
        if (update.docChanged) { schedulePreview(); scheduleSave(); }
      })]
    }),
    parent: host
  });
}

const fileNames = { html: "index.html", css: "styles.css", javascript: "script.js" };
let activeLanguage = "html";
let previewTimer;\nlet saveTimer;

function activeCode(language) { return editorViews[language].state.doc.toString(); }

function setSaveStatus(message, isError = false) {
  const status = document.querySelector("#save-status");
  status.textContent = message;
  status.classList.toggle("error", isError);
}
function saveDraft() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      version: 1,
      updatedAt: new Date().toISOString(),
      files: {
        html: activeCode("html"),
        css: activeCode("css"),
        javascript: activeCode("javascript")
      }
    }));
    setSaveStatus("Saved locally");
  } catch (error) {
    setSaveStatus("Storage unavailable", true);
  }
}
function scheduleSave() {
  setSaveStatus("Unsaved changes");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 500);
}
window.addEventListener("pagehide", saveDraft);

function renderPreview() {
  const htmlCode = activeCode("html");
  const cssCode = activeCode("css");
    const jsCode = activeCode("javascript").replaceAll("</script", "<\\\\/script");
  const source = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${cssCode}</style></head>
<body>${htmlCode}<script>${jsCode}<\\/script></body>
</html>`;
  document.querySelector("#preview").srcdoc = source;
}
function schedulePreview() { clearTimeout(previewTimer); previewTimer = setTimeout(renderPreview, 250); }

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  activeLanguage = tab.dataset.language;
  Object.entries(editorViews).forEach(([language, view]) => {
    view.dom.parentElement.classList.toggle("hidden", language !== activeLanguage);
  });
  document.querySelectorAll(".tab").forEach(item => item.classList.toggle("active", item === tab));
  document.querySelector("#file-label").textContent = fileNames[activeLanguage];
  editorViews[activeLanguage].focus();
}));

document.querySelector("#run-button").addEventListener("click", renderPreview);

const workspace = document.querySelector("#workspace");
const resizeHandle = document.querySelector("#resize-handle");
let dragging = false;
resizeHandle.addEventListener("pointerdown", event => {
  dragging = true;
  resizeHandle.setPointerCapture(event.pointerId);
});
resizeHandle.addEventListener("pointermove", event => {
  if (!dragging) return;
  if (window.innerWidth >= 760) {
    const ratio = Math.max(.25, Math.min(.75, event.clientX / window.innerWidth));
    workspace.style.gridTemplateColumns = `${ratio * 100}% 7px ${(1-ratio) * 100}%`;
  } else {
    const ratio = Math.max(.25, Math.min(.75, (event.clientY - 54) / (window.innerHeight - 54)));
    workspace.style.gridTemplateRows = `${ratio * 100}% 7px ${(1-ratio) * 100}%`;
  }
});
resizeHandle.addEventListener("pointerup", () => dragging = false);
resizeHandle.addEventListener("pointercancel", () => dragging = false);

renderPreview();
