# DamnEditor Rebuild — Research Notes

Research date: 2026-12-01

## References verified through public documentation / repositories

| Source | Source status | What we can learn | Limits / caution |
|---|---|---|---|
| [SPCK official docs](https://docs.spck.io/en/editor) | Official product documentation | File sidebar, breadcrumb, Locate, recent files, tabs, touch keyboard, tablet mode, editor shortcuts | UX reference; proprietary app/source. No code copying. |
| [Acode source](https://github.com/Acode-Foundation/Acode) | Public repo; MIT license listed on GitHub; active large project | Mobile IDE workflows, file navigation, preview, JS console, modular/plugin ecosystem | Review exact files, dependencies and notices before reuse. |
| [Tcode Mobile source](https://github.com/tanim913/tcode-mobile) | Public repo; README declares MIT; relatively small/early project | Thumb-first design, breadcrumbs, folder actions, autosave/recovery, file search, offline HTML preview | Lower adoption and fewer commits than Acode; use as focused reference, independently validate. |
| [WebCraft](https://github.com/frtymn/WebCraft) | Public repo; repository states MIT; very new/low adoption | CodeMirror 6 + WebView preview, local assets, autosave, project workflow | Treat as candidate implementation study, not proven production baseline. Validate code/test coverage. |
| [TrebEdit](https://play.google.com/store/apps/details?id=com.teejay.trebedit) | Published app; source/license not established here | Focused mobile HTML editing and integrated preview/viewer | Reference behavior only, not source reuse. |
| [HTML Viewer & Editor source](https://github.com/giftofhope10-tech/html-viewer-editor) | Public GitHub project; license not confirmed during research | Offline-first HTML edit/view, project file operations | Do not reuse source until license is verified. |
| [Android local WebView content docs](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) | Official Android developer docs | Secure local content and resource loading, origin and file URL risks | Must implement carefully with current API guidance. |
| [WebViewAssetLoader API](https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader) | Official API reference | Local files via HTTP(S)-style origin, same-origin compatibility; request interception threading | Preview resource handler needs safe URI mapping and thread-safe project state. |
| [CodeMirror 6](https://codemirror.net/) | Official editor docs | Modular syntax/editor extensions, state/view architecture | Android keyboard, selection, touch gestures must be device-tested. |

## Selected direction
- SPCK is the strongest UX reference for familiar file navigation, tabs and touch-oriented controls.
- Acode is the primary open-source code/architecture reference due to scale and MIT license, but use as study/reference rather than copy-paste rebuild.
- Tcode Mobile and WebCraft are targeted references for touch-first and live-preview/autosave details; their smaller maturity must be considered.
- Android official docs decide security/runtime choices, not convenience hacks.
- TrebEdit remains a behavior/design reference because source licensing isn't assumed.

## Owner's concept — do not dilute
**Realtime save + realtime preview in one screen**. This is the defining product feature, not optional polish.

1. Typing updates the preview automatically without a Run action.
2. Typing saves to the actual project file automatically without a Save action.
3. Editor and preview remain visible together. Phone portrait: vertically split; wider screens: horizontally split.
4. Preview update and disk save are separate asynchronous pipelines; failure of one cannot freeze the other.
5. Save must be real: dirty revisions, serialized writes, visible state, retry and crash recovery.
6. Preview must resolve the project's CSS, JS and relative images/assets. Show runtime errors in a console/panel without replacing the source editor.
7. Keep the established Android package/app identity and launcher icon.
8. UI should be proportionate and familiar, based on real editor references; no invented crowded layout.

## Implementation rule
Before adopting any library or source code, inspect its repository, license, dependencies, release/test activity and the exact files to be reused. Preserve license notices. Prefer implementing UX behavior independently where source reuse is unnecessary.

## Phase 0 — identity inventory (verified from current main)
- Android namespace/applicationId: `com.mazbayid.damneditor`.
- Launcher icon source asset: repository-root `app_logo.webp`; Gradle task copies it to `app/src/main/res/drawable-nodpi/app_logo.webp`.
- Manifest uses the same `@drawable/app_logo` for both normal and round launcher icon.
- Rebuild must preserve applicationId and this icon source/copy behavior; do not redesign or replace the icon.
- Current Android baseline: compile/target SDK 36, min SDK 26, Java 17, versionName 0.1.0. Reassess SDK/compatibility deliberately; identity and icon are explicit preservation requirements.

## Base source decision (2026-12-01)
**Selected base: Acode-Foundation/Acode, official main repository** — https://github.com/Acode-Foundation/Acode
- Verified repository README and package manifest directly. Public repository, MIT license; Android/iOS editor app built as web application inside native WebView with native bridge. CodeMirror 6 extensions and language support are dependencies. Repository has tests and build scripts.
- This is the most credible, complete starting point among the candidates inspected. We will fork/adapt the source as the base rather than reimplement a mobile IDE from scratch or combine multiple small projects.
- Preserve Acode's copyright and MIT license notices; preserve third-party notices for any retained dependencies/assets. Check each dependency's license and compatibility before distributing.
- Avoid carrying features that do not serve DamnEditor (terminal, remote FTP/SSH, plugin store, AI agents, broad language IDE capabilities) unless explicitly requested. Focus the app on HTML/CSS/JS website workflow.
- Keep DamnEditor application ID/package identity and launcher icon asset from our existing project; replace Acode branding/identity in the UI as required, not the retained license notices.

## DamnEditor HTML document modes
**Default mode: single HTML file.** On project/file creation, start with one index.html document. The UI must not show CSS/JS file tabs, split-file toggles or options by default. CSS and JavaScript can be authored inside the HTML (<style> and <script>), and live preview + autosave operate on this file.

**Optional separation action:** From the HTML document/workspace menu, user may choose a clearly named action such as "Pisahkan CSS & JavaScript" (Separate CSS & JavaScript). This action extracts inline style/script into actual style.css and script.js, updates HTML references, and creates a multi-file project. It must preview the change, handle existing files without overwriting silently, be reversible through undo/backup, and keep autosave/live preview working. After separation, CSS and JS become normal project files/tabs; the option can be available as a project action to combine back when safe.

## Keep DamnEditor language dictionary
Retain and integrate DamnEditor's existing HTML/CSS/JavaScript language dictionary/completion vocabulary (the project-specific dictionary), not replace it wholesale with Acode's defaults. Before migration, inventory the exact dictionary data and behavior from the current repo, preserve source terms/entries and mapping, then adapt it to the chosen editor's completion API. Acode's broader language support can remain infrastructure but must not erase our dictionary's semantics or prioritization.

## Updated implementation path
1. Verify upstream Acode commit/version, license, dependency licenses, Android buildability and test suite; fork/branch and record upstream revision.
2. Inventory DamnEditor icon/package identity and its existing HTML/CSS/JS dictionary/autocomplete data; export these into migration fixtures/tests.
3. Replace Acode app identity/assets with DamnEditor identity while preserving the existing DamnEditor launcher icon and Android applicationId.
4. Strip or disable non-goal features to produce a focused mobile HTML IDE.
5. Build default single-file HTML mode with integrated editor + always-live preview + autosave.
6. Implement optional CSS/JS separation and combine workflow safely.
7. Adapt file/project manager UX and language dictionary; test all acceptance criteria on CI and device.