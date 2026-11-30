# Project notes

DamnEditor is collaboratively developed by:

- **MazBayID**
- **Zero**

## Architecture

The application is split into two layers:

1. **Android host (Kotlin):** owns the Android activity, WebView lifecycle, and local asset loading.
2. **Editor workspace (HTML, CSS, JavaScript):** renders the editing interface and the isolated webpage preview.

The WebView loads packaged assets through AndroidX WebKit's `WebViewAssetLoader`. The preview is rendered in a sandboxed iframe and does not receive a JavaScript bridge to the Android host.

## Current development stages

1. Establish the native Android project and a working editor/preview shell.
2. Integrate CodeMirror 6 for proper syntax-aware editing.
3. Add local project and file management.
4. Add import/export workflows.
5. Polish the interface, test on Android devices, and prepare release APKs.

## Build validation

The GitHub Actions workflow in `.github/workflows/android.yml` assembles a debug APK using the pinned Android and Gradle toolchain. The APK is uploaded as a workflow artifact after a successful build.

## Contribution workflow

Development happens in the `MazBayID/DamnEditor-fork` repository. Completed changes can be proposed to the original repository through a pull request targeting `limitedcorporated-oss/DamnEditor:main`.
