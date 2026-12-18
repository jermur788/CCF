# Crop Tree candidate balance: independent review

- **Commit reviewed:** `9035f05ea50edb4390322df86b4eba9cd19521c9`, branch `feat/multi-2d-crop-candidate-balance-20261218`. It has three commits: `f46685d1` (audit), `5e4425f7` (implementation) and `9035f05e` (handoff).
- **Base:** `4a8786bad1482feb60e3abf364122dad0ccfc4a5`, the `origin/integration/2d-sim` tip. The base is an ancestor of the reviewed commit.
- **Reviewer role:** independent reviewer. I changed nothing in the work under review. This report and one ledger line are the only files I wrote. I did not push or merge.
- **Scope of verification:** a .NET build, the Core and Save suites, two API-level Node suites, and my own measurement probes. All of it ran locally on this commit. No Unity, no browser and no rendered player review. The player-visible numbers below come from applying the UI's own display filter to engine rows. That filter's output is cross-checked by the B11 API test, which reports 140 Scenario 2 proposals, the same as my Year 0 "shown" total.

## Commands run and results

All commands were run from `Tools/MultiRackSitkaP1Lab`, with the git-ignored pinned P0 reference copied in. `sha256sum -c` on it reported OK; its hash starts `9a99f781`. The SDK was 8.0.134, which `global.json` allows (8.0.133, latestPatch).

| Command | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Succeeded, 0 warnings, 0 errors |
| `dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 0 warnings, 0 errors |
| `dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll` | **516/516 passed**. This covers the frozen P0 source and blob checks, the determinism anchors, DXC-10 starter hashes, BFD-07 zero drift, Quick-Mark, EF-R3 area-order independence and the nine new balance cases. |
| `dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | **104/104 passed** |
| `node --test tests/b11-playtest-fixes-20261218/stands.test.mjs` (real UI server) | 3/3 passed. The tutorial's starter "good first example" is still `MA-A-0099` (26.2 cm vs max 24.8 cm). The Working Mixed Forest API proposals and map flags still agree ("140 proposals checked"). |
| `node tests/quick-mark/quick-mark-api.mjs` | 12/12 passed |
| `git diff --check 4a8786ba..9035f05e` | Clean |
| `git diff --name-only 4a8786ba..9035f05e` | 10 files, all inside the fence (see the audit below) |
| Privacy grep of the full diff (home paths, personal names, mail domain, host directory names) | No matches |
| `git log 4a8786ba..9035f05e` authors | All three commits are by "CCF Agent" |

### Do the new tests fail on the base selection logic?

I made a scratch copy of the project outside the repository and checked out the two base Core files (`CropCandidateSpacing.cs` and `Marteloscope.cs`). The only edit was a compile shim: an unused `RackId` record parameter. I then ran the full new test tree against that copy.

- All six requirement checks in `CropCandidateBalanceTests` **fail on base**:
  - Scenario 1 local strength fails with `MA-A-0118 beside MA-A-0110, MA-A-0118 beside MA-A-0124`.
  - Scenario 1 windows fail with 66 fillable empty windows.
  - Scenario 2 local strength fails at Year 5 with three pairs.
  - Scenario 2 windows fail with 166 fillable empty windows.
  - The synthetic cross-rack local-winner case fails.
  - The synthetic rack-gap case fails.
- Base passes the "marked exclusion" and "defect reason visible" cases. That is expected: both are regression guards on behaviour that already existed.
- The updated expectations in `EngineFoundationTests`, `CropCandidatePocketTests`, `CropCandidateCoverageTests` and `QuickMarkTests` also fail on base, as they should.
- The base copy had 22 failures in total, against 7 on an unchanged head copy in the same scratch location. Those 7 fail identically in both copies. They are path- and git-dependent P0 trust tests that need the real repository, and they pass in the real worktree run above.

The two balance tests on the real stands are oracle-free: they read engine rows directly. They are the independent proof of the two requirements, and they cannot pass while the behaviour is broken at the thresholds the owner accepted.

## My measurements

These come from a scratch-only probe with no interventions. Each cell is **candidates / longest run of consecutive living stems with no candidate or mark**, in Z then ordinal-ID order per rack, including rack ends. "Core" is the engine flag. "Shown" applies the Working Mixed Forest display filter from `MultiApi.Habitat.cs`, which only applies to Scenario 2; for Scenario 1, shown equals Core.

