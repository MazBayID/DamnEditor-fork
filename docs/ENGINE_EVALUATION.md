# DamnEditor — Visual Engine Evaluation (Initial Spike)

**Status:** Phase 1 in progress. No production engine selected.

## Decision context

DamnEditor must edit ordinary HTML/CSS/JavaScript projects. The visual model and source editor must share one authoritative document state, and unsupported source must not be silently removed. The Android Java/WebView host and existing project storage remain in place during evaluation.

## Candidate comparison

| Candidate | Strengths | Risks for DamnEditor | Initial assessment |
| --- | --- | --- | --- |
| GrapesJS 0.23.9 | Purpose-built HTML-like visual builder; component model is documented as the source of truth; canvas view is separate; HTML/CSS parser and export APIs; extensible UI | Import normalization may alter source; arbitrary CSS/JS and multi-file projects need explicit preservation strategy; mobile WebView/touch and resource use still need device tests; BSD-3-Clause notices required | Strongest candidate for a controlled Android WebView spike, not yet approved for production |
| Puck | MIT license; modular drag-and-drop editor; configurable fields and nested React components | Designed for React component data and rendering; its page data model is not a direct representation of arbitrary HTML/CSS/JS projects; adopting it would introduce a React-centric architecture | Not a good fit for the current plain-web-project requirement |
| Custom document model | Complete control over HTML/CSS/JS fidelity, unsupported-source preservation, Android UI, and exported output | High implementation cost: parser, serializer, CSS model, selection mapping, history, responsive editing, and touch interactions all become DamnEditor's responsibility | Keep as fallback/reference architecture; prototype only the minimum interaction contract before committing to a full custom engine |

## Evidence reviewed

- GrapesJS describes itself as a framework for visual builders of HTML-like structures: https://grapesjs.com/docs/.
- GrapesJS documents the Component Model as the source of truth for final code, while Component Views render the canvas: https://grapesjs.com/docs/modules/Components.html.
- GrapesJS exposes HTML/CSS export APIs and parser APIs; the parser supports configuration for scripts and unsafe attributes, which must be handled deliberately: https://grapesjs.com/docs/api/editor.html and https://grapesjs.com/docs/api/parser.html.
- Current npm release observed during evaluation: GrapesJS 0.23.9; package metadata declares BSD-3-Clause: https://www.npmjs.com/package/grapesjs.
- A separate GrapesJS touch plugin exists, but its presence is not proof of reliable Android WebView behavior: https://github.com/GrapesJS/touch.
- Puck describes itself as a React visual editor and documents a React-component configuration/data workflow; its core is MIT: https://puckeditor.com/docs/editor/overview and https://github.com/puckeditor/puck.

## GrapesJS comparison spike

A separate WebView page is available from Visual Lab. It bundles GrapesJS 0.23.9 locally, disables GrapesJS storage, and provides a small HTML/CSS import/export surface. The production editor entry point and native storage bridge are not connected. The core package is BSD-3-Clause; its required notice is included in Android assets. The separate legacy touch plugin is not bundled because Android WebView behavior has not been validated.

The spike rejects script tags, embedded frames/objects, inline event handlers, and `javascript:` URLs before applying HTML. JavaScript import, execution, and synchronization are out of scope. Parser configuration also disables scripts and unsafe attributes. This reduces immediate risk but does not establish lossless round-trip behavior or a production-safe sanitizer.

Manual Android, source-fidelity, and performance checks are specified in `GRAPESJS_SPIKE.md`. Physical-device tests and representative project round-trip tests remain mandatory.

## Implemented prototype scope

An isolated visual-prototype.html page is bundled as an Android WebView asset and can be opened from the legacy editor using **Visual Lab**. It does not use the native storage bridge and does not modify real project files.

The first spike implements:

- A small nested document model with stable in-session element IDs.
- Canvas rendering and tap-to-select.
- A nested Layers list and selection synchronization.
- Insertion of sections, headings, paragraphs, and buttons.
- Inline text editing and a basic properties inspector.
- Width/height controls, color/background controls, reordering, and deletion.
- Model-to-HTML serialization and an experimental HTML-to-model apply path.
- Explicit element/style allowlists. Unsupported tags, attributes, and unsafe CSS are rejected; a rejected source update leaves the current model untouched.
- Responsive panel layout for narrow screens.

## Known limitations (intentional)

- This is a technical spike, not the production editor and not a replacement for the existing workspace.
- No real project files are read or written.
- No JavaScript is imported or executed by the source parser.
- The HTML parser only accepts a small tag/style subset. It does not yet preserve classes, IDs, links, external CSS, comments, scripts, custom elements, or arbitrary attributes.
- Reordering uses explicit Move Up/Move Down controls; touch drag/drop has not been validated.
- Resize is currently inspector-driven rather than drag-handle based.
- Physical-device testing, WebView memory/startup measurements, and large-document tests remain pending.

## Next evaluation gates

1. Run the prototype on an actual Android WebView and verify tap targets, keyboard behavior, scrolling, and lifecycle behavior.
2. Add touch drag/reorder and drag-handle resize experiments, or record why the interaction is unreliable.
3. Build a separate GrapesJS spike using a pinned release and compare the same interaction checklist. (Implemented as an isolated bundle; physical-device comparison remains open.)
4. Test HTML/CSS import-export round trips with representative real-world pages, including unsupported syntax and external files.
5. Measure APK asset/bundle growth, cold-start cost, interaction latency, and memory on a low/mid-range Android device.
6. Review the exact core, plugin, and transitive dependency licenses before any engine is adopted.

## Additional ready-made project candidates

### VvvebJs

- Upstream repository: https://github.com/givanz/VvvebJs
- Declared license: Apache-2.0.
- Provides a vanilla-JavaScript drag-and-drop page builder with reusable blocks/components, hierarchy navigation, page/file management, code-editor integration, and HTML/ZIP export.
- Its relatively self-contained browser implementation makes it a strong candidate for an isolated Android WebView comparison.
- Risks: touch interaction quality, iframe behavior, source normalization, external asset handling, dependency/submodule inventory, and compatibility with DamnEditor's project storage.
- It is not yet integrated or approved for production.

### Amagon HTML Editor

- Upstream repository: https://github.com/Shin-Aska/amagon-html-editor
- Declared license: GPL-3.0.
- Its visual/source workflow, multi-page project model, reusable blocks, and export behavior are useful references.
- Treat it as a workflow reference only until DamnEditor explicitly decides whether GPL-3.0 code reuse and the associated distribution obligations are acceptable.
- It is desktop-focused and is not evidence of Android WebView compatibility.

## Updated comparison direction

GrapesJS and VvvebJs are now the two primary candidates for a direct, isolated Android WebView comparison. They must use the same representative HTML/CSS/JS fixtures and the same touch, performance, security, and round-trip tests. Do not combine their visual canvases or select an engine based only on feature count.

**Current recommendation:** retain the existing GrapesJS spike and add a VvvebJs spike. Keep CodeMirror and the Android host as the working baseline. Select one visual engine only after comparative evidence is recorded and the source-preservation gate passes.