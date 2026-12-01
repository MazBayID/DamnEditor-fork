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
