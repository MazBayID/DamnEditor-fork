# DamnEditor project documentation

DamnEditor is an Android-first **visual web-page editor**. The visual canvas is the primary workspace; HTML, CSS and JavaScript are companion source views.

## Read in this order

1. [Product vision](PRODUCT_VISION.md)
2. [Visual editor specification](VISUAL_EDITOR_SPEC.md)
3. [Architecture](ARCHITECTURE.md)
4. [Code synchronization](CODE_SYNCHRONIZATION.md)
5. [Rebuild blueprint](REBUILD_BLUEPRINT.md)
6. [Roadmap](ROADMAP.md)
7. [Engine evaluation](ENGINE_EVALUATION.md)

## Current implementation baseline

- Android application ID: `com.damn.editor`.
- Native host: Java, AndroidX WebKit, WebView and AndroidX DocumentFile.
- Main entry: `app/src/main/assets/index.html`.
- Workspace: `src/workspace.js`, bundled by esbuild.
- Visual engine: GrapesJS 0.23.9.
- Source editing: CodeMirror 6.
- Storage: native internal project storage with optional SAF-backed shared folder.
- Project operations: native project/file management and ZIP/HTML import/export.

The old code-editor-first page and standalone visual-engine experiments are no longer the target application.

## Build

```sh
npm install
npm run build
npm test
gradle --no-daemon :app:assembleDebug
```

Requirements: JDK 17, Android SDK 36, Node.js 22 and npm.

## Rules

- Keep the canvas as the default/home workspace.
- Reuse old code only if it supports the new architecture.
- Preserve actual project source; never silently discard unsupported constructs.
- Treat CI as build evidence, not proof of physical Android usability.
- Keep the Android bridge restricted and project scripts out of the privileged editor context.
- Audit third-party dependencies and notices before APK distribution.
