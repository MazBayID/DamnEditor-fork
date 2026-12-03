# KNOW — DamnEditor Source, License & Attribution Record

Last reviewed: 2026-12-03

## Purpose

This record tracks upstream components and required notices for the visual-first DamnEditor rebuild. It is a compliance checklist, not legal advice.

## GrapesJS 0.23.9

- Repository: https://github.com/GrapesJS/grapesjs
- Version: 0.23.9
- License: BSD-3-Clause
- Used as the visual canvas/component engine.
- Required notice is bundled at `app/src/main/assets/third-party-notices.txt`.

GrapesJS core license does not automatically cover optional plugins, presets, fonts, icons or assets. The current build uses the core package and custom DamnEditor blocks; no VvvebJs or third-party preset bundle is part of the new build.

## CodeMirror 6

- Website: https://codemirror.net/
- Packages used: `codemirror`, `@codemirror/*`.
- Package metadata declares MIT licensing.
- Used for HTML, CSS and JavaScript source panels.
- The exact resolved dependency graph and applicable copyright notices must be verified before public APK distribution.

## esbuild

- Website: https://esbuild.github.io/
- Version: 0.27.0.
- License: MIT.
- Build-time dependency; not a runtime feature.

## AndroidX

- AndroidX WebKit 1.14.0 and DocumentFile 1.0.1 are used by the native Android host.
- Review their Apache-2.0 notices as part of the final dependency inventory.

## References only

Acode, VvvebJs, Amagon and Silex have been studied as workflow/architecture references. Their source code is not included in the current workspace build. Do not imply endorsement or copy their code/assets without a separate license review.

## Required compliance practices

1. Pin exact package versions and keep dependency lockfiles reproducible.
2. Audit direct and transitive dependencies, fonts, icons, themes and bundled assets.
3. Preserve copyright and license notices for every redistributed component.
4. Include notices in the source repository and an accessible in-app open-source notices view.
5. Re-run the audit whenever dependencies or bundled assets change.

## Compliance checklist

- [x] GrapesJS version and core BSD-3-Clause license recorded.
- [x] GrapesJS BSD-3-Clause notice bundled.
- [x] VvvebJs removed from the new build pipeline.
- [ ] Generate and commit a reproducible package lockfile.
- [ ] Verify full CodeMirror/esbuild/AndroidX notices from resolved dependencies.
- [ ] Add an in-app open-source notices screen.
- [ ] Complete direct/transitive dependency and bundled asset audit before release.
