# Full Custom Woodland Builder V1 — Part 2 Implementation Handoff

```text
IMPLEMENTATION HANDOFF
Task: MULTI-2D-CUSTOM-WOODLAND-BUILDER-P2-20261130 (Part 2: New Woodland UI, clipped-lane map, Save v3 recipe) and its close-out
Worker: Claude Opus 5.5 (close-out: G4 gate repair, final verification, handoff, branch publication).
        Part 2 source commits 6dbf693d and 67bc06bb were authored in the same worktree before this close-out and are
        verified here, not re-authored.
Role: Sole implementation worker for the Part 2 close-out, delegated by the coordinating session
Branch: feat/multi-2d-custom-woodland-builder-ui-v3-v1
Base: 523e2e59cc329f661c723946ac05b4e056c3d5f5 (origin/integration/2d-sim)
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360 (origin/main)
HEAD: the commit that adds this file. Code under test: 609ea94d43653edf865d578e8c3dfbfc22f9c4ba (this file changes no code).
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261116/custom-woodland-builder/IMPLEMENTATION-HANDOFF-PART2.md
GITHUB HANDOFF COMMIT: the latest commit touching this file on feat/multi-2d-custom-woodland-builder-ui-v3-v1
EXTERNAL EVIDENCE ARCHIVE (host-local, WSL /tmp, not durable):
  /tmp/cwb-edge-final   (custom headless Edge suite: run.log, 8 screenshots, sanitised server logs)
  /tmp/cwb-gate-final   (2d-gate.sh evidence: gate.log, g1/g2 build and test logs, preflight.json)
  /tmp/cwb-part1-final  (Part 1 console gate: restore/build/run1/run2)
```

**State:** implemented and worker self-verified on the feature branch; **NOT independently reviewed**; **NOT integrated**; **NOT merged**. This is a worker self-verification receipt, not an independent review and not integration approval.

## Commits (base `523e2e59` → feature HEAD)

| Commit | Summary |
| --- | --- |
| `6dbf693d` | feat(2d-custom-woodland): wire the full builder UI, clipped-lane map and Save v3 recipe |
| `67bc06bb` | fix(2d-custom-woodland): keep the embedded assets on the frozen no-trailing-LF rule |
| `609ea94d` | fix(2d-gate): parse G4 codec declarations from code, not comments |
| this commit | docs: this handoff |

## What changed

- **New Woodland builder (FR-9, FR-14).** `src/Ui/multi/dialogs/woodland.js`, `multi.html` and `multi.css` replace the legacy custom-rectangle section with the full builder: four Irish field-shape templates with corner adjustments, four moisture patterns with 2.5 m paint across the five real `SiteMoistureClass` bands, four plain-English deer presets, a six-species mix, start age, stocking, edge seed trees and a seed. Every label, bound, default, polygon, cell and count comes from `GET api/multi/woodland/options` and `POST api/multi/woodland/preview` (`src/Ui/MultiApi.CustomWoodland.cs`). The page computes no forestry value or geometry. Built-in stands and the 0.64 ha presets are unchanged. Final presentation polish: the whole-woodland site picker is hidden for a custom woodland (its moisture comes from the painted grid), and lane outlines are drawn over the 2.5 m cells in the preview.
- **Live engine integration (FR-10).** `ForestMakerGenerator`/`ForestMakerRecipe` turn a custom recipe into an ordinary `MultiAreaExperiment` whose areas are the clipped lanes. `MultiAreaExperiment` gains `AllowSimplePolygons` and `AllowEmptyAreas`, which only the custom builder sets. With them, simple (possibly concave, e.g. L-shape) counter-clockwise lanes and initially empty low-stocking lanes are validated by the new `MultiAreaGeometry.RequireSimpleCounterClockwise` / `StrictlyInsideSimple` / `OverlapSimple`. Existing fixtures keep `RequireStrictlyConvexCounterClockwise`.
- **Custom 2.5 m moisture (FR-10/11).** `SiteMoistureSetting` gains a `CustomGrid` mode backed by a `CustomMoistureField`. `MultiAreaContinuation` refuses a custom-grid woodland without its authoritative grid, uses the grid in the shared site field and exposes per-lane `MoistureCells` on the area view. `renderer-svg.js` draws the server lane polygons and cells verbatim.
- **Save v3 (FR-12).** `CustomWoodlandRecipeCodec` carries the complete custom payload (template and dimensions, corners, lane count, pattern and parameters, absolute painted `(cellX, cellZ, class)` list in declaration order, deer preset, mix, age, stocking, edge seed count, seed) inside the existing `genesisRecipe` recipe object, covered by the recipe hash. No new feature block, no Version 2 change, and no edit to `src/Core/Saves/**` or `src/Core/Phase1/**`. A prior v3 recipe with no `customWoodland` member decodes with `CustomWoodland = null`.
- **Part 1 polish (FR-13).** Table-order remainder tie-break (MIX-05), ≥ 1 m edge-seed spacing at tight corners (GEN-07), defensive copy and null refusal of paint overrides (MOIST-10), exact 3,000 accept / 3,001 refuse (CAP-03). The Part 1 canonical digest is unchanged.
- **G4 gate scanner repair (close-out, `609ea94d`).** See the G4 section below.
- **Spec quartet** `specs/multi-2d-custom-woodland-builder-v1/` updated for Part 2 (FR-9–FR-15, AC-9–AC-15, T-09–T-17).

