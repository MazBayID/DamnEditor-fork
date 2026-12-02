# DamnEditor

DamnEditor is a focused Android HTML editor built around one defining workflow: **edit, auto-save, and preview live in the same workspace**.

## Current rebuild status

The first clean application milestone establishes:
- One HTML document by default: `index.html`.
- One CodeMirror HTML editor.
- An always-visible preview that refreshes automatically while typing.
- Automatic saving to the selected project directory, independent of preview rendering; internal private storage remains available as a fallback.
- A draggable divider (stacked on phones, side-by-side on wide landscape screens).
- The existing Android application ID and launcher icon.
- A searchable Indonesian learning dictionary for HTML, CSS, JavaScript, and CSS colors.
- Mobile coding shortcut toolbar for brackets, braces, quotes, punctuation, Find & Replace, Undo, Redo, and a manual autocomplete trigger. CodeMirror basic setup provides completion UI and keyboard support; HTML, CSS, and JavaScript language packages supply language-aware suggestions.
- Preview viewport presets (Fit, Mobile, Tablet, Desktop) and manual refresh.
- Project explorer uses an Acode-inspired nested file tree: folders are listed before files, folder contents render on first expansion, expanded folders stay open across refreshes, and indentation guides clarify nesting. File-type icons distinguish common web, code, image, document, archive, font, and media files; folder icons reflect expanded state. Search filters nested paths, hidden files can be toggled, and a per-entry action menu groups create-in-folder, rename, and delete actions. Active-file save protection remains in place.
- SAF-based project ZIP import/export and standalone HTML import through Android's system document picker. ZIP import validates archive paths and size/count limits; HTML import accepts .html/.htm files up to 2 MB. Both stage the new project before replacing the active project.
- A CSS color reference with 148 named colors, HEX/RGB/RGBA/HSL/HSLA output, opacity control, preview, and copy actions. Color values are not inserted into the editor; the separate HTML/CSS/JavaScript dictionary retains its example-insertion action. 
- An initial internal project file explorer: list existing project files, create root-level files, open HTML/CSS/JS documents, and keep recovery drafts per file. CodeMirror switches syntax mode by extension.
- Project-aware HTML preview: relative CSS, JavaScript, images, fonts, and other project resources are served from an origin scoped to both the selected storage root and project name. This keeps preview storage isolated between projects and different selected roots while retaining same-origin relative asset loading; standalone CSS/JS files have a basic demonstration preview.
- Shared project storage uses Android's Storage Access Framework. Select `DamnEditor` (the app creates `projects/`) or select an existing `DamnEditor/projects` folder. Each child folder in `projects/` is an independent project. The project manager can create, open/switch, rename, and delete projects; it keeps at least one project and never deletes the active project before switching to another. The active project name is persisted across app restarts. Existing internal project files are copied into a newly created/empty `first-project` folder once. Reads, autosaves, tree operations, preview resources, and ZIP/HTML transfer operate on the active project.
- Preview console/runtime diagnostics are injected into project HTML responses and standalone preview wrappers. The native bridge remains restricted to the editor origin.

The app keeps one project open at a time. Shared storage depends on the selected document provider supporting create, write, and rename operations. If a provider does not support safe rename-based saves, DamnEditor reports a save error rather than silently replacing the original file. Folder selection, URI persistence, and provider-specific rename behavior must still be verified on physical Android devices; CI cannot emulate those system-picker/provider interactions.

## Build

Requirements: JDK 17, Android SDK 36, Node.js 22, and npm.

```sh
npm install
npm run build
npm test
gradle --no-daemon :app:assembleDebug
```

The APK output is `app/build/outputs/apk/debug/app-debug.apk`.

## Dictionary references

The reference content follows the HTML element and CSS reference structure documented by [MDN HTML elements](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements) and [MDN CSS reference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference). CSS color syntax and the color picker behavior are based on [MDN CSS color values](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Colors/Color_values) and [MDN input type=color](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/color).

## Licensing

See [KNOW.md](KNOW.md) and [LICENSES/ACODE-MIT-LICENSE.txt](LICENSES/ACODE-MIT-LICENSE.txt). The current editor uses CodeMirror packages; their license notices and the complete dependency inventory must be included before distribution.
