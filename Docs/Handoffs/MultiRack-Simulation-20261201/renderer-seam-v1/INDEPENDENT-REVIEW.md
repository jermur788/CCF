# MULTI-2D-RENDERER-SEAM-V1 — Independent Review

- **Role:** Independent reviewer (did not author the reviewed code, tests or spec quartet)
- **Review date:** 2026-12-01
- **Reviewed branch / HEAD:** `feat/multi-2d-renderer-seam-v1` @ `7ee308050517a7e0d546fbe0d32d3688a8e351b5` (`origin` matched on fetch)
- **Base:** `901a8b3f525159fa78da5daa7f762c6a0a646944` (`origin/integration/2d-sim`, unchanged on fetch); `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched)
- **Review branch:** `review/multi-2d-renderer-seam-v1` (docs-only; this file is the only change)
- **Task packet:** `/media/jer/Files/CCF/Orchestration/Multi-2D-RendererSeam-20261201/packet-REVIEWER.md`
- **Host:** native Linux, .NET SDK 8.0.133, Node v26.14.0, Chromium `/usr/bin/chromium`. No Windows Node or Microsoft Edge. Lane volume `/media/jer/ZX20` is **exFAT** (no symlinks).
- **Evidence (outside the repo):** `/tmp/ccf-seam-review/` (logs, scratch harnesses under `scripts/`, captures under `views/`, `parity/`, `cam/`, `gate1/`)

## 1. INTEGRATION DECISION

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 (independent task-branch review of feat/multi-2d-renderer-seam-v1; NOT an integration verdict — 2d-gate.sh G3–G7 and the Windows/Edge parity oracle were NOT RUN in-gate on this host, see Required fixes / remaining gates)
Reviewed branch: feat/multi-2d-renderer-seam-v1
Reviewed HEAD: 7ee308050517a7e0d546fbe0d32d3688a8e351b5
Context commit: 7ee308050517a7e0d546fbe0d32d3688a8e351b5 (reviewed HEAD; base 901a8b3f525159fa78da5daa7f762c6a0a646944 = origin/integration/2d-sim)
SPEC ID / STATUS: SPEC-multi-2d-renderer-seam-v1-V1 / VERIFYING
Reasons:
- No blocking in-spec defect found. All 8 spec ACs observed PASS on this host by the reviewer's own commands; Edge oracle NOT TESTED (prerequisite missing, exit 2).
- Contract widening 5→9 is spec-authorised (9-method list committed in spec 6cdbe1d8 before code 9bbd0c98); new smoke assertion is the same exact-equality check, with the original 5 methods as an ordered prefix, plus extra checks — not relaxed (F-0.1).
- directHelperCount 0 independently proven: main.js is the only importer of map/renderer-svg.js, imports only { svgRenderer }, and its 24 renderer calls are all MAP_RENDERER_METHODS; renderer-svg.js exports only svgRenderer and crownLayerStats.
- camera() alias and crownLayerStats are used only by tests/crown-ui/drive-crown-ui.mjs; no application module uses them.
- AnnualEngine.cs change is a JSON-ignored-when-default init-only property; 9/9 frozen anchors, v2 golden, wwwrootTreeId and P0 tree MATCH; extracted G6 determinism scan PASS.
- CCF_TEST_SYNTHETIC_SLOPE is read only from the process environment (no HTTP/save/CLI path); unset/blank/malformed → Flat; label must contain "synthetic".
- Flat /api/multi/view responses are BYTE-IDENTICAL base vs head (tier 0 for ma-1 and ma-1-mixed; projected/compacted tier; 503 overflow body).
- Real-browser substitute (Linux Chromium, not Edge): repo drive-parity.mjs 36/36 states outerHTML byte-identical base vs head; reviewer camera/legend/map-click/rank/mode/area-switch drive 66/66 identical; zero console/CSP/HTTP errors.
- NB1c flake verified pre-existing: reproduced on BASE build under unshare -rn (1/6 base, 3/6 head, identical message); root cause is order-dependent fixture generations in the untouched test.
Required fixes / remaining gates:
- No required code fixes for this gate. Non-blocking findings F-1…F-7 are recommended follow-ups (F-1/F-2 before any Angled 2.5D renderer work).
- Remaining before integration: full build/2d-gate.sh run (G0–G7) on a lane on a symlink-capable filesystem. On this exFAT lane G2 stops in build-output-safety.sh C1 (symlink not permitted); G3–G7 were not run by the gate. The reviewer checked G3/G4/G5/G7 by hand and ran the extracted G6 scan.
- Remaining before integration: Windows/Edge tests/s0c-parity/run-parity-edge.sh (36-state oracle) — NOT TESTED here (exit 2).
- Manager/integrator acceptance and integration are not part of this review.
Integration target: origin/integration/2d-sim
Integrated HEAD:
Post-integration verification:
SPEC CONFORMANCE: PASS
```

