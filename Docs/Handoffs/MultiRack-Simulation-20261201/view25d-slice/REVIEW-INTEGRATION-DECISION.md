# REVIEW / INTEGRATION DECISION — Angled 2.5D Stand View (Three.js First Playable Slice)

Independent read-only review. The reviewer did not write this code and did not rely on the implementer's report: every result
below comes from a run or a file read at the reviewed HEAD. No merge, no source edit, no push to `integration/2d-sim` or `main`.

```text
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G2 ACCEPTANCE (slice behaviour + trunk build/2d-gate.sh) and G3 MEASUREMENT INTEGRITY (the build/2d-gate/module-graph.mjs change)
  - G2: FAIL. Trunk gate build/2d-gate.sh at HEAD exits 1 in G2 (multi.css trailing LF). Every slice behaviour check passes.
  - G3: FAIL on one sub-check. The gate change is bounded and does not weaken checks on non-vendor modules,
        but a vendor module can still import outside vendor/ with a side-effect import.
Reviewed branch: feat/multi-2d-threejs-25d-slice-v1 (reviewed in review/multi-2d-threejs-25d-slice-v1, created at the candidate)
Reviewed HEAD: b2aa4930ea16b2200d4a4939b22f55387048f3b0
Base: 468079ddfcac2b69c1db000d5dcf739bfdf11fae (= origin/integration/2d-sim at review time)
Context commit: cbf3a6185754a33f4a75b96f8fe775d0041b72a1
SPEC (SPEC REQUIRED):
- ID / status: SPEC-multi-2d-functional-25d-v1-V1. spec.md and plan.md say APPROVED; tasks.md and checklists/requirements.md say VERIFYING (inconsistent, see O-6)
- Conformance: FAIL. FR-8 fails on one point: windthrow log orientation contradicts engine data (R-3).
  FR-1..FR-7, FR-9 and FR-10 PASS. Owner approval of the spec text: NOT VERIFIED independently (see I).
Reasons:
1. Trunk 2d-gate G2 FAIL, caused by this branch. HEAD multi.css ends with a trailing LF (base did not). The retained
   post-s0-live-serving rule (build/2d-gate.sh:1039-1040) rejects it with
   "post-s0-live-serving: multi.css violated BOM/CR/no-trailing-LF rule" -> "GATE G2 FAIL ... VERDICT: FAIL (exit=1)".
   The base control run passes G0-G7. HEAD with only that one byte removed (diagnostic, in a disposable clone)
   also passes G0-G7. So this is the only trunk-gate blocker.
2. Module-graph G3 gap. In the new vendor branch (module-graph.mjs:207-235), vendorFromRe only matches `import ... from` and
   `export ... from`. A side-effect import passes the gate even when it escapes vendor/ or is an https URL:
   `import '../../../store.js';` and `import 'https://...';` (probes P01/P02, rc=0).
   The brief's G3 criterion "vendor specifier that escapes vendor/ ... must fail" is therefore not fully met.
   All 23 other mutants were killed (M01-M23).
3. 2.5D windthrow fallen logs lie 90 degrees off the engine's storm bearing. geometry.js:645-647 sets yaw = windBearing
   about +Y and applies it to a log whose long axis is +X (geometry.js:197-198, 759-764). With +X = east and +Z = north,
   bearing 0 draws an E-W log; bearing 90 draws a N-S log. The 2D renderer (renderer-svg.js:921-923) and the inspector
   text "storm blew towards N deg" draw it correctly. Shown by replaying the transform with the vendored three.core.
4. Everything else reproduced and passes: build 0/0, module-graph PASS (31), ui-smoke-multiarea 377/0, view25d driver 48/0,
   vendor bytes identical to the official three@0.180.0 npm tarball, contract change purely additive (0/144 behavioural
   differences), zero boundary violations, and an independent 14/14 Edge probe (details below).
Required fixes / remaining gates:
- RF-1 (blocking G2): remove the trailing LF from Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css (keep no-BOM/no-CR),
  then re-run build/2d-gate.sh at the new HEAD.
- RF-2 (blocking G3): make module-graph.mjs vendor parsing also cover side-effect imports (`import '<spec>'` / `import"<spec>"`),
  using the same relative/.js/inside-vendor/exists/route checks. Add mutants for P01/P02 (expect exit 1).
- RF-3 (FR-8): map compass bearing to a Three.js yaw that matches the 2D map. For a log whose long axis is local +X,
  yaw = (90 - windBearing) deg about +Y gives bearing 0 -> +Z (north) and 90 -> +X (east). Add a driver or unit check
  for one non-null bearing.
- Remaining gates after the fixes: full build/2d-gate.sh including browser tier B (--browser), build/2d-gate/selftest.sh
  (gate code changed; not run by this review), re-run of the view25d driver, and a delta re-review of RF-1..RF-3.
Integration target: integration/2d-sim — NOT MERGED
Integrated HEAD: n/a
Post-integration verification: NOT RUN
```

