# Habitat candidate bar — hand-off (Track A, 2026-12-23)

Branch `feat/engine-habitat-candidate-bar-20261223`, based on `60f62032c5a8982cfa504b7cd52793db36bd4a30`. Not pushed.
Core-only, advice-only change. No Unity, browser or page-server checks were run.

## What changed, in plain language

Before, every tree with a habitat-type defect (fork, coarse "wolf-tree" branching or trunk cavity, or any Class C grade) was
a Habitat candidate. Defects cluster (wolf trees beside a planting gap, open-grown trees along a stand edge, a group of forks),
so the overlay often showed clumps of 3 or more neighbouring trees, and up to 52 candidates in one rack.

Now the Habitat candidates are a **short, spread-out shortlist**: the stems with the strongest habitat features, **at most
3 per rack**, and **never closer than 8 m** to another candidate or a designated Habitat Tree (in any rack).

- The Crop Tree rules did not change. They still treat every stem with a habitat structure as "not Crop", so a tree that
  drops off the Habitat shortlist never becomes a Crop candidate.
- Timber class and defect notes did not change.
- Growth, mortality, saves, events, plan revisions and fingerprints are untouched. Nothing new is saved, so old saves load
  the same way (the save tests pass unchanged).

## The rule

`src/Core/MultiArea/HabitatCandidateSelection.cs`, called from `MarteloscopeRules.AssessWithCropSelection`.

1. **Feature points.** Trunk cavity 3. Forked stem or coarse branching 2. Anything else 0 (straight bole, minor sweep, or a
   Class C grade with no habitat structure). A broadleaf (sessile oak, beech, downy birch, common alder) with a feature gets 1
   more.
2. **Strong-feature gate.** The stem needs at least 1 point. If it has only 2 points (a conifer fork or wolf tree), it must not
   be among the smallest quarter of the woodland's living stems by DBH. A cavity or a broadleaf feature passes at any size.
3. **Player state.** These are never shortlisted: designated Habitat Trees (they keep their old flag, see below), designated
   Crop Trees, stems in the pending or approved Fell plan, and level fork/wolf rivals right beside a Crop Tree or Crop candidate
   (the existing release-rival rule, unchanged).
4. **Order.** Feature points, highest first. Then DBH rank, larger first. Then tree ID (ordinal). This is a total order, so
   the result does not depend on input or rack order.
5. **Accept in that order.** Skip a stem if its rack already holds 3 places, or if any accepted candidate or designated
   Habitat Tree is closer than 8 m (any rack). Designated Habitat Trees fill places and keep spacing first.

A **designated** Habitat Tree is still flagged as a candidate exactly when it has a habitat structure. That is the previous
behaviour, and the Save and Unity bridge tests depend on it. If the player designates more than 3 trees in one rack, they all
stay marked, but the rack gets no automatic suggestions.

### Calibration values (all [GAMEPLAY CALIBRATION])

| Constant | Value | Why |
|---|---|---|
| `MaxPerRack` | 3 | The owner's target of roughly 1–3 clear choices per rack. Designated Habitat Trees count. |
| `MinSeparationM` | 8.0 m (closer is refused; exactly 8 m is allowed) | The Hegyi competition cut-off and the inspector's neighbour radius. No two shortlisted trees share a neighbourhood. |
| `CavityPoints` | 3 | The cavity note is the defect rule's veteran proxy (age ≥ 60 and DBH ≥ 40 cm). |
| `ForkOrCoarsePoints` | 2 | Persistent fork and heavy side branches: the two features the tutorial teaches. |
| `BroadleafPoints` | +1 | A broadleaf in a conifer-led stand. |
| `SmallStemRankFraction` | 0.75 | 0-based DBH rank / living count must be < 0.75 for a 2-point stem. |

## Before/after: Habitat candidates per rack

Built-in woodlands grown without management (no marks or orders). Cells show old → **new** count. Produced by
`dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll --habitat-bar-report`, on the base rule and then the new
rule. The full reports, with every candidate's ID, note, species and spacing, are in the evidence folder (below).