State: `IMPLEMENTED ON TASK BRANCH`, `REVIEWED`, `NOT INTEGRATED`, `NOT ACCEPTED`.

## 2. Findings

Severity: `blocking` / `non-blocking`. In-spec = touches a spec requirement; out-of-scope = an observation outside this task's scope.

### F-0 — Explicit findings on the five scrutiny points (packet §4.1–§4.9)

**F-0.1 Contract widened 5 → 9 with a rewritten assertion — legitimate, not relaxed.**
- Old (`901a8b3f` `tests/ui-smoke-multiarea.sh`):
  `if (JSON.stringify(MAP_RENDERER_METHODS) !== JSON.stringify(['mount', 'render', 'setSelection', 'focusArea', 'destroy'])) {`
- New (`7ee30805`, lines 1560–1561):
  `const expectedMethods = ['mount', 'render', 'setSelection', 'focusArea', 'destroy', 'hitTestClientPoint', 'setCamera', 'getCameraState', 'setLegendExpanded'];`
  `if (JSON.stringify(MAP_RENDERER_METHODS) !== JSON.stringify(expectedMethods)) {`
- Both are exact, order-sensitive equality checks. The new list keeps the 5 originals as an ordered prefix. `assertMapRenderer(svgRenderer) === svgRenderer` and `assertMapRenderer({})` throwing TypeError are kept. New checks were added: `elevationOf`/`DEFAULT_ELEVATION_M`, a default point-click intent with `elevationM === 0`, and 9 named helpers must not be exported.
- The 9-method list and FR-8 were already in the spec commit `6cdbe1d8` (13:52Z), before the code commit `9bbd0c98` (14:00Z). Later spec edits only changed `Status: APPROVED → VERIFYING`.
- Verdict: a defensible, spec-authorised extension. The assertion is at least as strict as before. (Weakness noted in F-5.)

**F-0.2 `directHelperCount: 14 → 0` — independently PROVEN.** Reviewer greps at HEAD:
- `grep -rn "from '.*map/renderer-svg" src/Ui/multi/` → exactly one hit: `src/Ui/multi/main.js:14:import { svgRenderer } from './map/renderer-svg.js';`
- `grep -rn "svgRenderer\." src/Ui/multi/ --include=*.js` → no output (exit 1). `main.js` binds `const mapRenderer = assertMapRenderer(svgRenderer)` (line 23).
- `grep -on "mapRenderer\.[A-Za-z]*" main.js` → 24 calls, all in `MAP_RENDERER_METHODS`: render ×4, getCameraState ×2, focusArea ×4, setSelection ×3, setLegendExpanded ×3, setCamera ×7, mount ×1. They match the JSON `callSites` line for line (38, 58, 325, 366, 398, 408, 430, 431, 577, 737, 932, 934, 1022, 1023, 1105–1111, 1132, 1133, 1161).
- Renderer exports at HEAD: only `crownLayerStats` (line 156) and `svgRenderer` (line 2116). At base it also exported `resolveMapPoint`, `viewBox`, `usableCentre`, `CROWN_VARIANTS`, `artStatus`, `crownSymbolId`, `crownVariant`, `renderOverlayLegend`, `onRankToggle`, `renderLegend`, `renderCompactLegend`, `setLegendExpanded` and `setLegendHidden`.
- The `getScreenCTM|DOMPoint|createElementNS|viewBox|usableCentre|resolveMapPoint|SVG_NS` grep still hits outside `map/`, in `dom.js`, `store.js`, `dialogs/woodland*.js` and `modes/interactive.js`. These are the shared `svg()` helper, icon/swatch boxes and the dialogs' own preview SVGs. They are **pre-existing and unchanged** (`git grep -c` identical at base and HEAD: 2/7/3/1/1), are not map-renderer internals, and are not covered by the spec's FR-4/FR-6.
- Verdict: the JSON claim is true.

**F-0.3 Retained escape hatches — acceptable test affordances.** `.camera()` is called only at `tests/crown-ui/drive-crown-ui.mjs:549`. `crownLayerStats` is read only at `drive-crown-ui.mjs:555,557,571`; inside the renderer it is only incremented. No module under `src/Ui/multi/` touches either. The `camera()` alias is explicitly allowed by the spec note under the contract table. It delegates to `setCamera({kind:'sync'})`, so it is not a separate code path. Accepted as a test affordance. Optional follow-up: switch the crown-ui driver to `setCamera({kind:'sync'})` and drop the alias.

