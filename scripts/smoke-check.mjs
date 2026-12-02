import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [html, css, editor, controller, controllerTests, activity, manifest, gradle, packageJson, dictionary, dictionaryData, safStorage] = await Promise.all([
  readFile("app/src/main/assets/index.html", "utf8"),
  readFile("app/src/main/assets/styles.css", "utf8"),
  readFile("src/editor.js", "utf8"),
  readFile("src/save-controller.mjs", "utf8"),
  readFile("scripts/save-controller-test.mjs", "utf8"),
  readFile("app/src/main/java/com/mazbayid/damneditor/MainActivity.java", "utf8"),
  readFile("app/src/main/AndroidManifest.xml", "utf8"),
  readFile("app/build.gradle.kts", "utf8"),
  readFile("package.json", "utf8"),
  readFile("src/dictionary.js", "utf8"),
  readFile("src/dictionary-data.js", "utf8"),
  readFile("app/src/main/java/com/mazbayid/damneditor/SafProjectStorage.java", "utf8")
]);

const ids = html.split('id="').slice(1).map(part => part.split('"')[0]);
assert.equal(ids.length, new Set(ids).size, "HTML IDs must be unique");
for (const id of ["editor-host", "preview", "splitter", "save-state", "preview-error", "dictionary-toggle", "dictionary-panel", "dictionary-tabs", "dictionary-search", "dictionary-list", "dictionary-detail", "dictionary-color-picker", "dictionary-color-format", "dictionary-color-opacity", "console-toggle", "console-count", "preview-console", "console-output", "console-clear", "console-close", "files-toggle", "files-panel", "files-close", "new-file-form", "new-file-name", "new-folder-button", "import-project-button", "import-html-button", "export-project-button", "files-list", "project-tree-search", "project-tree-hidden-toggle", "project-tree-refresh", "files-footer", "current-file-name", "code-tools", "code-undo", "code-redo", "code-find", "code-complete", "project-select", "project-new-button", "project-rename-button", "project-delete-button", "preview-refresh"]) {
  assert.ok(ids.includes(id), `Missing required element #${id}`);
}
assert.ok(html.includes('src="editor.bundle.js"'), "HTML must load the CodeMirror bundle");
assert.ok(html.includes('aria-controls="dictionary-panel"'), "Dictionary must be reachable from the workspace");
assert.ok(dictionary.includes("mountDictionary") && editor.includes("mountDictionary({ getEditor: () => editor })"), "Dictionary actions must connect to the CodeMirror editor");
assert.ok(dictionaryData.includes("rebeccapurple") && dictionaryData.includes("font-size"), "Dictionary data must include CSS named colors");
assert.ok(dictionary.includes("querySelectorAll") && dictionary.includes("dictionary-color-values") && dictionary.includes("dictionary-color-opacity"), "Dictionary must support category navigation, search, and color formats");
assert.ok(dictionary.includes('search.addEventListener("input", render)') && dictionary.includes("view.dispatch") && dictionary.includes("navigator.clipboard") && dictionary.includes("Sisipkan"), "Dictionary must search, copy, and insert snippets into CodeMirror");
assert.ok(!dictionary.includes("dictionary-selected-format") && !dictionary.includes('actionButton("Sisipkan", insert, formats['), "Color selector must not offer an insert action");
assert.ok(css.includes(".dictionary-panel") && css.includes("@media(max-width:560px)"), "Dictionary panel must be responsive on phones");
assert.ok(packageJson.includes("dictionary-test.mjs"), "CI must execute dictionary data tests");
assert.ok(editor.includes("new EditorView("), "One CodeMirror editor must be mounted");
assert.ok(html.includes("data-code-insert") && editor.includes("selection: { anchor: selection.from + cursor }"), "Mobile code shortcuts must insert at the current cursor or replace selection");
assert.ok(editor.includes("openSearchPanel") && editor.includes("undo(editor)") && editor.includes("redo(editor)"), "Editor toolbar must provide find, undo, and redo");
assert.ok(css.includes(".code-tools") && css.includes("overflow-x:auto"), "Coding shortcut toolbar must remain usable on narrow screens");
assert.ok(html.includes("data-viewport-size") && editor.includes("setPreviewViewport") && editor.includes('preview.style.width = fit ? "100%" : dimensions[0] + "px"') && editor.includes('preview.style.height = fit ? "100%" : dimensions[1] + "px"'), "Preview viewport presets must adjust the rendered viewport dimensions");
assert.ok(html.includes("preview-stage") && css.includes(".preview-stage") && css.includes("overflow:auto"), "Preview must scroll when the selected viewport exceeds available space");
assert.ok(editor.includes("languageCompartment.reconfigure") && editor.includes("return css()") && editor.includes("return javascript()"), "Project files must select the correct CodeMirror language mode");
assert.ok(editor.includes('? "project" : "preview"') && editor.includes("projectPreviewUrl(entryPath, token, mode)"), "CSS and JavaScript files must use dedicated standalone preview routes");
assert.equal(editor.split("new EditorView(").length - 1, 1, "Only one editor instance is allowed");
assert.ok(editor.includes("schedulePreview") && editor.includes("setTimeout(renderPreview, 180)"), "Preview must refresh automatically");
assert.ok(editor.includes("createSaveController") && editor.includes("saveController.markDirty()"), "Document edits must enter the save controller");
assert.ok(editor.includes('nativeRequest("read-file"') && editor.includes("nativeRequest"), "Editor must use the native storage bridge");
assert.ok(activity.includes('data.put("exists", exists)') && editor.includes("savedFileExists = result.exists === true"), "Empty saved files must remain distinguishable from missing files");
assert.ok(editor.includes("recoveryContent !== null") && editor.includes("const initial = hasRecovery"), "Empty recovery drafts must be restored instead of replaced by starter content");
assert.ok(activity.includes("injectPreviewDiagnostics") && activity.includes("Pattern.compile"), "Diagnostics must be injected into HTML project preview responses");
assert.ok(editor.includes("event.source !== preview.contentWindow"), "Preview messages must come from the preview frame");
assert.ok(controller.includes("revision !== targetRevision"), "Newer edits must not be lost when an older save fails");
assert.ok(controller.includes("Math.min(retryMaxMs"), "Failed saves must use bounded automatic backoff retries");
assert.ok(controller.includes("savedRevision === revision"), "Recovery must clear only when the latest revision is saved");
assert.ok(controllerTests.includes("testRevisionOrdering") && controllerTests.includes("testAutomaticRetry") && controllerTests.includes("testFlushWaitsForInFlightWrite"), "Save controller behavior tests must cover ordering and retry");
assert.ok(packageJson.includes("save-controller-test.mjs"), "CI must execute save controller tests");
assert.ok(css.includes(".files-panel") && css.includes(".project-file"), "Project file explorer must have responsive styling");
assert.ok(editor.includes('buildProjectTree(files)') && editor.includes('project-folder-content') && editor.includes('aria-expanded'), "Project explorer must render nested, expandable folder groups");
assert.ok(editor.includes('childContainer.dataset.rendered !== "true"') && editor.includes('expandedProjectFolders'), "Collapsed folder contents must be rendered lazily and preserve expanded state");
assert.ok(editor.includes('icon.className = "project-file-icon " + iconData.type') && editor.includes("getProjectTreeIcon(node, nextExpanded)"), "Project tree must use type-aware file and expanded-folder icons");
assert.ok(editor.includes("filterProjectTree(fullTree, searchTerm, showHiddenProjectFiles)") && editor.includes("projectTreeSearch.addEventListener(\"input\""), "Project tree must filter files and reveal matching nested paths");
assert.ok(editor.includes("projectTreeHiddenToggle.addEventListener(\"click\"") && editor.includes("projectTreeRefresh.addEventListener(\"click\""), "Project tree must toggle hidden files and refresh the listing");
assert.ok(editor.includes("project-file-menu") && editor.includes("More actions for "), "File and folder actions must be grouped in an accessible context menu");
assert.ok(packageJson.includes("project-tree-test.mjs"), "CI must execute project tree structure tests");
assert.ok(activity.includes("WebViewCompat.addWebMessageListener"), "The native bridge must use the origin-restricted message API");
assert.ok(activity.includes("webView.setWebChromeClient(new WebChromeClient()"), "Editor WebView must handle JavaScript dialogs");
assert.ok(activity.includes("onJsConfirm(WebView view") && activity.includes("onJsPrompt(WebView view"), "Editor confirmation and prompt dialogs must return user responses to JavaScript");
assert.ok(activity.includes("isEditorDialogOrigin(url)") && activity.includes('"appassets.androidplatform.net".equalsIgnoreCase(uri.getHost())'), "JavaScript dialogs must be restricted to the trusted editor origin");
assert.ok(activity.includes("if (!isMainFrame) return;"), "The native bridge must reject iframe messages");
assert.ok(activity.includes("shouldOverrideUrlLoading") && activity.includes('"appassets.androidplatform.net".equals(request.getUrl().getHost())'), "Preview subframes must not navigate to the privileged editor origin");
assert.ok(!activity.includes("addJavascriptInterface"), "The privileged bridge must not be exposed to user preview frames");
assert.ok(html.includes('sandbox="allow-scripts'), "User preview must remain sandboxed");
assert.ok(editor.includes("recoveryStorageKey(entryPath)") && editor.includes("recoveryStorageKey(path)"), "Each project file must have its own recovery draft");
assert.ok(editor.includes('nativeRequest("list-files")') && editor.includes('nativeRequest("create-file"') && editor.includes('nativeRequest("read-file"'), "File explorer must list, create, and open project files");
assert.ok(editor.includes("await saveController.flushNow()") && editor.includes("snapshot.savedRevision !== snapshot.revision"), "Opening another file must wait for the active document to save");
assert.ok(editor.includes("suppressEditorChange") && editor.includes("renderPreview()"), "Opening a file must not mark it dirty and must refresh the preview");
assert.ok(activity.includes("damneditor-console") && activity.includes("console[level]") && editor.includes("consoleEntries.length > 200") && editor.includes("consoleOutput.firstElementChild?.remove()"), "Preview console must capture and bound runtime messages");
assert.ok(editor.includes("event.source !== preview.contentWindow") && editor.includes("text.textContent = entry.message"), "Preview console must validate source and render messages as text");
assert.ok(editor.includes("event.origin !== projectPreviewOrigin()"), "Preview diagnostics must be accepted only from the active project's isolated origin");
assert.ok(css.includes(".preview-console") && css.includes(".console-entry.warn") && css.includes(".console-entry.error"), "Console panel must be styled by diagnostic severity");
assert.ok(css.includes("flex-direction:column"), "Phone workspace must stack editor and preview");
assert.ok(css.includes("orientation:landscape"), "Wide landscape workspace must support side-by-side panes");
assert.ok(activity.includes("setAllowFileAccess(false)"), "WebView file access must stay disabled");
assert.ok(activity.includes("setAllowContentAccess(false)"), "WebView content access must stay disabled");
assert.ok(activity.includes("WebViewAssetLoader"), "Local app assets must use WebViewAssetLoader");
assert.ok(activity.includes(".setDomain(key)") && activity.includes('addPathHandler("/project/"') && activity.includes('addPathHandler("/preview/"'), "Project resources must be served from project-specific preview origins");
assert.ok(activity.includes("serveProjectFile(projectName, path)") && activity.includes("resolveSafeFileForProject(projectName, path)") && activity.includes("mimeTypeFor"), "Preview resource serving must validate paths within the correct project and use resource MIME types");
assert.ok(activity.includes("previewDiagnosticsScript") && activity.includes("injectPreviewDiagnostics"), "HTML and standalone previews must forward console and runtime diagnostics");
assert.ok(editor.includes('".damneditor-preview.local"') && editor.includes("currentPreviewScope") && editor.includes('? "project" : "preview"'), "Preview must use root- and project-scoped origins for HTML and standalone CSS/JS wrappers");
assert.ok(html.includes('sandbox="allow-scripts allow-same-origin'), "Preview same-origin access must be limited to the separate preview host");
assert.ok(activity.includes('Collections.singleton("https://appassets.androidplatform.net")'), "Native bridge must remain restricted to the editor app origin");
assert.ok(activity.includes("Intent.ACTION_OPEN_DOCUMENT") && activity.includes("Intent.ACTION_CREATE_DOCUMENT"), "Project import/export must use the Android Storage Access Framework");
assert.ok(activity.includes("REQUEST_IMPORT_HTML") && activity.includes("text/html") && activity.includes("importHtmlDocument") && activity.includes("MAX_HTML_IMPORT_BYTES"), "HTML import must use the Android document picker and enforce a 2 MB limit");
assert.ok(editor.includes('nativeRequest("import-html")'), "Project explorer must expose standalone HTML import");
assert.ok(activity.includes("validateArchivePath") && activity.includes("MAX_ARCHIVE_BYTES") && activity.includes("MAX_ARCHIVE_ENTRIES") && activity.includes("Arsip ZIP kosong atau tidak valid"), "Project ZIP import must validate paths, reject empty archives, and enforce archive limits");
assert.ok(activity.includes("if (++count[0] > MAX_ARCHIVE_ENTRIES)"), "Project ZIP export must bound both files and folders");
assert.ok(editor.includes("damneditor:recovery:") && editor.includes("localStorage.removeItem(key)"), "Import must clear recovery drafts from the replaced project");
assert.ok(activity.includes("importProjectArchive") && activity.includes("writeProjectArchive"), "Native storage must import and export project ZIP archives");
assert.ok(editor.includes('nativeRequest("import-project")') && editor.includes('nativeRequest("export-project")'), "Project explorer must expose SAF import and export actions");
assert.ok(activity.includes("getCanonicalFile()"), "Native file paths must be canonicalized");
assert.ok(activity.includes('"list-files".equals(action)') && activity.includes('"create-file".equals(action)'), "Native storage must support safe project listing and creation");
assert.ok(activity.includes('"create-folder".equals(action)') && activity.includes('"rename-file".equals(action)') && activity.includes('"delete-file".equals(action)'), "Native storage must support folder creation and safe file rename/delete");
assert.ok(activity.includes("Files.move(source.toPath(), target.toPath())") && activity.includes("Only project files can be deleted"), "File operations must reject overwrite and non-file deletion");
assert.ok(editor.includes("createProjectFolder") && editor.includes("renameProjectFile") && editor.includes("deleteProjectFile"), "Project explorer must expose folder creation and file management actions");
assert.ok(editor.includes("renameProjectFolder") && editor.includes("deleteProjectFolder") && editor.includes('nativeRequest("rename-folder"') && editor.includes('nativeRequest("delete-folder"'), "Project explorer must expose folder rename and deletion actions");
assert.ok(editor.includes("File di dalam folder belum tersimpan") && editor.includes("Buka file lain sebelum menghapus folder"), "Folder operations must protect the active document and its pending saves");
assert.ok(activity.includes('"rename-folder".equals(action)') && activity.includes('"delete-folder".equals(action)'), "Native storage must support folder rename and deletion");
assert.ok(activity.includes("collectFolderEntries") && activity.includes("Files.isSymbolicLink(child.toPath())") && activity.includes("Folder contains more than 300 entries"), "Folder deletion must reject symlinks and enforce a bounded recursive traversal");
assert.ok(activity.includes('folder.put("type", "folder")') && editor.includes('node.type === "folder"') && editor.includes('newFileName.value = node.path + "/"'), "Project explorer must display folders and allow creating files inside them");
assert.ok(editor.includes("await saveController.flushNow()") && editor.includes("File belum tersimpan; rename dibatalkan."), "Renaming the active file must flush autosave first");
assert.ok(html.includes('id="new-folder-button"') && css.includes(".project-file-actions"), "Folder and file actions must be visible in the project explorer");
assert.ok(activity.includes("Files.isSymbolicLink") && activity.includes("visitedDirectories") && activity.includes("result.length() >= 300"), "File listing must skip symlinks and bound traversal");
assert.ok(editor.includes("recoveryStorageKey(entryPath)") && editor.includes("recoveryStorageKey(path)"), "Each project file must have its own recovery draft");
assert.ok(editor.includes('nativeRequest("list-files")') && editor.includes('nativeRequest("create-file"') && editor.includes('nativeRequest("read-file"'), "File explorer must list, create, and open project files");
assert.ok(editor.includes("await saveController.flushNow()") && editor.includes("snapshot.savedRevision !== snapshot.revision"), "Opening another file must wait for the active document to save");
assert.ok(editor.includes("suppressEditorChange") && editor.includes("renderPreview()"), "Opening a file must not mark it dirty and must refresh the preview");
assert.ok(activity.includes("relativePath.length() > 240") && activity.includes("Symbolic links are not allowed"), "Project paths must be bounded and reject symlinks");
assert.ok(manifest.includes('android:name=".MainActivity"'), "Manifest must point to the new native shell");
assert.ok(gradle.includes('applicationId = "com.mazbayid.damneditor"'), "Existing application ID must be preserved");
assert.ok(gradle.includes("app_logo.webp"), "Existing launcher icon asset must be retained");

