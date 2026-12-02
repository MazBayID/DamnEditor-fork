import { basicSetup } from "codemirror";
import { undo, redo } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import { startCompletion } from "@codemirror/autocomplete";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { createSaveController } from "./save-controller.mjs";
import { createRequestGuard } from "./request-guard.mjs";
import { mountDictionary } from "./dictionary.js";
import { buildProjectTree, filterProjectTree, getProjectTreeIcon, isActiveProjectFilePath } from "./project-tree.mjs";

let entryPath = "index.html";
let suppressEditorChange = false;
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
const previewViewportTools = document.querySelector(".preview-viewport-tools");
const previewRefresh = document.querySelector("#preview-refresh");
function setPreviewViewport(size) {
  const fit = size === "fit";
  const dimensions = fit ? null : size.split("x").map(Number);
  preview.style.width = fit ? "100%" : dimensions[0] + "px";
  preview.style.height = fit ? "100%" : dimensions[1] + "px";
  preview.style.flex = fit ? "1 1 auto" : "0 0 auto";
  previewViewportTools.querySelectorAll("[data-viewport-size]").forEach(button => {
    const active = button.getAttribute("data-viewport-size") === String(size);
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("active", active);
  });
}
previewViewportTools.addEventListener("click", event => {
  const button = event.target.closest("[data-viewport-size]");
  if (button) setPreviewViewport(button.getAttribute("data-viewport-size"));
});
previewRefresh.addEventListener("click", () => { void renderPreview(); });
const previewError = document.querySelector("#preview-error");
const consoleToggle = document.querySelector("#console-toggle");
const consolePanel = document.querySelector("#preview-console");
const consoleOutput = document.querySelector("#console-output");
const consoleCount = document.querySelector("#console-count");
const consoleEntries = [];
const filesToggle = document.querySelector("#files-toggle");
const filesPanel = document.querySelector("#files-panel");
const filesList = document.querySelector("#files-list");
const filesFooter = document.querySelector("#files-footer");
const storageLocation = document.querySelector("#storage-location");
const projectSelect = document.querySelector("#project-select");
const projectNameLabel = document.querySelector(".project-name");
const projectNewButton = document.querySelector("#project-new-button");
const projectRenameButton = document.querySelector("#project-rename-button");
const projectDeleteButton = document.querySelector("#project-delete-button");
let currentProjectName = "first-project";
let currentProjectToken = "";
let currentPreviewScope = "00000000000000000000000000000000";
const chooseProjectFolderButton = document.querySelector("#choose-project-folder-button");
const currentFileName = document.querySelector("#current-file-name");
const activeEditorFile = document.querySelector("#active-editor-file");
const activeLanguage = document.querySelector("#active-language");
const newFileForm = document.querySelector("#new-file-form");
const newFileName = document.querySelector("#new-file-name");
const projectTreeSearch = document.querySelector("#project-tree-search");
const projectTreeHiddenToggle = document.querySelector("#project-tree-hidden-toggle");
const projectTreeRefresh = document.querySelector("#project-tree-refresh");
let currentProjectFiles = [];
let showHiddenProjectFiles = true;
const pendingRequests = new Map();
const fileListRequests = createRequestGuard();
const activeFileRequests = createRequestGuard();
let requestSequence = 0;
let previewTimer = 0;
let editor;
const codeTools = document.querySelector("#code-tools");
codeTools.addEventListener("click", event => {
  const button = event.target.closest("[data-code-insert]");
  if (!button || !editor) return;
  const insert = button.getAttribute("data-code-insert") || "";
  const cursorOffset = Number(button.getAttribute("data-cursor-offset") || 0);
  const selection = editor.state.selection.main;
  const cursor = cursorOffset < 0 ? insert.length + cursorOffset : insert.length;
  editor.dispatch({
    changes: { from: selection.from, to: selection.to, insert },
    selection: { anchor: selection.from + cursor }
  });
  editor.focus();
});
document.querySelector("#code-undo").addEventListener("click", () => { if (editor) undo(editor); editor?.focus(); });
document.querySelector("#code-redo").addEventListener("click", () => { if (editor) redo(editor); editor?.focus(); });
document.querySelector("#code-find").addEventListener("click", () => { if (editor) openSearchPanel(editor); editor?.focus(); });
document.querySelector("#code-complete").addEventListener("click", () => { if (editor) startCompletion(editor); editor?.focus(); });
const languageCompartment = new Compartment();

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
    }, action === "import-project" || action === "import-html" || action === "export-project" || action === "choose-project-folder" ? 600000 : 20000);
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

function recoveryStorageKey(path, projectName = currentProjectName) {
  return "damneditor:recovery:" + encodeURIComponent(projectName) + ":" + encodeURIComponent(path);
}

function clearRecoveryDrafts(projectName = null) {
  const prefix = projectName === null
    ? "damneditor:recovery:"
    : "damneditor:recovery:" + encodeURIComponent(projectName) + ":";
  try {
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index);
      if (key && key.startsWith(prefix)) localStorage.removeItem(key);
    }
  } catch (_) {}
}

function migrateProjectRecoveryDrafts(oldName, newName) {
  const oldPrefix = "damneditor:recovery:" + encodeURIComponent(oldName) + ":";
  const newPrefix = "damneditor:recovery:" + encodeURIComponent(newName) + ":";
  try {
    const moves = [];
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (key && key.startsWith(oldPrefix)) {
        moves.push([key, newPrefix + key.slice(oldPrefix.length), localStorage.getItem(key)]);
      }
    }
    for (const [oldKey, newKey, value] of moves) {
      localStorage.setItem(newKey, value);
      localStorage.removeItem(oldKey);
    }
  } catch (_) {}
}

