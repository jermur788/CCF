# INDEPENDENT REVIEW: Everyday Landscape Features Engine P1

| Item | Value |
|---|---|
| Reviewed feature branch | `feat/multi-2d-everyday-landscape-features-engine-p1-20261211-v1` |
| Reviewed HEAD | `36a3f78caa98717219e63b6594fb1edd769fd128` (code commit `0e118b71859d2976771182a91be32722426a258f` plus the handoff commit) |
| Base | `origin/integration/2d-sim` @ `f40a51020baaa2e97ea0e99495bbdc86815edec7` |
| Protected main | `origin/main` @ `bdeb6a324acaf4129c10fb0846faac8b64974360` (unchanged) |
| Review branch | `review/multi-2d-everyday-landscape-features-engine-p1-20261211-v1` |
| Date | 2026-12-11 |

## 1. Reviewer provenance

- Reviewer: Claude Sonnet 5.5 (`claude-sonnet-5-5`), effort **high**, running in a **separate, fresh thread**. It had no access to the builder's session and started no subagents.
- **Deviation (disclosed):** the task packet asked for a cross-family reviewer (Gemini/GPT). None is available on this machine. The owner approved a same-family fallback. The builder was Claude Opus 5.5, so this review is **same family** and does not give cross-family independence. I tried to offset that by running my own probes rather than trusting the builder's tests.
- Rights used: read-only on `src/`, `tests/` and `specs/`. This file and one appended line in `routing-ledger.jsonl` are the only repo writes. My probe code lived outside the repository (session scratch folder, compiled against the feature sources) and is not committed.

## 2. Reproduction (inside `Tools/MultiRackSitkaP1Lab`, SDK 8.0.134)

```bash
export PATH="$LOCALAPPDATA/Microsoft/dotnet:$PATH"; export DOTNET_ROOT="$LOCALAPPDATA/Microsoft/dotnet"
dotnet --version                                   # 8.0.134
rm -rf tests/Core/LandscapeFeatures/bin tests/Core/LandscapeFeatures/obj
dotnet restore tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj
dotnet build   tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj -c Release --no-restore -m:1
dotnet run --project tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj -c Release --no-build --no-restore   # run 1
dotnet run --project tests/Core/LandscapeFeatures/SitkaP1.LandscapeFeatures.Tests.csproj -c Release --no-build --no-restore   # run 2
```

Build (verbatim):