**F-0.4 `main.js` is a composition root.** `grep -n "getScreenCTM\|DOMPoint\|createElementNS\|viewBox\|SVG_NS\|http://www.w3.org/2000/svg" src/Ui/multi/main.js` → no matches. `areaThumb` moved verbatim to `map/minimap.js` as `renderAreaThumb`. The direct `#map`/`#rank-layer` listeners were removed from `main.js` and are now attached by `mount()`. `main.js` still writes `state.zoom`/`state.centre` at lines 609–620. That is pre-existing app-state reset logic, not SVG work.

**F-0.5 `src/Core/AnnualEngine.cs` (+5) — no behaviour change.** The diff adds `using System.Text.Json.Serialization;` and `[JsonIgnore(Condition = WhenWritingDefault)] public double ElevationM { get; init; }` on the `AnnualTree` record. Nothing else changed: no positional parameter, no constructor or method change, no RNG/order/growth/competition code. The value is only ever set through `with` in UI projection code (`MultiApi.View.cs` DecorateFullView, under a synthetic profile only). The record's synthesised Equals/GetHashCode now include a field that is always 0.0 in production. Record hash codes already include a per-process `Type` hash, so no deterministic path can depend on them. Evidence:
- 9/9 frozen anchors MATCH, including stdout-derived #7 Q6 and #9 MA-1-MIXED 30-year fingerprint (§4).
- Core.Tests 375/375.
- Extracted G6 determinism scan PASS: F1=0, F2 unlisted=0, RNG violations=0 over 158 Core files.
- E-03 shows the committed session's AnnualTrees keep `ElevationM == 0.0`.

