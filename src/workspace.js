import grapesjs from "grapesjs";
import "grapesjs/dist/css/grapes.min.css";
import "../app/src/main/assets/styles.css";
import { basicSetup } from "codemirror";
import { EditorState, Compartment } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { undo as sourceUndo, redo as sourceRedo, undoDepth, redoDepth } from "@codemirror/commands";
import { resolveProjectPath, relativeProjectPath } from "./project-paths.mjs";
import { rewriteCssAssetUrls, restoreCssAssetUrls } from "./css-project-assets.mjs";
import { storeRecoveryDraft as persistDraft, restoreRecoveryDraft as recoverDraft, clearRecoveryDraft as discardDraft } from "./recovery-drafts.mjs";

const $ = selector => document.querySelector(selector);
const panel = $("#workspace-panel");
const panelTitle = $("#panel-title");
const toastNode = $("#toast");
const saveIndicator = $("#save-indicator");
const saveLabel = $("#save-label");
const fileTree = $("#file-tree");
const sourceHost = $("#source-editor");
const pending = new Map();
let requestId = 0;
let projectName = "first-project";
let activeFile = "index.html";
let htmlPath = "index.html";
let cssPath = "style.css";
let jsPath = "script.js";
let htmlDocument = null;
let originalBodyScripts = [];
let currentSource = "html";
let sourceViews = {};
let suppressSourceEvents = false;
let saveTimers = new Map();
const inFlightSaves = new Set();
const failedSaves = new Map();
let sourceVersions = new Map();
let editor;
let historyContext = "canvas";
let loadingProject = false;
let visualConversionBlocked = false;
let activeCssAssetMap = new Map();
const pendingSourceChanges = new Set();
let projectFiles = [];
const expandedFolders = new Set();
let toastTimer;
const labels = {add:"Elements",layers:"Layers",style:"Design",code:"Code",files:"Files"};
const starterHtml = '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My Website</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main class="site-shell">\n    <section class="hero">\n      <span class="eyebrow">YOUR NEXT IDEA STARTS HERE</span>\n      <h1>Build something<br><em>remarkable.</em></h1>\n      <p>Start with a visual canvas. Shape every section, detail and interaction as your website comes to life.</p>\n      <a class="hero-button" href="#features">Explore the page <span>↗</span></a>\n    </section>\n    <section id="features" class="feature-grid">\n      <article><b>01</b><h2>Design visually</h2><p>Select and arrange elements directly on the canvas.</p></article>\n      <article><b>02</b><h2>Stay in control</h2><p>Open HTML, CSS and JavaScript whenever you need precision.</p></article>\n      <article><b>03</b><h2>Build for every screen</h2><p>Switch between mobile, tablet and desktop layouts.</p></article>\n    </section>\n  </main>\n</body>\n</html>\n';
const starterCss = ' * { box-sizing: border-box; }\nbody { margin: 0; color: #182333; font-family: Inter, system-ui, sans-serif; background: #f5f7fb; }\n.site-shell { max-width: 1080px; margin: 0 auto; padding: 32px; }\n.hero { padding: clamp(32px, 8vw, 88px); border-radius: 24px; background: linear-gradient(135deg, #e6efff, #f8faff); }\n.eyebrow { color: #5576a5; font-size: 11px; font-weight: 700; letter-spacing: .14em; }\nh1 { margin: 18px 0; font-size: clamp(42px, 7vw, 76px); line-height: .98; letter-spacing: -.06em; }\nh1 em { color: #477bd0; font-style: normal; }\n.hero p { max-width: 560px; color: #5d6878; font-size: 17px; line-height: 1.7; }\n.hero-button { display: inline-flex; gap: 22px; align-items: center; margin-top: 20px; padding: 14px 19px; border-radius: 10px; background: #245da8; color: white; text-decoration: none; }\n.feature-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; padding: 26px 0; }\n.feature-grid article { padding: 22px; border: 1px solid #e0e6ef; border-radius: 15px; background: white; }\n.feature-grid b { color: #477bd0; font-size: 12px; }\n.feature-grid p { color: #687487; line-height: 1.6; }\n@media(max-width:650px) { .site-shell { padding: 14px; } .feature-grid { grid-template-columns: 1fr; } }\n';
const starterJs = '// Add page behavior here.\n// JavaScript is kept as source and is not executed inside the editor canvas.\n';

