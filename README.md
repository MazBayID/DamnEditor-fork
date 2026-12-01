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

The current storage adapter is intentionally an internal prototype. SAF-backed external projects, project/file navigation, relative asset loading, CSS/JavaScript separation, the legacy DamnEditor dictionary, durable queued-save recovery, and the full Acode-derived feature adaptation remain later milestones. They are not marked complete.

## Build

Requirements: JDK 17, Android SDK 36, Node.js 22, and npm.

```sh
npm install
npm run build
npm test
gradle --no-daemon :app:assembleDebug
```

The APK output is `app/build/outputs/apk/debug/app-debug.apk`.

## Licensing

See [KNOW.md](KNOW.md) and [LICENSES/ACODE-MIT-LICENSE.txt](LICENSES/ACODE-MIT-LICENSE.txt). The current editor uses CodeMirror packages; their license notices and the complete dependency inventory must be included before distribution.
