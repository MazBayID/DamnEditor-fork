# DamnEditor Rebuild — Product and Architecture Blueprint

## Product goal
Rebuild DamnEditor from a clean architecture for a comfortable, proportionate mobile-first HTML/CSS/JavaScript IDE. Treat established editors as UX references. Recreate familiar interaction patterns and layout conventions, but do not copy proprietary source code, branding assets, or protected artwork.

## Non-negotiable workflow
- Code editor and live WebView preview remain visible in the same workspace.
- Preview updates automatically as the user types (debounced for rendering only); no Run button.
- Every edit is persisted automatically (debounced write, explicit flush before file/project switches and app backgrounding).
- Preview and persistence are independent: preview reacts immediately while a save is pending.
- Portrait phone: editor and preview stacked, draggable horizontal divider; default editor ~58%, preview ~42%, with minimums. Wide screens: side-by-side with draggable vertical divider.
- Preview focus may expand/collapse the preview panel, never open another window.

## UX references researched
- SPCK Editor: mobile Files side menu, breadcrumbs, Locate, recent-file navigation, temporary/pinned tabs, configurable tab sorting, touch keyboard/action bar, tablet mode. https://spck.io/docs/editor and https://docs.spck.io/en/editor
- TrebEdit: compact HTML editor, in-app HTML viewer, JS console, source viewer, project export. https://play.google.com/store/apps/details?id=com.teejay.trebedit
- Acode (MIT): file tree, syntax editing, in-app HTML preview, JavaScript console, multi-language extensibility and plugins. https://github.com/Acode-Foundation/Acode
- NW-HTMLviewer: CodeMirror 6, responsive split live preview, preview console, browser controls, local resource caching and file management. https://github.com/normalwindow/NormalW-HTMLviewer

## Visual/interaction principles
- Neutral, professional developer-tool visual system; no cyberpunk by default.
- Mobile-first proportions; toolbar/navigation should not crowd the editor.
- Icon-only controls limited to understandable actions with accessible labels/tooltips.
- Project title/path truncate safely; dialog/action-sheet text wraps.
- File tree: clear indentation, separate expand affordance, selected file, breadcrumbs, search, context actions.
- Project Manager: readable list/grid of project rows/cards with explicit actions, not crowded dropdowns.
- Tabs scroll horizontally; duplicate filenames show enough relative path to disambiguate.
- Touch targets around 44dp where practical; safe areas respected; keyboard resize handled without jumps.
- Light, Dark, and System themes.

## Fresh architecture
1. Native Android shell: Activity, SAF permission persistence, folder picker, file I/O, ZIP import/export, lifecycle, typed bridge. Bridge replies on UI thread and returns structured success/errors.
2. Workspace state: project URI, active path, tabs, dirty buffers, pending saves, split ratio, sidebar, theme, editor settings.
3. Editor: one CodeMirror 6 instance; language switching, mobile keyboard, touch controls, line numbers, autocomplete for HTML/CSS/JS, find/replace, undo/redo, formatting and diagnostics.
4. Project/file model: real project-relative paths; preserve arbitrary files/assets. New projects create index.html, style.css, script.js. Avoid synthetic core-file model and accidental .txt extensions.
5. Preview runtime: current HTML plus CSS/JS and relative resources, rendered in app WebView. Safely resolve resources through virtual origin/resource handler; never grant broad file access. Debounced refresh (~150–250ms), console/errors shown without hiding preview.
6. Autosave: write dirty buffers to their exact files; serialize writes; show Saving/Saved/Failed; flush before tab/project switch, pause and exit; retain recovery draft on failure.
7. File navigation: folder tap navigates; caret separately toggles tree; breadcrumbs navigate upward; Locate reveals current file; bounded search; confirm destructive actions only.
8. Project manager: discover/create/open/rename/duplicate/delete/import/export; active project and storage location visible.
9. Quality: tests for path normalization, bridge contracts, save sequencing, preview assembly, MIME and ZIP safety; UI tests and Android device checklist.

## Stages
- 0: Preserve launcher icon, package identity and storage compatibility inventory.
- 1: New workspace shell and visual design; live preview always on.
- 2: Editor buffers, tabs and reliable autosave.
- 3: Native SAF, project manager and file tree.
- 4: Relative-resource preview, console/errors, settings.
- 5: Import/export, recovery, accessibility, performance and regression tests.
- 6: Build, review APK, device tests and release.

## Data safety
- Existing files are not silently deleted or renamed.
- Reuse SAF permissions when valid; prompt to reconnect when necessary.
- Provide backup/export before any migration.
- Keep app ID, launcher icon and current icon asset unless user explicitly requests a change.