### Scenario 1 (starter, 252 stems)

| Rack | Y0 base | Y0 head | Y5 base | Y5 head | Y10 base | Y10 head |
| --- | --- | --- | --- | --- | --- | --- |
| A | 19 / 17 | 28 / 7 | 20 / 18 | 28 / 7 | 22 / 16 | 29 / 7 |
| B | 15 / 20 | 25 / 7 | 15 / 20 | 25 / 7 | 16 / 20 | 25 / 7 |

### Scenario 2 (Working Mixed Forest, 720 stems at Y0), Core and shown

| Rack | Y0 base core / shown | Y0 head core / shown | Y5 base core / shown | Y5 head core / shown | Y10 base core / shown | Y10 head core / shown |
| --- | --- | --- | --- | --- | --- | --- |
| A | 35/16 · 33/16 | 52/7 · **47/10** | 29/15 · 28/21 | 44/8 · **44/8** | 27/17 · 26/20 | 37/8 · **37/8** |
| B | 28/19 · 28/19 | 45/7 · 45/7 | 27/14 · 27/14 | 35/7 · 35/7 | 28/9 · 27/9 | 31/7 · 30/7 |
| C | 33/21 · 33/21 | 48/7 · 48/7 | 29/15 · 28/15 | 36/7 · **35/9** | 30/11 · 29/11 | 33/6 · **32/8** |

My Core numbers match the builder's table exactly for Years 0 and 5.

### Requirement 1: weaker stem beside a stronger clean neighbour

I counted candidates within 3.2 m of a living ClassA Dominant or CoDominant neighbour that is at least 1/0.85 times thicker. The count includes protected and queued neighbours.

- **Base:**
  - Scenario 1 Year 0 has 2 pairs (`MA-A-0118`).
  - Scenario 1 Year 10 has 4 pairs, plus one with a ClassB minor-sweep neighbour.
  - Scenario 2 Year 5 has 3 pairs (`MA-A-0198` ×2, `MA-B-0100`).
  - Scenario 2 Year 10 has 1 pair (`MA-A-0198`).
- **Head:** **0 pairs** for both scenarios at Years 0, 5 and 10.
- The only remaining weaker-beside-larger case in head is `MA-C-0234` (27.6 cm) beside `MA-C-0240` (33.4 cm, ClassC, coarse branching, Habitat candidate) in Scenario 2 at Years 5 and 10. That is the defect case the owner said to keep. The larger stem's `DefectNote` and `Quality` already reach the view API (`MultiApi.View.cs` tree DTOs) and the candidates DTO.
- `MA-A-0013` (26.6 cm, ClassC, "Coarse branching") stays excluded beside `MA-A-0019` (24.0 cm) in Scenario 2. A new test asserts its quality and note.

### Advisory-only

Core consumers of the crop flag are:

- the candidate list (`GetCropTreeCandidates`);
- map halos and the view DTOs;
- Quick-Mark (`QuickMark.cs`, which reads `CropCandidates`);
- the tutorial release example (UI).

Batch-prune reads only quality, never the crop flag. Nothing in `src/Core/Saves` reads the selection. The full Core suite (frozen anchors and determinism) and the Save suite pass unchanged.

## Findings

No BLOCKING findings. The notes are listed most important first.

### NOTE 1: Requirement 2 is met in Core and for the Scenario 1 player, but not fully for the Scenario 2 player. This needs an owner decision about the display filter.

The Working Mixed Forest display filter (`MultiApi.Habitat.cs`, `DisplayCandidates`) hides any Core candidate that has *any* living stem at least 1.10× thicker within 3 m. It counts defective stems, other candidates and stems on other racks. It is a prior, tested rule (`tests/b11-playtest-fixes-20261218/stands.test.mjs`, "avoid larger neighbours"), and the packet's fence does not allow editing it. With it applied, the Scenario 2 player still sees runs of 8–10 stems with no ring: Year 0 rack A has 10, Year 5 rack C has 9, and Year 10 racks A and C have 8 each. The Year 5 and Year 10 rack A runs of 8 are the one documented no-safe-stem exception (straight stems absent or suppressed). The other runs come from the filter.