function migrateFolderRecoveryDrafts(oldPath, newPath) {
  const prefix = "damneditor:recovery:" + encodeURIComponent(currentProjectName) + ":";
  try {
    const moves = [];
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key || !key.startsWith(prefix)) continue;
      const oldEncodedPath = key.slice(prefix.length);
      const storedPath = decodeURIComponent(oldEncodedPath);
      if (storedPath !== oldPath && !storedPath.startsWith(oldPath + "/")) continue;
      const updatedPath = newPath + storedPath.slice(oldPath.length);
      moves.push([key, prefix + encodeURIComponent(updatedPath), localStorage.getItem(key)]);
    }
    for (const [oldKey, newKey, value] of moves) {
      localStorage.setItem(newKey, value);
      localStorage.removeItem(oldKey);
    }
  } catch (_) {}
}

function languageExtensionForPath(path) {
  const extension = path.split(".").pop().toLowerCase();
  if (extension === "css") return css();
  if (extension === "js" || extension === "mjs") return javascript();
  return html();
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
      const key = recoveryStorageKey(entryPath);
      if (content === null) localStorage.removeItem(key);
      else localStorage.setItem(key, content);
    } catch (_) {}
  }
});

let previewRenderToken = 0;

function projectPreviewOrigin() {
  return "https://p-" + currentPreviewScope.slice(0, 24) + "-" + currentProjectToken + ".damneditor-preview.local";
}

function projectPreviewUrl(path, version, mode = "project") {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const projectSegment = encodeURIComponent(currentProjectName);
  return projectPreviewOrigin() + "/" + mode + "/" + projectSegment + "/" + encoded + "?v=" + version;
}

async function renderPreview() {
  const token = ++previewRenderToken;
  previewError.hidden = true;
  clearConsole();
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (token !== previewRenderToken) return;
    if (snapshot.savedRevision !== snapshot.revision) {
      updatePreviewError("Preview menunggu file berhasil disimpan.");
      return;
    }
  } catch (error) {
    if (token !== previewRenderToken) return;
    updatePreviewError("Preview tidak dapat diperbarui: " + (error.message || "Save failed"));
    return;
  }
  const extension = entryPath.split(".").pop().toLowerCase();
  const mode = extension === "html" || extension === "htm" ? "project" : "preview";
  const url = projectPreviewUrl(entryPath, token, mode);
  if (token === previewRenderToken) preview.src = url;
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
  if (event.source !== preview.contentWindow || event.origin !== projectPreviewOrigin() || !event.data || typeof event.data !== "object") return;
  if (event.data.type === "damneditor-console") {
    if (!["log", "info", "warn", "error"].includes(event.data.level)) return;
    addConsoleEntry(event.data.level, event.data.message, event.data.timestamp);
  } else if (event.data.type === "damneditor-preview-error") {
    updatePreviewError(event.data.message || "Preview error");
  }
});


