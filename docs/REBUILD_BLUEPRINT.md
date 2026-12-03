# DamnEditor — Rebuild Blueprint

## Authoritative product concept

DamnEditor is a **visual-first Android web-page editor**, not a conventional code editor with a preview pane.

The canvas is the home screen and the primary workspace. Users manipulate the page itself: insert elements, select them, arrange hierarchy, edit text, adjust styles and inspect responsive layouts. HTML, CSS and JavaScript remain directly accessible through companion source panels.

## Non-negotiable rules

1. **Visual-first:** the main screen opens directly into the page canvas.
2. **One workspace:** element library, layers, inspector, source and project files are integrated; no separate demo pages or engine-selection menus.
3. **Portable output:** projects remain normal HTML/CSS/JS and asset files.
4. **Source preservation:** unknown tags, attributes, comments, advanced CSS, scripts, framework directives and external resources must never be silently dropped.
5. **Safe conversion:** if the current source cannot safely round-trip through the visual model, keep the source intact and pause visual conversion rather than overwriting it.
6. **JavaScript isolation:** JavaScript remains editable and exportable source. It is not executed in the privileged editor WebView.
7. **Android-first:** touch targets, mobile bottom navigation, responsive panels, keyboard behavior and SAF project operations are first-class requirements.
8. **Usability over APK size:** large bundled libraries are acceptable when they materially improve usability. Still measure load time, memory and responsiveness.

## Target workspace

- Canvas as the dominant center surface.
- Top toolbar for project/page identity, undo/redo and responsive device presets.
- Element library for semantic sections, containers, text, media and common components.
- Layer navigator for hierarchical selection and reordering.
- Contextual design inspector for layout, typography, appearance and attributes.
- HTML/CSS/JavaScript source panel inside the same app shell.
- Project file explorer with open/create/rename/delete/import/export operations.
- Save status and recovery that reflect actual storage results.

On phones, secondary tools appear as a bottom sheet opened from a persistent bottom navigation. On wide screens, the panel can dock beside the canvas.

## Architecture

- Android Java host: WebView lifecycle, secure local asset serving, SAF, project storage, ZIP import/export and a narrow typed message bridge.
- Visual engine: GrapesJS is the current primary implementation candidate for the canvas/component interaction layer. Its project model is not treated as a lossless representation of arbitrary web source.
- Source editor: CodeMirror 6 for HTML, CSS and JavaScript.
- Project source: actual files on disk/document provider remain the export artifact.
- Synchronization boundary: supported HTML/CSS may enter the visual model only after validation. Unsupported source remains in the source file and locks visual conversion until the user resolves the unsupported constructs.
- JavaScript: source-only in the editor context; execution, when implemented, belongs in a separately isolated project preview origin with no privileged bridge.
- Storage: native bridge validates paths, serializes file operations and uses the existing project storage implementation.

## Current implementation slice

The new workspace branch replaces the old main page and build entry. It provides:

- A single visual-first app shell.
- GrapesJS canvas with element blocks, layer navigator, style inspector and device presets.
- CodeMirror source tabs for HTML/CSS/JavaScript.
- Automatic source-file writes for canvas and source changes.
- Guardrails that pause visual conversion for unsupported markup/CSS rather than replacing original source.
- Native project/file operations through the existing bridge.

Not yet accepted as complete:

- Full HTML/CSS round-trip fidelity.
- Multi-file asset/resource resolution inside the canvas.
- Conflict-safe source/model revisions and crash recovery.
- Touch drag/resize behavior on physical Android devices.
- Full project switching, file context actions and accessibility audit.
- Dependency/license inventory for every bundled asset.

## Security and preservation

Use AndroidX WebViewAssetLoader for app-local content. Keep file access disabled and never expose unrestricted native filesystem methods to page scripts. Treat imported HTML, CSS, SVG, scripts and archives as untrusted. The editor canvas must not execute project JavaScript.

Do not write GrapesJS-generated HTML/CSS back to a project when the source contains constructs outside the validated visual subset. A protected source state is preferable to destructive conversion.

## References

- Android local content: https://developer.android.com/develop/ui/views/layout/webapps/load-local-content
- WebViewAssetLoader: https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader
- GrapesJS component model: https://grapesjs.com/docs/modules/Components.html
- GrapesJS project storage: https://grapesjs.com/docs/modules/Storage.html
- GrapesJS pages: https://grapesjs.com/docs/modules/Pages.html
- CodeMirror 6: https://codemirror.net/