function toast(message, duration=2600) {
  toastNode.textContent = message; toastNode.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastNode.hidden = true; }, duration);
}
function setSaveState(state, message) {
  saveIndicator.className = "save-indicator" + (state === "saving" ? " saving" : state === "error" ? " error" : "");
  saveLabel.textContent = message;
}
function nativeRequest(action, payload={}) {
  return new Promise((resolve,reject) => {
    const id = "de-" + (++requestId);
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error("Storage request timed out")); }, 60000);
    pending.set(id,{resolve,reject,timeout});
    try { window.DamnEditorNative.postMessage(JSON.stringify({id,action,...payload})); }
    catch(error) { clearTimeout(timeout); pending.delete(id); reject(error); }
  });
}
window.DamnEditorNative.addEventListener("message", event => {
  try {
    const message = JSON.parse(event.data);
    const item = pending.get(message.id);
    if (!item) return;
    pending.delete(message.id); clearTimeout(item.timeout);
    if (message.ok) item.resolve(message.data || {});
    else item.reject(new Error(message.error || "Storage operation failed"));
  } catch (_) {}
});
function setPanel(name) {
  const isOpen = !panel.hidden && panel.dataset.active === name;
  if (isOpen) { panel.hidden = true; panel.dataset.active = ""; }
  else {
    panel.hidden = false; panel.dataset.active = name; panelTitle.textContent = labels[name];
    document.querySelectorAll(".panel-view").forEach(view => { view.hidden = view.id !== "panel-" + name; });
  }
  document.querySelectorAll(".nav-item").forEach(button => {
    const active = !panel.hidden && button.dataset.panel === panel.dataset.active;
    button.classList.toggle("active",active); button.setAttribute("aria-pressed",String(active));
  });
  if (name === "files" && !panel.hidden) refreshFiles();
  if (name === "code" && !panel.hidden) ensureSourceView(currentSource);
}
document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click",() => setPanel(button.dataset.panel)));
$("#panel-close").addEventListener("click",() => {panel.hidden=true;document.querySelectorAll(".nav-item").forEach(b=>{b.classList.remove("active");b.setAttribute("aria-pressed","false")});});
$("#project-menu").addEventListener("click",() => switchProject());
$("#more-menu").addEventListener("click",async()=>{const action=window.prompt("Project actions: new, rename, delete","new");if(!action)return;if(action==="new")await createProject();else if(action==="rename")await renameProject();else if(action==="delete")await deleteProject();});
function installBlocks() {
  const blocks = editor.BlockManager;
  const add = (id,label,category,content,media) => blocks.add(id,{label,category,media,content});
  add("de-section","Section","Structure",'<section style="padding:40px 24px"><h2>New section</h2><p>Section introduction goes here.</p></section>',"▱");
  add("de-container","Container","Structure",'<div style="max-width:1080px;margin:0 auto;padding:24px"><h2>Container</h2></div>',"▣");
  add("de-columns","Two columns","Structure",'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px"><div><h3>Column one</h3><p>Content</p></div><div><h3>Column two</h3><p>Content</p></div></div>',"▥");
  add("de-heading","Heading","Text",'<h2>New heading</h2>',"H");
  add("de-paragraph","Paragraph","Text",'<p>Write your paragraph here. Select this text to edit it.</p>',"¶");
  add("de-button","Button","Elements",'<a href="#" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#245da8;color:#fff;text-decoration:none">Button label</a>',"↗");
  add("de-image","Image","Elements",'<img src="data:image/svg+xml,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 viewBox%3D%220 0 800 480%22%3E%3Crect width%3D%22800%22 height%3D%22480%22 fill%3D%22%23e6efff%22%2F%3E%3Ctext x%3D%22400%22 y%3D%22250%22 text-anchor%3D%22middle%22 font-size%3D%2242%22 fill%3D%22%23477bd0%22%3EYour image%3C%2Ftext%3E%3C%2Fsvg%3E" alt="Image placeholder" style="max-width:100%;height:auto">',"▧");
  add("de-card","Card","Elements",'<article style="padding:22px;border:1px solid #dce3ed;border-radius:14px;background:white"><h3>Card title</h3><p>Describe your feature or content.</p></article>',"▢");
  add("de-navbar","Navigation","Sections",'<nav style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 24px"><strong>Brand</strong><div style="display:flex;gap:16px"><a href="#">Home</a><a href="#">About</a><a href="#">Contact</a></div></nav>',"☰");
  add("de-footer","Footer","Sections",'<footer style="padding:30px;text-align:center;color:#687487"><p>© Your brand. All rights reserved.</p></footer>',"⌄");
}
editor = grapesjs.init({
  container:"#gjs",height:"100%",width:"100%",fromElement:false,storageManager:false,noticeOnUnload:false,autorender:true,
  panels:{defaults:[]},blockManager:{appendTo:"#blocks"},layerManager:{appendTo:"#layers"},
  styleManager:{appendTo:"#styles",sectors:[
    {name:"Layout",open:true,buildProps:["display","flex-direction","justify-content","align-items","gap","width","height","max-width","min-height","margin","padding"]},
    {name:"Typography",open:false,buildProps:["font-family","font-size","font-weight","letter-spacing","line-height","text-align","color"]},
    {name:"Appearance",open:false,buildProps:["background-color","background","border","border-radius","box-shadow","opacity"]},
    {name:"Advanced",open:false,buildProps:["position","top","right","bottom","left","z-index","overflow"]}
  ]},
  selectorManager:{appendTo:"#selectors"},traitManager:{appendTo:"#traits"},
  deviceManager:{devices:[{name:"Mobile",width:"390px"},{name:"Tablet",width:"768px"},{name:"Desktop",width:"100%"}]},
  canvas:{styles:[]},components:starterHtml,style:starterCss,
  parser:{options:{allowScripts:false,allowUnsafeAttr:false}}
});
installBlocks();
refreshHistoryControls();
$("#canvas-loading").hidden = true;
editor.on("update",() => { if (!loadingProject && !visualConversionBlocked) syncCanvasToSource(); });
editor.on("component:selected",() => { setHistoryContext("canvas"); if (!panel.hidden && panel.dataset.active !== "style") setPanel("style"); });
editor.on("canvas:click",()=>setHistoryContext("canvas"));
editor.on("undo",refreshHistoryControls);
editor.on("redo",refreshHistoryControls);
editor.on("update",refreshHistoryControls);