function setFilesOpen(open) {
  filesPanel.hidden = !open;
  filesToggle.setAttribute("aria-expanded", String(open));
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

const expandedProjectFolders = new Set();
let fileTreeItemId = 0;

function renderFileList(files) {
  filesList.replaceChildren();
  filesList.classList.add("project-file-tree", "show-indent-guide");
  if (!files.length) {
    const empty = document.createElement("div");
    empty.className = "files-empty";
    empty.textContent = "Belum ada file di proyek ini.";
    filesList.append(empty);
    return;
  }

  const fullTree = buildProjectTree(files);
  const validFolders = new Set();
  const collectFolderPaths = nodes => {
    for (const node of nodes) {
      if (node.type !== "folder") continue;
      validFolders.add(node.path);
      collectFolderPaths(node.children);
    }
  };
  collectFolderPaths(fullTree);

  const searchTerm = projectTreeSearch.value.trim();
  const tree = filterProjectTree(fullTree, searchTerm, showHiddenProjectFiles);
  projectTreeHiddenToggle.setAttribute("aria-pressed", String(showHiddenProjectFiles));
  projectTreeHiddenToggle.textContent = showHiddenProjectFiles ? "Hidden: On" : "Hidden: Off";

  if (!tree.length) {
    const empty = document.createElement("div");
    empty.className = "files-empty";
    empty.textContent = searchTerm ? "Tidak ada file yang cocok." : "Tidak ada file yang ditampilkan.";
    filesList.append(empty);
  }

  const renderNode = (node, depth, parent) => {
    const isFolder = node.type === "folder";
    const forceExpanded = Boolean(searchTerm && isFolder && node.children.length);
    const expanded = isFolder && (expandedProjectFolders.has(node.path) || forceExpanded);

    const row = document.createElement("div");
    row.className = "project-file-row" + (isFolder ? " project-folder-row" : "");
    row.dataset.path = node.path;
    row.dataset.type = isFolder ? "folder" : "file";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "project-file" + (isFolder ? " folder" : "") + (isActiveProjectFilePath(node.path, entryPath) ? " active" : "");
    button.setAttribute("role", "listitem");
    button.dataset.path = node.path;
    button.dataset.type = isFolder ? "folder" : "file";
    button.style.setProperty("--tree-depth", String(depth));

    const icon = document.createElement("span");
    const iconData = getProjectTreeIcon(node, expanded);
    icon.className = "project-file-icon " + iconData.type;
    icon.setAttribute("aria-hidden", "true");
    if (isFolder) {
      const disclosure = document.createElement("span");
      disclosure.className = "project-tree-chevron";
      disclosure.textContent = expanded ? "▾" : "▸";
      const folderGlyph = document.createElement("span");
      folderGlyph.className = "project-tree-folder-glyph";
      icon.append(disclosure, folderGlyph);
      button.setAttribute("aria-expanded", String(expanded));
    } else {
      icon.textContent = iconData.label;
    }

    const info = document.createElement("span");
    info.className = "project-file-info";
    const name = document.createElement("span");
    name.className = "project-file-name";
    name.textContent = node.name;
    const meta = document.createElement("span");
    meta.className = "project-file-meta";
    meta.textContent = isFolder
      ? node.children.length + (node.children.length === 1 ? " item" : " items")
      : formatFileSize(Number(node.size) || 0);
    info.append(name, meta);
    button.append(icon, info);

    let childContainer = null;
    if (isFolder) {
      const childId = "project-folder-" + (++fileTreeItemId);
      button.setAttribute("aria-controls", childId);
      childContainer = document.createElement("div");
      childContainer.className = "project-folder-content";
      childContainer.id = childId;
      childContainer.setAttribute("role", "group");
      childContainer.hidden = !expanded;

      button.addEventListener("click", () => {
        const nextExpanded = childContainer.hidden;
        if (nextExpanded) expandedProjectFolders.add(node.path);
        else expandedProjectFolders.delete(node.path);
        button.setAttribute("aria-expanded", String(nextExpanded));
        icon.className = "project-file-icon " + getProjectTreeIcon(node, nextExpanded).type;
        icon.querySelector(".project-tree-chevron").textContent = nextExpanded ? "▾" : "▸";
        childContainer.hidden = !nextExpanded;

        if (nextExpanded && childContainer.dataset.rendered !== "true") {
          if (node.children.length) {
            const fragment = document.createDocumentFragment();
            for (const child of node.children) renderNode(child, depth + 1, fragment);
            childContainer.append(fragment);
          } else {
            const emptyFolder = document.createElement("div");
            emptyFolder.className = "project-folder-empty";
            emptyFolder.textContent = "Folder kosong";
            childContainer.append(emptyFolder);
          }
          childContainer.dataset.rendered = "true";
        }
      });
    } else {
      button.addEventListener("click", () => { void openProjectFile(node.path); });
    }

    row.append(button);
    const more = document.createElement("button");
    more.type = "button";
    more.className = "project-file-more";
    more.textContent = "⋯";
    more.setAttribute("aria-label", "More actions for " + (isFolder ? "folder " : "file ") + node.name);
    more.setAttribute("aria-expanded", "false");
    const menu = document.createElement("div");
    menu.className = "project-file-menu";
    menu.hidden = true;

    const addAction = (label, action, ariaLabel = label) => {
      const control = document.createElement("button");
      control.type = "button";
      control.textContent = label;
      control.setAttribute("aria-label", ariaLabel);
      control.addEventListener("click", event => {
        event.stopPropagation();
        menu.hidden = true;
        more.setAttribute("aria-expanded", "false");
        action();
      });
      menu.append(control);
    };

    if (isFolder) {
      addAction("New file here", () => {
        newFileName.value = node.path + "/";
        newFileName.focus();
        filesFooter.textContent = "Masukkan nama file untuk membuatnya di folder " + node.path + ".";
      });
    }
    addAction("Rename", () => {
      if (isFolder) void renameProjectFolder(node.path);
      else void renameProjectFile(node.path);
    });
    addAction("Delete", () => {
      if (isFolder) void deleteProjectFolder(node.path, files);
      else void deleteProjectFile(node.path);
    });

    more.addEventListener("click", event => {
      event.stopPropagation();
      const open = menu.hidden;
      filesList.querySelectorAll(".project-file-menu").forEach(item => { item.hidden = true; });
      filesList.querySelectorAll(".project-file-more").forEach(item => item.setAttribute("aria-expanded", "false"));
      menu.hidden = !open;
      more.setAttribute("aria-expanded", String(open));
    });
    row.append(more, menu);
    parent.append(row);

    if (isFolder) {
      parent.append(childContainer);
      if (expanded) {
        if (node.children.length) {
          const fragment = document.createDocumentFragment();
          for (const child of node.children) renderNode(child, depth + 1, fragment);
          childContainer.append(fragment);
        } else {
          const emptyFolder = document.createElement("div");
          emptyFolder.className = "project-folder-empty";
          emptyFolder.textContent = "Folder kosong";
          childContainer.append(emptyFolder);
        }
        childContainer.dataset.rendered = "true";
      }
    }
  };

  const fragment = document.createDocumentFragment();
  for (const node of tree) renderNode(node, 0, fragment);
  filesList.append(fragment);

  for (const path of expandedProjectFolders) {
    if (!validFolders.has(path)) expandedProjectFolders.delete(path);
  }
}


async function refreshProjectList(requestId = null) {
  try {
    const result = await nativeRequest("list-projects");
    if (requestId !== null && !fileListRequests.isCurrent(requestId)) return false;
    const projects = Array.isArray(result.projects) ? result.projects : [];
    if (result.projectName) currentProjectName = result.projectName;
    if (result.projectToken) currentProjectToken = result.projectToken;
    if (result.previewScope) currentPreviewScope = result.previewScope;
    projectNameLabel.textContent = currentProjectName;
    projectSelect.replaceChildren();
    for (const project of projects) {
      const option = document.createElement("option");
      option.value = project.name;
      option.textContent = project.name;
      option.selected = project.name === currentProjectName;
      projectSelect.append(option);
    }
    projectSelect.disabled = projects.length === 0;
    projectRenameButton.disabled = projects.length === 0;
    projectDeleteButton.disabled = projects.length <= 1;
    projectNewButton.disabled = projects.length >= 100;
    try {
      const storage = await nativeRequest("storage-info");
      if (requestId !== null && !fileListRequests.isCurrent(requestId)) return false;
      if (storage.location) storageLocation.textContent = storage.location;
    } catch (_) {}
    return true;
  } catch (error) {
    if (requestId !== null && !fileListRequests.isCurrent(requestId)) return false;
    projectSelect.disabled = true;
    projectRenameButton.disabled = true;
    projectDeleteButton.disabled = true;
    filesFooter.textContent = error.message || "Daftar proyek tidak dapat dibaca.";
    return false;
  }
}

async function refreshFileList() {
  const requestId = fileListRequests.begin();
  const requestedProject = currentProjectName;
  filesList.replaceChildren();
  const loading = document.createElement("div");
  loading.className = "files-empty";
  loading.textContent = "Memuat file proyek...";
  filesList.append(loading);
  try {
    const projectListCurrent = await refreshProjectList(requestId);
    if (!projectListCurrent || !fileListRequests.isCurrent(requestId) || currentProjectName !== requestedProject) return;
    const result = await nativeRequest("list-files");
    if (!fileListRequests.isCurrent(requestId) || currentProjectName !== requestedProject) return;
    const files = Array.isArray(result.files) ? result.files : [];
    currentProjectFiles = files;
    renderFileList(files);
    filesFooter.textContent = files.length + " item · Maksimal 300 entri, kedalaman folder 8 tingkat";
  } catch (error) {
    if (!fileListRequests.isCurrent(requestId)) return;
    filesList.replaceChildren();
    const message = document.createElement("div");
    message.className = "files-error";
    message.textContent = error.message || "Tidak dapat membaca daftar file.";
    filesList.append(message);
  }
}

function loadProjectEntry(projectName, content, savedContent, projectToken) {
  fileListRequests.invalidate();
  activeFileRequests.invalidate();
  currentProjectName = projectName;
  if (projectToken) currentProjectToken = projectToken;
  entryPath = "index.html";
  projectNameLabel.textContent = projectName;
  currentFileName.textContent = entryPath;
  activeEditorFile.textContent = entryPath;
  activeLanguage.textContent = "HTML";
  suppressEditorChange = true;
  editor.dispatch({
    changes: { from: 0, to: editor.state.doc.length, insert: content },
    effects: languageCompartment.reconfigure(languageExtensionForPath(entryPath))
  });
  suppressEditorChange = false;
  if (content !== savedContent) saveController.markDirty();
  else {
    try { localStorage.removeItem(recoveryStorageKey(entryPath)); } catch (_) {}
    setSaveStatus("saved", "Saved");
  }
  expandedProjectFolders.clear();
  renderPreview();
}

async function switchProject(name) {
  if (!name || name === currentProjectName) return;
  const previousProject = currentProjectName;
  const previousToken = currentProjectToken;
  let nativeSwitched = false;
  fileListRequests.invalidate();
  activeFileRequests.invalidate();
  projectSelect.disabled = true;
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) throw new Error("Perubahan terakhir belum tersimpan; proyek tidak diganti.");
    const openedProject = await nativeRequest("open-project", { name });
    nativeSwitched = true;
    const projectName = openedProject.projectName || name;
    currentProjectToken = openedProject.projectToken || currentProjectToken;
    const result = await nativeRequest("read-file", { path: "index.html" });
    if (!result.exists) throw new Error("Proyek tidak memiliki index.html.");
    const savedContent = typeof result.content === "string" ? result.content : "";
    let draft = null;
    try { draft = localStorage.getItem(recoveryStorageKey("index.html", projectName)); } catch (_) {}
    loadProjectEntry(projectName, draft !== null ? draft : savedContent, savedContent, openedProject.projectToken);
    await refreshFileList();
    filesFooter.textContent = "Proyek aktif: " + currentProjectName;
  } catch (error) {
    if (nativeSwitched) {
      try {
        const restored = await nativeRequest("open-project", { name: previousProject });
        currentProjectToken = restored.projectToken || previousToken;
      } catch (_) {
        currentProjectToken = previousToken;
      }
    }
    filesFooter.textContent = error.message || "Proyek tidak dapat dibuka.";
    currentProjectName = previousProject;
    currentProjectToken = previousToken;
    projectNameLabel.textContent = previousProject;
    projectSelect.value = previousProject;
    renderFileList(currentProjectFiles);
  } finally {
    projectSelect.disabled = false;
  }
}

