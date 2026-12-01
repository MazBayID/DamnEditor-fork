# DamnEditor

DamnEditor is a mobile-first Android code editor for **HTML, CSS, and JavaScript**, with a live preview in the same workspace.

## Project status

<details>
<summary>Current implementation — foundation stage</summary>

- [x] Native Android application shell written in Kotlin.
- [x] Android WebView with local asset loading through AndroidX WebKit.
- [x] Initial HTML, CSS, and JavaScript workspace.
- [x] Live preview with a manual Run action and debounced updates.
- [x] Resizable editor and preview panels.
- [x] CodeMirror 6 editors for HTML, CSS, and JavaScript (bundled locally for offline use).
- [ ] Local project and file management.
- [ ] Import and export project files.
- [x] GitHub Actions debug APK build workflow (currently being verified).

</details>

## Planned features

- Dedicated HTML, CSS, and JavaScript editing.
- Syntax highlighting, indentation, and editor navigation.
- Real-time webpage preview.
- Split workspace with an adjustable layout.
- Local projects and file management.
- Export project files and build installable APK releases.

## Technology

| Component | Technology |
| --- | --- |
| Android application | Kotlin |
| Android build plugin | Android Gradle Plugin 9.3.0 |
| Build system | Gradle 9.5.0 |
| Kotlin Gradle plugin | 2.4.21 |
| Android platform | API 36 (compile and target) |
| Minimum Android version | API 26 |
| Web rendering | Android WebView |
| WebView support APIs | AndroidX WebKit 1.18.0 |
| Code editor | CodeMirror 6 |\n| Editor bundling | esbuild + npm |

The project uses Android Gradle Plugin's built-in Kotlin support. Toolchain versions are pinned rather than using dynamic version selectors.

## Project structure

```text
.
├── app/
│   └── src/main/
│       ├── assets/
│       │   ├── app.js
│       │   ├── index.html
│       │   └── styles.css
│       ├── java/com/mazbayid/damneditor/
│       │   └── MainActivity.kt
│       └── AndroidManifest.xml
├── src/\n│   └── editor.js\n├── package.json\n├── docs/
└── settings.gradle.kts
```

## Build environment

- JDK 17
- Android SDK Platform 36
- Android SDK Build-Tools 36.0.0
- Gradle 9.5.0
- Android Gradle Plugin 9.3.0

Open the repository as a Gradle project in Android Studio after installing the required Android SDK components. The GitHub Actions workflow bundles CodeMirror using Node.js/npm, then builds a debug APK using Gradle 9.5.0. A Gradle wrapper will be added later.

## Design principles

- **Mobile-first:** Designed around the constraints and usability of Android devices.
- **Fast feedback:** Keep code editing and preview updates responsive.
- **Local by default:** Project files should remain on-device unless the user chooses to export or share them.
- **Safer preview isolation:** User code runs in a sandboxed preview frame, separate from the native Android layer.
- **Maintainable architecture:** Keep the native Android layer, editor, and preview responsibilities clearly separated.
- **Compatibility over version chasing:** Prefer verified, compatible toolchain versions.

## License

No open-source license has been specified yet. All rights are reserved by the project owner unless a license is added.
