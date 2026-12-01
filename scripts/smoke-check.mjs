import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [html, css, editor, activity, pkg] = await Promise.all([
  readFile("app/src/main/assets/index.html", "utf8"),
  readFile("app/src/main/assets/styles.css", "utf8"),
  readFile("src/editor.js", "utf8"),
  readFile("app/src/main/java/com/mazbayid/damneditor/MainActivity.kt", "utf8"),
  readFile("package.json", "utf8")
]);

const ids = html.split('id="').slice(1).map(part => part.split('"')[0]);
assert.equal(ids.length, new Set(ids).size, "HTML must not contain duplicate IDs");

const requiredIds = [
  "project-structure", "preview-toggle", "open-file-tabs",
  "editor-host",
  "files-dialog", "file-tree", "files-search", "preview",
  "projects-dialog", "dictionary-dialog", "save-status"
];
for (const id of requiredIds) assert.ok(ids.includes(id), `Missing required UI element: #${id}`);

assert.ok(html.includes('src="editor.bundle.js"'), "HTML must load the bundled editor");
assert.ok(css.includes(".workspace.preview-mode"), "Preview mode layout must be defined");
assert.ok(css.includes("@media (max-width: 759px)"), "Mobile-first layout rules must exist");
assert.ok(editor.includes("new Compartment()"), "Editor language must be switched through one shared editor instance");
assert.ok(editor.includes("const editorView = new EditorView"), "The app must mount one CodeMirror editor");
assert.equal(editor.split("new EditorView(").length - 1, 1, "Only one CodeMirror editor instance may be created");
assert.ok(editor.includes("projectLoadToken"), "Project loading must be race guarded");
assert.ok(editor.includes("if (await saveDraft() === false) return false;"), "Failed saves must block tab switching");
assert.ok(activity.includes("onRenderProcessGone"), "WebView renderer termination must be handled");
assert.ok(activity.includes("readTextLimited(it, 2 * 1024 * 1024)"), "Core project reads must be bounded");
assert.ok(activity.includes("allowFileAccess = false"), "WebView file access must remain disabled");
assert.ok(activity.includes("Executors.newSingleThreadExecutor()"), "Storage I/O must use a background executor");
assert.ok(activity.includes("storageExecutor.execute { handleStorageMessage(request, replyProxy) }"), "Native storage requests must not block the UI thread");
assert.ok(activity.includes("storageExecutor.shutdown()"), "Storage executor must be closed with the Activity");
assert.ok(activity.includes("private fun listDirectory("), "File explorer must list one directory at a time");
assert.ok(activity.includes("DocumentsContract.buildChildDocumentsUriUsingTree"), "Project metadata must use a direct SAF cursor instead of wrapping every child in DocumentFile");
assert.ok(activity.includes("private fun listProjectIds("), "Project manager listing must use the optimized metadata query");
assert.ok(activity.includes("private fun searchDirectory("), "Project search must be explicitly bounded");
assert.ok(activity.includes("visited[0] >= 3000"), "Search traversal must be bounded");
assert.ok(activity.includes('"list-directory" ->'), "Lazy folder expansion must have a native directory action");
assert.ok(activity.includes('"search-tree" ->'), "File search must query the project tree on demand");
assert.ok(!activity.includes("node.put(\"children\", listTree(entry"), "File listing must not recursively expand every folder");
assert.ok(editor.includes('nativeRequest("list-directory"'), "Folder expansion must load its contents on demand");
assert.ok(editor.includes('["list-tree", "list-directory", "search-tree", "list-projects"].includes(action) ? 60000'), "SAF metadata queries must have a suitable timeout");
assert.ok(editor.includes('const action = query ? "search-tree" : "list-tree";'), "Search must query unloaded folders");
assert.ok(editor.includes('if (document.querySelector("#files-dialog")?.open) refreshFileTree();'), "Project list refresh must not scan a closed file tree");
assert.ok(css.includes(".project-dialog.storage-dialog"), "Project manager must use proportional responsive sizing");
assert.ok(html.includes('class="project-manager-selection"'), "Project manager must group project selection and actions");
assert.ok(editor.includes('select.value = activeProjectId;'), "Project manager must preserve the active project selection");
assert.ok(editor.includes('option.textContent = "No projects yet — create one";'), "Empty project storage must have a usable empty state");
assert.ok(editor.includes("let projectsLoaded = false;"), "Project list cache must start unloaded");
assert.ok(editor.includes('localStorage.setItem(activeProjectKey, projectId)'), "Active project must be remembered between app launches");
assert.ok(editor.includes('localStorage.getItem(activeProjectKey) || ""'), "Startup must restore the remembered project when it still exists");
assert.ok(editor.includes("if (!projectsLoaded) await listProjects();"), "Opening Project Manager must reuse cached project metadata");
assert.ok(editor.includes('document.querySelector("#refresh-projects").addEventListener'), "Project Manager must expose explicit refresh");
assert.ok(!editor.includes('addEventListener("change", event => loadProject(event.target.value))'), "Project selection must not trigger duplicate automatic loads");
assert.ok(activity.includes("private fun queryStorageEntries(folderUri: Uri, limit: Int)"), "SAF child enumeration must be bounded at the provider cursor");
assert.ok(activity.includes("queryStorageEntries(folderUri, 251)"), "Explorer must request only 250 visible entries plus a sentinel row");
assert.ok(activity.includes("queryStorageEntries(folderUri, remaining + 1)"), "Search must stop reading once its traversal budget is reached");
const listStart = activity.indexOf("private fun listDirectory(folderUri: Uri");
const searchStart = activity.indexOf("private fun searchDirectory(");
const validationStart = activity.indexOf("private fun validateEntryName", searchStart);
assert.ok(listStart >= 0 && searchStart > listStart && validationStart > searchStart, "Bounded SAF listing functions must remain present");
assert.ok(!activity.slice(listStart, searchStart).includes("folder.listFiles()"), "Explorer listing must not materialize every child through DocumentFile");
assert.ok(!activity.slice(searchStart, validationStart).includes("folder.listFiles()"), "Project search must not materialize every directory before applying its limit");
assert.ok(editor.includes("document.documentElement.style.colorScheme=theme;"), "Native browser controls must follow the selected theme");
assert.ok(editor.includes('colorSchemeMeta.content=theme;'), "The document color-scheme hint must follow the selected theme");
assert.ok(css.includes("body[data-theme=\"light\"] .files-icon-button"), "File navigation controls must remain readable in light theme");
assert.ok(css.includes(".project-dialog.storage-dialog"), "Project manager responsive sizing must remain defined");