async function createProject() {
  const previousProject = currentProjectName;
  const previousToken = currentProjectToken;
  let createdNative = false;
  const name = window.prompt("Nama proyek baru:");
  if (name === null) return;
  const safeName = String(name).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(safeName) || safeName.startsWith(".de-")) {
    filesFooter.textContent = "Nama proyek harus 1–80 karakter: huruf, angka, spasi, titik, _ atau -.";
    return;
  }
  projectNewButton.disabled = true;
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) throw new Error("Perubahan terakhir belum tersimpan; proyek baru tidak dibuat.");
    const created = await nativeRequest("create-project", { name: safeName });
    createdNative = true;
    const projectName = created.projectName || safeName;
    currentProjectToken = created.projectToken || currentProjectToken;
    const result = await nativeRequest("read-file", { path: "index.html" });
    const content = typeof result.content === "string" ? result.content : "";
    loadProjectEntry(projectName, content, content, created.projectToken);
    await refreshFileList();
    filesFooter.textContent = "Proyek " + projectName + " berhasil dibuat.";
  } catch (error) {
    if (createdNative) {
      try { await nativeRequest("open-project", { name: previousProject }); } catch (_) {}
      currentProjectName = previousProject;
      currentProjectToken = previousToken;
      projectNameLabel.textContent = previousProject;
      await refreshProjectList();
    }
    filesFooter.textContent = error.message || "Proyek tidak dapat dibuat.";
  } finally {
    projectNewButton.disabled = false;
  }
}

