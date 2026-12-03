# DamnEditor — Rebuild Roadmap

Status is evidence-based. A successful APK build does not prove Android touch usability or source fidelity.

## Phase 0 — Product reset

**Status: Complete**

- [x] Confirm DamnEditor as a visual-first web-page editor.
- [x] Make canvas the default workspace and source panels companion tools.
- [x] Preserve package ID `com.damn.editor`, launcher icon and native storage foundation.
- [x] Define unsupported-source protection as a release requirement.
- [x] Decide APK size is not a rejection criterion; performance remains measured.

## Phase 1 — Unified visual workspace

**Status: In progress**

- [x] Replace legacy code-editor home screen with a unified visual-first shell.
- [x] Integrate GrapesJS canvas, element blocks, layers and design inspector.
- [x] Integrate CodeMirror HTML/CSS/JavaScript source panels.
- [x] Integrate existing native project/file storage bridge.
- [x] Add source-protection state for markup/CSS that cannot safely round-trip.
- [x] Remove standalone Visual Lab and engine-spike entry points from the build flow.
- [x] Validate bundle build and full Android APK CI.
- [ ] Validate project open/create/switch/import/export on device.
- [ ] Validate mobile touch selection, block insertion, drag/reorder, keyboard and viewport controls.
- [ ] Validate tablet/landscape panel behavior.

## Phase 2 — Reliable source/model synchronization

**Status: Planned**

- [ ] Define stable document IDs and source/model revisions.
- [ ] Preserve complete HTML document shell, comments, custom attributes and unsupported elements.
- [ ] Preserve CSS at-rules, selectors, variables, comments and external stylesheet relationships.
- [ ] Ensure canvas changes update only intended source regions.
- [x] Add per-project local recovery drafts for HTML/CSS/JavaScript source changes and restore them after restart.
- [x] Drain in-flight native saves and prevent navigation from hiding failed writes.
- [ ] Add cross-mode conflict detection and versioned recovery snapshots for visual/source revisions.
- [x] Immediately lock canvas interaction after pending HTML/CSS source edits to prevent uncommitted source/visual conflicts.
- [x] Route undo/redo to the focused canvas or CodeMirror source buffer, with independent history stacks and availability-aware toolbar controls. A unified cross-mode transaction history remains a future enhancement.
- [ ] Add automated round-trip fixtures covering real-world HTML/CSS.

## Phase 3 — Real multi-file visual editing

**Status: Planned**

- [x] Resolve simple relative HTML `src` and `poster` media paths in the visual canvas through a project-scoped WebViewAssetLoader origin; keep responsive `srcset` protected.
- [x] Resolve simple relative CSS `url()` assets against the CSS file directory with a reversible canvas-only URL transform; keep complex/escaped URL syntax source-only.
- [x] Load page-specific linked CSS and JavaScript when opening another HTML page.
- [ ] Support multiple pages without flattening the project.
- [ ] Add asset library and safe asset replacement.
- [ ] Ensure JS remains preserved and isolated from editor privileges.
- [ ] Make source panels switch to the correct project file and maintain independent buffers.

## Phase 4 — Complete Android product experience

**Status: Planned**

- [ ] Polish project manager and file explorer actions.
- [ ] Add file rename/delete and folder navigation/context menus.
- [ ] Improve source tabs, search and diagnostics.
- [ ] Add accessible labels, keyboard navigation and focus management.
- [ ] Validate small phones, tablets, landscape and software keyboard layouts.
- [ ] Review localization and settings only where they improve the core workflow.

## Phase 5 — Quality and release

**Status: Planned**

- [ ] Automated tests for parser, serializer, source guard, storage and synchronization.
- [ ] Physical-device performance and memory measurements.
- [ ] WebView origin, bridge, archive and imported-content security audit.
- [ ] Full dependency and bundled-asset license audit.
- [ ] Regression tests for existing project data.
- [ ] Release APK build and installation test.
- [ ] User guide and changelog.

## Working rules

- Do not restore the former code-editor-first home screen.
- Do not reintroduce separate engine demos as app destinations.
- Reuse legacy code only when it supports the new product architecture.
- Do not delete or overwrite user project contents during migration.
- Never claim unsupported source is visually editable until round-trip tests pass.
- Do not mark device behavior verified from CI alone.
