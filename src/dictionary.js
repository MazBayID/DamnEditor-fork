import { dictionaryEntries, namedColors } from "./dictionary-data.js";

const $ = (selector, root = document) => root.querySelector(selector);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16)
  };
}

function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r: h = ((g - b) / delta) % 6; break;
      case g: h = (b - r) / delta + 2; break;
      default: h = (r - g) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function colorFormats(hex, alpha = 1) {
  const rgb = hexToRgb(hex);
  const hsl = rgbToHsl(rgb);
  return {
    hex: hex.toLowerCase(),
    rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    rgba: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`,
    hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
    hsla: `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${alpha})`
  };
}

async function copyText(value) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch (_) {}
  const field = element("textarea");
  field.value = value;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.append(field);
  field.select();
  let copied = false;
  try { copied = document.execCommand("copy"); } catch (_) {}
  field.remove();
  return copied;
}

export function mountDictionary({ getEditor }) {
  const panel = $("#dictionary-panel");
  const toggle = $("#dictionary-toggle");
  const close = $("#dictionary-close");
  const search = $("#dictionary-search");
  const tabs = $("#dictionary-tabs");
  const list = $("#dictionary-list");
  const detail = $("#dictionary-detail");
  const colorTools = $("#dictionary-color-tools");
  const picker = $("#dictionary-color-picker");
  const formatSelect = $("#dictionary-color-format");
  const colorValue = $("#dictionary-color-value");
  const opacityRange = $("#dictionary-color-opacity");
  const opacityLabel = $("#dictionary-opacity-label");
  const getFormats = hex => colorFormats(hex, Number(opacityRange.value));
  const colorPreview = $("#dictionary-color-preview");
  const toast = $("#dictionary-toast");
  if (!panel || !toggle || !list || !detail) return;

  let category = "HTML";
  let selectedEntry = null;
  let selectedColor = "cornflowerblue";
  let customColor = false;
  let toastTimer = 0;

  function notify(message) {
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 1800);
  }

  function open() {
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    search.focus();
    render();
  }

  function shut() {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  }

  function insert(value) {
    const view = getEditor?.();
    if (!view || !value) {
      notify("Editor belum siap");
      return;
    }
    const position = view.state.selection.main.head;
    view.dispatch({
      changes: { from: position, insert: value },
      selection: { anchor: position + value.length },
      scrollIntoView: true
    });
    view.focus();
    notify("Kode disisipkan ke editor");
  }

  async function copy(value) {
    const ok = await copyText(value);
    notify(ok ? "Berhasil disalin" : "Gagal menyalin kode");
  }

  function actionButton(label, action, value, className = "") {
    const button = element("button", "dictionary-action " + className, label);
    button.type = "button";
    button.addEventListener("click", () => action(value));
    return button;
  }

  function renderEntryDetail(entry) {
    detail.replaceChildren();
    if (!entry) {
      detail.append(element("p", "dictionary-empty-detail", "Pilih item untuk melihat penjelasan dan contoh penggunaannya."));
      return;
    }
    detail.append(element("div", "dictionary-detail-category", entry.group || entry.category));
    detail.append(element("h3", "dictionary-detail-title", entry.name));
    detail.append(element("p", "dictionary-description", entry.description));
    const syntaxLabel = element("h4", "dictionary-section-label", "Sintaks");
    const syntax = element("pre", "dictionary-code");
    syntax.textContent = entry.syntax || "";
    detail.append(syntaxLabel, syntax);
    if (entry.example) {
      detail.append(element("h4", "dictionary-section-label", "Contoh"));
      const example = element("pre", "dictionary-code dictionary-example");
      example.textContent = entry.example;
      detail.append(example);
    }
    if (entry.alternatives?.length) {
      detail.append(element("h4", "dictionary-section-label", "Nilai / alternatif"));
      const alternatives = element("div", "dictionary-chips");
      for (const item of entry.alternatives) alternatives.append(element("span", "dictionary-chip", item));
      detail.append(alternatives);
    }
    const actions = element("div", "dictionary-detail-actions");
    actions.append(
      actionButton("Salin sintaks", copy, entry.syntax || entry.name),
      actionButton("Sisipkan contoh", insert, entry.insert || entry.example || entry.syntax, "primary")
    );
    detail.append(actions);
  }

  function renderColorDetail(name) {
    selectedColor = name;
    customColor = false;
    const hex = namedColors[name];
    picker.value = hex;
    const formats = getFormats(hex);
    const format = formatSelect.value;
    colorValue.value = formats[format];
    colorPreview.style.backgroundColor = formats.rgba;
    detail.replaceChildren();
    detail.append(element("div", "dictionary-detail-category", "CSS · Named color"));
    detail.append(element("h3", "dictionary-detail-title", name));
    detail.append(element("p", "dictionary-description", "Nama warna standar CSS yang dapat digunakan langsung sebagai nilai properti warna."));
    const swatch = element("div", "dictionary-large-swatch");
    swatch.style.backgroundColor = formats.rgba;
    swatch.append(element("span", "", hex.toUpperCase()));
    detail.append(swatch);
    detail.append(element("h4", "dictionary-section-label", "Representasi warna"));
    const values = element("div", "dictionary-color-values");
    for (const [key, value] of Object.entries(formats)) {
      const row = element("div", "dictionary-color-value");
      row.append(element("span", "", key.toUpperCase()), element("code", "", value));
      row.append(actionButton("Salin", copy, value));
      values.append(row);
    }
    detail.append(values);
    const selected = element("div", "dictionary-selected-format");
    selected.append(element("span", "", "Format untuk disisipkan"));
    const output = element("code", "", formats[format]);
    selected.append(output);
    selected.append(actionButton("Sisipkan", insert, formats[format], "primary"));
    detail.append(selected);
  }

  function renderColorTools() {
    colorTools.hidden = category !== "Colors";
    if (category !== "Colors") return;
    const formats = getFormats(picker.value);
    colorValue.value = formats[formatSelect.value];
    colorPreview.style.backgroundColor = getFormats(picker.value).rgba;
  }

  function renderList() {
    list.replaceChildren();
    const query = search.value.trim().toLowerCase();
    if (category === "Colors") {
      const matches = Object.entries(namedColors).filter(([name, hex]) =>
        !query || name.includes(query) || hex.toLowerCase().includes(query)
      );
      if (!matches.length) list.append(element("p", "dictionary-empty", "Warna tidak ditemukan."));
      for (const [name, hex] of matches) {
        const button = element("button", "dictionary-list-item dictionary-color-item" + (name === selectedColor ? " selected" : ""));
        button.type = "button";
        const swatch = element("span", "dictionary-color-dot");
        swatch.style.backgroundColor = hex;
        button.append(swatch, element("span", "dictionary-list-name", name), element("code", "dictionary-list-meta", hex));
        button.addEventListener("click", () => {
          selectedEntry = null;
          customColor = false;
          renderColorDetail(name);
          renderList();
          renderColorTools();
        });
        list.append(button);
      }
      return;
    }

    const matches = dictionaryEntries.filter(entry => entry.category === category &&
      [entry.name, entry.group, entry.description, entry.syntax, ...(entry.alternatives || [])]
        .join(" ").toLowerCase().includes(query)
    );
    let lastGroup = "";
    if (!matches.length) list.append(element("p", "dictionary-empty", "Tidak ada hasil yang cocok."));
    for (const entry of matches) {
      if (entry.group !== lastGroup) {
        list.append(element("div", "dictionary-group-label", entry.group));
        lastGroup = entry.group;
      }
      const button = element("button", "dictionary-list-item" + (selectedEntry === entry ? " selected" : ""));
      button.type = "button";
      button.append(element("span", "dictionary-list-name", entry.name));
      button.append(element("span", "dictionary-list-meta", entry.description));
      button.addEventListener("click", () => {
        selectedEntry = entry;
        renderEntryDetail(entry);
        renderList();
      });
      list.append(button);
    }
  }

  function render() {
    renderColorTools();
    if (category === "Colors") {
      if (customColor) {
        renderCustomColorDetail(picker.value);
      } else {
        const query = search.value.trim().toLowerCase();
        if (!query) {
          renderColorDetail(selectedColor);
        } else {
          const match = Object.entries(namedColors).find(([name, hex]) =>
            name.includes(query) || hex.toLowerCase().includes(query)
          );
          if (match) renderColorDetail(match[0]);
          else detail.replaceChildren(element("p", "dictionary-empty-detail", "Warna tidak ditemukan."));
        }
      }
      renderList();
    } else {
      const query = search.value.trim().toLowerCase();
      selectedEntry = dictionaryEntries.find(entry => entry.category === category &&
        [entry.name, entry.group, entry.description, entry.syntax, ...(entry.alternatives || [])]
          .join(" ").toLowerCase().includes(query)
      ) || null;
      renderList();
      renderEntryDetail(selectedEntry);
    }
  }

  toggle.addEventListener("click", () => panel.hidden ? open() : shut());
  close.addEventListener("click", shut);
  search.addEventListener("input", render);
  tabs.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    category = button.dataset.category;
    for (const tab of tabs.querySelectorAll("[data-category]")) {
      const active = tab === button;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    }
    search.value = "";
    render();
  });
  function renderCustomColorDetail(hex) {
    const formats = getFormats(hex);
    detail.replaceChildren(
      element("div", "dictionary-detail-category", "CSS · Custom color"),
      element("h3", "dictionary-detail-title", "Warna pilihan"),
      element("p", "dictionary-description", "Warna dari color picker. Pilih format untuk menyalin atau menyisipkan nilainya.")
    );
    const swatch = element("div", "dictionary-large-swatch");
    swatch.style.backgroundColor = getFormats(hex).rgba;
    swatch.append(element("span", "", hex.toUpperCase()));
    detail.append(swatch, element("h4", "dictionary-section-label", "Representasi warna"));
    const values = element("div", "dictionary-color-values");
    for (const [key, value] of Object.entries(formats)) {
      const row = element("div", "dictionary-color-value");
      row.append(element("span", "", key.toUpperCase()), element("code", "", value), actionButton("Salin", copy, value));
      values.append(row);
    }
    detail.append(values);
    const selected = element("div", "dictionary-selected-format");
    selected.append(element("span", "", "Format untuk disisipkan"), element("code", "", formats[formatSelect.value]));
    selected.append(actionButton("Sisipkan", insert, formats[formatSelect.value], "primary"));
    detail.append(selected);
  }

  opacityRange.addEventListener("input", () => {
    opacityLabel.textContent = Number(opacityRange.value).toFixed(2);
    colorValue.value = getFormats(picker.value)[formatSelect.value];
    colorPreview.style.backgroundColor = getFormats(picker.value).rgba;
    if (customColor) renderCustomColorDetail(picker.value);
    else renderColorDetail(selectedColor);
  });
  picker.addEventListener("input", () => {
    customColor = true;
    selectedColor = "custom";
    colorValue.value = getFormats(picker.value)[formatSelect.value];
    colorPreview.style.backgroundColor = getFormats(picker.value).rgba;
    renderCustomColorDetail(picker.value);
    renderList();
  });
  formatSelect.addEventListener("change", () => {
    const value = getFormats(picker.value)[formatSelect.value];
    colorValue.value = value;
    const selected = detail.querySelector(".dictionary-selected-format code");
    if (selected) selected.textContent = value;
    const insertButton = detail.querySelector(".dictionary-selected-format .dictionary-action.primary");
    if (insertButton) {
      insertButton.replaceWith(actionButton("Sisipkan", insert, value, "primary"));
    }
  });
  colorValue.addEventListener("click", () => colorValue.select());
  colorValue.addEventListener("keydown", event => {
    if (event.key === "Enter") copy(colorValue.value);
  });
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape") shut();
  });

  render();
}
