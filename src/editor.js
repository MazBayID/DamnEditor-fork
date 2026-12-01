import { basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";

const initialCode = {
  html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My first webpage</title>
</head>
<body>
<main class="card">
  <p class="eyebrow">YOUR WORKSPACE</p>
  <h1>Hello, web.</h1>
  <p>Edit the code and see your changes here.</p>
  <button id="hello">Test interaction</button>
  <p id="message"></p>
</main>
</body>
</html>`,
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
const emptyFiles = { html: `<!DOCTYPE html>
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
  let source;
  if (/<!doctype\s+html|<html[\s>]/i.test(htmlCode)) {
    source = htmlCode;
    const styleTag = `<style>\n${cssCode}\n</style>`;
    const scriptTag = `<script>\n${jsCode}\n</script>`;
    if (/<\/head>/i.test(source)) source = source.replace(/<\/head>/i, styleTag + "</head>");
    else source = source.replace(/<html[^>]*>/i, match => match + "<head>" + styleTag + "</head>");
    if (/<\/body>/i.test(source)) source = source.replace(/<\/body>/i, scriptTag + "</body>");
    else source += scriptTag;
  } else {
    source = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${cssCode}</style></head>
<body>${htmlCode}<script>${jsCode}</script></body>
</html>`;
  }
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

const dictionary = {
  html: [
    ["<h1> ... <h6>", "Heading elements. Use them to create titles and section headings, from the most important (h1) to the least important (h6)."],
    ["<p>", "Defines a paragraph of text."],
    ["<a href=\"url\">", "Creates a hyperlink to another page, file, or location."],
    ["<img src=\"image.png\" alt=\"description\">", "Displays an image. The alt text describes it for screen readers and when the image cannot load."],
    ["<div>", "A generic block container used to group content for layout or styling."],
    ["<span>", "A generic inline container used to style or group part of a line."],
    ["<button type=\"button\">", "Creates a clickable button. JavaScript can respond to its click event."],
    ["<input type=\"text\">", "Creates a text field for user input. Other types include email, number, checkbox, and password."],
    ["<ul> / <ol> with <li>", "Creates an unordered (bulleted) or ordered (numbered) list. Each item uses li."],
    ["<form>", "Groups input controls so users can submit related data."],
    ["<header> / <main> / <footer>", "Semantic page regions: introductory content, the main content, and closing information."],
    ["<section> / <article>", "Groups a thematic section or a self-contained piece of content."]
  ],
  css: [
    ["selector { property: value; }", "The basic CSS rule: select an element, then assign one or more style properties."],
    ["color: red;", "Sets the text color of an element."],
    ["background: #111827;", "Sets an element's background color or background image."],
    ["font-size: 16px;", "Controls the size of text."],
    ["margin: 16px;", "Adds space outside an element's border."],
    ["padding: 16px;", "Adds space between an element's content and its border."],
    ["display: flex;", "Arranges child elements along a flexible row or column. Combine with justify-content and align-items."],
    ["display: grid;", "Creates a two-dimensional grid layout for rows and columns."],
    ["width: 100%; / height: 100%;", "Sets an element's width or height. Percentages are relative to the containing block."],
    ["border: 1px solid #333;", "Draws a border around an element."],
    ["border-radius: 12px;", "Rounds the corners of an element."],
    ["@media (max-width: 600px) { ... }", "Applies styles only when the viewport matches a condition, commonly used for responsive layouts."],
    [":hover", "A pseudo-class that applies styles while the pointer is over an element."],
    ["#id / .class", "Selects an element by its unique id or by a reusable class."]
  ],
  javascript: [
    ["const name = value;", "Declares a block-scoped variable that cannot be reassigned."],
    ["let count = 0;", "Declares a block-scoped variable whose value can be reassigned."],
    ["function greet() { ... }", "Defines a reusable block of code that can be called by name."],
    ["(event) => { ... }", "Arrow function syntax, often used for short callbacks and event handlers."],
    ["if (condition) { ... } else { ... }", "Runs different code depending on whether a condition is true or false."],
    ["for (const item of items) { ... }", "Loops through values in an iterable such as an array."],
    ["document.querySelector('.item')", "Finds the first HTML element matching a CSS selector."],
    ["element.textContent = 'Hello';", "Changes the plain text inside an HTML element."],
    ["element.addEventListener('click', fn)", "Runs a function when an event, such as a click or input, occurs on an element."],
    ["document.createElement('div')", "Creates a new HTML element in memory. Use append() to add it to the page."],
    ["console.log(value)", "Prints a value to the developer console, useful for debugging."],
    ["JSON.stringify(data) / JSON.parse(text)", "Converts a JavaScript value to JSON text, or parses JSON text into a value."],
    ["array.map(item => ...)", "Creates a new array by transforming each item."],
    ["setTimeout(fn, 1000)", "Schedules a function to run once after a delay in milliseconds."]
  ]
};
let dictionaryLanguage = "html";
const dictionaryDialog = document.querySelector("#dictionary-dialog");
function renderDictionary() {
  const query = document.querySelector("#dictionary-search").value.trim().toLowerCase();
  const entries = dictionary[dictionaryLanguage].filter(([syntax, description]) =>
    syntax.toLowerCase().includes(query) || description.toLowerCase().includes(query)
  );
  const list = document.querySelector("#dictionary-list");
  list.innerHTML = "";
  if (!entries.length) {
    list.innerHTML = '<p class="dictionary-empty">No matching syntax found.</p>';
    return;
  }
  entries.forEach(([syntax, description]) => {
    const card = document.createElement("article");
    card.className = "dictionary-entry";
    const code = document.createElement("code");
    code.textContent = syntax;
    const text = document.createElement("p");
    text.textContent = description;
    card.append(code, text);
    list.append(card);
  });
}
document.querySelector("#dictionary-button").addEventListener("click", () => {
  document.querySelector("#dictionary-search").value = "";
  renderDictionary();
  dictionaryDialog.showModal();
});
document.querySelector("#close-dictionary").addEventListener("click", () => dictionaryDialog.close());
document.querySelectorAll(".dictionary-tab").forEach(tab => tab.addEventListener("click", () => {
  dictionaryLanguage = tab.dataset.dictionary;
  document.querySelectorAll(".dictionary-tab").forEach(item => item.classList.toggle("active", item === tab));
  renderDictionary();
}));
document.querySelector("#dictionary-search").addEventListener("input", renderDictionary);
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
