# INDEPENDENT REVIEW — Demo1Rectangular tests update (7 m rule and cleared racks)

## Reviewer & Reviewed Scope

| Field | Value |
|---|---|
| Reviewer | Gemini 4 Neon (fresh, independent, read-only reviewer; no subagents) |
| Review branch | `review/multi-2d-demo1-rectangular-tests-7m-v1` |
| Candidate branch | `origin/feat/multi-2d-demo1-rectangular-tests-7m-v1` |
| Base (`origin/integration/2d-sim`) | `73bea94446678a0c93261b9927346e5c03e20d5f` |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Code commit | `a218b1285648724fb6fd03edc7113502777ddbbd` (`Tools/MultiRackSitkaP1Lab/tests/Core/Demo1Rectangular/Demo1RectangularTests.cs` only) |
| Handoff commit | `b846d8815053686a6ae990f665e0fc1c0183e309` (`Docs/Handoffs/MultiRack-Simulation-20261211/demo1-rectangular-tests-7m/**`) |
| Builder | Claude Opus 5.5 |
| Engine reference | `Docs/Handoffs/MultiRack-Simulation-20261211/builder-physical-racks-core/BUILD-HANDOFF.md` (§5 I-1, I-3; §9 R-1), `Year0RackClearance.cs`, `ForestMakerRecipe.cs`, `ForestMakerGenerator.cs`, `Year0RackLayoutGenerator.cs`, `Demo1RectangularWoodland.cs` (read-only) |

## Verification Gate Table

All commands were executed directly in this worktree with `/usr/bin/dotnet` SDK `8.0.133` and `python3 -I -B`.

| Check | Exact Command | Observed Result |
|---|---|---|
| Branch & base SHAs | `git fetch origin && git rev-parse origin/feat/multi-2d-demo1-rectangular-tests-7m-v1 origin/integration/2d-sim origin/main` | Exact match: `b846d881…`, `73bea944…`, `bdeb6a32…` |
| `.p0ref` integrity | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (gitignored, uncommitted) |
| Demo1Rectangular suite | `cd Tools/MultiRackSitkaP1Lab && timeout 180 /usr/bin/dotnet run --project tests/Core/Demo1Rectangular -c Release` | **PASS — `29/29 passed, 0 failed`**, exit `0` |
| Write scope | `git diff --name-only 73bea944 b846d881` | Allowed paths only: `Tools/MultiRackSitkaP1Lab/tests/Core/Demo1Rectangular/Demo1RectangularTests.cs` and 7 files under `Docs/Handoffs/MultiRack-Simulation-20261211/demo1-rectangular-tests-7m/` |
| Diff hygiene | `git diff --check 73bea944 b846d881` | Clean, exit `0` |
| Personal names / home paths | `git diff 73bea944 b846d881` scanned for personal names and local user-directory paths | No matches (clean) |
| Test ports free | `ss -tlnp 2>/dev/null \| grep -E ':(33767\|43649\|46593)\b'` | No listeners; all three ports free |
| Math & range oracle audit | `python3 -I -B` exhaustive check over widths 30–120 m × 2–8 racks (637 pairs) and 91×91 rectangles (8,281 sizes) | 57 m / 58 m verified narrowest; `width < 7 * racks` has 0 mismatches (62 refused pairs = 124 runs, 575 accepted = 1,150 runs); `GrossStems` matches `ForestMakerRecipe.TotalStems()` on all 8,281 sizes |
| Manifest integrity | `cd Tools/MultiRackSitkaP1Lab && sha256sum tests/Core/Demo1Rectangular/*.cs tests/Core/Demo1Rectangular/*.csproj` | All 5 hashes match `evidence/mutant-manifest-before.txt` and `…-after.txt` |

Skipped as instructed by brief: `Core.Tests`, `Phase1Save.Tests`, browser/Node/UI, `module-graph.mjs`, `selftest.sh`, `2d-gate.sh`, Unity.

## Code & Assertion Audit Summary

Line-by-line review of `git diff 73bea944 b846d881 -- Tools/` confirmed:

- **No weakened assertions, skips, or swallowed exceptions.** All 29 test names are preserved. The only `try/catch` in the file (`CheckBoundaryOwnershipAcrossRange`, lines 353–361) is pre-existing from base `73bea944` and filters strictly on `ForestMakerLaneGridAlignment`.
- **Typed refusal codes asserted throughout.** Narrow racks (`33/8`, `30/8`, `34/5`, `41/6`, `48/7`, `55/8`, and all 124 narrow combinations in the full-range loop) assert `ForestMakerRackCorridorsTooNarrow`. Missing-ownership and invalid-recipe opt-ins assert `ForestMakerRackClearanceInvalid` in both `RequireValid()` and `Decode()`. Grid-alignment refusals (`ForestMakerLaneGridAlignment`) remain asserted on both legacy `33/8` and `57/8` (both flags off). Canonical decode failures assert `ForestMakerRecipeNotCanonical` and `SchemaInvalid` in both `Decode(JNode)` and `Decode(byte[])`.
- **Real engine numbers verified against source and handoff.** `ClearedStems` (`299/298`, `860/858`, `1,035/1,034`, `1,638/1,638`, `199/195`, `151/147`) and near-cap (`2,124` living, `2,999` gross) match live engine execution on `73bea944`, and the `edges=false` living counts (`299`, `860`, `1,035`, `1,638`) match `builder-physical-racks-core/BUILD-HANDOFF.md` §5 I-3 verbatim. The 7.0 m threshold assertions (`35/5`, `42/6`, `49/7`, `56/8` accepted with every rack `7,000 mm` and non-empty; one metre narrower refused) match `Year0RackClearance.RequireDemo1RacksWideEnough` (`Demo1MinRackWidthMm = 7_000`).
- **No tautologies.** `CheckCorridorClearing` checks literal `2_000L` mm half-width and applies an independent integer-millimetre distance check (`Math.Abs(tree.XMm - centre) > halfCorridorMm`) alongside the engine's `IsInsideUnplantedRack`, comparing against the legacy no-corridor stand. `CheckGenesis` additionally pins exact hard-coded living counts in `ClearedStems`, and `CheckBoundaryOwnershipAcrossRange` uses the independent closed-form predicate `width >= 7 * racks`.
- **Canonical key order verified.** `CheckCanonicalRecipe` asserts exact canonical JSON strings for all six flag combinations matching `ForestMakerRecipe.WriteTo` (`includeMatureEdgeBroadleaves` → `rectangularBoundaryCellOwnership` → `clearExtractionRackCorridors`), verifies independent hash participation for each flag, and rejects out-of-order, `false`, non-boolean, and ownership-less corridor encodings.

## Interpretations Verdicts