function setHistoryContext(context) {
  historyContext=context;
  refreshHistoryControls();
}
function refreshHistoryControls() {
  const undoButton=$("#undo"),redoButton=$("#redo");
  if(!undoButton||!redoButton||!editor)return;
  if(historyContext==="source") {
    const view=sourceViews[currentSource];
    undoButton.disabled=!view||undoDepth(view.state)===0;
    redoButton.disabled=!view||redoDepth(view.state)===0;
    undoButton.title="Undo source edit";
    redoButton.title="Redo source edit";
  } else {
    const manager=editor.UndoManager;
    undoButton.disabled=!manager||!manager.hasUndo();
    redoButton.disabled=!manager||!manager.hasRedo();
    undoButton.title="Undo canvas edit";
    redoButton.title="Redo canvas edit";
  }
}
function runContextUndo(direction) {
  if(historyContext==="source") {
    const view=sourceViews[currentSource];
    if(view) (direction==="undo"?sourceUndo:sourceRedo)(view);
  } else {
    editor.runCommand(direction==="undo"?"core:undo":"core:redo");
  }
  refreshHistoryControls();
}
function languageFor(kind){return kind==="css"?css():kind==="js"?javascript():html();}
const sourceTheme=EditorView.theme({
  "&":{height:"100%",color:"#e8edf5",backgroundColor:"#10151d"},
  ".cm-scroller":{fontFamily:"ui-monospace,monospace"},
  ".cm-gutters":{backgroundColor:"#10151d",color:"#75849a",border:"none"},
  ".cm-activeLine,.cm-activeLineGutter":{backgroundColor:"#1b2532"},
  "&.cm-focused .cm-selectionBackground,.cm-selectionBackground":{backgroundColor:"#344b6b"},
  ".cm-cursor,.cm-dropCursor":{borderLeftColor:"#9cc0ff"},
  ".cm-tooltip":{backgroundColor:"#202b3a",border:"1px solid #3a4a60",color:"#e8edf5"}
},{dark:true});
function currentFileFor(kind){return kind==="css"?cssPath:kind==="js"?jsPath:htmlPath;}
function storeRecoveryDraft(path,content) {
  try {persistDraft(window.localStorage,projectName,path,content);} catch (_) {}
}
function restoreRecoveryDraft(path,diskContent) {
  try {return recoverDraft(window.localStorage,projectName,path,diskContent);}
  catch (_) {return {content:diskContent,recovered:false};}
}
function clearRecoveryDraft(path,content) {
  try {discardDraft(window.localStorage,projectName,path,content);} catch (_) {}
}
function ensureSourceView(kind) {
  if (sourceViews[kind]) { Object.entries(sourceViews).forEach(([key,view])=>{view.dom.style.display=key===kind?"block":"none"}); return sourceViews[kind]; }
  const doc = kind==="html"?readDocumentSource():kind==="css"?editor.getCss():starterJs;
  const compartment = new Compartment();
  const view = new EditorView({state:EditorState.create({doc,extensions:[basicSetup,EditorView.lineWrapping,sourceTheme,compartment.of(languageFor(kind)),EditorView.updateListener.of(update=>{
    if(!update.docChanged||suppressSourceEvents){refreshHistoryControls();return;}
    const value=update.state.doc.toString();
    if(kind==="html"||kind==="css") {
      pendingSourceChanges.add(kind);
      setVisualProtection(true,"HTML/CSS source has changed. Apply the source before returning to visual editing; the canvas is temporarily locked to prevent conflicting edits.");
    }
    queueSave(currentFileFor(kind),value);
    $("#source-status").textContent="Source modified · saved automatically";
    refreshHistoryControls();
  })]}),parent:sourceHost});
  view.languageCompartment=compartment; view.dom.style.display="none"; sourceViews[kind]=view;
  Object.entries(sourceViews).forEach(([key,v])=>{v.dom.style.display=key===kind?"block":"none"});
  return view;
}
function setSource(kind,value) {
  const view=sourceViews[kind]; if(!view)return;
  if(view.state.doc.toString()===value)return;
  suppressSourceEvents=true;
  view.dispatch({changes:{from:0,to:view.state.doc.length,insert:value}});
  suppressSourceEvents=false;
}
function sourceValue(kind){return ensureSourceView(kind).state.doc.toString();}
function selectSource(kind) {
  currentSource=kind;
  setHistoryContext("source");
  document.querySelectorAll("[data-source]").forEach(button=>{const active=button.dataset.source===kind;button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));});
  ensureSourceView(kind);
  $("#apply-source").disabled=kind==="js";
  $("#apply-source").textContent=kind==="js"?"JavaScript is source-only":"Apply to canvas";
  $("#source-status").textContent=kind==="js"?"JavaScript is preserved, not executed":"Source view · autosave enabled";
}
document.querySelectorAll("[data-source]").forEach(button=>button.addEventListener("click",()=>selectSource(button.dataset.source)));
function safeHtmlForCanvas(value) {
  if(/<!--|<\s*(?:iframe|object|embed|portal|template|style|svg|math)\b|\son[a-z0-9_-]+\s*=|javascript\s*:/i.test(value)) return {ok:false,reason:"HTML contains comments, embedded content, inline styles, SVG/MathML, event handlers, or executable URLs that the visual canvas cannot safely round-trip."};
  if(/<\s*[a-z][a-z0-9]*-[a-z0-9-]+\b/i.test(value)) return {ok:false,reason:"Custom HTML elements are preserved in source but are not yet visually editable."};
  if(/\bsrcset\s*=/i.test(value)) return {ok:false,reason:"Responsive srcset media is preserved in source; only single relative src/poster assets are currently supported in the visual canvas."};
  const parsed=new DOMParser().parseFromString(value,"text/html");
  for(const element of parsed.querySelectorAll("[src], [poster]")) {
    const attribute=element.hasAttribute("src")?"src":"poster";
    const resource=(element.getAttribute(attribute)||"").trim();
    if(!resource||/^(?:https?:|data:|blob:|\/\/)/i.test(resource))continue;
    if(!resolveProjectPath(htmlPath,resource))return {ok:false,reason:"A relative media path is invalid or escapes the project. The original source is preserved."};
  }
  return {ok:true};
}
async function getProjectBaseUrl(path) {
  const result=await nativeRequest("project-preview-base",{path});
  return result.baseUrl;
}
async function getCssProjectBaseUrl() {
  const htmlBaseUrl=await getProjectBaseUrl(htmlPath);
  const cssFileUrl=new URL(relativeProjectPath(htmlPath,cssPath),htmlBaseUrl);
  return new URL(".",cssFileUrl).href;
}
async function setCanvasProjectBase(path) {
  const baseUrl=await getProjectBaseUrl(path);
  const document=editor.Canvas.getDocument();
  if(!document||!document.head)throw new Error("Canvas frame is not ready to load project assets.");
  let base=document.head.querySelector("base[data-damn-editor-project-base]");
  if(!base){base=document.createElement("base");base.dataset.damnEditorProjectBase="true";document.head.prepend(base);}
  base.href=baseUrl;
}
function safeCssForCanvas(value) {
  if(/\/\*|@import\b|expression\s*\(|javascript\s*:/i.test(value)) return {ok:false,reason:"CSS comments, imports, or executable expressions are kept in source; visual conversion is paused to avoid losing them."};
  return {ok:true};
}
function parseHtmlSource(value) {
  const safety=safeHtmlForCanvas(value); if(!safety.ok)throw new Error(safety.reason);
  const parsed=new DOMParser().parseFromString(value,"text/html");
  if(parsed.querySelector("parsererror"))throw new Error("HTML cannot be parsed.");
  const isDocument=/<\s*!doctype|<\s*html\b/i.test(value);
  const stylesheets=Array.from(parsed.querySelectorAll("link[rel~=stylesheet]"));
  const expectedCss=relativeProjectPath(htmlPath,cssPath);
  for(const link of stylesheets){const href=link.getAttribute("href")||"";if(href!==expectedCss&&href!=="./"+expectedCss)throw new Error("This page links to a stylesheet outside the active CSS file. Source is preserved; visual conversion is paused.");}
  const scripts=Array.from(parsed.querySelectorAll("script"));
  for(const script of scripts){if(!parsed.head.contains(script)||!script.getAttribute("src")||script.textContent.trim())throw new Error("Only external script references in the document head are currently supported. Inline/body scripts remain safely preserved in source.");}
  return {body:parsed.body.innerHTML,document:isDocument?parsed:null,bodyScripts:[]};
}
function readDocumentSource() {
  if(!htmlDocument)return starterHtml;
  const clone=htmlDocument.cloneNode(true);
  clone.body.innerHTML=editor.getHtml();
  const expectedCss=relativeProjectPath(htmlPath,cssPath);
  const hasProjectCss=Array.from(clone.head.querySelectorAll("link[rel~=stylesheet]")).some(link=>{
    const href=link.getAttribute("href")||"";
    return href===expectedCss||href==="./"+expectedCss;
  });
  if(!hasProjectCss){
    const link=clone.createElement("link");
    link.rel="stylesheet";
    link.href=expectedCss;
    clone.head.append(link);
  }
  for(const scriptMarkup of originalBodyScripts){
    const fragment=clone.createRange().createContextualFragment(scriptMarkup);
    clone.body.append(fragment);
  }
  return "<!doctype html>\n"+clone.documentElement.outerHTML;
}
function syncCanvasToSource() {
  if(visualConversionBlocked)return;
  if(pendingSourceChanges.size){setVisualProtection(true,"You have source edits that are not yet applied. Apply the HTML/CSS source before continuing visual editing.");return;}
  const html=readDocumentSource(),cssText=restoreCssAssetUrls(editor.getCss(),activeCssAssetMap);
  setSource("html",html);setSource("css",cssText);
  queueSave(htmlPath,html);queueSave(cssPath,cssText);
}
function queueSave(path,content) {
  if(!path)return;
  storeRecoveryDraft(path,content);
  clearTimeout(saveTimers.get(path));
  setSaveState("saving","Saving");
  saveTimers.set(path,setTimeout(async()=>{
    saveTimers.delete(path);
    const version=(sourceVersions.get(path)||0)+1;sourceVersions.set(path,version);
    const task=(async()=>{
      try {
        await nativeRequest("save-file",{path,content,revision:version});
        failedSaves.delete(path);
        clearRecoveryDraft(path,content);
      } catch(error) {
        failedSaves.set(path,error);
        if(sourceVersions.get(path)===version){setSaveState("error","Save failed");toast(error.message,4000);}
      }
    })();
    inFlightSaves.add(task);
    try {await task;}
    finally {
      inFlightSaves.delete(task);
      if(!saveTimers.size&&!inFlightSaves.size&&!failedSaves.size)setSaveState("saved","Saved");
    }
  },550));
}
async function flushSaves() {
  const paths=new Set([...saveTimers.keys(),...failedSaves.keys()]);
  for(const [path,timer] of saveTimers){clearTimeout(timer);saveTimers.delete(path);}
  await Promise.all([...inFlightSaves]);
  for(const path of failedSaves.keys())paths.add(path);
  for(const path of paths){
    const kind=path===htmlPath?"html":path===cssPath?"css":path===jsPath?"js":null;
    if(!kind)continue;
    const view=sourceViews[kind];
    if(!view)continue;
    const version=(sourceVersions.get(path)||0)+1;sourceVersions.set(path,version);
    const content=view.state.doc.toString();
    const task=nativeRequest("save-file",{path,content,revision:version});
    inFlightSaves.add(task);
    try {await task;failedSaves.delete(path);clearRecoveryDraft(path,content);}
    catch(error){failedSaves.set(path,error);setSaveState("error","Save failed");throw error;}
    finally {inFlightSaves.delete(task);}
  }
  await Promise.all([...inFlightSaves]);
  if(failedSaves.size)throw new Error("Some project files could not be saved. Check the connection or storage and try again.");
  setSaveState("saved","Saved");
}
function setVisualProtection(blocked,message="") {
  visualConversionBlocked=blocked;
  const overlay=$("#source-protection");
  overlay.hidden=!blocked;
  if(blocked&&message)overlay.querySelector("span").textContent=message;
}
$("#apply-source").addEventListener("click",async()=>{
  if(currentSource==="js")return;
  try {
    const parsed=parseHtmlSource(sourceValue("html"));
    const cssSafety=safeCssForCanvas(sourceValue("css"));
    if(!cssSafety.ok)throw new Error(cssSafety.reason);
    await setCanvasProjectBase(htmlPath);
    const cssBaseUrl=await getCssProjectBaseUrl();
    const preparedCss=rewriteCssAssetUrls(sourceValue("css"),cssPath,cssBaseUrl);
    if(!preparedCss.ok)throw new Error(preparedCss.reason);
    activeCssAssetMap=preparedCss.reverseMap;
    loadingProject=true;
    htmlDocument=parsed.document||htmlDocument;
    originalBodyScripts=[];
    editor.setComponents(parsed.body);
    editor.setStyle(preparedCss.css);
    loadingProject=false;
    pendingSourceChanges.clear();
    setVisualProtection(false);
    $("#source-status").textContent="Applied to visual canvas";
    toast("Source applied to canvas");
  } catch(error) {
    loadingProject=false;
    setVisualProtection(true,error.message);
    $("#source-status").textContent="Visual sync paused";
    toast(error.message,5000);
  }
});
function setDevice(name) {
  const device=name==="mobile"?"Mobile":name==="tablet"?"Tablet":"Desktop";
  editor.setDevice(device);
  document.querySelectorAll("[data-device]").forEach(button=>{const active=button.dataset.device===name;button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));});
}
document.querySelectorAll("[data-device]").forEach(button=>button.addEventListener("click",()=>setDevice(button.dataset.device)));
$("#undo").addEventListener("click",()=>runContextUndo("undo"));
$("#redo").addEventListener("click",()=>runContextUndo("redo"));
sourceHost.addEventListener("focusin",()=>setHistoryContext("source"));
$("#canvas-refresh").addEventListener("click",()=>{editor.refresh({tools:true});toast("Canvas refreshed");});

