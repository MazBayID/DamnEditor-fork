import assert from "node:assert/strict";
import fs from "node:fs";
import { resolveProjectPath, relativeProjectPath } from "../src/project-paths.mjs";
import { rewriteCssAssetUrls, restoreCssAssetUrls } from "../src/css-project-assets.mjs";
import { storeRecoveryDraft, restoreRecoveryDraft, clearRecoveryDraft } from "../src/recovery-drafts.mjs";

const root = process.cwd();
const html = fs.readFileSync(root + "/app/src/main/assets/index.html", "utf8");
const js = fs.readFileSync(root + "/src/workspace.js", "utf8");
const pkg = JSON.parse(fs.readFileSync(root + "/package.json", "utf8"));
const css = fs.readFileSync(root + "/app/src/main/assets/styles.css", "utf8");
const cleanScript = fs.readFileSync(root + "/scripts/clean-legacy-assets.mjs", "utf8");
const androidHost = fs.readFileSync(root + "/app/src/main/java/com/damn/editor/MainActivity.java", "utf8");

assert.match(html, /id="gjs"/);
assert.match(html, /data-panel="add"/);
assert.match(html, /data-panel="layers"/);
assert.match(html, /data-panel="style"/);
assert.match(html, /data-panel="code"/);
assert.match(html, /data-panel="files"/);
assert.match(html, /workspace\.bundle\.js/);
assert.doesNotMatch(html, /editor\.bundle\.js|visual-prototype|grapesjs-spike|vvvebjs|Visual Lab/);
assert.equal(pkg.dependencies.grapesjs, "0.23.9");
assert.match(pkg.scripts.build, /src\/workspace\.js/);
assert.match(js, /grapesjs\.init/);
assert.match(androidHost, /if \(request\.isForMainFrame\(\)\)[\s\S]*return !isTrustedEditorNavigation\(target\)/);
assert.match(androidHost, /private boolean isTrustedEditorNavigation\(Uri uri\)/);
assert.match(androidHost, /uri\.getPort\(\) == -1 \|\| uri\.getPort\(\) == 443/);
assert.match(androidHost, /if \(!"https"\.equalsIgnoreCase\(scheme\) && !"http"\.equalsIgnoreCase\(scheme\)\)/);
assert.match(js, /undo as sourceUndo, redo as sourceRedo, undoDepth, redoDepth/);
assert.match(js, /function setHistoryContext\(context\)/);
assert.match(js, /function refreshHistoryControls\(\)/);
assert.match(js, /function runContextUndo\(direction\)/);
assert.match(js, /sourceHost\.addEventListener\("focusin"/);
assert.match(js, /editor\.on\("canvas:click"/);
assert.match(js, /runContextUndo\("undo"\)/);
assert.match(js, /runContextUndo\("redo"\)/);
assert.match(js, /sourceTheme=EditorView\.theme/);
assert.match(js, /storageManager:false/);
assert.match(js, /safeHtmlForCanvas/);
assert.match(js, /async function setCanvasProjectBase\(path\)/);
assert.match(js, /nativeRequest\("project-preview-base",\{path\}\)/);
assert.match(js, /data-damn-editor-project-base/);
assert.ok(js.includes('querySelectorAll("[src], [poster]")'));
assert.match(js, /Responsive srcset media is preserved in source/);
assert.match(androidHost, /"project-preview-base"\.equals\(action\)/);
assert.match(androidHost, /projectPreviewOrigin\(activeProject\)/);
assert.match(androidHost, /resolveInProject\(activeProject, path\)/);
assert.match(androidHost, /sharedProjectStorage != null \? sharedProjectStorage\.getProjectName\(\) : projectDirectory\.getName\(\)/);
assert.match(js, /safeCssForCanvas/);
assert.match(js, /rewriteCssAssetUrls\(cssText,cssPath,cssBaseUrl\)/);
assert.match(js, /restoreCssAssetUrls\(editor\.getCss\(\),activeCssAssetMap\)/);
assert.match(js, /async function getCssProjectBaseUrl\(\)/);
assert.match(js, /new URL\(relativeProjectPath\(htmlPath,cssPath\),htmlBaseUrl\)/);
assert.match(js, /async function findProjectReference\(targetPaths\)/);
assert.match(js, /projectFiles\.length>=300/);
assert.match(js, /relativeProjectPath\(base,target\)/);
assert.match(js, /Deletion blocked:/);
assert.match(js, /Deletion paused because references could not be checked/);
assert.match(js, /linkedInPage=htmlDocument/);
assert.match(js, /shouldApplySource=false/);
assert.match(js, /not linked to the active HTML page/);
assert.match(js, /resolveProjectPath\(path,cssLink\.getAttribute\("href"\)\)/);
assert.match(js, /resolveProjectPath\(path,scriptLink\.getAttribute\("src"\)\)/);
assert.match(js, /nativeRequest\("read-file",\{path:cssPath\}\)/);
assert.match(js, /pendingSourceChanges\.add\(kind\)/);
assert.match(js, /pendingSourceChanges\.add\(kind\)[\s\S]*setVisualProtection\(true,"HTML\/CSS source has changed/);
assert.match(js, /pendingSourceChanges\.size/);
assert.match(js, /queueSave\(htmlPath,html\)/);
assert.match(js, /queueSave\(cssPath,cssText\)/);
assert.match(js, /const inFlightSaves = new Set\(\)/);
assert.match(js, /const failedSaves = new Map\(\)/);
assert.match(js, /storeRecoveryDraft\(path,content\)/);
assert.match(js, /restoreRecoveryDraft\(path,result\.content\|\|""\)/);
assert.match(js, /Recovered unsaved changes/);
assert.match(js, /persistDraft\(window\.localStorage,projectName,path,content\)/);
assert.match(js, /recoverDraft\(window\.localStorage,projectName,path,diskContent\)/);
assert.match(js, /clearRecoveryDraft\(path,content\)/);
assert.match(js, /htmlRecovery=restoreRecoveryDraft\("index\.html",html\)/);
assert.match(js, /cssRecovery=restoreRecoveryDraft\(cssPath,cssDiskText\)/);
assert.match(js, /failedSaves\.set\(path,error\)/);
assert.match(js, /!failedSaves\.size\)setSaveState\("saved","Saved"\)/);
assert.match(js, /Some project files could not be saved/);
assert.match(js, /inFlightSaves\.add\(task\)/);
assert.match(js, /inFlightSaves\.delete\(task\)/);
assert.match(js, /await Promise\.all\(\[\.\.\.inFlightSaves\]\)/);
assert.match(js, /not executed/);
assert.match(js, /DamnEditorNative\.postMessage/);
assert.match(css, /\.canvas-stage/);
assert.match(css, /\.bottom-nav/);
assert.match(cleanScript, /assets\/vvvebjs/);
assert.match(cleanScript, /assets\/editor\.bundle\.js/);
assert.equal(resolveProjectPath("index.html","style.css"),"style.css");
assert.equal(resolveProjectPath("pages/about.html","../assets/site.css"),"assets/site.css");
assert.equal(resolveProjectPath("pages/about.html","./theme%20dark.css?v=1#top"),"pages/theme dark.css");
assert.equal(resolveProjectPath("pages/about.html","../../outside.css"),null);
assert.equal(resolveProjectPath("pages/about.html","/root.css"),null);
assert.equal(resolveProjectPath("pages/about.html","https://cdn.example/site.css"),null);
assert.equal(resolveProjectPath("pages/about.html","%2Froot.css"),null);
assert.equal(resolveProjectPath("pages/about.html","%2e%2e/%2e%2e/out.css"),null);
assert.equal(resolveProjectPath("pages/about.html","../bad:name.css"),null);
assert.equal(relativeProjectPath("pages/about.html","assets/site.css"),"../assets/site.css");
assert.equal(relativeProjectPath("index.html","style.css"),"style.css");
const cssOriginal = ' .hero { background-image: url("../images/hero%20one.png?v=2#top"); } ';
const cssPrepared = rewriteCssAssetUrls(cssOriginal,"styles/main.css","https://appassets.androidplatform.net/project/Site/styles/");
assert.equal(cssPrepared.ok,true);
assert.match(cssPrepared.css,/https:\/\/appassets\.androidplatform\.net\/project\/Site\/images\/hero%20one\.png\?v=2#top/);
assert.equal(restoreCssAssetUrls(cssPrepared.css,cssPrepared.reverseMap),cssOriginal);
const cssMixed = 'a{background:url(https://cdn.example/a.png)}b{mask:url(data:image/png;base64,AAAA)}c{background:url(#local)}';
const cssMixedResult = rewriteCssAssetUrls(cssMixed,"styles/main.css","https://appassets.androidplatform.net/project/Site/styles/");
assert.equal(cssMixedResult.ok,true);
assert.equal(cssMixedResult.css,cssMixed);
assert.equal(rewriteCssAssetUrls('a{background:url(../../../../escape.png)}',"styles/main.css","https://appassets.androidplatform.net/project/Site/styles/").ok,false);
assert.equal(rewriteCssAssetUrls('a{background:url("../images/a\\\\b.png")}',"styles/main.css","https://appassets.androidplatform.net/project/Site/styles/").ok,false);

const recoveryData = new Map();
const recoveryStorage = {
  getItem(key) { return recoveryData.has(key) ? recoveryData.get(key) : null; },
  setItem(key,value) { recoveryData.set(key,String(value)); },
  removeItem(key) { recoveryData.delete(key); }
};
assert.equal(storeRecoveryDraft(recoveryStorage,"Site","index.html","<h1>Unsaved</h1>"),true);
assert.deepEqual(restoreRecoveryDraft(recoveryStorage,"Site","index.html","<h1>Saved</h1>"),{
  content:"<h1>Unsaved</h1>",recovered:true
});
assert.deepEqual(restoreRecoveryDraft(recoveryStorage,"Other Site","index.html","<h1>Saved</h1>"),{
  content:"<h1>Saved</h1>",recovered:false
});
assert.equal(clearRecoveryDraft(recoveryStorage,"Site","index.html","<h1>Different</h1>"),false);
assert.equal(clearRecoveryDraft(recoveryStorage,"Site","index.html","<h1>Unsaved</h1>"),true);
assert.deepEqual(restoreRecoveryDraft(recoveryStorage,"Site","index.html","<h1>Saved</h1>"),{
  content:"<h1>Saved</h1>",recovered:false
});
assert.equal(storeRecoveryDraft({setItem(){throw new Error("quota");}},"Site","large.html","x"),false);
console.log("DamnEditor visual-first workspace checks passed.");
