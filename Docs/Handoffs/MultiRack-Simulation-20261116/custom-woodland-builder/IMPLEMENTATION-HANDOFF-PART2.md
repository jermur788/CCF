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

---

## Repair Cycle 1 — 2026-11-30

Scope: the three blocking findings from the independent review (`review/multi-2d-custom-woodland-builder-ui-v3-v1` @ `e024cc2d`, decision NEEDS CHANGES on `79e5ff66`). No other change. Base for comparison is still `origin/integration/2d-sim` = `523e2e59`; `origin/main` = `bdeb6a32` was not touched. The repair worker did not merge, rebase, force-push or start a review.

**State: NOT independently reviewed; NOT integrated; NOT merged.**

### (c) Commits

| SHA | Content |
|---|---|
| `2e4fcb9d6271a5d794653398c86ca0581ce5c4f4` | Blockers 1 and 2 (Core) plus new Core.Tests and Phase1.Save.Tests cases |
| `f2d40365398483b49fb2b88efc3605a4aa8a1920` | Blocker 3 (Ui server and `multi/api.js` decoder) |
| next commit on the branch | This Repair Cycle 1 section only |

### (a) What changed

**Blocker 1 — Heavy deer preset now has a live effect.**
- New `ForestMakerGenerator.Stage5For(recipe, stage5)`. For a recipe with a custom woodland it returns the Stage 5 options with `BackgroundBrowsePressure` set from the recipe's preset (None 0.0, Low 0.1, Standard 0.2, Heavy 0.4). For every other recipe it returns the caller's options unchanged (null stays null, so the default 0.2 applies).
- `CreateSession` uses it when the session is created. `MultiAreaContinuation.RestoreFromV3` also uses it, because the existing `RequireSameOptions` check (which must stay strict) would otherwise refuse a correct Heavy save with `SaveOptionsMismatch`.
- The four preset values in `DeerBrowsePresets.cs` are unchanged.
- Consequence: a Heavy custom save written on `79e5ff66`, which recorded 0.2 against a Heavy recipe, now fails closed on load with `SaveOptionsMismatch`. Options are never substituted on load. These saves exist only on this unintegrated branch. Standard custom saves are unaffected (the pressure is still 0.2).

**Blocker 2 — FR-10 geometry helpers are flag-gated.**
- New `src/Core/MultiArea/SimpleLanePolygon.cs` holds a marker list type, `SimpleLanePolygon<T>`, and helpers `Wrap`, `CopyOf`, `ToCanopy` and `IsSimple`.
- `MultiAreaContinuation.InfoOf` wraps a woodland's metre lane polygons only when `MultiAreaExperiment.AllowSimplePolygons` is set. Only the custom builder sets it.
- The marker survives every existing hand-off:
  - the view copy;
  - the canopy conversions in `MultiAreaContinuation`, `Stage5Annual` and `Phase2Annual`;
  - `MultiAreaUiReadout.GroundOf`;
  - `Stage5AreaInput`, Phase 2 planting validation, `ScotsPineLive` and `BirchAlderLive`, which already passed the same list reference.
- `CanopyLightEvaluator.RequireConvexCounterClockwise` / `StrictlyInside` and `Stage5Promotion.StrictlyInside` use the simple-polygon rules only for a marked lane. Every other caller gets the base `523e2e59` strict half-plane / strictly-convex code. A script compared the three legacy bodies against `523e2e59` and found them byte-identical once the one-line custom dispatch is removed.
- If a future path drops the marker on a custom lane, it fails closed: a concave lane is refused with `PolygonInvalid`. It is never silently misclassified.

**Blocker 3 — custom lane reads fit the 512 KiB soft target.**
- New `MultiViewBudget.ForCustomLaneFiltered`: a custom woodland's `GET api/multi/stand?lanes=` uses the unscaled 524,288-byte soft target and keeps the 4,194,304-byte hard ceiling. The test override behaves as before.
- Whole-stand reads, the overview and every non-custom lane read keep their existing budgets and their exact bytes.
- In `SerializeBoundedLaneStand` (custom only), a reply that already fits is returned exactly as before. Otherwise every later attempt, including the existing history and prune-log trimming and the final over-budget reply, uses the new lossless column-table tier.
- That tier is `src/Ui/MultiLaneTableCompaction.cs`. Only `view`, `scenes`, `stage4` and `ecology` are rewritten:
  - Arrays of at least 8 objects, and per-tree dictionaries, become column tables.
  - A column becomes run-length runs when that is shorter.
  - String columns and dictionary keys index one shared `$strings` list.
  - Numbers keep their exact JSON text, and nothing is rounded or dropped.
  - Arrays or dictionaries that contain an explicit `null` are left alone.
- **Format deviation, stated plainly.** The brief preferred reusing the existing tiers. Those tiers (projection, `groundCompact`, reason table, history/prune trimming) were already active on the lane read and could not reach the target: the measured floor was about 870 KB with tables alone, and the bytes are dominated by repeated keys and strings. I added this generic, lossless tier and followed the existing `groundCompact` / reason-table precedent: the server compacts, and `multi/api.js` expands.
- `multi/api.js` gains `expandColumnTables`, called once at the top of `expandCompactLanePayload`. It only repeats runs, looks up string indexes and rebuilds objects. It does no lane clipping, moisture classification, crown, light or other forestry or geometry calculation. It is idempotent: it removes `$strings` and clears the flag after expanding.

### (b) Measured payload at 3,000 living trees / 2,304 moisture cells

Method: real running server (built feature, Linux .NET 8.0.133) on an ephemeral port, driven over HTTP by an out-of-repo probe that records raw UTF-8 HTTP response body bytes. Recipe: 120 × 120 m Rectangle, 5 lanes, 2,083 stems/ha, Heavy deer. The preview reported exactly 3,000 living trees and 2,304 cells (2,084 stems/ha is refused at 3,001). Every contiguous 1-, 2- and 3-lane selection was read at Year 0 and after one real advance (Year 1). The table shows the maximum per lane count. Soft target 524,288; hard ceiling 4,194,304.

| Lane read | Before (`79e5ff66`) Y0 / Y1 | After Y0 / Y1 | Form after | % of soft (Y1) |
|---|---|---|---|---|
| One lane | 429,598 / 465,288 | **429,598 / 465,288** | plain (already fits, bytes unchanged) | 88.7 % |
| Two lanes | 832,708 / 875,082 | **266,135 / 304,270** | column tables | 58.0 % |
| Three lanes | 1,246,129 / 1,295,744 | **396,755 / 449,430** | column tables | 85.7 % |
| Overview (unchanged budget) | 155,464 / 183,959 | 155,464 / 183,959 | unchanged | — |
| Whole view (unchanged scaled budget) | 2,663,453 / 2,726,521 | 2,663,453 / 2,726,521 | unchanged | — |

- All 24 lane reads returned HTTP 200. None set `payloadBudgetExceeded`, and all kept full history (`historyTruncated` false).
- The largest lane reply is 449,430 bytes, 10.7 % of the hard ceiling.
- Preview 241,443; create 2,663,592; advance 2,746,566. These replies are outside this repair and unchanged.
- **Every tree and moisture cell is still delivered.** The five single-lane reads together deliver 3,000 / 2,745 living trees (Year 0 / Year 1) and all 2,304 cells.
- **Lossless round trip.** The built server encoder was run on all 24 pre-repair plain lane bodies and decoded with the exact `expandCompactLanePayload` from `multi/api.js` under Linux node v26.13.1. All 24 decoded to deep-equal objects, and encoding was deterministic.
- **Same check in the browser.** In headless Edge, the page's own `multi/api.js` module decoded every lane read. Trees, moisture cells and polygons were identical to the whole uncompacted view at Year 0 and Year 1.

### (d) Builds and tests (on the committed tree)

