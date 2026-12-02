# DamnEditor project documentation

DamnEditor is being redefined as an **Android-first visual web-page editor with manually editable source code**. This folder documents the target product and the engineering constraints for rebuilding it.

## Read in this order

1. [Product vision](PRODUCT_VISION.md) — what DamnEditor is and what it is not.
2. [Visual editor specification](VISUAL_EDITOR_SPEC.md) — how the main workspace should behave.
3. [Architecture](ARCHITECTURE.md) — system boundaries and the document model.
4. [Code synchronization](CODE_SYNCHRONIZATION.md) — how visual and source editing stay consistent.
5. [Rebuild roadmap](ROADMAP.md) — milestones and evidence required to call them complete.

## Repository baseline (verified 2026-12-03)

- Android application ID: `com.mazbayid.damneditor`.
- Native application entry point: `MainActivity.java`.
- Native layer: Android Java, AndroidX WebKit, WebView, and AndroidX DocumentFile.
- Web workspace: bundled JavaScript assets, built from `src/editor.js` using esbuild.
- Current source editor: CodeMirror 6 packages.
- Current workflow: code editing with a live page preview.
- Current storage: internal project storage with optional shared storage through Android's Storage Access Framework.
- Current project operations include project/file management and ZIP/HTML import/export.

These are observations about the existing implementation, not a statement that the target visual editor is already present.

## Build and test the existing baseline

```sh
npm install
npm run build
npm test
gradle --no-daemon :app:assembleDebug
```

Requirements documented by the repository: JDK 17, Android SDK 36, Node.js 22, and npm.

## Development rules

- Read the product, architecture, and synchronization documents before replacing the editor engine.
- Keep the visual canvas as the primary editing surface. Do not turn the project back into a conventional code editor with a preview pane.
- Preserve manual HTML/CSS/JavaScript editing as a first-class secondary workflow.
- Never silently discard source that the visual editor cannot represent.
- Keep Android storage, WebView origin isolation, and native bridge security constraints explicit in implementation reviews.
- Distinguish verified behavior from proposals. Update the roadmap only when acceptance evidence exists.
- Review upstream licenses and bundled dependency notices before importing or distributing code.
