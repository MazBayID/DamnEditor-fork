export function buildProjectTree(files) {
  const root = { path: "", name: "", type: "folder", children: [] };
  const nodes = new Map([["", root]]);
  const ordered = (Array.isArray(files) ? files : [])
    .filter(file => file && typeof file.path === "string" && file.path.length > 0)
    .slice()
    .sort((a, b) => {
      const depth = a.path.split("/").length - b.path.split("/").length;
      return depth || a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: "base" });
    });

  for (const file of ordered) {
    const path = file.path.replace(/^\/+|\/+$/g, "");
    if (!path) continue;
    const parts = path.split("/");
    let parent = root;
    let parentPath = "";

    for (let index = 0; index < parts.length - 1; index++) {
      parentPath = parentPath ? parentPath + "/" + parts[index] : parts[index];
      let folder = nodes.get(parentPath);
      if (!folder) {
        folder = {
          path: parentPath,
          name: parts[index],
          type: "folder",
          children: [],
          synthetic: true
        };
        nodes.set(parentPath, folder);
        parent.children.push(folder);
      }
      parent = folder;
    }

    const node = { ...file, path, children: [] };
    const existing = nodes.get(path);
    if (existing?.synthetic) {
      Object.assign(existing, node, { children: existing.children });
    } else {
      parent.children.push(node);
      nodes.set(path, node);
    }
  }

  const sortChildren = nodesToSort => {
    nodesToSort.sort((a, b) => {
      const aFolder = a.type === "folder";
      const bFolder = b.type === "folder";
      if (aFolder !== bFolder) return aFolder ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
    });
    for (const node of nodesToSort) sortChildren(node.children);
  };

  sortChildren(root.children);
  return root.children;
}

const FILE_ICON_TYPES = {
  html: ["</>", "html"], htm: ["</>", "html"],
  css: ["#", "css"], scss: ["#", "css"], sass: ["#", "css"], less: ["#", "css"],
  js: ["JS", "javascript"], mjs: ["JS", "javascript"], cjs: ["JS", "javascript"],
  jsx: ["JSX", "javascript"], ts: ["TS", "typescript"], tsx: ["TSX", "typescript"],
  json: ["{}", "json"], jsonc: ["{}", "json"], md: ["MD", "markdown"], mdx: ["MDX", "markdown"],
  xml: ["XML", "markup"], svg: ["SVG", "image"], png: ["IMG", "image"], jpg: ["IMG", "image"],
  jpeg: ["IMG", "image"], gif: ["IMG", "image"], webp: ["IMG", "image"], ico: ["IMG", "image"],
  py: ["PY", "python"], java: ["J", "java"], kt: ["K", "java"], cpp: ["C++", "code"],
  c: ["C", "code"], h: ["H", "code"], hpp: ["H++", "code"], rs: ["RS", "code"],
  go: ["GO", "code"], php: ["PHP", "code"], rb: ["RB", "code"], swift: ["SW", "code"],
  sh: ["$_", "terminal"], bash: ["$_", "terminal"], gradle: ["GR", "config"],
  yml: ["YML", "config"], yaml: ["YML", "config"], toml: ["TOML", "config"],
  ini: ["INI", "config"], env: ["ENV", "config"], properties: ["CFG", "config"],
  zip: ["ZIP", "archive"], rar: ["RAR", "archive"], "7z": ["7Z", "archive"],
  pdf: ["PDF", "document"], txt: ["TXT", "document"], log: ["LOG", "document"],
  ttf: ["Aa", "font"], otf: ["Aa", "font"], woff: ["Aa", "font"], woff2: ["Aa", "font"],
  mp3: ["♪", "media"], wav: ["♪", "media"], mp4: ["▶", "media"], webm: ["▶", "media"]
};

export function getProjectTreeIcon(node, expanded = false) {
  if (node?.type === "folder") {
    return { label: "", type: expanded ? "folder-open" : "folder" };
  }
  const name = String(node?.name || "");
  const extension = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  const [label, type] = FILE_ICON_TYPES[extension] || ["FILE", "file"];
  return { label, type };
}

export function filterProjectTree(nodes, query = "", showHidden = true) {
  const needle = String(query || "").trim().toLocaleLowerCase();
  const visit = node => {
    if (!showHidden && node.name.startsWith(".")) return null;
    if (node.type !== "folder") {
      const matches = !needle || node.name.toLocaleLowerCase().includes(needle) ||
        node.path.toLocaleLowerCase().includes(needle);
      return matches ? node : null;
    }

    const ownMatch = !needle || node.name.toLocaleLowerCase().includes(needle) ||
      node.path.toLocaleLowerCase().includes(needle);
    if (ownMatch) {
      const children = node.children.map(visit).filter(Boolean);
      return { ...node, children };
    }

    const children = node.children.map(visit).filter(Boolean);
    return children.length ? { ...node, children } : null;
  };
  return (Array.isArray(nodes) ? nodes : []).map(visit).filter(Boolean);
}


export function isActiveProjectFilePath(filePath, activePath) {
  const normalize = value => String(value || "")
    .replaceAll(String.fromCharCode(92), "/")
    .replace(/^\\/+|\\/+$/g, "");
  const normalizedFilePath = normalize(filePath);
  return normalizedFilePath.length > 0 && normalizedFilePath === normalize(activePath);
}
