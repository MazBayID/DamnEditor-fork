export function resolveProjectPath(fromFile, href) {
  const raw = (href || "").trim();
  const clean = raw.split(/[?#]/, 1)[0];
  if (!clean || /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(clean)) return null;

  let decoded;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    return null;
  }

  const parts = fromFile.replace(/\\/g, "/").split("/").slice(0, -1);
  for (const part of decoded.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) return null;
      parts.pop();
    } else {
      if (part.includes("\0")) return null;
      parts.push(part);
    }
  }
  return parts.join("/") || null;
}

export function relativeProjectPath(fromFile, toFile) {
  const from = fromFile.replace(/\\/g, "/").split("/").slice(0, -1);
  const to = toFile.replace(/\\/g, "/").split("/");
  while (from.length && to.length && from[0] === to[0]) {
    from.shift();
    to.shift();
  }
  return [...from.map(() => ".."), ...to].join("/") || "./";
}
