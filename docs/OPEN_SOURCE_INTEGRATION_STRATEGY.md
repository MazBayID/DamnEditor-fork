# DamnEditor — Open-Source Integration Strategy

## Current direction

DamnEditor uses proven libraries where they solve a real product problem, but the application shell, source-preservation rules, project storage and visual-first workflow remain DamnEditor-owned.

| Capability | Current implementation |
| --- | --- |
| Android shell, SAF, storage, bridge | Existing DamnEditor Java host |
| Visual canvas and component interactions | GrapesJS 0.23.9 |
| HTML/CSS/JavaScript source editing | CodeMirror 6 |
| Build bundling | esbuild |
| Source preservation and synchronization | DamnEditor-owned validation/adapter layer |
| Project files and export | Ordinary HTML/CSS/JS files via native storage |

## Why GrapesJS

GrapesJS provides a component model, canvas, block manager, layer manager, style manager and device manager. These are useful foundations for a visual page editor. Its component/project model is not treated as a lossless representation of arbitrary HTML/CSS/JS source.

Official references:
- https://grapesjs.com/docs/api/
- https://grapesjs.com/docs/modules/Components.html
- https://grapesjs.com/docs/modules/Pages.html
- https://grapesjs.com/docs/modules/Storage.html

## Alternatives considered

- **VvvebJs 2.0.9:** its isolated spike helped evaluate another page-builder workflow, but it duplicated a second app destination and is no longer included in the unified workspace build.
- **Custom model:** remains useful for source-preservation metadata and synchronization, but implementing all canvas interactions from scratch would delay the product.
- **Acode:** reference for Android development-tool workflows, not a pixel-clone or source dependency.
- **Amagon:** workflow reference only; source reuse requires a separate GPL-3.0 distribution decision.

## Integration rules

1. Bundle all runtime libraries locally; no CDN requirement for core editor operation.
2. Pin exact versions and keep a lockfile.
3. Audit each dependency, plugin, icon, font and asset independently.
4. Keep source files as portable project artifacts.
5. Never treat engine project JSON as a substitute for real HTML/CSS/JS deliverables.
6. Do not silently rewrite source that the engine cannot safely represent.
7. Do not execute project JavaScript in the privileged editor WebView.
8. Keep native storage operations behind the restricted Android bridge.
9. Measure startup, memory and interaction latency even though APK size is not a constraint.

## Acceptance gates

- Physical Android touch and keyboard tests.
- HTML/CSS preservation fixtures and export comparison.
- Multi-file relative resource tests.
- Security review of imported markup and preview isolation.
- Dependency and license inventory.
- Large-page performance and memory tests.

A successful APK build is necessary but not sufficient for release.
