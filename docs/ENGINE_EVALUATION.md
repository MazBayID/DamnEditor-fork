# DamnEditor — Visual Engine Evaluation

**Current implementation candidate: GrapesJS 0.23.9.** This is a controlled engineering choice for the unified visual workspace, not a claim of lossless conversion for arbitrary websites.

## Why GrapesJS is the current canvas engine

GrapesJS provides a component model, canvas, block manager, layer manager, style manager, device manager and HTML/CSS export APIs. Those map closely to DamnEditor's visual-first workflow and allow the team to spend effort on the Android shell, source preservation and project integration rather than writing all drag/drop and selection behavior from scratch.

References:
- API: https://grapesjs.com/docs/api/
- Components: https://grapesjs.com/docs/modules/Components.html
- Pages: https://grapesjs.com/docs/modules/Pages.html
- Storage: https://grapesjs.com/docs/modules/Storage.html

## Critical limitation

GrapesJS recommends its project JSON as the persistence representation for its own editor project; HTML/CSS should not be treated as a complete substitute for its internal project state. DamnEditor has a different product requirement: real portable HTML/CSS/JS files are the deliverable. Therefore:

- Do not make GrapesJS project JSON the only user artifact.
- Do not assume importing and exporting arbitrary HTML/CSS is lossless.
- Keep original source files as the protected project source.
- Allow visual editing only for validated supported source.
- Preserve unsupported constructs and pause visual conversion rather than silently normalizing them.
- Keep JavaScript as source; do not execute it in the privileged editor WebView.

## Other candidates

| Candidate | Strength | Why not the current primary implementation |
| --- | --- | --- |
| VvvebJs 2.0.9 | Rich page-builder workflow and components | Separate spike duplicated the app flow; its server/demo assumptions and mobile behavior need validation. Not needed as a second product surface. |
| Custom document model | Maximum control over source fidelity and semantics | High cost for drag/drop, selection, style inspector, responsive editing and undo/redo. Keep as a preservation/synchronization layer, not the first interaction engine. |
| Puck | React component data editor | React-centric data model is not a direct fit for arbitrary HTML/CSS/JS projects. |

## Android runtime

The visual engine is bundled locally. No CDN is required for core editor operation. Android app content remains loaded through AndroidX WebViewAssetLoader using an HTTPS-style local origin, as recommended by Android documentation:
https://developer.android.com/develop/ui/views/layout/webapps/load-local-content

## Decision gate

GrapesJS remains the current implementation candidate until it passes:

1. Physical Android touch/keyboard tests.
2. Responsive layout and narrow-screen panel tests.
3. Source preservation and export round-trip fixtures.
4. Large-page performance and memory tests.
5. Dependency, font, icon and third-party asset license audit.

The VvvebJs and minimal Visual Lab pages are not separate user-facing destinations in the rebuilt application.
