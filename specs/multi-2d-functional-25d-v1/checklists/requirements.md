# Multi-2D Functional Angled 2.5D Stand View Requirements / Acceptance Checklist

- **Spec ID:** SPEC-multi-2d-functional-25d-v1-V1
- **Spec status:** VERIFYING
- **Checklist owner:** Implementation Sub-Agent
- **Implementation under test:** `feat/multi-2d-threejs-25d-slice-v1` (base `468079ddfcac2b69c1db000d5dcf739bfdf11fae`, evidence `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201`)
- **Date:** 2026-12-01

## Functional requirements

- [x] FR-1: Offline vendored Three.js MIT ES-module build (`three@0.180.0`) + `OrbitControls.js` + `LICENSE.txt` + `provenance.json` (zero CDN, zero npm build, strict-CSP safe) — evidence: SHA-256 & byte-size check PASS for all 4 vendored files; `drive-view25d-slice.mjs` Z01 confirms zero external requests and zero CSP violations.
- [x] FR-2: Every new `.js` registered in `SitkaP1.Ui.csproj` and `MultiRoutes.cs` — evidence: `node build/2d-gate/module-graph.mjs` PASS (31 modules, 100% route + EmbeddedResource parity) and `dotnet build src/Ui/SitkaP1.Ui.csproj` 0 warnings / 0 errors.
- [x] FR-3: Lazy-load `map/view25d/adapter.js` (and Three.js) only on switch to 2.5D Stand; zero WebGL/Three.js on fresh 2D sessions — evidence: `drive-view25d-slice.mjs` A01/A02 (`reqs=[]`, zero `<canvas>` in 2D) and A03 (`reqs=5` on switch to 2.5D) at 1920×1080 and 1280×720.
- [x] FR-4: Exact 9-method `MapRenderer` contract conformance, frozen `MapFrame` consumption, neutral `MapIntent` emission — evidence: `assertMapRenderer` in `main.js` + `ui-smoke-multiarea.sh` contract assertions (377 passed, 0 failed) + `drive-view25d-slice.mjs` A03–A15.
- [x] FR-5: Clean automatic fallback to overhead SVG with quiet inline notice and zero lost selection when WebGL2 is unavailable — evidence: `drive-view25d-slice.mjs` C01 PASS at both 1920×1080 and 1280×720 (`#view25d-notice` visible, selection `MA-A-001` preserved, SVG visible).
- [x] FR-6: Angled orthographic camera (~35–45° off vertical), metric scale preserved, orbit/pan/bounded zoom, rack focus via `focusArea` — evidence: `drive-view25d-slice.mjs` A03–A07 (`OrthographicCamera`, polar=40°, orbit/pan/zoom/rack focus PASS without clipping underground).
- [x] FR-7: 1:1 right-handed coordinate mapping (`xM->+X` East, `zM->-Z` North, `elevationOf->+Y` Up, avoiding right-handed Three.js reflection relative to the 2D map), shared ground surface with rack dividers reading authoritative `elevationM` (flat and `CCF_TEST_SYNTHETIC_SLOPE`) — evidence: `drive-view25d-slice.mjs` A03b (non-mirrored north-up / east-right screen-space orientation matching 2D SVG) and B01–B03 (`err=0.000 m` on flat ground and `xzErr=0.000 m, yErr=0.000 m` on `CCF_TEST_SYNTHETIC_SLOPE`, horizontal metrics bit-identical).
- [x] FR-8: Lightweight procedural trees (trunks, conifer cones, broadleaf ellipsoids, snags, stumps, fallen logs matching 2D SVG `renderer-svg.js` bearing orientation with east-west default when `windBearing` is non-finite), silvicultural markers (selected, Crop double gold, Pending dashed/amber, Approved solid pale-blue), zero decorative RNG, full WebGL resource disposal — evidence: `test-log-orientation.mjs` PASS (8 finite bearings + 5 non-finite defaults), `drive-view25d-slice.mjs` A08–A16 (constant `geometries=[15,15,15]` across 3 view-switch cycles + explicit `dispose()` review), and visual inspection of 3 PNG screenshots.
- [x] FR-9: Raycast picking on crowns/trunks (`select-tree`) and bare ground (`propose-ground-point`) with `<= 5 px` drag threshold — evidence: `drive-view25d-slice.mjs` A04 (orbit drag never selects), A08–A09 (exact tree pick matches inspector), B01 & B03 (ground pick exact).
- [x] FR-10: Minimal `[ 2D Map | 2.5D Stand ]` top-bar switcher swapping in place with minimal diffs to `main.js`, `multi.html`, `multi.css` — evidence: `git diff --stat` shows minimal surgical hook-ups; `drive-view25d-slice.mjs` A15 confirms zero lost state across 2D <-> 2.5D swaps.

## Player / user workflow

- [x] The intended workflow is reachable and understandable.
- [x] Required feedback, affordances and failure/empty/edge states behave as specified.
- [x] The implementation does not add unapproved player-facing behaviour.

## Authority and evidence

- [x] Implementation follows the approved spec and plan.
- [x] Evidence classifications in the spec remain accurate.
- [x] No unlabelled pseudo-empirical coefficients or invented ecological claims were introduced.

## Save / backward compatibility

- [x] Save impact matches the spec (zero Core/save changes).

## Security / write-back

- [x] Strict CSP preserved; zero external requests; zero new write endpoints.

## Acceptance criteria

- [x] AC-1: `dotnet build src/Ui/SitkaP1.Ui.csproj` (0 warnings / 0 errors) — evidence: PASS (0 Warning(s), 0 Error(s) on SDK 8.0.134).
- [x] AC-2: Vendor SHA-256 integrity check PASS — evidence: PASS on all 4 files in `provenance.json`.
- [x] AC-3: File-boundary check PASS (zero edits to protected paths) — evidence: verified via `git diff --name-only 468079dd..HEAD`.
- [x] AC-4: `node build/2d-gate/module-graph.mjs` PASS — evidence: `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag`.
- [x] AC-5: `tests/ui-smoke-multiarea.sh` PASS — evidence: `OVERALL: PASS (377 passed, 0 failed)`.
- [x] AC-6: `tests/view25d-slice/drive-view25d-slice.mjs` PASS at 1920×1080 and 1280×720 — evidence: `OVERALL: PASS (48 passed, 0 failed)` logged to `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/view25d-slice-edge.log`.
- [x] AC-7: 3 real PNG screenshots saved to evidence root — evidence: `25d-two-rack-overview.png` (236,637 B), `25d-selected-crop-and-pending.png` (284,280 B), `25d-after-fell-and-advance.png` (263,537 B), visually inspected.

## Spec conformance

- [x] Implementation matches the approved spec.
- [x] Approved deviations (if any) recorded in `spec.md` and handoff (none).
- [x] Unresolved requirements (if any) listed honestly (none within slice scope; see handoff Known Limitations).

## Verdict

- **Spec conformance:** PASS
- **Implementation correctness:** PASS
- **Notes:** All First Playable Slice acceptance criteria verified with automated and visually inspected evidence. Independent review/integration gate remains with coordinator/integrator.