async function ensureFile(path,content) {
  const result=await nativeRequest("read-file",{path});
  if(!result.exists){await nativeRequest("create-file",{path,content});return content;}
  return result.content||"";
}
async function loadProjectFiles() {
  pendingSourceChanges.clear();
  try {
    let html=await ensureFile("index.html",starterHtml);
    const htmlRecovery=restoreRecoveryDraft("index.html",html);
    html=htmlRecovery.content;
    const parsedDocument=new DOMParser().parseFromString(html,"text/html");
    const cssLink=parsedDocument.querySelector("link[rel~=stylesheet]");
    const scriptLink=parsedDocument.head.querySelector("script[src]");
    const linkedCss=cssLink?resolveProjectPath("index.html",cssLink.getAttribute("href")):null;
    const linkedJs=scriptLink?resolveProjectPath("index.html",scriptLink.getAttribute("src")):null;
    htmlPath="index.html";
    cssPath=linkedCss||"style.css";
    jsPath=linkedJs||"script.js";
    activeFile=htmlPath;
    const cssResult=await nativeRequest("read-file",{path:cssPath});
    const cssDiskText=cssResult.exists?(cssResult.content||""):"";
    const cssRecovery=restoreRecoveryDraft(cssPath,cssDiskText);
    const cssText=cssRecovery.content;
    const jsResult=await nativeRequest("read-file",{path:jsPath});
    const jsDiskText=jsResult.exists?(jsResult.content||""):"";
    const jsRecovery=restoreRecoveryDraft(jsPath,jsDiskText);
    const jsText=jsRecovery.content;
    try {
      const parsed=parseHtmlSource(html);
      const cssSafety=safeCssForCanvas(cssText);
      if(!cssSafety.ok)throw new Error(cssSafety.reason);
      await setCanvasProjectBase(htmlPath);
      const cssBaseUrl=await getCssProjectBaseUrl();
      const preparedCss=rewriteCssAssetUrls(cssText,cssPath,cssBaseUrl);
      if(!preparedCss.ok)throw new Error(preparedCss.reason);
      activeCssAssetMap=preparedCss.reverseMap;
      loadingProject=true;
      htmlDocument=parsed.document||new DOMParser().parseFromString(starterHtml,"text/html");
      originalBodyScripts=parsed.bodyScripts||[];
      editor.setComponents(parsed.body);
      editor.setStyle(preparedCss.css);
      loadingProject=false;
      setVisualProtection(false);
    } catch(error) {
      htmlDocument=new DOMParser().parseFromString(html,"text/html");
      originalBodyScripts=Array.from(htmlDocument.body.querySelectorAll("script")).map(n=>n.outerHTML);
      loadingProject=true;
      editor.setComponents('<main style="padding:24px"><h2>Visual editing paused</h2><p>Your original source remains safe.</p></main>');
      loadingProject=false;
      setVisualProtection(true,error.message);
      toast(error.message,5000);
    }
    if(!sourceViews.html)ensureSourceView("html");
    if(!sourceViews.css)ensureSourceView("css");
    if(!sourceViews.js)ensureSourceView("js");
    setSource("html",html);setSource("css",cssText);setSource("js",jsText);
    const recoveredPaths=[];
    if(htmlRecovery.recovered){queueSave(htmlPath,html);recoveredPaths.push(htmlPath);}
    if(cssRecovery.recovered){queueSave(cssPath,cssText);recoveredPaths.push(cssPath);}
    if(jsRecovery.recovered){queueSave(jsPath,jsText);recoveredPaths.push(jsPath);}
    if(recoveredPaths.length)toast("Recovered unsaved changes: "+recoveredPaths.join(", "),5000);
    else setSaveState("saved","Saved");
    $("#page-title").textContent=activeFile;
    await refreshFiles();
  } catch(error) {
    setSaveState("error","Load failed");
    throw error;
  }
}
function flattenFiles(files){return [...files].sort((a,b)=>a.path.localeCompare(b.path,undefined,{sensitivity:"base"}));}
async function findProjectReference(targetPaths) {
  const result=await nativeRequest("list-files");
  const files=Array.isArray(result.files)?result.files:[];
  projectFiles=flattenFiles(files);
  if(projectFiles.length>=300)return {source:"project file list",target:targetPaths[0],unverified:true};
  const targets=new Set(targetPaths);
  const htmlFiles=projectFiles.filter(item=>item.type!=="folder"&&/\.(?:html?|htm)$/i.test(item.path));
  const sourceFiles=projectFiles.filter(item=>item.type!=="folder"&&/\.(?:html?|htm|css|js|mjs)$/i.test(item.path)&&!targets.has(item.path));
  for(const source of sourceFiles) {
    let sourceText;
    try {
      const file=await nativeRequest("read-file",{path:source.path});
      if(!file.exists)continue;
      sourceText=file.content||"";
    } catch(error) {
      return {source:source.path,target:targetPaths[0],unverified:true};
    }
    const ext=source.path.split(".").pop().toLowerCase();
    const bases=ext==="js"||ext==="mjs"
      ? [...new Set([source.path,...htmlFiles.map(item=>item.path),htmlPath])]
      : [source.path];
    for(const target of targetPaths) {
      const candidates=new Set([target,"/"+target,encodeURI(target)]);
      for(const base of bases) {
        const relative=relativeProjectPath(base,target);
        candidates.add(relative);
        candidates.add("./"+relative);
        candidates.add(encodeURI(relative));
        candidates.add("./"+encodeURI(relative));
      }
      for(const candidate of candidates) {
        if(candidate&&sourceText.includes(candidate))return {source:source.path,target};
      }
    }
  }
  return null;
}
async function handleFileContextMenu(event,file,isFolder) {
  event.preventDefault();
  const action=window.prompt((isFolder?"Folder":"File")+" actions: rename or delete","rename");
  if(!action)return;
  try {
    await flushSaves();
    if(action==="rename") {
      if(visualConversionBlocked||pendingSourceChanges.size)throw new Error("Resolve or apply source changes before renaming project files.");
      const newPath=window.prompt("New relative path:",file.path);
      if(!newPath||!validRelativePath(newPath)||newPath===file.path)return;
      const oldHtmlPath=htmlPath,oldCssPath=cssPath,oldJsPath=jsPath;
      await nativeRequest(isFolder?"rename-folder":"rename-file",{path:file.path,newPath});
      const remap=value=>value===file.path?newPath:value.startsWith(file.path+"/")?newPath+value.slice(file.path.length):value;
      htmlPath=remap(htmlPath);cssPath=remap(cssPath);jsPath=remap(jsPath);activeFile=remap(activeFile);
      if(htmlDocument&&((htmlPath!==oldHtmlPath&&(htmlDocument.head.querySelector("link[rel~=stylesheet]")||htmlDocument.head.querySelector("script[src]")))||(cssPath!==oldCssPath&&htmlDocument.head.querySelector("link[rel~=stylesheet]"))||(jsPath!==oldJsPath&&htmlDocument.head.querySelector("script[src]")))) {
        const oldCssHref=relativeProjectPath(oldHtmlPath,oldCssPath);
        const newCssHref=relativeProjectPath(htmlPath,cssPath);
        for(const link of Array.from(htmlDocument.head.querySelectorAll("link[rel~=stylesheet]"))) {
          const href=link.getAttribute("href")||"";
          if(href===oldCssHref||href==="./"+oldCssHref)link.setAttribute("href",newCssHref);
        }
        const oldJsHref=relativeProjectPath(oldHtmlPath,oldJsPath);
        const newJsHref=relativeProjectPath(htmlPath,jsPath);
        for(const script of Array.from(htmlDocument.head.querySelectorAll("script[src]"))) {
          const src=script.getAttribute("src")||"";
          if(src===oldJsHref||src==="./"+oldJsHref)script.setAttribute("src",newJsHref);
        }
        const updatedHtml=readDocumentSource();
        setSource("html",updatedHtml);
        queueSave(htmlPath,updatedHtml);
      }
      $("#page-title").textContent=activeFile;
      toast("Renamed");
    } else if(action==="delete"&&window.confirm("Delete "+file.path+"?")) {
      const activeSourcePaths=[htmlPath,cssPath,jsPath];
      if(activeSourcePaths.some(path=>path===file.path||path.startsWith(file.path+"/")))throw new Error("This file or folder is currently used by the active page. Remove its references first.");
      const targetPaths=isFolder
        ? projectFiles.filter(item=>item.path===file.path||item.path.startsWith(file.path+"/")).map(item=>item.path)
        : [file.path];
      const reference=await findProjectReference(targetPaths);
      if(reference) {
        if(reference.unverified)throw new Error("Deletion paused because references could not be checked in "+reference.source+".");
        throw new Error("Deletion blocked: "+reference.target+" is referenced by "+reference.source+". Remove or update that reference first.");
      }
      await nativeRequest(isFolder?"delete-folder":"delete-file",{path:file.path});
      toast("Deleted");
    }
    await refreshFiles();
  } catch(error){toast(error.message,4000);}
}
async function refreshFiles() {
  try {
    const result=await nativeRequest("list-files");
    projectFiles=flattenFiles(Array.isArray(result.files)?result.files:[]);
    fileTree.replaceChildren();
    if(!projectFiles.length){fileTree.textContent="No project files yet.";return;}
    for(const file of projectFiles){
      const parts=file.path.split("/");
      const ancestors=parts.slice(0,-1);
      if(ancestors.some((_,index)=>!expandedFolders.has(parts.slice(0,index+1).join("/"))))continue;
      const row=document.createElement("button");row.type="button";
      row.className="file-row"+(file.path===activeFile?" active":"");
      const isFolder=file.type==="folder";
      const icon=document.createElement("span");icon.className="file-icon";
      icon.textContent=isFolder?(expandedFolders.has(file.path)?"▾":"▸"):"·";
      const name=document.createElement("span");name.className="file-name";name.textContent=file.name||parts[parts.length-1];
      row.append(icon,name);
      row.addEventListener("contextmenu",event=>void handleFileContextMenu(event,file,isFolder));
      row.style.paddingLeft=(8+ancestors.length*13)+"px";
      if(isFolder)row.addEventListener("click",()=>{if(expandedFolders.has(file.path))expandedFolders.delete(file.path);else expandedFolders.add(file.path);void refreshFiles();});
      else row.addEventListener("click",()=>openFile(file.path));
      fileTree.append(row);
    }
  } catch(error){fileTree.textContent=error.message;}
}
async function openFile(path) {
  try {
    await flushSaves();
    const result=await nativeRequest("read-file",{path});
    if(!result.exists)throw new Error("File does not exist.");
    const ext=path.split(".").pop().toLowerCase();
    if(!["html","htm","css","js","mjs"].includes(ext))throw new Error("This asset stays in the project, but the source panel currently opens HTML, CSS and JavaScript files.");
    activeFile=path;$("#page-title").textContent=path;
    const kind=ext==="css"?"css":ext==="js"||ext==="mjs"?"js":"html";
    const recoveredPaths=[];
    let shouldApplySource=kind!=="js";
    if(kind==="html") {
      const htmlRecovery=restoreRecoveryDraft(path,result.content||"");
      const htmlText=htmlRecovery.content;
      const parsedDocument=new DOMParser().parseFromString(htmlText,"text/html");
      const cssLink=parsedDocument.querySelector("link[rel~=stylesheet]");
      const scriptLink=parsedDocument.head.querySelector("script[src]");
      htmlPath=path;
      cssPath=(cssLink&&resolveProjectPath(path,cssLink.getAttribute("href")))||"style.css";
      jsPath=(scriptLink&&resolveProjectPath(path,scriptLink.getAttribute("src")))||"script.js";
      const [cssResult,jsResult]=await Promise.all([
        nativeRequest("read-file",{path:cssPath}),
        nativeRequest("read-file",{path:jsPath})
      ]);
      const cssRecovery=restoreRecoveryDraft(cssPath,cssResult.exists?(cssResult.content||""):"");
      const jsRecovery=restoreRecoveryDraft(jsPath,jsResult.exists?(jsResult.content||""):"");
      setSource("html",htmlText);
      setSource("css",cssRecovery.content);
      setSource("js",jsRecovery.content);
      if(htmlRecovery.recovered){queueSave(htmlPath,htmlText);recoveredPaths.push(htmlPath);}
      if(cssRecovery.recovered){queueSave(cssPath,cssRecovery.content);recoveredPaths.push(cssPath);}
      if(jsRecovery.recovered){queueSave(jsPath,jsRecovery.content);recoveredPaths.push(jsPath);}
    } else if(kind==="css") {
      const linkedInPage=htmlDocument&&Array.from(htmlDocument.querySelectorAll("link[rel~=stylesheet]"))
        .some(link=>resolveProjectPath(htmlPath,link.getAttribute("href"))===path);
      const isDefaultStylesheet=(!htmlDocument||!htmlDocument.querySelector("link[rel~=stylesheet]"))&&path==="style.css";
      const linkedToActivePage=path===cssPath||linkedInPage||isDefaultStylesheet;
      cssPath=path;
      const recovery=restoreRecoveryDraft(path,result.content||"");
      setSource("css",recovery.content);
      if(recovery.recovered){queueSave(path,recovery.content);recoveredPaths.push(path);}
      if(!linkedToActivePage) {
        shouldApplySource=false;
        setVisualProtection(true,"This stylesheet is not linked to the active HTML page. You can edit and save its source, but visual editing is paused until the page links to this stylesheet.");
        $("#source-status").textContent="Source-only stylesheet · not linked to active page";
      }
    } else {
      jsPath=path;
      const recovery=restoreRecoveryDraft(path,result.content||"");
      setSource("js",recovery.content);
      if(recovery.recovered){queueSave(path,recovery.content);recoveredPaths.push(path);}
    }
    selectSource(kind);setPanel("code");
    if(shouldApplySource)$("#apply-source").click();
    if(recoveredPaths.length)toast("Recovered unsaved changes: "+recoveredPaths.join(", "),5000);
    await refreshFiles();
  } catch(error){toast(error.message,4000);}
}
function validRelativePath(path) {
  const parts=path.split("/");
  return parts.length<=8&&parts.every(part=>/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(part)&&part!=="."&&part!=="..");
}
async function createFile() {
  const path=window.prompt("New file path (example: pages/about.html):","new-page.html");if(!path)return;
  if(!validRelativePath(path)){toast("Use a simple relative file path.");return;}
  const name=path.split("/").pop();let content="";
  if(name.endsWith(".html"))content="<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>New page</title></head><body><main><h1>New page</h1></main></body></html>\n";
  else if(name.endsWith(".css"))content="/* Project styles */\n";
  else if(name.endsWith(".js"))content="// Project script\n";
  try{await nativeRequest("create-file",{path,content});await refreshFiles();await openFile(path);}catch(error){toast(error.message,4000);}
}
async function createFolder() {
  const path=window.prompt("New folder path:","assets");if(!path)return;
  if(!validRelativePath(path)){toast("Use a simple relative folder path.");return;}
  try{await nativeRequest("create-folder",{path});await refreshFiles();toast("Folder created");}catch(error){toast(error.message,4000);}
}
async function importProject(){try{await flushSaves();await nativeRequest("import-project");await loadProjectFiles();toast("Project imported");}catch(error){toast(error.message,4000);}}
async function exportProject(){try{await flushSaves();await nativeRequest("export-project");}catch(error){toast(error.message,4000);}}
async function chooseFolder(){try{await flushSaves();await nativeRequest("choose-project-folder");await loadProjectFiles();toast("Project folder connected");}catch(error){toast(error.message,4000);}}
$("#open-protected-source").addEventListener("click",()=>{setPanel("code");selectSource("html");});
$("#new-file").addEventListener("click",createFile);$("#new-folder").addEventListener("click",createFolder);
$("#import-project").addEventListener("click",importProject);$("#import-html").addEventListener("click",async()=>{try{await flushSaves();await nativeRequest("import-html");await loadProjectFiles();toast("HTML imported");}catch(error){toast(error.message,4000);}});$("#export-project").addEventListener("click",exportProject);$("#choose-folder").addEventListener("click",chooseFolder);

