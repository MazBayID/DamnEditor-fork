# DamnEditor — Code Synchronization

## Goal

HTML, CSS, and JavaScript are editable by the user while the visual canvas remains the primary workspace. Both interfaces must operate on the same project state without silently destroying code.

This is one of the highest-risk parts of the rebuild and must be proven early with tests.

## Three kinds of state

1. **Project source:** the user's actual HTML, CSS, JavaScript, and asset files.
2. **Structured editing model:** the representation used for supported visual operations.
3. **Canvas rendering state:** the current rendered page plus editor-only selection and manipulation overlays.

The canvas DOM is not the authoritative project source. The source editor buffer is not an independent authoritative model. A synchronization coordinator manages changes between them.

## Visual-to-source flow

When a user changes an element visually:

1. Identify the selected element by stable model ID.
2. Apply the operation to the structured model.
3. Validate the resulting structure and styles.
4. Update the affected HTML/CSS source representation.
5. Render the updated model in the canvas.
6. Mark the project dirty and schedule a safe save.

A visual operation must not unexpectedly rewrite unrelated source regions.

## Source-to-visual flow

When a user edits HTML or CSS:

1. Keep the complete edited text buffer intact. Immediately activate canvas protection after the first HTML/CSS edit so visual changes cannot race pending source changes.
2. Run parsing and validation.
3. If parsing fails, retain the text and show diagnostics; do not replace it with stale generated source.
4. If parsing succeeds, attempt to reconcile the changed regions with the structured model.
5. Preserve unsupported or opaque constructs as source-preservation records.
6. Update the canvas only when the new state can be rendered safely.
7. Mark the project dirty and save according to the project's recovery policy.

A source edit should not be auto-formatted or normalized without an explicit user action or a documented safe rule.

## JavaScript treatment

JavaScript is not generally a visual component tree. It may dynamically create, remove, or mutate DOM nodes, attach event listeners, load data, or depend on browser APIs.

Therefore:

- Keep JavaScript as a first-class source file.
- Do not claim that arbitrary JavaScript can be edited through visual controls.
- Treat runtime-generated DOM as runtime output unless a deliberate import/convert action is provided.
- Clearly distinguish static editable components from dynamic runtime content.
- Preserve scripts and their references during visual edits and export.
- Run project scripts only in the isolated preview context, never with unrestricted native bridge access.

## Round-trip safety

The editor must test this property:

`parse(serialize(model))` should preserve the supported model semantics.

For arbitrary source, exact textual identity may not always be achievable after parsing and serialization. When exact preservation is not safe, the implementation must preserve untouched source regions or block destructive conversion.

Examples requiring explicit handling:

- Unknown HTML elements and custom elements.
- Custom data attributes and framework directives.
- HTML comments and conditional comments.
- Inline event attributes.
- Complex CSS selectors and at-rules.
- CSS custom properties and advanced layout declarations.
- Embedded SVG and MathML.
- Script-generated content.
- Server-side template syntax embedded in HTML.
- External stylesheets and scripts.
- Relative HTML `src` and `poster` resources resolve against a project-scoped preview origin. Simple relative CSS `url()` assets are temporarily rewritten to absolute project-preview URLs in the canvas and mapped back to their original CSS tokens before source save; external/data/blob/fragment URLs remain unchanged. Escaped, nested, malformed, or project-escaping CSS URLs remain source-only.
- Malformed or partially edited source.

## Conflict handling

A conflict occurs when both the source buffer and the visual model have changed since the last synchronized checkpoint.

The coordinator must:

- Track source/model revisions.
- Avoid overwriting a newer source buffer with stale generated output.
- Show an actionable conflict state when automatic reconciliation is unsafe.
- Preserve a recoverable copy of both sides.
- Let the user choose how to resolve the conflict.

Do not silently choose the visual model or the source buffer as the winner.

## Save and recovery

- Save source files, not only serialized canvas state.
- Persist unsaved buffers or recovery drafts before high-risk operations.
- Keep best-effort per-project local recovery drafts for HTML/CSS/JavaScript source changes before the debounce save, and clear each draft only after the matching content is committed.
- Restore differing recovery drafts when reopening a project or supported source file, then retry writing them to project storage.
- Keep recovery independent of canvas rendering success.
- Route toolbar undo/redo to the focused editor: GrapesJS canvas history when the canvas is active, and the active CodeMirror buffer history when source editing is active. Keep each editor's history isolated until a safe cross-mode transaction model is available.
- Do not mark a project clean until required writes have succeeded.
- On storage failure, retain the in-memory edit and show the save failure.
- Export should use the latest committed source state, with unsaved buffers handled explicitly.

## Required synchronization tests

Before declaring two-way editing stable, test at least:

1. Visual text change updates HTML.
2. Visual style change updates CSS.
3. Manual HTML change updates the canvas.
4. Manual CSS change updates the canvas.
5. JavaScript file remains unchanged through unrelated visual edits.
6. Unknown HTML element survives an import/edit/export cycle.
7. Custom attributes survive a round trip.
8. CSS media queries survive a round trip.
9. Parse errors do not erase the source buffer.
10. Simultaneous source/model edits trigger conflict protection.
11. Undo/redo restores both model and source.
12. Save/reopen preserves the last synchronized state.
13. Exported project opens outside DamnEditor with its relative assets.
14. A failed storage write does not discard user changes.

## Release gate

Two-way editing is not considered complete because a text panel and a canvas both exist. It is complete only after the synchronization and preservation tests above pass.
