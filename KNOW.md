# KNOW — DamnEditor Source, License & Attribution Record

Last reviewed: 2026-12-01

## Why this document exists

This document records what DamnEditor is based on, what may be reused, the notices that must remain, and the checks required before publishing source code or APKs. It is a project compliance record, not legal advice and not a replacement for the full license texts shipped with the project.

## Upstream project

- Project: Acode
- Upstream repository: https://github.com/Acode-Foundation/Acode
- Upstream package version observed during review: 1.13.6
- Upstream package declares: MIT
- Upstream repository license metadata declares: MIT
- Upstream license file: `license.txt`
- Copyright notice in that license: `Copyright 2020 Foxdebug(Ajit Kumar)`

DamnEditor may adapt Acode source code under the MIT License, provided all license conditions are followed. The original copyright notice and permission notice must remain in all copies or substantial portions of the upstream software. Do not remove upstream attribution from retained or derived Acode code.

## Required license handling

1. Keep the complete upstream Acode MIT license text in the distributed repository and any source/binary distribution where required. The project copy is stored at `LICENSES/ACODE-MIT-LICENSE.txt`.
2. Keep the DamnEditor project's own copyright and license terms separate from Acode's terms. Do not imply that DamnEditor owns Acode's original code.
3. Preserve license and copyright notices in any third-party source files copied or modified.
4. Audit every retained direct and transitive dependency, bundled font, icon, image, theme, and other asset. Record its name, version, source, license, required attribution, and whether modifications were made.
5. Do not assume that Acode's MIT license automatically covers its dependencies, bundled assets, trademarks, or services.
6. Do not use Acode branding, logos, or trademarks as DamnEditor's identity. DamnEditor keeps its own app name, package identity, and existing launcher icon.
7. If a dependency has no clear license or incompatible terms, do not redistribute it until its status is resolved or it is replaced.
8. Include the relevant notices in the APK's accessible About / Open-source licenses screen or an equivalent bundled notices page, as well as in the source repository.

## Source and product identity

DamnEditor is an independent adaptation. It is not an official Acode release and is not endorsed by Acode-Foundation, Foxdebug, or Ajit Kumar.

DamnEditor-specific work includes its own product identity, live editor/preview workspace, automatic saving, single-file HTML workflow, optional CSS/JavaScript extraction, and the DamnEditor language dictionary. These features must be implemented and documented as DamnEditor changes; do not attribute them to upstream Acode unless they are actually present upstream.

## Compliance status

- [x] Acode repository identified.
- [x] Upstream package manifest inspected; version 1.13.6 and MIT declaration recorded.
- [x] Exact upstream MIT license text retrieved.
- [ ] Full Acode source import/adaptation completed.
- [ ] Retained dependency and bundled-asset license inventory completed.
- [ ] Third-party notices generated from the final dependency lockfile.
- [ ] About / Open-source licenses screen implemented and verified in APK.
- [ ] Final source and APK distribution reviewed for required notices.

Do not mark the unchecked items complete until their evidence exists. Update this file whenever the upstream revision, dependencies, bundled assets, or distribution contents change.
