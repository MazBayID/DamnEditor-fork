# DamnEditor — Target Architecture

## Status

This document defines the target architecture for the rebuild. It is not a description of completed implementation.

The existing app is an Android Java host with a WebView-based JavaScript workspace. The existing CodeMirror editor and live-preview workflow are a legacy baseline to be evaluated and replaced or adapted in controlled stages.

## Architectural rule

**The document model is the shared editing state. Neither the canvas DOM nor the text editor buffer may become an independent source of truth.**

The visual canvas and source panels are two interfaces over one project document. A synchronization service coordinates changes between them.

## Logical layers

### 1. Android host

Responsibilities:

- Activity and WebView lifecycle.
- System document picker and Storage Access Framework access.
- Project file read/write operations.
- Safe resource loading for local project assets.
- App-level navigation, permissions, and lifecycle integration.
- A narrowly scoped JavaScript bridge for explicitly authorized native operations.

The host must not expose unrestricted filesystem access to page content.

### 2. Editor workspace

Responsibilities:

- Main workspace layout and responsive panel behavior.
- Visual canvas and selection overlays.
- Element/block library and hierarchy navigator.
- Contextual properties and style controls.
- HTML, CSS, and JavaScript source panels.
- Command handling, keyboard shortcuts, undo/redo, and status feedback.

The canvas must be the primary workspace in the default editing layout.

### 3. Document and project core

Responsibilities:

- Project manifest and page/file relationships.
- Structured document model for supported visual elements.
- Stable component identifiers during editing.
- HTML/CSS parsing and serialization.
- Asset and resource references.
- Undo/redo transaction history.
- Dirty state, save coordination, and recovery.

The model must represent both editable structure and source constructs that cannot safely be normalized.

### 4. Synchronization coordinator

Responsibilities:

- Accept visual operations and apply them to the document model.
- Serialize model changes into the relevant source files.
- Parse source edits and reconcile them with the model.
- Validate changes before committing them.
- Detect conflicts and prevent destructive updates.
- Debounce expensive rendering and source serialization without losing edits.

### 5. Canvas renderer

Responsibilities:

- Render the current document in an isolated page surface.
- Map rendered elements to stable document/component identifiers.
- Support selection, hover, drag, resize, and inline text-edit interactions.
- Display editor-only overlays outside exported page content.
- Support viewport presets and responsive inspection.

The renderer must not inject editor selection controls or bridge objects into exported HTML.

### 6. Source editors

Responsibilities:

- Provide direct HTML, CSS, and JavaScript editing.
- Show the actual project source, not an unrelated generated sample.
- Report syntax/parse diagnostics.
- Apply source changes through the synchronization coordinator.
- Preserve source text when a safe model conversion is not possible.

## Conceptual data flow

```text
                 Visual canvas
                 /           \
          visual operation   selection/read
               /                 \
              v                   v
         Synchronization <---- Document model ----> Source panels
              |                    ^                    |
              |                    |                    |
              v                    |               source edit
       HTML/CSS serializer         |                    |
              |                    +--- parse/validate -+
              v
        Project files
              |
              v
        Android storage
```

This diagram is conceptual. Exact libraries and module boundaries remain subject to a technical spike and implementation review.

## Document model and source of truth

The document model should contain:

- Page metadata and document settings.
- A tree of supported elements/components.
- Attributes, text, and child ordering.
- Style declarations and selector relationships.
- References to external stylesheets, scripts, images, and fonts.
- Stable IDs used by editor selection and history.
- Source-preservation records for unsupported or opaque constructs.

Do not assume every CSS selector or JavaScript behavior can be represented as a visual component property. Preserve original source for constructs that remain outside the visual editor's supported subset.

## Engine evaluation

GrapesJS is a candidate for the visual editing engine because its documented design includes a canvas, component models, component selection, style management, and HTML/CSS output. Its documentation describes the component model as the source for final code and the rendered view as a separate representation.

However, DamnEditor must evaluate the candidate against these requirements before adopting it:

1. Android WebView compatibility and touch behavior.
2. Bundle size, startup time, memory use, and performance on low/mid-range devices.
3. Import and export fidelity for real multi-file projects.
4. Round-trip safety for manually edited HTML and CSS.
5. JavaScript file handling and preservation.
6. Accessibility, localization, and ability to build a custom Acode-inspired shell.
7. License compatibility and complete dependency notices.

GrapesJS core repository currently declares BSD 3-Clause, not MIT. Its license and the licenses of any preset/plugin/dependency must be reviewed individually. Do not assume every GrapesJS ecosystem package shares the core license.

No engine is selected by this document. A small prototype and compatibility report must precede adoption.

## Project file model

A project should remain a normal web project, for example:

```text
MyWebsite/
├── index.html
├── pages/
│   └── about.html
├── css/
│   └── style.css
├── js/
│   └── app.js
└── assets/
    ├── images/
    └── fonts/
```

The exact project manifest format is still to be designed. Avoid adding mandatory proprietary files to projects that can be represented with standard web files. Any editor metadata must be optional, documented, and safe to remove without breaking the exported website.

## Security boundaries

- Keep WebView file access disabled unless a narrowly justified capability requires otherwise.
- Serve project resources through an origin-scoped resource loader.
- Do not grant untrusted project pages unrestricted access to Android bridge methods.
- Separate editor-origin UI from project preview content.
- Validate paths and archive entries during import/export.
- Treat imported HTML, CSS, JavaScript, SVG, and other assets as untrusted content.
- Do not expose secrets, arbitrary local files, or unrestricted native operations to project scripts.

## Performance and reliability

- Keep canvas interactions responsive during source serialization.
- Avoid rebuilding the entire document for every keystroke when incremental updates are possible.
- Use bounded history and predictable memory management.
- Save through the existing safe storage abstraction where possible.
- Keep recovery behavior independent from preview rendering.
- Measure startup, memory, canvas interaction latency, and large-page behavior on physical Android devices.

## Architecture decisions still open

- Visual engine selection.
- Model schema and stable ID strategy.
- CSS parsing and selector ownership model.
- Source editing strategy for unsupported constructs.
- Multi-page project metadata.
- JavaScript source editing and safe preview execution.
- Undo/redo transaction boundaries.
- Whether the first visual prototype uses a constrained supported subset or broad HTML import.
