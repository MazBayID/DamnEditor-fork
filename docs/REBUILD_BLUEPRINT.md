# DamnEditor — Rebuild Blueprint (from zero)

## Owner's core concept (authoritative)
The user wants a **real-time save + real-time preview in one screen**:
- As the user types, the edited content is saved automatically (no Save button required).
- As the user types, the preview updates automatically (no Run/Preview button required).
- The code editor and rendered WebView remain visible together in the same workspace, not separate windows or a mode the user must launch.
- Save and preview must be independent pipelines. A slow or failed disk write must not block preview updates. A preview refresh must not overwrite the editor or move the cursor.
- Auto-save is reliable, not merely a debounced UI label: serialize writes per file; track dirty versions; save exact path; show saving/saved/error states; flush pending writes before switching files/projects and lifecycle pause; recover unsaved content after process death if a save failed.
- Render changes with a short debounce to avoid excessive WebView reloads while typing. Suggested initial debounce 150–250 ms; tune with device tests. This delay is only render coalescing, not a Run action.
- Do not add a Run button to the primary workflow. An optional preview focus/fullscreen control is secondary and does not leave the workspace.

## Rebuild scope
Start from a clean implementation rather than layering new features on the previous broken UI. Keep the existing Android package/application identity and launcher icon asset. Inventory existing project storage/SAF permissions before migrating; never silently delete, rename, or append .txt to existing files. Preserve the user's projects and provide backup/restore if a migration is required.

## Source research — verified references and what to borrow

### UX / behavior references
1. **SPCK Editor official docs** — https://docs.spck.io/en/editor and https://spck.io/docs/editor
   - Confirmed documented mobile Files side menu, breadcrumb navigation, Locate active file, recent files, tab pinning behavior/sorting, extra/touch keyboard, touch action bar and tablet mode.
   - Use these interaction patterns as the benchmark for familiar mobile navigation and editor ergonomics. Do not copy its proprietary code/assets.
2. **TrebEdit** — https://play.google.com/store/apps/details?id=com.teejay.trebedit
   - Reference for focused HTML workflow, integrated browser/viewer, project/file handling and code-first mobile UI. Treat app behavior as a UX reference; no source/license is assumed.
3. **Acode (Acode-Foundation/Acode)** — https://github.com/Acode-Foundation/Acode
   - Public GitHub source and MIT license visible in repository. README documents HTML editing and browser preview, JavaScript console, project navigation, plugin-based language support. Good architecture/code-study reference; inspect individual files and license notices before reusing code.
4. **Tcode Mobile (tanim913/tcode-mobile)** — https://github.com/tanim913/tcode-mobile
   - Public GitHub repository, README declares MIT. Touch-first design; file/folder navigation, breadcrumbs, tabs, auto-save, recovery, HTML/CSS/JS preview and project search. Useful for mobile touch ergonomics and save/recovery concepts, but smaller/early-stage project; don't blindly adopt.
5. **WebCraft (frtymn/WebCraft)** — https://github.com/frtymn/WebCraft
   - Public repository advertises MIT license, CodeMirror 6 editor, WebView live preview, local resource resolution, autosave and project management. New/low-star project; use as a focused architecture lead, verify code and CI before adopting anything.
6. **HTML Viewer & Editor (giftofhope10-tech)** — https://github.com/giftofhope10-tech/html-viewer-editor
   - Public repository surfaced, advertises offline HTML editing and instant in-app preview, but repository license was not verified in this research. Use screenshots/behavior as inspiration only; no source reuse unless license is verified.

### Security/runtime references
7. **Android WebView local-content guidance** — https://developer.android.com/develop/ui/views/layout/webapps/load-local-content
   - Official Android guidance recommends WebViewAssetLoader or loadDataWithBaseURL; avoid file:// and data: opaque origins when a web-like trusted origin is needed; avoid enabling universal/file URL access because it weakens security.
8. **WebViewAssetLoader API** — https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader
   - Official API supports local content through HTTP(S)-style URLs and same-origin compatibility; request interception runs off the UI thread, so thread-safe state is needed.
9. **CodeMirror 6** — https://codemirror.net/
   - Editor engine candidate for modern modular HTML/CSS/JS editing. Validate Android IME/touch behavior on target hardware before deciding final integration.

