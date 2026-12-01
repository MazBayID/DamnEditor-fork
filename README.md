# DamnEditor

DamnEditor is an Android-first web IDE for building HTML, CSS, and JavaScript projects. Its priority is a dependable editing workflow on phones, with SPCK-inspired project navigation rather than a desktop IDE squeezed onto a small screen.

## Core workflow

- One CodeMirror 6 editor instance, with HTML, CSS, and JavaScript language support switched through a language compartment.
- A single file-tab strip for the three starter files and any additional project files.
- Mobile and desktop workspaces keep the code editor and live WebView preview in one window, separated by a draggable divider.
- On phones the divider is horizontal; on wider screens it is vertical. The Preview control emphasizes the preview without opening another window.
- Live HTML preview with project-relative assets.
- SPCK-inspired Files sidebar with a nested tree, breadcrumb navigation, Locate, search, and per-file actions.
- Project manager backed by Android Storage Access Framework (SAF).
- Create, open, duplicate, rename, move, and delete project folders.
- Create, read, rename, copy, move, and delete project files and folders.
- ZIP project import/export. ZIP is the project backup format.
- HTML/CSS/JavaScript syntax dictionary and a CSS color picker.
- Dark and light editor themes.

## Project layout

Choose or create a DamnEditor folder using the Android folder picker. Each project is stored as a real directory:

    DamnEditor/
    ├── project-01/
    │   ├── index.html
    │   ├── style.css
    │   ├── script.js
    │   └── assets/
    └── project-02/
        ├── index.html
        ├── style.css
        └── script.js

The three starter files are protected from destructive file-tree operations because they are the project's default entry points. Additional project files and folders remain editable.

DamnEditor remembers the selected folder permission using SAF. On Android 11 and newer, choose a subfolder such as DamnEditor rather than the shared-storage root.

## Stability and safety

- The editor uses one CodeMirror instance instead of keeping three editor instances alive.
- Project switches and file changes are guarded against stale asynchronous responses.
- File changes are not switched away from when a required save fails.
- Native storage replies are marshalled onto the Android UI thread; invalid bridge requests return explicit errors instead of waiting for a timeout.
- Legacy core files with accidental `.txt` suffixes remain readable and are preserved until the user chooses to clean them up.
- Core file reads, ZIP output, and file-tree traversal have explicit size/depth limits.
- The WebView does not enable broad file or content access.
- Preview content runs in a sandboxed iframe.
- The Android host recreates the WebView if its renderer process is terminated.

## Build and checks

The CI workflow uses JDK 17, Android SDK 36, Node.js 22, and Gradle 9.5.0.

    npm install
    npm run build
    npm test
    gradle --no-daemon :app:assembleDebug

CI runs the source smoke checks before assembling the debug APK. These checks validate source/UI contracts; they do not replace testing on a physical Android device.

## Device verification checklist

- Select a SAF storage folder, create a project, close the app, and reopen it.
- Edit each starter file and verify the correct file remains selected when switching tabs.
- Open a nested file, edit it, close/reopen its tab, and confirm the saved content.
- Create, rename, copy, move, and delete files and folders; folder names navigate into a directory while separate caret controls expand or collapse its tree.
- Import and export a ZIP containing nested folders, images, CSS, and JavaScript.
- Verify project-relative images, stylesheets, and scripts in Preview.
- Rotate the device, show/hide the Android keyboard, and open/close the Files sidebar and Preview.
- Test on a lower-memory Android device and confirm the editor recovers if Android kills the WebView renderer.

The UI is inspired by common mobile IDE workflows, including SPCK Editor's file navigation and tabs. It does not reuse SPCK's proprietary source code or assets.

## License

No license has been specified. All rights reserved unless a license is added.
