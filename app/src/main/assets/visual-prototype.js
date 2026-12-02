(() => {
  "use strict";

  const allowedTags = new Set(["main", "section", "div", "h1", "h2", "h3", "p", "button", "a", "ul", "ol", "li"]);
  const allowedStyles = new Set(["color", "background-color", "width", "height", "padding", "margin", "text-align", "font-size", "font-weight", "border-radius"]);
  const canvas = document.querySelector("#canvas");
  const layers = document.querySelector("#layers-list");
  const source = document.querySelector("#source-code");
  const sourceMessage = document.querySelector("#source-message");
  const inspectorEmpty = document.querySelector("#inspector-empty");
  const inspectorFields = document.querySelector("#inspector-fields");
  const selectedType = document.querySelector("#selected-type");
  const syncStatus = document.querySelector("#sync-status");
  let nextId = 1;
  let selectedId = null;
  let model = createStarterModel();
  let isApplyingSource = false;

  function node(type, tag, text, children = [], styles = {}) {
    return { id: "node-" + nextId++, type, tag, text, children, styles };
  }

  function createStarterModel() {
    return [node("section", "section", "", [
      node("heading", "h1", "Build your page visually"),
      node("paragraph", "p", "Select this text, change its style, or add another element."),
      node("button", "button", "Explore the canvas", [], { "background-color": "#245da8", color: "#ffffff", padding: "10px 16px", "border-radius": "6px" })
    ], { padding: "22px", "background-color": "#f4f7fb", "border-radius": "10px" })];
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function findNode(id, items = model, parent = null) {
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      if (item.id === id) return { item, items, parent, index };
      const found = findNode(id, item.children, item);
      if (found) return found;
    }
    return null;
  }

  function renderNode(item) {
    const element = document.createElement(item.tag);
    element.dataset.nodeId = item.id;
    element.className = (item.type === "section" ? "proto-section " : "") + (item.type === "button" ? "proto-button" : "");
    for (const [property, value] of Object.entries(item.styles)) element.style.setProperty(property, value);
    if (item.id === selectedId) element.classList.add("selected-node");
    if (item.children.length) {
      if (item.text) element.append(document.createTextNode(item.text));
      for (const child of item.children) element.append(renderNode(child));
    } else {
      element.textContent = item.text;
      if (item.id === selectedId && ["heading", "paragraph", "button"].includes(item.type)) {
        element.addEventListener("dblclick", () => beginInlineEdit(element, item));
      }
    }
    return element;
  }

  function beginInlineEdit(element, item) {
    element.contentEditable = "true";
    element.focus();
    const finish = () => {
      element.contentEditable = "false";
      item.text = element.textContent || "";
      renderAll();
    };
    element.addEventListener("blur", finish, { once: true });
    element.addEventListener("keydown", event => {
      if (event.key === "Enter" && item.type !== "paragraph") { event.preventDefault(); element.blur(); }
      if (event.key === "Escape") { element.textContent = item.text; element.blur(); }
    });
  }

  function renderLayers(items = model, depth = 0) {
    for (const item of items) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "layer-item" + (item.id === selectedId ? " selected" : "");
      button.style.paddingLeft = (8 + depth * 12) + "px";
      const kind = document.createElement("span"); kind.className = "layer-kind"; kind.textContent = item.tag.toUpperCase();
      const name = document.createElement("span"); name.className = "layer-name"; name.textContent = item.text || item.type;
      button.append(kind, name);
      button.addEventListener("click", () => selectNode(item.id));
      layers.append(button);
      renderLayers(item.children, depth + 1);
    }
  }

  function renderAll(updateSource = true) {
    canvas.replaceChildren();
    for (const item of model) canvas.append(renderNode(item));
    layers.replaceChildren();
    renderLayers();
    document.querySelector("#layer-count").textContent = String(countNodes(model));
    renderInspector();
    if (updateSource && !isApplyingSource) source.value = exportHtml(model);
    syncStatus.textContent = "Prototype only · not saved";
  }

  function countNodes(items) { return items.reduce((sum, item) => sum + 1 + countNodes(item.children), 0); }

  function selectNode(id) { selectedId = id; renderAll(); }

  function renderInspector() {
    const found = selectedId ? findNode(selectedId) : null;
    inspectorEmpty.hidden = Boolean(found);
    inspectorFields.hidden = !found;
    selectedType.textContent = found ? found.item.type : "None";
    if (!found) return;
    const item = found.item;
    document.querySelector("#field-text").value = item.text;
    document.querySelector("#field-width").value = parseInt(item.styles.width, 10) || "";
    document.querySelector("#field-height").value = parseInt(item.styles.height, 10) || "";
    document.querySelector("#field-color").value = normalizeColor(item.styles.color || "#20242c");
    document.querySelector("#field-background").value = normalizeColor(item.styles["background-color"] || "#ffffff");
  }

  function normalizeColor(value) { return /^#[0-9a-f]{6}$/i.test(value) ? value : "#20242c"; }

  function isSafeStyleValue(property, value) {
    if (!value || value.length > 80 || /[{};]|url\s*\(|expression\s*\(|javascript:/i.test(value)) return false;
    if (property === "color" || property === "background-color") return /^#[0-9a-f]{3,8}$/i.test(value) || /^(?:white|black|red|blue|transparent)$/.test(value);
    if (property === "text-align") return /^(?:left|right|center|justify)$/.test(value);
    if (property === "font-weight") return /^(?:normal|bold|[1-9]00)$/.test(value);
    if (property === "width" || property === "height" || property === "padding" || property === "margin" || property === "font-size" || property === "border-radius") return /^[0-9.]+(?:px|%|em|rem)?(?:\s+[0-9.]+(?:px|%|em|rem)?){0,3}$/.test(value);
    return false;
  }

  function exportHtml(items) {
    const serialize = item => {
      const style = Object.entries(item.styles).map(([key, value]) => key + ":" + value).join(";");
      const styleAttribute = style ? " style=\"" + escapeHtml(style) + "\"" : "";
      const content = item.children.length ? escapeHtml(item.text) + item.children.map(serialize).join("") : escapeHtml(item.text);
      return "<" + item.tag + styleAttribute + ">" + content + "</" + item.tag + ">";
    };
    return "<main>\n" + items.map(serialize).join("\n") + "\n</main>";
  }

  function parseSource(html) {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    if (parsed.querySelector("parsererror,script,style,iframe,object,embed,svg,math,form,input,video,audio,template")) {
      throw new Error("This prototype rejects scripts, embedded content, forms, and unsupported document constructs.");
    }
    const convert = element => {
      const tag = element.tagName.toLowerCase();
      if (!allowedTags.has(tag)) throw new Error("Unsupported element: <" + tag + ">");
      const styles = {};
      for (const declaration of Array.from(element.style)) {
        const value = element.style.getPropertyValue(declaration).trim();
        if (!allowedStyles.has(declaration) || !isSafeStyleValue(declaration, value)) {
          throw new Error("Unsupported or unsafe CSS declaration: " + declaration);
        }
        styles[declaration] = value;
      }
      for (const attribute of Array.from(element.attributes)) {
        if (attribute.name !== "style") throw new Error("Unsupported attribute: " + attribute.name);
      }
      const type = tag === "h1" || tag === "h2" || tag === "h3" ? "heading" : tag === "p" ? "paragraph" : tag === "button" ? "button" : tag === "section" || tag === "main" || tag === "div" ? "section" : "element";
      const children = Array.from(element.children).map(convert);
      const text = Array.from(element.childNodes).filter(child => child.nodeType === Node.TEXT_NODE).map(child => child.textContent).join("").trim();
      return node(type, tag, text, children, styles);
    };
    let rootElements = Array.from(parsed.body.children);
    if (rootElements.length === 1 && rootElements[0].tagName.toLowerCase() === "main"
        && !rootElements[0].hasAttribute("style")
        && Array.from(rootElements[0].childNodes).every(child => child.nodeType === Node.ELEMENT_NODE || !child.textContent.trim())) {
      rootElements = Array.from(rootElements[0].children);
    }
    const roots = rootElements.map(convert);
    if (!roots.length) throw new Error("Add at least one supported element before applying source.");
    return roots;
  }

  function addElement(type) {
    const definitions = {
      section: ["section", "", { padding: "18px", "background-color": "#f4f7fb", "border-radius": "8px" }],
      heading: ["h2", "New heading", { "font-size": "24px", color: "#20242c" }],
      paragraph: ["p", "Write something here...", { color: "#424b57" }],
      button: ["button", "New button", { "background-color": "#245da8", color: "#ffffff", padding: "9px 14px", "border-radius": "6px" }]
    };
    const definition = definitions[type];
    if (!definition) return;
    const item = node(type, definition[0], definition[1], [], definition[2]);
    const selected = selectedId ? findNode(selectedId) : null;
    if (selected && selected.item.children) selected.item.children.push(item);
    else model.push(item);
    selectedId = item.id;
    renderAll();
  }

  function moveSelected(direction) {
    const found = selectedId ? findNode(selectedId) : null;
    if (!found) return;
    const next = found.index + direction;
    if (next < 0 || next >= found.items.length) return;
    [found.items[found.index], found.items[next]] = [found.items[next], found.items[found.index]];
    renderAll();
  }

  canvas.addEventListener("click", event => {
    const target = event.target.closest("[data-node-id]");
    if (target) selectNode(target.dataset.nodeId);
  });

  document.querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", () => addElement(button.dataset.add)));
  document.querySelector("#reset-page").addEventListener("click", () => { model = createStarterModel(); selectedId = null; renderAll(); });
  document.querySelector("#field-text").addEventListener("input", event => {
    const found = findNode(selectedId);
    if (!found) return;
    found.item.text = event.target.value;
    const canvasNode = canvas.querySelector('[data-node-id="' + selectedId + '"]');
    if (canvasNode) {
      const firstText = Array.from(canvasNode.childNodes).find(child => child.nodeType === Node.TEXT_NODE);
      if (firstText) firstText.textContent = found.item.text;
      else if (found.item.text) canvasNode.insertBefore(document.createTextNode(found.item.text), canvasNode.firstChild);
    }
    const layer = Array.from(layers.querySelectorAll(".layer-item")).find(item => item.classList.contains("selected"));
    const layerName = layer?.querySelector(".layer-name");
    if (layerName) layerName.textContent = found.item.text || found.item.type;
    source.value = exportHtml(model);
  });
  document.querySelector("#field-width").addEventListener("change", event => setStyle("width", event.target.value ? Math.max(40, Math.min(1200, Number(event.target.value))) + "px" : ""));
  document.querySelector("#field-height").addEventListener("change", event => setStyle("height", event.target.value ? Math.max(24, Math.min(900, Number(event.target.value))) + "px" : ""));
  document.querySelector("#field-color").addEventListener("input", event => setStyle("color", event.target.value));
  document.querySelector("#field-background").addEventListener("input", event => setStyle("background-color", event.target.value));
  function setStyle(property, value) { const found = findNode(selectedId); if (!found) return; if (value) found.item.styles[property] = value; else delete found.item.styles[property]; renderAll(); }
  document.querySelector("#move-up").addEventListener("click", () => moveSelected(-1));
  document.querySelector("#move-down").addEventListener("click", () => moveSelected(1));
  document.querySelector("#delete-node").addEventListener("click", () => {
    const found = findNode(selectedId); if (!found) return;
    found.items.splice(found.index, 1); selectedId = null; renderAll();
  });
  document.querySelector("#apply-source").addEventListener("click", () => {
    try {
      const nextModel = parseSource(source.value);
      model = nextModel; selectedId = null; isApplyingSource = true; renderAll(false); isApplyingSource = false;
      source.value = exportHtml(model); sourceMessage.textContent = "Source applied. Unsupported constructs were not accepted.";
    } catch (error) {
      isApplyingSource = false;
      sourceMessage.textContent = "Not applied: " + error.message + " Existing canvas content was kept.";
    }
  });

  renderAll();
})();