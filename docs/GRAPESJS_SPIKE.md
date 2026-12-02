# GrapesJS Android WebView Spike

**Purpose:** compare GrapesJS with DamnEditor's isolated custom canvas prototype. This is an evaluation page, not the production editor.

## Scope and boundaries

- Runs as a separate Android WebView asset opened from Visual Lab.
- Uses GrapesJS 0.23.9, pinned in `devDependencies` and bundled locally with esbuild; no CDN is required at runtime.
- GrapesJS local storage is disabled. No DamnEditor project file or native storage bridge is connected.
- HTML/CSS are imported and exported through GrapesJS parser/component APIs.
- JavaScript is deliberately not imported or executed. Source containing script tags, embedded frames/objects, inline event handlers, or `javascript:` URLs is rejected by the spike.
- The editor and source buffers are in-memory only. Leaving the page discards the experiment.
- The core GrapesJS package is BSD-3-Clause. The spike does not include the separate legacy `grapesjs-touch` plugin; touch behavior must be evaluated on-device before selecting any plugin.

## Build and launch

1. Run `npm install`.
2. Run `npm run build`.
3. Build/install the debug APK.
4. Open **Visual Lab → GrapesJS spike**.

The build emits `grapesjs-spike.bundle.js` and `grapesjs-spike.bundle.css` into the Android assets directory. The main editor entry point is unchanged.

## Device validation checklist

Record device model, Android version, WebView version, screen size, and test date.

- [ ] Initial load completes without a blank canvas or JavaScript error.
- [ ] Canvas scrolling works independently from the source panel.
- [ ] Tap selects components; selection outline and inspector remain usable.
- [ ] Block panel can be opened/closed and blocks can be inserted without relying on a mouse.
- [ ] Drag/reorder works with a finger; no accidental page scroll or stuck drag state.
- [ ] Resize handles work with a finger and remain reachable near screen edges.
- [ ] Text editing works with the Android keyboard; selection, cursor movement, and Enter behave correctly.
- [ ] Back navigation and reopening the spike do not leave stale overlays or WebView state.
- [ ] Narrow portrait and landscape layouts remain usable.

## Source fidelity checklist

Use representative samples, not only the starter page.

- [ ] Basic semantic HTML (headings, paragraphs, lists, links, buttons, nested sections) round-trips.
- [ ] Classes, IDs, `data-*` attributes, and ARIA attributes survive import/export.
- [ ] Inline styles and embedded `<style>` CSS survive import/export.
- [ ] External stylesheet links and relative asset URLs are preserved or explicitly reported.
- [ ] CSS selectors, media queries, pseudo-elements, custom properties, and `@font-face` are compared.
- [ ] Unknown/custom elements and comments are preserved or reported.
- [ ] Script tags, inline event handlers, and `javascript:` URLs are rejected without changing the existing canvas.
- [ ] Compare input and exported HTML/CSS semantically and document every normalization/loss.

## Performance checklist

- [ ] Record APK size delta with and without the spike bundle.
- [ ] Measure cold open time and time to interactive.
- [ ] Measure memory after opening, editing, and leaving the spike.
- [ ] Test a small page, a medium page (roughly 100 elements), and a large page (roughly 500 elements).
- [ ] Record selection, drag, resize, and typing latency.
- [ ] Repeat on a low/mid-range Android device.

## Decision gate

Do not select GrapesJS for production until Android touch behavior, import/export fidelity, source-preservation strategy, security boundaries, licensing, and resource use are all supported by recorded evidence. A successful APK build alone is not acceptance.
