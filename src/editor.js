import { basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { createSaveController } from "./save-controller.mjs";
import { mountDictionary } from "./dictionary.js";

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
const consoleToggle = document.querySelector("#console-toggle");
const consolePanel = document.querySelector("#preview-console");
const consoleOutput = document.querySelector("#console-output");
const consoleCount = document.querySelector("#console-count");
const consoleEntries = [];
const pendingRequests = new Map();
let requestSequence = 0;
let previewTimer = 0;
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

const saveController = createSaveController({
  write: (content, revision) => nativeRequest("save-file", {
    path: entryPath,
    content,
    revision
  }),
  getContent: getDocument,
  onStatus: setSaveStatus,
  onRecovery: content => {
    try {
      if (content === null) localStorage.removeItem("damneditor:recovery:index.html");
      else localStorage.setItem("damneditor:recovery:index.html", content);
    } catch (_) {}
  }
});

function renderPreview() {
  const source = getDocument();
  const diagnostics = `<script>
    (function() {
      function send(level, values) {
        var message = values.map(function(value) {
          if (typeof value === "string") return value;
          if (value instanceof Error) return value.name + ": " + value.message;
          try {
            var encoded = JSON.stringify(value);
            return encoded === undefined ? String(value) : encoded;
          } catch (_) { return String(value); }
        }).join(" ");
        parent.postMessage({type:"damneditor-console", level:level, message:message.slice(0, 4000), timestamp:Date.now()}, "*");
      }
      ["log", "info", "warn", "error"].forEach(function(level) {
        var original = console[level];
        console[level] = function() {
          send(level, Array.prototype.slice.call(arguments));
          if (original) original.apply(console, arguments);
        };
      });
      window.addEventListener("error", function(event) {
        var message = event.message || "Script error";
        send("error", [message]);
        parent.postMessage({type:"damneditor-preview-error", message:message}, "*");
      });
      window.addEventListener("unhandledrejection", function(event) {
        var message = String(event.reason);
        send("error", ["Unhandled promise rejection:", message]);
        parent.postMessage({type:"damneditor-preview-error", message:message}, "*");
      });
    })();
  </script>`;
  let html = source;
  const headPattern = /<head(?:\s[^>]*)?>/i;
  if (headPattern.test(html)) {
    html = html.replace(headPattern, match => match + diagnostics);
  } else {
    const doctype = html.match(/<!doctype[^>]*>/i);
    const diagnosticHead = "<head>" + diagnostics + "</head>";
    html = doctype
      ? html.replace(doctype[0], doctype[0] + diagnosticHead)
      : diagnosticHead + html;
  }
  previewError.hidden = true;
  clearConsole();
  preview.srcdoc = html;
}

function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(renderPreview, 180);
}

function updatePreviewError(message) {
  previewError.textContent = message;
  previewError.hidden = false;
}

function clearConsole() {
  consoleEntries.length = 0;
  consoleCount.textContent = "0";
  consoleOutput.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "console-empty";
  empty.textContent = "No messages yet.";
  consoleOutput.append(empty);
}

function addConsoleEntry(level, message, timestamp) {
  const safeLevel = ["log", "info", "warn", "error"].includes(level) ? level : "log";
  const entry = { level: safeLevel, message: String(message || "").slice(0, 4000), timestamp: Number(timestamp) || Date.now() };
  consoleEntries.push(entry);
  if (consoleEntries.length > 200) {
    consoleEntries.shift();
    consoleOutput.firstElementChild?.remove();
  }
  consoleCount.textContent = String(consoleEntries.length);
  if (consoleOutput.querySelector(".console-empty")) consoleOutput.replaceChildren();
  const row = document.createElement("div");
  row.className = "console-entry " + entry.level;
  const time = document.createElement("span");
  time.className = "console-time";
  time.textContent = new Date(entry.timestamp).toLocaleTimeString();
  const text = document.createElement("span");
  text.textContent = entry.message;
  row.append(time, text);
  consoleOutput.append(row);
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

function setConsoleOpen(open) {
  consolePanel.hidden = !open;
  consoleToggle.setAttribute("aria-expanded", String(open));
}

consoleToggle.addEventListener("click", () => setConsoleOpen(consolePanel.hidden));
document.querySelector("#console-close").addEventListener("click", () => setConsoleOpen(false));
document.querySelector("#console-clear").addEventListener("click", clearConsole);
clearConsole();

window.addEventListener("message", event => {
  if (event.source !== preview.contentWindow || !event.data || typeof event.data !== "object") return;
  if (event.data.type === "damneditor-console") {
    if (!["log", "info", "warn", "error"].includes(event.data.level)) return;
    addConsoleEntry(event.data.level, event.data.message, event.data.timestamp);
  } else if (event.data.type === "damneditor-preview-error") {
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
  try {
    recoveryContent = localStorage.getItem("damneditor:recovery:index.html") || "";
  } catch (_) {}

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
          saveController.markDirty();
          schedulePreview();
        })
      ]
    }),
    parent: document.querySelector("#editor-host")
  });

  renderPreview();
  mountDictionary({ getEditor: () => editor });
  if (recoveryContent && recoveryContent !== savedContent) {
    saveController.markDirty();
  } else if (recoveryContent) {
    try { localStorage.removeItem("damneditor:recovery:index.html"); } catch (_) {}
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
  void saveController.flushNow();
});
window.addEventListener("beforeunload", () => {
  if (editor) {
    try { localStorage.setItem("damneditor:recovery:index.html", getDocument()); } catch (_) {}
  }
});

initializeEditor();
