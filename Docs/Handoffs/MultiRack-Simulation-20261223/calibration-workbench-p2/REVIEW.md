# Independent re-review: Silviculture Calibration Workbench, Phase 2 Repair 1

- Commit reviewed: `cbcef2048f4147dc34c8296e16d02655ab3db8b0`
- Previously reviewed: `9062d5b0750d5a8415b7e3ef397080b8ddb2a600`. Base: `fdc07a3967edda824a7738d28082cd73c81c1a45`
- Reviewer: Claude Opus 5.6 (medium). Wrote neither the work nor the first review. Scope: the repair and what it could have broken.

INTEGRATION DECISION: APPROVED

- **No blocking findings.** The false Compare reason (F1) is gone, and the wording guard now fails when it is put back.
- **Nothing else moved.** All 100,880 ordinary winner/loser comparisons I sampled read exactly as they did on 9062d5b0.
- **Out-of-order replies (N1) are fixed.** The page matched the server in every reply order I forced.
- **Four small notes** are below. None blocks integration.

Paths are under `Tools/MultiRackSitkaP1Lab/`. "Explainer" is `src/Core/MultiArea/Calibration/CalibrationExplainer.cs`.

## Status of the first review's findings

| Finding | Status | Evidence |
|---|---|---|
| F1, false "What stops" reason (blocking) | Fixed, Explainer:579 and 599 | 0 wrong in 24,894 pairs with a hidden loser. The 9062d5b0 explainer gets 17,024 of the same pairs wrong. |
| Wording guard passed on F1 | Fixed | See "The guard can fail" |
| N1, replies out of order | Fixed, `src/Ui/calibration/main.js:40` (`stateCall`) | See "Page and server" |
| N2, hidden tree's headline | Fixed | 153 of 153 lead with the display guide and name the right engine step |
| N3, hidden retained Crop Tree | Fixed | 44 of 44 reasons name the display guide |

The three named pairs, on the fresh Scenario 2 stand with live rules, in the engine, on the page and in the chat context:

- R1-102 vs R1-93: "What stops R1-102: Display guide — Hidden by the Working Mixed Forest display guide: clean stem R1-93 (DBH 31.4 cm, 2.6 m away)…"
- R1-42 vs R1-36: the same wording, naming R1-36 (27.3 cm, 2.3 m).
- R1-220 vs R1-227: the same wording, naming R1-227 (29.4 cm, 2.3 m).

## Notes (not blocking)

- **R1. A single failed request is reported but not re-read** (`main.js:337`, `whatif.js:40`). The page re-reads the server only when requests overlapped.
  - **To reproduce:** make one stand-switch request fail. The selector says Scenario 2 while the map still shows Scenario 1's 246 trees. A failed slider request leaves the slider at the unsaved value. If the server applied a request but its reply was lost, the page keeps the old state.
  - **Why it does not block:** an error message shows each time, the page never sticks as busy, and the next slider move put it right in all 18 cases. The page only sends valid stands and slider values, so this needs the local server to be unreachable. 9062d5b0 handled a failed request the same way.
  - **Possible fix:** also re-read the state after a failed request.
- **R2. The explanation read on a tree click is outside the shared check** (`main.js:204`). If I hold that reply until after a mark, the inspector shows the explanation from before the mark. It did not happen by itself in 40 instant click-then-mark tries.
- **R3. A weak but true "What stops" line (older than this repair).** When the winner came from the rack-gap step, Compare can name the radial fallback as what stopped the loser. Example: Scenario 1, R2-14 vs R2-22. The sentence is true, but the radial fallback did not choose the winner either, so the rack-gap line would explain more. This covers 4,605 of my pairs, all unchanged by the repair.
- **R4. Reworded, still true.** When both trees are shown candidates and one had been dropped from a pocket, the summary now quotes both pocket lines. This changed 138 of 2,575 such pairs.

## My engine probe

I wrote my own probe and did not use the builder's helpers. It works out the display guide and the stronger-neighbour rule itself. It checks every named stop against production's records or the tree's own data. It ran 48 states: both stands, four mark levels (none, light, Crop-heavy, heavy) and six slider sets, with fixed seeds.

| Checked | Scenario 1 | Scenario 2 | Wrong |
|---|---|---|---|
| Tree headlines | 5,904 | 17,280 | 0 |
| Hidden engine candidates met | 0 | 197 (44 retained) | 0 |
| Pairs with a winner, ordinary loser | 41,630 | 59,250 | 0 |
| Pairs with a winner, hidden loser | none exist | 24,894 | 0 |
| No winner, both hidden | none exist | 1,820 | 0 |
| No winner, one hidden | none exist | 8,225 | 0 |
| No winner, both shown | 967 | 1,608 | 0 |
| No winner, neither an engine candidate | 10,053 | 21,936 | 0 |