async function refreshProjectName(){try{const result=await nativeRequest("list-projects");projectName=result.projectName||projectName;$("#project-name").textContent=projectName;}catch(error){toast(error.message,4000);}}
async function createProject() {
  const name=window.prompt("New project name:","My Website");if(!name)return;
  try{await flushSaves();const result=await nativeRequest("create-project",{name});projectName=result.projectName||name;$("#project-name").textContent=projectName;await nativeRequest("save-file",{path:"index.html",content:starterHtml,revision:1});await nativeRequest("create-file",{path:"style.css",content:starterCss});await loadProjectFiles();toast("Project created");}catch(error){toast(error.message,4000);}
}
async function renameProject() {
  const name=window.prompt("Rename project:",projectName);if(!name||name===projectName)return;
  try{await flushSaves();const result=await nativeRequest("rename-project",{name});projectName=result.projectName||name;$("#project-name").textContent=projectName;await refreshFiles();}catch(error){toast(error.message,4000);}
}
async function switchProject() {
  try {
    const result=await nativeRequest("list-projects");
    const names=(result.projects||[]).map(item=>typeof item==="string"?item:item.name);
    const name=window.prompt("Open project:\n"+names.join("\n"),projectName);
    if(!name||name===projectName||!names.includes(name))return;
    await flushSaves();
    await nativeRequest("open-project",{name});
    projectName=name;$("#project-name").textContent=projectName;
    await loadProjectFiles();toast("Project opened");
  } catch(error) { toast(error.message,4000); }
}
async function deleteProject() {
  if(!window.confirm("Delete another project? The active project cannot be deleted."))return;
  const name=window.prompt("Project name to delete:");if(!name)return;
  try{await flushSaves();await nativeRequest("delete-project",{name});toast("Project deleted");}catch(error){toast(error.message,4000);}
}
async function boot() {
  try {
    const info=await nativeRequest("storage-info");if(info.projectName){projectName=info.projectName;$("#project-name").textContent=projectName;}
    await loadProjectFiles();
    setDevice("mobile");
    selectSource("html");
    setPanel("add");
  } catch(error){$("#canvas-loading").hidden=true;toast("Workspace could not load: "+error.message,6000);setSaveState("error","Load failed");}
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")void flushSaves().catch(()=>{});});
window.addEventListener("pagehide",()=>{void flushSaves().catch(()=>{});});
window.addEventListener("beforeunload",()=>{for(const timer of saveTimers.values())clearTimeout(timer);});
boot();
