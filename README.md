# DamnEditor

DamnEditor is a focused Android HTML editor built around one defining workflow: **edit, auto-save, and preview live in the same workspace**.

## Current rebuild status

The first clean application milestone establishes:
- One HTML document by default: `index.html`.
- One CodeMirror HTML editor.
- An always-visible preview that refreshes automatically while typing.
- Automatic saving to the app's private project directory, independent of preview rendering.
- A draggable divider (stacked on phones, side-by-side on wide landscape screens).
- The existing Android application ID and launcher icon.
- A searchable Indonesian learning dictionary for HTML, CSS, JavaScript, and CSS colors.
- Mobile coding shortcut toolbar for brackets, braces, quotes, punctuation, Find, Undo, and Redo.
- Preview viewport presets (Fit, Mobile, Tablet, Desktop) and manual refresh.
- Project explorer supports nested file/folder creation, file rename, and file deletion with save-before-rename protection.
- SAF-based project ZIP import/export and standalone HTML import through Android's system document picker. ZIP import validates archive paths and size/count limits; HTML import accepts .html/.htm files up to 2 MB. Both stage the new project before replacing the active internal project.
- A CSS color reference with 148 named colors, HEX/RGB/RGBA/HSL/HSLA output, opacity control, preview, and copy actions. Color values are not inserted into the editor; the separate HTML/CSS/JavaScript dictionary retains its example-insertion action. 
- An initial internal project file explorer: list existing project files, create root-level files, open HTML/CSS/JS documents, and keep recovery drafts per file. CodeMirror switches syntax mode by extension.
- Project-aware HTML preview: relative CSS, JavaScript, images, and other project resources are served from an isolated preview origin; standalone CSS/JS files have a basic demonstration preview.
- Preview console/runtime diagnostics are injected into project HTML responses and standalone preview wrappers. The native bridge remains restricted to the editor origin.

The current storage adapter is intentionally an internal prototype. Multi-project management, richer Android coding ergonomics, and comprehensive device testing remain later milestones. SAF ZIP import/export is implemented as a copy-in/copy-out workflow; direct editing of external document-provider folders is intentionally not enabled. The dictionary is a learning/reference feature and is not an autocomplete replacement.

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
