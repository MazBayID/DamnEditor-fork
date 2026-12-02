# DamnEditor

**DamnEditor is an Android visual web-page editor with direct source-code access.**

The page itself is the primary workspace. Users build and modify a website on a visual canvas—selecting elements, moving and resizing them, editing text, adjusting layout and styling—while HTML, CSS, and JavaScript remain available in companion source panels.

DamnEditor takes inspiration from Acode's Android development workflow and breadth of project tools, but it is a different product: **the visual canvas is the main editor; source code is both editable and an exportable project artifact.**

## Product direction

- Visual-first editing: select, insert, move, resize, arrange, and style page elements directly on the canvas.
- Two-way source workflow: HTML, CSS, and JavaScript can also be edited manually.
- Safe synchronization: visual changes update source; source changes are parsed and reflected on the canvas without silently discarding unsupported or unrecognized code.
- Real web output: projects remain ordinary web files and can be exported for use outside DamnEditor.
- Android-first experience: touch-friendly controls, project/file management, tabs, search, themes, and a responsive workspace.
- Independent identity: Acode is a workflow reference, not the product identity or a promise of source-level equivalence.

## Documentation

The rebuild's product and engineering decisions are maintained in `docs/`:

| Document | Purpose |
| --- | --- |
| [Product vision](docs/PRODUCT_VISION.md) | Product definition, users, principles, and non-goals |
| [Architecture](docs/ARCHITECTURE.md) | Target system design and source-of-truth rules |
| [Visual editor specification](docs/VISUAL_EDITOR_SPEC.md) | Canvas behavior, panels, interactions, and responsive UX |
| [Code synchronization](docs/CODE_SYNCHRONIZATION.md) | HTML/CSS/JS editing, parsing, conflict handling, and round-trip safety |
| [Rebuild roadmap](docs/ROADMAP.md) | Ordered milestones, acceptance criteria, and current status |
| [Engine evaluation](docs/ENGINE_EVALUATION.md) | Candidate comparison and Android WebView prototype findings |
| [Open-source integration strategy](docs/OPEN_SOURCE_INTEGRATION_STRATEGY.md) | Reuse strategy, candidate roles, integration gates, and source-safety rules |
| [Project notes](docs/README.md) | Repository-specific notes and build validation |
| [Source and license record](KNOW.md) | Upstream attribution, third-party licensing, and compliance checks |

## Current implementation baseline

The repository currently contains an Android Java host using WebView and AndroidX WebKit, plus a bundled JavaScript editor workspace. The existing workspace is based on CodeMirror and a conventional code-editor/live-preview flow. Existing project storage, Android document-picker integration, project import/export, and preview resource serving are useful foundations to audit and selectively retain.

That implementation is **the legacy baseline**, not the target product architecture. The rebuild roadmap explicitly separates documentation and architecture decisions from implementation work. Do not treat a planned feature as already implemented.

## Build the current baseline

Requirements: JDK 17, Android SDK 36, Node.js 22, and npm.

```sh
npm install
npm run build
npm test
gradle --no-daemon :app:assembleDebug
```

Debug APK output: `app/build/outputs/apk/debug/app-debug.apk`.

These commands validate/build the current baseline. They do not imply that the visual editor rebuild is complete.

## Reference projects

- [Acode](https://github.com/Acode-Foundation/Acode) — Android editor workflow, project management, extensibility, and source-editing reference. Acode is MIT-licensed; see [KNOW.md](KNOW.md).
- [GrapesJS](https://github.com/GrapesJS/grapesjs) — a candidate visual-editor framework whose component model, canvas, and code-generation concepts are relevant to evaluation. It is **not yet selected**. Its repository declares BSD 3-Clause; review the exact license and dependency tree before adoption.
- [VvvebJs](https://github.com/givanz/VvvebJs) — Apache-2.0 visual page-builder candidate for a separate Android WebView spike.
- [Amagon HTML Editor](https://github.com/Shin-Aska/amagon-html-editor) — GPL-3.0 desktop editor used as a workflow/synchronization reference; source reuse requires a separate license decision.
- [GrapesJS documentation](https://grapesjs.com/docs/) — technical reference for component models, canvas, and editor customization.

See [the open-source integration strategy](docs/OPEN_SOURCE_INTEGRATION_STRATEGY.md), architecture, and roadmap before changing the editor engine.
