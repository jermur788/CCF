# Multi-2D Renderer Seam & Read-Only Elevation Convention Requirements / Acceptance Checklist

- **Spec ID:** SPEC-multi-2d-renderer-seam-v1-V1
- **Spec status:** VERIFYING
- **Checklist owner:** Primary Implementer
- **Implementation under test:** `feat/multi-2d-renderer-seam-f1f2-v1` (implementation HEAD `6a1c6b8f`, base `7ee308050517a7e0d546fbe0d32d3688a8e351b5`; extends `feat/multi-2d-renderer-seam-v1` from `901a8b3f525159fa78da5daa7f762c6a0a646944`)
- **Date:** 2026-12-01

Use this checklist against the finished implementation. A checked item needs evidence, not assertion. Unchecked items with a stated reason are honest; unexplained gaps are not.

## Functional requirements

- [x] FR-1: `map/contract.js` defines and exports `MAP_RENDERER_METHODS`, `MAP_INTENT_KINDS`, `MAP_CAMERA_COMMANDS`, `DEFAULT_ELEVATION_M`, `elevationOf`, `createMapFrame`, `createMapSelection`, `createMapIntent`, `assertMapRenderer`, `assertMapIntent` — evidence: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js`; verified in `tests/ui-smoke-multiarea.sh` (377/377 PASS) and live Chromium contract evaluation.
- [x] FR-2: `svgRenderer` satisfies `assertMapRenderer(svgRenderer) === svgRenderer`, implements real non-no-op contract methods, and computes zero forestry/ecology/economy — evidence: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js`; verified in `tests/ui-smoke-multiarea.sh` and Chromium (`valid: true`, camera transitions `cam0Fit/cam1Zoomed/cam2Fit`, click intent dispatch).
- [x] FR-3: `map/renderer-svg.js` unexports SVG internal helpers (`resolveMapPoint`, `viewBox`, `usableCentre`, legend/rank/crown helpers) — evidence: only `svgRenderer` and `crownLayerStats` remain exported; asserted in `tests/ui-smoke-multiarea.sh` and Chromium (`leaked: []`).
- [x] FR-4: `main.js` is a clean composition root with zero `getScreenCTM`, `DOMPoint`, `createElementNS`, `viewBox`, SVG namespace strings, or direct non-contract renderer calls — evidence: static grep returned `NONE (0 matches)` for `getScreenCTM|DOMPoint|createElementNS|viewBox|SVG_NS|svgRenderer\.` in `src/Ui/multi/main.js`.
- [x] FR-5: `areaThumb` moved to `map/minimap.js` (`renderAreaThumb`) — evidence: `src/Ui/multi/map/minimap.js` exports `renderAreaThumb`; `main.js` imports and calls it.
- [x] FR-6: All other shared controllers (`store.js`, `panels/*`, `modes/*`, `dialogs/*`) import nothing from `map/renderer-svg.js` — evidence: static grep across `store.js`, `panels/`, `modes/`, `dialogs/` for `renderer-svg` returned `NONE (0 matches)`.
- [x] FR-7: `build/2d-gate/s0c-renderer-callsite-map.json` updated honestly with `directHelperCount: 0` — evidence: `schemaVersion: 2`, `rewrittenCount: 24`, `directHelperCount: 0`, `totalExternalCallSites: 24`.
- [x] FR-8: `tests/ui-smoke-multiarea.sh` asserts the extended `MAP_RENDERER_METHODS` and exercises real contract methods — evidence: updated lines 1553–1578; full suite `OVERALL: PASS (377 passed, 0 failed)`.
- [x] FR-9: Zero new JS modules added under `src/Ui/multi/` (26 modules preserved) — evidence: `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag`.
- [x] FR-10: Read-only `elevationM` exposed on trees, map items, and ground vertices/cells defaulting to `0.0` (omitted when flat) — evidence: `AnnualEngine.cs`, `PlayerMapScene.cs`, `MultiAreaUiReadout.cs`, `MultiApi.View.cs`, `ElevationConventionTests.cs` (`elevation E-01` PASS), live HTTP flat `api/multi/view` check (`!flatText.includes('elevationM')` PASS).
- [x] FR-11: Test-only synthetic linear-slope seam produces non-zero `elevationM` with bit-identical horizontal coords, area, spacing, ecology, and economy — evidence: `GroundElevation.cs`, `ElevationConventionTests.cs` (`elevation E-02`, `E-03` PASS), live HTTP `CCF_TEST_SYNTHETIC_SLOPE` check (`nonZeroTrees=244 nonZeroItems=244 nonZeroCells=383`, 0 horizontal/light/stand mismatches).
- [x] FR-12 (Follow-up F-1): `main.js` builds a complete, read-only, frozen `MapFrame` using existing `store.js` selectors and `svgRenderer.render(frame)` draws strictly from `frame` — evidence: `buildMapFrame()` + `buildAreaFrame()` + `buildLegendFrame()` in `src/Ui/multi/main.js`, `createMapFrame()` in `src/Ui/multi/map/contract.js`, `renderer-svg.js` consumes only `lastFrame` and internal DOM/camera state; verified by 377/377 `ui-smoke-multiarea.sh`, live Chromium fast-path check (`fillsDelta=0, stepsDelta=3, cameraAliasDelta=1`), and 102/102 byte-exact HTML parity vs `7ee30805`.
- [x] FR-13 (Follow-up F-2): All `store.state` mutations removed from `map/renderer-svg.js`; `main.js` / `store.js` own shared state and renderer proposes camera updates via `camera-change` `MapIntent` — evidence: `commitFocusArea`, `setLegendExpandedState`, `chooseTree`/`chooseJuvenile`/`closeInspection`, and `handleMapIntent` (`CAMERA_CHANGE`) in `src/Ui/multi/main.js`; verified by runtime non-mutation invariant in `tests/ui-smoke-multiarea.sh` and live Chromium `stateUntouched=true`.
- [x] FR-14 (Follow-up F-1/F-2): `map/renderer-svg.js` imports nothing from `store.js` (or `api.js`), has zero `state.` reads/writes, and zero `hooks.` calls — evidence: all three hard-gate greps + bonus `api`/`hooks.` grep return empty output on `src/Ui/multi/map/renderer-svg.js`; `node build/2d-gate/module-graph.mjs` PASS (26 modules, acyclic).