async function renameActiveProject() {
  const nextName = window.prompt("Nama proyek baru:", currentProjectName);
  if (nextName === null) return;
  const safeName = String(nextName).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(safeName) || safeName.startsWith(".de-")) {
    filesFooter.textContent = "Nama proyek tidak valid.";
    return;
  }
  if (safeName === currentProjectName) return;
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) throw new Error("Perubahan terakhir belum tersimpan; rename dibatalkan.");
    const oldName = currentProjectName;
    const result = await nativeRequest("rename-project", { name: safeName });
    currentProjectName = result.projectName || safeName;
    currentProjectToken = result.projectToken || currentProjectToken;
    migrateProjectRecoveryDrafts(oldName, currentProjectName);
    projectNameLabel.textContent = currentProjectName;
    await refreshProjectList();
    renderPreview();
    filesFooter.textContent = "Proyek berhasil diubah namanya.";
  } catch (error) {
    filesFooter.textContent = error.message || "Nama proyek tidak dapat diubah.";
  }
}

async function deleteActiveProject() {
  const deletingName = currentProjectName;
  let projects = [];
  try {
    const listed = await nativeRequest("list-projects");
    projects = Array.isArray(listed.projects) ? listed.projects : [];
  } catch (error) {
    filesFooter.textContent = error.message || "Daftar proyek tidak dapat dibaca.";
    return;
  }
  const replacement = projects.find(project => project.name !== deletingName);
  if (!replacement) {
    filesFooter.textContent = "Minimal satu proyek harus tetap tersedia.";
    return;
  }
  if (!window.confirm("Hapus proyek " + deletingName + "? Proyek lain (" + replacement.name + ") akan dibuka terlebih dahulu. Tindakan ini tidak dapat dibatalkan.")) return;
  const previousToken = currentProjectToken;
  let replacementLoaded = false;
  projectDeleteButton.disabled = true;
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) throw new Error("Perubahan terakhir belum tersimpan; penghapusan dibatalkan.");
    const openedProject = await nativeRequest("open-project", { name: replacement.name });
    currentProjectToken = openedProject.projectToken || currentProjectToken;
    const result = await nativeRequest("read-file", { path: "index.html" });
    if (!result.exists) throw new Error("Proyek pengganti tidak memiliki index.html.");
    const savedContent = result.content || "";
    let draft = null;
    try { draft = localStorage.getItem(recoveryStorageKey("index.html", replacement.name)); } catch (_) {}
    loadProjectEntry(replacement.name, draft !== null ? draft : savedContent, savedContent, openedProject.projectToken);
    replacementLoaded = true;
    await nativeRequest("delete-project", { name: deletingName });
    clearRecoveryDrafts(deletingName);
    await refreshFileList();
    filesFooter.textContent = "Proyek " + deletingName + " berhasil dihapus.";
  } catch (error) {
    if (!replacementLoaded) {
      try {
        const restored = await nativeRequest("open-project", { name: deletingName });
        currentProjectToken = restored.projectToken || previousToken;
      } catch (_) {
        currentProjectToken = previousToken;
      }
      currentProjectName = deletingName;
      projectNameLabel.textContent = deletingName;
      projectSelect.value = deletingName;
    }
    filesFooter.textContent = error.message || "Proyek tidak dapat dihapus.";
    await refreshProjectList();
  } finally {
    projectDeleteButton.disabled = false;
  }
}

projectSelect.addEventListener("change", () => { void switchProject(projectSelect.value); });
projectNewButton.addEventListener("click", () => { void createProject(); });
projectRenameButton.addEventListener("click", () => { void renameActiveProject(); });
projectDeleteButton.addEventListener("click", () => { void deleteActiveProject(); });

async function openProjectFile(path) {
  if (path === entryPath) {
    activeFileRequests.invalidate();
    setFilesOpen(false);
    return;
  }
  const requestId = activeFileRequests.begin();
  const requestedProject = currentProjectName;
  const requestedProjectToken = currentProjectToken;
  try {
    await saveController.flushNow();
    if (!activeFileRequests.isCurrent(requestId) || currentProjectName !== requestedProject || currentProjectToken !== requestedProjectToken) return;
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) {
      setSaveStatus("error", "Save failed · file tidak dibuka");
      filesFooter.textContent = "File tidak dibuka karena perubahan saat ini belum berhasil disimpan.";
      return;
    }
    const result = await nativeRequest("read-file", { path });
    if (!activeFileRequests.isCurrent(requestId) || currentProjectName !== requestedProject || currentProjectToken !== requestedProjectToken) return;
    const savedContent = result.content || "";
    let draft = null;
    try { draft = localStorage.getItem(recoveryStorageKey(path)); } catch (_) {}
    const hasDraft = draft !== null;
    const content = hasDraft && draft !== savedContent ? draft : savedContent;
    entryPath = path;
    currentFileName.textContent = path;
    activeEditorFile.textContent = path;
    const extension = path.split(".").pop().toLowerCase();
    activeLanguage.textContent = extension === "css" ? "CSS"
      : extension === "js" || extension === "mjs" ? "JavaScript" : "HTML";
    suppressEditorChange = true;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: content },
      effects: languageCompartment.reconfigure(languageExtensionForPath(path))
    });
    suppressEditorChange = false;
    if (hasDraft && draft !== savedContent) saveController.markDirty();
    else {
      if (hasDraft) {
        try { localStorage.removeItem(recoveryStorageKey(path)); } catch (_) {}
      }
      setSaveStatus("saved", "Saved");
    }
    renderPreview();
    setFilesOpen(false);
    renderFileListFromCurrent();
  } catch (error) {
    if (!activeFileRequests.isCurrent(requestId)) return;
    suppressEditorChange = false;
    setSaveStatus("error", "Open failed");
    filesFooter.textContent = error.message || "Tidak dapat membuka file.";
  }
}