**F-0.6 `CCF_TEST_SYNTHETIC_SLOPE` — not reachable in production; `Flat` is the default.**
- `GroundElevationProfile` is `internal sealed` with a private constructor. `Flat` is `IsSynthetic=false`, all zeros, and `SampleM` returns 0.0 when `IsFlat`.
- The only constructor path for a non-flat profile is `SyntheticLinearSlope`. It refuses non-finite parameters and any label not containing "synthetic".
- `FromEnvironment()` reads only `Environment.GetEnvironmentVariable`. A blank, malformed, unknown-key or NaN spec returns `Flat`. There are no call sites in request parsing, save/load, the CLI or `src/Core/Phase1/**`; the only callers are `MultiApi.View.cs` lines 280, 369, 401, 461 and `MultiRoutes.cs` 247.
- Reviewer HTTP check: with the variable unset, responses are byte-identical to base. With it set, all 2,426 `elevationM` keys are non-zero and every other field is equal to the flat response (same tier).
- Mechanism judgement: acceptable for a test seam. Its trust boundary matches the existing `CCF_TEST_MAX_VIEW_BYTES` (anyone who controls the server's environment). It is presentation-only and cannot change simulation, saves or horizontal geometry. It is weaker in hygiene than the precedent (F-6). **Not a production risk; not blocking.**

**F-0.7 `elevationM` JSON omission / payload budget — byte-identical.** Reviewer scratch harness `scripts/view-bytes.sh` + `compare-views.py` started base and head servers built from the same fixture. Each `GET api/multi/view` body was compared after masking the per-process sessionId:
- ma-1 tier 0: 390,317 B vs 390,317 B, **BYTE-IDENTICAL**, 0 `elevationM` keys.
- ma-1-mixed tier 0: 391,581 B vs 391,581 B, **BYTE-IDENTICAL**.
- `CCF_TEST_MAX_VIEW_BYTES=300000` (projectionCompacted=true, stage4Compacted=true): 283,808 B both, **BYTE-IDENTICAL**.
- `CCF_TEST_MAX_VIEW_BYTES=150000`: identical 72 B HTTP 503 overflow body in both.

`ProjectViewForBudget`/`ProjectScenesForBudget`/`ProjectStage4ForBudget` call `ApplyElevation`/`SampleM` only when the profile is not flat, and the flat path returns the same instances. No consumer assumes the field is present. JS reads it only through `elevationOf()`, which defaults to 0, and only in `sampleElevationAt` for the hit intent. No handler uses `intent.elevationM`.

**F-0.8 `src/Ui/MultiRoutes.cs` — the packet's premise is inaccurate, but the change is benign.** The change is **not** embedded-asset registration. It rewrites `ScenesOf` from an expression body into a block that reads `GroundElevationProfile.FromEnvironment()` and passes it to `MultiAreaProjection.Scene(view, area, elevation)`. There are no route, asset, cache, auth or response-shape changes. FR-9 ("zero changes to `MultiRoutes.cs` embedded JS routes") is satisfied. Flat output is unchanged (F-0.7).

**F-0.9 Visual oracle / NB1c.**
- `tests/s0c-parity/run-parity-edge.sh` → **NOT TESTED** (exit 2: `STOP: Windows node not found at /mnt/c/Program Files/nodejs/node.exe`).
- Substitute evidence (reviewer-run, Linux Chromium, **not** Edge): the repo's unchanged `drive-parity.mjs` covers 4 cells × 9 states. Canonical outerHTML is **36/36 byte-identical** base vs head, and every cell reports 7/7 driver PASS (no console errors, CSP violations, 4xx/5xx or off-host requests).
- PNG differences base vs head are 0–40 px per state, inside the base-vs-base self-noise of 0–63 px.
- The repo driver selects trees from the list and never clicks the map, zooms, pans or opens the legend. The reviewer added a scratch driver for those paths: zoom ±, 4 pans, Fit, legend expand + Escape, a real mouse click on a crown, zoom on the selection, a competitor rank toggle, cell mode + click, plant mode + click + Escape, tree mode, and an area switch. Result: **66/66 states byte-identical** across ma-1 1280×720 / 1920×1080 and ma-1-mixed 1920×1080, with 0 errors.
- NB1c: verified **pre-existing**. See §3 AC-2, §4 and F-7.

### F-1 — `svgRenderer.render(frame)` does not consume the `MapFrame` (non-blocking; in-spec wording deviation; no observable effect)

- **Where:** `src/Ui/multi/map/renderer-svg.js:2056–2061` (`renderFrame`) and `src/Ui/multi/map/contract.js` (`createMapFrame`).
- **Evidence:** `renderFrame` reads only `frame.mapOnly`, then draws from the shared `store.state`. The renderer still reads `state.batch`, `state.queueRunning`, `state.stage` and `state.legendHidden`, none of which `MapFrame` carries. The frame matches the spec's enumerated field list (plus `mapOnly`) and is built synchronously from the same store, so the output is identical (F-0.9).
- **Why it matters:** the spec table says `render` "Renders the normalised read-only MapFrame". As delivered, the frame is a declared hand-off only. A future Angled 2.5D renderer fed only the frame could not reproduce the SVG picture.
- **Fix (follow-up, before 2.5D work):** add the missing fields to `createMapFrame` and make `renderFrame` read from the frame, or amend the spec to say the SVG renderer may read the store in the interim. Controllers do not need to change in either case.

### F-2 — Contract methods write shared application state (non-blocking; in-spec as written; architecture risk)

- **Where:** `renderer-svg.js` `setSelection` (writes `state.selected`, `state.selectedJuvenile`), `focusArea` (`state.areaId`, `state.zoom`, `state.centre`), `setCamera` (`state.zoom`, `state.centre`), `setLegendExpanded` (`state.legendExpanded`, `state.legendHidden`, then `hooks.renderAll()`, which was already the case at base).
- **Evidence:** the spec specifies these behaviours ("applies selection", "sets active area"), so this conforms. But selection and active-area ownership now sit inside the renderer. Every future renderer must reproduce these exact store writes or selection breaks, because `main.js` no longer writes `state.selected[...]` itself.
- **Fix (follow-up):** move the store writes back into the controller and have the renderer only reflect the passed selection/camera. Alternatively, record this explicitly as part of the contract for 2.5D implementers.

### F-3 — `closeInspection` now also clears a juvenile selection (non-blocking; minor behaviour drift)

- **Where:** `main.js:577` uses `mapRenderer.setSelection(createMapSelection(null, areaId, null))`. `renderer-svg.js` `setSelection` with `kind === null` deletes `state.selected[aid]` **and** sets `state.selectedJuvenile = null`. Base did only `delete state.selected[areaId]`.
- **Reachability:** reachable but obscure:
  1. Select a planted sapling in rack A.
  2. Switch to Inspect Cell and click a cell in rack B. `handleMapIntent` sets `state.areaId = B` and leaves `selectedJuvenile` pointing at A.
  3. Return to Select Tree mode. The tree panel shows because `currentJuvenile()` is null for B.
  4. Press "Close inspection".

  Head discards the stale A sapling selection; base kept it. Escape still goes to `closeJuvenileInspection` first in both versions. No parity state covers this path.
- **Fix:** have `setSelection(null)` clear only the tree selection, or accept and record the new behaviour (it is arguably saner).

### F-4 — `renderMapControls` with no current area now disables all six controls (non-blocking; effectively unreachable)

- **Where:** `panels/work-plan.js` `renderMapControls(cameraState)` together with `getCameraState()` no-area branch (`renderer-svg.js` ~1941). Base returned early and left the buttons as they were; head disables zoom-in/out and the four pans.
- **Reachability:** `renderAll` and `reframe` both need `state.view`, and `api.js:755` only sets `areaId` to null for a view with zero areas. No observed state reaches this path.
- **Fix:** optional. Keep the base behaviour by having `getCameraState()` return `null` when there is no current area (`renderMapControls` already returns early on a falsy state), or accept the change.

### F-5 — Test-strength gaps (non-blocking)

- (a) The smoke "leaked export" loop checks 9 of the 13 FR-3 names. It omits `crownSymbolId`, `crownVariant`, `CROWN_VARIANTS` and `artStatus`. The reviewer's grep confirms they are unexported.
- (b) FR-8 contract methods are exercised only indirectly through `main.js` flows: map click → `hitTestClientPoint`; select → `setSelection`; area switch → `focusArea`; `renderAll` → `getCameraState`. A no-op would fail the existing selection/area assertions, so this is effective, but there is no direct contract-level assertion.
- (c) `ElevationConventionTests` E-01 serialises with a test-local `JsonSerializerOptions` and the public/internal Core records. It does not use the server's private projected DTOs or the real response serializer. The wire claim is proven only by the reviewer's HTTP byte comparison (F-0.7), not by the committed suite.
- **Fix:** extend the leak list; add an HTTP flat-vs-base or flat-has-no-`elevationM` assertion to `ui-smoke-multiarea.sh`.

### F-6 — Environment seam hygiene and synthetic-slope budget effect (non-blocking; test-only)

- `FromEnvironment()` is re-read at 5 call sites, several times per request. The precedent `CCF_TEST_MAX_VIEW_BYTES` is read once at `PlayerApi` construction and injected (`PlayerApi.cs:76`). Recommend the same pattern: read once and inject.
- The synthetic slope adds about 14% payload (ma-1: 390,317 → 443,655 B). Under `CCF_TEST_MAX_VIEW_BYTES=400000` it moves the response from tier 0 to `projectionCompacted=true`, which R3-rounds horizontal values on the wire. Under 300000 it returns 503. So the spec's "bit-identical horizontal geometry" holds at engine/projection level and within the same tier, not unconditionally on the wire.
- Real (non-flat) terrain in future **will** have budget impact. The spec's "zero budget impact" is correct only for flat stands.

### F-7 — Handoff misstates the NB1c failure order (non-blocking; documentation accuracy; root cause out of scope)

- The handoff says NB1c fails "when Writer(pendingBytes) acquires LockSlot before Writer(model0Bytes)". It is the reverse.
- The fixture headers carry fixed `SaveGeneration` values: approved=4, pending=5, Model0=1 (`tests/Phase1.Save.Tests/Samples.cs:55,59,74`). `NextGeneration` returns the saved primary's header +1.
  - If the model0 writer wins the lock, the recorded generations are {5, 2}, a difference of 3, so the test FAILS with "expected 1, got 3".
  - If the pending writer wins, they are {5, 6}, a difference of 1, so it PASSES.
- This is a pre-existing order-dependent test-design defect in an untouched file. The save code (`src/Core/Phase1/**`) and `tests/Phase1.Save.Tests/**` have zero diff.
- **Fix (separate ticket, out of scope here):** make NB1c order-independent.

### O-1 — Out-of-scope environment observation: exFAT lanes cannot pass the full gate

On this lane `build/2d-gate.sh --headless-only` ran G0 PASS and G1 PASS. G2 then passed Core 375/375, Save 104/104 (NB1c passed on this run), multiarea smoke 377/377, `ui-smoke.sh` PASS-BASELINE-DRIFT (4 known T0 #885 failures), and cli-safety 23/23. G2 then **FAILED** in `tests/build-output-safety.sh` with `build-output-safety.sh missing required PASS C1-p0ref-symlink-to-dir`. The underlying log line is `ln: failed to create symbolic link '.../.p0ref': Operation not permitted`. `/media/jer/ZX20` is exFAT, and `ln -s` in a scratch directory there fails the same way. The script is unchanged by this diff. The gate restored `.p0ref` intact (sha `9a99f781…`). The implementer's two gate runs stopped earlier, at NB1c, so they never reached this step. **Any lane under `/media/jer/ZX20` will always FAIL G2 here.** The full G0–G7 gate must run on a symlink-capable filesystem.

## 3. Acceptance-criteria matrix (spec AC-1…AC-8)

| AC | Result | Exact check used |
|---|---|---|
| AC-1 build 0W/0E on SDK 8.0.133 | **PASS** | `dotnet --version` → 8.0.133. `dotnet build MultiRackSitkaP1Lab.sln --nologo` → exit 0, `0 Warning(s)`, `0 Error(s)` (after `build/build-p0-core-ref.sh`; the first attempt exited 1 because `.p0ref` was missing, an expected cold-lane prerequisite). The solution does not include the UI project, so `dotnet build src/Ui/SitkaP1.Ui.csproj --nologo` was also run → exit 0, 0W/0E. |
| AC-2 Core.Tests + Phase1Save.Tests pass | **PASS** (NB1c flake is pre-existing, see F-7) | `dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll` → exit 0, `375/375 passed, 0 failed`, incl. `PASS elevation E-01/E-02/E-03`. `dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` → exit 0, `104/104 passed, 0 failed`. In-gate G2 run → `Phase1.Save.Tests PASS (104/104)`. NB1c loop under `unshare -rn`: base build 1/6 FAIL, head 3/6 FAIL, identical message `expected 1, got 3`. |
| AC-3 module graph, 26 modules | **PASS** | `node build/2d-gate/module-graph.mjs` → exit 0, `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag` |
| AC-4 `ui-smoke-multiarea.sh` | **PASS** | `DOTNET=$(command -v dotnet) TMPDIR=/tmp/ccf-seam-review/tmp tests/ui-smoke-multiarea.sh /tmp/ccf-seam-review/smoke` → exit 0, `OVERALL: PASS (377 passed, 0 failed)`, incl. Z03 (no file created in the lab) and Z04 (git status unchanged). Also PASS in-gate. |
| AC-5 static audit + `directHelperCount: 0` | **PASS** | Greps in F-0.2/F-0.4. JSON `directHelperCount: 0`, `totalExternalCallSites: 24`, `externalModulesImportingRenderer: ["main.js"]`; all 24 `callSites` checked against the real lines. |
| AC-6 9 frozen anchors + v2 golden unchanged | **PASS** | Reviewer script `/tmp/ccf-seam-review/anchors.py` → exit 0, `OVERALL PASS`. Output is verbatim in §4. The pin-source files and `tests/Phase1.Save.Tests/**` have zero diff. Save test `PASS golden: pinned SHA-256 of the fixed Phase 2 approved sample encoding`. |
| AC-7 browser checks 1920×1080 + 1280×720, zero errors / visual regressions | **PASS** on Linux Chromium substitute; **Edge oracle NOT TESTED** | Repo `drive-parity.mjs` with `EDGE=/usr/bin/chromium`, base vs head: 36/36 outerHTML byte-identical, 7/7 PASS per cell (0 console errors, 0 CSP, 0 4xx/5xx, loopback only). PNG diffs are within base self-noise. Reviewer camera/legend/map-click drive: 66/66 identical, 0 errors. Covered: tree selection (list and map click), inspection, Work Plan draft→pending→approve→execute, Year+1. |
| AC-8 forbidden paths zero diff | **PASS** | `git diff --name-only 901a8b3f..7ee30805 \| grep -E '^(Assets/\|Packages/\|ProjectSettings/\|Docs/Project/\|Tools/MultiRackSitkaLab/\|2D_Simulator_Strategic_Roadmap)\|src/Core/Phase1/\|src/Ui/wwwroot/\|fixtures/'` → no output (grep exit 1). `wwwrootTreeId` and `p0QualifiedTree` MATCH. |

Spec context: D-020 (presentation derives from authoritative state) is respected. The JS adds no forestry, ecology or economy maths. `hitTestClientPoint` reuses the existing `worldFromMap` coordinate transform and does a nearest-cell lookup of the read-only `elevationM`. D-063 is respected (spec quartet committed before code). Nothing in the spec contradicts `current-milestone.md` or `game-brief.md`. `Docs/Project/coordination/active-tasks.md` on `origin/main` and `origin/integration/2d-sim` has no row for this task. Lock/ownership was taken from the reviewer packet.

## 4. Verification log

All runs are on HEAD `7ee30805` in this lane unless marked. Base builds came from `git archive 901a8b3f` extracted to `/tmp/ccf-seam-review/base/` (no worktree created), with the same verified `.p0ref` dll copied in.

| # | Command | Exit | Result |
|---|---|---|---|
| 1 | `git fetch origin`; `git rev-parse origin/feat/multi-2d-renderer-seam-v1 origin/integration/2d-sim origin/main` | 0 | `7ee30805…`, `901a8b3f…`, `bdeb6a32…` (unchanged) |
| 2 | `git diff --stat 901a8b3f..7ee30805` | 0 | 21 files, +1775/−354 (matches packet) |
| 3 | forbidden-path grep (AC-8) | 1 (no match) | 0 violations |
| 4 | `dotnet --version` | 0 | 8.0.133 |
| 5 | `dotnet build MultiRackSitkaP1Lab.sln --nologo` (cold) | 1 | `P0 Core reference missing` (prerequisite) |
| 6 | `TMPDIR=/tmp/ccf-seam-review build/build-p0-core-ref.sh` | 0 | `.p0ref/SitkaLab.Core.dll sha256=9a99f78131a3…` (git-ignored) |
| 7 | `dotnet build MultiRackSitkaP1Lab.sln --nologo` | 0 | 0 Warning(s), 0 Error(s) |
| 8 | `dotnet build src/Ui/SitkaP1.Ui.csproj --nologo` | 0 | 0 Warning(s), 0 Error(s) |
| 9 | `dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll` | 0 | 375/375; E-01..E-03 PASS |
| 10 | `dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 0 | 104/104 |
| 11 | `node build/2d-gate/module-graph.mjs` | 0 | PASS, 26 modules |
| 12 | static greps F-0.2 / F-0.4 | — | as reported in F-0.2 / F-0.4 |
| 13 | `tests/ui-smoke-multiarea.sh /tmp/ccf-seam-review/smoke` | 0 | 377 passed, 0 failed |
| 14 | `python3 -I -B /tmp/ccf-seam-review/anchors.py <p1> <core-log>` | 0 | verbatim below |
| 15 | `scripts/view-bytes.sh` + `compare-views.py` (base vs head; flat, compacted, 503; slope) | 0 (flat identity); slope same-tier 0 | F-0.7, F-6 |
| 16 | `scripts/nb1c-loop.sh` ×6 base + ×6 head under `unshare -rn` | — | base 1/6 FAIL, head 3/6 FAIL; both `expected 1, got 3` |
| 17 | `scripts/linux-parity.sh` base, head, base2 + `compare-parity.py` + `png-diff.py` | 0 | 36/36 outerHTML identical; PNG within noise (max 40 vs noise 63) |
| 18 | `scripts/camera-run.sh` base/head + masked compare | 0 | 66/66 identical, 0 errors |
| 19 | `DOTNET=… TMPDIR=/tmp/ccf-seam-review/gate-tmp build/2d-gate.sh --headless-only --p0ref-dir /tmp/ccf-seam-review/p0seed /tmp/ccf-seam-review/gate1` | 1 | G0 PASS, G1 PASS, G2 FAIL (build-output-safety C1 symlink, exFAT, O-1); G3–G7 NOT RUN; NETWORK ISOLATION: PROVEN |
| 20 | G6 heredoc extracted verbatim from `2d-gate.sh` and run standalone | 0 | `Core determinism gate PASS (158 files scanned; F1=0, F2_allowed=4, F2_unlisted=0, RNG_patterns=14, RNG_violations=0)` |
| 21 | `tests/s0c-parity/run-parity-edge.sh /tmp/ccf-seam-review/edge` | 2 | NOT TESTED: `STOP: Windows node not found at /mnt/c/Program Files/nodejs/node.exe (set NODE_WIN)` |
| 22 | `git status --short --untracked-files=all` (after all runs, before writing this file) | 0 | clean |

Frozen-anchor comparison (verbatim output of #14; 64-hex values abbreviated here only where repeated):

```text
MATCH    | #1 Single-area Model 0 src tests/Core.Tests/Model0FingerprintTests.cs | expected 7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece | observed ['7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece']
MATCH    | #2 Multi-area 0/0/0/0 src tests/Core.Tests/Model0FingerprintTests.cs | expected a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d | observed ['a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d']
MATCH    | #3 Multi-area 0/0/1/0 (Crown C2) src tests/Core.Tests/Stage4Tests.cs | expected 814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287 | observed ['814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287']
MATCH    | #4 Stage 4 1/1/1/0 src tests/Core.Tests/Stage5Tests.cs | expected 8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb | observed ['8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb']
MATCH    | #5 Stage 5 1/1/1/1 src tests/Core.Tests/Stage5Tests.cs | expected c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35 | observed ['c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35']
MATCH    | #6 Stage 5 5.0 m purity src tests/Core.Tests/Stage5GridStudy.cs | expected c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8 | observed ['c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8']
MATCH    | #7 Phase 2 Q6 (1/1/1/1/1 vs 1/1/1/1/0) stdout | expected 776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d | observed [('776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d', '776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d')]
MATCH    | #8 P0 Core binary .p0ref/SitkaLab.Core.dll src src/Core/SitkaP1.Core.csproj | expected 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 | observed ['9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3']
MATCH    | #8 P0 Core binary .p0ref/SitkaLab.Core.dll src tests/Core.Tests/Phase2Tests.cs | expected 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 | observed ['9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3']
MATCH    | #8 P0 Core binary .p0ref/SitkaLab.Core.dll src tests/build-output-safety.sh | expected 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 | observed ['9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3']
MATCH    | #8 P0 Core binary .p0ref/SitkaLab.Core.dll dll | expected 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 | observed 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
MATCH    | #9 MA-1-MIXED 30-year fingerprint stdout | expected 93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f | observed ['93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f']
MATCH    | v2Golden fileSha256 literal in tests/Phase1.Save.Tests/Program.cs | expected c0ea8a460d9ebee53dc6e2f03bd88c72032d2916fa9614f1fc370532b5b7bee7 | observed True
MATCH    | wwwrootTreeId (HEAD) | expected dabdbd7fa07cd01148af14464c45ceea02548378 | observed dabdbd7fa07cd01148af14464c45ceea02548378
MATCH    | p0QualifiedTree (HEAD) | expected f212c8f64fb28b83aa870c7b5b7c72e03051e46a | observed f212c8f64fb28b83aa870c7b5b7c72e03051e46a
OVERALL PASS
```

Source-pin anchors #1–#6 prove that the pinned constants are unchanged. The passing Core.Tests run (375/375) proves the recomputed hashes still equal those pins. #7 and #9 are read from that run's stdout.

**Not run / not tested, with reasons:**
- Windows/Edge `run-parity-edge.sh` (36-state oracle): NOT TESTED, exit 2, no Windows Node/Edge on this host.
- `2d-gate.sh` G3–G7 in-gate: NOT RUN by the gate (it stopped in G2, O-1). Covered by hand: G3 (anchors, #14), G4 (golden literal + save test), G5 (byte comparison, #15), G6 (extracted, #20), G7 (forbidden-path diff, #3).
- `2d-gate.sh --browser` tier B: NOT RUN (Edge required).
- `tests/crown-ui/run-crown-ui-edge.sh`: NOT RUN (Edge required). The `camera()` alias it uses still exists and delegates to `setCamera({kind:'sync'})`.
- Unity, `selftest.sh`: NOT RUN (out of scope; no Unity in scope).

Lane hygiene: the build outputs and `.p0ref/` created during review are git-ignored. `git status --short --untracked-files=all` was empty before this file was added. All evidence and scratch harnesses are under `/tmp/ccf-seam-review/`.

## 5. Residual risk

- **Edge-specific rendering:** the "zero new visuals" claim is proven byte-for-byte on Linux Chromium: 36 parity states + 66 camera/interaction states of canonical outerHTML, with PNGs inside self-noise. It is **not** proven on Microsoft Edge, which is the frozen S0c oracle. The DOM is byte-identical and the change touches no CSS or markup generation, so the residual risk is low. It is limited to engine-specific layout/timing differences (e.g. `mapFrame` measuring `#legend-panel`, whose call order moved: the compact/overlay legend now renders after the area switch and minimap, immediately before `renderMap`). Run `run-parity-edge.sh` before integration.
- **Untested interaction paths:** Spot Clear mode clicks, juvenile (planted sapling) map picks, the F-3 stale-juvenile path, the destroy/re-mount cycle (never called in production), and pages after many years of simulation (only Year 0→1 states were captured).
- **NB1c:** pre-existing and order-dependent (F-7). Until it is fixed it will fail `2d-gate.sh` G2 intermittently (observed ~17–50% under `unshare -rn` on this host) for every branch, which can mask real Save regressions.
- **Full gate:** G3–G7 have not run as one in-gate sequence for this HEAD. The hand checks are equivalent in content but are not the gate's own report.
- **Seam completeness (F-1/F-2):** the contract shape is in place, but `MapFrame` is not yet sufficient on its own for an alternative renderer, and the renderer owns selection/area/camera store writes. This affects the next (2.5D) task, not today's players.
- **Payload budget for real terrain (F-6):** non-zero elevation costs about 14% payload and can change compaction tiers.

## 6. Provenance (reviewer)

- **Requested:** `T3 Code / claudeAgent / claude-opus-5-5 / effort=high` (packet `ROUTING` line)
- **Selected:** UNKNOWN (session model selection not directly observed by the reviewer)
- **Resolved:** `claude-opus-5-5` (Claude Opus 5.5, per this session's runtime model identification)
- **Executed:** `claude-opus-5-5` / effort `UNKNOWN` (no per-turn executed-effort telemetry observed)
- **Delegation:** none (no subagents, no T3 delegation)
- **Authorship independence:** the reviewer did not author the code, tests or spec quartet under review (implementer provenance per handoff: `gemini-4-neon`).