| S1-starter | MA-A | 6 → **3** | 6 → **3** | 8 → **3** | 5 → **3** |
| S1-starter | MA-B | 7 → **3** | 9 → **3** | 9 → **3** | 6 → **3** |
| S2-working-mixed | MA-A | 5 → **3** | 0 → **0** | 0 → **0** | 1 → **1** |
| S2-working-mixed | MA-B | 0 → **0** | 0 → **0** | 0 → **0** | 0 → **0** |
| S2-working-mixed | MA-C | 4 → **3** | 4 → **3** | 3 → **2** | 7 → **3** |
| S2-three-species | MA-A | 5 → **3** | 4 → **3** | 3 → **2** | 3 → **2** |
| S2-three-species | MA-B | 0 → **0** | 0 → **0** | 0 → **0** | 0 → **0** |
| S2-three-species | MA-C | 4 → **3** | 3 → **3** | 3 → **3** | 1 → **1** |
| FM-sitka-edge-broadleaves | MA-A | 5 → **3** | 3 → **3** | 4 → **3** | 3 → **3** |
| FM-sitka-edge-broadleaves | MA-B | 1 → **1** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-sitka-edge-broadleaves | MA-C | 1 → **1** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-sitka-edge-broadleaves | MA-D | 0 → **0** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-sitka-edge-broadleaves | MA-E | 5 → **3** | 4 → **3** | 3 → **3** | 5 → **3** |
| FM-pure-sitka | MA-A | 3 → **3** | 3 → **2** | 1 → **1** | 1 → **1** |
| FM-pure-sitka | MA-B | 1 → **1** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-pure-sitka | MA-C | 1 → **1** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-pure-sitka | MA-D | 1 → **1** | 1 → **1** | 0 → **0** | 0 → **0** |
| FM-pure-sitka | MA-E | 10 → **3** | 6 → **2** | 2 → **2** | 2 → **2** |
| FM-scots-pine-two-zone | MA-A | 8 → **3** | 3 → **2** | 3 → **2** | 2 → **1** |
| FM-scots-pine-two-zone | MA-B | 1 → **1** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-scots-pine-two-zone | MA-C | 3 → **2** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-scots-pine-two-zone | MA-D | 1 → **1** | 0 → **0** | 0 → **0** | 0 → **0** |
| FM-scots-pine-two-zone | MA-E | 11 → **3** | 6 → **3** | 2 → **2** | 1 → **1** |
| FM-wet-valley-birch-alder | MA-A | 2 → **1** | 3 → **1** | 2 → **1** | 16 → **3** |
| FM-wet-valley-birch-alder | MA-B | 0 → **0** | 0 → **0** | 0 → **0** | 4 → **1** |
| FM-wet-valley-birch-alder | MA-C | 1 → **1** | 0 → **0** | 0 → **0** | 6 → **2** |
| FM-wet-valley-birch-alder | MA-D | 1 → **1** | 1 → **1** | 0 → **0** | 3 → **1** |
| FM-wet-valley-birch-alder | MA-E | 8 → **3** | 5 → **3** | 1 → **1** | 13 → **3** |
| MA-1 | MA-A | 5 → **3** | 1 → **1** | 0 → **0** | 0 → **0** |
| MA-1 | MA-B | 29 → **3** | 40 → **3** | 43 → **3** | 52 → **3** |
| MA-1-mixed | MA-A | 5 → **3** | 1 → **1** | 0 → **0** | 1 → **1** |
| MA-1-mixed | MA-B | 29 → **3** | 37 → **3** | 38 → **3** | 39 → **3** |
| Demo1-mixed-showcase-3 | MA-A | 5 → **3** | 5 → **3** | 5 → **3** | 3 → **3** |
| Demo1-mixed-showcase-3 | MA-B | 2 → **2** | 1 → **1** | 0 → **0** | 1 → **1** |
| Demo1-mixed-showcase-3 | MA-C | 3 → **3** | 6 → **3** | 4 → **3** | 6 → **3** |
| Demo1-sitka-plantation-5 | MA-A | 3 → **3** | 4 → **3** | 4 → **3** | 5 → **3** |
| Demo1-sitka-plantation-5 | MA-B | 5 → **2** | 4 → **2** | 1 → **1** | 0 → **0** |
| Demo1-sitka-plantation-5 | MA-C | 2 → **1** | 2 → **1** | 2 → **1** | 2 → **2** |
| Demo1-sitka-plantation-5 | MA-D | 2 → **2** | 3 → **3** | 2 → **2** | 3 → **2** |
| Demo1-sitka-plantation-5 | MA-E | 3 → **3** | 3 → **3** | 3 → **3** | 4 → **3** |
| Demo1-practice-wood-2 | MA-A | 3 → **2** | 3 → **2** | 2 → **2** | 1 → **1** |
| Demo1-practice-wood-2 | MA-B | 2 → **2** | 3 → **2** | 2 → **2** | 1 → **1** |

Summary over all 168 rack-years:

- Total candidates: 714 → 267.
- Largest rack: 52 → 3.
- Smallest gap between two candidates in one rack: 1.4 m → 8.4 m (checked across racks in the tests).
- 48 rack-years have no candidates, both before and after. Every one of them has no stem with a habitat structure at all
  (for example the interior racks of the 0.64 ha presets). No rack that had candidates lost all of them.
