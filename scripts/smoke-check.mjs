import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [html, css, editor, activity, manifest, gradle] = await Promise.all([
  readFile("app/src/main/assets/index.html", "utf8"),
  readFile("app/src/main/assets/styles.css", "utf8"),
  readFile("src/editor.js", "utf8"),
  readFile("app/src/main/java/com/mazbayid/damneditor/MainActivity.java", "utf8"),
  readFile("app/src/main/AndroidManifest.xml", "utf8"),
  readFile("app/build.gradle.kts", "utf8")
]);

const ids = html.split('id="').slice(1).map(part => part.split('"')[0]);
assert.equal(ids.length, new Set(ids).size, "HTML IDs must be unique");
for (const id of ["editor-host", "preview", "splitter", "save-state", "preview-error"]) {
  assert.ok(ids.includes(id), `Missing required element #${id}`);
}
assert.ok(html.includes('src="editor.bundle.js"'), "HTML must load the CodeMirror bundle");
assert.ok(editor.includes("new EditorView("), "One CodeMirror editor must be mounted");
assert.equal(editor.split("new EditorView(").length - 1, 1, "Only one editor instance is allowed");
assert.ok(editor.includes("schedulePreview") && editor.includes("setTimeout(renderPreview, 180)"), "Preview must refresh automatically");
assert.ok(editor.includes("scheduleSave") && editor.includes('nativeRequest("save-file"'), "Edits must be auto-saved asynchronously");
assert.ok(activity.includes("WebViewCompat.addWebMessageListener"), "The native bridge must use the origin-restricted message API");
assert.ok(activity.includes("if (!isMainFrame) return;"), "The native bridge must reject iframe messages");
assert.ok(!activity.includes("addJavascriptInterface"), "The privileged bridge must not be exposed to user preview frames");
assert.ok(html.includes('sandbox="allow-scripts'), "User preview must remain sandboxed");
assert.ok(editor.includes("damneditor:recovery:index.html"), "Failed writes must have a recovery draft");
assert.ok(css.includes("flex-direction:column"), "Phone workspace must stack editor and preview");
assert.ok(css.includes("orientation:landscape"), "Wide landscape workspace must support side-by-side panes");
assert.ok(activity.includes("setAllowFileAccess(false)"), "WebView file access must stay disabled");
assert.ok(activity.includes("setAllowContentAccess(false)"), "WebView content access must stay disabled");
assert.ok(activity.includes("WebViewAssetLoader"), "Local app assets must use WebViewAssetLoader");
assert.ok(activity.includes("getCanonicalFile()"), "Native file paths must be canonicalized");
assert.ok(manifest.includes('android:name=".MainActivity"'), "Manifest must point to the new native shell");
assert.ok(gradle.includes('applicationId = "com.mazbayid.damneditor"'), "Existing application ID must be preserved");
assert.ok(gradle.includes("app_logo.webp"), "Existing launcher icon asset must be retained");
console.log("DamnEditor foundation smoke checks passed.");