async function createProjectFile(name) {
  const safeName = String(name || "").trim();
  const segments = safeName.split("/");
  if (segments.length > 8 || segments.some(segment => !/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(segment) || segment === "." || segment === "..")) {
    filesFooter.textContent = "Gunakan path relatif sederhana; setiap nama folder/file harus valid.";
    return;
  }
  const fileName = segments[segments.length - 1];
  let content = "";
  if (fileName.toLowerCase().endsWith(".html")) {
    content = ["<!doctype html>", '<html lang="en">', "<head>", '  <meta charset="utf-8">', '  <meta name="viewport" content="width=device-width, initial-scale=1">', "  <title>New page</title>", "</head>", "<body>", "  <main>", "    <h1>New page</h1>", "  </main>", "</body>", "</html>", ""].join("\n");
  } else if (fileName.toLowerCase().endsWith(".css")) {
    content = "/* Project styles */\n";
  } else if (fileName.toLowerCase().endsWith(".js")) {
    content = "// Project script\n";
  }
  try {
    await nativeRequest("create-file", { path: safeName, content });
    newFileName.value = "";
    await refreshFileList();
    await openProjectFile(safeName);
  } catch (error) {
    filesFooter.textContent = error.message || "File tidak dapat dibuat.";
  }
}

async function createProjectFolder() {
  const name = window.prompt("Nama folder baru:");
  if (name === null) return;
  const safeName = String(name).trim();
  const segments = safeName.split("/");
  if (segments.length > 8 || segments.some(segment => !/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(segment) || segment === "." || segment === "..")) {
    filesFooter.textContent = "Gunakan path folder relatif sederhana.";
    return;
  }
  try {
    await nativeRequest("create-folder", { path: safeName });
    await refreshFileList();
    filesFooter.textContent = "Folder " + safeName + " berhasil dibuat.";
  } catch (error) {
    filesFooter.textContent = error.message || "Folder tidak dapat dibuat.";
  }
}

async function renameProjectFile(path) {
  const oldName = path.split("/").pop();
  const nextName = window.prompt("Nama file baru:", oldName);
  if (nextName === null) return;
  const safeName = String(nextName).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(safeName) || safeName === "." || safeName === "..") {
    filesFooter.textContent = "Gunakan nama file sederhana tanpa slash atau karakter khusus.";
    return;
  }
  if (safeName === oldName) return;
  const parent = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
  const newPath = parent + safeName;
  try {
    if (path === entryPath) {
      await saveController.flushNow();
      const snapshot = saveController.getSnapshot();
      if (snapshot.savedRevision !== snapshot.revision) throw new Error("File belum tersimpan; rename dibatalkan.");
    }
    await nativeRequest("rename-file", { path, newPath });
    if (path === entryPath) {
      let recovery = null;
      try { recovery = localStorage.getItem(recoveryStorageKey(path)); } catch (_) {}
      entryPath = newPath;
      currentFileName.textContent = newPath;
      activeEditorFile.textContent = newPath;
      editor.dispatch({ effects: languageCompartment.reconfigure(languageExtensionForPath(newPath)) });
      try {
        if (recovery !== null) localStorage.setItem(recoveryStorageKey(newPath), recovery);
        localStorage.removeItem(recoveryStorageKey(path));
      } catch (_) {}
      renderPreview();
    }
    await refreshFileList();
    renderFileListFromCurrent();
    filesFooter.textContent = "File berhasil diubah namanya.";
  } catch (error) {
    filesFooter.textContent = error.message || "File tidak dapat diubah namanya.";
  }
}

async function deleteProjectFile(path) {
  if (path === entryPath) {
    filesFooter.textContent = "Buka file lain sebelum menghapus file yang sedang aktif.";
    return;
  }
  if (!window.confirm("Hapus file " + path + "? Tindakan ini tidak dapat dibatalkan.")) return;
  try {
    await nativeRequest("delete-file", { path });
    try { localStorage.removeItem(recoveryStorageKey(path)); } catch (_) {}
    await refreshFileList();
    filesFooter.textContent = "File berhasil dihapus.";
  } catch (error) {
    filesFooter.textContent = error.message || "File tidak dapat dihapus.";
  }
}

async function renameProjectFolder(path) {
  const oldName = path.split("/").pop();
  const nextName = window.prompt("Nama folder baru:", oldName);
  if (nextName === null) return;
  const safeName = String(nextName).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(safeName) || safeName === "." || safeName === "..") {
    filesFooter.textContent = "Gunakan nama folder sederhana tanpa slash atau karakter khusus.";
    return;
  }
  if (safeName === oldName) return;
  const parent = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
  const newPath = parent + safeName;
  const activePrefix = path + "/";
  const activeIsInside = entryPath.startsWith(activePrefix);
  try {
    if (activeIsInside) {
      await saveController.flushNow();
      const snapshot = saveController.getSnapshot();
      if (snapshot.savedRevision !== snapshot.revision) {
        throw new Error("File di dalam folder belum tersimpan; rename dibatalkan.");
      }
    }
    await nativeRequest("rename-folder", { path, newPath });
    migrateFolderRecoveryDrafts(path, newPath);
    if (activeIsInside) {
      const updatedPath = newPath + entryPath.slice(path.length);
      entryPath = updatedPath;
      currentFileName.textContent = updatedPath;
      activeEditorFile.textContent = updatedPath;
      editor.dispatch({ effects: languageCompartment.reconfigure(languageExtensionForPath(updatedPath)) });
      renderPreview();
    }
    await refreshFileList();
    renderFileListFromCurrent();
    filesFooter.textContent = "Folder berhasil diubah namanya.";
  } catch (error) {
    filesFooter.textContent = error.message || "Folder tidak dapat diubah namanya.";
  }
}