- Scenario 1 at year 0:
  - Rack 1: R1-75, R1-96, **R1-122**.
  - Rack 2: **R2-13**, R2-60, R2-96.
  - Was 6 and 7 candidates.

## Crop candidate comparison

There is no difference. The Crop candidate set, and every stem's timber class and defect note, are byte-identical before and
after:

- for all 12 built-in woodlands at years 0, 5, 10 and 20 (`CROP` and `NOTES` lines of the two reports, compared with `diff`);
- pinned in the test `Habitat bar: Crop candidates and timber notes match the base-commit pins …` at years 0 and 10.

The 12 woodlands are:

- Scenario 1 starter
- Scenario 2 Working Mixed Forest
- Scenario 2 three-species
- the four 0.64 ha Forest Maker presets
- MA-1 and MA-1 mixed
- the three Demo 1 builder templates

## Tests

New files:

- `tests/Core.Tests/HabitatCandidateBarTests.cs` (13 tests). These are session- and assessment-level tests and also build
  against the old rule.
- `tests/Core.Tests/HabitatCandidateSelectionTests.cs` (4 unit tests).
- `tests/Core.Tests/HabitatCandidateBarReport.cs` (the report; not counted as a test).

Run them alone with `--habitat-bar`.

They prove:

- **Rarity:** at most 3 per rack in every built-in woodland at years 0 and 10.
- **Anti-clumping:** at least 8 m between any two candidates, across racks.
- **Clump case:** a clump of five neighbouring wolf trees gives exactly one candidate (equal stems: ordinal tie-break).
- **Full property oracle**, in every built-in woodland and on the tutorial path:
  - every candidate has a structure and strong features;
  - player state is respected;
  - spacing and cap hold;
  - the list is maximal: every skipped strong stem is blocked by a full rack, a better stem within 8 m, or is a possible
    release rival.
- **Only strong features:** a Class C sweep is not a candidate; a smallest-quarter Sitka fork is not; a small cavity or small
  oak fork is.
- **Cross-rack spacing** and spacing around a designated Habitat Tree.
- **Player state:**
  - designated Habitat Trees fill the rack;
  - a fell-queued stem is skipped and the next clump member replaces it;
  - a Crop-marked stem is skipped.
- **Zero when nothing qualifies:** straight stand, young small stand, empty woodland, empty rack.
- **Determinism:** shuffled trees and racks (seeded, 5 rounds) on Scenario 1, wet valley, MA-1 and the clump rack. The unit
  shuffle uses 10 rounds.
- **Scenario 1 by label:**
  - at year 0, Rack 1 has 1–3 candidates including R1-122 (heavy side branches);
  - Rack 2 has 1–3 including R2-13 (fork);
  - neither is a Crop candidate.
- **Tutorial path:**
  1. Crop R1-99.
  2. Release R1-93.
  3. Designate R1-122: it stays a candidate.
  4. R2-13 is still offered.
  5. Extend Treatment proposes R2-13 with no Habitat shortfall.
- **Crop unaffected:** base-commit pins (above). Also, no stem with a habitat structure is ever a Crop candidate.
- **Advice only:** reading candidates changes no plan revision, events, trees or marks.

**Control run on the old rule.** The 13 session-level tests were built against the base Core (`60f62032`) in a throwaway
copy. 9 fail and 4 pass. Log: `old-rule-habitat-bar.log`.

- Failing: rarity, anti-clumping, oracle, clump case, strong features, cross-rack spacing, player state, Scenario 1 "1–3 per
  rack", tutorial oracle.
- Passing: Crop pins, zero case, determinism, advice-only.

**Existing tests I changed (old-rule expectations):**

- `EngineFoundationTests` "EF-R3 candidates":
  - The exact old Habitat formula is replaced with the shortlist oracle above.
  - Added the check that a structure excludes Crop.
- `CropCandidatePocketTests.OracleStemsOf`: the independent Crop oracle now excludes stems with a habitat structure, as the
  engine does. It previously read the Habitat flag, which is now only the shortlist.
- `ScenarioOneStandTests` "level wolf rival …":
  - The "lower crown is not a release rival" case made R1-93 a Subdominant fork.
  - Under the new rule, R1-93 then loses its place to the larger wolf tree R1-96, 2.4 m away. That is the anti-clumping
    rule working.
  - The case now turns R1-96 into a plain sweep, so it still tests only the release-rival exemption.

## Checks (code commit `a5096810ae9f4bd7cc1e0d55efb4d3a63bf0b0ae`; the hand-off commit after it changes only this file)

System `dotnet` 8.0.133 (pinned by `global.json`), run from `Tools/MultiRackSitkaP1Lab`.