## G4 outcome — scanner false positive, repaired

- **Symptom (before):** `IFeatureBlockCodec implementation(s) not registered in src/Core/Saves/FeatureBlockRegistry.cs: ['must (src/Core/Saves/DeadwoodLifecycleFeatureBlockCodec.cs)']`.
- **Cause:** the G4 declaration regex `\b(?:class|struct|record)\s+(\w+)\b[^;{]*:\s*…IFeatureBlockCodec\b` ran over raw file text, and `[^;{]*` crosses newlines. The XML doc comment on line 31 reads "…every deadwood **record must** have exactly one lifecycle record…", so the regex matched a "`record must`" declaration. That match ran from the comment through to the real `: IFeatureBlockCodec` on line 40. Because `findall` is non-overlapping, it also swallowed the real `class DeadwoodLifecycleFeatureBlockCodec`. The codec **is** registered (`FeatureBlockRegistry.CreateDefault()` line 32: `registry.Register(new DeadwoodLifecycleFeatureBlockCodec());`).
- **Not introduced by this branch:** the same doc comment exists at base `523e2e59`, so G4 has the same false positive on `origin/integration/2d-sim` itself. This branch changes no file under `src/Core/Saves/`.
- **Fix (minimal, `build/2d-gate.sh` only):** C# comments are blanked (string, verbatim-string and char literals preserved) before IFeatureBlockCodec detection and declaration parsing. Every later G4 assertion is unchanged: registration, `src/Core/Saves/` location, BlockKey/CurrentBlockVersion extraction, required/reserved keys, SchemaVersion rules and the Phase1 freeze.
- **Regression check:** selftest.sh cases are full-gate mutation runs, and running selftest was out of scope for this task. So the check sits inside G4 itself and runs on every gate run. A fixed fixture holds the offending doc-comment prose, a commented-out `class Fake : IFeatureBlockCodec`, a `// struct AlsoFake : IFeatureBlockCodec` line and a string literal containing `//`. The parser must return exactly `['RealCodec']`, or G4 fails closed.
- **Parser comparison over the real tree:** the old parser returned `must` for the Deadwood file. The new parser returns exactly the seven real classes (GenesisRecipe, Economy, ScotsPine, JayWindstorms, BirchAlder, WoodlandSite, DeadwoodLifecycle), which matches the seven `Register(new …)` lines.
- **Note on the G4 summary line:** it lists only the five `requiredCodecs` from `gate-config.json`. Jay-Windstorms and Deadwood are not required keys there, but both passed the all-codec registration and BlockKey/version checks. Adding them to `requiredCodecs` is a gate-config decision outside this task.

## Files changed (vs base `523e2e59`)