| Interpretation | Verdict | Rationale |
|---|---|---|
| **57 m / 58 m replacement sizes** (Builder I-1) | **ACCEPTED (Sound)** | Under the 7.0 m rule, 8 racks require width ≥ 56 m. Independent calculation confirms 56 m hits no cell centre; 57 m / 8 hits micro-cell centres (boundary 1 at `7,125 mm`, `7125 % 250 == 125`) and no light-cell centre; 58 m / 8 hits a light-cell centre (boundary 5 at `36,250 mm`, `36250 % 2500 == 1250`). These are provably the narrowest valid 8-rack widths preserving each fixture's intent. Lengths (`40 m`, `30 m`) and test names are preserved, while the original `33 m / 8` and `30 m / 8` fixtures remain covered as typed refusals and on the legacy no-corridor recipe. |
| **Closed corridor edges** (Builder I-2) | **ACCEPTED (Sound)** | `Year0RackLayoutResult.IsInsideUnplantedRack` (`Year0RackLayoutGenerator.cs:95-135`) explicitly specifies inclusive edges (`across <= HalfWidthM + clearanceMarginM + eps`, with `CorridorTolerances.GeometryEpsilonM = 1e-9` m), and `Year0RackClearance.IsCleared` (`Year0RackClearance.cs:181-183`) documents edges inclusive. For integer millimetre positions, `|x - centre| <= 2,000 mm` is cleared and `> 2,000 mm` survives (e.g. `52 m / 6` boundary 2 at `17,333 mm` clears `x = 19,333 mm`). Aligning the test to strict `> 2,000 mm` is stricter than half-open and faithful to the engine contract. |
| **Refusal predictor `width < 7 × racks`** (Builder I-4) | **ACCEPTED (Sound)** | Independent of `RequireDemo1RacksWideEnough` (not a tautology) and mathematically exact across `[30..120] × [2..8]`: for `width < 7 * racks`, pigeonhole forces at least one rack `< 7,000 mm`; at `width == 7 * racks`, every boundary is `7,000 * i mm` (never on a 250 mm or 2,500 mm cell centre, so zero `+1 mm` shifts and every rack is `7,000 mm`); for `width >= 7 * racks + 1`, `floor(widthMm / racks) >= 7,125 mm`, so even a `-1 mm` narrowing leaves `>= 7,124 mm`. Exhaustively confirmed: 0 mismatches across 637 pairs (124 refusals, 1,150 generated corridor stands). |
| **Half-up rounding (`GrossStems`)** (Builder I-3) | **ACCEPTED (Sound)** | `ForestMakerRecipe.TotalStems()` (`ForestMakerRecipe.cs:171-182`) implements integer round-half-up `((Int128)StemsPerHa * WidthMm * LengthMm + 5e9) / 1e10`. `(width * length * 2_100 + 5_000) / 10_000` is algebraically identical across all 8,281 rectangles in `[30..120]²` without 32-bit overflow (max numerator `30,245,000`), matches the existing formula in `CheckBoundaryOwnershipAcrossRange`, and is necessary for `57 × 40` (`478.8 -> 479`). |
| **M5 surviving mutant** (Builder §4) | **ACCEPTED (Sound; see Nit F-01)** | Mutating a one-sided per-stem bound (`>` to `>=` at `Demo1RectangularTests.cs:132`) against an unchanged, conformant engine cannot fail because every surviving engine stem already satisfies `> 2,000 mm`. The closed-edge boundary is still actively enforced: a hypothetical half-open engine bug would be caught by both line 132 and the set-identity assertion on `52 m / 6`, as demonstrated by M6 killing `>` → `>=` on line 139. No coverage gap exists. |

## Findings

### F-01 — Minor discrepancy in M5 description in handoff table
- **Severity:** Nit
- **Location:** `Docs/Handoffs/MultiRack-Simulation-20261211/demo1-rectangular-tests-7m/BUILD-HANDOFF.md:77`
- **Observation:** The §4 Mutants table describes M5's edit as `Per-stem corridor bound loosened to >= 1999 mm`, whereas the raw evidence log (`Docs/Handoffs/MultiRack-Simulation-20261211/demo1-rectangular-tests-7m/evidence/mutants.txt:13`) records `== M5 half-open corridor (>= instead of >): 29/29 passed, 0 failed` (i.e., `>= 2000 mm`). The prose rationale in the same table row ("no engine stem lies exactly on a corridor edge after clearing") also matches `>= 2000 mm`.
- **Impact:** Documentation typo only; no effect on test code or verification conclusions.

### F-02 — Set-identity check in `CheckCorridorClearing` relies on engine validation for duplicate-position exclusion
- **Severity:** Nit
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/Core/Demo1Rectangular/Demo1RectangularTests.cs:138-142`
- **Observation:** `CheckCorridorClearing` asserts `expected.SetEquals(clearedTrees.Select(tree => (tree.XMm, tree.YMm, tree.AgeYears)))` without separately asserting `Equal(expected.Count, clearedTrees.Length, ...)`. Because `HashSet<T>.SetEquals` ignores duplicate elements in its `IEnumerable` argument, an explicit length check (and optionally `DbhMm`/`HeightMm`) would make the helper completely self-contained. In practice, `MultiAreaExperiment.Validate()` (`MultiAreaExperiment.cs:144,160`) already forbids duplicate positions and overlapping areas, and `CheckGenesis` independently asserts unique positions (`Demo1RectangularTests.cs:191`).
- **Impact:** Negligible; polish suggestion only.

INTEGRATION DECISION: APPROVED