1. **Clean Release build** (`--no-incremental`, shared compiler off): 0 warnings, 0 errors for each of:
   - `src/Ui` (compile only);
   - `tests/Core.Tests`.
2. **Core tests** (`dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll`):
   - **560/560 passed, 0 failed** in 2m23s;
   - 543 existing (3 adjusted as above) plus 17 new;
   - the EF-R2 clock flake did not occur.
3. **Frozen anchors (G3).** The gate's own G3 script from `build/2d-gate.sh` was run on that test log against
   `build/2d-gate/frozen-anchors.json`:
   - result: **9/9 frozen SHA-256 anchors verified**, 0 drift;
   - each of anchors 1–9 was compared;
   - anchors 1–6 are source pins, and the tests that recompute them passed with unchanged pins;
   - anchor 7 (Q6 pair) and anchor 9 (MA-1-MIXED 30-year) were read from the test output;
   - anchor 8 was checked from the DLL hash plus its three source pins;
   - no anchor file or pin was edited.
4. **Extra:** `tests/UnityBridge.Tests` (in-process API, loopback ephemeral port, no Unity) passed, exit 0. Its 823 checks
   include the Scenario 1 bridge assertions R1-93 "not a candidate", R1-122 "candidate" and R2-13 "proposed". The live
   marking contract passed its 1794 checks.

Evidence (not in Git) is in `CCF/Verification/20261223-TrackA-HabitatBar/` on the Files drive:

- `report-before.txt` and `report-after.txt`;
- `table.md`;
- `core-tests-final-a509.log`;
- `g3-anchors-a509.json`;
- `unity-bridge-tests.log`;
- `old-rule-habitat-bar.log`;
- build logs.

## Assumptions (ecology and gameplay)

- **Established, used qualitatively:**
  - Cavities, forks and large limbs on bigger and older trees are tree-related microhabitats.
  - Larger trees tend to carry more of them.
  - Broadleaves add structural and species diversity in a conifer-led plantation.
  - No numbers here come from literature.
- **Simplified simulation rules (pre-existing, unchanged):**
  - "Trunk cavity" is a proxy: age ≥ 60 and DBH ≥ 40 cm. It is not a modelled decay process.
  - Forks and wolf trees come from the defect rule or the Scenario 1 starting forms.
- **Gameplay calibration (new):**
  - every value in the table above;
  - the cap of 3 and the 8 m spacing serve clear advice and map legibility, not an ecological claim. Real habitat-tree
    retention can deliberately keep trees in groups.
- **Broadleaf = sessile oak, beech, downy birch, common alder.**
  - Scots pine is treated as a conifer (no bonus).
  - Whether a species is native was not considered.
- **Species source:** `TreeSpecies` from the session view or root. Trees not in the map are treated as Sitka spruce.
  `MarteloscopeAreaInput` gained an optional `TreeSpecies` field; callers that leave it out get no broadleaf bonus.

## Not tested, and open points

- **No browser, page-server or Unity runs.** The tutorial, overlay, candidate cycling (Tab), the 2.5D halos and the Unity
  walk were not checked. Node or API suites that touch Habitat candidates were not run, for example:
  - `tests/extend-treatment/extend-treatment-api.mjs`;
  - `tests/encyclopedia/*`;
  - `tests/walk-rack/*`;
  - `tests/s1-save-continuity/*`.
- **R2-13 is guaranteed at the start of Scenario 1 only.**
  - At year 5 a newly grown coarse-branching tree (R2-1) takes Rack 2's third place.
  - The tutorial's Extend Treatment step (`rack2-thinning`) comes before the first time advance, so year 0 is the state
    that matters.
  - The test covers Crop R1-99, release R1-93 and Habitat R1-122. It does not cover the player's full set of about 8 Rack 1
    Crop Trees and rivals before Extend Treatment. Those marks change the sample profile, and so the proposed Crop positions
    in Rack 2. If a proposed Crop Tree lands within release distance of R2-13, R2-13 is filtered out.
  - The new rule leaves fewer fallback forks than before, so a page-level run of the full tutorial path is worth doing.
- **Extend Treatment elsewhere.** With fewer candidates per rack, other woodlands may show a Habitat shortfall more often.
  The proposal never falls back to straight stems; that is unchanged.
- **UI text is now partly out of date.** `src/Ui/multi/encyclopedia/topics.js:605` still describes the old rule ("Class C
  stems, or trees noted with a fork, a trunk cavity or coarse branching"). That file is outside this task's fence; a UI
  follow-up should say the overlay shows the strongest few per rack.
- **Shortlist changes with player state.** Queuing a candidate for felling, or marking it as Crop, removes it, and the next
  best stem may appear in its place. This is intended, but it is visible on the map.
