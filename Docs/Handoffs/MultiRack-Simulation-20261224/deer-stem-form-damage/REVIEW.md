# Independent review of deer stem-form damage

The forecast agrees with the existing browse rules. One timber statement needs correction before integration. A forked oak can still yield second-quality planking. The evaluator says it cannot be sold as planking, and a new test requires that wording.

Reviewed `aeb9abd8d4d5561a581dbb49c9315774d8fcc6ce` against `8efd819e0a4e6de43d538d29664739598506adef`. Only handoff files changed after code and test commit `d7f734669e5fcf29ad4f8a1409e68f9fc1078cf6`. All paths below are relative to the P1 lab unless they begin with Docs.

## Findings

**BLOCKING B1 — The oak explanation rules out a product the grader sells.** In `src/Core/NaturalProcesses/DeerBrowsing/StemFormTimberOutlook.cs` line 66, the name “veneer or planking” turns the loss of one grade into a claim about all planking. The structured result correctly excludes only `VeneerPlanking`. The two grades have separate specifications in `src/Core/MultiArea/Economy/D062TimberAssortment.cs` lines 171 and 183. The UI also distinguishes “Veneer planking” and “Second planking”.

Reproduce with `StemFormTimberOutlook.For("sessile-oak", 0.6f)`. Pass its flags to `D062TimberAssortmentEngine.GradeStem` with `new AnnualTree("a", 0, 0, 80, 50, 28, 4)`, species `"sessile-oak"`, `new TreePruningState(1, 6f, 0)` and `woodlandCi: 1f`. I got seven Beam logs, one SecondPlanking and two Fencing. At 28 cm diameter the first two logs were SecondPlanking with or without the fork. A player relying on the explanation would rule out a real sale.

Name the lost grade “veneer planking” and clarify that second-quality planking remains possible. Adjust the **new** DSF-10 assertion at `tests/Core.Tests/DeerStemFormEvaluatorTests.cs` line 262, which currently requires the false sentence. Include the 50 cm case in DSF-11. Correct the worked example in BUILD-HANDOFF.md line 77 and qualify line 7. A fork can reduce value, depending on species, size and pruning. No grading rule needs changing.

**NOTE N1 — A high fork is described as absent.** Compare `StemFormTimberOutlook.For("sitka-spruce", 4.9f)` and the same call at 4.95 m. The former loses three grades and the latter correctly loses none, but the latter says no lasting damage is recorded. Say the fork is above the grading zone. No juvenile bite in these rules can create such a high fork. The juvenile history validator rejects it.

**NOTE N2 — Qualify the evidence and frequency summaries.** At 0.6 m and pressure 1, call `DeerExposure.BiteChance` for oak and beech. The cap gives 0.95 and 0.5. The two-to-one statement in BUILD-HANDOFF.md line 53 holds at the example pressure of 0.2. Also narrow “no evidence” in the profiles and handoff to evidence for a kink after browsing. For example, Docs/Research/Regeneration-Germination-Floor-Cues-20261223/REPORT.md line 246 records pine leader observations under different light conditions. I found no measured kink rates for these species in the project material checked.

**NOTE N3 — Impossible input can pass validation.** Forecast year 2 from `new JuvenileBrowseHistory(2, 2, 1, StemFormDamage.PersistentFork, 0.4f)` for oak. This accepts two annual bites by year 1. Substituting int.MaxValue for the total and evaluating a further exposed bite in EvaluateYear throws OverflowException from the checked live increment. There is no silent wrap. A check that total bites cannot exceed last bite year would catch both artificial inputs.

**NOTE N4 — Long forecasts retain old histories.** Forecast one exposed oak at 0.4 m and pressure 0.2 for 100, 400, 800 and 1,600 consecutive years. In one Release run I measured about 2.6, 38, 148 and 600 MB of cumulative thread allocations respectively, with 745 ms elapsed at 1,600 years. These are allocations over the call, not peak memory. Forked histories remain distinct by year even after their outcome is fixed. If long forecasts become common, accumulate their probability together. No live performance impact today.

## Verification

- I inspected the base diff, the annual paths, enclosure statuses, shelter access, history transitions, save validation, grading flags, price book and grader. The nine changed files are in scope. Program.cs adds one registration. No existing expectations changed. I found no calls from simulation, saves or UI, no changed save format and no new random draws.
- I ran a separate Release probe against the clean review assembly using SDK 8.0.133. It calculated bite chances independently from the height curves, palatability, cap and binary access, then enumerated seven future years of bite paths through `BrowseFormDamageRules.Advance`. Six species × 22 pressures (0 through 1 by 0.05 plus float.Epsilon) × 11 five-year starting histories × five height and protection schedules gave 7,260 cases. Reversing years preserved results. Annual chances matched exactly. Maximum absolute error across straight, kinked, forked and grade-loss probabilities was 3.22 × 10⁻¹⁵.
- Cases included recovery, two consecutive and three separated bites, existing forks, shelter expiry, later protection, all four fence states, just below escape and crossing escape. An unknown fence value even under shelter and duplicate int.MaxValue years were refused. Pine, birch and alder use the deterministic positive-pressure rule. Sitka uses a band fraction as an individual forecast assumption. Oak and beech use the existing probability once. The proposal in Docs/BrowseHistoryFormDamageV16Proposal.md concerns persistent damage. The transfer to temporary kinks is disclosed and 0.7 and 0.4 are labelled calibration. A recoverable kink has no fork height and closes no grade.
- I graded clean and forked 28 m stems at diameters 28, 30, 50 and 70 cm for all six species. Sitka lost sawlog, pallet and stake. Oak lost eligibility for veneer planking. Beech excluded no grade for the flag. Pine, birch and alder bypass that flag. Their log assortments were unchanged.
- In scratch I filtered Core.Tests to DSF-01 through DSF-14 with an external temporary directory. All 14 passed, including live shelter expiry, tree order, invalid inputs and the save and ecology probe. Five separate mutations failed as expected. Ignoring forecast fences failed DSF-09/10, squaring bite weight failed DSF-09, treating high forks as low failed DSF-11, halving deterministic bite chance failed DSF-06/10 and dropping the annual timber flag failed DSF-08.

