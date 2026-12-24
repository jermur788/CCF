# Independent review: Silviculture Calibration Workbench, Phase 2

- Commit reviewed: `9062d5b0750d5a8415b7e3ef397080b8ddb2a600` (base: `fdc07a3967edda824a7738d28082cd73c81c1a45`)
- Reviewer: Claude Opus 5.6 (medium). Did not write the work. Headless Chromium only; Unity not opened.

INTEGRATION DECISION: NEEDS CHANGES

- **One blocking finding.** On the new mixed stand, Compare gives a false "What stops …" reason for trees that only the display guide hides. It shows on the fresh stand with live rules, and the wording guard passes it.
- **The live game is not affected.** No live call can pass What-If values, and default values give 0 differences.
- **The rest works.** Every single-tree explanation, slider number and vs-live entry I checked is true, and both page sizes are usable.

Paths are under `Tools/MultiRackSitkaP1Lab/`. "Explainer" is `src/Core/MultiArea/Calibration/CalibrationExplainer.cs`.

## Blocking finding

**F1. Compare blames a check that did not stop the tree.** Explainer, `CompareCrop` (`Relation`, about line 560, and the `stop` search at line 592).

Scenario 2 has engine candidates that the display guide hides on the map. The engine did select them, through the rack-gap or another fallback step, so the display guide is the only thing that keeps them from being shown. Compare looks for a shared pocket first, then walks the checklist with `display` last. It therefore names an earlier failed check that the tree had already got past.

Reproduce with a fresh Scenario 2 and live rules:

