# DamnEditor — Rebuild Roadmap

## Status key

- `Planned`: documented, not implemented.
- `In progress`: implementation has started and is not yet accepted.
- `Verified`: acceptance criteria passed with recorded evidence.

Do not mark a milestone verified based only on a design document or a successful build.

## Phase 0 — Product and architecture reset

**Status: Verified (documentation baseline only)**

- [x] Define DamnEditor as a visual-first web-page editor.
- [x] Keep manual HTML/CSS/JavaScript editing in scope.
- [x] Define two-way synchronization as a core requirement.
- [x] Document Android host and existing implementation baseline.
- [x] Document security, storage, and source-preservation constraints.
- [x] Record Acode and visual-engine references with licensing caveats.

This phase does not mean the app has already been rebuilt.

## Phase 1 — Technical engine evaluation

**Status: In progress**

Tasks:

- [x] Compare candidate visual editor engines and a custom-model approach (initial desk research recorded in `ENGINE_EVALUATION.md`).
- [x] Define an open-source reuse and integration strategy in `OPEN_SOURCE_INTEGRATION_STRATEGY.md`.
- [x] Build a separate GrapesJS 0.23.9 WebView spike with local bundling, storage disabled, and a dedicated license notice.
- [ ] Add an isolated VvvebJs Android WebView spike and compare it with the existing GrapesJS spike.
- [x] Implement an isolated minimal canvas prototype as an Android WebView asset; physical-device validation remains pending.
- [ ] Test touch selection, nested components, drag/drop, resize, and text editing.
- [ ] Test HTML/CSS import and export fidelity.
- [ ] Test manually edited source round trips.
- [ ] Test JavaScript preservation and runtime isolation.
- [ ] Measure bundle size, startup time, memory, and interaction latency on Android.
- [ ] Review license of each candidate, preset, plugin, and transitive dependency.
- [ ] Write an evidence-based engine decision record.

**Acceptance:** a small Android prototype and comparison report demonstrate a feasible engine and document its limitations. Initial prototype, desk comparison, and isolated GrapesJS spike are in place; Android device tests and the VvvebJs comparison spike remain open. No full app migration before this gate.

## Phase 2 — Visual canvas foundation

**Status: Planned**

Tasks:

- [ ] Replace the preview-first workspace with a visual-first workspace shell.
- [ ] Render a page from a structured model.
- [ ] Implement stable element IDs and selection.
- [ ] Implement layer/hierarchy navigation.
- [ ] Implement insertion of a small semantic element set.
- [ ] Implement basic text editing.
- [ ] Implement basic move, reorder, and resize interactions.
- [ ] Implement contextual property inspector.
- [ ] Add responsive viewport presets.

**Acceptance:** a user can create and manipulate a simple static page on an Android phone and tablet without editing source.

## Phase 3 — HTML/CSS source synchronization

**Status: Planned**

Tasks:

- [ ] Define source/model revision tracking.
- [ ] Implement model-to-HTML/CSS serialization.
- [ ] Implement HTML/CSS parse and reconciliation.
- [ ] Add syntax and validation diagnostics.
- [ ] Preserve unsupported elements, attributes, selectors, and comments.
- [ ] Implement conflict handling and recovery checkpoints.
- [ ] Implement undo/redo across canvas and source operations.
- [ ] Pass the synchronization tests in CODE_SYNCHRONIZATION.md.

**Acceptance:** supported visual and source edits round-trip correctly, and unsupported source is protected from destructive rewriting.

## Phase 4 — Real project workflow

**Status: Planned**

Tasks:

- [ ] Integrate canvas documents with existing project/file storage.
- [ ] Support multi-file HTML/CSS/JS projects and relative assets.
- [ ] Add asset management for images and fonts.
- [ ] Preserve multi-page project structure.
- [ ] Verify safe save, reopen, recovery, and export.
- [ ] Verify Android Storage Access Framework behavior on physical devices.

**Acceptance:** projects can be opened, edited, saved, reopened, and exported without missing files or asset paths.

## Phase 5 — Acode-inspired application experience

**Status: Planned**

Tasks:

- [ ] Audit current project manager, explorer, tabs, search, settings, and themes.
- [ ] Retain and adapt useful existing functionality.
- [ ] Build an intuitive visual-first navigation structure.
- [ ] Polish phone/tablet layouts and hardware keyboard behavior.
- [ ] Add accessible controls and localization.
- [ ] Review plugin/extensibility boundaries if a plugin system is justified.

**Acceptance:** the application feels like a complete Android development tool while keeping visual editing as the primary workflow.

## Phase 6 — Quality, security, and release

**Status: Planned**

Tasks:

- [ ] Automated tests for document model, parser, serializer, synchronization, and storage.
- [ ] UI tests for touch selection and common visual editing workflows.
- [ ] Test large and complex pages on physical Android devices.
- [ ] Review WebView origins, bridge access, imported content, and archive handling.
- [ ] Audit dependency and asset licenses.
- [ ] Verify accessibility, performance, crash behavior, and data recovery.
- [ ] Build and validate release APKs.
- [ ] Update screenshots, user guide, changelog, and open-source notices.

**Acceptance:** release checklist passes with reproducible build and device-test evidence.

## Working rules

- Work in small, reviewable milestones.
- Do not combine a major architecture change with unrelated feature work.
- Keep the existing working app buildable during the transition where practical.
- Prefer a reversible prototype before deleting legacy editor code.
- Do not claim Acode feature parity without a documented feature-by-feature audit.
- Do not call a visual engine “selected” until Phase 1 is accepted.
- Update this roadmap when implementation status changes and link evidence to completed items.