I did not repeat the coordinator's solution build, full suite or nine anchor checks. I did not run browser tests, Phase1.Save.Tests, selftest.sh or Unity. I checked evidence against repository records only. No live integration or field validation is claimed.

## Delta re-review

The first review's decision was NEEDS CHANGES at `aeb9abd8`. I reviewed the repair through `a5920e8b0bd829d37b03ed499c0f5718c14439df`. Only the handoff and ledger changed after `4fd38e24e514c00909ff6166906de2c7a2a9204c`. The current timber sentences agree with the grader. One required check still passes with a false explanation.

### New finding

**BLOCKING B2 — DSF-15 misses false statements about four species.** In `tests/Core.Tests/DeerStemFormEvaluatorTests.cs` lines 462–465, when clean and forked stems yield the same set of grades, the test compares actual log assortments but checks only the last sentence of the explanation. This affects beech, Scots pine, downy birch and common alder. The handoff says DSF-15 requires an exact match for every species.

In a scratch copy, replace “no timber grade of this species excludes it” in `StemFormTimberOutlook.cs` with “the grader ignores all stem quality for this species”. Leave “The grade does not change.” intact. Run DSF-01 through DSF-15. **15/15 passed**, and DSF-11 printed the false beech sentence. Grade an unpruned 50 cm, 28 m beech with the first review's tree and woodland settings. With no flag or with BrowseFormDamage it gave eight SecondPlanking logs and three Firewood. With StemDefect it gave only Firewood. A player could wrongly dismiss other defects.

Require the full explanation independently for beech and for the three species whose grading bypasses the flag. Keep the actual log comparisons. The Sitka and oak checks already build their expectations from live sales and independent names. Replacing “second-quality planking” with “low-grade fencing” in the evaluator alone failed DSF-15 on oak as expected.

### Earlier findings

- **B1 fixed.** I repeated the exact pruned oak example. At 50 cm the clean stem gave two veneer planking, five beam and three fencing logs. The 0.6 m fork gave seven beam, one second-quality planking and two fencing. At 28 cm both started with two second-quality planking logs. The new wording and worked example distinguish the grades and explain that size matters.
- **N1 fixed.** I compared 8,424 cases using six species, 13 diameters from 7 to 95 cm, six heights from 5 to 35 m, no pruning or a 3 or 6 m lift, and six fork conditions. These were no fork, 0.6 m, the adjacent floats below and above 4.9 m, exactly 4.9 m and 6 m. At and just below the cutoff Sitka lost sawlog, pallet and stake eligibility, leaving pulp. Oak lost only veneer planking. Beech excluded no grade for browsing. Pine, birch and alder bypassed the flag. Above the cutoff the text acknowledged the fork and every assortment and log revenue matched the clean control.
- **N2 fixed.** The proposal records the Sitka versus oak and beech ordering for lasting damage. The transfer to kinks and the two rates are labelled as assumptions and calibration. I found no measured kink rates in the repository evidence checked. The earlier engine handoff records the alder palatability gap. The corrected oak and beech examples respect the pressure cap.
- **N3 fixed for genuine histories.** The live annual step counts from year 1, at most once per year. Year 0 is an initial state. Older saves without a damage block default to unbrowsed. I checked every eight-year bite pattern through the live rule, the save validator for non-default histories and the evaluator. A bite in year 1 followed by 9,999 clean years recovered and was accepted for year 10,001. The save block's own `RequireValid` also accepts artificial histories such as two bites by year 1. The repaired evaluator rejects that case, which the old evaluator accepted. No live path creates it and save loading is unchanged.
- **N4 deferred as requested.** The allocation limit remains documented. I did not repeat the memory measurements.

### Scope and limits

With SDK 8.0.133 in scratch, I compared five-year forecasts at pressures 0, 0.2 and 1 for all 256 eight-year bite patterns and six species. All 4,608 form and grade-loss probability results matched the first build exactly. The repair stayed within the permitted folders. Relative to the task base, the only edit to an existing test file was one registration. No live caller, save logic or baseline expectation changed.

I did not repeat the solution build, full suite or anchor checks, run browser tests, Phase1.Save.Tests, selftest.sh or Unity, or load historical save files end to end. Evidence review was limited to repository records. This is a local review, with no integration or push.

INTEGRATION DECISION: NEEDS CHANGES