## Player / user workflow

- [x] Existing overhead SVG map renders and behaves identically with zero new visuals — evidence: Chromium screenshots at 1920×1080 and 1280×720 inspected (`/tmp/ccf-renderer-seam-verify/evidence/selected-1920x1080.png`, `selected-1280x720.png`).
- [x] Tree selection, tree inspection, Work Plan (draft → commit), and annual advance verified at 1920×1080 and 1280×720 — evidence: `BROWSER-VERIFY SUMMARY: PASS (failures=0)` with zero console errors, zero uncaught exceptions, zero HTTP 4xx/5xx, zero server stderr.
- [x] No unapproved player-facing behaviour added.

## Authority and evidence

- [x] Implementation follows the approved spec and plan.
- [x] Synthetic slope is explicitly labelled synthetic test-only; no ecological claims introduced.

## Save / backward compatibility

- [x] No save-schema change; `src/Core/Phase1/**` untouched; `Phase1Save.Tests` (104/104 PASS standalone) and v2 golden save SHA-256 unchanged (`c0ea8a460d9ebee53dc6e2f03bd88c72032d2916fa9614f1fc370532b5b7bee7`).

## Security / write-back

- [x] No new write endpoints or external dependencies; `CCF_TEST_SYNTHETIC_SLOPE` is a read-only test-only environment seam (returns `Flat` when unset or malformed).

## Acceptance criteria