- **Both versions compared line by line.** I ran the same probe with the 9062d5b0 explainer. Every ordinary headline, winner/loser pair and "neither" pair is identical on both stands. Only texts about hidden trees and the R4 rewording changed.
- **One probe rule was too strict.** It also flagged 4,605 pairs because the winner had not passed the named step either. I read the case and recorded it as R3, because the sentence is true.
- **What changed.** 110 random changes gave 170 correct Crop entries. I also made 128 aimed changes, marking and clearing the thicker neighbour, to move trees in and out of hiding. That gave 57 moves each way, with 0 wrong reasons.
- **Vs live.** 910 Crop entries, 0 wrong. None involved a hidden tree: the sliders do not affect the display guide, so they cannot switch it on or off for a tree.
- **Not possible:** a hidden tree on the winning side. The winner is always a shown tree.

## The guard can fail

I put the 9062d5b0 explainer into a scratch copy and ran the new tests:

| Test | Result with the old explainer |
|---|---|
| P2 compare guard | FAIL: 11,640 wrong pairs, 423 of 564 on the fresh stand |
| P2 wording guard, Scenario 2 | FAIL on the R1-102 headline |
| P2 wording guard, Scenario 1 | PASS, as expected, because nothing is hidden there |

I also built the 9062d5b0 page code in the scratch copy and ran the new browser driver at 1280x720. All 4 out-of-order checks failed (`passed=56 failed=4`), so those checks are real too.

## Page and server

Headless Chromium at 1920x1080 and 1280x720. I held replies, or the requests themselves, and released them in a different order. I then compared the stand, tree count, all four slider values and texts, Crop candidate and mark rings, banner, vs-live line and open explanation with the server.

| Tried, at each size | Result |
|---|---|
| Slider, stand switch, mark, Reset Stand and Reset to Live Rules, each held past each other | 62 of 62 agree |
| Switches to the other stand against the other four actions, both ways round | 32 of 32 agree |
| One reply held while another request is refused | 3 of 3 agree |
| 25 fast slider moves | Last value wins, page agrees |
| Four fast select-and-mark clicks; four fast marks on one tree | All four trees marked; page agrees |
| Nine fast stand switches | Last stand wins, page agrees |
| Compare read held past a newer slider value | Panel shows the current comparison |
| Single failed, refused or lost requests | Error shown, never stuck; the next slider move recovers (R1) |

Two early runs had faults in my own script: a tree number that does not exist, and a click that landed on an overlapping crown. One run released a held reply too early. I fixed the script and repeated the affected checks, which all passed.

## Checks on this commit

| Check | Result |
|---|---|
| Solution and UI builds, Release, SDK 8.0.133 | `0 Warning(s)`, `0 Error(s)` each |
| Core.Tests | `560/560 passed, 0 failed` |
| Frozen anchors | `9/9 frozen SHA-256 anchors verified` |
| Module graph | `MODULE-GRAPH PASS: 53 modules` |
| Calibration engine tests | `CALIBRATION-SUMMARY checks=31 passed=31 failed=0` |
| API test | `CALIBRATION-API passed=91 failed=0` |
| UI driver, both sizes (run twice) | `CALIBRATION-UI passed=120 failed=0` |
| `.p0ref` DLL sha256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

- **Scope.** The repair changed 8 files: the explainer, two page scripts, four test files and the hand-off. From the base, only calibration files, their tests, the hand-off folder and four Core rule files changed. The repair did not touch those four. Nothing changed in the excluded areas.
- **Screenshots.** I made all eight again and compared them pixel by pixel with the committed ones. No visible difference.
- **Chat.** Only the mock provider was used. No message went to a real model.

## Not tested

- Unity, Windows, Phase1.Save.Tests, `selftest.sh` and the legacy tutorial sweeps, as instructed.
- Habitat comparisons and Extend reasons, beyond the suites above. The repair does not change their code.
- Every slider combination. I sampled six sets.

---

# Round 1 (history): review of 9062d5b0

- Commit reviewed: `9062d5b0750d5a8415b7e3ef397080b8ddb2a600` (base: `fdc07a3967edda824a7738d28082cd73c81c1a45`)
- Reviewer: Claude Opus 5.6 (medium). Did not write the work. Headless Chromium only; Unity not opened.

Round 1 result: needs changes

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