- `Tools/MultiRackSitkaP1Lab/build/2d-gate.sh` (G4 scanner only)
- `Tools/MultiRackSitkaP1Lab/src/Core/CanopyLightEvaluator.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/CustomWoodlandBuilder/{CustomWoodlandLabels (new), CustomWoodlandRecipe, CustomWoodlandStandGenerator, MoisturePatternGrid}.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/{CustomWoodlandRecipeCodec (new), ForestMakerGenerator, ForestMakerRecipe}.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/{MultiAreaContinuation, MultiAreaContracts, MultiAreaExperiment, MultiAreaGeometry, Stage5Promotion}.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/{ScotsPineReadout, SiteMoistureSetting}.cs`
- `Tools/MultiRackSitkaP1Lab/src/Ui/{MultiApi.CustomWoodland (new), MultiApi.View, MultiApi.Woodland, MultiRoutes}.cs`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/{dialogs/woodland.js, map/renderer-svg.js, multi.css, multi.html}`
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/{CustomWoodlandPart2Tests (new), Program}.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core/CustomWoodlandBuilder/{MixAndStandTests, MoistureTests}.cs`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/{drive-custom.mjs, run-custom-edge.sh}` (new)
- `specs/multi-2d-custom-woodland-builder-v1/{spec.md, plan.md, tasks.md, checklists/requirements.md}`
- `Docs/Handoffs/MultiRack-Simulation-20261116/custom-woodland-builder/IMPLEMENTATION-HANDOFF-PART2.md` (this file)

Not touched: `Assets/**`, `Packages/**`, `ProjectSettings/**`, protected 3D stands, the nine frozen baselines, `src/Core/Phase1/**`, `src/Core/Saves/**`, `src/Ui/wwwroot/**`, `Docs/Project/decision-log.md`, `2D_Simulator_Strategic_Roadmap.md`, `.vscode/settings.json`.

- **SERIALIZED UNITY FILES TOUCHED:** none. **ASSETS ADDED OR MODIFIED:** none. **Packages / dependencies / Git LFS:** none.

## Player-facing result

In `/multi`, **New Woodland** now offers a full builder. The player picks a field shape close to their own field, trims its corners and chooses a moisture pattern. They can then paint individual 2.5 m cells wet, dry or bog, pick a deer browsing level in plain English, and set the six-species mix, start age, stocking and edge seed trees. A server-drawn preview shows the clipped lanes, the coloured ground cells, the living-tree count against the 3,000 cap (warning from 2,500), and a habitat-protection caution when bog is present. Creating the woodland asks for confirmation if unsaved progress would be replaced. The created woodland shows non-rectangular lanes with their ground cells and open grassland outside the perimeter. It advances like any other woodland, saves to a named Version 3 slot, and comes back identical after a real restart and Load.

## Simulation / save impact

- **Custom woodlands only:** clipped simple lanes, empty-start lanes and the per-cell moisture field are enabled only through the custom recipe path (`AllowSimplePolygons`, `AllowEmptyAreas`, `SiteMoistureMode.CustomGrid`).
- **Shared code paths changed for every woodland (reviewer focus):** `CanopyLightEvaluator.RequireConvexCounterClockwise`/`StrictlyInside` and `Stage5Promotion.StrictlyInside` are **not** flag-gated. Their validation now accepts any simple counter-clockwise polygon, where before it accepted only strictly convex ones. Their inside test is now even-odd ray casting with a 1e-9 m on-edge exclusion, where before it was a strict half-plane test. For convex rectangles the answers are identical except for points within 1e-9 m of an edge. The nine frozen anchors (G3), the v2 golden (G4), Core 360/360, Save 99/99 and both UI smoke suites are unchanged. However, this is broader than FR-10's wording ("the engine accepts them only through an explicit custom flag"), which in the code holds for `MultiAreaExperiment` only.
- **Save:** the custom payload lives in the existing v3 `genesisRecipe` recipe object; no new block key, no `SchemaVersion` change, no v2 edit; prior v3 saves restore with `CustomWoodland = null`; a tampered custom payload is refused (CWB-P2-04).

## Anchors

- **Must-not-change:** the nine frozen SHA-256 anchors (G3 9/9 verified), the v2 golden save (bytes 24703, SchemaVersion 2; G4 verified), `src/Core/Phase1/**` unchanged vs base and T0 (G4), the P0 reference DLL `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (G1), the `src/Ui/wwwroot` tree and the protected paths (G7, 381 paths), Scenario One / `Legacy40` / `Enlarged80` / Reference Future v1 (not touched), and the Part 1 canonical digest `86db0555aaf41405995b4213ecb3cbcadd9c0bab8fa36ac58bc37412dce8cbf5`.
- **Intentionally changed:** the served `/multi` assets (`multi.html`, `multi.css`, `dialogs/woodland.js`, `map/renderer-svg.js`). The G2 live-serving check shows them byte-identical to HEAD under the no-trailing-LF and module-tag rules. No frozen hash or anchor was changed.

## Verification run

All commands ran in the shared worktree `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CustomWoodland-UI-V3-20261130/Tools/MultiRackSitkaP1Lab`, with:

```bash
export PATH=/home/jer/.dotnet-8.0.133:/home/jer/.local/share/vite-plus/bin:/usr/local/bin:/usr/bin:/bin
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 TMPDIR=/tmp
```

1. UI build at `609ea94d`: `dotnet build src/Ui/SitkaP1.Ui.csproj`
2. Custom headless Edge suite: `tests/custom-woodland-ui/run-custom-edge.sh /tmp/cwb-edge-final`
3. Full 2D gate from a clean tree (`git status --porcelain` empty), verified P0 seed:
   `rm -rf /tmp/cwb-gate-final && bash build/2d-gate.sh --headless-only --p0ref-dir /tmp/cwb-p0ref-seed /tmp/cwb-gate-final`
4. Part 1 standalone console gate, two separate processes:
   `dotnet restore|build|run --project tests/Core/CustomWoodlandBuilder/SitkaP1.CustomWoodlandBuilder.Tests.csproj` (run twice, `cmp run1.txt run2.txt`)

## Verification results (all at code HEAD `609ea94d`)

| Check | Result |
| --- | --- |
| UI build | Build succeeded, **0 Warning(s), 0 Error(s)** |
| Custom headless Edge suite | **OVERALL: PASS (37 passed, 0 failed)**: D-020 source check 1; 1920x1080 builder/create/save 14/14; 1920x1080 restart V3 Load 4/4; 1280x720 builder/create/save 14/14; 1280x720 restart V3 Load 4/4 |
| Part 1 console gate | **TOTAL 46/46**, digest `86db0555…8cbf5` unchanged, SDK 8.0.133, 0 warnings / 0 errors, run1 and run2 byte-identical (sha256 `1afe0fc3…eeb8` both) |
| G0 | PASS (clean tree, HEAD `609ea94d`) |
| G1 | PASS — P0 REFERENCE PRE-SEEDED VERIFIED `9a99f781…34b3` |
| G2 | PASS — Core.Tests **360/360**; Phase1.Save.Tests **99/99**; ui-smoke-multiarea **377/0**; ui-smoke **PASS-BASELINE-DRIFT 250 passed, 4 known T0 #885 failures (L01, L02, L06, J31), G11b PASS**; cli-safety **23/0**; build-output-safety PASS (C1–C6 + P0; C7/C8 HOST-NA); p0-isolation PASS (decoy 13/13, 0 protected hits); S0a post-s0-live-serving PASS; S0c module-graph PASS (17 modules, acyclic); network isolation PROVEN |
| G3 | PASS — 9/9 frozen SHA-256 anchors |
| G4 | **PASS** (after the scanner repair) — v2 golden byte-exact, Phase1 unchanged, Save v3 enabled, all seven codecs registered |
| G5 | PASS — payload budgets 5/5 (M11, W137, W149, W258, M13) |
| G6 | PASS — 155 files, F1=0, F2_allowed=4, F2_unlisted=0, RNG violations 0 |
| G7 | PASS — 381 protected paths |
| B (browser tier) | **NOT RUN** (`--headless-only`, as instructed) |
| Gate verdict | `VERDICT: PARTIAL (exit=5; --headless-only browser tier skipped)`; this is the documented result of a headless-only run and is not a full gate PASS |

Visual spot-check: `vp1280-builder-preview-1280x720.png` shows the L-shape preview with five clipped lanes outlined over the 2.5 m cells and a painted cell, so the two post-run polish changes are covered by the current run.

Not run, by instruction: `build/2d-gate/selftest.sh`, gate tier B, any 3D/Unity check, unrelated full regression sweeps.

## Spec conformance (SPEC REQUIRED)

**Part 1 (AC-1–AC-8): PASS by worker self-check.** The console gate is 46/46: the original 42 cases plus MIX-05, GEN-07, MOIST-10 and CAP-03. The cross-process digest is identical.

**Part 2 (AC-9–AC-15): PASS by worker self-check, with one wording deviation for the reviewer.**

| AC | Evidence | Result |
| --- | --- | --- |
| AC-9 picker → ForestMaker → engine → moisture → v3 round-trip → caution/count | CWB-P2-01/02/05; headless builder and create checks | PASS |
| AC-10 four shapes, corners, four patterns, five paint classes, four deer presets, six-species mix; refusals verbatim | Headless builder checks; D-020 no-hardcoded-forestry source check | PASS |
| AC-11 non-rectangular lane, every lane's cells, open grassland, zero horizontal scroll at both viewports | Headless created-map checks + screenshots | PASS |
| AC-12 custom v3 survives real restart + Load; prior v3 still loads; v2 byte-identical | Restart-load 4/4 at both viewports; CWB-P2-03; G4 v2 golden | PASS |
| AC-13 tampered custom payload refused | CWB-P2-04 | PASS |
| AC-14 Part 1 polish without changing the Part 1 digest | MIX-05, GEN-07, MOIST-10, CAP-03; digest unchanged | PASS |
| AC-15 no `[E]`, "GAMEPLAY CALIBRATION" or deer-density claim in live copy | Headless live-copy check | PASS |

**Deviation:** FR-10 says the engine accepts non-convex lanes "only through an explicit custom flag". That holds for `MultiAreaExperiment` validation. The `CanopyLightEvaluator` and `Stage5Promotion` polygon helpers were instead generalised for every woodland (see Simulation / save impact). All regression evidence is green, but a reviewer should decide whether to accept the generalisation or require it to be flag-gated.

## Remaining verification gates

- Independent fresh-thread review of the final feature commit (Part 1 + Part 2 conformance, calibration wording, determinism, v2/v3 compatibility, file fence, and the shared polygon-helper deviation above).
- Gate tier B (browser) and a full non-`--headless-only` gate on the integrated candidate.
- Integration by the single integrator onto `origin/integration/2d-sim`, then post-integration gates.
- Optional: a `selftest.sh` mutation case for the G4 comment false positive. The in-gate fixture check covers it on every run, but selftest has not been run here.

## Known limitations

- **Custom-woodland payload size not measured.** G5's five budget checks cover the existing fixtures only. No check measures the `/multi` view payload of a large custom woodland (up to 3,000 trees plus per-lane 2.5 m cells, about 2,300 cells for a 120 × 120 m field) against the 512 KiB soft target and the 4 MiB ceiling. The Edge driver captures response byte counts but neither logs nor asserts them. Status: **NOT MEASURED**.
- **Shared polygon helpers generalised** (see above). Convex results are identical except within 1e-9 m of an edge.
- **Part 1 limitations still apply:** stylised shapes (30–120 m footprint, ≥ 450 m²); lane width is an area mean; patterns are teaching shapes, not hydrology; deer presets are one `[E]` calibration number with no individual deer; the cap is a simulation guardrail; lattice placement is not a planting prescription; active-cell restriction can leave the outermost metres empty.
- **G4 summary scope:** the summary line lists only `requiredCodecs`. Jay-Windstorms and Deadwood are checked for registration but are not required keys.
- **Evidence durability:** the evidence directories are under WSL `/tmp` on this host and will not survive a reboot. Copy them to durable verification storage if the reviewer needs raw artefacts.
- **Commit identity:** the local git identity in this worktree is `DeepSeek V4.1 Flash orchestrator`. The close-out commits carry a `Co-Authored-By: Claude Opus 5.5` trailer, and the worker identity is the one recorded in this handoff.

## Unrelated work preserved

The worktree was clean at `67bc06bb` when the close-out started and was clean (`git status --porcelain` empty) before the gate and after the Part 1 runs. No stash, reset, clean or force-push was performed. No other worktree, branch, lane or save folder was modified. The evidence and helper scripts live in WSL `/tmp`, outside the repository.

## Decisions needed

1. Accept the non-flag-gated generalisation of `CanopyLightEvaluator`/`Stage5Promotion` polygon helpers, or require flag-gating before integration (FR-10 wording).
2. Whether a custom-woodland payload-budget case should be added to G5 (or to the custom suite) before or after integration.
3. Whether `jayWindstorms` and `standingDeadwood` should be added to `gate-config.json` `requiredCodecs` (separate gate-config change).
4. The G4 scanner repair also unblocks G4 on `origin/integration/2d-sim` itself. The integrator should take it with this branch, or as a separate fix if another branch needs G4 first.

## Worker assessment

Ready for review: **Yes**, with the FR-10 polygon-helper deviation flagged for the reviewer. Not integrated and not independently reviewed.

## Recommended next step

Dispatch a fresh-thread independent review against `review/multi-2d-custom-woodland-builder-ui-v3-v1` (same SHA as the final feature HEAD). Focus it on the shared polygon-helper deviation, the custom payload budget and the G4 scanner repair. Then leave the branch to the single integrator; this worker does not merge.