- [x] AC-1: `dotnet build MultiRackSitkaP1Lab.sln` (and `src/Ui/SitkaP1.Ui.csproj`) on SDK 8.0.133 — 0 warnings / 0 errors — evidence: exit 0, `0 Warning(s), 0 Error(s)` on both builds.
- [x] AC-2: `SitkaP1.Core.Tests` and `Phase1Save.Tests` pass — evidence: `375/375 passed, 0 failed` (Core.Tests); `104/104 passed, 0 failed` (Phase1Save.Tests standalone; note pre-existing `NB1c` thread-order flake occurred inside `2d-gate.sh` `unshare -rn` on untouched `Phase1.Save.Tests`, documented honestly in handoff).
- [x] AC-3: `node build/2d-gate/module-graph.mjs` passes (26 modules) — evidence: exit 0, `MODULE-GRAPH PASS: 26 modules`.
- [x] AC-4: `tests/ui-smoke-multiarea.sh` passes — evidence: exit 0, `OVERALL: PASS (377 passed, 0 failed)`.
- [x] AC-5: Static audit + `directHelperCount: 0` confirmed — evidence: 0 matches in shared controllers and `main.js`, `s0c-renderer-callsite-map.json` `directHelperCount: 0`.
- [x] AC-6: All 9 frozen simulation baselines/hashes unchanged (verbatim comparison) — evidence: 9/9 anchors + `v2Golden` + `wwwrootTreeId` (`dabdbd7fa07cd01148af14464c45ceea02548378`) MATCH verbatim.
- [x] AC-7: Targeted browser checks at 1920×1080 and 1280×720 pass — evidence: `BROWSER-VERIFY SUMMARY: PASS (failures=0)` in `/tmp/ccf-renderer-seam-verify/evidence/`.
- [x] AC-8: Forbidden paths have zero diff from `901a8b3f525159fa78da5daa7f762c6a0a646944` — evidence: `FORBIDDEN_VIOLATIONS: 0 []`.
- [x] AC-9 (Follow-up F-1/F-2): Three zero-coupling greps on `src/Ui/multi/map/renderer-svg.js` return empty output — evidence: `from '.*store` (0 matches), `state\.[A-Za-z_]` (0 matches, down from 107), `(^|[^A-Za-z0-9_])state\s*=` (0 matches).
- [x] AC-10 (Follow-up F-1/F-2): Zero derived forestry/ecology/economy selectors re-implemented in `renderer-svg.js`; all evaluated in `main.js` into `MapFrame` — evidence: static audit of `renderer-svg.js` confirms zero selector definitions/imports; zero edits to `store.js`; pure geometry helper `worldFromMap` only.
- [x] AC-11 (Follow-up F-1/F-2): Headless Chromium DOM & pixel parity at 1920×1080 and 1280×720 against base `7ee30805` passes with zero visual/behavioural drift and zero `src/Core/**` diff — evidence: 36/36 `drive-parity` HTML byte-identical (`IDENTICAL=36, DIFFERENT=0`), 66/66 `camera-drive` HTML byte-identical after normalizing random 12-hex `<dt>Session</dt>` prefix (`IDENTICAL=66, DIFFERENT=0`), PNG pixel diffs within Chromium self-noise floor (`0 px` on static states, `max base-vs-head=43 px <= self-noise=64 px` on `ma-1_1920x1080`), 0 console/page errors, 0 server stderr, `CORE_DIFF: 0 []`.

## Spec conformance

- [x] Implementation matches the approved spec.
- [x] Any deviations recorded in `spec.md` and the handoff (none).
- [x] Unresolved requirements listed, not hidden (none; independent review & integration pending).

## Verdict

- **Spec conformance:** PASS (task-branch self-check; awaiting independent review)
- **Implementation correctness:** PASS (task-branch bounded verification; `s0c-parity` NOT RUN on Linux host lacking Windows node/Edge; `2d-gate.sh --headless-only` stopped in G2 on pre-existing untouched `NB1c` flake under `unshare -rn`)
- **Notes:** State: `IMPLEMENTED ON TASK BRANCH`, `NOT INTEGRATED`, `NOT ACCEPTED`.
