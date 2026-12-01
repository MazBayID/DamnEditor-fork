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
