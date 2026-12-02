# DamnEditor — Product Vision

## One-sentence definition

DamnEditor is an Android application for editing web pages visually—like arranging and editing objects on a design canvas—while keeping the underlying HTML, CSS, and JavaScript directly accessible and editable.

## The product inversion

A conventional code editor such as Acode centers the source editor. Its preview shows the rendered result of the code.

DamnEditor reverses that relationship:

| Conventional code-editor workflow | DamnEditor workflow |
| --- | --- |
| Source editor is the primary workspace | Visual page canvas is the primary workspace |
| User edits markup and styles directly | User manipulates page elements directly |
| Preview displays the result | Canvas is the editing surface |
| Code is the main input | Code is both a secondary input and a primary output artifact |
| Visual changes are limited or indirect | Visual changes are first-class operations |

The distinction is fundamental. DamnEditor must not become a normal source editor with a larger preview.

## Product principles

### 1. Visual-first, not visual-only

The canvas receives the strongest emphasis in layout and interaction design. A user should be able to build a useful page without having to write markup.

The source panels remain available for users who need precision, custom behavior, advanced styling, or direct control.

### 2. Two-way editing

The same project can be changed through either interface:

- A canvas operation changes the document model and generated source.
- A source edit is parsed, validated, and reflected in the canvas.
- Both paths operate on the same project and must not create competing versions of the page.

### 3. Source code remains real

DamnEditor must produce normal, portable web project files—not screenshots, flattened images, proprietary page descriptions, or a hosted-only representation.

The output must remain understandable and usable in ordinary web development tools.

### 4. Protect user work

Unsupported HTML, CSS, JavaScript, custom attributes, comments, and external resources must not be silently removed because a visual tool cannot display or edit them.

If a source change cannot safely round-trip through the visual model, the app must preserve the original source and clearly explain which visual operations are limited.

### 5. Android-first interaction

The experience must work on phones and tablets:

- Large touch targets and clear selection handles.
- Gestures that do not conflict with page scrolling or text selection.
- Responsive panels and compact toolbars.
- Keyboard and hardware-keyboard support where available.
- Safe project storage through Android-supported document providers.

### 6. Familiar workflow, independent product

Acode is the reference for the breadth and familiarity of an Android coding environment: file/project management, tabs, search, settings, themes, and extensibility.

DamnEditor has its own information architecture, visual editing workflow, identity, and product priorities. “Acode-like” does not mean a pixel-perfect clone or a guarantee of identical internals.

## Primary user journey

1. Create a new website project or open an existing one.
2. Open a page and see its rendered structure on the canvas.
3. Select an element or insert a new one from the element/block library.
4. Move, resize, reorder, or edit the selected element.
5. Adjust typography, color, spacing, borders, layout, and responsive behavior in contextual controls.
6. Switch to HTML, CSS, or JavaScript when direct source editing is needed.
7. See valid source changes reflected in the canvas, with conflicts or unsupported constructs handled explicitly.
8. Save the project and export its ordinary web files.

## Core capability groups

### Visual page editing
- Element selection and hierarchy navigation.
- Insert, duplicate, delete, reorder, move, and resize.
- Inline text editing.
- Contextual style and attribute controls.
- Responsive viewport inspection.
- Undo and redo.

### Source editing
- HTML, CSS, and JavaScript panels.
- Syntax highlighting, search, and editor navigation.
- Direct source edits with parse/validation feedback.
- Clear distinction between generated and user-authored code where necessary.

### Project workflow
- Multiple projects and files.
- Tabs and file explorer.
- Images, fonts, stylesheets, scripts, and relative assets.
- Save/recovery behavior.
- Import/export and portable project structure.

### Android application shell
- Touch-first workspace.
- System file picker and storage permissions.
- Themes, settings, and accessibility.
- Safe WebView configuration and a restricted native bridge.

## Non-goals

- Reproducing Acode's source code or exact UI pixel-for-pixel.
- Making a screenshot editor that exports an image instead of web code.
- Requiring a cloud account or remote server for normal local editing.
- Silently converting arbitrary websites into a simplified proprietary format.
- Claiming full visual editability for every possible HTML/CSS/JavaScript construct.
- Treating the first prototype as proof that the complete product is finished.

## Product success criteria

A first meaningful release should demonstrate all of the following:

1. A user can create a simple multi-section page visually.
2. Selection, movement, resizing, text editing, and basic styling work on touch devices.
3. HTML and CSS source panels show the corresponding project source.
4. A valid manual HTML/CSS change updates the canvas.
5. A visual change updates the exported HTML/CSS.
6. Unsupported source is preserved or protected from destructive visual round-trips.
7. The project can be saved, reopened, and exported without losing its assets.
8. The resulting website works outside DamnEditor.
