import { resolveProjectPath } from "./project-paths.mjs";

export function rewriteCssAssetUrls(cssText, cssPath, baseUrl) {
  const reverseMap = new Map();
  let output = "";
  let index = 0;

  while (index < cssText.length) {
    const quote = cssText[index];
    if (quote === "\"" || quote === "'") {
      const start = index++;
      while (index < cssText.length && cssText[index] !== quote) {
        if (cssText[index] === "\\") return { ok: false, reason: "Escaped CSS strings are preserved in source; visual conversion is paused." };
        index++;
      }
      if (index >= cssText.length) return { ok: false, reason: "An unterminated CSS string cannot be safely converted." };
      index++;
      output += cssText.slice(start, index);
      continue;
    }

    const match = cssText.slice(index).match(/^url\s*\(/i);
    const before = index > 0 ? cssText[index - 1] : "";
    if (!match || /[A-Za-z0-9_-]/.test(before)) {
      output += cssText[index++];
      continue;
    }

    const tokenStart = index;
    index += match[0].length;
    const argumentStart = index;
    let innerQuote = "";
    while (index < cssText.length) {
      const ch = cssText[index];
      if (ch === "\\") return { ok: false, reason: "Escaped CSS url() values are preserved in source; visual conversion is paused." };
      if (innerQuote) {
        if (ch === innerQuote) innerQuote = "";
      } else if (ch === "\"" || ch === "'") {
        innerQuote = ch;
      } else if (ch === "(") {
        return { ok: false, reason: "Nested CSS url() expressions are preserved in source; visual conversion is paused." };
      } else if (ch === ")") {
        break;
      }
      index++;
    }
    if (index >= cssText.length || innerQuote) return { ok: false, reason: "A malformed CSS url() value cannot be safely converted." };

    const tokenEnd = index + 1;
    const argument = cssText.slice(argumentStart, index).trim();
    let raw = argument;
    if (argument.startsWith("\"") || argument.startsWith("'")) {
      const q = argument[0];
      if (argument.length < 2 || argument[argument.length - 1] !== q) return { ok: false, reason: "A malformed quoted CSS url() value cannot be safely converted." };
      raw = argument.slice(1, -1);
    } else if (/[\s\"']/.test(argument)) {
      return { ok: false, reason: "Complex CSS url() syntax is preserved in source; visual conversion is paused." };
    }

    if (!raw || /^(?:https?:|data:|blob:|\/\/|#)/i.test(raw)) {
      output += cssText.slice(tokenStart, tokenEnd);
    } else {
      const projectPath = resolveProjectPath(cssPath, raw);
      if (!projectPath) return { ok: false, reason: "A CSS asset path is invalid or escapes the project. The original source is preserved." };
      let absolute;
      try {
        absolute = new URL(raw, baseUrl).href;
        if (new URL(absolute).origin !== new URL(baseUrl).origin) throw new Error("origin mismatch");
      } catch {
        return { ok: false, reason: "A CSS asset URL could not be resolved safely. The original source is preserved." };
      }
      const originalToken = cssText.slice(tokenStart, tokenEnd);
      reverseMap.set(absolute, originalToken);
      output += `url("${absolute}")`;
    }
    index = tokenEnd;
  }

  return { ok: true, css: output, reverseMap };
}

export function restoreCssAssetUrls(cssText, reverseMap) {
  if (!reverseMap || reverseMap.size === 0) return cssText;
  let output = "";
  let index = 0;
  while (index < cssText.length) {
    const quote = cssText[index];
    if (quote === "\"" || quote === "'") {
      const start = index++;
      while (index < cssText.length && cssText[index] !== quote) {
        if (cssText[index] === "\\") break;
        index++;
      }
      if (index < cssText.length) index++;
      output += cssText.slice(start, index);
      continue;
    }
    const match = cssText.slice(index).match(/^url\s*\(/i);
    const before = index > 0 ? cssText[index - 1] : "";
    if (!match || /[A-Za-z0-9_-]/.test(before)) {
      output += cssText[index++];
      continue;
    }
    const start = index;
    index += match[0].length;
    const argStart = index;
    let q = "";
    while (index < cssText.length) {
      const ch = cssText[index];
      if (q) { if (ch === q) q = ""; }
      else if (ch === "\"" || ch === "'") q = ch;
      else if (ch === ")") break;
      index++;
    }
    if (index >= cssText.length) { output += cssText.slice(start); break; }
    const end = index + 1;
    const argument = cssText.slice(argStart, index).trim();
    const value = argument.startsWith("\"") || argument.startsWith("'") ? argument.slice(1, -1) : argument;
    output += reverseMap.get(value) || cssText.slice(start, end);
    index = end;
  }
  return output;
}