## Reproduced commands and results

All commands were run in `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-ThreeJs25D-Slice-Review-20261201` with
`PATH=/home/jer/.dotnet:$PATH` (SDK 8.0.134), node v26.14.0, and Windows Edge headless over CDP with SwiftShader WebGL2.
TMPDIR and all evidence were outside the repo. The worktree stayed clean throughout (`git status --porcelain` empty after
every step). Its `.p0ref/` was never written: the trunk-gate runs used separate `--shared` sparse clones and a read-only
seed copy with sha256 `9a99f781...`.

| # | Command | Result |
|---|---|---|
| 1 | `git rev-parse HEAD`; `git merge-base --is-ancestor 468079dd HEAD`; `git status --porcelain`; `git diff --shortstat 468079dd..HEAD` | PASS: `b2aa4930...`, ancestor rc=0, clean, 3 commits, **21 files, 5129 insertions(+), 8 deletions(-)**. origin/integration/2d-sim = 468079dd, origin/main = bdeb6a32 (unchanged) |
| 2 | `dotnet build src/Ui/SitkaP1.Ui.csproj --disable-build-servers --no-incremental` | PASS: **0 Warning(s), 0 Error(s)** (SDK 8.0.134; the spec's AC-1 names 8.0.133, see O-7) |
| 3 | `node build/2d-gate/module-graph.mjs <out.json>` | PASS: `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 4 | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>/ui-smoke` | PASS: **377 passed, 0 failed** |
| 5 | `bash tests/view25d-slice/run-view25d-slice-edge.sh <ev>/view25d` | PASS: **48 passed, 0 failed** (1920x1080 + 1280x720, flat + `CCF_TEST_SYNTHETIC_SLOPE=slopeX=0.15,slopeZ=0.05,base=10`). Telemetry: switchGeometries [15,15,15]; 0.64 ha / 1344 living / 5 racks, **rendered 538 trees on 2 racks**, render median 0.7 / 0.3 ms, pick median 0.4 / 0.3 ms, 8 draw calls, 28,808 tris, 0 WebGL errors |
| 6 | sha256 + size of every file in `map/view25d/vendor/` vs `provenance.json`, and vs `https://registry.npmjs.org/three/-/three-0.180.0.tgz` (tarball sha1 `b930cabf...` = registry `dist.shasum`) | PASS: 4/4 match provenance. three.core.min.js, three.module.min.js and LICENSE are **byte-identical to upstream**. OrbitControls.js differs from upstream only at line 12: `} from 'three';` -> `} from './three.module.min.js';` (documented in provenance `patchNote`). MIT licence text present. 0 `eval`/`new Function`. The only vendor-internal import is `from"./three.core.min.js"` |
| 7 | `git diff --name-only 468079dd..HEAD` filtered for Assets/, Packages/, ProjectSettings/, src/Core/, src/Ui/wwwroot/, roadmap, .gitattributes/.lfsconfig/.gitignore; plus a scope allow-list filter | PASS: 0 protected hits, 0 files outside the allowed set, no mode changes, no binaries, `git diff --check` clean. No frozen-anchor source files (`tests/Core.Tests/*`, `src/Core/*`) touched |
| 8 | **Trunk gate** `build/2d-gate.sh --base 468079dd --p0ref-dir <seed> --headless-only` in a `--shared` sparse clone at HEAD | **FAIL**: G0/G1 PASS. G2: Core 375/375, Save 104/104, ui-smoke-multiarea 377/0, ui-smoke 250 + 4 known T0 drift, cli-safety 23/0, build-output-safety PASS, p0-isolation PASS, then `post-s0-live-serving: multi.css violated BOM/CR/no-trailing-LF rule` -> **GATE G2 FAIL**, G3-G7 NOT RUN, `VERDICT: FAIL (exit=1)` |
| 9 | Same gate at base 468079dd (control) | G0-G7 PASS, `VERDICT: PARTIAL (exit=5; --headless-only browser tier skipped)` |
| 10 | Same gate at HEAD + a diagnostic commit that strips only the multi.css trailing LF (disposable clone only; never pushed) | G0-G7 PASS (post-s0-live-serving PASS with 31 ES modules byte-identical live; G3 9/9 anchors PASS; G7 PASS), `VERDICT: PARTIAL (exit=5)` |
| 11 | Module-graph mutation driver (24 mutants + 4 probes on scratch copies outside the repo; `--modules/--routes/--csproj/--html`) | 23/23 expected-fail mutants KILLED, control PASS. Probes P01-P04 PASS the gate (see A) |
| 12 | Contract differential (base vs HEAD `map/contract.js` imported side by side in node) | PASS: all base exports and constants identical. `assertMapRenderer`, `createMapFrame`, `createMapSelection` and `elevationOf` have identical source. **0 differences over 144 create/assert cases** for every pre-existing kind with valid and hostile payloads. The 3 new kinds are rejected at base and validated at HEAD |
| 13 | Independent Edge CDP probe `v25r-probe.mjs` (1600x900, fresh profile, own plot seed 777) | PASS **14/14** (R01-R13, below). Server stderr empty |
| 14 | Fallen-log axis replay `v25r-logaxis.mjs` (vendored three.core) | FAIL (R-3): bearing 0 -> axis compass 90/270; bearing 90 -> 180/0. 2D SVG: bearing 0 -> 0, 90 -> 90 |

## Substance review

**A. Gate integrity (G3): bounded, but with one gap. FAIL until RF-2 is fixed.**
- `ALLOWED_LAZY_IMPORTS` permits exactly `main.js -> map/view25d/adapter.js` (module-graph.mjs:66-69). Each `import(` in an
  allow-listed module must be a single-quoted relative `.js` literal that resolves into the allow-set, exists, and has a route.
  The edge is added to the graph, so reachability and acyclicity cover the lazy subgraph.
- Killed mutants: dynamic import in a non-allow-listed module (inspector.js M01, geometry.js M02) and in a vendor module (M03).
  Lazy specifier not allow-listed (M04), an extra lazy import of `./store.js` (M05, the same tamper as selftest C27),
  template literal (M06), computed expression (M07), bare `three` (M08). Missing lazy target (M09/M10), lazy target without
  a route (M11). Vendor specifier escaping vendor/ (M12, M13), bare (M14), absolute (M15), https (M16), missing target (M17),
  routeless target (M18). Cycle (M19), unreachable routed module (M20), a second `<script>` (M21), re-export (M22),
  CR byte (M23).
- The reachability (dfs + `unreachable`), acyclicity and one-script-tag code is byte-unchanged in the diff. It still applies
  to all 31 modules (M19-M21 killed).
- **Gap (RF-2):** module-graph.mjs:210 `vendorFromRe` requires `from`, so side-effect imports in vendor files are never
  checked. P01 `import 'https://cdn.example.invalid/x.js';` and P02 `import '../../../store.js';` added to OrbitControls.js
  both give `MODULE-GRAPH PASS` (rc=0). Before this change, every `.js` under `multi/` was held to the strict static named-import
  rule, which would have rejected both. The runtime CSP `script-src 'self'` would block P01, but not P02.
- Non-blocking (O-2): the gate does not enforce lazy loading. A static `import { Scene } from './map/view25d/vendor/three.module.min.js'`
  or a static import of adapter.js in main.js passes (P03/P04). FR-3 is enforced only by the Edge driver (A01) and my R01.
  The gate also does not check vendor hashes against provenance.json (O-3).

**B. Contract change: PASS (purely additive).** contract.js only adds 3 kinds and their validation. `point-click` shares a
branch with `propose-ground-point`. Its error message is now `intent.kind + ' MapIntent ...'`, which gives the same text for
point-click. The differential (row 12) found 0 behavioural differences. `MAP_RENDERER_METHODS` is unchanged, so the SVG
renderer is unaffected (ui-smoke-multiarea 377/0; R09 shows byte-identical `#map` outerHTML).
view25d imports only `./vendor/*`, `../contract.js` and `./geometry.js` (adapter.js:5-8, geometry.js:4-5). It has no
store/api import, no fetch, no storage and no `Math.random`. It emits only `select-tree`, `propose-ground-point`
(adapter.js:467-484) and `camera-change` via the existing camera flow.
Note: adapter.js:667-678 exposes a 10th method, `getDiagnostics`. `assertMapRenderer` accepts it, but the spec says
"exact 9" (O-4).

**C. Scope discipline: PASS.** All new runtime code is under `src/Ui/multi/map/view25d/**`. main.js is +139/-2: the two
removed lines are `const mapRenderer` -> `let mapRenderer`, and the POINT_CLICK guard extended to the new kinds, with no
reformatting. multi.html is +6/-0. multi.css appends 1 comment + 10 rules (+12/-1; the -1/+1 pair is the old last line gaining a newline,
which is RF-1). MultiRoutes.cs and SitkaP1.Ui.csproj only add 5 asset registrations each. The rest is gate, tests, spec
and handoff. Nothing else changed.

**D. Behaviour (from my runs): PASS.**
- Lazy load: the fresh 2D session made 0 view25d/three requests, had 0 resource entries and 0 canvases (R01, A01). The
  switch loaded exactly 5 modules.
- Camera: OrthographicCamera, polar 40 deg (A03, R02). Orbit/pan/zoom/rack focus work (A04-A07). Zoom is clamped to
  [0.45, 8] after 30 wheel-outs and 40 wheel-ins. At max-polar orbit the polar is 79.2 deg with camY 26.23 > target 0,
  i.e. above ground (R13; screenshot `review-extreme-orbit.png`).
- Inspector: shows the engine values for the clicked tree (MA-A-0127 "DBH19.7 cm Height14.2 m", A09).
- Workflow: Crop -> double gold ring + collar (A10). Add -> dashed Pending ring (A11). Approve -> solid ring, dashed=0
  (A12). Execute -> stump, deathCause=fell (A13). Advance -> year 1, 0 WebGL errors (A14).
- Back to 2D: identical year/selection/crops/living (A15). After 21 toggles the `#crowns` symbols and the whole `#map`
  outerHTML are byte-identical to a fresh 2D render with the same selection (R09).
- An unsent Fell draft survives 2D->2.5D (R02), the WebGL2 fallback (R10) and recovery (R11). Selection is never lost.

**E. Picking: PASS.**
- Crown raycast selects the frontmost tree (A08/A09, R05a).
- Trunk raycast at 0.6 m works where a trunk is unoccluded: 2/128 at the fit view of a 98%-cover stand (126 occluded by
  crowns, as expected). A real trunk click selected MA-A-0001 (R04).
- Ground click in Select Tree mode leaves the selection unchanged and announces "No tree at this point — the selection is
  unchanged." (R06).
- Drag threshold: 4 px travel = click (R05a); 9 px = orbit, no selection (R05b). adapter.js:16 sets `DRAG_THRESHOLD_PX = 5`.
- Ground pick: flat err 0.000 m, elev 0.000 (B01). On the slope: xzErr 0.000 m, yErr 0.000 m, y=11.75; horizontal metrics
  bit-identical to flat (B02/B03).

**F. WebGL fallback: PASS.** With `getContext('webgl2')` forced to null, the page stays in 2D: 2D is aria-pressed, the SVG
is visible, and there is no canvas or modal. A `role=status` notice reads "2.5D Stand view unavailable (WebGL2 unavailable)
— staying in 2D Map." Selection and the unsent draft are kept, and SVG crowns are unchanged (C01 and R10). Restoring WebGL2
-> 2.5D mounts and the notice clears (R11). A real `WEBGL_lose_context` loss returns to 2D automatically with a notice and
0 page errors (R12).

**G. Resource hygiene: PASS.**
- Within one mount, 25 selection-driven rebuilds kept geometries at 11 -> [11] (R07).
- 20 toggles: geometries per mount [11], always exactly 1 canvas, 0 errors, 0 WebGL "too many contexts" warnings (R08).
- Code: `buildStandScene().dispose()` disposes every InstancedMesh plus all dynamic geometries/materials (geometry.js:829-838).
  `destroy()` disposes controls, the build, the shared primitives and the renderer, and removes the listeners
  (adapter.js:576-621).
- Caveat: `renderer.info.memory` is per WebGLRenderer, so the cross-toggle counts in A16 and R08 cannot see leaks in old
  contexts. R07 and the code read carry this item.

**H. Forestry/economy math: PASS, with presentation constants to label (O-5).**
- No basal-area, volume, price, spacing, competition, light, canopy or growth math. No `Math.random`; the only Math use is
  geometric. Stem quality, taper defects and branching are not modelled.
- `crownBaseRatio` species fallbacks (geometry.js:11-18) are labelled presentation abstractions in the code and the spec.
- Unlabelled presentation constants: fallback dbh 18 cm / height 14 m / crown r 1.5 m when a field is missing (geometry.js:494-497),
  snag height 0.78xH (geometry.js:522), log length 0.52xH capped at 12 m and radius 0.48xDBH (geometry.js:643-644),
  stump 0.48 m (geometry.js:515).
- Non-windthrow logs use an FNV-hash pseudo-random azimuth (geometry.js:30-39, 647). It is deterministic, not RNG, but it
  differs from the 2D schematic, which points east (renderer-svg.js:919-925).

**I. Spec conformance: FAIL on FR-8 (R-3); everything else PASS.**
- The spec matches the requirements as stated in the brief: isolated adapter + vendored Three.js, angled orthographic camera,
  procedural geometry from engine dimensions, raycast picking, 2D/2.5D toggle, and the out-of-scope list in Non-goals.
- Its authority line ("owner-approved 2026-12-01 dispatch") is consistent with the coordinator brief. The reviewer cannot
  verify owner approval independently: NOT VERIFIED.
- Status fields disagree: APPROVED in spec.md/plan.md vs VERIFYING in tasks.md/checklist (O-6).
- The checklist marks FR-8 verified "by visual inspection of 3 PNG screenshots". But screenshot 3 does not visibly show the
  cut stump (see J), and the windthrow orientation was never exercised.

**J. Visual (the 3 original PNGs, opened and viewed):**
- `25d-two-rack-overview.png`: a real angled orthographic 3D stand of instanced green conifer cones and brown trunks over a
  very dark ground plate with a pale rack-boundary outline, plus the 2D/2.5D toggle (2.5D pressed), compass, scale bar
  "10 m" and minimap. The ground is barely distinguishable from the background and the rack divider is hard to see (O-8).
- `25d-selected-crop-and-pending.png`: a white/gold canopy-top ring on the reference tree (selected + Crop), a dashed amber
  canopy-top ring on the competitor, and the competitor's crown tinted ochre (PendingFell). The panel reads "1 Fell pending".
  The ground rings are hidden by the dense canopy; the canopy-top halos carry the marker.
- `25d-after-fell-and-advance.png`: Year 1, "No queued work", 7 natural deaths, and the Crop/selected ring still shown.
  **The cut stump is not visible** (occluded by the canopy), and one fallen-log sliver pokes out past the rack edge on the
  right. The stump exists in telemetry (stumps=1) but is not visually evidenced (O-9).
- My `review-extreme-orbit.png` shows a close, near-horizontal view of trunks and crowns standing on the ground, with
  correct inspector values (MA-A-0025 DBH 23.4 cm, H 16.5 m).

## Claims I could not reproduce or found overstated
- "0.64 ha / 1,344-tree telemetry": the run measured **538 rendered trees on 2 racks** (`counts.living=538, groundAreas=2`),
  i.e. the 2-rack visible window, not 1,344 trees (O-1).
- "geometries [15,15,15] proves zero leak": each mount creates a new WebGLRenderer, so this count cannot show leaks across
  contexts (see G).
- All other numeric claims reproduced exactly: HEAD, 3 commits/21 files/5,129 insertions, 0/0 build, 31 modules, 377/0,
  48/0, vendor hashes, 0 boundary violations, 3 PNGs (byte sizes differ by +11..+39 B on my re-run, as expected for new
  screenshots).
- Implicit claim "integration-ready": the trunk gate fails (Reason 1).

## Non-blocking observations
- O-1 Telemetry wording overstates scale (538 rendered trees, not 1,344).
- O-2 Gate does not enforce lazy loading (P03/P04); consider forbidding static imports of `map/view25d/**` from non-view25d modules.
- O-3 No automated check of vendor bytes against provenance.json.
- O-4 adapter exposes a 10th method `getDiagnostics`; the spec says "exact 9". Either document it as test-only or keep it off the renderer object.
- O-5 Label the presentation constants in H as presentation abstractions (code comment + spec Evidence classification),
  and consider matching the 2D east-pointing schematic for logs without a bearing.
- O-6 Spec status inconsistent (APPROVED vs VERIFYING). The handoff HEAD field is a placeholder.
- O-7 AC-1 names SDK 8.0.133; the implementer and the reviewer both built with 8.0.134.
- O-8 Ground/divider contrast is low in the default view.
- O-9 Add a screenshot or camera framing that actually shows the post-Execute stump and log.
- O-10 The verification renderer is SwiftShader (software WebGL2). Real-GPU behaviour is NOT TESTED.

## NOT TESTED
- Trunk gate browser tier B (`--browser`). `build/2d-gate/selftest.sh` (~45-60 min; C27's tamper was reproduced as M05).
- Windthrow logs in a live session (the defect is shown by transform replay, not a live storm).
- Real-GPU Edge, touch input, keyboard/Shift-drag pan, Plant/Spot/Inspect Cell placement beyond the Plant ground-pick
  (B01/B03), save/load while in 2.5D. Unity: not applicable (no Unity paths touched).

## Evidence produced (this review)
Root: `/home/jer/Development/CCF-Multi-2D-ThreeJs25D-Evidence-20261201/review-repro/` (the implementer's originals at the
evidence root were not modified)
- `01-git.log`, `02-build.log`, `03-module-graph.log` + `03-module-graph.json`, `04-ui-smoke.console.log` + `ui-smoke/ui-smoke-multiarea.txt`
- `05-view25d.console.log` + `view25d/{view25d-slice-edge.log, telemetry-1920x1080.json, telemetry-1280x720.json, 25d-*.png}`
- `06-gate-mutants.log` + `gate-mutants/mutants.json`; `07-vendor.log`; `08-upstream.log` + `upstream-three-0.180.0/three-0.180.0.tgz`
- `09-contract-diff.log` + `contract-diff/`; `10-log-axis.log`; `12-boundary.log`
- `probe/{probe.log, review-probe-results.txt, review-extreme-orbit.png}`
- `2d-gate/{gate-head.log, gate-base.log, gate-head-lfdiag.log, ev-head/, ev-base/, ev-head-lfdiag/}`
- `scripts/` (every script used: s1..s12, v25r-probe.mjs/.sh, v25r-logaxis.mjs, s6-mutants.py, s9 contract diff)

## Provenance
- Requested: independent review sub-agent, dispatched by the T3 coordinator thread `5031c575-3b02-4356-acae-62af131f5a8b` (model/effort not specified in the brief)
- Selected / Resolved / Executed: Claude Opus 5.5 (`claude-opus-5-5`) via Claude Code in T3 Code; effort = the session default (not overridden)
- Reviewer thread id: not exposed to this session (child of coordinator `5031c575-3b02-4356-acae-62af131f5a8b`)
- Review date: 2026-12-01
