# Multi-2D Functional Angled 2.5D Stand View Requirements / Acceptance Checklist

- **Spec ID:** SPEC-multi-2d-functional-25d-v1-V1
- **Spec status:** APPROVED
- **Checklist owner:** Implementation Sub-Agent
- **Implementation under test:** `feat/multi-2d-threejs-25d-slice-v1` (base `468079ddfcac2b69c1db000d5dcf739bfdf11fae`)
- **Date:** 2026-12-01

Use this checklist against the finished implementation. A checked item needs evidence, not assertion.

## Functional requirements

- [ ] FR-1: Offline vendored Three.js MIT ES-module build + OrbitControls + LICENSE.txt + provenance.json (zero CDN, zero npm build, strict-CSP safe) — evidence: pending
- [ ] FR-2: Every new `.js` registered in `SitkaP1.Ui.csproj` and `MultiRoutes.cs` — evidence: pending
- [ ] FR-3: Lazy-load `map/view25d/adapter.js` (and Three.js) only on switch to 2.5D Stand; zero WebGL/Three.js on fresh 2D sessions — evidence: pending
- [ ] FR-4: Exact 9-method `MapRenderer` contract conformance, frozen `MapFrame` consumption, neutral `MapIntent` emission — evidence: pending
- [ ] FR-5: Clean automatic fallback to overhead SVG with quiet inline notice and zero lost selection when WebGL2 is unavailable — evidence: pending
- [ ] FR-6: Angled orthographic camera (~35–45° off vertical), metric scale preserved, orbit/pan/bounded zoom, rack focus via `focusArea` — evidence: pending
- [ ] FR-7: 1:1 coordinate mapping (`xM->X`, `zM->Z`, `elevationOf->Y`), shared ground surface with rack dividers reading authoritative `elevationM` (flat and `CCF_TEST_SYNTHETIC_SLOPE`) — evidence: pending
- [ ] FR-8: Lightweight procedural trees (trunks, conifer cones, broadleaf ellipsoids, snags, stumps, fallen logs), silvicultural markers (selected, Crop double gold, Pending dashed/amber, Approved solid pale-blue), zero decorative RNG, full WebGL resource disposal — evidence: pending
- [ ] FR-9: Raycast picking on crowns/trunks (`select-tree`) and bare ground (`propose-ground-point`) with `<= 5 px` drag threshold — evidence: pending
- [ ] FR-10: Minimal `[ 2D Map | 2.5D Stand ]` top-bar switcher swapping in place with minimal diffs to `main.js`, `multi.html`, `multi.css` — evidence: pending

## Player / user workflow

- [ ] The intended workflow is reachable and understandable.
- [ ] Required feedback, affordances and failure/empty/edge states behave as specified.
- [ ] The implementation does not add unapproved player-facing behaviour.

## Authority and evidence

- [ ] Implementation follows the approved spec and plan.
- [ ] Evidence classifications in the spec remain accurate.
- [ ] No unlabelled pseudo-empirical coefficients or invented ecological claims were introduced.

## Save / backward compatibility

- [ ] Save impact matches the spec (zero Core/save changes).

## Security / write-back

- [ ] Strict CSP preserved; zero external requests; zero new write endpoints.

## Acceptance criteria

- [ ] AC-1: `dotnet build src/Ui/SitkaP1.Ui.csproj` (0 warnings / 0 errors) — evidence: pending
- [ ] AC-2: Vendor SHA-256 integrity check PASS — evidence: pending
- [ ] AC-3: File-boundary check PASS (zero edits to protected paths) — evidence: pending
- [ ] AC-4: `node build/2d-gate/module-graph.mjs` PASS — evidence: pending
- [ ] AC-5: `tests/ui-smoke-multiarea.sh` PASS — evidence: pending
- [ ] AC-6: `tests/view25d-slice/drive-view25d-slice.mjs` PASS at 1920×1080 and 1280×720 (Scenario 1 loop, flat + sloped ground pick, WebGL2 fallback, telemetry) — evidence: pending
- [ ] AC-7: 3 real PNG screenshots saved to evidence root — evidence: pending

## Spec conformance

- [ ] Implementation matches the approved spec.
- [ ] Approved deviations (if any) recorded in `spec.md` and handoff.
- [ ] Unresolved requirements (if any) listed honestly.

## Verdict

- **Spec conformance:** NOT VERIFIED
- **Implementation correctness:** NOT VERIFIED
- **Notes:** Initial approved specification commit prior to implementation.
