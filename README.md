# DamnEditor

**DamnEditor is an Android-first visual web-page editor.** The website canvas is the primary workspace. Users add, select, arrange and style page elements visually, while HTML, CSS and JavaScript remain available in companion source panels.

This is a product rebuild, not a reskin of the former code-editor/live-preview application.

## Product rules

- Visual canvas is the home screen and primary editing surface.
- Element library, layer navigator and contextual inspector belong to one workspace.
- Source editing is available inside the same workspace, not as the app's main screen.
- Projects remain ordinary HTML/CSS/JS files.
- JavaScript is preserved as source and is not executed in the privileged editor WebView.
- Unsupported source is never silently normalized or discarded. When visual conversion is unsafe, the canvas is locked and the original source remains editable.
- Android project storage continues to use the native, restricted bridge and Storage Access Framework.
- APK size is not a product constraint; usability is. Startup, memory, interaction latency and reliability still matter.

## Current rebuild

The `rebuild/visual-first-workspace` branch replaces the old entry screen with one unified workspace built around GrapesJS 0.23.9 and CodeMirror 6. The visual canvas, element library, layers, design inspector, source panel and file operations are integrated in one shell.

This is an initial implementation slice, not a claim that every visual/source round-trip or mobile gesture is production-ready. Imported pages containing unsupported constructs are kept in source-only mode until a lossless visual conversion is possible.

## Android host

The Java host, package ID `com.damn.editor`, launcher icon, project storage, SAF integration, ZIP import/export, and restricted `DamnEditorNative` message bridge remain the native foundation. Local app content is loaded through AndroidX `WebViewAssetLoader`.

## Build

Requirements: JDK 17, Android SDK 36, Node.js 22, npm.

```sh
npm install
npm run build
npm test
gradle --no-daemon :app:assembleDebug
```

Debug APK: `app/build/outputs/apk/debug/app-debug.apk`.

## References

- [Product vision](docs/PRODUCT_VISION.md)
- [Target architecture](docs/ARCHITECTURE.md)
- [Visual editor specification](docs/VISUAL_EDITOR_SPEC.md)
- [Code synchronization and preservation](docs/CODE_SYNCHRONIZATION.md)
- [Rebuild roadmap](docs/ROADMAP.md)
- [Engine evaluation](docs/ENGINE_EVALUATION.md)
- [Open-source integration strategy](docs/OPEN_SOURCE_INTEGRATION_STRATEGY.md)
- [Android local WebView content guidance](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)
- [GrapesJS API and component model](https://grapesjs.com/docs/api/)
- [CodeMirror 6](https://codemirror.net/)

Legacy Visual Lab, standalone GrapesJS/VvvebJs demo pages, and the former code-editor home screen are not part of the new product flow.