async function deleteProjectFolder(path, files) {
  const prefix = path + "/";
  if (entryPath.startsWith(prefix)) {
    filesFooter.textContent = "Buka file lain sebelum menghapus folder yang berisi file aktif.";
    return;
  }
  const descendants = files.filter(item => item.path.startsWith(prefix));
  const fileCount = descendants.filter(item => item.type !== "folder").length;
  const folderCount = descendants.filter(item => item.type === "folder").length;
  const detail = fileCount + " file dan " + folderCount + " subfolder";
  if (!window.confirm("Hapus folder " + path + " beserta " + detail + "? Tindakan ini tidak dapat dibatalkan.")) return;
  try {
    const result = await nativeRequest("delete-folder", { path });
    const deletedFiles = Array.isArray(result.deletedFiles) ? result.deletedFiles : [];
    try {
      for (const deletedPath of deletedFiles) {
        localStorage.removeItem(recoveryStorageKey(deletedPath));
      }
    } catch (_) {}
    await refreshFileList();
    filesFooter.textContent = "Folder berhasil dihapus beserta " + deletedFiles.length + " file.";
  } catch (error) {
    filesFooter.textContent = error.message || "Folder tidak dapat dihapus.";
  }
}

function renderFileListFromCurrent() {
  for (const button of filesList.querySelectorAll(".project-file")) {
    const name = button.querySelector(".project-file-name");
    button.classList.toggle("active", isActiveProjectFilePath(button.dataset.path, entryPath));
  }
}

filesToggle.addEventListener("click", () => {
  if (!filesPanel.hidden) {
    setFilesOpen(false);
    return;
  }
  if (!document.querySelector("#dictionary-panel").hidden) {
    document.querySelector("#dictionary-close").click();
  }
  setFilesOpen(true);
  void refreshFileList();
});
document.querySelector("#files-close").addEventListener("click", () => setFilesOpen(false));
projectTreeSearch.addEventListener("input", () => renderFileList(currentProjectFiles));
projectTreeHiddenToggle.addEventListener("click", () => {
  showHiddenProjectFiles = !showHiddenProjectFiles;
  renderFileList(currentProjectFiles);
});
projectTreeRefresh.addEventListener("click", () => { void refreshFileList(); });

document.querySelector("#dictionary-toggle").addEventListener("click", () => setFilesOpen(false));
newFileForm.addEventListener("submit", event => {
  event.preventDefault();
  void createProjectFile(newFileName.value);
});
document.querySelector("#new-folder-button").addEventListener("click", () => { void createProjectFolder(); });

async function chooseProjectsFolder() {
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) throw new Error("Perubahan terakhir belum tersimpan; pemilihan folder dibatalkan.");
    chooseProjectFolderButton.disabled = true;
    filesFooter.textContent = "Pilih folder DamnEditor (atau folder projects jika sudah ada). DamnEditor akan menyiapkan folder projects...";
    const selected = await nativeRequest("choose-project-folder");
    currentProjectName = selected.projectName || "first-project";
    currentProjectToken = selected.projectToken || currentProjectToken;
    currentPreviewScope = selected.previewScope || currentPreviewScope;
    projectNameLabel.textContent = currentProjectName;
    const previousPath = entryPath;
    let nextPath = previousPath;
    let opened = await nativeRequest("read-file", { path: nextPath });
    if (!opened.exists) {
      nextPath = "index.html";
      opened = await nativeRequest("read-file", { path: nextPath });
    }
    if (!opened.exists) throw new Error("Proyek tidak memiliki index.html. Folder lama tetap aman.");
    clearRecoveryDrafts();
    entryPath = nextPath;
    currentFileName.textContent = nextPath;
    activeEditorFile.textContent = nextPath;
    activeLanguage.textContent = nextPath.toLowerCase().endsWith(".css") ? "CSS"
      : /\.(js|mjs)$/i.test(nextPath) ? "JavaScript" : "HTML";
    suppressEditorChange = true;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: opened.content || "" },
      effects: languageCompartment.reconfigure(languageExtensionForPath(nextPath))
    });
    suppressEditorChange = false;
    setSaveStatus("saved", "Saved");
    storageLocation.textContent = selected.location || "Shared projects folder";
    await refreshFileList();
    renderPreview();
    filesFooter.textContent = "Penyimpanan lokal aktif: " + storageLocation.textContent;
  } catch (error) {
    suppressEditorChange = false;
    filesFooter.textContent = error.message || "Folder proyek tidak dapat dipilih.";
  } finally {
    chooseProjectFolderButton.disabled = false;
  }
}

chooseProjectFolderButton.addEventListener("click", () => { void chooseProjectsFolder(); });