```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

Run 1 and run 2 (identical; 39 `PASS` lines and 0 `FAIL` lines each; exit code 0 both times; `cmp` equal):

```
SUITE corridors: 12/12 passed, 0 failed
SUITE crossings: 7/7 passed, 0 failed
SUITE fences: 12/12 passed, 0 failed
SUITE layout: 8/8 passed, 0 failed
TOTAL: 39/39 passed, 0 failed
LANDSCAPE-SUMMARY checks=39 passed=39 failed=0 suites=4 digest=57689b8a0f60962b7a282a1f1ccf60e1fd64cd929ac794d607469447966e570b
```

The builder's claim (39/39, digest `57689b8a...e570b`) is reproduced exactly. The test project was not compiled with `dotnet test`, SDK 10 or the P0 build script.

Extra check outside the suite: I re-ran the digest function with the thread culture set to `de-DE`, `tr-TR` and `fr-FR`. All three gave the same digest, so the canonical text is culture-safe.

## 3. File-fence audit

- `git diff --name-only origin/integration/2d-sim...origin/feat/multi-2d-everyday-landscape-features-engine-p1-20261211-v1` lists **30 files** (the builder's 28 code-commit files plus the 2 handoff-folder files), all under the four allowed prefixes: `specs/multi-2d-everyday-landscape-features-engine-v1/` (4 files), `Tools/MultiRackSitkaP1Lab/src/Core/LandscapeFeatures/` (16), `Tools/MultiRackSitkaP1Lab/tests/Core/LandscapeFeatures/` (8) and `Docs/Handoffs/MultiRack-Simulation-20261211/everyday-landscape-features-p1/` (2: `HANDOFF.md`, `routing-ledger.jsonl`). **Files outside the fence: 0.**
- `git diff --check` on the same range: clean (exit 0).
- `git ls-remote origin main integration/2d-sim`: `bdeb6a32...` for `main` and `f40a5102...` for `integration/2d-sim`. Both unchanged.
- Test csproj: `OutputType` Exe, no `ProjectReference`, no `PackageReference`, one `Compile Include="../../../src/Core/LandscapeFeatures/**/*.cs"`. It does not even reference `src/Core/Corridors`. No Unity, P0 or UI code. The source uses only the BCL.
- No user-account paths or personal names in the new files. Commit identity is `CCF Agent <agent@ccf.local>`, the same identity as the base history.

## 4. Requirement-by-requirement verdict

| Requirement | Verdict | Evidence |
|---|---|---|
| WalkingPath 1.4 / 3.5 (3.0-4.0) / 4.0 m snap | Met | `LinearFeatureKind.cs:30-34`; width boundary test 2.999/3.0/4.0/4.001 |
| ForestRoad 3.5 / 5.5 (5.0-6.0) / 4.0 snap, area in m² and % | Met | `LinearFeatureKind.cs:36-40`, `LinearFeature.cs:103-106`; 550 m² = 6.875 % test |
| Stream 4.0 / 2.2 / 1.72 mask, 4.0 straight and 30° bend snap, riparian read-only | Met | `LinearFeatureKind.cs:42-51`, `LinearFeature.cs:119-148`, `RiparianInfluence.cs`; test compares canonical text before and after the query |
| Clipping rectangle and irregular polygons | Met | L and U splits asserted with exact vertices and areas |
| Typed refusals (degenerate, out of bounds, width, overlap) | Met | `LandscapeRefusalCode.cs`; tests cover each |
| Footbridge ≥ 45°, 3.9 / 1.4, centre, tangent, yaw | Met | My probe in four quadrants: deck long axis is collinear with the path direction (cross product ≈ 0) and its length is 3.9 m. Compass yaw is correct (`atan2(dx,dz)`, folded to [0, π) because the deck is symmetric). `CrossingPlanner.cs:164-173`, `LandMath.cs:221-233` |
| < 45° refused; road x stream culvert code | Met (see N-1 for one edge) | Tests at exactly 45° (bridged) and 30° (refused) |
| PostAndWire 4.0 / 1.15 never excludes deer; DeerMesh 4.0 / 1.90 | Met | `FencePlan.cs:21`, `FenceTypes.cs`; test with a closed post-and-wire ring |
| ProtectedEnclosure and exact point-in-polygon, protecting only when closed, intact and all gates closed | Met | `FencePlan.cs:63-66,98-102`. My probes: concave enclosure on both windings protects the interior and not the notch; one breach or open gate exposes everything |
| Posts ≥ 15 years: advisory only | Met | `FenceAndGatewayPlanner.cs:185-190`; fence element count is unchanged in the test |
| Gate 3.95 / 4.45, snaps where road or rack meets a fence | Met | Test asserts posts at 7.775 and 12.225 |
| Stile 1.385, no closure break | Met | Test asserts no extra posts and protection kept |
| PostStart/PostEnd with zero double posts at joints | Met | `FenceAndGatewayPlanner.cs:130-134`. I hand-checked every ps/pe pairing, including closed rings and gates at index 0 |
| BoundaryGateway with outward normals, both windings, irregular polygons | Met | My probes: clockwise L and U input gives correct normals on concave edges, a concave (reflex) vertex and a convex corner. The ring is canonicalised to counter-clockwise, so the result is winding-independent by construction |
| Combined `IsPlantingExcluded(x,z,margin)`, read-only stem preview, totals, canonical order | Met | Inclusion-exclusion union is exact (tests; 6 stacked paths give 405.000 m² in my probe). Stem input is not mutated (reference and value snapshot test) |
| Determinism / no unordered iteration | Met | `Dictionary` is only used for lookups and counters, `HashSet<int>` only for `Add`; no iteration over either. Culture-safe (see section 2) |

## 5. Test quality

Overall good. Expected values come from independent arithmetic (for example `3.5*70 + 3.44*80 - 3.5*3.44`, exact gate post stations 7.775 and 12.225, yaw π/6), not from calling the code under test. Boundary values are probed on both sides (2.999 / 3.0, 21.75 versus 21.75 + 1 µm). The constants asserted with tolerance 0 only repeat locked values, which is intended.

Gaps found (all NON-BLOCKING; I covered each with a probe and the behaviour was correct):

- Gateway normals are asserted on a counter-clockwise L only. A clockwise irregular input is not asserted (canonicalisation makes it equivalent).
- Footbridge yaw is asserted in the first quadrant only. I verified all four quadrants.
- No test of a concave deer enclosure, or of a clockwise ring, for `IsProtectedFromDeer`. Verified in probes (interior true, notch false, area 1350 m²).
- No test that the canonical text is culture-independent. Verified with `de-DE`, `tr-TR` and `fr-FR`.

## 6. Findings

No BLOCKERS. All findings below are NON-BLOCKING.

**N-1 (NON-BLOCKING) `CrossingPlanner.cs:93-99`.** For a forest road crossing a stream within about 1.95 m of the woodland edge, the 3.9 m "deck end inside boundary" test marks the crossing `CrossingOutsideBoundary` before the road check. The road is still refused and never gets a footbridge, but the locked wording is "culvert/road-bridge-required". Probe: stream at z = 1, road along x = 50 gives `CrossingOutsideBoundary`. Suggest testing the road case before the deck-end containment (only the hit point needs to be inside).

**N-2 (NON-BLOCKING) `StripGeometry.cs:106-114`.** The self-overlap check compares every pair of non-adjacent segments against the full width. A perfectly straight polyline whose vertices are closer together than the width is refused `SelfOverlappingFootprint`. Probe (path, width 3.5 m): vertices every 2.0 m refused; every 3.5 m accepted; one extra vertex 1 m from another refused. This is a conservative false refusal, not a wrong accept. It is only stated as "no self-overlap" in spec §2. Callers (the future 2D editor) must simplify dense centrelines; document this in Part 2, or skip pairs with no real turn.

**N-3 (NON-BLOCKING) `FenceAndGatewayPlanner.cs:78-82`, `FencePlan.cs:63`.** When a gate cannot be placed (road or rack crossing too near a fence corner) the planner records `GateDoesNotFitOnEdge` and leaves the fence continuous. The enclosure still reports `IsProtecting` true (probe F: two refusals, `IsProtectedFromDeer(40,40)` true). The refusal is typed and visible, so this is acceptable for Part 1. Part 2 UI must surface these refusals.

**N-4 (NON-BLOCKING) `FenceAndGatewayPlanner.cs:146-174`.** A walking path that passes exactly through a fence vertex finds a crossing on both adjacent edges and builds two stiles for one crossing (probe G: 4 stiles for 2 corner crossings). Rare, degenerate input; each stile is still 1.385 m on a real segment and closure is unaffected.

**N-5 (NON-BLOCKING) `FenceAndGatewayPlanner.cs:100-101`.** Gate ids (`GT-nnn`) are positional (fence order, edge, station), and `GateStates` is keyed by them. Adding or reordering a fence renumbers gates, so a saved gate-state map would then point at the wrong gate. Part 2 save/load must key by a stable value, or this must be documented as a limit.

**N-6 (NON-BLOCKING, theoretical, not reproduced) `FenceAndGatewayPlanner.cs:133-134`.** Gate `PostStart` and `PostEnd` are always true. Two gates that abut exactly across a corner (one ending at an edge's end, the next starting at the next edge's start) would draw two posts at one point. A gate must fit wholly on its edge and the overlap test is per edge, so only an exact 4.45 m edge could do it. I could not build it with ordinary inputs; no action needed now.

**N-7 (NON-BLOCKING) `StripGeometry.cs:41,45`.** `Points` and `Pieces` return the internal arrays directly, so a caller that casts back to `LandPoint[]` could mutate a feature. Public inputs are copied (`ToArray`) and no engine path mutates anything; `LinearFeature.Centreline` is an array behind `IReadOnlyList` (probe L). A defensive `Array.AsReadOnly` would close it.

**N-8 (NON-BLOCKING) performance note.** `ConvexPieces.UnionFootprintWithin` is inclusion-exclusion with pruning. It is exact and fast for the tested layouts (2129 m² union of a stream, 8 paths: 0 ms). Heavily stacked features (unchecked path-path overlaps) can grow exponentially for very large stacks. Not a Part 1 problem; re-measure before wiring to large layouts.

## 7. The builder's declared deviations

| Deviation | Decision | Why |
|---|---|---|
| About 300 duplicated geometry lines instead of reusing `Corridors` | Acceptable | The packet isolates the module, and sharing would need edits outside the fence. Merging them is a later refactor. Risk: the two geometry copies can drift. |
| Overlap pairs checked: any pair with a stream, plus road-road; path-path and path-road unchecked | Acceptable | Documented in spec §3. Matches the locked "road on a stream" example. Paths meeting roads at grade is plausible. Union maths stays exact (6 stacked paths = 405.000 m²). |
| A T-junction road (or a path ending within the stream clearance) is refused | Acceptable for Part 1 | Documented as a known limit in spec §3 and §8. Probe: a path ending 3 m from a stream is refused, 10 m accepted. Conservative, typed refusal. Needs junction modelling later. |
| Stream exclusion uses the 1.72 m floor mask, not the full 4.0 m corridor | Acceptable | Matches locked Pack 1 (the mask is the half-width). Tests pin both edges (1.72 excluded, 1.72 + 1 µm free). |
| Stile snaps to the segment centre (up to 2 m from the crossing; both points reported) | Acceptable | Matches the spec wording; the crossing point is kept in the record. See N-4 for the corner case. |
| Gates need a drawn fence line | Acceptable | Stated in spec §8; no fence means nothing to gate. |
| 10 m riparian strip | Acceptable as a labelled placeholder | Spec §7 marks it "needs research"; it is a read-only query that changes no moisture class. Do not present it as ecology. |
| 15-year post figure | Acceptable | Advisory only, no deletion, labelled as calibrated to the packet's reference (not independently verified, and I did not verify it either). |
| Commit identity `CCF Agent` | Acceptable | Same identity as the existing history on the base. |

## 8. Not verified

- Behaviour inside Unity, the 2.5D renderer, the annual pipeline, saves or UI. None is in scope for this module.
- The wider `tests/Core.Tests` suite was not run (the module is not referenced by `SitkaP1.Core.csproj` or the solution).
- The IS 436 15-year figure and the 10 m riparian width were not checked against sources.
- This review is same family as the builder (see section 1).

## 9. Conclusion

The build is clean (0 warnings, 0 errors), 39/39 checks pass twice with an identical digest, the file fence holds exactly, and every locked requirement was checked against code and exercised by my own probes. The only defects found are minor, typed or degenerate-input cases listed above. None breaks a locked requirement in normal use.

INTEGRATION DECISION: APPROVE
