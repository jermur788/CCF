# Build handoff: deer stem-form damage evaluator

Written by the builder. This is not an independent review. Nothing is pushed or merged.

## In short

When deer bite the leading shoot of a young tree again and again, the stem forks and the future log can be worth less. How much depends on the species, the size of the stem and pruning. The simulation already recorded that. This task adds a separate evaluator that answers three questions:

1. **Can deer reach this tree?** It now respects a deer fence around the whole woodland, as well as tree shelters and height.
2. **What does the stem look like?** Straight, kinked or forked, with a chance for each.
3. **What does it mean for the timber?** Which grades a fork closes and which stay possible, in plain English.

Nothing uses it yet. The yearly run, the saves and the screens are unchanged.

| Item | Value |
|---|---|
| Base | `8efd819e0a4e6de43d538d29664739598506adef` |
| Branch | `feat/engine-deer-stem-form-damage-20261224` |
| Last product code commit | `4fd38e24e514c00909ff6166906de2c7a2a9204c` (first build `d7f734669e5fcf29ad4f8a1409e68f9fc1078cf6`, then Repair 1) |
| Last test commit | `42d0da69843a34f8928008a13a98cfbbdf068fb9` (Repair 2, tests only) |
| New code | `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/DeerBrowsing/` (5 files) |
| New tests | `tests/Core.Tests/DeerStemFormEvaluatorTests.cs`, plus one line in `Program.cs` |

## What already existed, and what is new

| Part | Before | Now |
|---|---|---|
| Browse history of each tree | Existed and live | Reused, unchanged |
| Fork rule: 2 bitten years in a row, or 3 in total | Existed and live | Reused, unchanged. It is still the only fork rule |
| Chance of a bite, escape heights, shelters | Existed and live | Reused, unchanged |
| Timber grades and prices | Existed and live | Read only. No new grade or price |
| Deer fence check | Existed, but browsing ignored it | The evaluator respects it |
| Species difference in what a bite does | Missing | New: chance of a kinked leader |
| Forecast of the fork chance | Missing | New: exact, with no random draw |
| Plain statement of lost timber grades | Missing | New |

## The rules

| Rule | Value | Evidence label |
|---|---|---|
| Whole-woodland protection | Only `EnclosedProtected`. Partial, open or breached fencing protects nothing | Meaning of the existing check. `Docs/BrowsingProtectionV1.md` records that one breach admits deer [G] |
| Tree shelter | An effective shelter stops every bite | Existing rule; its 8-year life is a working assumption |
| Escape height | Sitka spruce 0.8 m; oak and beech 1.8 m; Scots pine, birch and alder 1.5 m | Existing values, read from the code. At exactly this height the tree has escaped |
| Fork | Existing rule, the same for all species. Never heals | Existing Calibration |
| Kink after a bite, conifers | 0.7 until the leader grows out | **Calibration** |
| Kink after a bite, broadleaves | 0.4 until the leader grows out | **Calibration** |
| Growing out | Two clean years | Existing Calibration |

**What the evidence supports.** The project records only an order: Sitka spruce "high", oak and beech "moderate" (`Docs/BrowseHistoryFormDamageV16Proposal.md`). That order was written for lasting damage after repeated leader loss. Using it for the kink after a bite is an inference. The project records no measured rate of kinks after browsing for any species, so 0.7 and 0.4 are calibration.

- **Scots pine** and **Downy birch** are not in that order either. They borrow their group's value.
- **Common alder** is a stated evidence gap: it also has no alder-specific browse palatability. It borrows its group's value.

**No double counting.** How often a species is bitten stays in the existing browse rules. The new numbers only say what a bite does. At 0.6 m and the standard pressure of 0.2, oak is bitten twice as often as beech (0.2 against 0.1 a year). At full pressure the existing cap makes it 0.95 against 0.5. One bite has the same effect on both.

## How it fits with the live fork rule

The two cannot disagree, because the evaluator passes every year through the live rule.

| Live state | Evaluator says |
|---|---|
| `PersistentFork` | Forked, chance 1, for every species |
| `MinorRecoverable` | Never forked. Kinked with the species' chance, otherwise straight |
| `None` | Straight, chance 1 |

**Consequence to know about:** species sensitivity changes the kink, not the fork. Two bites in a row fork an alder and a Sitka spruce alike. Fork chances still differ between species in a forecast, because bite chance and escape height differ. A species-specific fork would mean changing the live rule in `BrowseFormDamage.cs`, which this task was told not to do.

A kink closes no timber grade, because the live grader gives it no flag. The existing `PoorForm` flag was not used for it: that flag also closes oak beam, so a kink would have cost more than a fork.

## Worked example

A 0.6 m Sessile oak at the standard browse pressure of 0.2 is bitten with a chance of 0.2 a year. After two unprotected years:

- **Forked:** 0.2 × 0.2 = **0.04**
- **Kinked:** one bite in either year is 0.32, times 0.4 = **0.128**
- **Straight:** the rest, **0.832**

If the fork happens, no log from the stem can be sold as veneer planking. Beam, fencing, second-quality planking and firewood are still possible, depending on the size of each log. For example, the live grader cuts a pruned oak of 50 cm diameter and 28 m height like this:

