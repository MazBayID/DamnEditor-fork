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

const projectsKey = "damneditor:projects:v1";
const activeProjectKey = "damneditor:active-project:v1";
const defaults = initialCode;
const emptyFiles = { html: `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>New project</title></head>
<body>
  <h1>Hello, world!</h1>
</body>
</html>`, css: "", javascript: "" };
let projects = [];
let activeProjectId = "default";
let restored = defaults;
function validFiles(files) {
  return files && typeof files.html === "string" && typeof files.css === "string" && typeof files.javascript === "string";
}
try {
  projects = JSON.parse(localStorage.getItem(projectsKey) || "[]");
  if (!Array.isArray(projects)) projects = [];
} catch (_) { projects = []; }
if (!projects.length) {
  let draft = null;
  try { draft = JSON.parse(localStorage.getItem("damneditor:draft:v1") || "null"); } catch (_) {}
  projects = [{ id: "default", name: "Untitled project", files: validFiles(draft?.files) ? draft.files : defaults, updatedAt: new Date().toISOString() }];
}
try { activeProjectId = localStorage.getItem(activeProjectKey) || projects[0].id; } catch (_) {}
if (!projects.some(p => p.id === activeProjectId)) activeProjectId = projects[0].id;
restored = projects.find(p => p.id === activeProjectId)?.files || defaults;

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
let previewTimer;
let saveTimer;

function activeCode(language) { return editorViews[language].state.doc.toString(); }

function setSaveStatus(message, isError = false) {
  const status = document.querySelector("#save-status");
  status.textContent = message;
  status.classList.toggle("error", isError);
}
function currentFiles() {
  return { html: activeCode("html"), css: activeCode("css"), javascript: activeCode("javascript") };
}
function persistProjects() {
  try {
    localStorage.setItem(projectsKey, JSON.stringify(projects));
    localStorage.setItem(activeProjectKey, activeProjectId);
    setSaveStatus("Saved locally");
  } catch (_) { setSaveStatus("Storage unavailable", true); }
}
function saveDraft() {
  const project = projects.find(item => item.id === activeProjectId);
  if (!project) return;
  project.files = currentFiles();
  project.updatedAt = new Date().toISOString();
  persistProjects();
}
function refreshProjectSelect() {
  const select = document.querySelector("#project-select");
  select.innerHTML = "";
  projects.forEach(project => {
    const option = document.createElement("option");
    option.value = project.id;
    option.textContent = project.name;
    select.append(option);
  });
  select.value = activeProjectId;
}
function loadProject(projectId) {
  const project = projects.find(item => item.id === projectId);
  if (!project || !validFiles(project.files)) return;
  if (projectId !== activeProjectId) saveDraft();
  activeProjectId = projectId;
  Object.keys(project.files).forEach(language => {
    editorViews[language].dispatch({ changes: { from: 0, to: editorViews[language].state.doc.length, insert: project.files[language] } });
  });
  document.querySelector("#project-name").textContent = project.name;
  refreshProjectSelect();
  persistProjects();
  renderPreview();
  setSaveStatus("Project opened");
}
function createProject() {
  const name = prompt("Project name:", "New project");
  if (!name || !name.trim()) return;
  const id = "p-" + Date.now().toString(36);
  projects.push({ id, name: name.trim(), files: { ...emptyFiles }, updatedAt: new Date().toISOString() });
  loadProject(id);
}
function renameProject() {
  const project = projects.find(item => item.id === activeProjectId);
  if (!project) return;
  const name = prompt("Rename project:", project.name);
  if (!name || !name.trim()) return;
  project.name = name.trim();
  document.querySelector("#project-name").textContent = project.name;
  persistProjects();
  refreshProjectSelect();
}
function deleteProject() {
  if (projects.length <= 1) { alert("Keep at least one project."); return; }
  const project = projects.find(item => item.id === activeProjectId);
  if (!project || !confirm(`Delete project "${project.name}"?`)) return;
  saveDraft();
  projects = projects.filter(item => item.id !== activeProjectId);
  loadProject(projects[0].id);
}
function exportProject() {
  saveDraft();
  const project = projects.find(item => item.id === activeProjectId);
  if (!project) return;
  const content = JSON.stringify({ format: "damn-editor-project", version: 1, project }, null, 2);
  const filename = project.name.replace(/[^a-z0-9-_]/gi, "_") + ".damnproject.json";

  if (window.DamnEditorNative?.postMessage) {
    window.DamnEditorNative.postMessage(JSON.stringify({
      type: "export-project",
      filename,
      content
    }));
    setSaveStatus("Choose where to save the project");
    return;
  }

  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importProject(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.format !== "damn-editor-project" || !validFiles(data.project?.files)) throw new Error("Invalid project file");
      const id = "p-" + Date.now().toString(36);
      projects.push({ id, name: String(data.project.name || file.name.replace(/\.damnproject\.json$/i, "")), files: data.project.files, updatedAt: new Date().toISOString() });
      loadProject(id);
    } catch (_) { alert("Cannot import: invalid DamnEditor project file."); }
  };
  reader.readAsText(file);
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
      const jsCode = activeCode("javascript").replace(/<\/script/gi, "<\\/script");
  const source = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${cssCode}</style></head>
<body>${htmlCode}<script>${jsCode}</script></body>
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
document.querySelector("#projects-button").addEventListener("click", () => document.querySelector("#projects-dialog").showModal());
document.querySelector("#close-projects").addEventListener("click", () => document.querySelector("#projects-dialog").close());
document.querySelector("#project-select").addEventListener("change", event => loadProject(event.target.value));
document.querySelector("#new-project").addEventListener("click", createProject);
document.querySelector("#rename-project").addEventListener("click", renameProject);
document.querySelector("#delete-project").addEventListener("click", deleteProject);
document.querySelector("#export-project").addEventListener("click", exportProject);
document.querySelector("#import-project").addEventListener("click", () => document.querySelector("#project-file").click());
document.querySelector("#project-file").addEventListener("change", event => {
  importProject(event.target.files[0]);
  event.target.value = "";
});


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
