import { basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";

const entryPath = "index.html";
const starter = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My first page</title>
</head>
<body>
  <main>
    <h1>Hello, web.</h1>
    <p>Change the HTML and watch the preview update.</p>
  </main>
</body>
</html>
`;

const saveState = document.querySelector("#save-state");
const saveLabel = document.querySelector("#save-label");
const preview = document.querySelector("#preview");
const previewError = document.querySelector("#preview-error");
const pendingRequests = new Map();
let requestSequence = 0;
let saveTimer = 0;
let previewTimer = 0;
let revision = 0;
let savedRevision = 0;
let savingRevision = -1;
let saving = false;
let editor;

window.DamnEditorNative.addEventListener("message", event => {
  try {
    const response = JSON.parse(event.data);
    const pending = pendingRequests.get(response.id);
    if (!pending) return;
    pendingRequests.delete(response.id);
    clearTimeout(pending.timeout);
    if (response.ok) pending.resolve(response.data || {});
    else pending.reject(new Error(response.error || "Storage operation failed"));
  } catch (_) {}
});

function nativeRequest(action, payload = {}) {
  return new Promise((resolve, reject) => {
    const id = "request-" + (++requestSequence);
    const timeout = setTimeout(() => {
      pendingRequests.delete(id);
      reject(new Error("Storage request timed out"));
    }, 20000);
    pendingRequests.set(id, { resolve, reject, timeout });
    try {
      window.DamnEditorNative.postMessage(JSON.stringify({ id, action, ...payload }));
    } catch (error) {
      clearTimeout(timeout);
      pendingRequests.delete(id);
      reject(error);
    }
  });
}

function setSaveStatus(status, message) {
  saveState.className = "save-state" + (status === "saving" ? " saving" : status === "error" ? " error" : "");
  saveLabel.textContent = message;
}

function getDocument() {
  return editor.state.doc.toString();
}

function renderPreview() {
  const source = getDocument();
  const diagnostics = `<script>
    window.addEventListener("error", function(event) {
      parent.postMessage({type:"damneditor-preview-error", message:event.message || "Script error"}, "*");
    });
    window.addEventListener("unhandledrejection", function(event) {
      parent.postMessage({type:"damneditor-preview-error", message:String(event.reason)}, "*");
    });
  <\/script>`;
  let html = source;
  if (/<head(?:\\s[^>]*)?>/i.test(html)) {
    html = html.replace(/<head(?:\\s[^>]*)?>/i, match => match + diagnostics);
  } else {
    html = diagnostics + html;
  }
  previewError.hidden = true;
  preview.srcdoc = html;
}

function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(renderPreview, 180);
}

function scheduleSave(delay = 400) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveLatest, delay);
}

function saveLatest() {
  if (saving || savedRevision === revision) return;
  const targetRevision = revision;
  const content = getDocument();
  saving = true;
  savingRevision = targetRevision;
  setSaveStatus("saving", "Saving");
  nativeRequest("save-file", { path: entryPath, content, revision: targetRevision })
    .then(() => window.onNativeSaveResult(targetRevision, true))
    .catch(() => window.onNativeSaveResult(targetRevision, false));
}

window.onNativeSaveResult = (targetRevision, success) => {
  if (targetRevision !== savingRevision) return;
  saving = false;
  savingRevision = -1;
  if (success) {
    savedRevision = Math.max(savedRevision, targetRevision);
    if (savedRevision === revision) {
      try { localStorage.removeItem("damneditor:recovery:index.html"); } catch (_) {}
      setSaveStatus("saved", "Saved");
    } else {
      setSaveStatus("saving", "Saving");
      scheduleSave(0);
    }
  } else {
    setSaveStatus("error", "Save failed");
    try { localStorage.setItem("damneditor:recovery:index.html", getDocument()); } catch (_) {}
  }
};

function updatePreviewError(message) {
  previewError.textContent = message;
  previewError.hidden = false;
}
window.addEventListener("message", event => {
  if (event.data?.type === "damneditor-preview-error") {
    updatePreviewError(event.data.message || "Preview error");
  }
});

async function initializeEditor() {
  let savedContent = "";
  try {
    const result = await nativeRequest("read-file", { path: entryPath });
    savedContent = result.content || "";
  } catch (error) {
    setSaveStatus("error", "Storage unavailable");
    updatePreviewError(error.message);
  }
  let recoveryContent = "";
  try { recoveryContent = localStorage.getItem("damneditor:recovery:index.html") || ""; } catch (_) {}
  const initial = recoveryContent || savedContent || starter;

  editor = new EditorView({
    state: EditorState.create({
      doc: initial,
      extensions: [
        basicSetup,
        html(),
        EditorView.lineWrapping,
        EditorView.updateListener.of(update => {
          if (!update.docChanged) return;
          revision += 1;
          setSaveStatus("saving", "Unsaved changes");
          try { localStorage.setItem("damneditor:recovery:index.html", getDocument()); } catch (_) {}
          scheduleSave();
          schedulePreview();
        })
      ]
    }),
    parent: document.querySelector("#editor-host")
  });

  renderPreview();
  if (recoveryContent && recoveryContent !== savedContent) {
    revision = 1;
    scheduleSave(0);
  }
}

const workspace = document.querySelector("#workspace");
const splitter = document.querySelector("#splitter");
let dragging = false;
splitter.addEventListener("pointerdown", event => {
  dragging = true;
  splitter.setPointerCapture(event.pointerId);
});
splitter.addEventListener("pointermove", event => {
  if (!dragging) return;
  const landscape = matchMedia("(orientation: landscape) and (min-width: 700px)").matches;
  const bounds = workspace.getBoundingClientRect();
  const position = landscape ? event.clientX - bounds.left : event.clientY - bounds.top;
  const total = landscape ? bounds.width : bounds.height;
  const ratio = Math.max(28, Math.min(78, position / total * 100));
  workspace.style.setProperty("--editor-size", ratio + "%");
});
function stopDragging() { dragging = false; }
splitter.addEventListener("pointerup", stopDragging);
splitter.addEventListener("pointercancel", stopDragging);
splitter.addEventListener("keydown", event => {
  if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  const current = parseFloat(getComputedStyle(workspace).getPropertyValue("--editor-size")) || 56;
  const increase = event.key === "ArrowDown" || event.key === "ArrowRight";
  workspace.style.setProperty("--editor-size", Math.max(28, Math.min(78, current + (increase ? 3 : -3))) + "%");
});

window.addEventListener("pagehide", () => {
  clearTimeout(saveTimer);
  if (savedRevision !== revision) saveLatest();
});
window.addEventListener("beforeunload", () => {
  if (editor && savedRevision !== revision) {
    try { localStorage.setItem("damneditor:recovery:index.html", getDocument()); } catch (_) {}
  }
});

initializeEditor();