| Stem | Logs |
|---|---|
| No fork | 2 veneer planking, 5 beam, 3 fencing |
| Forked | 7 beam, 1 second-quality planking, 2 fencing |

A pruned oak of 28 cm and the same height is too thin for veneer planking, so the fork changes nothing there.

Inside an intact deer fence the chance of new damage is 0.

Five unprotected years at pressure 0.2, growing from 0.45 m to 0.65 m:

| Species | Straight | Kinked | Forked | Grades a fork closes, and what stays possible |
|---|---|---|---|---|
| Sitka spruce | 0.974 | 0.024 | 0.002 | Closes sawlog, pallet and stake. Pulp stays possible |
| Sessile oak | 0.754 | 0.106 | 0.140 | Closes veneer planking. Beam, fencing, second-quality planking and firewood stay possible |
| European beech | 0.895 | 0.067 | 0.038 | None: no beech grade excludes a fork |
| Scots pine, Downy birch, Common alder | 0 | 0 | 1 | None: their grading does not look at forks yet |

The last row follows from the existing live rule, which bites every exposed tree of these three species every year whenever there is any browse pressure.

## How a later task could wire it in

None of this was done.

1. **Show it on screen (no effect on the simulation).** Call `DeerStemFormEvaluator.ChancesOf(speciesId, juvenile.BrowseHistory)` and `StemFormTimberOutlook.For(speciesId, forkHeight)` where the session view is built. For a forecast, call `Forecast` with the expected heights.
2. **Make deer fences work in the live run (changes results).** Run `LandscapeDeerEnclosure.Evaluate` once at the start of the year. When it returns `EnclosedProtected`, use a browse pressure of 0 for that year. One change then covers planted trees, natural recruits and regeneration bands. It needs its own opt-in setting, saved with the woodland, so existing runs stay the same.
3. **Do not feed the evaluator's history back beside the live one.** The live step already calls the same rule, so the bite would be counted twice.

DSF-14 checks that no other source file uses the evaluator. The wiring task must update that check on purpose.

## Checks

Run from `Tools/MultiRackSitkaP1Lab` with SDK 8.0.133 and `TMPDIR` outside the repository, on commit `4fd38e24e514c00909ff6166906de2c7a2a9204c`. Repair 2 later changed one test file; its own results are in that section.

| Command | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | `0 Warning(s)`, `0 Error(s)` |
| `dotnet run -c Release --no-build --project tests/Core.Tests` | `575/575 passed, 0 failed` (560 before, 15 new) |
| Anchor check: the G3 script inside `build/2d-gate.sh`, run alone on that test log | `9/9 frozen SHA-256 anchors verified` |

**Do the tests catch mistakes?** In the first build, fourteen deliberate mistakes were made one at a time in a throwaway copy: fence ignored, open gate protects, shelter ignored, escape height off by one step, protected bite counted, species order swapped, palatability mixed in, forecast ignoring protection, input order leaking, history gap accepted, NaN accepted, grade loss claimed for every species, wrong grades lost, and pressure ignored. All 14 made at least one new test fail. Repair 1 added four more, listed below.

### Frozen anchors

| # | Anchor | SHA-256 | Result |
|---|---|---|---|
| 1 | Single-area Model 0 | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | exact |
| 2 | Multi-area 0/0/0/0 | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | exact |
| 3 | Multi-area 0/0/1/0 (Crown C2) | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | exact |
| 4 | Stage 4 1/1/1/0 | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | exact |
| 5 | Stage 5 1/1/1/1 | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | exact |
| 6 | Stage 5 5.0 m purity | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | exact |
| 7 | Phase 2 Q6, both runs | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | exact |
| 8 | P0 Core binary | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | exact |
| 9 | MA-1-MIXED 30-year fingerprint | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | exact |

For anchors 1 to 6 the script compares the value pinned in the test source. The passing tests that hold those pins are what recompute the hashes.

## Limits

- **No random outcome.** The evaluator returns chances and never picks one. A picked result was not needed, and a new random stream would need registering in `RngSalts.cs`, which was outside this task.
- **Heights are supplied, not grown.** A forecast uses the heights the caller gives. It does not slow growth after a bite, so it can understate how long a bitten tree stays within reach.
- **Sitka spruce is one imagined stem.** The live run tracks young natural Sitka as groups, with no browse history for each tree.
- **Only the leading shoot counts.** Side browsing, fraying and bark stripping are not covered.
- **Strict history.** A browse history with missing years is refused, because the live rule would read two distant bites as two in a row.
- **Very long forecasts use much memory.** The reviewer measured about 38 MB allocated over a 400-year forecast and 600 MB over 1,600 years. Normal forecasts cover a few years, so this was left as it is (review note N4).
- **Needs research:** kink and fork rates for each species, any alder evidence, and whether a fork should lower beech, pine, birch and alder grades.
- **Not run:** browser tests, `Phase1.Save.Tests`, Unity and the full `2d-gate.sh`.

## Repair 1

The independent review asked for one correction (B1) and listed four notes. The review is in commit `31882a3897e01294e4702e16b8439e361efc7ae4`, file `REVIEW.md` in this folder.