| Check | Result |
|---|---|
| Clean builds (`--no-incremental`, SDK 8.0.133): src/Core, src/Ui, tests/Core.Tests, tests/Phase1.Save.Tests, tests/Core/CustomWoodlandBuilder | 5 × **0 warnings / 0 errors** |
| tests/Core.Tests | **363/363** passed (was 360). New: CWB-R1-01 (Heavy is live at 0.4 at creation and after a year; None/Low/Standard/Heavy = 0.0/0.1/0.2/0.4 bits), CWB-R1-02 (legacy presets exactly 0.2 / `3e4ccccd`), CWB-R1-03 (30 m CCW rectangle at x = 1e-12 m, z = 10 m accepted as on base by both helpers; exact edge outside; legacy concave refused; custom concave L uses exact containment; marker present on live custom lanes and absent on a legacy preset) |
| G3 frozen anchors (the gate's own G3 script, run on this Core.Tests log) | **9/9 verified, exact, 0 drift** |
| tests/Phase1.Save.Tests | **101/101** passed (was 99). New: CWB-R1-S1 (custom Heavy V3 save → new slot store (restart) → `RestoreFromV3`: saved and live `backgroundBrowsePressure` `3ecccccd`; lanes, polygons, the simple-lane marker, every tree, every 2.5 m cell and class, and all six species identical; a re-save still records 0.4) and CWB-R1-S2 (legacy preset saves and restores 0.2). The V2 golden and prior-V3 cases still pass. `src/Core/Phase1/**` and `src/Core/Saves/**` are untouched |
| Part 1 CustomWoodlandBuilder console | **46/46** in each of two separate processes; stdout byte-identical (sha256 `1afe0fc38ada6c9b7f9a8f091879bac636fc4f8a151dab831b1ce1f7f495eeb8` both); digest **`86db0555aaf41405995b4213ecb3cbcadd9c0bab8fa36ac58bc37412dce8cbf5`** unchanged |
| Targeted browser, 1920 × 1080 (headless Edge 158 on Windows, driven by **Linux** node v26.13.1 through the archived out-of-repo CDP relay; not Linux Chromium) | **58/58 PASS**: D020; committed `drive-custom.mjs` `full` 14/14 and `restart-load` 4/4 (builder preview and create, clipped lanes, moisture cells, V3 save, server restart and Load); out-of-repo max-size driver 39/39 (the page's own re-read used `api/multi/stand?lanes=MA-B,MA-C,MA-D` and received the column-table reply at Year 0 and Year 1; the map drew 3 lane borders, 1,798 trees and 1,344 moisture cells; **0 console errors / exceptions**) |

Durable evidence: `/home/jer/.ccf-orch/evidence/custom-woodland-part2-repair1-20261130/` (`verify/`, `payload/`, `browser/`, `tools/`).

### Fence

Touched paths:
- `src/Core/CanopyLightEvaluator.cs`
- `src/Core/MultiArea/{ForestMaker/ForestMakerGenerator, MultiAreaContinuation, MultiAreaUiReadout, Phase2Annual, Stage5Annual, Stage5Promotion, SimpleLanePolygon (new)}.cs`
- `src/Ui/{MultiApi.Stand, MultiRoutes, MultiViewBudget, MultiLaneTableCompaction (new)}.cs`
- `src/Ui/multi/api.js`
- `tests/Core.Tests/{Program, CustomWoodlandRepair1Tests (new)}.cs`
- `tests/Phase1.Save.Tests/{Program, CustomWoodlandSaveTests (new)}.cs`
- this handoff

The path nearest the fence is `MultiAreaContinuation.RestoreFromV3`, which is save-restore logic but lives outside `src/Core/Phase1/**` and `src/Core/Saves/**`. Not touched:
- `Assets/**`, `Packages/**`, `ProjectSettings/**`
- `src/Core/Phase1/**`, `src/Core/Saves/**`, `src/Ui/wwwroot/**`
- `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`
- the G4 scanner and its fixture, the frozen baselines, and existing test expectations
- packages and `.vscode`

### (e) Not verified

- `build/2d-gate.sh` was not run, in either the full or `--headless-only` form. As a result, G4, G5, G7, ui-smoke, ui-smoke-multiarea, cli-safety, build-output-safety and p0-isolation were not re-run after the repair. G3 was checked only by running the gate's own G3 script on this run's Core.Tests log. `selftest.sh`, gate tier B, 1280 × 720 and all Unity/3D checks were not run. The pre-existing 1280 × 720 top-action-bar overflow was neither checked nor touched.
- Payload measurement covers one recipe, the maximum stem count, Year 0 and Year 1 only. Later years accumulate dead-tree records. If a lane read then outgrows the tables, the existing history and prune-log trimming applies first and the 4 MiB hard ceiling still holds. Other high-count shapes (L-shape, trapezoid, stream edge) were not measured.
- The committed `drive-custom.mjs` stores page errors but never asserts on them. Zero console errors is asserted only for the out-of-repo max-size run. `run-custom-edge.sh` itself was not run, because it defaults to Windows `node.exe`. Its driver was run directly under Linux node instead.
- The new tests were not executed against `79e5ff66` as a mutation check. They fail there by construction: `Stage5For` does not exist, and CWB-R1-03's first assertions repeat the reviewer's probe.
- The `SimpleLanePolygon` capability travels with the list instance. Any future code that copies a custom lane polygon with a plain `ToArray()` loses it and fails closed with `PolygonInvalid`. Only the paths listed above were audited.

### Decisions needed (Repair Cycle 1)

1. Accept the new lossless column-table wire tier for custom lane reads (a format addition with a reshaping-only decoder), or ask for an alternative.
2. Whether to add a custom-woodland payload case to G5 (not added here; the existing G5 checks and fixtures are unchanged).

**State: NOT independently reviewed; NOT integrated; NOT merged.** Next step: a fresh independent re-review of the repaired HEAD, then the single integrator.

## Repair Cycle 2 — 2026-11-30

Scope: the three blocking findings (A, B, C) from the Repair Cycle 1 delta review, `SOL-DELTA-REVIEW-PART2-REPAIR1-20261130.md` on `review/multi-2d-custom-woodland-builder-ui-v3-v1` @ `fc0bf6ee`, decision NEEDS CHANGES on `6e2b09bb`. No other change was made. Base for comparison is still `origin/integration/2d-sim` = `523e2e59`; `origin/main` = `bdeb6a32` and the review branch were not touched. The repair worker did not merge, rebase, force-push or start a review.

**State: NOT independently reviewed; NOT integrated; NOT merged.**

### Commits (on `6e2b09bb`)

| SHA | Content |
|---|---|
| `ca3485ad9df5bc6e1df86a0a3d7302ffee71594f` | Finding B: stand-origin check for custom lanes, and Core.Tests CWB-R2-01..04 |
| `9c23b5a829dcf1d3b3e46191d6db846d69d6dcc4` | Finding A: Phase1.Save.Tests CWB-R2-S1..S3 (tests only; restore behaviour unchanged) |
| `e78e68f9fd420f6444bde61128ed61f156a4a629` | Finding C: whole-frame validation in `multi/api.js`, and the Node test `compact-frame.test.mjs` |
| next commit on the branch | This Repair Cycle 2 section only |

### Finding A — prior None, Low and Heavy custom saves

**Manager ruling (authoritative, recorded as given):** This feature branch has never been merged to `integration/2d-sim` or shipped to players. The accepted policy is therefore fail-closed refusal with `SaveOptionsMismatch` for **all three** pre-fix custom-builder presets whose saved pressure disagrees with the recipe: **None, Low and Heavy**. Pre-feature Version 2 saves and non-custom Version 3 saves must keep loading with 100 % compatibility and zero silent migration. The current fail-closed restore behaviour is kept.

The Repair Cycle 1 handoff named only Heavy. That was incomplete. The prior feature SHA `79e5ff66` ran and saved every custom woodland at the default 0.2 (`3e4ccccd`), whatever its deer preset was. After Repair Cycle 1, restore rebuilds the session at the recipe's preset, so a prior save is refused whenever 0.2 differs from that preset:

| Prior (`79e5ff66`) custom save | Recipe preset now | Load result |
|---|---|---|
| None | 0.0 (`00000000`) | refused, `SaveOptionsMismatch`; slot bytes unchanged |
| Low | 0.1 (`3dcccccd`) | refused, `SaveOptionsMismatch`; slot bytes unchanged |
| Standard | 0.2 (`3e4ccccd`) | loads cleanly at 0.2, no migration |
| Heavy | 0.4 (`3ecccccd`) | refused, `SaveOptionsMismatch`; slot bytes unchanged |

No code changed for this finding. New tests pin the policy:
- **CWB-R2-S1** reproduces a `79e5ff66` save: a custom session runs one year at the default 0.2 and is then saved. The test confirms the saved pressure is `3e4ccccd`, commits it to a slot, loads it through a new slot store and asserts `SaveOptionsMismatch` for None, Low and Heavy. Every slot file stays byte-identical.
- **CWB-R2-S2** shows a prior Standard save loads at Year 1, runs at 0.2 and leaves its slot unchanged.
- **CWB-R2-S3** saves new None, Low, Standard and Heavy woodlands after one year and loads them through a fresh slot store. The saved and live pressure is the preset's value, polygons and trees are identical, the custom-lane marker survives, and a re-save records the same value.

Version 2 golden, prior-V3 and non-custom V3 save tests still pass unchanged. `src/Core/Phase1/**` and `src/Core/Saves/**` are untouched.

### Finding B — a custom lane can no longer fail open into the legacy path

The stand origin is checked at the boundary that knows it. `MultiAreaContinuation` stores `customLanes = definition.AllowSimplePolygons`, which only the custom generator sets. It passes the origin to every canopy and Stage 5 containment consumer:
- `CanopyArea.CustomLane` (new init property) — set by `ReadCanopyLight`, and by the `ModelLight` helpers in `Stage5Annual` and `Phase2Annual`, which `WindstormStep` also uses;
- `Stage5AreaInput.CustomLane` (new init property) — set in `Stage5Inputs`;
- an explicit `customLane` argument to `Stage5Promotion.Place`, to a new `Stage5Promotion.StrictlyInside(polygon, x, z, customLane, areaId)` overload (used by `ScotsPineLive`, `BirchAlderLive` and `Phase2Planting.RequireValidBatch`), and to `MultiAreaUiReadouts.GroundOf`.

One helper, `SimpleLanePolygon.ForOrigin`, applies the rule:

| Origin known to the caller | Marker present | Marker absent |
|---|---|---|
| custom (`true`) | exact simple-polygon containment | **refused, `PolygonInvalid`** ("lost its simple-lane marker") |
| legacy (`false`) | marker dropped; exact base `523e2e59` half-plane / strictly-convex rules | exact base rules |
| unknown (`null`; direct callers and existing tests) | marker decides, as in Repair Cycle 1 | marker decides |

`CanopyLightEvaluator.Evaluate` and `LightFields` apply it before any validation. When no area carries an origin, the input list is returned untouched, and a legacy plain array is never copied. Legacy containment bodies are unchanged.

New Core.Tests:
- **CWB-R2-01:** an unmarked convex custom lane is refused with `PolygonInvalid` by `Evaluate`, `LightFields`, `Stage5Promotion.StrictlyInside` and `Place`. With the marker it is evaluated normally.
- **CWB-R2-02:** an unmarked concave L custom lane is refused by the same four entry points. The test first records the reviewer's probe: the origin-blind bare predicate does read the L arm as outside. The marked L keeps arm inside and notch and inner edge outside.
- **CWB-R2-03:** a legacy origin accepts `(1e-12 m, 10 m)` in the 30 m CCW rectangle, with or without a marker, and excludes the edge and `-1e-12`. A marked concave L under a legacy origin is still refused by the strictly convex validation.
- **CWB-R2-04:** a live legacy preset session records origin `false`, and a live custom session records `true`. All of the custom session's live lane markers are then stripped in place. `ReadCanopyLight` and `Advance` both refuse with `PolygonInvalid`, and the woodland stays at Year 0.

Existing CWB-R1-03 (legacy rectangle, marked L) and the Heavy 0.4 tests pass unchanged.

### Finding C — malformed compact tables no longer mutate UI state

`multi/api.js` changes:
- Every column table is validated in full before anything is published. That covers `$t === 1` (any other version is unsupported), column names, row count, `$data` length, string-column indexes, `$keys`, run descriptors and lengths (even list, integer counts ≥ 1, no overflow), one value per row, and string-index range.
- The decoder now builds a copy instead of rewriting arrays in place, so a failure part-way leaves nothing half-decoded.
- After decoding, `requireLaneFrame` checks the frame shape: view object, `view.source`, an `areas` array of lanes with string `areaId`, and object `scenes` / `ecology` / `stage4` (with an `areas` array).
- `fetchMultiStandCFence` turns any decode or shape failure into the ordinary `{ kind: 'transport' }` read failure, with detail `Unreadable lane data: …`. Existing callers already show their normal "read failed / Re-read" alert for that outcome.
- `applyComposedStandFrame` validates before it sets `state.standOverview` and returns `false` on a bad frame.
- No forestry, geometry or numeric calculation was added. The browser still only reshapes server-authored columns, runs and strings. No new UI file, export, package or dependency was added.

**Test:** `tests/custom-woodland-ui/compact-frame.test.mjs`. It imports the real `api.js` and `store.js` under plain Linux node with no packages, stubbing only `fetch` and the few DOM handles. It drives the real `refreshMultiStandFrame` and `applyComposedStandFrame`:
- **C0:** a valid compact frame publishes.
- **C1:** an invalid run descriptor.
- **C2:** an unknown table version.
- **C3:** run overflow, odd run list, zero-length run, string index out of range, short column, missing string table and nested unknown version.
- **C4:** decoding is idempotent.

For C1–C3, each case first loads a good frame. It then asserts:
- an ordinary `transport` failure is reported and no exception escapes;
- `state.standOverview`, `view`, `scenes`, `stage4` and `ecology` are the same objects as before, and the whole last good frame is byte-identical;
- the composer refuses the same frame.

**Mutation control:** the same test run against the pre-fix `api.js` from `6e2b09bb` fails C1, C2 and C3 with the reviewer's `TypeError`s (evidence `mutation-c.log`).

### Payload (unchanged server; decoder re-checked)

The server compaction code was not changed. Measured again in the real page (120 × 120 m, 5 lanes, Heavy, 2,083 stems/ha; 3,000 living trees and 2,304 cells at Year 0, 2,745 living at Year 1). Every read was HTTP 200, soft target 524,288, hard ceiling 4,194,304:

| Lanes | Max Year 0 | Max Year 1 |
|---|---|---|
| 1 (plain) | 429,598 | 465,288 |
| 2 (tables) | 266,135 | 304,270 |
| 3 (tables) | 396,755 | 449,430 |

All 24 reads were decoded by the page's own new `api.js`. Their trees, moisture cells and polygons are identical to the whole uncompacted view. The byte counts match Repair Cycle 1 and the delta review exactly.

### Builds and tests

| Check | Result |
|---|---|
| Clean builds (`--no-incremental`, SDK 8.0.133): src/Core, src/Ui, tests/Core.Tests, tests/Phase1.Save.Tests, tests/Core/CustomWoodlandBuilder | 5 × **0 warnings / 0 errors** |
| tests/Core.Tests | **367/367** passed (was 363; +CWB-R2-01..04) |
| G3 frozen anchors (the gate's own G3 script, extracted verbatim, on this Core.Tests log; P0 DLL sha256 `9a99f781…4b3`) | **9/9 verified, exact, 0 drift** |
| tests/Phase1.Save.Tests | **104/104** (was 101; +CWB-R2-S1..S3) on the first WIP run and on two reruns at HEAD `e78e68f9`. One intermediate run was 103/104 because `NB1c` (slot-generation numbering, `expected 1, got 3`) failed. That is a known intermittent test in untouched `src/Core/Phase1` slot code, and it passed in the other three runs |
| Part 1 CustomWoodlandBuilder console | **46/46**, digest `86db0555aaf41405995b4213ecb3cbcadd9c0bab8fa36ac58bc37412dce8cbf5` unchanged |
| `compact-frame.test.mjs` (Linux node v26.13.1) | **5/5** checks pass; the pre-fix `api.js` fails 3/5 |
| Targeted browser, 1920 × 1080 (headless Edge on Windows driven by Linux node through the archived out-of-repo CDP relay; not Linux Chromium) | **60/60 PASS**: D020; committed `drive-custom.mjs` `full` 14/14 and `restart-load` 4/4; max-size driver 41/41 |

The max-size driver also included two **in-page negative controls**. A real compact lane reply was corrupted with an invalid run descriptor and, separately, an unknown table version, then handed to the live page's composer. Each returned `false` and threw nothing, and the live state objects and bytes were unchanged. The max-size run had **0 unexpected console errors / exceptions**. Expected HTTP 409 builder-preview responses were counted separately: there were 0. All three servers used ephemeral ports (none of 33767 / 43649 / 46593) and stopped on SIGINT.

Durable evidence: `/home/jer/.ccf-orch/evidence/custom-woodland-part2-repair2-20261130/` (`verify-all.log`, `build-*.log`, `g2-core-tests.log`, `g2-save-tests*.log`, `g3.log`, `g3-anchors.json`, `part1.log`, `compact-frame.log`, `mutation-c.log`, `browser/`, `tools/`).

### Fence

Touched paths, all under `Tools/MultiRackSitkaP1Lab/` except this handoff:
- `src/Core/CanopyLightEvaluator.cs`
- `src/Core/MultiArea/{BirchAlder/BirchAlderLive, MultiAreaContinuation, MultiAreaUiReadout, Phase2Annual, Phase2Planting, ScotsPine/ScotsPineLive, SimpleLanePolygon, Stage5Annual, Stage5Promotion}.cs`
- `src/Ui/multi/api.js`
- `tests/Core.Tests/{Program, CustomWoodlandRepair2Tests (new)}.cs`
- `tests/Phase1.Save.Tests/{Program, CustomWoodlandRepair2SaveTests (new)}.cs`
- `tests/custom-woodland-ui/compact-frame.test.mjs` (new)
- this handoff

Not touched:
- `Assets/**`, `Packages/**`, `ProjectSettings/**`
- `src/Core/Phase1/**`, `src/Core/Saves/**`, `src/Ui/wwwroot/**`, any C# under `src/Ui`
- `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`, `.vscode/settings.json`
- `build/2d-gate*`, frozen baselines and protected stands
- existing test expectations
- packages, npm and LFS

### Not verified

- `build/2d-gate.sh` (full or `--headless-only`), `selftest.sh`, G4/G5/G7, gate tier B, 1280 × 720 and all Unity checks were not run, as the brief directed. G3 was checked only through the extracted G3 script. The pre-existing 1280 × 720 top action bar overflow was not touched.
- The S0c `module-graph.mjs` / `js-reconstruct.mjs` gate checks were not re-run. `api.js` gained no import or export.
- Prior-SHA saves in CWB-R2-S1/S2 are reproduced in-process by running the current custom session at the `79e5ff66` default options. They are not bytes written by a `79e5ff66` build. The delta review's real prior-build slots showed the same outcomes.
- The origin check covers the consumers listed above. A future caller that builds a `CanopyArea` or `Stage5AreaInput` without setting the origin gets the marker-decides behaviour, as before.
- The browser's malformed-frame checks run in Node and through the page's composer. The full `refreshMultiStandFrame` UI alert path with a corrupted network reply was exercised only in Node with a stubbed `fetch`.

**State: NOT independently reviewed; NOT integrated; NOT merged.** Next step: a fresh independent delta re-review of the Repair Cycle 2 HEAD, then the single integrator.

## Repair Cycle 3 — 2026-11-30

Scope: Finding C only, from `SOL-DELTA-REVIEW-PART2-REPAIR2-20261130.md` on `review/multi-2d-custom-woodland-builder-ui-v3-v1` (decision NEEDS CHANGES on `696f1ea5`). Findings A and B passed there and were not touched. This is a JavaScript-only repair: **no C# file changed**. Base for comparison is still `origin/integration/2d-sim` = `523e2e59`. `origin/main` = `bdeb6a32` and the review branch were not touched. The repair worker did not merge, rebase, force-push or start a review.

**State: NOT independently reviewed; NOT integrated; NOT merged.**

### Commits (on `696f1ea5`)

| SHA | Content |
|---|---|
| `81f7972f7583260bdc5122cff4b8254cbb0b84bf` | `multi/api.js` nested-shape and row-count checks; `compact-frame.test.mjs` C5–C9 and negative-control switch; Edge driver controls; runner `NODE`/`EDGE`/`CWB_VIEWPORTS` options |
| next commit on the branch | This Repair Cycle 3 section only |

### The defect

A syntactically valid version-1 table whose `$keys` turned `view.areas[].trees` into a dictionary passed `tableColumns`. `requireLaneFrame` checked only each area's object type and `areaId`, so the composer published the overview, `applyPayload` replaced the frame, and the renderer then threw `TypeError: area.trees is not iterable`. The page lost its last good frame, showed no ordinary error and stayed busy (`reread` sets `state.busy` and does not clear it on an exception). A second gap: run lengths were bounded by the advertised row count, but that count had no limit of its own.

### What changed in `multi/api.js`

- **Nested lane shape.** `requireLaneFrame` now checks every lane with a new `requireViewArea` before anything is published. A lane must have:
  - a string `areaId`;
  - a `polygon` array of `{ xm, zm }` finite numbers;
  - an `extent` object with finite `minXM`, `minZM` and `sideM`;
  - a `trees` array of objects with a string `treeId`;
  - a `stand` object.

  When present, `label` must be a string, `cropTreeIds` a string array and `moistureCells` an array of objects with a string `moistureClass`. These are exactly the fields the map renderer, minimap, lane strip and panels iterate or dereference. The server DTO `MultiProjectedAreaViewDto` always writes them. Optional fields are not over-constrained.
- **Stage 4 lanes** (new `requireStage4Area`). When present, `ground` must be an array of cells that each have a `polygon` array. `groundCompact` must be an array of number arrays. `canopy` must be an object whose `fallenDeadwood`, if present, is an array of objects. `summary` must be an object.
- A plain object, string, number or `null` where the renderer needs an array is refused. So is a missing required field. The check applies to compact and plain lane replies alike, because `fetchMultiStandCFence` and `applyComposedStandFrame` already call `requireLaneFrame` after decoding.
- **Row counts are bounded on their own.** A table's `$n` must be an integer from 0 to 100,000 (`MAX_TABLE_ROWS`). Rows decoded across one frame must not exceed 1,000,000 (`MAX_FRAME_ROWS`). For comparison, a whole maximum 120 m stand has about 3,000 trees and 2,304 cells. Before any value is expanded, every column is checked: an explicit column must have exactly `$n` values, and run lengths must be integers ≥ 1 that never pass `$n` and add up to exactly `$n`. A zero-column table with a huge `$n` is caught by the same ceiling. The expansion loop runs only after this check, so a corrupt count is refused before allocation.
- On any failure the existing ordinary path is unchanged. `fetchMultiStandCFence` returns `{ kind: 'transport', unreadableLaneData: true, detail: 'Unreadable lane data: …' }`. `applyComposedStandFrame` returns `false` before touching state. The callers show their normal read-failure alert and clear `state.busy` (verified below).
- The wire format, server and payload bytes are unchanged. No forestry, geometry, lane clipping, moisture classification, crown or light calculation was added. The browser still only reshapes and checks server-authored data. `api.js` gained no import or export.

### Tests

**`tests/custom-woodland-ui/compact-frame.test.mjs`** runs under plain Linux node v26.13.1 with built-in modules only. It imports the real `api.js`, `store.js` and now `commands.js`. A minimal fake DOM lets the real `showAlert`/`announce` run. A renderer stand-in (`hooks.renderAll`) iterates each lane's `trees` and `polygon` and reads `extent`, matching the real renderer. It reproduces the reviewer's `TypeError` on the pre-fix code. The valid fixture now carries `label`, `extent` and `stand` like a real lane.

| Group | What it proves |
|---|---|
| C0 | valid compact frame publishes; a good real `reread` leaves no alert and clears busy |
| C1, C2, C3 | unchanged Cycle 2 cases: invalid run descriptor, unknown table version, 7 other malformed tables |
| C4 | decoding is idempotent |
| **C5** | a valid version-1 table that decodes `trees` to a dictionary (`$keys`): ordinary `transport` failure, no exception, all five state objects identical, last good frame byte-identical, composer refuses |
| **C6** | the same frame through the **real `commands.reread`** (the Re-read button path): no throw, `state.busy === false`, the ordinary blocking alert set, and the announcement "The local session process did not answer the read." The last good frame is identical |
| **C7** | 17 other wrong nested shapes, each with the C5 assertions. `trees` is a string, number, null, missing, a list of numbers, or rows without `treeId`. `polygon` is a dictionary or has a non-numeric vertex. `extent` is missing or its side is a string. `stand` is an array, `label` a number, `cropTreeIds` a dictionary, `moistureCells` a dictionary. Stage 4 `ground` is a dictionary, Stage 4 deadwood a string. A plain (uncompacted) frame has dictionary trees |
| **C8** | 8 row-count cases, each with the C5 assertions, plus one through the real Re-read path. `$n` is larger than the columns, smaller than them, or fractional. A run overshoots part-way, or runs fall short. `$n` = 100,001 with matching runs. A zero-column table has 100,001 rows. A frame has 11 × 100,000 rows |
| **C9** | `$n` = 2,000,000,000 with a matching run is refused in under 2 s, before any expansion |

Result: **10/10 groups pass** (`compact-frame.log`).

**Negative control.** The pre-fix `src/Ui/multi` tree from `696f1ea5` was exported with `git archive` and run with `CWB_MULTI_ROOT=<export> CWB_NEGATIVE_CONTROL=1`. **C0–C4 pass and C5, C6, C7 and C8 FAIL.** C5 and C6 fail with the reviewer's `TypeError: area.trees is not iterable`. C7 and C8 fail because the frame was published (`'ok' !== 'transport'`). C9 is skipped only in this control because the pre-fix decoder would try to allocate two billion values and exhaust memory instead of failing an assertion. Evidence: `compact-negative.log`.

**Browser harness.** `drive-custom.mjs` changes:
- After Save in `full` mode, the driver wraps the page's `fetch`. After a real HTTP 200 `api/multi/stand?lanes=` reply it changes that one reply, keeping its fence, and clicks the normal **Re-read** button.
- The server only uses column tables under payload-budget pressure, so this small woodland's replies are plain. The driver re-encodes the first lane's trees, without loss, in the server's version-1 table format, then corrupts them.
- **Positive control:** the valid re-encoded table is decoded and published with no alert.
- **Three negative controls:** an invalid run descriptor, an unknown table version, and `trees` decoding to a dictionary.
- Each negative control asserts five things. The five state objects are the same, and the frame JSON is byte-identical. The rendered `#map` markup is unchanged. `state.busy === false`. The ordinary "did not answer the read" alert is shown. There are no new page errors. A clean Re-read follows each control.
- A CDP tally (Runtime exceptions, `console.error`, non-network Log errors, HTTP ≥ 400 and failed loads) must find zero unexpected errors. Builder-preview HTTP 409s are counted separately.

`run-custom-edge.sh` gained `NODE=<Linux node>` with `EDGE=<launcher>` and `CWB_VIEWPORTS`. The driver now stops its launcher with SIGTERM and waits up to 30 s before SIGKILL, so a relay wrapper can stop its own Edge.

### Results

| Check | Result |
|---|---|
| `compact-frame.test.mjs`, Linux node v26.13.1 | **10/10 pass**; pre-fix `api.js` fails C5–C8 (4 groups) |
| Targeted browser, 1920 × 1080, headless Windows Edge driven by Linux node through the out-of-repo CDP relay (not Linux Chromium) | **25/25 PASS** = D020 + `full` 19/19 + `restart-load` 5/5. `full` = the 14 existing checks + 1 valid-table control + 3 corrupt-reply controls (including the **nested-dictionary** one) + 1 error tally. `restart-load` = 4 existing + 1 error tally. **0 unexpected console/runtime/network errors**; **1** expected builder-preview HTTP 409, counted separately |
| Payload bytes: the reviewer's maximum woodland (120 × 120 m, Heavy, 5 lanes, 2,083 stems/ha; 3,000 living / 2,304 cells at Year 0, 2,745 living at Year 1), all 24 contiguous 1/2/3-lane reads, HTTP 200 | **unchanged**: 1 lane 429,598 / 465,288; 2 lanes 266,135 / 304,270; 3 lanes 396,755 / 449,430 (Year 0 / Year 1) |
| All 24 real maximum-woodland lane payloads (14 server-compacted) through the repaired `applyComposedStandFrame` | **24/24 accepted**: the stricter check does not refuse real data |
| UI server build (`src/Ui`, SDK 8.0.133; needed because `multi/*.js` are embedded resources) | 0 warnings / 0 errors |

Each 1920 × 1080 browser control ran its corruption on lane MA-A, a 242-tree table, in the live five-lane custom woodland. All servers used ephemeral ports (none of 33767 / 43649 / 46593) and stopped cleanly. The Edge relay removed its temporary profile.

Durable evidence: `/home/jer/.ccf-orch/evidence/custom-woodland-part2-repair3-20261130/`. It holds `compact-frame.log`, `compact-negative.log`, `browser-1920-174638/run.log` with screenshots, `payload.log` with `payload/`, `accept-real.log`, `build-ui.log`, and `tools/` (`payload.py`, `accept-real.mjs`, the relay launcher). `browser-1920-174436/` is the first browser attempt (22 pass, 2 fail). Its two controls found no compact table to corrupt, which led to the in-page re-encoding.

### Fence

`git diff --name-only 696f1ea5..HEAD`, all JavaScript, shell or this handoff:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/compact-frame.test.mjs`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/drive-custom.mjs`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/run-custom-edge.sh`
- this handoff

Not touched: all C# (`src/Core/**`, `src/Ui/*.cs`, `tests/Core.Tests/**`, `tests/Phase1.Save.Tests/**`), `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Ui/wwwroot/**`, `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`, `.vscode/`, `build/2d-gate*`, packages, npm and LFS.

### Not verified

- As the brief directed, these were not run: Core.Tests, Phase1.Save.Tests, the Part 1 console suite, 1280 × 720, `build/2d-gate.sh`, `selftest.sh`, the full gate and Unity. No C# changed, so their Cycle 2 results (367/367, 104/104 with the known NB1c intermittency, 46/46) are inherited but were not re-measured.
- The S0c `module-graph.mjs` / `js-reconstruct.mjs` gate checks were not re-run. `api.js` gained no import or export, but `drive-custom.mjs` and `run-custom-edge.sh` grew.
- In the browser, the corrupt replies are re-encoded in the page from plain server replies. The server did not compact them, because this woodland is not under budget pressure. The 14 real server-compacted maximum-woodland payloads were checked only in Node, through `applyComposedStandFrame` (accepted). They were not corrupted inside a browser.
- The browser negative controls were not run against a pre-fix build. The pre-fix failure is shown by the Node negative control and by the Cycle 2 review's Chromium run.
- `commands.reread` still has no `try/finally` around its lane refresh. Any future renderer exception that gets past validation would still leave `state.busy` true. Fixing that needs a change to `commands.js`, which is outside this repair's writable paths.
- The 100,000 / 1,000,000 row ceilings are safety bounds chosen by the repair worker, well above measured real sizes. They are not a server contract.

**State: NOT independently reviewed; NOT integrated; NOT merged.** Next step: a fresh independent delta re-review of the Repair Cycle 3 HEAD, then the single integrator.

## Repair Cycle 4 — 2026-11-30

Scope: Finding C only, from `SOL-DELTA-REVIEW-PART2-REPAIR3-20261130.md` (review commit `6fcafb89`, decision NEEDS CHANGES on `aa61ab57`). Findings A and B were not touched. This is a JavaScript-only repair: **no C# file changed**. The comparison base is still `origin/integration/2d-sim` = `523e2e59`. `origin/main` = `bdeb6a32` and the review branch were not touched. The repair worker did not merge, rebase, force-push, open a PR or start a review.

**State: IMPLEMENTED ON TASK BRANCH — NOT INDEPENDENTLY REVIEWED — NOT INTEGRATED — NOT MERGED.**

### Commits (on `aa61ab57`)

| SHA | Content |
|---|---|
| `7e2d22b40a19b55101b6233dc31c042336234748` | `multi/api.js` declared frame schema and checks at every publication boundary; `multi/commands.js` busy backstops; `compact-frame.test.mjs` schema walker and named cases; `drive-custom.mjs` native compact control |
| next commit on the branch | This Repair Cycle 4 section only |

### Why

Cycle 3 checked the fields of `view.areas` one at a time. It missed nested collections the renderer reads from other parts of the frame. The review's real compact HTTP 200 reply with `stage4.areas[].canopy.fallenDeadwood = null` passed validation and replaced the last good frame. `buildDeadwoodNodes` then threw a `TypeError`, `state.busy` stayed true and no read-failure alert appeared. Four other shapes also passed: a Stage 4 `trees` dictionary, a per-lane `scenes` dictionary, an `ecology.areas` dictionary, and a moisture record with no coordinates.

### What changed in `multi/api.js`

- **One declared schema.** The ad-hoc `requireViewArea`, `requireStage4Area` and old `requireLaneFrame` checks are gone. In their place, `LANE_FRAME_SCHEMA` (exported) is one recursive declaration of every part of a decoded frame that the renderer, minimap, lane strip, panels and store iterate or dereference. A small walker (`checkNode`) checks it. Each node is `string`, finite `number`, `list`, keyed `dict`, `record` (named fields, each `req` or `opt`), or `any`. A record may add one rule across fields.
- **Required and optional.** A field is required when the page reads it with no fallback. It is optional when the page copes with it missing. An optional field may be absent or `null`, but if present it must have the declared shape. An absent optional section (`scenes`, `stage4`, `ecology`, or `null` Stage 4 when the read-out is unavailable) is accepted. A present section with a missing or malformed required collection is refused.
- **What the schema requires**, derived read-only from `map/renderer-svg.js`, `map/minimap.js`, `panels/*.js`, `store.js` and `main.js`:
  - **view:** `source` with finite `ecologicalYear`, `annualRevision` and `workRevision`. Also `areas`, `pending` (`.length` is read unconditionally), `events` and optional `approved.orders` / `annualHistory`.
  - **each lane:** string `areaId` and optional `label`. A `polygon` of finite `xm`/`zm`. An `extent` with finite `minXM`/`minZM`/`sideM`. `trees` as a list of records with a string `treeId`, and a `stand` record. Optional `cropTreeIds` must be strings. Optional `moistureCells` records need a string `moistureClass` **and** finite `cellX`, `cellZ`, `xm`, `zm` and `sizeM`, because `buildCustomMoistureNodes` uses all of them.
  - **scenes**, when present: a keyed record whose values are crown **lists** of records with a string `treeId`. **Decision:** when `scenes` is present, every loaded lane must have its list. `store.sceneOf` would fall back to `[]`, but that silently draws a lane with no crowns. The server always sends one list per loaded lane.
  - **stage4**, when present: `areas` (list), `models` (`isStage4` reads `models.adultModelVersion`), `pendingPrunes`, `approvedPrunes` and `pruneLog` are required. Each Stage 4 lane needs:
    - a string `areaId`;
    - a `canopy` record, because `panels/inspector.js` and `store.deadwoodOfTree` read `canopy.fallenDeadwood` with no fallback;
    - `canopy.fallenDeadwood` as a **list** whose records have the fields `buildDeadwoodNodes` reads: string `deadwoodId`, `treeId` and `cause`, and finite `u`, `v` and `deathYear`. An optional `life` needs `posture`, `stage` and `remainingVolumeM3`;
    - `trees` as a **list** of records with a `treeId`;
    - `ground` or `groundCompact`, because the overlays iterate `ground`. Expanded cells need `column`, `row`, `centreU`, `centreV` and polygon `u`/`v`. Compact rows must be numbers with at least 10 values plus whole `(u, v)` pairs, so the page's own expansion can never produce a cell with missing coordinates.

    Optional `jayWindstorms` needs `fallenStemBearings`, with optional salvage lists. Optional `deadwoodLifecycle` needs `activeStages`, `areas[].summary`, `postureLabels` and `stageLabels`.
  - **ecology**, when present: `areas` is a required **list** of records with `areaId`, because `store.ecoArea` calls `.find`. `cellsCompact` is a required list of number lists, because `compactCellsFor` iterates it. These are optional but must be well-formed when present:
    - the lists `approvedClear`, `approvedPlanting`, `pendingClear`, `pendingPlanting`, `planted`, `shelters` and `patches`;
    - the keyed records `pruneStatusByTreeId` (of records) and `speciesByTreeId` (of text);
    - the record `models`;
    - `scotsPine` and `birchAlder`. Each needs `site.mode`, `site.zones[]` (with class, label and finite bounds) and `recruits[]`.
- **Deviation from the packet, stated:** the packet suggested checking `stage4.jayWindstorms.fallenStemBearings` as "an object of numeric arrays". In Core it is `IReadOnlyDictionary<int, float>` (`JayWindstormsReadout`), serialised as `{ "<year>": <bearing> }`, and the renderer reads `fallenStemBearings[deathYear]` as a number. The schema therefore checks a keyed record of **finite numbers**.
- **Every publication boundary uses the schema:**
  - **Compact decode staging:** `expandCompactLanePayload` checks the decoded staging object before `Object.assign(payload, decoded)` and before deleting `$strings`.
  - **Plain frames:** a plain frame is checked against the same schema.
  - **Refresh:** `fetchMultiStandCFence` returns the existing `{ kind: 'transport', unreadableLaneData: true, detail: 'Unreadable lane data: …' }`.
  - **Composer:** `applyComposedStandFrame` returns `false` before assigning `state.standOverview` or publishing anything.
  - **Direct path:** `applyPayload` (two-area reads and command replies, including callers outside this fence such as `woodland.js`, `saves.js` and `time-history.js`) now checks first. If the frame is malformed, it publishes nothing, shows the ordinary read-failure alert (new exported `showReadFailure`, the same "The local session process did not answer the read." wording Re-read uses) and returns `false`. Previously it returned nothing, and callers that ignore the return value are unaffected.
  - **`run()`:** a `false` return now stops before `onCommitted`, so command callbacks never read a refused frame.
  - **No second check:** after a frame has passed, the composed frame is published through an internal `publishPayload`, which never checks again.
- All compact-table checks are unchanged: `$t` version, `$cols`, `$n`, `$data` arity, run descriptors, string indexes, dictionary keys, the 100,000-row table ceiling and the 1,000,000-row frame ceiling, all checked before allocation. The wire format, server and payload bytes are unchanged. No forestry, geometry, moisture, crown or light calculation was added, and no import was added.

### What changed in `multi/commands.js`

- A small `takeBusy(withPageClass)` helper sets `state.busy` (and optionally the `busy` page class) and returns a **release-once** function.
- `reread()` now runs its whole body (`rereadBody`) inside `try/finally { release(); }`. The early releases at each return point are kept, so the timing is as before. Because release acts only once, the `finally` never clears the busy flag of a later command that started after this one handed busy back.
- The same guard is applied to `onPlantQueue` (which also resets `state.queueRunning` in the `finally`), `onSpotQueue` and `onEconomyToggleConfirmed`. `run()` in `api.js` already had one and is unchanged apart from honouring `applyPayload`'s result.
- The two-area Re-read path uses `applyPayload`'s result and `showReadFailure()`. Busy setters in files outside the fence (`saves.js`, `woodland.js`, `woodland-inspection.js`, `main.js`, `fell-draft.js`, `time-history.js`) were not edited. They already clear busy before calling `applyPayload`, and `applyPayload` no longer throws on a malformed frame.
- This is defence in depth only. Malformed frames are refused before publication.

### Tests

**`tests/custom-woodland-ui/compact-frame.test.mjs`** (plain Linux node v26.13.1, built-in modules only):
- All Cycle 2/3 checks (C0–C9) are kept with unchanged assertions. No check is skipped outside the documented negative control. The shared helpers `assertRefusedWithoutMutation` and `assertRereadFailsCleanly` gained only an optional `base` frame parameter, which defaults to the original compact fixture.
- **Valid fixture.** The fixture is now shaped like a real custom-woodland lane read. It has every member the schema lists, at least one item in every list and one key in every keyed record, a Stage 4 lane with table-encoded deadwood, trees and `groundCompact`, scenes, moisture-cell tables, a dictionary-table `pruneStatusByTreeId`, jay/windstorm and deadwood-lifecycle sections, and Scots pine and birch/alder sites. A plain variant is built by an **independent test-side decoder**, never by the code under test, and adds expanded `ground`.
- **Renderer stand-in.** The stand-in now makes the same collection reads as the real renderer, panels and store:
  - `sceneOf(...).map` and `.slice().sort`;
  - every moisture coordinate;
  - `s4Area(...).canopy.fallenDeadwood.filter/map` and `ground` polygons;
  - `deadwoodOfTree`, `s4Tree` and `groundCell`;
  - `ecoArea`, `compactCellsFor` and `fallenStemBearings[year]`.

  On the pre-fix code it reproduces the review's deadwood `TypeError`.
- **The walker.** It enumerates every node of the exported `LANE_FRAME_SCHEMA` (158 non-`any` nodes), so the schema is the one source of truth. For each node it applies:
  - `null`, when the node is required;
  - removal of the member, when the node is a required record member;
  - a plain object or dictionary, for list nodes;
  - a list in place of a record or keyed record;
  - a string and a number, or for leaves the wrong primitive and `{}`.

  Each corruption runs against **both** a compact frame and a plain frame where it applies. In compact frames, a list table becomes a dictionary through distinct `$keys`, and a required row member is removed by dropping its column. **Every case must pass the following on every publication path:**
  - `refreshMultiStandFrame` returns `kind 'transport'`, `unreadableLaneData true` and a detail starting `Unreadable lane data: `;
  - `applyComposedStandFrame` returns `false`;
  - the real `commands.reread` throws nothing, leaves `state.busy === false`, sets the blocking alert and announces the ordinary read-failure text;
  - for plain frames, `applyPayload` returns `false` with the same alert;
  - after each path, the five state objects are identical and the last good frame is byte-identical.

  **CWB-R4-C11** asserts that every schema node ran at least one case, so the fixture and schema cannot drift apart.
  - **Top-level `view` exception:** for `view` only, `null` and removal are not walker cases. A reply with no view never reaches the decoder: `fetchMultiStandCFence` treats it as an unanswered read, an ordinary transport failure without the unreadable flag. The wrong-kind corruptions of `view` are walked.
- **Named cases** (CWB-R4-C12, 17 cases, each on every path):
  - `stage4.areas[].canopy.fallenDeadwood = null`, compact and plain;
  - `canopy = null` and `canopy` missing on a present Stage 4 area;
  - Stage 4 `trees` as a dictionary (compact keyed table) and as a plain object;
  - per-lane `scenes` as a dictionary (compact keyed table) and as a plain object, plus scenes missing a loaded lane's list;
  - `ecology.areas` as a dictionary and as a plain object;
  - a moisture record missing `cellX` and missing `xm` (compact columns dropped), and missing every coordinate (plain);
  - a Stage 4 lane with neither ground form, and a short `groundCompact` row;
  - `fallenStemBearings` as a list.
- **CWB-R4-C13 valid frames are still accepted.** It covers plain and compact frames, frames with no scenes, Stage 4 or ecology, `null` Stage 4 and ecology, every optional member absent, optional members `null`, and empty lists. Each must pass through both `refreshMultiStandFrame` and `applyPayload`.
- **CWB-R4-C14** makes the renderer throw once during a good Re-read. The exception reaches the caller, `state.busy` is cleared by the `finally`, and a later Re-read works.
- **CWB-R4-C15** uses process-level `uncaughtException` and `unhandledRejection` recorders, installed before the walker. They must stay empty.

**Negative control** (`CWB_NEGATIVE_CONTROL=1 CWB_MULTI_ROOT=<git archive of aa61ab57 src/Ui/multi>`): **10 pass, 4 FAIL, 1 skip.**
- C0–C8 pass, and C9 is skipped as documented.
- C10 fails because the old `api.js` exports no schema, so the walker cannot run against it.
- **C12 fails on its first case, `fallenDeadwood = null`**, which the old code published.
- C13 fails because the old `applyPayload` returns no boolean.
- **C14 fails because busy stays true.**

**Mutation check** (copies outside the repo; evidence `mutants.log`): the unchanged copy passes. All **8 of 8 weakened copies fail**:
- `fallenDeadwood` optional: caught by C12;
- `canopy` optional: caught by C12;
- the list check accepting records: 43 checks fail;
- moisture `cellX` dropped from the schema: caught by C12;
- the scenes coverage rule off: caught by C12;
- plain frames unchecked: 163 checks fail;
- Re-read without `finally`: caught by C14;
- `applyPayload` unchecked: 162 checks fail.

**`tests/custom-woodland-ui/drive-custom.mjs`** (1920 × 1080):
- **Linux sandbox flag.** `--no-sandbox` is passed only when the driver runs on Linux, which a Linux Chromium needs here.
- **What each corrupt-reply control records.** It now records the real server reply before changing it: status, `tablesCompacted`, lane keys and body bytes. It tallies CDP console, runtime and network errors during that control alone, in addition to the whole-run tally. It reports where the map markup differs if it does. After the closing clean Re-read, it checks that the read-failure alert has cleared.
- **Map pane pinned during each control.** The read-failure alert changes the alert strip's height. The `#map-pane` `ResizeObserver` then re-frames the map, which rescales the lane-label pills. That is layout, not publication. In the first run, all four controls differed only in lane-label pill `rect`/`text` sizes, with objects and frame bytes identical. Each control now pins `#map-pane` to its exact pixel size before the snapshot and restores it afterwards, so "unchanged map markup" means nothing was redrawn from data.
- **(a) The original tree-dictionary control** (`nested-dictionary`) is kept on the live L-shaped five-lane woodland. That server did not compact its two-lane read, so the reply is re-encoded in the page, and the log says so.
- **(b) The new native compact control** (`nativeCompactControl`):
  - creates the review's heavy woodland out of band: Rectangle 120 × 120 m, `laneCount` 5, `deerBrowsing` Heavy, 2,083 stems/ha, `edgeSeedTreeCount` 0;
  - advances one real year, so each lane has deadwood records;
  - Re-reads, then selects lane C for a three-lane read;
  - corrupts only a reply whose server body already had `tablesCompacted === true`, setting every `stage4.areas[].canopy.fallenDeadwood = null`. It is never re-encoded;
  - asserts and logs that the reply was native, then applies the same control assertions.
- `run-custom-edge.sh` is unchanged.

### Verification commands and results

```
cd /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CustomWoodland-UI-V3-20261130
PATH=~/.local/share/vite-plus/bin:$PATH node Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/compact-frame.test.mjs
cd Tools/MultiRackSitkaP1Lab && /home/jer/.dotnet-8.0.133/dotnet build src/Ui/SitkaP1.Ui.csproj
B=/home/jer/.ccf-orch/evidence/custom-woodland-part2-sol-20261130/browser-bin
LD_LIBRARY_PATH=$B/local-libs/usr/lib/x86_64-linux-gnu CWB_VIEWPORTS="1920 1080 vp1920" NODE=$(command -v node) \
  EDGE=$B/chrome-headless-shell-linux64/chrome-headless-shell \
  bash tests/custom-woodland-ui/run-custom-edge.sh /home/jer/.ccf-orch/evidence/custom-woodland-part2-repair4-20261130/browser-1920
```

| Check | Result |
|---|---|
| `compact-frame.test.mjs`, Linux node v26.13.1 | **174 passed, 0 failed.** This is 10 kept Cycle 2/3 checks, C10, 158 walker node checks (one per schema node: 1,128 corruption cases, each on every publication path), C11 and C12 (17 named cases), C13, C14 and C15 |
| Negative control against `aa61ab57` modules | 10 pass / **4 FAIL** (C10, C12, C13, C14) / 1 skip |
| Mutation check | unchanged copy passes; **8/8** weakened copies fail |
| Real captured frames through the new schema (`accept-real.log`) | **44/44 accepted.** The set has 20 frames captured this cycle on the candidate server and the review's 24 maximum-woodland lane reads (14 server-compacted). This cycle's frames cover MA-1 Year 0 and Year 1, MA-1 Mixed Year 0 and Year 1, MA-1 with Money On, and a custom woodland with jay acorns, nearby oak, windstorms and standing deadwood. That woodland has full views and 1-lane and 3-lane reads at Years 0, 1, 4 and 8. Each frame was checked twice, as the composer does |
| UI server build (SDK 8.0.133) | 0 warnings / 0 errors |
| Targeted browser, 1920 × 1080, Linux `chrome-headless-shell` 158.0.8127.88 driven by Linux node | **OVERALL PASS: 33 passed, 0 failed.** That is D020, `full` 27/27 and `restart-load` 5/5. **0 unexpected console/runtime/network errors** in each mode. **2** expected builder-preview HTTP 409s were counted separately |

Control results, verbatim from `browser-1920/run.log`:

```
CORRUPT nested-dictionary {"settled":true,"applied":"lane MA-A trees is a valid version-1 table that decodes to a dictionary of 242 entries","server":{"status":200,"tablesCompacted":false,"lanes":["MA-A","MA-B"],"bytes":345605},"mapDiff":null,"sameObjects":true,"sameBytes":true,"sameMap":true,"busy":false,"alert":true,"newErrors":[],"cdpUnexpected":[],"cdpExpected409":0}
NATIVE heavy woodland loaded {"lanes":["MA-B","MA-C","MA-D"],"deadwood":[51,52,52]}
CORRUPT native-deadwood-null {"settled":true,"applied":"stage4.areas[].canopy.fallenDeadwood = null on 3 lanes of a server-compacted reply","server":{"status":200,"tablesCompacted":true,"lanes":["MA-B","MA-C","MA-D"],"bytes":440723},"mapDiff":null,"sameObjects":true,"sameBytes":true,"sameMap":true,"busy":false,"alert":true,"newErrors":[],"cdpUnexpected":[],"cdpExpected409":0}
NATIVE native-deadwood-null yes: server reply status 200, tablesCompacted true, lanes ["MA-B","MA-C","MA-D"], body bytes 440723 (not re-encoded in the page)
```

The invalid-run and unknown-version controls and the valid-table positive control also passed. Each corrupt control was followed by a passing "a clean Re-read clears the read-failure alert" check. All servers used ephemeral ports (none of 33767 / 43649 / 46593) and stopped. No server or browser started by this cycle is left running. The pre-existing stale `sitkap1-ui` processes were not touched.

Durable evidence: `/home/jer/.ccf-orch/evidence/custom-woodland-part2-repair4-20261130/`:
- test logs: `compact-frame.log`, `compact-negative.log` (with `negative/`, the `aa61ab57` export) and `mutants.log`;
- real-frame acceptance: `accept-real.log` and `captures/`, the 24 HTTP captures from this cycle;
- browser: `browser-1920/` (`run.log`, screenshots, redacted server output) and `browser-1920.console.log`;
- build: `ui-build.log`;
- `tools/`: `capture.py`, `validate-captures.mjs`, `shape.mjs`, `mut.py` and `browser.sh`.

The first browser run (29 pass, 4 fail on map markup only) was overwritten by the pinned rerun. Its `mapDiff` output, lane-label pill sizes only, is described above.

### Finding C cases closed

| Review case | Now |
|---|---|
| Real compact HTTP 200 reply with `fallenDeadwood = null` | Refused before publication. Browser native control and Node C12/walker pass |
| Stage 4 `trees` dictionary | Refused (C12, walker `stage4.areas[].trees`) |
| Per-lane `scenes` dictionary | Refused (C12, walker `scenes{}`) |
| `ecology.areas` dictionary | Refused (C12, walker `ecology.areas`) |
| Moisture record with no coordinates | Refused (C12, walker `view.areas[].moistureCells[].*`) |
| Re-read stuck busy on an unexpected exception | `finally` backstop (C14) |

### Fence

`git diff --name-only aa61ab57..HEAD`:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/compact-frame.test.mjs`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/drive-custom.mjs`
- this handoff

Not touched: all C# (`src/Core/**`, `src/Ui/*.cs`, `tests/Core.Tests/**`, `tests/Phase1.Save.Tests/**`), `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Ui/wwwroot/**`, `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`, `build/**`, other tests, packages and dependencies.

### Not verified and residual risk

- As the brief directed, these were not run: Core.Tests, Phase1.Save.Tests, the Part 1 console suite, the 1280 × 720 run, `build/2d-gate/selftest.sh`, the full gate and Unity. No C# changed.
- The S0c `module-graph.mjs` / `js-reconstruct.mjs` gate checks were not run. `api.js` gained three exports (`LANE_FRAME_SCHEMA`, `requireLaneFrame`, `showReadFailure`), and `commands.js` imports `showReadFailure`. An integrator should run those gates.
- The schema covers what the page reads in the files listed above. It is not the server's full contract. A required member was taken only from a read with no fallback, and the stricter rules were checked against 44 real frames. Other woodland kinds may carry shapes not in that sample: presets with a `Whole` or two-zone site, an Economy On lane read, frames after real windthrow, or saved-game loads. If a real reply broke a rule, the page would show the read-failure alert and keep its last good frame. It would not fail open. The 1920 browser flow did load, save, reload and run controls with no false refusal.
- `applyPayload` now shows an alert and returns `false` on a malformed frame. Callers outside the fence (`woodland.js`, `saves.js`, `time-history.js`, `fell-draft.js`, `interactive.js`, `main.js`) ignore the return value. They publish nothing, but some then continue with their own follow-up, such as an announcement, on the unchanged last good frame.
- The pinned map pane in the browser controls removes a layout-only difference (alert-strip height → re-frame). Without pinning, the map markup differs in lane-label pill scale even though no frame was published.
- Separate observation, not changed: in the final screenshot, the "Lane C (active)" and "Lane D" label pills overlap at the top of the map. This is renderer furniture outside this fence.

**State: IMPLEMENTED ON TASK BRANCH — NOT INDEPENDENTLY REVIEWED — NOT INTEGRATED — NOT MERGED.** Next step: a fresh independent delta re-review of the Repair Cycle 4 HEAD, then the single integrator.

## Repair Cycle 5 — 2026-11-30

Scope: the two residuals in `SOL-DELTA-REVIEW-PART2-REPAIR4-20261130.md` (review commit `2fff5b5b`, decision NEEDS CHANGES on `2d41cb21`). Findings A and B were not touched. This is a JavaScript-only repair: **no C# file changed**. The comparison base is still `origin/integration/2d-sim` = `523e2e59`. `origin/main` = `bdeb6a32` and the review branch were not touched. The repair worker did not merge, rebase, force-push, open a PR or start a review.

**State: IMPLEMENTED ON TASK BRANCH — NOT INDEPENDENTLY REVIEWED — NOT INTEGRATED — NOT MERGED.**

### Commits (on `2d41cb21`)

| SHA | Content |
|---|---|
| `f1c6edd07c73ada96ebf412262678cd06d96ecc0` | `multi/api.js` completed schema and `run()` refusal re-read check; `multi/commands.js` `applyOrRefreshFrame` and the three callers; `compact-frame.test.mjs` C16–C20 and boolean walker cases; `drive-custom.mjs` two corruption controls and the Money-switch caller-refusal control |
| next commit on the branch | This Repair Cycle 5 section only |

### The two residuals, closed

1. **Schema omitted renderer-consumed nodes.** A present `ecology.birchAlder` with `species = null` passed and the legend threw on `ba.species.find`. `view.events` was `list(any)`, so `[null]` passed and `renderReceipt` threw on `event.workRevision`. Both are now refused before publication, along with the other consumed nodes the audit found (table below).
2. **Callers took the success path after a refused replacement frame.** `onEconomyToggleConfirmed` ran `resetSessionUiState()` before the replacement frame was read. It then announced "Started fresh Year-0 session …" and sent a year-preview read against the old fence, even when `applyPayload` or the lane read had refused the frame. `onPlantQueue` and `onSpotQueue` ignored the same outcome. All three now check it first.

### Consumer audit and schema nodes added (`multi/api.js`)

How the audit worked: read-only search of every `view.events`, `birchAlder`/`scotsPine`, `pruneLog`, `models`, `planted`/`shelters`/`patches`, `approved.orders`, `accounts`, `recruits`, `site.modifiers`, `jayWindstorms` and `deadwoodLifecycle` read in `map/renderer-svg.js`, `panels/work-plan.js`, `panels/inspector.js`, `panels/time-history.js`, `modes/interactive.js`, `store.js`, `main.js` and `commands.js`. Each member below is read **without a fallback**. Record shapes for lists that are empty in every capture (`events`, `pruneLog`, `accounts`, `recruits`) were taken from the Core contracts `MultiAreaWorkEvent`, `MultiAreaAreaChange`, `MultiAreaFellRecord` and `MultiAreaPruneRecord`. Shapes for the other nodes were taken from the union of all 270 Cycle 4 matrix captures (`shapes.txt`).

A new leaf kind, **`boolean`**, was added to the declared node kinds and to `checkNode`. The unused `ANY` node was removed: `view.events` was its only user.

| Node | Rule now | Consumer |
|---|---|---|
| `view.events[]` | record (was `any`) | `renderReceipt`, `renderHistory`, inspector `recordedReason` |
| `view.events[].executionKey` | required text | receipt, prune-log match |
| `view.events[].planId` | optional text | `technicalPlan` |
| `view.events[].ecologicalYear`, `.workRevision` | required finite numbers | receipt, history table |
| `view.events[].areas[]` | required list of records | receipt / history `.map`, `.reduce` |
| `…areas[].areaId` | required text | `areaShort`, history |
| `…areas[].before`, `.after` | required records with finite `livingCount` and `basalAreaM2PerHa` | receipt table |
| `…areas[].fells[]` | required list of records with text `treeId` | `.length`, `.map`, `.find` |
| `view.pending[]`, `view.approved.orders[]` | records with text `areaId` and `treeId` (were `{}`) | inspector, consent dialog, `ordersIn` |
| `view.annualHistory[].areas` | now required on a present record | `renderHistory` `record.areas.map` |
| `view.annualHistory[].areas[]` | `areaId` text; `before`/`after` as above; `naturalDeaths` now required | `renderHistory` |
| `stage4.pruneLog[]` | `executionKey`, `areaId`, `treeId` text; `crownRadiusBeforeM`, `crownRadiusAfterM`, `targetCrownBaseHeightM`, `liftsAfter` finite | `renderReceipt` pruned table |
| `stage4.jayWindstorms.options` | required record | `natural.options.jayAcornDispersal` (lens switcher, inspector) |
| `stage4.deadwoodLifecycle.causeLabels` | required record | inspector `dl.causeLabels[dw.cause]` |
| `ecology` (cross-field rule) | if any of `planted`, `shelters`, `patches` has an entry, all three must be present | `renderReceipt` reads all three once one is non-empty |
| `ecology.scotsPine.site.wholeStandLabel` | required text | inspector cards, planting note |
| `ecology.scotsPine.site.modifiers[]` | required list of records with text `speciesId`, `moistureClass` | `zoneModifierText` |
| `ecology.scotsPine.accounts[]` | required list of records | `.length`, `[length-1]`, `.find` |
| `ecology.scotsPine.livingPineAdults`, `.activePlantedPine`, `.pineDeadwood` | required finite numbers | legend, inspector |
| `ecology.scotsPine.nextYearIsGoodSeedYear` | required boolean | inspector |
| `ecology.scotsPine.plant.note` | required text | planting note, inspector |
| `ecology.scotsPine.timber.*` | `sawlogEurPerTonne`, `smallRoundwoodEurPerTonne`, `pulpChipEurPerTonne`, `greenDensityTPerM3` finite; `rule` text | timber-grader card |
| `ecology.birchAlder.site.wholeStandLabel` | required text | legend, inspector |
| `ecology.birchAlder.accounts[]` | required list of records | `ba.accounts.length` |
| `ecology.birchAlder.species[]` | **required list** of records: `speciesId`, `displayName` text; `livingAdults`, `activePlanted`, `activeRecruits`, `deadwood`, `qualityStemMinimumDbhCm`, `saplingMaterialEurPerTree`, `bulkPriceEurPerTonne`, `greenDensityTPerM3` finite; `isGoodSeedYearNow`, `nextYearIsGoodSeedYear` boolean | legend `.find` by `speciesId`, inspector `.map`/`.filter`/`.some`, planting note |

A present `ecology.birchAlder` with `species` absent, `null`, a dictionary, a `[null]` list or a primitive entry is now refused. Likewise for `accounts`, `recruits` and `site`. A present `ecology.scotsPine` behaves the same for its collections.

**Deviation from the packet, stated.** The packet asked for `ecology.scotsPine.species` to be checked "when that section is present". No captured frame has a `scotsPine.species` member: every one of the 234 frames with a `scotsPine` section has only `site`, `recruits`, `accounts`, counts, `plant` and `timber`. No consumer reads one either. Declaring it as required would refuse every valid custom woodland. Its equivalents (`recruits`, `accounts`, `site.modifiers`) are declared and tested instead.

Every Cycle 4 rule and compact-table check is unchanged.

**One change in `run()`.** After a server refusal (HTTP 409) on a lane-read stand, `run()` used to ignore a failed re-read and still show the refusal. It now shows the ordinary read failure and stops.

`refreshMultiStandFrame` gained an optional `options.beforePublish`. It runs only after the frame has passed every check, immediately before it replaces the last good frame.

### Caller-outcome change (`multi/commands.js`)

The new helper `applyOrRefreshFrame(payload, useLaneReads, what, options)` reads the replacement frame and returns a boolean:
- **Lane reads** succeed only when `refreshMultiStandFrame` returns `kind 'ok'`. On any other result except `superseded` or `budget`, it shows the ordinary read-failure alert. A budget refusal has already shown its own alert.
- **Direct replies** are checked with `expandCompactLanePayload` first. On refusal the helper shows the ordinary read-failure alert and returns `false`. Otherwise it runs `beforePublish` and returns `applyPayload`'s result.

How each caller now fails:
- **`onEconomyToggleConfirmed`.** `resetSessionUiState` is passed as `beforePublish`, so it runs only after the fresh frame has passed every check. The lane-read branch keeps `areaId: null, singleLaneMode: false` as before. **On refusal** the handler returns:
  - the last good frame, drafts, selections and local Money state stay unchanged;
  - the read-failure alert is shown;
  - nothing is announced;
  - no preview, history or structure read is sent.

  The server may already have switched; a Re-read shows it. The 409 refusal branch also checks the outcome.
- **`onPlantQueue`.** If the answered step's frame is refused, the queue sets `readFailed` and stops. The next step (Shelter or SpotClear) is not sent with the stale fence. The `finally` releases `queueRunning` and busy, then the handler re-renders the last good frame and returns. The draft is kept, `plantResult` stays `null` (nothing is reported as queued), and no preview is requested. The 409 refusal branch behaves the same way.
- **`onSpotQueue`.** On a refused frame it returns before clearing `spotDraft`. The placeholder `(queued)` result and the success announcement are not shown. The 409 branch also returns before setting `spotResult` or showing the refusal.
- **Audited and unchanged.** `onApprove`, `onCancelApproved`, `onExecuteConfirmed`, `sendAdvance`, `onCrop`, `onPruneAdd` and the remaining `run()` users go through `run()`. Its OK path already stops on a refused frame, and its refusal path now does too. `reread` already handled both outcomes.

**Busy handling.** Busy is still released exactly once by the existing `takeBusy` release-once closure and its `try/finally`. The new early returns happen after `release()`, so no successor's busy flag is cleared.

### Tests

**`compact-frame.test.mjs`.** All existing checks C0–C15 are kept with unchanged assertions. No new skip was added.
- **Fixture.** Now shaped like the Core contracts and the captured frames:
  - a full `view.events` work event and `annualHistory` before/after counts;
  - a full `pruneLog` record, `jayWindstorms.options` and `deadwoodLifecycle.causeLabels`;
  - full Scots pine and birch/alder sections. In the compact variant, `birchAlder.species` is a real column table.
- **Renderer stand-in.** It also makes the receipt's `view.events` reads, the birch/alder legend and inspector reads (`ba.species.find/map`, `accounts`, `site.wholeStandLabel`) and the Scots pine card reads.
- **Walker.** It now enumerates **231** non-`any` schema nodes (was 158), giving **1,704** corruption cases on every publication path (was 1,128). New boolean corruptions are text `'true'` and number `1`. C11 still fails if any declared node is unexercised. A walker control that bypassed boolean validation failed the three boolean walker nodes and C11 (`walker-control.log`).
- **CWB-R5-C16.** 21 residual cases, each on a plain and a natively compact frame (**42 runs**), through refresh, composer, Re-read and (plain) `applyPayload`. The cases:
  - `birchAlder.species` null, missing, dictionary, `[null]`, `[1]`, and an entry without `speciesId`;
  - `birchAlder.accounts = null`;
  - `scotsPine.recruits = null`, `scotsPine.accounts` as a dictionary, `scotsPine.accounts = [null]`, and `scotsPine.site.modifiers = null`;
  - `view.events` as `[null]`, `[1]`, a dictionary, and one object in place of the list;
  - an event missing `executionKey`, an event missing `areas`, an event area with `before = null`, and an event area with `fells` as a dictionary;
  - a prune-log entry missing `liftsAfter`;
  - `planted` without `shelters`.

  Each run asserts the same five object identities, byte-identical JSON, the ordinary read-failure alert, `state.busy === false` and zero escaped exceptions.
- **CWB-R5-C17 Money switch**, through the real `onEconomyToggleConfirmed` with stubbed DOM and fetch:
  - a direct reply with `fallenDeadwood = null`;
  - a three-lane reply whose lane read has `fallenDeadwood = null`;
  - a valid positive control, which does reset drafts, announce "Started fresh Year-0 session with Money On" and run one preview.

  The two refusal runs each assert:
  - busy and `queueRunning` are false;
  - the blocking alert is shown and the only announcement is the read-failure text;
  - the last good frame is unchanged, with the same identities and bytes;
  - drafts, selections, `plantDraft` and `spotDraft` are the same objects with the same JSON;
  - no `plantResult` or `spotResult`;
  - zero preview, history or structure follow-ups.
- **CWB-R5-C18 Queue planting** (Shelter ticked). It covers a lane-read refusal and a direct refusal. Each must pass the same assertions and send only `POST api/multi/plant/add`, with no Shelter step on the stale fence. The positive control queues both steps.
- **CWB-R5-C19 Spot Clear.** It covers a lane-read refusal, a direct refusal, and a 409 refusal whose frame is also unreadable. All three use the same assertions. The positive control queues and reports the order.
- **CWB-R5-C20 matrix acceptance.** If the Cycle 4 capture directory exists (`CWB_MATRIX_DIR` overrides the path), all captured frames are decoded twice. The check asserts zero refusals and exactly 270 frames. If the directory is absent, it prints `NOT RUN` and counts as skipped.

**`drive-custom.mjs`** (1920 × 1080):
- **New corruption kinds:** `birch-species-null`, `events-null` and `money-deadwood-null`.
- **Native compact controls.** In `nativeCompactControl`, the heavy woodland's natively compacted three-lane replies now also run `birch-species-null` and `events-null`, both with `requireNative`. Each reply is corrupted as received and never re-encoded.
- **New `moneySwitchRefusalControl`:**
  - seeds `state.plantDraft` on the live heavy woodland;
  - records every announcement with a `MutationObserver`;
  - switches Money On through the real `#economy-toggle` dialog and server;
  - sets the replacement lane read's `stage4.areas[].canopy.fallenDeadwood = null` (HTTP 200 reply, server-compacted);
  - asserts that the draft is the same object, no "Started fresh Year-0 session" announcement appears, the frame keeps the same identities and bytes, the map is unchanged, the alert is shown, busy is false, and there are no page or CDP errors;
  - then checks that a clean Re-read clears the alert and shows the server's Money On session.

`run-custom-edge.sh` is unchanged.

### Verification commands and results

```
W=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CustomWoodland-UI-V3-20261130; P=Tools/MultiRackSitkaP1Lab
E=/home/jer/.ccf-orch/evidence/custom-woodland-part2-repair5-20261130
export PATH=/home/jer/.local/share/vite-plus/bin:$PATH        # node v26.13.1
cd $W && node $P/tests/custom-woodland-ui/compact-frame.test.mjs
git archive 2d41cb21 $P/src/Ui/multi | tar -x -C $E/negative
CWB_MULTI_ROOT=$E/negative/$P/src/Ui/multi node $P/tests/custom-woodland-ui/compact-frame.test.mjs
(cd /home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review4-20261130 && node validate-matrix.mjs $W/$P/src/Ui/multi)
cd $W/$P && /home/jer/.dotnet-8.0.133/dotnet build src/Ui/SitkaP1.Ui.csproj
B=/home/jer/.ccf-orch/evidence/custom-woodland-part2-sol-20261130/browser-bin
CWB_VIEWPORTS="1920 1080 vp1920" NODE=/home/jer/.local/share/vite-plus/bin/node \
  EDGE=$B/chrome-headless-shell-linux64/chrome-headless-shell LD_LIBRARY_PATH=$B/local-libs/usr/lib/x86_64-linux-gnu \
  bash tests/custom-woodland-ui/run-custom-edge.sh $E/browser
```

| Check | Result |
|---|---|
| `compact-frame.test.mjs` | **252 passed, 0 failed, 0 skipped.** This covers the 10 Cycle 2/3 checks, C10, 231 walker node checks (1,704 corruption cases), C11–C15, and the new C16 (42 runs), C17, C18, C19 and C20 |
| C20 / reviewer's `validate-matrix.mjs` against this `api.js` | **270/270 accepted, 0 refused** (252 plain, 18 natively compact, each decoded twice) |
| Negative control against the `2d41cb21` modules | 175 pass / **4 FAIL** (C16, C17, C18, C19) / 0 skip, exit 1. Failures in detail: **C16** — `species = null` reproduces `TypeError: Cannot read properties of null (reading 'find')`; **C17** — the announcement was "Started fresh Year-0 session with Money On (active)."; **C18** and **C19** — no read-failure alert after the refused lane read. C20 passes there because the older schema is weaker. Its 1,128 walker cases match Cycle 4 |
| Walker control (boolean validation bypassed in a copy) | 4 FAIL: the three boolean walker nodes and C11 |
| UI server build (SDK 8.0.133) | 0 warnings / 0 errors |
| Targeted browser, 1920 × 1080, Linux `chrome-headless-shell` driven by Linux node | **OVERALL PASS: 41 passed, 0 failed.** That is D020, `full` 35/35 and `restart-load` 5/5. **0 unexpected console/runtime/network errors** in each mode. **2** expected builder-preview HTTP 409s were counted separately |

The new controls, verbatim from `browser/run.log`:

```
CORRUPT birch-species-null {"settled":true,"applied":"ecology.birchAlder.species = null on a server-compacted reply","server":{"status":200,"tablesCompacted":true,"lanes":["MA-B","MA-C","MA-D"],"bytes":440723},"mapDiff":null,"sameObjects":true,"sameBytes":true,"sameMap":true,"busy":false,"alert":true,"newErrors":[],"cdpUnexpected":[],"cdpExpected409":0}
NATIVE birch-species-null yes: server reply status 200, tablesCompacted true, lanes ["MA-B","MA-C","MA-D"], body bytes 440723 (not re-encoded in the page)
CORRUPT events-null {"settled":true,"applied":"view.events = [null] on a server-compacted reply","server":{"status":200,"tablesCompacted":true,"lanes":["MA-B","MA-C","MA-D"],"bytes":440723},"mapDiff":null,"sameObjects":true,"sameBytes":true,"sameMap":true,"busy":false,"alert":true,"newErrors":[],"cdpUnexpected":[],"cdpExpected409":0}
NATIVE events-null yes: server reply status 200, tablesCompacted true, lanes ["MA-B","MA-C","MA-D"], body bytes 440723 (not re-encoded in the page)
MONEY caller-refusal {"settled":true,"applied":"stage4.areas[].canopy.fallenDeadwood = null on 2 lanes of the Money switch server-compacted reply","server":{"status":200,"tablesCompacted":true,"lanes":["MA-A","MA-B"],"bytes":266506},"sameObjects":true,"sameBytes":true,"sameMap":true,"busy":false,"draftKept":true,"announced":["The local session process did not answer the read. Re-read current state"],"successAnnounced":false,"moneyBefore":{"economyEnabled":false,"label":"Money: Off"},"moneyAfter":{"economyEnabled":false,"label":"Money: Off"},"alert":true,"newErrors":[],"cdpUnexpected":[],"cdpExpected409":0}
```

The existing controls also passed, each followed by a passing clean Re-read check: `valid-table`, `invalid-run`, `unknown-version`, `nested-dictionary` (re-encoded in the page, as before) and `native-deadwood-null`. After the Money control, the clean Re-read showed `economyEnabled === true`, the server's switched session.

All servers used ephemeral ports (none of 33767 / 43649 / 46593) and were stopped. The pre-existing stale `sitkap1-ui` processes were not touched.

Durable evidence: `/home/jer/.ccf-orch/evidence/custom-woodland-part2-repair5-20261130/`:
- test logs: `compact-frame.log`, `compact-negative.log` (with `negative/`, the `2d41cb21` export) and `walker-control.log` (with `walker-control/`);
- matrix: `matrix-validate.log`;
- audit: `shapes.txt` (union shapes of the 270 captures) and `tools/shapes.mjs`;
- build: `ui-build.log`;
- browser: `browser/` (`run.log`, screenshots, redacted server output) and `browser-console.log`.

### Fence

`git diff --name-only 2d41cb21..HEAD`:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/compact-frame.test.mjs`
- `Tools/MultiRackSitkaP1Lab/tests/custom-woodland-ui/drive-custom.mjs`
- this handoff

Not touched: all C#, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Ui/wwwroot/**`, `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`, `build/**`, `run-custom-edge.sh`, packages and dependencies.

### Not verified and residual risk

- As the brief directed, these were not run: Core.Tests, Phase1.Save.Tests, the Part 1 console suite, the 1280 × 720 run, `build/2d-gate/selftest.sh`, the full gate and Unity. No C# changed. The S0c `module-graph.mjs` / `js-reconstruct.mjs` checks were not run either. `commands.js` now also imports `expandCompactLanePayload`; an integrator should run those gates.
- **Gaps in the valid-frame evidence:**
  - the record shapes for `view.events`, `pruneLog`, `accounts` and `recruits` come from the Core contracts and source reading, because those lists are empty in all 270 captures;
  - no valid frame with a real executed event, prune record or populated account was replayed through the new schema in this cycle;
  - the 1920 browser flow did execute a year advance and a Money switch with no false refusal.

  If a real reply broke a rule, the page would keep its last good frame and show the read-failure alert. It would not fail open.
- **Callers outside the fence still use the old pattern.** `dialogs/saves.js` (Load), `dialogs/woodland.js` (New woodland), `panels/time-history.js` (Skip), `panels/fell-draft.js` (Competition, Add to Fell plan), `modes/interactive.js` (Inspect cell) and `main.js` (map selection, lane focus) still ignore the frame-refresh outcome. `saves.js` and `woodland.js` call `resetSessionUiState()` before applying the replacement, the same shape as the Money residual. They publish nothing on refusal, but can reset local state or announce on the last good frame. Changing them needs a fence that includes those files.
- The Queue, Spot Clear and Money 409-refusal paths with an unreadable refusal frame were tested in Node only. In the browser, Money was tested only with a server HTTP 200 reply whose replacement frame was refused. Queue and Spot Clear caller refusal were tested in Node only.
- The Money control's replacement reply was server-compacted (Year-0 two-lane read). A plain-reply Money refusal was exercised in Node only.

**State: IMPLEMENTED ON TASK BRANCH — NOT INDEPENDENTLY REVIEWED — NOT INTEGRATED — NOT MERGED.** Next step: a fresh independent delta re-review of the Repair Cycle 5 HEAD, then the single integrator.