const manifestPackage = JSON.parse(pkg);
assert.equal(manifestPackage.scripts.test, "node scripts/smoke-check.mjs");
console.log("DamnEditor source smoke checks passed.");

assert.match(css, /\.files-view-header[^\{]*\{[^}]*display:\s*flex/);
assert.match(css, /Mobile IDE: editor and live WebView remain visible/);
assert.doesNotMatch(css, /workspace > \.preview-panel, \.workspace > \.resize-handle \{ display: none/);
assert.match(activity, /mimeTypeForFileName\(name\)/);

assert.ok(activity.includes("reply.postMessage(response)") && activity.includes("runOnUiThread {"), "Native bridge replies must be posted on the UI thread");
assert.ok(activity.includes('folder.findFile("$name.txt")'), "Legacy text-suffixed core files must remain readable");
assert.ok(activity.includes("mimeTypeForFileName(parts.last())"), "ZIP import must preserve known file extensions");
assert.ok(activity.includes("mimeTypeForFileName(name, child.type)"), "Project duplication must use extension-aware MIME types");
assert.ok(activity.includes("mimeTypeForFileName(name, source.type)"), "File copy must use extension-aware MIME types");
assert.ok(editor.includes("Collapse folder") && editor.includes("Open folder "), "Folder expansion and navigation must be separate actions");
assert.ok(editor.includes('slice(-2).join("/")'), "Duplicate basenames must be distinguishable in open tabs");
assert.ok(editor.includes('(?:\\.txt)?$/i.test(activeCustom.path)'), "Legacy HTML text-suffixed files must be previewable");

assert.ok(activity.includes("Jenis permintaan editor tidak didukung."), "Invalid native bridge requests must return an explicit error");
assert.ok(activity.includes("Permintaan editor kosong."), "Empty native bridge messages must not leave JavaScript requests waiting until timeout");
