# Multi-2D Renderer Seam & Read-Only Elevation Convention Requirements / Acceptance Checklist

- **Spec ID:** SPEC-multi-2d-renderer-seam-v1-V1
- **Spec status:** APPROVED
- **Checklist owner:** Primary Implementer
- **Implementation under test:** `feat/multi-2d-renderer-seam-v1` (base `901a8b3f525159fa78da5daa7f762c6a0a646944`)
- **Date:** 2026-12-01

Use this checklist against the finished implementation. A checked item needs evidence, not assertion. Unchecked items with a stated reason are honest; unexplained gaps are not.

## Functional requirements

- [ ] FR-1: `map/contract.js` defines and exports `MAP_RENDERER_METHODS`, `MAP_INTENT_KINDS`, `MAP_CAMERA_COMMANDS`, `DEFAULT_ELEVATION_M`, `elevationOf`, `createMapFrame`, `createMapSelection`, `createMapIntent`, `assertMapRenderer`, `assertMapIntent` — evidence:
- [ ] FR-2: `svgRenderer` satisfies `assertMapRenderer(svgRenderer) === svgRenderer`, implements real non-no-op contract methods, and computes zero forestry/ecology/economy — evidence:
- [ ] FR-3: `map/renderer-svg.js` unexports SVG internal helpers (`resolveMapPoint`, `viewBox`, `usableCentre`, legend/rank/crown helpers) — evidence:
- [ ] FR-4: `main.js` is a clean composition root with zero `getScreenCTM`, `DOMPoint`, `createElementNS`, `viewBox`, SVG namespace strings, or direct non-contract renderer calls — evidence:
- [ ] FR-5: `areaThumb` moved to `map/minimap.js` (`renderAreaThumb`) — evidence:
- [ ] FR-6: All other shared controllers (`store.js`, `panels/*`, `modes/*`, `dialogs/*`) import nothing from `map/renderer-svg.js` — evidence:
- [ ] FR-7: `build/2d-gate/s0c-renderer-callsite-map.json` updated honestly with `directHelperCount: 0` — evidence:
- [ ] FR-8: `tests/ui-smoke-multiarea.sh` asserts the extended `MAP_RENDERER_METHODS` and exercises real contract methods — evidence:
- [ ] FR-9: Zero new JS modules added under `src/Ui/multi/` (26 modules preserved) — evidence:
- [ ] FR-10: Read-only `elevationM` exposed on trees, map items, and ground vertices/cells defaulting to `0.0` (omitted when flat) — evidence:
- [ ] FR-11: Test-only synthetic linear-slope seam produces non-zero `elevationM` with bit-identical horizontal coords, area, spacing, ecology, and economy — evidence:

## Player / user workflow

- [ ] Existing overhead SVG map renders and behaves identically with zero new visuals.
- [ ] Tree selection, tree inspection, Work Plan (draft → commit), and annual advance verified at 1920×1080 and 1280×720.
- [ ] No unapproved player-facing behaviour added.

## Authority and evidence

- [ ] Implementation follows the approved spec and plan.
- [ ] Synthetic slope is explicitly labelled synthetic test-only; no ecological claims introduced.

## Save / backward compatibility

- [ ] No save-schema change; `src/Core/Phase1/**` untouched; `Phase1Save.Tests` and v2 golden save SHA-256 unchanged.

## Security / write-back

- [ ] No new write endpoints or external dependencies; `CCF_TEST_SYNTHETIC_SLOPE` is a read-only test-only environment seam.

## Acceptance criteria

- [ ] AC-1: `dotnet build MultiRackSitkaP1Lab.sln` on SDK 8.0.133 — 0 warnings / 0 errors — evidence:
- [ ] AC-2: `SitkaP1.Core.Tests` and `Phase1Save.Tests` pass — evidence:
- [ ] AC-3: `node build/2d-gate/module-graph.mjs` passes (26 modules) — evidence:
- [ ] AC-4: `tests/ui-smoke-multiarea.sh` passes — evidence:
- [ ] AC-5: Static audit + `directHelperCount: 0` confirmed — evidence:
- [ ] AC-6: All 9 frozen simulation baselines/hashes unchanged (verbatim comparison) — evidence:
- [ ] AC-7: Targeted browser checks at 1920×1080 and 1280×720 pass — evidence:
- [ ] AC-8: Forbidden paths have zero diff from `901a8b3f525159fa78da5daa7f762c6a0a646944` — evidence:

## Spec conformance

- [ ] Implementation matches the approved spec.
- [ ] Any deviations recorded in `spec.md` and the handoff.
- [ ] Unresolved requirements listed, not hidden.

## Verdict

- **Spec conformance:** NOT VERIFIED (pending implementation)
- **Implementation correctness:** NOT VERIFIED (pending implementation)
- **Notes:** Checklist initialized with opening spec quartet.