| Item | Before | After |
|---|---|---|
| **B1** Oak wording | "This stem can no longer be sold as veneer or planking. The best grade left is beam." The live grader still sold second-quality planking from it | "No log from this stem can be sold as: veneer planking. Still possible, depending on the size of each log: beam, fencing, second-quality planking, firewood." |
| **N1** Fork above 4.9 m | "No lasting deer damage is recorded" | "The fork is above the butt log. The timber grading does not count a fork that high, so the grade does not change." |
| **N2** Evidence and frequency | "No evidence"; oak bitten twice as often as beech | "No measured kink rate after browsing"; the two-to-one ratio is given only at the standard pressure |
| **N3** Impossible bite counts | Two bites by year 1 were accepted | Refused |
| **N4** Very long forecasts | | Not changed. See Limits |

**Other wording checked.** "The best grade left" was also too strong for thin stems, so every grade that stays possible is now named. Sitka spruce uses the same sentence. The sentences for beech, Scots pine, birch and alder were already true and did not change.

**Why N3 is safe.** Simulation years start at 0 and saves refuse a negative year. The first yearly step ends in year 1, and each step adds at most one bite. So no live run or genuine save can have more bitten years than its last bite year.

**New test, DSF-15.** It runs the live grader on every species for 42 diameters from 8 to 90 cm, three heights, pruned and unpruned, with and without a fork. It then builds the expected sentence from what the grader really sold, using its own grade names, and requires an exact match for Sitka spruce and oak. For beech, Scots pine, birch and alder it checked only the last sentence, so a false explanation could pass. (Corrected in Repair 2: this paragraph first said the match was exact for every species.) It also checks the 50 cm and 28 cm oaks above.

**Evidence.**

- With the new checks on the old code, DSF-11, DSF-13 and DSF-15 failed (`12/15 passed, 3 failed`). After the fix: `15/15 passed, 0 failed`.
- Four mistakes were put back one at a time, and each was caught: "veneer or planking" (DSF-15), naming only the best grade left (DSF-15), denying a high fork (DSF-11) and dropping the bite count check (DSF-13).
- The DSF-10 check that required the false wording was corrected. Only tests added by this branch were changed.

## Repair 2

The second review found one gap in the tests (B2). The review is in commit `a6a41c88df2a4c5843191e6105f241ef58137820`, file `REVIEW.md` in this folder. The wording players see was already correct, so **only the test file changed**. No product file changed.

**The gap.** For beech, Scots pine, birch and alder, DSF-15 checked only "The grade does not change." The rest of the explanation could be false.

**The fix.** The test now holds every timber sentence in full, in its own words, with the right one named for each species. DSF-15 also works out which sentence is true from the live grader. It tells the grader about every other stem fault. Beech then sells different logs, so its grading does read stem quality. Scots pine, birch and alder sell the same logs, so theirs does not. All earlier checks remain.

**The same gap elsewhere.** Four more texts were checked only in part or not at all. All are now matched in full:

- the sentence for a fork above the butt log (DSF-11)
- the evidence note of each species (DSF-05)
- the forecast for a tree that is already forked, which no test covered (DSF-10)
- the count of years at risk in a forecast, which was only tested when every year was at risk (DSF-10)

DSF-04 now also checks the timber sentence in the yearly result.

**Evidence.** Each false statement was put into a throwaway copy of the code, one at a time, and all 15 deer tests were run with the old and the new test file. With the correct code both give `15/15 passed, 0 failed`.

| False statement | Old tests | New tests |
|---|---|---|
| Beech: "the grader ignores all stem quality for this species" (the reviewer's example) | `15/15 passed, 0 failed` | `12/15 passed, 3 failed` (DSF-04, 10, 15) |
| Pine, birch, alder: "though every other stem fault lowers it" | `15/15 passed, 0 failed` | `12/15 passed, 3 failed` (DSF-04, 10, 15) |
| High fork: "and will grow out" | `15/15 passed, 0 failed` | `14/15 passed, 1 failed` (DSF-11) |
| Oak evidence note: rated "high" | `15/15 passed, 0 failed` | `14/15 passed, 1 failed` (DSF-05) |
| Birch evidence note: borrows the "conifer" value | `15/15 passed, 0 failed` | `14/15 passed, 1 failed` (DSF-05) |
| Already forked: protection "heals it" | `15/15 passed, 0 failed` | `14/15 passed, 1 failed` (DSF-10) |
| Forecast says 4 of 4 years at risk when it is 2 of 4 | `15/15 passed, 0 failed` | `14/15 passed, 1 failed` (DSF-10) |
| Yearly result says no damage for a forked tree | `14/15 passed, 1 failed` (DSF-08) | `13/15 passed, 2 failed` (DSF-04, 08) |

**Checks** on commit `42d0da69843a34f8928008a13a98cfbbdf068fb9`, SDK 8.0.133:

- `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental`: `0 Warning(s)`, `0 Error(s)`
- `dotnet run -c Release --no-build --project tests/Core.Tests`: `575/575 passed, 0 failed`

The separate anchor script was not run again.
