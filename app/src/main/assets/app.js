const editors = {
  html: document.querySelector("#html-code"),
  css: document.querySelector("#css-code"),
  javascript: document.querySelector("#javascript-code")
};

const fileNames = {
  html: "index.html",
  css: "styles.css",
  javascript: "script.js"
};

let activeLanguage = "html";
let previewTimer;

function activeCode(language) {
  return editors[language].value;
}

function renderPreview() {
  const html = activeCode("html");
  const css = activeCode("css");
  const javascript = activeCode("javascript").replace(/<\/script/gi, "<\\/script");
  const documentSource = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head>
<body>${html}<script>${javascript}<\/script></body>
</html>`;

  document.querySelector("#preview").srcdoc = documentSource;
}

function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(renderPreview, 250);
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    activeLanguage = tab.dataset.language;
    Object.entries(editors).forEach(([language, editor]) => {
      editor.classList.toggle("hidden", language !== activeLanguage);
    });
    document.querySelectorAll(".tab").forEach((item) => {
      item.classList.toggle("active", item === tab);
    });
    document.querySelector("#file-label").textContent = fileNames[activeLanguage];
  });
});

Object.values(editors).forEach((editor) => {
  editor.addEventListener("input", schedulePreview);
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.setRangeText("  ", start, end, "end");
    }
  });
});

document.querySelector("#run-button").addEventListener("click", renderPreview);

const workspace = document.querySelector("#workspace");
const resizeHandle = document.querySelector("#resize-handle");
let dragStart = null;

resizeHandle.addEventListener("pointerdown", (event) => {
  dragStart = {
    x: event.clientX,
    y: event.clientY,
    rows: getComputedStyle(workspace).gridTemplateRows,
    columns: getComputedStyle(workspace).gridTemplateColumns
  };
  resizeHandle.setPointerCapture(event.pointerId);
});

resizeHandle.addEventListener("pointermove", (event) => {
  if (!dragStart) return;
  if (window.innerWidth >= 760) {
    const ratio = Math.max(0.25, Math.min(0.75, event.clientX / window.innerWidth));
    workspace.style.gridTemplateColumns = `${ratio * 100}% 7px ${(1 - ratio) * 100}%`;
  } else {
    const available = window.innerHeight - 61;
    const ratio = Math.max(0.25, Math.min(0.75, (event.clientY - 54) / available));
    workspace.style.gridTemplateRows = `${ratio * 100}% 7px ${(1 - ratio) * 100}%`;
  }
});

resizeHandle.addEventListener("pointerup", () => { dragStart = null; });
resizeHandle.addEventListener("pointercancel", () => { dragStart = null; });

renderPreview();
