# Scenario 3 landscape feature rules — builder handoff

- Branch: `feat/engine-s3-landscape-feature-rules-20261223`, base `55a61357de7bd63add51874b00c3d2accccf1790`
- Tested code commit: `3463eb9ac` (code `2059e13ee` + tests). This handoff is a docs-only commit on top.
- Builder: claude-opus-5-5 (effort high, fast mode). Pure .NET; no Unity, browser or desktop windows used.

## What exists

A new, renderer-neutral layer in `Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/Authoring/`
(namespace `SitkaP1.Core.LandscapeFeatures.Authoring`). It is **not wired into any simulation, UI or save**, so
existing stands cannot drift. The P1 module beside it is untouched: no P1 source file was edited, its 39 tests and
its digest are unchanged.

| File | Contents |
|---|---|
| `AuthoringRules.cs` | Every size and tolerance below, as named constants. |
| `AuthoredFeatures.cs` | Immutable models: `StreamFeature`, `WalkingPathFeature`, `FootbridgeFeature`, `FenceFeature` (+ `FenceGateOpening`, `PathStile`, `FenceBayRun`), `EntryGateFeature`, `LandscapeIdCounters`, `LandscapeFeatureLayout`. |
| `LandscapeFeaturePlanner.cs` | Add / move / remove for every feature, `ValidateLayout`, `DetectStreamPathCrossings`, `EvaluateDeerEnclosure`. |
| `LandscapeLayoutRules.cs` | The single whole-layout rule check used by the planner (after every change) and the serializer (after every load). |
| `LandscapePlacementResult.cs` | `LandscapePlacementResult` and the stable `PlacementReasonCode` enum. |
| `LandscapeTreeExclusionService.cs` | `IsPointExcludedForTree`, `GetExclusionReason`, `IsInStreamWetMargin`, `FilterStartingTrees`, `FindConflictingStandingTrees`, neutral `LandscapeTreeInput`. |
| `LandscapeDeerEnclosure.cs` | `Evaluate` → `Unfenced` / `PartiallyFenced` / `EnclosedProtected` / `EnclosedButGateOpenOrBreached`. |
| `LandscapeLayoutSerializer.cs` | Version-tagged JSON (`ccf-landscape-feature-layout`, version 1) with structured load refusals. |
| `AuthoringGeometry.cs` | Small helpers on top of P1's `LandMath`, `ConvexPieces`, `StripGeometry`, `LandscapeBoundary`; id format. |

Reused from P1 (no copies): `LandPoint`, `LandMath`, `LandscapeBoundary`, `StripGeometry` (strips and boundary
clipping), `ConvexPieces`, `LandscapeTolerances`, `LandscapeCanonical`, and `RackCentrelineInput` for racks. No
`Corridors/**` change was needed. The module still compiles standalone in the isolated test project (pure BCL;
`System.Text.Json` is part of the shared framework, no package added).

### How it behaves

- Every planner call returns accepted + new layout, or refused + `ReasonCode` + one plain-English sentence. No call
  throws (null, NaN/infinity, undefined enum values, unknown or empty ids were all tested) and the input layout is
  never changed.
