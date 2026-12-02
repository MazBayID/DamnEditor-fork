# DamnEditor — Open-Source Integration Strategy

## Decision

DamnEditor will be developed primarily by integrating and adapting proven open-source projects instead of reimplementing mature editor features from scratch.

**Working principle: reuse proven solutions; modify only where Android integration, product cohesion, source fidelity, or security requires it.**

This is an implementation strategy, not permission to combine projects without testing. Each upstream component must pass a focused compatibility and license review before it becomes part of the application.

## Target composition

| DamnEditor capability | Primary candidate | Reuse strategy | Current status |
| --- | --- | --- | --- |
| Android application shell, SAF, project storage, native lifecycle | Existing DamnEditor Android host | Retain and improve; do not replace without evidence | Existing baseline |
| Visual HTML page builder | VvvebJs or GrapesJS | Compare isolated WebView spikes; select one visual engine rather than combining two competing canvases | Not selected |
| Existing GrapesJS experiment | GrapesJS 0.23.9 | Keep isolated until Android, import/export, and source-fidelity gates pass | Spike exists |
| HTML/CSS/JS source editing | Existing CodeMirror 6 workspace | Retain initially; connect to the chosen visual engine through a synchronization adapter | Existing baseline |
| Project/file explorer, tabs, search, themes | Existing DamnEditor implementation; inspect Acode patterns as reference | Reuse existing working code first; selectively adapt proven patterns | Audit required |
| Visual/source synchronization | Engine APIs plus a DamnEditor preservation/synchronization layer | Reuse engine parsing and component APIs, but keep DamnEditor's source-preservation contract | Not implemented |
| Visual editing workflow reference | Amagon HTML Editor | Study its workflow and synchronization ideas; code reuse is conditional on GPL-3.0 compliance | Reference only |

## Candidate assessment

### VvvebJs

- Upstream: https://github.com/givanz/VvvebJs
- License declared by upstream: Apache-2.0.
- Vanilla JavaScript page-builder with blocks/components, drag-and-drop, component hierarchy, file/page management, code editor integration, and HTML/ZIP export.
- Attractive because it is a relatively self-contained visual builder and may be easier to embed into the current WebView workspace.
- Risks to validate: touch interactions, iframe/canvas behavior, project integration, dependency and asset inventory, and HTML/CSS round-trip fidelity.
- Next action: create an isolated Android WebView spike using a pinned upstream revision; do not replace the current workspace yet.

### GrapesJS

- Upstream: https://github.com/GrapesJS/grapesjs
- License declared by upstream core: BSD 3-Clause.
- A mature visual-builder framework with component models, canvas, style management, parser, and export APIs.
- DamnEditor already has an isolated GrapesJS 0.23.9 WebView spike.
- Risks to validate: mobile touch usability, source normalization, preservation of unsupported markup/CSS, multi-file projects, runtime isolation, and resource use.
- Next action: retain the existing spike and compare it against VvvebJs using identical test projects.

### Amagon HTML Editor

- Upstream: https://github.com/Shin-Aska/amagon-html-editor
- Upstream repository declares GPL-3.0.
- Useful reference for a desktop visual editor with bidirectional visual/source workflow, multi-page projects, reusable blocks, and export.
- Its GPL-3.0 terms require a deliberate distribution decision before copying or adapting code into DamnEditor. Do not copy Amagon source into the app unless the project is prepared to satisfy the applicable GPL obligations or obtains a separate compatible license.
- Next action: use as a behavioral and architectural reference only during the initial evaluation.

## Integration rules

1. Prefer a complete, maintained upstream feature over a fresh local implementation when it meets requirements.
2. Pin exact versions or commits. Never depend on an unpinned CDN at runtime.
3. Keep upstream code in a clearly identifiable vendor boundary where practical.
4. Preserve upstream license files, copyright notices, and required attribution.
5. Audit direct dependencies, transitive dependencies, fonts, icons, themes, and bundled assets independently.
6. Do not merge two visual engines into one canvas. Compare them and choose one.
7. Keep the existing Android host and project storage until a replacement proves safer and more capable.
8. Keep CodeMirror as the initial source editor unless the chosen upstream project provides a clearly superior, compatible source editor.
9. Keep DamnEditor's synchronization and source-preservation layer independent from the selected visual engine.
10. Every upstream upgrade must rerun build, import/export, device, security, and license checks.

## Non-negotiable source safety

- Never overwrite the user's original source merely because an engine cannot parse it.
- Keep HTML, CSS, JavaScript, external resources, comments, custom attributes, and unsupported constructs intact unless the user explicitly chooses a destructive conversion.
- Reject or quarantine unsafe/unrecognized input without losing the original buffer.
- Keep arbitrary JavaScript as source; do not pretend it can be represented as visual components.
- If safe two-way reconciliation is not possible, preserve source and limit visual editing to supported regions rather than silently normalizing the whole document.

## Comparative acceptance test

Run the same fixture projects through each visual-engine candidate:

1. Import a semantic HTML page with nested elements, classes, IDs, data attributes, ARIA attributes, comments, and custom elements.
2. Include inline CSS, an external stylesheet, media queries, CSS variables, pseudo-elements, and relative image/font paths.
3. Include an external JavaScript file, inline script, and event handlers.
4. Make a visual text, structure, and style edit.
5. Edit HTML and CSS manually through the source panel.
6. Export, reopen, and compare the resulting project against the original.
7. Verify JavaScript and unrelated assets remain unchanged.
8. Repeat on a physical Android phone in portrait and landscape.
9. Measure APK size delta, cold start, time to interactive, memory, and touch interaction latency.

A candidate fails if it silently drops or rewrites unsupported source. A successful desktop demo or APK build alone is not sufficient.

## Delivery sequence

### Step 1 — Candidate comparison spikes
- Keep the current GrapesJS spike isolated.
- Add an isolated VvvebJs spike using a pinned local bundle.
- Use identical fixture projects and record results.

### Step 2 — Select one visual engine
- Compare touch behavior, fidelity, security, performance, maintenance, and license obligations.
- Record the decision and known limitations.
- Do not migrate the production workspace before this gate.

### Step 3 — Integrate the selected engine
- Add a thin adapter between the visual engine and DamnEditor's document/project services.
- Keep source editing in CodeMirror initially.
- Add source preservation and conflict protection before connecting real project writes.

### Step 4 — Gradual migration
- Connect one feature at a time: open sample, select, edit text, edit style, source synchronization, project save, then multi-file assets.
- Keep the legacy editor available until the new path passes acceptance tests.

## Current decision

No visual engine is selected for production. VvvebJs and GrapesJS are the two primary candidates for a direct Android WebView comparison. Amagon is a useful workflow reference, but its GPL-3.0 license makes source reuse a separate decision. Existing DamnEditor Android and CodeMirror code should be retained where it already solves a problem well.
