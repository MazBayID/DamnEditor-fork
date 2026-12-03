# DamnEditor — Target Architecture

## Status

This describes the new visual-first implementation direction. The legacy code-editor-first workspace is being removed from the product flow.

## Core rule

**Project source is the protected deliverable; the visual model is an editing interface for the supported subset.** Neither the canvas DOM nor a generated source buffer may silently replace user-authored files.

## Layers

### Android host
- WebView lifecycle and secure local app content through AndroidX WebViewAssetLoader.
- SAF folder selection and persisted document permissions.
- Native project/file operations and ZIP/HTML import/export.
- Restricted WebMessageListener bridge with structured responses.
- No unrestricted filesystem access exposed to page scripts.

### Workspace shell
- Canvas-first layout and responsive device presets.
- Element/block library, layer navigator and contextual inspector.
- Companion CodeMirror HTML/CSS/JavaScript panels.
- Project/file panel, save state, undo/redo and diagnostics.
- Mobile bottom navigation and bottom-sheet panels; docked tools on wider screens.

### Visual engine
GrapesJS 0.23.9 is the current canvas implementation candidate. It provides the component model and interaction primitives, but it is not a lossless representation of arbitrary websites. Its project JSON is not the portable user deliverable.

### Source and project core
- Actual HTML/CSS/JS files remain the exportable project artifacts.
- CodeMirror edits the real source files.
- Visual edits serialize only validated supported HTML/CSS.
- Unsupported markup, scripts, comments, custom elements, or CSS constructs remain in source and pause visual conversion.
- JavaScript is source-only in the privileged editor WebView.
- Native storage validates paths and serializes file writes.

## Synchronization boundary

1. Visual changes update the supported component model.
2. The source serializer updates the project files only while the current source is in the validated subset.
3. Source edits remain in CodeMirror and autosave to the actual file.
4. Applying source to canvas runs validation first.
5. If conversion is unsafe, the source remains intact and the canvas enters a protected state.
6. Never overwrite the original source with a placeholder or stale canvas export.

This is a conservative first implementation. It does not yet provide full region-level preservation or arbitrary HTML/CSS round trips.

## Project layout

Projects remain ordinary web files:

```text
Website/
├── index.html
├── style.css
├── script.js
└── assets/
    ├── images/
    └── fonts/
```

No mandatory proprietary project format is required. Editor-specific metadata may be added only when optional and safely removable.

## Security

- Use WebViewAssetLoader for local app content; avoid file:// and universal file access.
- Keep the native bridge scoped to the trusted editor origin and main frame.
- Restrict top-level navigation in the privileged editor WebView to the exact HTTPS editor origin; block imported/remote pages from replacing the host document. Permit project-preview origins only as isolated subframe/resource content, never as the privileged top-level document.
- Do not execute imported project scripts inside the privileged editor WebView.
- Project preview, when implemented, must use a separate origin without native bridge access.
- Validate archive paths, document paths and imported content.
- Preserve scripts as source, not as editor runtime behavior.

## Current limitations

- Multi-file CSS/image/font resources are not yet resolved inside the GrapesJS canvas.
- Source synchronization is conservative and currently blocks unsupported constructs rather than preserving arbitrary opaque regions through visual edits.
- Basic per-project local recovery drafts restore unsaved HTML/CSS/JavaScript buffers after a restart. Cross-mode revision conflict resolution and physical Android gesture validation remain incomplete.
- Engine dependency and asset license inventory needs a final distribution audit.

## References

- Android local WebView content: https://developer.android.com/develop/ui/views/layout/webapps/load-local-content
- WebViewAssetLoader: https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader
- GrapesJS components: https://grapesjs.com/docs/modules/Components.html
- GrapesJS storage model: https://grapesjs.com/docs/modules/Storage.html
- CodeMirror: https://codemirror.net/
