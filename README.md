# DamnEditor

DamnEditor is an Android-first HTML, CSS, and JavaScript editor with a live preview and file-based project storage.

## Features

- CodeMirror 6 editors for HTML, CSS, and JavaScript, bundled locally.
- Syntax highlighting, indentation, editor commands, and autocomplete.
- Automatic live preview with a debounced update.
- Resizable editor and preview panels with portrait and landscape layouts.
- Storage Manager backed by Android Storage Access Framework (SAF).
- Real project folders named `project-01` through `project-99`.
- Each project stores editable source files separately:
  - `index.html`
  - `style.css`
  - `script.js`
  - Additional folders and files are preserved when a project is duplicated.
- Create, open, duplicate, move/rename, and delete project folders.
- Autosave source files to the selected shared-storage folder.
- Optional JSON backup export/import; JSON is not the primary project format.
- Dictionary for HTML, CSS, JavaScript, and CSS colors.
- Color picker with HEX, RGB, and HSL conversion, named-color swatches, copy, and insert-to-CSS.
- GitHub Actions debug APK build workflow.

## Storage setup

On first launch, open **Storage** and choose a folder named `DamnEditor` in shared storage. If it does not exist, create it from the Android folder picker. Android 11 and newer do not allow apps to select the storage volume root directly, so select the `DamnEditor` subfolder instead.

The resulting layout is:

```
DamnEditor/
├── project-01/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── project-02/
│   ├── index.html
│   ├── style.css
│   └── script.js
└── ...
```

On Android, this is commonly `/storage/emulated/0/DamnEditor/`; in Termux it is normally reachable through `~/storage/shared/DamnEditor/`.

DamnEditor remembers the selected folder permission using SAF. The user can inspect and edit project files with other file manager or code editor apps. If an older DamnEditor version has a localStorage project, the active project is copied into `project-01` when the first empty storage folder is selected.

## Android storage implementation

The native layer uses `ACTION_OPEN_DOCUMENT_TREE`, persisted URI permissions, `DocumentFile`, and an origin-restricted AndroidX WebKit message listener. It does not enable broad file access or expose a JavaScript interface. The preview remains sandboxed in an iframe.

## Toolchain

| Component | Version |
|---|---|
| Android Gradle Plugin | 9.3.0 |
| Gradle | 9.5.0 |
| JDK | 17 |
| Android SDK | API 36 |
| Build Tools | 36.0.0 |
| Minimum Android | API 26 |
| AndroidX WebKit | 1.18.0 |
| AndroidX DocumentFile | 1.0.1 |
| CodeMirror | 6 |

AGP built-in Kotlin support is used. CodeMirror is bundled with esbuild and npm during CI.

## Build

CI uses JDK 17, Android SDK 36, Node.js 22, and Gradle 9.5.0. It bundles CodeMirror and builds a debug APK artifact.

## License

No license has been specified. All rights reserved unless a license is added.