## Design requirements
- Reference-driven, familiar, proportionate UI—not invented layout experiments. Neutral standard developer-editor appearance; style only when user requests.
- Mobile portrait workspace: editor and preview are both present, stacked vertically, with a touch-adjustable divider. Start with editor 55–60%, preview 40–45%; both have usable minimum sizes. On wider landscape/tablet, use side-by-side panes. Preserve split ratio.
- Compact but understandable top bar; current project/file breadcrumb; horizontal tabs; file/sidebar access; coding-symbol/keyboard toolbar only when it helps. Keep the searchable learning dictionary in a separate, dismissible panel so it never crowds the primary workspace. Avoid toolbar clutter and text overlap.
- File explorer should match established editor semantics: folder name tap navigates into folder; distinct caret expands/collapses; breadcrumb moves to parent/root; Locate reveals active file; recent files; search; clear context actions. Do not mix navigation with expand toggle.
- Project Manager should use readable rows/cards with title, secondary path/status, and overflow actions. Text wraps/truncates deliberately, touch targets are generous, safe areas respected. No cramped rows or overlapping controls.
- Light, dark, and system themes; standard typography and spacing; no cyberpunk styling by default.

## Functional architecture
1. Native Android shell: SAF directory selection and persisted permissions, project/file operations, ZIP import/export, lifecycle, typed native bridge. All bridge responses returned on UI thread, structured success/failure, timeouts handled, user-readable diagnostics.
2. Workspace state: project root, active file, open tabs, editor buffers, dirty revision IDs, autosave queue, split position, sidebar state, theme/settings.
3. Editor: CodeMirror 6 or a proven mobile editor. HTML/CSS/JS language mode, line numbers, indentation, bracket matching, autocomplete, find/replace, undo/redo, formatting, touch symbol keys and reliable IME.\n   - Separate learning dictionary: searchable HTML/CSS/JavaScript/Colors reference with Indonesian explanations, syntax, examples and value alternatives. It is a learning tool, not merely autocomplete. Color reference includes named colors, HEX/RGB/RGBA/HSL/HSLA, picker, opacity, preview, copy and insert actions.
4. File model: actual paths and extension; arbitrary assets; no phantom starter files; never normalize user filename by appending .txt. New project may include starter HTML/CSS/JS, all actual files.
5. Preview: render assembled current document plus linked project CSS/JS, resolving relative image/font/script resources safely. Use a local virtual origin/resource loader; no broad file-access permissions. Capture console output and JS exceptions. Preview is always live.
6. Save engine: versioned dirty buffers; serialized per-path writes; debounced autosave; flush on switch/background; show Saving/Saved/Failed; retry; recovery draft; never falsely mark saved on failure.
7. Preview engine: independent from saving, debounce refresh ~150–250 ms; avoid full reload when possible but correctness first; preserve scroll where practical; display compile/runtime errors without blanking/obscuring editor.
8. Project manager/file explorer: open/create/rename/duplicate/delete/import/export; explicit path/location; robust empty/error/loading states; SAF cursor/provider behavior tested.
9. Testing: unit tests for path/MIME/ZIP safety; bridge contract tests; autosave ordering/race tests; preview assembly and relative asset tests; UI layout tests at small Android widths, keyboard open, light/dark; CI APK build. Device test checklist is mandatory.

## Phased implementation
- Phase 0: audit existing APK identity/icon, storage permissions and projects; define data migration and rollback.
- Phase 1: workspace visual shell and split editor/preview layout with correct touch/keyboard behavior.
- Phase 2: editor, tabs, buffer model and reliable autosave/recovery.
- Phase 3: preview engine with live refresh, relative assets, console/error reporting.
- Phase 4: SPCK-inspired file navigation and project manager.
- Phase 5: settings, import/export, accessibility, performance, full regression.
- Phase 6: APK build, physical-device testing and release.

## Acceptance checklist — owner's concept
- [ ] On typing, preview updates automatically without Run.
- [ ] Edited file autosaves automatically without pressing Save.
- [ ] Editor and preview are simultaneously visible in one workspace.
- [ ] Preview updates even while save is queued; save failure doesn't freeze editor/preview.
- [ ] Switching file/project flushes pending saves or preserves recoverable draft.
- [ ] Relative CSS/JS/images/fonts work from project tree.
- [ ] Folder navigation, breadcrumb, Locate and tabs behave predictably.
- [ ] Project Manager never overlaps text or controls at phone widths.
- [ ] Existing icon and application identity retained.\n- [ ] Dictionary search returns matching explanations; copy and insert actions work without breaking autosave/live preview.
- [ ] Build tests pass and physical device tests are documented; don't claim device success from CI alone.