async function importHtmlDocument() {
  const button = document.querySelector("#import-html-button");
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) {
      throw new Error("Perubahan terakhir belum tersimpan; impor dibatalkan.");
    }
    if (!window.confirm("Impor HTML akan mengganti seluruh isi proyek yang sedang dibuka. Lanjutkan?")) return;
    button.disabled = true;
    filesFooter.textContent = "Pilih file HTML dari penyimpanan Android...";
    await nativeRequest("import-html");
    entryPath = "index.html";
    const imported = await nativeRequest("read-file", { path: entryPath });
    const content = typeof imported.content === "string" ? imported.content : starter;
    clearRecoveryDrafts(currentProjectName);
    currentFileName.textContent = entryPath;
    activeEditorFile.textContent = entryPath;
    activeLanguage.textContent = "HTML";
    suppressEditorChange = true;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: content },
      effects: languageCompartment.reconfigure(languageExtensionForPath(entryPath))
    });
    suppressEditorChange = false;
    setSaveStatus("saved", "Saved");
    await refreshFileList();
    renderPreview();
    filesFooter.textContent = "File HTML berhasil diimpor sebagai index.html.";
  } catch (error) {
    suppressEditorChange = false;
    filesFooter.textContent = error.message || "Impor HTML gagal.";
  } finally {
    button.disabled = false;
  }
}

document.querySelector("#import-html-button").addEventListener("click", () => { void importHtmlDocument(); });

async function importProjectArchive() {
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) {
      throw new Error("Perubahan terakhir belum tersimpan; impor dibatalkan.");
    }
    if (!window.confirm("Impor akan mengganti seluruh isi proyek yang sedang dibuka. Lanjutkan?")) return;
    const button = document.querySelector("#import-project-button");
    button.disabled = true;
    filesFooter.textContent = "Pilih arsip ZIP proyek dari penyimpanan Android...";
    await nativeRequest("import-project");
    entryPath = "index.html";
    const imported = await nativeRequest("read-file", { path: entryPath });
    const content = typeof imported.content === "string" ? imported.content : starter;
    clearRecoveryDrafts(currentProjectName);
    currentFileName.textContent = entryPath;
    activeEditorFile.textContent = entryPath;
    activeLanguage.textContent = "HTML";
    suppressEditorChange = true;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: content },
      effects: languageCompartment.reconfigure(languageExtensionForPath(entryPath))
    });
    suppressEditorChange = false;
    setSaveStatus("saved", "Saved");
    await refreshFileList();
    renderPreview();
    filesFooter.textContent = "Proyek berhasil diimpor.";
  } catch (error) {
    suppressEditorChange = false;
    filesFooter.textContent = error.message || "Impor proyek gagal.";
  } finally {
    const button = document.querySelector("#import-project-button");
    button.disabled = false;
  }
}

async function exportProjectArchive() {
  const button = document.querySelector("#export-project-button");
  try {
    await saveController.flushNow();
    const snapshot = saveController.getSnapshot();
    if (snapshot.savedRevision !== snapshot.revision) {
      throw new Error("Perubahan terakhir belum tersimpan; ekspor dibatalkan.");
    }
    button.disabled = true;
    filesFooter.textContent = "Menyiapkan arsip proyek...";
    await nativeRequest("export-project");
    filesFooter.textContent = "Proyek berhasil diekspor.";
  } catch (error) {
    filesFooter.textContent = error.message || "Ekspor proyek gagal.";
  } finally {
    button.disabled = false;
  }
}

document.querySelector("#import-project-button").addEventListener("click", () => { void importProjectArchive(); });
document.querySelector("#export-project-button").addEventListener("click", () => { void exportProjectArchive(); });

async function initializeEditor() {
  try {
    const storage = await nativeRequest("storage-info");
    currentProjectName = storage.projectName || "first-project";
    currentProjectToken = storage.projectToken || currentProjectToken;
    currentPreviewScope = storage.previewScope || currentPreviewScope;
    storageLocation.textContent = storage.location || "Internal app storage";
    projectNameLabel.textContent = currentProjectName;
  } catch (_) {
    storageLocation.textContent = "Storage status unavailable";
  }

  let savedContent = "";
  let savedFileExists = false;
  try {
    const result = await nativeRequest("read-file", { path: entryPath });
    savedContent = typeof result.content === "string" ? result.content : "";
    savedFileExists = result.exists === true;
  } catch (error) {
    setSaveStatus("error", "Storage unavailable");
    updatePreviewError(error.message);
  }

  let recoveryContent = null;
  try {
    recoveryContent = localStorage.getItem(recoveryStorageKey(entryPath));
    if (recoveryContent === null && currentProjectName === "first-project") {
      const legacyKey = "damneditor:recovery:" + encodeURIComponent(entryPath);
      recoveryContent = localStorage.getItem(legacyKey);
      if (recoveryContent !== null) {
        localStorage.setItem(recoveryStorageKey(entryPath), recoveryContent);
        localStorage.removeItem(legacyKey);
      }
    }
  } catch (_) {}

  const hasRecovery = recoveryContent !== null;
  const initial = hasRecovery
    ? recoveryContent
    : savedFileExists ? savedContent : starter;
  editor = new EditorView({
    state: EditorState.create({
      doc: initial,
      extensions: [
        basicSetup,
        languageCompartment.of(languageExtensionForPath(entryPath)),
        EditorView.lineWrapping,
        EditorView.updateListener.of(update => {
          if (!update.docChanged || suppressEditorChange) return;
          saveController.markDirty();
          schedulePreview();
        })
      ]
    }),
    parent: document.querySelector("#editor-host")
  });

  mountDictionary({ getEditor: () => editor });
  if (hasRecovery && recoveryContent !== savedContent) {
    saveController.markDirty();
  } else if (hasRecovery) {
    try { localStorage.removeItem(recoveryStorageKey(entryPath)); } catch (_) {}
  }
  renderPreview();
  await refreshProjectList();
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
    try { localStorage.setItem(recoveryStorageKey(entryPath), getDocument()); } catch (_) {}
  }
});

initializeEditor();
