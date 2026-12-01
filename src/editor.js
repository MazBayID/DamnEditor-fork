import { basicSetup } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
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
const emptyFiles = {
  html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>New project</title>
</head>
<body>
  <h1>Hello, world!</h1>
</body>
</html>`,
  css: "",
  javascript: ""
};
function validFiles(files) {
  return files && typeof files.html === "string" && typeof files.css === "string" && typeof files.javascript === "string";
}
let legacyFiles = defaults;
try {
  const recoveryDraft = JSON.parse(localStorage.getItem("damneditor:recovery-draft:v1") || "null");
  const oldProjects = JSON.parse(localStorage.getItem(projectsKey) || "[]");
  const oldActiveId = localStorage.getItem(activeProjectKey);
  const oldActive = Array.isArray(oldProjects) ? oldProjects.find(item => item.id === oldActiveId) || oldProjects[0] : null;
  if (validFiles(recoveryDraft?.files)) legacyFiles = recoveryDraft.files;
  else if (validFiles(oldActive?.files)) legacyFiles = oldActive.files;
  else {
    const oldDraft = JSON.parse(localStorage.getItem("damneditor:draft:v1") || "null");
    if (validFiles(oldDraft?.files)) legacyFiles = oldDraft.files;
  }
} catch (_) {}
let projects = [];
let projectsLoaded = false;
let activeProjectId = "";
let projectLoadToken = 0;
let storageReady = false;
let restored = legacyFiles;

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

const languageCompartment = new Compartment();
const editorView = new EditorView({
  state: EditorState.create({
    doc: restored.html,
    extensions: [
      basicSetup,
      languageCompartment.of(langExtensions.html),
      editorTheme,
      EditorView.updateListener.of(update => {
        if (!update.docChanged) return;
        const text = update.state.doc.toString();
        if (activeFilePath && activeFilePath !== corePaths[activeLanguage]) {
          const opened = openFileTabs.find(item => item.path === activeFilePath);
          if (opened) opened.content = text;
        } else {
          coreFiles[activeLanguage] = text;
        }
        schedulePreview();
        scheduleSave();
      })
    ]
  }),
  parent: document.querySelector("#editor-host")
});
function setEditorLanguage(language) {
  const extension = langExtensions[language] || langExtensions.html;
  editorView.dispatch({ effects: languageCompartment.reconfigure(extension) });
}

const fileNames = { html: "index.html", css: "style.css", javascript: "script.js" };
let activeLanguage = "html";
let activeFilePath = "";
let coreFiles = { ...restored };
const corePaths = { html: "index.html", css: "style.css", javascript: "script.js" };
let openFileTabs = [];
function flushActiveFile() {
  if (activeFilePath && activeFilePath !== corePaths[activeLanguage]) {
    const tab = openFileTabs.find(item => item.path === activeFilePath);
    if (tab) tab.content = activeCode(activeLanguage);
  } else coreFiles[activeLanguage] = activeCode(activeLanguage);
}
function renderOpenFileTabs() {
  const host = document.querySelector("#open-file-tabs");
  if (!host) return;
  host.innerHTML = "";
  Object.entries(corePaths).forEach(([language, path]) => {
    const item = document.createElement("div");
    item.className = "open-file-tab" + (!activeFilePath && activeLanguage === language ? " active" : "");
    const open = document.createElement("button");
    open.type = "button";
    open.className = "open-file-tab-name";
    open.textContent = path;
    open.title = path;
    open.addEventListener("click", () => document.querySelector('[data-language="' + language + '"]').click());
    item.append(open);
    host.append(item);
  });
  openFileTabs.forEach(tab => {
    const item = document.createElement("div");
    item.className = "open-file-tab" + (tab.path === activeFilePath ? " active" : "");
    const open = document.createElement("button");
    open.type = "button"; open.className = "open-file-tab-name"; open.textContent = tab.path.split("/").pop(); open.title = tab.path;
    open.addEventListener("click", async () => { try { await activateOpenFile(tab.path); } catch (error) { alert(error.message); } });
    const close = document.createElement("button");
    const baseName = tab.path.split("/").pop();
    const duplicateLabel = Object.values(corePaths).some(path => path.toLowerCase() === baseName.toLowerCase()) ||
      openFileTabs.some(other => other !== tab && other.path.split("/").pop().toLowerCase() === baseName.toLowerCase());
    open.textContent = duplicateLabel ? tab.path.split("/").slice(-2).join("/") : baseName;
    close.type = "button"; close.className = "open-file-tab-close"; close.textContent = "×"; close.title = "Close tab";
    close.addEventListener("click", async event => { event.stopPropagation(); if (await saveDraft() === false) { alert("File belum tersimpan. Tab tidak ditutup."); return; } flushActiveFile(); openFileTabs = openFileTabs.filter(x => x.path !== tab.path); if (activeFilePath === tab.path) { activeFilePath = ""; const language = activeLanguage; setEditorLanguage(language); explorerBrowsePath = corePaths[language]; selectedExplorerPath = corePaths[language]; editorView.dispatch({changes:{from:0,to:editorView.state.doc.length,insert:coreFiles[language]||""}}); document.querySelector("#file-label").textContent=corePaths[language]; document.querySelector("#file-label").title=corePaths[language]; } renderOpenFileTabs(); renderFileTree(); });
    item.append(open, close); host.append(item);
  });
}
renderOpenFileTabs();

async function activateOpenFile(path) {
  const requestedProjectId = activeProjectId;
  flushActiveFile();
  if (await saveDraft() === false) throw new Error("File sebelumnya belum tersimpan. Periksa izin penyimpanan lalu coba lagi.");
  if (requestedProjectId !== activeProjectId) return;
  const tab = openFileTabs.find(item => item.path === path);
  if (!tab) return;
  activeLanguage = tab.language; activeFilePath = tab.path;
  explorerBrowsePath = tab.path; selectedExplorerPath = tab.path; expandExplorerAncestors(tab.path);
  setEditorLanguage(activeLanguage);
  editorView.dispatch({changes:{from:0,to:editorView.state.doc.length,insert:tab.content}});
  document.querySelectorAll(".tab").forEach(item=>item.classList.toggle("active",item.dataset.language===activeLanguage));
  document.querySelector("#file-label").textContent=tab.path;document.querySelector("#file-label").title=tab.path;
  renderOpenFileTabs(); renderFileTree(); editorView.focus();
}
function languageForPath(path) {
  const lower = path.toLowerCase();
  if (/\.css(?:\.txt)?$/.test(lower)) return "css";
  if (/\.(?:js|mjs|cjs|ts|jsx|tsx)(?:\.txt)?$/.test(lower)) return "javascript";
  return "html";
}
let previewTimer;
let saveTimer;
let saveChain = Promise.resolve();
let nativeRequestId = 0;
const nativePending = new Map();

window.DamnEditorNative?.addEventListener?.("message", event => {
  try {
    const response = JSON.parse(event.data);
    const pending = nativePending.get(response.id);
    if (!pending) return;
    nativePending.delete(response.id);
    clearTimeout(pending.timeout);
    if (response.ok) pending.resolve(response.data || {});
    else pending.reject(new Error(response.error || "Storage operation failed."));
  } catch (_) {}
});

function nativeRequest(action, payload = {}) {
  if (!window.DamnEditorNative?.postMessage) return Promise.reject(new Error("Native storage bridge is unavailable."));
  const id = "req-" + (++nativeRequestId);
  return new Promise((resolve, reject) => {
    const timeoutMs = action === "choose-folder" ? 300000
      : ["import-zip", "export-zip", "copy-entry", "move-entry"].includes(action) ? 180000
      : ["list-tree", "list-directory", "search-tree", "list-projects"].includes(action) ? 60000 : 20000;
    const timeout = setTimeout(() => {
      nativePending.delete(id);
      reject(new Error("Storage request timed out."));
    }, timeoutMs);
    nativePending.set(id, { resolve, reject, timeout });
    try {
      window.DamnEditorNative.postMessage(JSON.stringify({ type: "storage", id, action, ...payload }));
    } catch (error) {
      clearTimeout(timeout);
      nativePending.delete(id);
      reject(error);
    }
  });
}

function activeCode(language) { return editorView.state.doc.toString(); }
function currentFiles() { return { ...coreFiles }; }
function syncActiveCode() {
  if (!activeFilePath || activeFilePath === corePaths[activeLanguage]) coreFiles[activeLanguage] = activeCode(activeLanguage);
}
function setSaveStatus(message, isError = false) {
  const status = document.querySelector("#save-status");
  status.textContent = message;
  status.classList.toggle("error", isError);
}
function updateProjectTitle() {
  document.querySelector("#project-name").textContent = activeProjectId || "No project open";
}
let selectedExplorerPath = "";
let explorerBrowsePath = null;
let collapsedTreeFolders = new Set();
let explorerTree = [];
let explorerRefreshToken = 0;
let contextExplorerNode = null;

function currentEditorFilePath() { return activeFilePath || corePaths[activeLanguage]; }

function fileIconForName(name) {
  const extension = (name.split(".").pop() || "").toLowerCase();
  const icons = { html: "🌐", htm: "🌐", css: "🎨", js: "JS", mjs: "JS", cjs: "JS", ts: "TS", jsx: "JS", tsx: "TS", json: "{}", md: "M↓", txt: "≡", xml: "◇", svg: "◇", png: "▧", jpg: "▧", jpeg: "▧", gif: "▧", webp: "▧", py: "PY", java: "J", kt: "K", c: "C", cpp: "C+", h: "H", hpp: "H+", sql: "DB", yaml: "Y", yml: "Y", toml: "T", sh: "⌘", zip: "ZIP" };
  return icons[extension] || "·";
}
function expandExplorerAncestors(path, includeSelf = false) {
  const parts = (path || "").split("/").filter(Boolean);
  let current = "";
  parts.slice(0, includeSelf ? parts.length : -1).forEach(part => {
    current = current ? current + "/" + part : part;
    collapsedTreeFolders.delete(current);
  });
}
function renderExplorerBreadcrumb() {
  const host = document.querySelector("#files-breadcrumb");
  if (!host) return;
  host.innerHTML = "";
  const root = document.createElement("button");
  root.type = "button";
  root.textContent = activeProjectId || "Project";
  root.setAttribute("aria-label", "Project root");
  root.addEventListener("click", () => {
    explorerBrowsePath = "";
    selectedExplorerPath = "";
    collapsedTreeFolders.clear();
    renderFileTree();
  });
  host.append(root);
  const pathValue = explorerBrowsePath !== null ? explorerBrowsePath : (currentEditorFilePath() || selectedExplorerPath);
  const parts = pathValue.split("/").filter(Boolean);
  let path = "";
  parts.forEach(part => {
    const separator = document.createElement("span");
    separator.textContent = "›";
    separator.setAttribute("aria-hidden", "true");
    host.append(separator);
    path = path ? path + "/" + part : part;
    const current = path;
    const crumb = document.createElement("button");
    crumb.type = "button";
    crumb.textContent = part;
    crumb.addEventListener("click", () => {
      explorerBrowsePath = current;
      selectedExplorerPath = current;
      expandExplorerAncestors(current, true);
      renderFileTree();
      [...document.querySelectorAll(".tree-row")].find(row => row.dataset.path === current)?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
    host.append(crumb);
  });
}
async function loadExplorerDirectory(node) {
  if (!node?.directory || node.loaded || node.loading) return;
  const projectId = activeProjectId;
  const refreshToken = explorerRefreshToken;
  node.loading = true;
  node.loadError = "";
  renderFileTree();
  try {
    const result = await nativeRequest("list-directory", { projectId, path: node.path });
    if (projectId !== activeProjectId || refreshToken !== explorerRefreshToken) return;
    node.children = Array.isArray(result.tree) ? result.tree : [];
    node.loaded = true;
    node.loading = false;
    node.children.forEach(child => {
      if (child.directory && !child.loaded) collapsedTreeFolders.add(child.path);
    });
    renderFileTree();
  } catch (error) {
    if (projectId !== activeProjectId || refreshToken !== explorerRefreshToken) return;
    node.loading = false;
    node.loadError = error.message || "Folder tidak dapat dibuka.";
    renderFileTree();
  }
}
function renderFileTree() {
  const host = document.querySelector("#file-tree");
  if (!host) return;
  host.innerHTML = "";
  const query = (document.querySelector("#files-search")?.value || "").trim().toLowerCase();
  const matchingPaths = new Set();
  function markMatches(node) {
    const ownMatch = node.name.toLowerCase().includes(query) || node.path.toLowerCase().includes(query);
    let childMatch = false;
    if (node.directory) {
      (node.children || []).forEach(child => { if (markMatches(child)) childMatch = true; });
    }
    if (ownMatch || childMatch) matchingPaths.add(node.path);
    return ownMatch || childMatch;
  }
  if (query) explorerTree.forEach(markMatches);
  function render(nodes, parent) {
    nodes.forEach(node => {
      if (query && !node.notice && !matchingPaths.has(node.path)) return;
      if (node.notice) {
        const note = document.createElement("div");
        note.className = "explorer-empty";
        note.textContent = node.name;
        parent.append(note);
        return;
      }
      const row = document.createElement("div");
      row.className = "tree-row" + (node.path === selectedExplorerPath ? " selected" : "");
      row.dataset.path = node.path;
      const expanded = query || !collapsedTreeFolders.has(node.path);
      const entry = document.createElement("button");
      entry.type = "button";
      entry.className = "tree-item" + (node.path === currentEditorFilePath() ? " current-file" : "");
      entry.textContent = node.directory ? "▰ " + node.name : fileIconForName(node.name) + " " + node.name;
      entry.title = node.path;
      entry.setAttribute("aria-label", (node.directory ? "Open folder " : "Open file ") + node.name);
      entry.addEventListener("click", async () => {
        selectedExplorerPath = node.path;
        explorerBrowsePath = node.path;
        if (node.directory) {
          collapsedTreeFolders.delete(node.path);
          expandExplorerAncestors(node.path, true);
          renderFileTree();
          if (!node.loaded) await loadExplorerDirectory(node);
        } else {
          try {
            await openProjectFile(node.path, node.size || 0, node.mime || "");
            document.querySelector("#files-dialog").close();
          } catch (error) { alert(error.message); }
        }
      });
      if (node.directory) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "tree-toggle";
        toggle.textContent = expanded ? "▾" : "▸";
        toggle.title = expanded ? "Collapse folder" : "Expand folder";
        toggle.setAttribute("aria-label", toggle.title + " " + node.name);
        toggle.setAttribute("aria-expanded", String(expanded));
        toggle.addEventListener("click", async event => {
          event.stopPropagation();
          selectedExplorerPath = node.path;
          explorerBrowsePath = node.path;
          if (collapsedTreeFolders.has(node.path)) {
            collapsedTreeFolders.delete(node.path);
            renderFileTree();
            if (!node.loaded) await loadExplorerDirectory(node);
          } else {
            collapsedTreeFolders.add(node.path);
            renderFileTree();
          }
        });
        row.append(toggle);
      }
      const menu = document.createElement("button");
      menu.type = "button";
      menu.className = "tree-more";
      menu.textContent = "⋮";
      menu.title = "More actions";
      menu.setAttribute("aria-label", "Actions for " + node.name);
      menu.addEventListener("click", event => {
        event.stopPropagation();
        contextExplorerNode = node;
        selectedExplorerPath = node.path;
        explorerBrowsePath = node.path;
        renderExplorerBreadcrumb();
        document.querySelector("#context-entry-name").textContent = node.name;
        const protectedCore = !node.directory && Object.values(corePaths).includes(node.path);
        ["rename-entry", "move-entry", "delete-entry"].forEach(action => {
          const control = document.querySelector('[data-file-action="' + action + '"]');
          control.disabled = protectedCore;
          control.title = protectedCore ? "Built-in editor file is protected" : "";
        });
        document.querySelector("#file-context-dialog").showModal();
      });
      row.append(entry, menu);
      parent.append(row);
      if (node.directory && expanded) {
        const sub = document.createElement("div");
        sub.className = "tree-children";
        if (node.loading) {
          const loading = document.createElement("div");
          loading.className = "explorer-empty";
          loading.textContent = "Loading folder…";
          sub.append(loading);
        } else if (node.loadError) {
          const retry = document.createElement("button");
          retry.type = "button";
          retry.className = "explorer-retry";
          retry.textContent = "Retry · " + node.loadError;
          retry.addEventListener("click", () => { node.loaded = false; loadExplorerDirectory(node); });
          sub.append(retry);
        } else if (node.loaded && node.children?.length) {
          render(node.children, sub);
        } else if (node.loaded) {
          const empty = document.createElement("div");
          empty.className = "explorer-empty";
          empty.textContent = "Empty folder";
          sub.append(empty);
        }
        if (sub.childNodes.length) parent.append(sub);
      }
    });
  }
  render(explorerTree, host);
  if (!host.children.length) {
    const empty = document.createElement("p");
    empty.className = "explorer-empty";
    empty.textContent = query ? "No matching files." : "This project is empty.";
    host.append(empty);
  }
  renderExplorerBreadcrumb();
}
async function refreshFileTree(revealPath = "") {
  const host = document.querySelector("#file-tree");
  if (!host) return;
  const refreshToken = ++explorerRefreshToken;
  const projectId = activeProjectId;
  if (!storageReady || !projectId) {
    explorerTree = [];
    document.querySelector("#file-explorer").hidden = true;
    host.textContent = "Connect storage and open a project.";
    renderExplorerBreadcrumb();
    return;
  }
  try {
    const query = (document.querySelector("#files-search")?.value || "").trim();
    const action = query ? "search-tree" : "list-tree";
    const payload = query ? { projectId, query } : { projectId };
    const result = await nativeRequest(action, payload);
    if (refreshToken !== explorerRefreshToken || projectId !== activeProjectId) return;
    explorerTree = Array.isArray(result.tree) ? result.tree : [];
    document.querySelector("#file-explorer").hidden = false;
    document.querySelector("#files-project-title").textContent = activeProjectId;
    if (!query) {
      explorerTree.forEach(node => {
        if (node.directory) {
          collapsedTreeFolders.add(node.path);
          node.loaded = false;
        }
      });
      if (revealPath) {
        const parts = revealPath.split("/").filter(Boolean);
        let nodes = explorerTree;
        let parentPath = "";
        for (const part of parts) {
          const node = nodes.find(item => item.name === part);
          if (!node) break;
          selectedExplorerPath = node.path;
          if (node.directory) {
            collapsedTreeFolders.delete(node.path);
            if (!node.loaded) await loadExplorerDirectory(node);
            nodes = node.children || [];
          } else {
            break;
          }
          parentPath = node.path;
        }
        if (revealPath && !parts.length) selectedExplorerPath = "";
      }
    }
    renderFileTree();
  } catch (error) {
    if (refreshToken !== explorerRefreshToken || projectId !== activeProjectId) return;
    explorerTree = [];
    document.querySelector("#file-explorer").hidden = false;
    host.textContent = error.message;
  }
}
function remapOpenFilePaths(oldPath, newPath) {
  openFileTabs.forEach(tab => {
    if (tab.path === oldPath || tab.path.startsWith(oldPath + "/")) tab.path = newPath + tab.path.slice(oldPath.length);
  });
  if (activeFilePath === oldPath || activeFilePath.startsWith(oldPath + "/")) {
    activeFilePath = newPath + activeFilePath.slice(oldPath.length);
    document.querySelector("#file-label").textContent = activeFilePath;
    document.querySelector("#file-label").title = activeFilePath;
  }
  if (selectedExplorerPath === oldPath || selectedExplorerPath.startsWith(oldPath + "/")) selectedExplorerPath = newPath + selectedExplorerPath.slice(oldPath.length);
  if (explorerBrowsePath === oldPath || explorerBrowsePath?.startsWith(oldPath + "/")) explorerBrowsePath = newPath + explorerBrowsePath.slice(oldPath.length);
  renderOpenFileTabs();
}
function removeOpenFilePaths(path) {
  const removedActive = activeFilePath === path || activeFilePath.startsWith(path + "/");
  openFileTabs = openFileTabs.filter(tab => tab.path !== path && !tab.path.startsWith(path + "/"));
  if (removedActive) {
    activeFilePath = "";
    activeLanguage = "html";
    setEditorLanguage("html");
    editorView.dispatch({ changes: { from: 0, to: editorView.state.doc.length, insert: coreFiles.html || "" } });
    document.querySelectorAll(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.language === "html"));
    document.querySelector("#file-label").textContent = corePaths.html;
    document.querySelector("#file-label").title = corePaths.html;
  }
  if (removedActive) {
    explorerBrowsePath = corePaths.html;
    selectedExplorerPath = corePaths.html;
  } else {
    if (selectedExplorerPath === path || selectedExplorerPath.startsWith(path + "/")) selectedExplorerPath = "";
    if (explorerBrowsePath === path || explorerBrowsePath?.startsWith(path + "/")) explorerBrowsePath = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
  }
  renderOpenFileTabs();
}
async function runExplorerAction(action) {
  const node = contextExplorerNode;
  if (!node) return;
  try {
    const saved = await saveDraft();
    if (saved === false) throw new Error("File belum tersimpan. Periksa izin penyimpanan lalu coba lagi.");
    let revealPath = node.path.includes("/") ? node.path.slice(0, node.path.lastIndexOf("/")) : "";
    if (action === "rename-entry") {
      const name = prompt("Nama baru:", node.name);
      if (!name || name === node.name) return;
      await nativeRequest(action, { projectId: activeProjectId, path: node.path, newName: name });
      const parent = node.path.includes("/") ? node.path.slice(0, node.path.lastIndexOf("/")) : "";
      remapOpenFilePaths(node.path, parent ? parent + "/" + name : name);
      revealPath = parent;
    } else if (action === "copy-entry" || action === "move-entry") {
      const name = prompt(action === "move-entry" ? "Nama item tujuan:" : "Nama salinan:", action === "move-entry" ? node.name : node.name + " copy");
      if (!name) return;
      const parentDefault = node.path.includes("/") ? node.path.slice(0, node.path.lastIndexOf("/")) : "";
      const targetPath = prompt("Folder tujuan (kosong = root proyek):", parentDefault);
      if (targetPath === null) return;
      await nativeRequest(action, { projectId: activeProjectId, path: node.path, targetPath, targetName: name });
      if (action === "move-entry") remapOpenFilePaths(node.path, targetPath ? targetPath + "/" + name : name);
      revealPath = targetPath;
    } else if (action === "delete-entry") {
      if (!confirm("Hapus " + node.path + "?")) return;
      await nativeRequest(action, { projectId: activeProjectId, path: node.path });
      removeOpenFilePaths(node.path);
    }
    contextExplorerNode = null;
    await refreshFileTree(revealPath);
  } catch (error) { alert(error.message); }
}
async function openProjectFile(path, size=0, mime="text/plain"){
  const supported=/\.(html?|css|js|mjs|cjs|ts|jsx|tsx|json|md|txt|xml|svg|php|py|ya?ml|toml|sql|csv|sh|java|kt|c|cpp|h|hpp)$/i.test(path) || /^text\//i.test(mime) || /json|xml|svg/i.test(mime);
  if(!supported) throw new Error("File ini bukan format teks yang didukung editor.");
  if(size>2*1024*1024) throw new Error("File lebih besar dari 2 MB. Untuk menjaga performa, file ini tidak dibuka di editor.");
  const requestedProjectId = activeProjectId;
  if(!requestedProjectId)throw new Error("Open a project first.");
  flushActiveFile();
  const existing = openFileTabs.find(item => item.path === path);
  if (existing) { await activateOpenFile(path); return; }
  if (await saveDraft() === false) throw new Error("File sebelumnya belum tersimpan. Periksa izin penyimpanan lalu coba lagi.");
  if (requestedProjectId !== activeProjectId) return;
  const projectId = requestedProjectId;
  const data=await nativeRequest("read-file",{projectId,path});
  if (projectId !== activeProjectId) return;
  const language=languageForPath(path);
  openFileTabs.push({path,language,content:data.content||""});
  activeLanguage=language;activeFilePath=path;
  explorerBrowsePath=path;selectedExplorerPath=path;expandExplorerAncestors(path);
  setEditorLanguage(language);
  editorView.dispatch({changes:{from:0,to:editorView.state.doc.length,insert:data.content||""}});
  document.querySelectorAll(".tab").forEach(tab=>tab.classList.toggle("active",tab.dataset.language===language));
  document.querySelector("#file-label").textContent=path;
  document.querySelector("#file-label").title=path;
  editorView.focus();
  renderOpenFileTabs();
  renderFileTree();
  setSaveStatus("Opened "+path);
}
function refreshProjectSelect() {
  const select = document.querySelector("#project-select");
  select.innerHTML = "";
  projects.forEach(projectId => {
    const option = document.createElement("option");
    option.value = projectId;
    option.textContent = projectId;
    select.append(option);
  });
  if (!projects.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No projects yet — create one";
    option.disabled = true;
    option.selected = true;
    select.append(option);
  }
  select.value = activeProjectId;
  const hasActiveProject = !!activeProjectId && projects.includes(activeProjectId);
  document.querySelector("#open-project").disabled = projects.length === 0;
  ["duplicate-project", "move-project", "delete-project", "export-project"].forEach(id => {
    document.querySelector("#" + id).disabled = !hasActiveProject;
  });
  document.querySelector("#create-project").disabled = !storageReady;
  document.querySelector("#import-project").disabled = !storageReady;
  document.querySelector("#storage-location").textContent = storageReady
    ? "Connected folder · " + (document.querySelector("#storage-location").dataset.folder || "DamnEditor")
    : "Choose a folder in shared Android storage to keep real project files.";
}
async function listProjects() {
  const result = await nativeRequest("list-projects");
  projects = result.projects || [];
  projectsLoaded = true;
  document.querySelector("#storage-location").dataset.folder = result.folderName || "DamnEditor";
  refreshProjectSelect();
}
async function saveDraft() {
  syncActiveCode();
  if (!activeProjectId) {
    try { localStorage.setItem("damneditor:recovery-draft:v1", JSON.stringify({ files: currentFiles() })); } catch (_) {}
    return;
  }
  if (!storageReady) return false;
  const projectId = activeProjectId;
  flushActiveFile();
  const files = currentFiles();
  const customFiles = openFileTabs.map(tab => ({path:tab.path,content:tab.content}));
  saveChain = saveChain.catch(() => {}).then(() =>
    nativeRequest("write-project", { projectId, files }).then(async()=>{ for (const file of customFiles) await nativeRequest("write-file",{projectId,path:file.path,content:file.content}); if(activeFilePath && activeFilePath!==corePaths[activeLanguage]) await nativeRequest("write-file",{projectId,path:activeFilePath,content:activeCode(activeLanguage)}); })
  ).then(() => {
    if (activeProjectId === projectId) setSaveStatus("Saved to " + projectId);
    return true;
  }).catch(error => {
    setSaveStatus(error.message, true);
    return false;
  });
  return saveChain;
}
async function loadProject(projectId) {
  if (!storageReady || !projects.includes(projectId)) return;
  const loadToken = ++projectLoadToken;
  if (activeProjectId) {
    const saved = await saveDraft();
    if (saved === false) {
      document.querySelector("#project-select").value = activeProjectId;
      return;
    }
  }
  try {
    const result = await nativeRequest("read-project", { projectId });
    if (loadToken !== projectLoadToken) return;
    const files = result.files;
    if (!validFiles(files)) throw new Error("Project files are incomplete.");
    activeProjectId = projectId;
    try { localStorage.setItem(activeProjectKey, projectId); } catch (_) {}
    openFileTabs = [];
    activeFilePath = "";
    activeLanguage = "html";
    selectedExplorerPath = "";
    explorerBrowsePath = null;
    collapsedTreeFolders.clear();
    explorerTree = [];
    contextExplorerNode = null;
    document.querySelector("#files-search").value = "";
    setEditorLanguage("html");
    document.querySelectorAll(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.language === "html"));
    document.querySelector("#file-label").textContent = corePaths.html;
    document.querySelector("#file-label").title = corePaths.html;
    coreFiles = { ...files };
    renderOpenFileTabs();
    if (workspace?.classList.contains("preview-mode")) setPreviewMode(false);
    setEditorLanguage("html");
    editorView.dispatch({
      changes: { from: 0, to: editorView.state.doc.length, insert: files.html }
    });
    updateProjectTitle();
    refreshProjectSelect();
    if (document.querySelector("#files-dialog")?.open) refreshFileTree();
    renderPreview();
    if (document.querySelector("#projects-dialog").open) document.querySelector("#projects-dialog").close();
    setSaveStatus("Opened " + projectId);
  } catch (error) {
    if (loadToken === projectLoadToken) {
      document.querySelector("#project-select").value = activeProjectId;
      setSaveStatus(error.message, true);
    }
  }
}
function nextProjectId() {
  for (let number = 1; number <= 99; number++) {
    const id = "project-" + String(number).padStart(2, "0");
    if (!projects.includes(id)) return id;
  }
  return null;
}
async function createProject() {
  if (!storageReady) {
    alert("Choose a storage folder first.");
    return;
  }
  if (await saveDraft() === false) { alert("Project belum tersimpan. Pembuatan proyek dibatalkan."); return; }
  const projectId = nextProjectId();
  if (!projectId) { alert("All 99 project slots are occupied."); return; }
  try {
    await nativeRequest("create-project", { projectId, ...emptyFiles });
    await listProjects();
    await loadProject(projectId);
  } catch (error) { alert(error.message); }
}
async function chooseStorageFolder() {
  try {
    if (storageReady && activeProjectId && await saveDraft() === false) throw new Error("Project belum tersimpan. Pemilihan folder dibatalkan.");
    const previousProjectId = activeProjectId;
    await nativeRequest("choose-folder");
    projectsLoaded = false;
    activeProjectId = "";
    updateProjectTitle();
    storageReady = true;
    await listProjects();
    if (!projects.length) {
      const projectId = "project-01";
      await nativeRequest("create-project", { projectId, ...currentFiles() });
      await listProjects();
      await loadProject(projectId);
      setSaveStatus("Created project-01 in selected folder");
    } else {
      const preferred = projects.includes(previousProjectId) ? previousProjectId : projects[0];
      await loadProject(preferred);
    }
  } catch (error) {
    setSaveStatus(error.message, true);
    alert(error.message);
  }
}
async function duplicateProject() {
  if (!activeProjectId) return;
  if (await saveDraft() === false) { alert("Project belum tersimpan. Duplikasi dibatalkan."); return; }
  const targetId = nextProjectId();
  if (!targetId) { alert("All 99 project slots are occupied."); return; }
  try {
    await nativeRequest("duplicate-project", { projectId: activeProjectId, targetId });
    await listProjects();
    await loadProject(targetId);
  } catch (error) { alert(error.message); }
}
async function moveProject() {
  if (!activeProjectId) return;
  const targetId = prompt("Move / rename folder to (project-01 ... project-99):", activeProjectId);
  if (!targetId || targetId === activeProjectId) return;
  if (!/^project-(0[1-9]|[1-9][0-9])$/.test(targetId)) {
    alert("Use project-01 through project-99.");
    return;
  }
  if (await saveDraft() === false) { alert("Project belum tersimpan. Pemindahan dibatalkan."); return; }
  try {
    await nativeRequest("move-project", { projectId: activeProjectId, targetId });
    activeProjectId = targetId;
    await listProjects();
    await loadProject(targetId);
  } catch (error) { alert(error.message); }
}
async function deleteProject() {
  if (!activeProjectId || !confirm("Delete folder " + activeProjectId + " and all its contents?")) return;
  if (await saveDraft() === false) { alert("Project belum tersimpan. Penghapusan dibatalkan."); return; }
  const deletedId = activeProjectId;
  try {
    await nativeRequest("delete-project", { projectId: deletedId });
    activeProjectId = "";
    try { localStorage.removeItem(activeProjectKey); } catch (_) {}
    await listProjects();
    if (projects.length) await loadProject(projects[0]);
    else await createProject();
  } catch (error) { alert(error.message); }
}
async function exportProject() {
  if (!activeProjectId) return;
  if (await saveDraft() === false) { alert("Project belum tersimpan. Export dibatalkan."); return; }
  try {
    const result=await nativeRequest("export-zip",{projectId:activeProjectId});
    setSaveStatus("Preparing ZIP backup ("+result.bytes+" bytes)");
  } catch(error) { setSaveStatus(error.message,true);alert(error.message); }
}
function scheduleSave() {
  setSaveStatus("Unsaved changes");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 450);
}
window.addEventListener("error", event => {
  const message = event.message || "Unexpected editor error";
  setSaveStatus("Editor error: " + message.slice(0, 100), true);
});
window.addEventListener("unhandledrejection", event => {
  const message = event.reason?.message || String(event.reason || "Unexpected async error");
  setSaveStatus("Editor error: " + message.slice(0, 100), true);
});
window.addEventListener("pagehide", () => {
  if (activeProjectId && storageReady) {
    flushActiveFile();
    const requests = [
      { action: "write-project", projectId: activeProjectId, files: currentFiles() },
      ...openFileTabs.map(file => ({ action: "write-file", projectId: activeProjectId, path: file.path, content: file.content }))
    ];
    requests.forEach((request, index) => {
      window.DamnEditorNative?.postMessage(JSON.stringify({ type: "storage", id: "pagehide-" + index, ...request }));
    });
  }
});
async function initializeStorage() {
  try {
    const status = await nativeRequest("storage-status");
    storageReady = status.configured === true;
    if (storageReady) {
      await listProjects();
      let rememberedProjectId = "";
      try { rememberedProjectId = localStorage.getItem(activeProjectKey) || ""; } catch (_) {}
      if (projects.length) await loadProject(projects.includes(rememberedProjectId) ? rememberedProjectId : projects[0]);
      else {
        await nativeRequest("create-project", { projectId: "project-01", ...legacyFiles });
        await listProjects();
        await loadProject("project-01");
      }
    } else {
      setSaveStatus("Choose a storage folder");
      refreshProjectSelect();
    }
  } catch (error) {
    setSaveStatus(error.message, true);
  }
}
function renderPreview() {
  const activeCustom = activeFilePath && activeFilePath !== corePaths[activeLanguage]
    ? openFileTabs.find(item => item.path === activeFilePath) : null;
  const isHtmlFile = activeCustom && /\.html?(?:\.txt)?$/i.test(activeCustom.path);
  const htmlCode = isHtmlFile ? activeCode("html") : coreFiles.html || "";
  const cssCode = activeCustom?.language === "css" ? activeCode("css") : coreFiles.css || "";
  const jsCode = activeCustom?.language === "javascript" ? activeCode("javascript") : coreFiles.javascript || "";
  const previewPath = isHtmlFile ? activeCustom.path : "index.html";
  const previewDirectory = previewPath.includes("/") ? previewPath.slice(0,previewPath.lastIndexOf("/") + 1) : "";
  const parser = new DOMParser();
  const previewDocument = parser.parseFromString(htmlCode, "text/html");
  if (activeProjectId) {
    previewDocument.querySelectorAll("base").forEach(base => base.remove());
    const projectBase=previewDocument.createElement("base");
    projectBase.href="https://appassets.androidplatform.net/project-assets/"+encodeURIComponent(activeProjectId)+"/"+previewDirectory.split("/").filter(Boolean).map(encodeURIComponent).join("/")+(previewDirectory?"/":"");
    previewDocument.head.prepend(projectBase);
  }
  if (!previewDocument.head.querySelector('meta[name="viewport"]')) {
    const viewport = previewDocument.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width, initial-scale=1";
    previewDocument.head.append(viewport);
  }
  if (cssCode) {
    const style = previewDocument.createElement("style");
    style.dataset.damnEditorInjected = "css";
    style.textContent = cssCode.replace(/<\/style/gi, "<\\/style");
    previewDocument.head.append(style);
  }
  if (jsCode) {
    const script = previewDocument.createElement("script");
    script.dataset.damnEditorInjected = "javascript";
    script.textContent = jsCode.replace(/<\/script/gi, "<\\/script");
    previewDocument.body.append(script);
  }
  const doctypeNode = previewDocument.doctype;
  let doctype = "<!DOCTYPE " + (doctypeNode?.name || "html");
  if (doctypeNode?.publicId) doctype += ' PUBLIC "' + doctypeNode.publicId + '"';
  if (doctypeNode?.systemId) doctype += (doctypeNode.publicId ? "" : " SYSTEM") + ' "' + doctypeNode.systemId + '"';
  doctype += ">";
  document.querySelector("#preview").srcdoc = doctype + previewDocument.documentElement.outerHTML;
}
function schedulePreview() { clearTimeout(previewTimer); previewTimer = setTimeout(renderPreview, 250); }

async function activateCoreFile(language) {
  if (!corePaths[language]) return false;
  flushActiveFile();
  if (await saveDraft() === false) return false;
  activeFilePath = "";
  activeLanguage = language;
  setEditorLanguage(language);
  explorerBrowsePath = corePaths[language];
  selectedExplorerPath = corePaths[language];
  const cached = coreFiles[language] ?? "";
  if (editorView.state.doc.toString() !== cached) {
    editorView.dispatch({ changes: { from: 0, to: editorView.state.doc.length, insert: cached } });
  }
  document.querySelectorAll(".tab").forEach(item => item.classList.toggle("active", item.dataset.language === language));
  document.querySelector("#file-label").textContent = fileNames[language];
  document.querySelector("#file-label").title = fileNames[language];
  renderOpenFileTabs();
  renderFileTree();
  editorView.focus();
  return true;
}
document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => activateCoreFile(tab.dataset.language)));

const dictionary = {
  html: [
    ["<!DOCTYPE html>", "Declares an HTML5 document. Place it at the very beginning of index.html."],
    ["<html lang=\"en\">", "Root element of the page. The lang attribute identifies the document language."],
    ["<head>", "Contains metadata, the page title, stylesheet links, and other information not shown as page content."],
    ["<meta charset=\"UTF-8\">", "Sets the character encoding so text and symbols display correctly."],
    ["<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">", "Makes the page use the device width and an initial zoom of 1 on mobile."],
    ["<title>Page title</title>", "Sets the title shown in the browser tab or app switcher."],
    ["<link rel=\"stylesheet\" href=\"styles.css\">", "Connects an external CSS file to the HTML document."],
    ["<style> ... </style>", "Writes CSS directly inside an HTML document, usually in head."],
    ["<script src=\"script.js\" defer></script>", "Loads an external JavaScript file. defer runs it after HTML parsing."],
    ["<body>", "Contains the visible page content."],
    ["<h1> ... <h6>", "Heading elements. h1 is the highest-level heading; h6 is the lowest."],
    ["<p>", "Defines a paragraph of text."],
    ["<br>", "Inserts a line break. Use paragraphs for separate blocks of text."],
    ["<hr>", "Represents a thematic break between sections."],
    ["<strong>", "Marks text as strongly important; browsers usually render it bold."],
    ["<em>", "Adds stress emphasis to text; browsers usually render it italic."],
    ["<b> / <i>", "Draws attention or offsets text stylistically without adding strong/emphasis meaning."],
    ["<a href=\"https://example.com\">", "Creates a hyperlink. href contains the destination URL."],
    ["<img src=\"photo.jpg\" alt=\"Description\">", "Embeds an image. Provide meaningful alt text for accessibility."],
    ["<figure> / <figcaption>", "Groups media or an illustration with an optional caption."],
    ["<div>", "Generic block container for grouping elements and applying layout or styles."],
    ["<span>", "Generic inline container for styling a small part of text."],
    ["<ul> / <ol> / <li>", "Creates unordered or ordered lists; each list item is an li element."],
    ["<dl> / <dt> / <dd>", "Creates a description list containing terms and their descriptions."],
    ["<button type=\"button\">", "Creates a clickable button. Use type=button to avoid accidental form submission."],
    ["<input type=\"text\">", "Creates a single-line input. Common types include email, password, number, date, checkbox, and radio."],
    ["<label for=\"email\">", "Associates readable text with a form control whose id matches for."],
    ["<textarea>", "Creates a multi-line text input."],
    ["<select> / <option>", "Creates a dropdown list and its selectable options."],
    ["<form action=\"/submit\" method=\"post\">", "Groups form controls and defines where and how form data is submitted."],
    ["<fieldset> / <legend>", "Groups related form controls and gives the group a caption."],
    ["<header> / <nav> / <main> / <footer>", "Semantic page regions for introductory content, navigation, primary content, and closing information."],
    ["<section>", "Groups content that belongs to a thematic section, often with a heading."],
    ["<article>", "Represents self-contained content such as a post, article, or card."],
    ["<aside>", "Contains complementary content such as a sidebar or related links."],
    ["<details> / <summary>", "Creates a disclosure widget that can be expanded or collapsed."],
    ["<audio controls>", "Embeds audio with browser playback controls."],
    ["<video controls>", "Embeds video with browser playback controls."],
    ["<source src=\"media.mp4\" type=\"video/mp4\">", "Provides a media source inside audio, video, or picture."],
    ["<table> / <tr> / <th> / <td>", "Builds a data table with rows, header cells, and data cells."],
    ["<canvas>", "Provides a drawable area controlled by JavaScript."],
    ["<iframe src=\"page.html\">", "Embeds another browsing context inside the current page."]
  ],
  css: [
    ["color: red;", "Mengatur warna teks. Nilai: nama warna (red), HEX (#ff0000), RGB, HSL, atau transparent."],
    ["color: #ffffff;", "Warna teks putih dalam format HEX."],
    ["background-color: black;", "Mengatur warna latar belakang elemen."],
    ["background-image: url('image.jpg');", "Memasang gambar sebagai latar belakang elemen."],
    ["background: linear-gradient(to right, red, blue);", "Membuat gradasi warna; arah bisa to right, to bottom, atau sudut seperti 45deg."],
    ["opacity: 0.5;", "Mengatur tingkat transparansi elemen: 0 sepenuhnya transparan, 1 sepenuhnya terlihat."],
    ["font-family: Arial, sans-serif;", "Memilih jenis huruf. Tambahkan font cadangan setelah koma."],
    ["font-size: 16px;", "Mengatur ukuran huruf. Contoh nilai: 12px, 1rem, 1.2em, 5vw."],
    ["font-size: small / medium / large;", "Mengatur ukuran huruf memakai ukuran bawaan browser."],
    ["font-weight: normal;", "Mengatur ketebalan huruf normal (umumnya 400)."],
    ["font-weight: bold;", "Membuat huruf tebal (umumnya 700)."],
    ["font-weight: 100–900;", "Mengatur ketebalan font numerik jika jenis font mendukungnya."],
    ["font-style: italic;", "Membuat teks miring."],
    ["font-style: normal;", "Mengembalikan teks ke gaya normal, tidak miring."],
    ["text-align: left;", "Mengatur perataan teks ke kiri."],
    ["text-align: center;", "Mengatur perataan teks ke tengah."],
    ["text-align: right;", "Mengatur perataan teks ke kanan."],
    ["text-align: justify;", "Meratakan teks ke kiri dan kanan dengan mengatur jarak antarkata."],
    ["text-decoration: none;", "Menghilangkan dekorasi teks, misalnya garis bawah tautan."],
    ["text-decoration: underline;", "Memberi garis bawah pada teks."],
    ["text-decoration: line-through;", "Memberi garis coret di tengah teks."],
    ["text-transform: uppercase;", "Mengubah tampilan huruf menjadi kapital."],
    ["text-transform: lowercase;", "Mengubah tampilan huruf menjadi huruf kecil."],
    ["text-transform: capitalize;", "Membuat huruf pertama setiap kata tampil kapital."],
    ["text-indent: 24px;", "Mengatur jarak inden pada baris pertama paragraf."],
    ["letter-spacing: 2px;", "Mengatur jarak antarhuruf."],
    ["word-spacing: 5px;", "Mengatur jarak antarkata."],
    ["line-height: 1.5;", "Mengatur tinggi baris dan jarak vertikal antarbaris teks."],
    ["white-space: nowrap;", "Mencegah teks membungkus ke baris berikutnya."],
    ["overflow-wrap: anywhere;", "Mengizinkan kata panjang dipotong agar tidak meluber."],
    ["width: 100%;", "Mengatur lebar elemen menjadi 100% dari area induknya."],
    ["height: 200px;", "Mengatur tinggi elemen."],
    ["min-width: 200px;", "Menentukan lebar minimum elemen."],
    ["max-width: 600px;", "Membatasi lebar maksimum elemen."],
    ["min-height: 100vh;", "Menentukan tinggi minimum sebesar tinggi viewport."],
    ["max-height: 400px;", "Membatasi tinggi maksimum elemen."],
    ["margin: 10px;", "Mengatur jarak di luar batas elemen pada semua sisi."],
    ["margin: 10px 20px;", "Mengatur margin atas-bawah 10px dan kiri-kanan 20px."],
    ["margin-top: 10px;", "Mengatur jarak luar bagian atas."],
    ["margin-right: 10px;", "Mengatur jarak luar bagian kanan."],
    ["margin-bottom: 10px;", "Mengatur jarak luar bagian bawah."],
    ["margin-left: 10px;", "Mengatur jarak luar bagian kiri."],
    ["padding: 12px;", "Mengatur ruang di dalam elemen, antara konten dan border."],
    ["padding: 10px 20px;", "Mengatur padding atas-bawah 10px dan kiri-kanan 20px."],
    ["padding-top: 10px;", "Mengatur ruang dalam bagian atas."],
    ["padding-right: 10px;", "Mengatur ruang dalam bagian kanan."],
    ["padding-bottom: 10px;", "Mengatur ruang dalam bagian bawah."],
    ["padding-left: 10px;", "Mengatur ruang dalam bagian kiri."],
    ["border: 1px solid black;", "Mengatur garis tepi: ketebalan, jenis garis, dan warna."],
    ["border-width: 2px;", "Mengatur ketebalan garis tepi."],
    ["border-style: dashed;", "Mengatur bentuk garis tepi. Nilai: solid, dashed, dotted, double, none."],
    ["border-color: #333;", "Mengatur warna garis tepi."],
    ["border-radius: 12px;", "Membulatkan sudut elemen."],
    ["border-radius: 50%;", "Membuat elemen persegi menjadi lingkaran jika lebar dan tingginya sama."],
    ["box-sizing: border-box;", "Membuat width dan height sudah mencakup padding serta border."],
    ["box-sizing: content-box;", "Perilaku default: width dan height hanya menghitung area konten."],
    ["box-shadow: 0 4px 10px #0003;", "Menambahkan bayangan di sekitar elemen."],
    ["display: block;", "Menjadikan elemen blok; biasanya mengambil lebar penuh dan mulai di baris baru."],
    ["display: inline;", "Menjadikan elemen sebaris; width dan height biasanya tidak berlaku seperti elemen blok."],
    ["display: inline-block;", "Menjadikan elemen sebaris tetapi tetap dapat diatur width dan height."],
    ["display: none;", "Menyembunyikan elemen dan menghapus ruangnya dari tata letak."],
    ["display: flex;", "Mengaktifkan Flexbox untuk menyusun elemen anak dalam satu arah utama."],
    ["display: grid;", "Mengaktifkan CSS Grid untuk menyusun elemen dalam baris dan kolom."],
    ["display: inline-flex;", "Flexbox yang perilaku luarnya sebaris."],
    ["flex-direction: row;", "Menyusun item Flexbox secara horizontal dari kiri ke kanan."],
    ["flex-direction: row-reverse;", "Menyusun item horizontal dengan urutan terbalik."],
    ["flex-direction: column;", "Menyusun item Flexbox secara vertikal dari atas ke bawah."],
    ["flex-direction: column-reverse;", "Menyusun item vertikal dengan urutan terbalik."],
    ["flex-wrap: wrap;", "Mengizinkan item Flexbox turun ke baris berikutnya jika ruang tidak cukup."],
    ["flex-wrap: nowrap;", "Memaksa item tetap dalam satu baris."],
    ["flex: 1;", "Mengizinkan item Flexbox tumbuh dan berbagi ruang yang tersedia."],
    ["flex-grow: 1;", "Mengatur kemampuan item untuk tumbuh mengisi ruang kosong."],
    ["flex-shrink: 0;", "Mencegah item Flexbox menyusut."],
    ["flex-basis: 200px;", "Menentukan ukuran awal item sebelum ruang dibagikan."],
    ["justify-content: flex-start;", "Mengatur item ke awal sumbu utama."],
    ["justify-content: center;", "Memusatkan item pada sumbu utama."],
    ["justify-content: flex-end;", "Mengatur item ke akhir sumbu utama."],
    ["justify-content: space-between;", "Memberi jarak merata di antara item; ujung tidak mendapat ruang tambahan."],
    ["justify-content: space-around;", "Memberi ruang di sekitar setiap item."],
    ["justify-content: space-evenly;", "Membuat jarak antaritem dan tepi sama rata."],
    ["align-items: stretch;", "Meregangkan item agar memenuhi area sumbu silang jika memungkinkan."],
    ["align-items: flex-start;", "Menempatkan item di awal sumbu silang."],
    ["align-items: center;", "Memusatkan item pada sumbu silang."],
    ["align-items: flex-end;", "Menempatkan item di akhir sumbu silang."],
    ["align-self: center;", "Mengatur perataan satu item Flexbox secara terpisah."],
    ["gap: 10px;", "Mengatur jarak antaritem Flexbox atau Grid."],
    ["row-gap: 10px;", "Mengatur jarak antarbaris pada Grid atau Flexbox yang membungkus."],
    ["column-gap: 20px;", "Mengatur jarak antarkolom."],
    ["grid-template-columns: 1fr 1fr;", "Membuat dua kolom Grid dengan lebar sama."],
    ["grid-template-columns: repeat(3, 1fr);", "Membuat tiga kolom Grid dengan lebar sama."],
    ["grid-template-rows: auto 1fr;", "Mengatur tinggi baris Grid; auto mengikuti konten dan 1fr mengambil ruang tersisa."],
    ["grid-column: span 2;", "Membuat item Grid melebar sebanyak dua kolom."],
    ["grid-row: span 2;", "Membuat item Grid menempati dua baris."],
    ["place-items: center;", "Memusatkan item Grid pada sumbu horizontal dan vertikal."],
    ["place-content: center;", "Memusatkan keseluruhan isi Grid di dalam area Grid."],
    ["position: static;", "Posisi normal bawaan; top, right, bottom, left tidak menggeser elemen."],
    ["position: relative;", "Memungkinkan elemen digeser relatif dari posisi normalnya dan menjadi acuan anak absolute."],
    ["position: absolute;", "Mengeluarkan elemen dari alur normal dan memosisikannya terhadap ancestor yang diposisikan."],
    ["position: fixed;", "Memasang elemen relatif terhadap viewport sehingga tetap di tempat saat halaman digulir."],
    ["position: sticky;", "Membuat elemen mengikuti alur normal lalu menempel saat mencapai batas scroll."],
    ["top: 0;", "Mengatur jarak dari sisi atas untuk elemen yang diposisikan."],
    ["right: 0;", "Mengatur jarak dari sisi kanan."],
    ["bottom: 0;", "Mengatur jarak dari sisi bawah."],
    ["left: 0;", "Mengatur jarak dari sisi kiri."],
    ["inset: 0;", "Mengatur top, right, bottom, dan left sekaligus menjadi 0."],
    ["z-index: 10;", "Mengatur urutan tumpukan elemen yang posisinya mendukung z-index."],
    ["overflow: visible;", "Membiarkan konten yang keluar dari kotak tetap terlihat."],
    ["overflow: hidden;", "Memotong konten yang keluar dari kotak."],
    ["overflow: auto;", "Menampilkan scrollbar hanya ketika konten meluap."],
    ["overflow: scroll;", "Menyediakan scrollbar meskipun konten tidak meluap."],
    ["overflow-x: auto;", "Mengatur overflow dan scroll pada arah horizontal."],
    ["overflow-y: auto;", "Mengatur overflow dan scroll pada arah vertikal."],
    ["cursor: pointer;", "Mengubah kursor menjadi tangan untuk menandakan elemen dapat diklik."],
    ["cursor: not-allowed;", "Menampilkan kursor larangan untuk aksi yang tidak tersedia."],
    ["visibility: hidden;", "Menyembunyikan elemen tetapi tetap mempertahankan ruang tata letaknya."],
    ["visibility: visible;", "Menampilkan elemen."],
    ["pointer-events: none;", "Membuat elemen tidak menerima interaksi pointer."],
    ["object-fit: cover;", "Mengisi kotak gambar/video sambil mempertahankan rasio; sebagian gambar bisa terpotong."],
    ["object-fit: contain;", "Menampilkan seluruh gambar/video di dalam kotak; ruang kosong mungkin tersisa."],
    ["aspect-ratio: 16 / 9;", "Menentukan rasio lebar dan tinggi elemen."],
    ["transform: scale(1.1);", "Memperbesar atau memperkecil elemen."],
    ["transform: rotate(45deg);", "Memutar elemen sebesar sudut yang ditentukan."],
    ["transform: translateX(20px);", "Menggeser elemen secara horizontal."],
    ["transform: translateY(-10px);", "Menggeser elemen secara vertikal."],
    ["transition: all 0.3s ease;", "Menghaluskan perubahan nilai properti selama durasi tertentu."],
    ["transition-duration: 0.3s;", "Mengatur lama transisi."],
    ["transition-delay: 0.2s;", "Mengatur jeda sebelum transisi dimulai."],
    ["animation: pulse 2s infinite;", "Menjalankan animasi bernama pulse selama 2 detik dan mengulang terus."],
    ["@keyframes pulse { ... }", "Mendefinisikan tahapan perubahan dalam animasi CSS."],
    ["list-style: none;", "Menghilangkan penanda default pada daftar."],
    ["list-style-type: disc;", "Mengatur penanda daftar menjadi bullet bulat."],
    ["outline: 2px solid blue;", "Menggambar garis luar di luar border tanpa mengubah ukuran layout."],
    ["outline: none;", "Menghilangkan outline; jangan gunakan tanpa menyediakan indikator fokus pengganti."],
    ["filter: blur(4px);", "Memberi efek blur pada tampilan elemen."],
    ["filter: brightness(1.2);", "Mengatur kecerahan elemen."],
    ["filter: grayscale(100%);", "Mengubah tampilan menjadi hitam-putih."],
    ["backdrop-filter: blur(10px);", "Memberi efek filter pada area di belakang elemen yang transparan."],
    ["user-select: none;", "Mencegah teks pada elemen dipilih pengguna."],
    ["scroll-behavior: smooth;", "Membuat perpindahan scroll berlangsung halus."],
    ["@media (max-width: 600px) { ... }", "Menjalankan aturan hanya saat lebar viewport 600px atau kurang; berguna untuk layar ponsel."],
    ["@media (min-width: 768px) { ... }", "Menjalankan aturan saat viewport minimal 768px."],
    ["@media (orientation: portrait) { ... }", "Menjalankan aturan saat layar lebih tinggi daripada lebarnya."],
    ["@media (orientation: landscape) { ... }", "Menjalankan aturan saat layar lebih lebar daripada tingginya."],
    ["--main-color: #09f;", "Mendeklarasikan CSS custom property (variabel) yang diawali dua tanda minus."],
    ["color: var(--main-color);", "Menggunakan nilai dari CSS custom property."],
    ["width: calc(100% - 20px);", "Menghitung nilai CSS dari operasi matematika dengan calc()."],
    ["font-size: clamp(14px, 2vw, 24px);", "Membuat ukuran font responsif dengan batas minimum 14px dan maksimum 24px."]
  ],
  javascript: [
    ["// comment", "Writes a single-line comment that JavaScript does not execute."],
    ["/* comment */", "Writes a multi-line comment."],
    ["const name = value;", "Declares a block-scoped variable that cannot be reassigned."],
    ["let count = 0;", "Declares a block-scoped variable that can be reassigned."],
    ["var oldName = value;", "Older function-scoped variable declaration. Prefer const or let in modern code."],
    ["'text' / \"text\" / `text`", "Creates strings. Template literals use backticks and can insert expressions with ${...}."],
    ["// number, string, boolean, null, undefined", "Common primitive value types in JavaScript."],
    ["const items = [1, 2, 3];", "Creates an array, an ordered collection accessed by zero-based index."],
    ["const user = { name: 'Ada' };", "Creates an object containing key-value properties."],
    ["function greet(name) { ... }", "Declares a reusable function with optional parameters."],
    ["const greet = (name) => { ... };", "Creates an arrow function, often used for callbacks."],
    ["return value;", "Ends a function and optionally sends a result back to its caller."],
    ["if (condition) { ... } else { ... }", "Runs different code depending on whether a condition is truthy."],
    ["switch (value) { case ... }", "Selects one branch from multiple possible matching cases."],
    ["for (let i = 0; i < 5; i++) { ... }", "Repeats code while the loop condition remains true."],
    ["for (const item of items) { ... }", "Loops through values in an iterable such as an array or string."],
    ["while (condition) { ... }", "Repeats code while a condition is true."],
    ["break; / continue;", "break exits a loop or switch; continue skips to the next loop iteration."],
    ["array.length", "Returns the number of elements in an array or the number of characters in a string."],
    ["array.push(value) / array.pop()", "Adds an item to the end of an array or removes its last item."],
    ["array.map(item => ...)", "Creates a new array by transforming each element."],
    ["array.filter(item => ...)", "Creates a new array containing only elements that pass a test."],
    ["array.find(item => ...)", "Returns the first element that passes a test, or undefined."],
    ["array.forEach(item => ...)", "Runs a callback once for each array element."],
    ["array.includes(value)", "Checks whether an array or string contains a value."],
    ["Object.keys(object)", "Returns an array of an object's own enumerable property names."],
    ["Number(value) / String(value)", "Converts a value to a number or string."],
    ["Math.random() / Math.floor()", "Generates a random decimal or rounds a number down to the nearest integer."],
    ["JSON.stringify(data)", "Converts a JavaScript value into JSON text."],
    ["JSON.parse(text)", "Parses valid JSON text into a JavaScript value."],
    ["document.querySelector('.item')", "Finds the first element matching a CSS selector."],
    ["document.querySelectorAll('p')", "Finds all matching elements and returns a NodeList."],
    ["document.getElementById('app')", "Finds an element by its unique id."],
    ["element.textContent = 'Hello';", "Reads or replaces an element's plain text content."],
    ["element.innerHTML = '<b>Hi</b>'", "Reads or replaces HTML inside an element. Avoid inserting untrusted content."],
    ["element.classList.add('active')", "Adds a CSS class. Also available: remove(), toggle(), and contains()."],
    ["element.setAttribute('title', 'Info')", "Sets an HTML attribute on an element."],
    ["document.createElement('div')", "Creates a new element that can later be inserted into the document."],
    ["parent.append(child)", "Inserts a node or text at the end of a parent element."],
    ["element.addEventListener('click', fn)", "Runs a function when an event such as click, input, or submit occurs."],
    ["event.preventDefault()", "Prevents the browser's default action for an event when allowed."],
    ["console.log(value)", "Prints a value to the developer console for debugging."],
    ["setTimeout(fn, 1000)", "Schedules a function to run once after a delay in milliseconds."],
    ["setInterval(fn, 1000)", "Schedules a function to repeat at an interval; clear it with clearInterval()."],
    ["try { ... } catch (error) { ... }", "Handles exceptions so an error can be managed instead of stopping the current flow."],
    ["throw new Error('message')", "Raises an exception with a descriptive error message."],
    ["Promise / async / await", "Handles asynchronous operations. await pauses an async function until a promise settles."],
    ["fetch('/data.json')", "Makes a network request and returns a Promise for the response."],
    ["localStorage.setItem(key, value)", "Stores a string in browser storage that persists between sessions."],
    ["localStorage.getItem(key)", "Reads a stored string, or returns null if the key does not exist."],
    ["import / export", "Shares code between JavaScript modules."]
  ]
};
let dictionaryLanguage = "html";
const dictionaryDialog = document.querySelector("#dictionary-dialog");
const cssColorNames = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(" ");
const colorSyntax = [
  ["#RRGGBB", "Format HEX enam digit untuk merah, hijau, dan biru."],
  ["#RGB", "Format HEX singkat; setiap digit digandakan, misalnya #09f menjadi #0099ff."],
  ["#RRGGBBAA", "HEX delapan digit; dua digit terakhir menentukan alpha/transparansi."],
  ["rgb(255 0 0)", "Menentukan warna memakai kanal merah, hijau, dan biru."],
  ["rgba(255, 0, 0, 0.5)", "Format RGB dengan alpha; 0 transparan dan 1 opak."],
  ["hsl(0 100% 50%)", "Hue, saturation, dan lightness; berguna untuk mengatur variasi warna."],
  ["hsla(0, 100%, 50%, 0.5)", "Format HSL dengan alpha/transparansi."],
  ["hwb(0 0% 0%)", "Hue, whiteness, blackness, dan alpha opsional."],
  ["lab(50% 40 30)", "Warna dalam ruang CIELAB yang lebih berorientasi persepsi."],
  ["lch(50% 60 30)", "Format LAB berbentuk silinder: lightness, chroma, hue."],
  ["oklab(0.7 0.1 0.1)", "Ruang warna OKLab yang dirancang agar perubahan terasa lebih seragam secara visual."],
  ["oklch(70% 0.15 200)", "Format OKLCH: lightness, chroma, dan hue."],
  ["color(display-p3 1 0 0)", "Memilih warna dari ruang warna display-p3 pada perangkat yang mendukung."],
  ["transparent", "Warna transparan sepenuhnya."],
  ["currentColor", "Menggunakan nilai properti color elemen saat ini."]
];
function hexToRgb(hex) {
  const value=hex.replace("#","");
  return [parseInt(value.slice(0,2),16),parseInt(value.slice(2,4),16),parseInt(value.slice(4,6),16)];
}
function rgbToHsv(r,g,b) {
  r/=255;g/=255;b/=255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
  let h=0,s=max===0?0:d/max,v=max;
  if(d) {
    if(max===r) h=((g-b)/d)%6;
    else if(max===g) h=(b-r)/d+2;
    else h=(r-g)/d+4;
    h*=60;if(h<0)h+=360;
  }
  return [h,s*100,v*100];
}
function hsvToRgb(h,s,v) {
  s/=100;v/=100;
  const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;
  let r=0,g=0,b=0;
  if(h<60){r=c;g=x;}else if(h<120){r=x;g=c;}else if(h<180){g=c;b=x;}else if(h<240){g=x;b=c;}else if(h<300){r=x;b=c;}else{r=c;b=x;}
  return [Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)];
}
function rgbToHex(rgb) { return "#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join("").toUpperCase(); }
let pickerHue=198,pickerSat=80,pickerVal=97;
const pickerCanvas=document.querySelector("#color-plane");
const pickerContext=pickerCanvas.getContext("2d");
function drawColorPlane() {
  const width=pickerCanvas.width,height=pickerCanvas.height;
  pickerContext.clearRect(0,0,width,height);
  pickerContext.fillStyle=`hsl(${pickerHue},100%,50%)`;
  pickerContext.fillRect(0,0,width,height);
  const white=pickerContext.createLinearGradient(0,0,width,0);
  white.addColorStop(0,"#fff");white.addColorStop(1,"rgba(255,255,255,0)");
  pickerContext.fillStyle=white;pickerContext.fillRect(0,0,width,height);
  const black=pickerContext.createLinearGradient(0,0,0,height);
  black.addColorStop(0,"rgba(0,0,0,0)");black.addColorStop(1,"#000");
  pickerContext.fillStyle=black;pickerContext.fillRect(0,0,width,height);
  const x=pickerSat/100*width,y=(1-pickerVal/100)*height;
  pickerContext.beginPath();pickerContext.arc(x,y,7,0,Math.PI*2);
  pickerContext.strokeStyle="#fff";pickerContext.lineWidth=2;pickerContext.stroke();
  pickerContext.beginPath();pickerContext.arc(x,y,9,0,Math.PI*2);
  pickerContext.strokeStyle="#111827";pickerContext.lineWidth=1;pickerContext.stroke();
}
function updatePickerUI(updateHex=true) {
  const hex=rgbToHex(hsvToRgb(pickerHue,pickerSat,pickerVal));
  document.querySelector("#color-preview").style.background=hex;
  if(updateHex)document.querySelector("#hex-input").value=hex;
  drawColorPlane();
}
function setPickerFromHex(hex) {
  if(!/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
  const [r,g,b]=hexToRgb(hex);
  [pickerHue,pickerSat,pickerVal]=rgbToHsv(r,g,b);
  document.querySelector("#hue-slider").value=String(Math.round(pickerHue));
  updatePickerUI(false);
  document.querySelector("#hex-input").value=hex.toUpperCase();
  return true;
}
function updatePickerPoint(event) {
  const rect=pickerCanvas.getBoundingClientRect();
  pickerSat=Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100));
  pickerVal=Math.max(0,Math.min(100,100-(event.clientY-rect.top)/rect.height*100));
  updatePickerUI();
}
let pickerDragging=false;
pickerCanvas.addEventListener("pointerdown",event=>{
  pickerDragging=true;pickerCanvas.setPointerCapture(event.pointerId);updatePickerPoint(event);
});
pickerCanvas.addEventListener("pointermove",event=>{if(pickerDragging)updatePickerPoint(event);});
pickerCanvas.addEventListener("pointerup",()=>pickerDragging=false);
pickerCanvas.addEventListener("pointercancel",()=>pickerDragging=false);
document.querySelector("#hue-slider").addEventListener("input",event=>{
  pickerHue=Number(event.target.value);updatePickerUI();
});
document.querySelector("#hex-input").addEventListener("input",event=>{
  const value=event.target.value.trim();
  if(/^#[0-9a-fA-F]{6}$/.test(value))setPickerFromHex(value);
});
document.querySelector("#hex-input").addEventListener("change",event=>{
  const value=event.target.value.trim();
  if(!setPickerFromHex(value))event.target.value=rgbToHex(hsvToRgb(pickerHue,pickerSat,pickerVal));
});
async function copyColor(value) {
  try {
    await navigator.clipboard.writeText(value);
    setSaveStatus("Copied "+value);
  } catch (_) {
    const input=document.createElement("textarea");
    input.value=value;document.body.append(input);input.select();
    document.execCommand("copy");input.remove();
    setSaveStatus("Copied "+value);
  }
}
function renderColorDictionary(query) {
  const list=document.querySelector("#dictionary-list");
  list.innerHTML="";
  colorSyntax.filter(([syntax,description]) => (syntax+" "+description).toLowerCase().includes(query)).forEach(([syntax,description]) => {
    const card=document.createElement("article"); card.className="dictionary-entry";
    const code=document.createElement("code"); code.textContent=syntax;
    const text=document.createElement("p"); text.textContent=description;
    card.append(code,text); list.append(card);
  });
  const canvas=document.createElement("canvas");
  const context=canvas.getContext("2d");
  cssColorNames.forEach(name => {
    if(!name.includes(query)) return;
    context.fillStyle="#000000";
    context.fillStyle=name;
    const hex=context.fillStyle;
    const card=document.createElement("article"); card.className="dictionary-entry color-entry";
    const swatch=document.createElement("span"); swatch.className="color-swatch"; swatch.style.background=name;
    const code=document.createElement("code"); code.textContent=name+" · "+hex;
    const button=document.createElement("button"); button.type="button"; button.textContent="Copy";
    button.addEventListener("click",()=>copyColor(hex));
    card.append(swatch,code,button); list.append(card);
  });
  if(!list.children.length) list.innerHTML='<p class="dictionary-empty">No matching color found.</p>';
}
function renderDictionary() {
  const query=document.querySelector("#dictionary-search").value.trim().toLowerCase();
  const colorMode=dictionaryLanguage==="colors";
  document.querySelector("#color-tools").hidden=!colorMode;
  if(colorMode) { renderColorDictionary(query); return; }
  const entries=dictionary[dictionaryLanguage].filter(([syntax,description]) =>
    syntax.toLowerCase().includes(query) || description.toLowerCase().includes(query)
  );
  const list=document.querySelector("#dictionary-list");
  list.innerHTML="";
  if(!entries.length) { list.innerHTML='<p class="dictionary-empty">No matching syntax found.</p>'; return; }
  entries.forEach(([syntax,description]) => {
    const card=document.createElement("article"); card.className="dictionary-entry";
    const code=document.createElement("code"); code.textContent=syntax;
    const text=document.createElement("p"); text.textContent=description;
    card.append(code,text); list.append(card);
  });
}
document.querySelector("#dictionary-button").addEventListener("click", () => {
  document.querySelector("#dictionary-search").value="";
  renderDictionary();
  dictionaryDialog.showModal();
});
document.querySelector("#close-dictionary").addEventListener("click",()=>dictionaryDialog.close());
document.querySelectorAll(".dictionary-tab").forEach(tab=>tab.addEventListener("click",()=>{
  dictionaryLanguage=tab.dataset.dictionary;
  document.querySelectorAll(".dictionary-tab").forEach(item=>item.classList.toggle("active",item===tab));
  renderDictionary();
}));
document.querySelector("#dictionary-search").addEventListener("input",renderDictionary);
document.querySelector("#copy-hex").addEventListener("click",()=>copyColor(document.querySelector("#hex-input").value.toUpperCase()));
document.querySelector("#insert-color").addEventListener("click", async () => {
  const activated = await activateCoreFile("css");
  if (!activated) return;
  const value = document.querySelector("#hex-input").value.toUpperCase();
  const range = editorView.state.selection.main;
  editorView.dispatch({
    changes: { from: range.from, to: range.to, insert: value },
    selection: { anchor: range.from + value.length }
  });
  scheduleSave();
  schedulePreview();
  dictionaryDialog.close();
});
setPickerFromHex("#38BDF8");
const themeToggle=document.querySelector("#theme-toggle");
function setTheme(theme){
  document.body.dataset.theme=theme;
  // Keep browser-provided controls and dialogs in sync with the selected UI theme.
  document.documentElement.style.colorScheme=theme;
  const colorSchemeMeta=document.querySelector('meta[name="color-scheme"]');
  if(colorSchemeMeta) colorSchemeMeta.content=theme;
  themeToggle.textContent=theme==="light"?"Dark":"Light";
  try{localStorage.setItem("damneditor:theme",theme);}catch(_){}
}
setTheme(localStorage.getItem("damneditor:theme")==="light"?"light":"dark");
themeToggle.addEventListener("click",()=>setTheme(document.body.dataset.theme==="light"?"dark":"light"));
document.querySelector("#project-structure").addEventListener("click", async () => {
  if (!storageReady) { await chooseStorageFolder(); if (!storageReady) return; }
  await refreshFileTree();
  document.querySelector("#files-dialog").showModal();
});
document.querySelector("#files-close").addEventListener("click", () => document.querySelector("#files-dialog").close());
const filesDialog = document.querySelector("#files-dialog");
filesDialog.addEventListener("click", event => { if (event.target === filesDialog) filesDialog.close(); });
document.querySelector("#files-refresh").addEventListener("click", refreshFileTree);
document.querySelector("#files-project-title").addEventListener("click", async () => {
  try {
    if (!projectsLoaded) await listProjects();
    else refreshProjectSelect();
    document.querySelector("#projects-dialog").showModal();
  } catch (error) { alert(error.message); }
});
document.querySelector("#refresh-projects").addEventListener("click", async () => {
  const button = document.querySelector("#refresh-projects");
  button.disabled = true;
  try { await listProjects(); }
  catch (error) { alert(error.message); }
  finally { button.disabled = false; }
});
document.querySelector("#create-project").addEventListener("click", createProject);
document.querySelector("#files-locate").addEventListener("click", async () => {
  const currentPath = currentEditorFilePath();
  if (!currentPath) return;
  explorerBrowsePath = currentPath;
  selectedExplorerPath = currentPath;
  expandExplorerAncestors(currentPath);
  await refreshFileTree(currentPath);
  [...document.querySelectorAll(".tree-row")].find(row => row.dataset.path === currentPath)?.scrollIntoView({ block: "center", behavior: "smooth" });
});
let explorerSearchTimer = null;
document.querySelector("#files-search").addEventListener("input", () => {
  clearTimeout(explorerSearchTimer);
  explorerSearchTimer = setTimeout(() => refreshFileTree(), 280);
});
document.querySelector("#context-close").addEventListener("click", () => document.querySelector("#file-context-dialog").close());
document.querySelectorAll("[data-file-action]").forEach(button => button.addEventListener("click", async () => {
  const action = button.dataset.fileAction;
  document.querySelector("#file-context-dialog").close();
  await runExplorerAction(action);
}));
document.querySelector("#close-projects").addEventListener("click", () => document.querySelector("#projects-dialog").close());
document.querySelector("#close-projects-bottom").addEventListener("click", () => document.querySelector("#projects-dialog").close());
document.querySelector("#open-project").addEventListener("click", () => loadProject(document.querySelector("#project-select").value));
document.querySelector("#duplicate-project").addEventListener("click", duplicateProject);
document.querySelector("#move-project").addEventListener("click", moveProject);
document.querySelector("#delete-project").addEventListener("click", deleteProject);
document.querySelector("#choose-storage-folder").addEventListener("click", chooseStorageFolder);
document.querySelector("#export-project").addEventListener("click", exportProject);
document.querySelector("#import-project").addEventListener("click", async () => {
  try { const result=await nativeRequest("import-zip"); if(result.projectId){await listProjects();await loadProject(result.projectId);setSaveStatus("Imported "+result.projectId);} } catch(error){if(error.message!=="Import dibatalkan.")alert(error.message);} 
});
async function createExplorerEntry(directory) {
  if (!activeProjectId) { alert("Open a project first."); return; }
  const name = prompt(directory ? "Nama folder:" : "Nama file (contoh app.js):");
  if (!name) return;
  let parent = "";
  const selectedPath = selectedExplorerPath || explorerBrowsePath || "";
  if (selectedPath) {
    const selected = findExplorerNode(selectedPath, explorerTree);
    parent = selected?.directory ? selected.path : selectedPath.includes("/") ? selectedPath.slice(0, selectedPath.lastIndexOf("/")) : "";
  }
  try {
    await nativeRequest("create-entry", { projectId: activeProjectId, parentPath: parent, name, directory });
    if (parent) { explorerBrowsePath = parent; selectedExplorerPath = parent; expandExplorerAncestors(parent, true); }
    await refreshFileTree(parent);
  } catch (error) { alert(error.message); }
}
function findExplorerNode(path, nodes) {
  for (const node of nodes) {
    if (node.path === path) return node;
    const found = node.children ? findExplorerNode(path, node.children) : null;
    if (found) return found;
  }
  return null;
}
document.querySelector("#new-folder").addEventListener("click", () => createExplorerEntry(true));
document.querySelector("#new-file").addEventListener("click", () => createExplorerEntry(false));




const workspace = document.querySelector("#workspace");
const resizeHandle = document.querySelector("#resize-handle");
const previewToggle = document.querySelector("#preview-toggle");
function setPreviewMode(enabled) {
  workspace.classList.toggle("preview-mode", enabled);
  previewToggle.setAttribute("aria-pressed", String(enabled));
  previewToggle.textContent = enabled ? "Editor" : "Preview";
  if (enabled) renderPreview();
  else editorView.focus();
}
previewToggle.addEventListener("click", () => {
  setPreviewMode(!workspace.classList.contains("preview-mode"));
});
let dragging = false;
resizeHandle.addEventListener("pointerdown", event => {
  dragging = true;
  resizeHandle.setPointerCapture(event.pointerId);
});
resizeHandle.addEventListener("pointermove", event => {
  if (!dragging) return;
  const bounds = workspace.getBoundingClientRect();
  if (window.matchMedia("(min-width: 760px)").matches) {
    const available = Math.max(1, bounds.width - resizeHandle.offsetWidth);
    const ratio = Math.max(.25, Math.min(.75, (event.clientX - bounds.left) / available));
    workspace.style.gridTemplateColumns = `minmax(0, ${ratio}fr) 7px minmax(0, ${1-ratio}fr)`;
  } else {
    const available = Math.max(1, bounds.height - resizeHandle.offsetHeight);
    const ratio = Math.max(.25, Math.min(.75, (event.clientY - bounds.top) / available));
    workspace.style.gridTemplateRows = `minmax(150px, ${ratio}fr) 7px minmax(120px, ${1-ratio}fr)`;
  }
});
function stopDragging() { dragging = false; }
resizeHandle.addEventListener("pointerup", stopDragging);
resizeHandle.addEventListener("pointercancel", stopDragging);
window.addEventListener("orientationchange", () => {
  workspace.style.removeProperty("grid-template-columns");
  workspace.style.removeProperty("grid-template-rows");
});

renderPreview();

initializeStorage();
