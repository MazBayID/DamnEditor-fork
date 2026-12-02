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