assert.ok(html.includes('id="choose-project-folder-button"') && html.includes('id="storage-location"'), "Project explorer must expose persistent shared-folder setup");
assert.ok(gradle.includes("androidx.documentfile:documentfile:1.0.1"), "Shared folder access must use AndroidX DocumentFile");
assert.ok(activity.includes("Intent.ACTION_OPEN_DOCUMENT_TREE") && activity.includes("takePersistableUriPermission") && activity.includes("REQUEST_PROJECTS_TREE"), "Shared projects folder must use a persistent SAF tree permission");
assert.ok(activity.includes("SafProjectStorage.open") && activity.includes("projects_tree_uri"), "Selected projects folder must be restored after app restarts");
assert.ok(safStorage.includes("DocumentFile.fromTreeUri") && safStorage.includes("listFiles()") && safStorage.includes("createDirectory"), "Shared project storage must operate on SAF directory trees");
assert.ok(safStorage.includes('selectedRoot.findFile("projects")') && safStorage.includes('selectedRoot.createDirectory("projects")'), "Selecting DamnEditor must create its projects subdirectory automatically");
assert.ok(safStorage.includes("saveFile(") && safStorage.includes(".de-saving-") && safStorage.includes("renameTo(name)"), "Shared storage saves must stage and replace files before reporting success");
assert.ok(safStorage.includes("validatePath") && safStorage.includes("MAX_ENTRIES") && safStorage.includes("MAX_DEPTH"), "Shared storage paths and recursive operations must be bounded");
assert.ok(activity.includes("sharedProjectStorage.resolveInProject(projectName, path)") && activity.includes("openInputStream(document.getUri())"), "Preview resources must be served from the selected shared project folder");
assert.ok(editor.includes("const expandedProjectFolders = new Set()") && editor.includes("expandedProjectFolders.has(node.path)") && editor.includes("renderNode(child, depth + 1, fragment)"), "File explorer must render an expandable nested tree");
assert.ok(editor.includes('nativeRequest("choose-project-folder")') && editor.includes('nativeRequest("storage-info")'), "Editor must connect the shared-folder picker and storage status");
assert.ok(editor.includes('nativeRequest("list-projects")') && editor.includes('nativeRequest("create-project"') && editor.includes('nativeRequest("open-project"') && editor.includes('nativeRequest("rename-project"') && editor.includes('nativeRequest("delete-project"'), "Project manager must list, create, switch, rename, and delete projects");
assert.ok(editor.includes("await saveController.flushNow()") && editor.includes("function loadProjectEntry") && editor.includes("recoveryStorageKey(path, projectName = currentProjectName)"), "Project switching must save first and isolate recovery drafts per project");
assert.ok(editor.includes('startCompletion(editor)') && editor.includes('openSearchPanel(editor)') && editor.includes('undo(editor)') && editor.includes('redo(editor)'), "Editor toolbar must expose autocomplete, find/replace, undo, and redo");
assert.ok(html.includes('title="Find & Replace"') && html.includes('title="Autocomplete"'), "Coding toolbar must label find/replace and autocomplete actions");
assert.ok(activity.includes('"list-projects".equals(action)') && activity.includes('"create-project".equals(action)') && activity.includes('"open-project".equals(action)') && activity.includes('"rename-project".equals(action)') && activity.includes('"delete-project".equals(action)'), "Native storage bridge must implement the project manager actions");
assert.ok(activity.includes("collectInternalProjectEntries") && activity.includes("entries.add(target)"), "Internal project deletion must preflight bounds and symlinks before deleting files");
assert.ok(activity.includes('getString("active_project", "first-project")') && activity.includes('putString("active_project", name)'), "Active shared project must persist across app restarts and renames");
assert.ok(safStorage.includes("JSONArray listProjects()") && safStorage.includes("String createProject(") && safStorage.includes("String openProject(") && safStorage.includes("String renameActiveProject(") && safStorage.includes("JSONArray deleteProject("), "SAF storage must implement safe multi-project operations");
assert.ok(safStorage.includes('String activeName = getProjectName()') && safStorage.includes('staging.renameTo(activeName)'), "Project imports must replace the active project without assuming first-project");
assert.ok(editor.includes("currentProjectToken") && editor.includes("encodeURIComponent(currentProjectName)") && editor.includes("currentPreviewScope.slice(0, 24)"), "Preview URLs must use compact project and storage-root identity tokens");
assert.ok(activity.includes("projectNameFromPreviewRequest") && activity.includes("projectAssetLoaders.computeIfAbsent") && activity.includes("serveProjectFile(projectName, path)"), "Preview resource routing must retain project identity across asynchronous requests");
assert.ok(activity.includes("resolveSafeFileForProject(projectName, path)") && safStorage.includes("resolveInProject(String requestedProjectName"), "Preview reads must stay inside the project encoded by the preview origin");
assert.ok(activity.includes("private volatile File projectDirectory") && activity.includes("private volatile SafProjectStorage sharedProjectStorage"), "Project storage changes must be visible to preview request threads");
assert.ok(activity.includes("previewStorageScope()") && editor.includes("currentPreviewScope"), "Preview origins must also be isolated between different selected storage roots");
assert.ok(activity.includes("projectPreviewToken") && activity.includes("stripProjectRoute") && editor.includes("encodeURIComponent(currentProjectName)"), "Preview host labels must stay DNS-safe while resource paths remain bound to the correct project");



console.log("DamnEditor foundation smoke checks passed.");