| Compare | The page says | What is true (the same tree's own checklist) |
|---|---|---|
| R1-102, Shift+Click R1-93 | "deciding: pocket … What stops R1-102: Both are in the pocket led by R1-93, which kept R1-93 and dropped R1-102" | "Hidden by the Working Mixed Forest display guide … The engine still counts it as a candidate" |
| R1-42 with R1-36 | "What stops R1-42: Crown vigour — Subdominant" | Picked by the rack-gap step, then hidden by the display guide |
| R1-220 with R1-227 | "What stops R1-220: DBH threshold — DBH 26.3 cm … below it" | Picked by the rack-gap step, then hidden by the display guide |

- **Extent on the fresh stand:** 4 hidden engine candidates against 141 shown ones is 564 pairs. 423 are wrong, for 3 of the 4 hidden trees (R1-42, R1-102, R1-220).
- **Extent with marks and sliders:** 3,964 of 4,924 sampled pairs with a hidden tree on the losing side are wrong. The false reason is vigour 2,916 times, pocket 507, DBH 484 and stem form 57.
- **Where it goes:** the comparison is also sent to the chat as authoritative context.
- **Scenario 1 is not affected**, because the display guide does nothing there.
- **The guard misses it.** `CheckCompareCrop` (`tests/Core/Calibration/CalibrationReasonTests.cs:541-573`) accepts any check that the loser fails and the winner does not, and any shared pocket. It never asks whether production had already selected the loser. The 959 Scenario 2 pairs in the guard passed on this commit.
- **Needed:** when the losing tree is in production's `CandidateIds`, name the display guide as what stops it. Make `CheckCompareCrop` require that, and include hidden trees in the compared pairs on purpose.

## Notes (not blocking)

- **N1. Replies that arrive out of order can leave the page and server disagreeing.** `src/Ui/calibration/whatif.js` orders slider replies only against other slider replies. When I held a slider reply until after a stand switch, the selector said Scenario 1 but the map showed Scenario 2. Holding the stand-switch reply left an old slider value on the page. I could not make it happen naturally: 0 mismatches in 112 timed stand switches and 20 timed marks over both sizes. One shared "newest request" check would close it.
- **N2. The inspector headline for R1-102 starts with the pocket drop.** The true reason, the display guide, comes second. Worth reordering with F1.
- **N3. A retained Crop Tree that the display guide hides** reads "Retained Crop Tree (counted as a candidate)" beside a failed final line, and the headline does not mention the guide. The checklist does explain it. My sweep met 250 of these.

## My replay probe

I wrote my own version of the DBH cut, stronger-neighbour, pocket, radial, unsafe-stem, rack-gap, display-guide and Habitat shortlist steps. It used the values I had set, not the ones the page reported. From that I built the sentence the page should show and required an exact match. It took the release-rival and stem-class results from production. The states were fresh, single-mark, mixed and heavily marked stands, with each slider at four non-default values and random combinations of all four. The seeds were fixed (11, 21, 12, 22).

| Checked | Scenario 1 | Scenario 2 | Wrong |
|---|---|---|---|
| Stand states (each What-If state also has a live-rules twin) | 1,679 | 372 | 0 selections differ from my replay (see below) |
| Tree explanations, Crop and Habitat each | 413,034 | 267,840 | 0 |
| What-If states compared with live rules | 837 | 185 | 0 |
| Vs-live entries: the set and both reasons | 10,946 | 5,662 | 0 |
| "What changed" after single changes | 26 changes, 34 entries | 35 changes, 34 entries | 0 |
| Crop comparisons with a winner | 10,263 | 7,027 | **3,964, all F1** |
| Habitat comparisons with a winner | 10,109 | 1,638 | 0 |

- **One correction to the probe:** its first run listed rack-gap picks in a different rack order from production, so it reported a promotion-order difference. The chosen trees matched. I fixed the order and the second run had none.
- **Active values:** the radii, DBH cut, reach and cap in the text were always the active ones. No sentence quoted a live value as if it were in use.
- **Not reached by my sample:** the "could offer neither" and "then offered" texts. The builder's pinned tests cover them, and the second needs a hand-built stand.

## The wording guard can fail

I ran it against deliberately wrong explainers in scratch copies:

| Explainer | Guard on Scenario 1 | Guard on Scenario 2 |
|---|---|---|
| Counts unsafe-stem picks as cover | Fails | Fails |
| Counts rack-gap picks as cover | Fails | Fails |
| Counts later radial picks as cover | Fails | Fails |
| Quotes the live 7 m instead of the slider value | Fails | Fails |
| The commit as delivered, with F1 | **Passes** | **Passes** |

## Scope and the live game

- **Files:** only calibration files, the P2 hand-off folder and four Core rule files changed. The three existing rule files gained optional parameters only. `CandidateRuleTuning.cs` is new. Nothing changed in the areas the task excludes.
- **Callers:** the live path, `MarteloscopeRules.Assess`, has no tuning parameter. Only the calibration workbench passes one, and the record is immutable.
- **No forestry rule in the page's JavaScript.** It draws the sliders and sends their values.

## The page, 1920x1080 and 1280x720

| Tried | Result |
|---|---|
| Real mouse drag of 81 moves | 1 request; map, counts and values agree with the server |
| Reset to Live Rules, also during a pending drag | Back to live values; 0 differences and 56 candidates on Scenario 1 |
| Switch stands with sliders moved | Values kept, marks and selection cleared, banner stays |
| Reload with R2-44 selected | Inspector, toolbar and live context all name R2-44 |
| Crop to Habitat on R1-85 | Banner and "What changed" both say "(replaced its Crop Tree mark)" |
| Mock chat after a stand switch with sliders moved | Names the current tree and the values in use |
| Chat context on Scenario 2 with two sliders moved | States both active values and the vs-live list |
| 16 bad slider requests | All refused with 400 or 409; nothing changed |
| Layout in four states | No sideways scroll, nothing cut off |

I viewed all eight committed screenshots. They match the page.

## Checks on this commit

| Check | Result |
|---|---|
| Solution and UI builds, Release, SDK 8.0.133 | `0 Warning(s)`, `0 Error(s)` each |
| Core.Tests | `560/560 passed, 0 failed` |
| Frozen anchors | `9/9 frozen SHA-256 anchors verified` |
| Module graph | `MODULE-GRAPH PASS: 53 modules` |
| Calibration engine tests | `CALIBRATION-SUMMARY checks=30 passed=30 failed=0` |
| API test | `CALIBRATION-API passed=90 failed=0` |
| UI driver, both sizes | `CALIBRATION-UI passed=112 failed=0` |
| `.p0ref` DLL sha256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Reviewer error: two real model messages

The task said to skip real model calls. My first page script did not turn on the mock provider, so it sent two short chat messages ("why?", one per page size) through the workbench's default provider, and a real model answered both. They carried the test stand's chat context and no save data. I then turned the mock on and repeated the chat check. The verdict does not rely on those two replies.

## Not tested

- Unity, Windows, Phase1.Save.Tests, `selftest.sh` and the legacy tutorial sweeps, as instructed.
- The Extend reasons and competitor summaries, beyond the suites above.
- Every combination of slider values. I sampled them.