- **Year 0, rack A, `MA-A-0217`..`MA-A-0226`:** I verified the builder's claim. The only stem in the run that the filter would show is `MA-A-0223` (24.4 cm, Subdominant), and it is 0.83× the clean `MA-A-0227` (29.4 cm, Dominant) beside it. Core cannot show a ring here without breaking requirement 1. The fence genuinely prevents the fix.
- **Year 5 and Year 10, rack C, `MA-C-0229`..`MA-C-0240` (the builder's handoff does not report this):** Core's radial-cover pick `MA-C-0234` (27.6 cm, ClassA) is hidden *only* because of the ClassC, coarse-branched `MA-C-0240`. That is the defect case requirement 1 says should not suppress the sound stem. Displayable ClassA CoDominant stems do exist in the run: `MA-C-0232` (29.1 cm) and `MA-C-0236` (29.5 cm). Core's "guide can show it" preference applies only to rack-gap fills, not to radial picks. Core could work around this inside the fence, but only by copying more of a UI rule into Core. The clean fix is in the display filter: ignore ClassC/Habitat neighbours, and ignore neighbours that are themselves candidates or on another rack. That file is outside the fence.
- **Player impact is limited:**
  - Racks are about 18 m wide, so these runs cover only about 2.5–3 m of rack length, with visible rings at both ends.
  - Shown runs at Year 0 fell from 16/19/21 (base) to 10/7/7.
- **Reproduce:**
  1. Start a new Working Mixed Forest preset with no orders.
  2. Read `api/multi/candidates`.
  3. Sort each rack's living stems by Z, then by ordinal ID, and look for runs with no Crop ring.
- **Owner decision needed:** either widen the fence to adjust the Working Mixed Forest display filter, or accept these small residual runs. Until then, the builder handoff should be read as understating the display gap at Years 5 and 10.

### NOTE 2: An unrequested reversal of a previously specified rule: a Habitat mark now removes a base Crop candidate.

The 2026-12-11 pocket-capping handoff specified "Habitat marks have no effect on crop candidates". This change excludes Habitat-marked stems from Stage A. Three existing tests were rewritten to match: EF-R3, CPC zone synthetic and Quick-Mark 3 and 5 racks.

The builder discloses the change and gives a reason: the old fallback already excluded Habitat stems. In practice it is low risk. Quick-Mark already treated Habitat marks as anchors inside the 5.5 m floor, so its proposals cannot have included a Habitat-marked stem, and the change mainly removes a confusing double halo.

It is still a player-visible change the owner did not ask for. The owner should acknowledge it before integration.

- **Reproduce:** on Scenario 1, mark a ClassA base candidate as a Habitat Tree. On base it stays in `GetCropTreeCandidates()`; on head it disappears.

### NOTE 3: Candidate density and Quick-Mark output rise, and the final set is no longer capped at the top 20%.

| | Base | Head |
| --- | --- | --- |
| Scenario 1, share of living stems that are candidates | 13.5% | 21.0% |
| Scenario 2, Year 0 | 13.3% | 20.1% |
| Scenario 2, Year 5 | 16.6% | 22.5% |
| Scenario 2, Year 10 | 19.9% | 23.7% |
| Quick-Mark Whole Stand preview at Year 0, Scenario 1 | 21 Crop / 17 Fell | 25 Crop / 20 Fell |
| Quick-Mark Whole Stand preview at Year 0, Scenario 2 | 69 Crop / 44 Fell | 75 Crop / 53 Fell |

The EngineFoundation assertion "at most the top 20 % (+ ties)" now applies to the base-eligible set, not to the final candidates. That move is justified: requirement 2 cannot be met at the 20% cap, since a candidate in every 8 stems with middle placement needs about 1 in 5. The thinning guardrail tests still pass:

- the starter's guarded sweep removes 19.24% of basal area;
- the exhaustive sweep removes 21.79%, under the unchanged 22.5% ceiling.

The owner should know that more rings and more Quick-Mark Crop proposals are a consequence of this change.

### NOTE 4: The local-strength rule has a hard 3.2 m edge.

My sensitivity probe found pairs just outside it:

- Scenario 1, Years 0 and 5: `MA-A-0079` (17.6 cm) is a candidate 3.21 m from the clean non-candidate `MA-A-0075` (22.0 cm).
- Scenario 2, Year 0: `MA-C-0188` (22.1 cm) is 3.23 m from the clean `MA-C-0190` (26.2 cm), close to the owner's "about 20 vs 26".

I tried `LocalRadiusM = 3.5` in a scratch copy. All Scenario 1 checks still passed, but one new fillable empty window appeared on Scenario 2 rack C at Year 0. So 3.2 m is a real calibration trade-off, not an oversight. It is marked [GAMEPLAY CALIBRATION] and is worth an owner look during playtest.

### NOTE 5: Test independence and spacing to existing candidates.

- The `CropCandidatePocketTests` oracle now mirrors the new local-winner rule, the Stage B rules and the rack-gap rules. It scans gaps iteratively where Core splits them recursively, but the rules are the same. The file header already says the fallback part is not independent. The independent proof is in `CropCandidateBalanceTests`, which does fail on base (see above).
- The balance tests and the implementation share the same thresholds (3.2 m and 0.85), so they prove the rule as calibrated, not the owner's informal "right beside".
- Rack-gap and radial promotions only keep clear of *marks* (5.5 m, and 8 m for gap fills), not of other candidates. Candidates with another candidate within 3.2 m rose from 6 to 18 in Scenario 1 at Year 0, and from 23 to 40 in Scenario 2 at Year 0. The packet does not require that clearance, but it may look busy on the map.
- The new marked-exclusion test checks one mark at 5.5 m. It does not exercise the 8 m gap-fill clearance or Quick-Mark-staged marks.

### NOTE 6: Readability and maintainability.

- All new constants are marked [GAMEPLAY CALIBRATION] and the code is short. However:
  - the detailed step-by-step XML doc comment on `CropCandidateSpacing.Select` was replaced with a one-line summary;
  - the file header no longer lists the pass order.

  A learner now has to read the code or the handoff to understand the passes. I recommend restoring a short numbered pass list in the header.
- `GuideRadiusM` and `GuideDbhFactor` duplicate the UI filter's literals (3 m, 1.10). If the UI rule changes, Core's preference will silently drift. A cross-reference comment in both places would help.
- The new `stronger.Add` would throw on duplicate tree IDs. That is not a new risk: IDs are already required to be unique woodland-wide (the `CanopyTreeIdNotUnique` refusal and `ToDictionary` in `MarteloscopeStandAssessment`).

## Fence, privacy and frozen-state audit

- **Files changed:**
  - `src/Core/MultiArea/CropCandidateSpacing.cs` (selection logic);
  - `src/Core/MultiArea/Marteloscope.cs`: it now passes `areaId` as `RackId`, and two comments changed;
  - five test files and `Program.cs` registration under `tests/Core.Tests/`;
  - two handoff files in this folder.
- There are **no** edits to:
  - `src/Ui/**`, including `src/Ui/multi/tutorial/**`;
  - growth, competition, mortality, regeneration or save-schema code;
  - `Assets/**`, `Packages/**`, `ProjectSettings/**` or `.p0ref`;
  - the P0 `Tools/MultiRackSitkaLab`;
  - the B06–B14 builds.

  No API edit was needed: the defect reason was already exposed.
- No personal names or host paths appear in the diff. "Rack" terminology is used throughout.
- **Determinism:** inputs are sorted by DBH, then ordinal ID; racks by ordinal ID; lines by Z, then ordinal ID. Dictionaries and hash sets are used only for lookups. The EF-R3 reversed-area-order test passes.
- **Marked-crop exclusion:** every promotion path draws from `available`, which excludes stems within 5.5 m of a mark. Pass 2 also enforces 5.5 m from all cover, and rack fills enforce 8 m from marks.

## Decision

The change meets both requirements in the engine on the real Scenario 1 and Scenario 2 stands at Years 0, 5 and 10. It stays inside the fence and leaves simulation, save and frozen state unchanged. Its new tests fail on the base logic and pass on this commit.

The residual Scenario 2 player-visible runs (NOTE 1) come from a prior, tested display rule that the packet places outside the fence. They should go to the owner as a follow-up decision rather than block this engine change. NOTE 2 (the Habitat-mark reversal) and NOTE 3 (higher candidate density) need the owner's acknowledgement at integration.

INTEGRATION DECISION: APPROVE