- After every change the **whole** layout is re-checked. A broken rule on the feature being changed is reported as it
  is; a broken rule on another feature becomes `BreaksDependant` ("Moving stream STR-001 would leave BRG-001 invalid:
  Footbridge BRG-001 is on dry ground…"). Removals with obvious dependants are refused up front with
  `HasDependants` (stream with a bridge, path carried by a bridge, fence holding a gate, opening holding a gate,
  reshaping a fence that has openings or stiles).
- Ids: `STR-`, `PTH-`, `BRG-`, `FEN-`, `GAT-`, `OPN-` (gate openings), `STL-` (stiles) + at least three digits.
  Per-kind counters live in the layout and only rise, so a removed id is never handed out again. Refusals never use up
  an id. Loaded layouts must have counters above every id in use.
- The planner holds the woodland boundary and the racks. **Every rack passed in is treated as active**; the caller
  passes only active extraction racks.

## Settled definitions and tolerances (gameplay calibration, not ecological evidence)

| Rule | Settled value / definition |
|---|---|
| Stream corridor | default 4.0 m, range 2.0–6.0 m; trees excluded across the whole corridor (channel + wet banks) |
| Active channel | **55 % of the corridor** (2.2 m at 4.0 m; 1.1 m at 2.0 m; 3.3 m at 6.0 m) |
| Wet margin | default 1.5 m beyond each bank edge, range 0–5 m; queryable only, never excludes trees, no growth effect |
| Walking path | default 1.2 m, range 0.8–2.0 m; `IsMachineRoute` is a constant `false`; JSON with `true` is refused |
| Stream / path shape | ≥ 2 points, finite, no zero-length segment, no self-crossing, bends ≤ 90° (P1 strip rule); clipped to the woodland (several pieces on a concave edge), refused if nothing is inside |
| Streams | may not cross or share banks (corridors may touch, not overlap); paths may cross streams and paths |
| Footbridge | span default 4.0 m (3.5–4.5), deck 1.4 m; **abutment = a 1.0 m × 1.4 m pad beyond each deck end** |
| Bridge centre | within **0.5 m** of the stream centreline |
| Bridge bearing | deck axis within **±35°** of square to the local stream segment (nearest segment to the centre) |
| Bridge vs channel | span ≥ channel width, **and** both abutment pads must lie wholly outside the channel strip (distance from pad to the stream centreline ≥ channel/2). This is tested geometrically, so skew, centre offset and bends are all covered. With these numbers span ≥ channel always holds (min span 3.5 > max channel 3.3); the abutment test is the binding rule. Example: on a 6.0 m stream a 4.5 m span fits square or at 20° but not at 35°; on a 4.0 m stream a 3.5 m span at 35° is refused. |
| Bridge other | whole footprint inside the woodland; no overlap with another bridge (touching is fine); a given path id must cross the stream under the deck; abutments must not overlap an extraction rack |
| Fence | stock 1.15 m / deer 1.90 m (P1's locked art-pack heights; the brief's "~1.1 / ~1.8"); 4.0 m bay metadata per segment; open or closed (≥ 3 points); no self-crossing; all vertices and segments inside (edge counts) |
| Gate opening | always 4.0 m; snaps to the nearest fence segment if within **1.0 m**, slides along the segment so the whole opening fits; refused if the segment is shorter than 4.0 m or it overlaps another opening/stile (touching is fine). A bare opening (no gate) is allowed. |
| Entry gate | 4.0 m clear opening, `Closed`/`Open`; with a parent fence it fills exactly one opening and takes the segment's bearing (requested bearing ignored); free-standing gates must lie wholly inside |
| Stile (`PathStile`) | 1.0 m, snaps like an opening; never opens the fence, so never breaks deer protection |
| Racks | rack footprint = rack width along each centreline segment. Per fence segment, the stretch inside a rack must be covered by one opening on that segment with ≤ **0.35 m** shortfall each side. Stretch > 4.7 m → `FenceRunsAlongRack` (also catches crossings worse than ~32° off square). A fence corner/end strictly inside a rack → `FenceCornerInRack`. Planned fences are checked too. Any opening (gate or bare) counts as keeping the rack open. |
| Tree exclusion | stream corridor, path, bridge deck + abutments, fence and gate lines with **0.25 m** half-width (planned fences included); edge-inclusive; non-finite point → excluded (`InvalidPosition`); negative/NaN/infinite margin → 0; reason order stream, path, footbridge, gate, fence |
| Deer enclosure | only non-planned deer fences; runs join end to end within **0.5 m** (each join exactly two ends); a loop encloses when every point of its runs is within **2.0 m** of the boundary and every boundary point is within 2.0 m of the loop (sampled every 0.25 m + vertices); any breached run, open gate or empty opening on the loop → `EnclosedButGateOpenOrBreached` |
| JSON | invariant culture, fixed field order, features in id order, `\n` line ends, shortest round-trip doubles (`R`, so `-0` and awkward values survive); every field required; unknown/duplicate fields, misspelt enums, non-finite numbers, bad/duplicate ids, dangling references refused; then the full rule check |

## P1 versus this layer

| Item | P1 (`LinearFeatureRules`, `CrossingPlanner`, `FenceAndGatewayPlanner`) | This layer (`AuthoringRules`) |
|---|---|---|
| Walking path width | 3.0–4.0 m corridor (1.4 m tread), default 3.5 m | 0.8–2.0 m, default 1.2 m |
| Stream corridor | fixed 4.0 m, 2.2 m channel, trees excluded on a 1.72 m half-width floor mask | 2.0–6.0 m, channel 55 %, trees excluded across the whole corridor |
| Footbridge | span 3.9 m fixed, created automatically where a path crosses at ≥ 45° | span 3.5–4.5 m (default 4.0), placed by the player within ±35° of square, abutments modelled |
| Gate | 3.95 m clear / 4.45 m post-to-post, created automatically where a road or rack crosses | 4.0 m clear opening, placed by the player or with the fence |
| Stile | 1.385 m | 1.0 m |
| Fence heights | 1.15 / 1.90 m | same values reused |

**A later task must choose which set the UI uses** (and whether P1's automatic bridges/gates or this layer's placed
ones drive Scenario 3).

## Interpretations worth a second look

- The packet's "EntryGate … optional `PathStile`" is modelled as the stile type that lives in
  `FenceFeature.StilePoints`; there is no separate "stile beside a gate" object.
- Removing a gate in a fence also closes its opening (so removing the gate that kept a rack open is refused). A
  bare opening is removed with `RemoveFenceOpening`. Gate and opening widths are fixed, so "narrowing" can only
  happen in a hand-edited file, which the loader refuses.
- `DetectStreamPathCrossings` reports crossings inside the woodland only (edge counts). Each one test-places a default
  bridge and reports whether it would be accepted and, if not, the planner's sentence. When the path crosses more
  than 35° off square the note says so and the suggested deck is turned to the limit (path would need a short bend).
- `MoveFence` is refused while the fence has openings or stiles (their stations would no longer mean anything);
  `SetFenceStatus` changes Intact/Breached/Planned.
- A loaded layout is rebuilt in id order (list order in the file is not meaningful).

## Checks (all on `3463eb9ac`, from `Tools/MultiRackSitkaP1Lab`, SDK 8.0.133, `MSBUILDDISABLENODEREUSE=1`)

1. `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental -nodeReuse:false` → `0 Warning(s)`, `0 Error(s)`.
2. `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` → `560/560 passed, 0 failed` (same as base, frozen baselines included; no timestamp flake seen).
3. Landscape project (`tests/Core/LandscapeFeatures`, Release, `--no-incremental`): build 0 warnings 0 errors; run:
   - `TOTAL: 90/90 passed, 0 failed` (39 P1 + 51 new, 15 suites)
   - `LANDSCAPE-SUMMARY checks=90 passed=90 failed=0 suites=15 digest=57689b8a0f60962b7a282a1f1ccf60e1fd64cd929ac794d607469447966e570b` (P1 digest unchanged)
   - `AUTHORING-SUMMARY digest=a5f3f1d3e572736ff3207944caa9fcdb8de3c8f16afa47846865d9e6a8bd0a9b` (new layer: Scenario 3 JSON, crossings, enclosure, excluded starting trees)

Extra: four deliberate rule mutations (shortfall 0.5 m, no abutment-channel test, planned fence protects, wet margin
excludes) were each caught by 1–3 failing tests and then reverted.

Not run (out of scope per packet): browser tests, module-graph, Phase1.Save.Tests, selftest.sh, Unity.

## Not covered

- Not wired anywhere: no preset, UI, save field, browsing effect or growth effect. A Scenario 3 preset still has to
  choose the P1 or authoring numbers.
- No "path running along inside a stream" rule beyond shape checks (crossing paths are fine; a path laid along a
  stream bank is not refused). Stream confluences are refused rather than modelled.
- Rack footprints are per-segment rectangles: small gaps at the outside of rack bends are not part of the footprint.
- Deer loops are found among runs joined end to end; overlapping duplicate runs or T-junction branches along the
  perimeter are not merged (they read as `PartiallyFenced`). Internal fences that meet the perimeter do not disturb a
  perimeter loop.
- Fences may cross streams and paths with no water gate or stile requirement; fence–fence crossings are allowed.
- Free-standing gates are not checked against racks.
