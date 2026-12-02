# KNOW — DamnEditor Source, License & Attribution Record

Last reviewed: 2026-12-03

## Purpose

This document records upstream references, reuse permissions, attribution requirements, and checks required before distributing DamnEditor source code or APKs. It is a compliance record, not legal advice.

DamnEditor is being rebuilt as an Android-first visual web-page editor by selectively integrating proven open-source components. The current repository includes a legacy code-editor/live-preview implementation. The future visual engine has not yet been selected. See `docs/OPEN_SOURCE_INTEGRATION_STRATEGY.md` for the current reuse plan.

## Acode — application workflow reference

- Project: Acode
- Repository: https://github.com/Acode-Foundation/Acode
- License declared by upstream repository: MIT
- Upstream license file: `license.txt`
- Upstream copyright notice recorded in the existing project audit: `Copyright 2020 Foxdebug(Ajit Kumar)`

Acode is used as a reference for Android editor workflow, project/file management, tabs, search, settings, themes, and extensibility.

DamnEditor must not imply that it is an official Acode release or endorsed by Acode-Foundation, Foxdebug, or Ajit Kumar.

If Acode source code is copied or adapted:

1. Keep the complete applicable upstream MIT copyright and permission notice.
2. Retain notices in copies or substantial portions of upstream code.
3. Identify which files or components are copied, modified, or derived.
4. Do not assume Acode's MIT license covers its dependencies, bundled assets, trademarks, or services.
5. Do not remove attribution from retained or derived Acode code.

The current product direction does not require copying Acode source. Reuse must be justified and audited rather than assumed.

## GrapesJS — visual engine candidate, not selected

- Project: GrapesJS
- Repository: https://github.com/GrapesJS/grapesjs
- Documentation: https://grapesjs.com/docs/
- Core repository license declared upstream: BSD 3-Clause

GrapesJS is being evaluated as a candidate because its documented component model and canvas architecture are relevant to visual page editing. It is not yet approved or selected for integration.

Important license correction: **GrapesJS core is BSD 3-Clause, not MIT.** The core license requires retention of the copyright notice, conditions, and disclaimer in source distributions, reproduction in binary-distribution documentation/materials, and restricts use of project/contributor names for endorsement. Review the exact license text from the chosen revision before adoption.

Do not assume presets, plugins, Studio SDK components, or dependencies share the core license. For example, the upstream webpage preset repository has its own license metadata. Audit each package independently.

Before adoption:

1. Pin the exact upstream revision/package version.
2. Retrieve and retain its exact license text.
3. Audit all direct and transitive dependencies.
4. Record bundled fonts, icons, images, and other assets separately.
5. Confirm compatibility with DamnEditor's distribution model.
6. Add required notices to the repository and APK-accessible open-source notices.
7. Document any local modifications.

## VvvebJs — visual engine candidate, not selected

- Project: VvvebJs
- Repository: https://github.com/givanz/VvvebJs
- License declared by upstream: Apache-2.0

VvvebJs is a candidate for an isolated Android WebView comparison because it provides a vanilla-JavaScript visual page builder with reusable components, hierarchy navigation, and HTML/ZIP export. It is not yet approved or selected for integration.

Before adoption, pin the exact release or commit, retain the Apache-2.0 license and applicable notices, audit submodules and all dependencies/assets, and test Android touch behavior and source round-trip fidelity. Do not assume all optional plugins, themes, fonts, or assets share the core repository license.

## Amagon HTML Editor — workflow reference; source reuse not approved

- Project: Amagon HTML Editor
- Repository: https://github.com/Shin-Aska/amagon-html-editor
- License declared by upstream: GPL-3.0

Amagon is a useful reference for visual/source synchronization and project workflow. Its source code must not be copied or adapted into DamnEditor unless the project explicitly accepts and satisfies the applicable GPL-3.0 obligations or obtains a separate compatible license. For the initial evaluation, use it as a behavioral reference only.

## Existing dependencies

The current `package.json` declares CodeMirror 6 packages and esbuild. The Android Gradle configuration declares AndroidX WebKit and AndroidX DocumentFile.

This list is not a complete license inventory. Before release, generate an inventory from the exact lockfiles and resolved dependency graph. Record name, version, source, license, required notice, and whether the dependency is bundled into the APK.

## Required compliance practices

1. Keep DamnEditor identity and any upstream identity separate.
2. Do not copy logos, names, or trademarks as product branding without permission.
3. Preserve license and copyright notices in copied or modified third-party files.
4. Audit direct and transitive dependencies, fonts, icons, themes, and media assets.
5. Do not redistribute components with unclear or incompatible terms until resolved or replaced.
6. Include required notices in the source repository and an accessible About / Open-source licenses screen or equivalent bundled notices page.
7. Re-run the audit whenever the visual engine, dependencies, or bundled assets change.

## Compliance checklist

- [x] Acode upstream project and MIT license identified.
- [x] Existing Acode attribution record retained.
- [x] GrapesJS identified as a candidate, not a selected dependency.
- [x] GrapesJS core license checked and corrected to BSD 3-Clause.
- [ ] Engine selection and exact pinned revision recorded.
- [ ] Complete dependency and bundled-asset inventory generated.
- [ ] Required notices included in the application.
- [ ] Final source and APK distribution reviewed.

Do not mark unchecked items complete without evidence.
