# DamnEditor — Visual Editor Specification

## Primary workspace

The visual canvas is the main editing surface and should receive the largest usable area by default.

The workspace should be organized around:

- **Canvas:** the selected page at a controllable viewport size.
- **Main toolbar:** project/page actions, undo/redo, preview/device sizing, and mode access.
- **Element library:** common page structures and elements that can be inserted.
- **Layers/navigator:** hierarchical view of the current page structure.
- **Properties inspector:** contextual settings for the current selection.
- **Source panel:** HTML, CSS, and JavaScript editing, available without leaving the project.

On a phone, secondary panels may open as drawers or bottom sheets. On a tablet or wide screen, panels can remain docked. The canvas remains visually dominant in both layouts.

## Canvas interaction

### Selection

- Tap an element to select it.
- Show a clear selection outline and handles without changing the exported page.
- Show the selected element's type and relevant actions.
- Provide a reliable way to select nested elements through the layers panel.
- Do not make ordinary page links or buttons navigate when the user is trying to select them in edit mode.

### Move and reorder

- Support touch drag with visible feedback.
- Distinguish moving an element from scrolling the canvas.
- Show insertion/reorder indicators when dragging within a parent.
- Respect layout context. Moving a child in normal flow must not silently convert it to absolute positioning.
- Provide an explicit advanced positioning control when absolute/fixed positioning is intended.

### Resize

- Show resize handles only for elements and layout modes where resizing is meaningful.
- Preserve aspect ratio when requested for images/media.
- Respect min/max dimensions and parent constraints.
- Expose width/height values in the inspector for precise editing.
- Avoid silently adding fixed dimensions to naturally responsive elements.

### Text editing

- Allow direct text editing for supported text components.
- Preserve nested inline markup and links where possible.
- Provide a clear exit action from text editing back to element selection.
- Do not treat arbitrary script-driven content as static text.

### Insert elements

- Offer a searchable element/block library.
- Include common semantic structures: section, container, heading, paragraph, link, button, image, list, navigation, and form controls.
- Insert elements into a clearly indicated parent/location.
- Keep generated markup semantic and accessible by default.
- Allow users to edit attributes such as alt text, href, labels, and form names.

## Properties inspector

Inspector controls should be contextual to the selected element and grouped into understandable categories:

- Content and text.
- HTML attributes and accessibility.
- Layout and positioning.
- Size and spacing.
- Typography.
- Color and background.
- Border, radius, and shadow.
- Responsive overrides.
- Advanced CSS and custom attributes.

Controls must explain when a property creates inline style, a reusable class, or a responsive rule. Avoid silently creating large amounts of inline CSS for every adjustment.

## Responsive viewports

Provide at least these conceptual viewport modes:

- Fit to available canvas.
- Phone.
- Tablet.
- Desktop.

The viewport control changes the canvas preview size; it must not overwrite the page's actual CSS breakpoints. Users should be able to inspect media-query behavior at different widths.

## Source panel

HTML, CSS, and JavaScript must remain available in a companion source workspace.

- Source panel is secondary in visual hierarchy, not hidden or read-only.
- Users can edit the project source directly.
- Switching between canvas and source must not lose unsaved edits.
- Diagnostics and synchronization status must be visible.
- When the current source contains unsupported constructs, explain the limitation and protect the original source.

## Undo and redo

Undo/redo must work across both editing modes. A visual operation and a source edit should become meaningful transactions rather than an unpredictable stream of keystrokes.

The history system should:

- Group continuous drag/resize gestures into one operation.
- Group text edits sensibly.
- Record source changes with recoverable checkpoints.
- Keep selection changes out of document history unless required.
- Restore the same page state and corresponding source state.

## Touch and accessibility

- Touch targets must be large enough for phone use.
- Provide non-drag alternatives for moving, ordering, and resizing where practical.
- Support keyboard navigation and hardware keyboards.
- Provide accessible names and states for controls.
- Do not rely on color alone to communicate selection, errors, or synchronization state.
- Keep focus predictable when opening and closing drawers or inspectors.

## Empty and error states

The app must clearly explain:

- No project is open.
- The current page has no elements.
- The selected element cannot be visually manipulated.
- The source has syntax errors.
- A source edit could not be reconciled.
- A save or export failed.
- A resource is missing or blocked.

Never silently discard a source edit to recover the canvas.
