# VvvebJs Android WebView Spike

**Status:** isolated candidate evaluation. Not a production engine.

## Upstream and pin

- Project: https://github.com/givanz/VvvebJs
- Version: **2.0.9**
- Release tag: `2.0.9` (upstream release commit `1acbab7`)
- Declared core license: Apache-2.0
- npm package: `vvvebjs@2.0.9`
- The package is copied into Android assets during `npm run build`; runtime does not require a CDN or network connection.
- The build script replaces the upstream demo page list with one DamnEditor-owned local starter page, adds a return link, and hides server-save controls. This is an evaluation adaptation; upstream vendor files remain identifiable in the copied asset directory.

## Why this candidate

VvvebJs is a vanilla-JavaScript drag-and-drop page builder. Upstream documents reusable components/blocks, a hierarchy navigator, responsive viewport controls, property inputs, undo/redo, and HTML/ZIP export. Its builder API and page iframe must be exercised in Android WebView rather than assumed to work from desktop browser behavior.

References:
- Upstream repository and license: https://github.com/givanz/VvvebJs
- Pinned release: https://github.com/givanz/VvvebJs/releases/tag/2.0.9
- Upstream developer overview: https://www.vvveb.com/developer/Home
- Upstream component API: https://www.vvveb.com/developer/vvvebjs-components
- Upstream page-builder documentation: https://dev.vvveb.com/cat/vvvebjs-page-builder

## Build and launch

1. Run `npm install`.
2. Run `npm run build`; the VvvebJs 2.0.9 package is copied to `app/src/main/assets/vvvebjs/`.
3. Run `npm test`.
4. Build/install the debug APK.
5. Open **DamnEditor → VvvebJs spike**.

The spike is local and isolated. Its server-backed save controls are hidden. The sample page is a bundled local fixture. The top-panel return link navigates back to DamnEditor's main editor. Download/export behavior may be explored, but the spike is not connected to DamnEditor's project storage or source editor.

## Android validation checklist

Record device model, Android version, System WebView version, screen dimensions, and date.

- [ ] Editor opens without missing assets or JavaScript errors.
- [ ] The editor's iframe loads the bundled sample page from the app asset origin.
- [ ] Component selection and inspector work using touch only.
- [ ] Component and block insertion work using touch only.
- [ ] Drag/reorder works without accidental WebView page scrolling.
- [ ] Resize handles work near screen edges.
- [ ] Text editing and Android keyboard interaction work.
- [ ] Navigator/tree remains usable on narrow portrait screens.
- [ ] Responsive viewport presets work.
- [ ] Undo/redo works after visual edits.
- [ ] Return link navigates to the main editor and reopening the spike is clean.
- [ ] Landscape and tablet layouts remain usable.

## Source and project fidelity

- [ ] Export HTML and compare semantic structure.
- [ ] Preserve classes, IDs, data attributes, ARIA attributes, comments, and custom elements.
- [ ] Preserve inline and external CSS, media queries, CSS variables, pseudo-elements, and relative resource paths.
- [ ] Preserve script tags and external JavaScript as source without executing imported project code in the editor context.
- [ ] Test external CSS and image assets in a multi-file fixture.
- [ ] Record any normalization, missing data, or unsupported syntax.
- [ ] Never connect this spike to real project writes until a lossless preservation adapter exists.

## Performance and license

- [ ] Measure cold open and time to interactive.
- [ ] Measure memory on open, edit, and exit.
- [ ] Test small, medium (~100 elements), and large (~500 elements) pages.
- [ ] Record touch latency and drag stability on a low/mid-range Android device.
- [ ] Record APK size delta; size is not a rejection criterion, but load/memory costs still matter.
- [ ] Audit every included dependency, font, icon set, demo asset, and submodule license before production adoption. Apache-2.0 for the VvvebJs core does not automatically license every third-party asset in the package.

## Decision gate

Do not select VvvebJs or GrapesJS based only on feature count or a successful APK build. Both candidates must pass the same Android interaction, source-fidelity, security, and resource tests. No production workspace migration is authorized by this spike.
