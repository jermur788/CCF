# Independent review: Silviculture Calibration Workbench, Phase 1 (D1 repair re-check)

- Commit reviewed: `d03e385e15fcecbc0215e54eb7279acafccbb714` (previously reviewed: `10af2f20`; base: `53f2fb5e238ef94b7656f586c4f6b4f72a8ee091`)
- Reviewer: Claude Opus 5.6 (medium). Did not write the work or the earlier reviews. Headless Chromium only; Unity not opened.

INTEGRATION DECISION: APPROVED

- **D1 is fixed.** Every radial reason I checked names a tree that was already cover at that stem's turn: 0 wrong.
- **Zero live selection change: confirmed.** The live Core files are byte-identical to the previously proven commit.
- **The compare screenshot is correct.** The page still produces it, pixel for pixel.
- No blocking findings. Three notes are listed below. This approves the commit; it does not merge it.

Paths are under `Tools/MultiRackSitkaP1Lab/`. "Explainer" is `src/Core/MultiArea/Calibration/CalibrationExplainer.cs`.

## D1

I wrote my own replay of the pocket, radial and unsafe-stem steps from `CropCandidateSpacing.cs`. Its pockets and its promotions
(tree, step, trigger and order) matched production in all 2,157 Scenario 1 states. I then judged the text against the replay.
The states are the fresh stand, all 246 single Crop marks, random Crop/Habitat/Pending Fell/Clear mixes, crowded neighbouring
Crop marks, and stands with most stems queued for felling or marked Habitat.

| Text on Scenario 1 | Checked | Wrong |
|---|---|---|
| "Covered within 7 m by X" in the checklist (X was cover at that turn, came by the route stated, and is the nearest) | 281,772 | 0 |
| The same sentence in the headline reason | 281,772 | 0 |
| The same sentence in Compare (1,925 "What stops", 50,318 with no winner; includes all 30,135 fresh pairs) | 52,243 | 0 |
| The same sentence in "What changed" | 1,148 | 0 |
| "offered its stronger neighbour … in its place" (checklist; also 330 in Compare) | 1,937 | 0 |
| "Not eligible for either fallback step" (the radial step never evaluated the stem) | 139,733 | 0 |
| Each non-candidate has exactly the outcome the replay gives | 423,442 | 0 |
| Chat context carries the selected tree's reasons, the comparison and up to 30 changes word for word | 411 contexts | 0 |

- **The probe can fail.** With an explainer that also cites rack-gap picks, it reported 11,804 of 36,683 checklist sentences wrong.
- **Other stands** (193 generated two-rack stands the page does not offer, 1,538 states): 175,463 more sentences, 0 wrong.
- **"could offer neither" and "The unsafe-stem step … then offered":** never shown on Scenario 1, the only stand offered. They
  need a chain of three stems whose largest is not itself cover. The stand has seven possible chains. In each, the largest stem
  passes the base rule and no pocket leader could drop it without covering the smallest stem too. 168,746 random mark sets
  around these chains also reached none. I checked both texts only by reading them against the engine; they are correct.

## The "calibration drift" error

Not reachable. An eligible stem with no cover at its turn is either promoted, has its neighbour promoted, or has a neighbour that
itself has a stronger neighbour; the explainer handles each case. 0 errors in 530,622 explanations on Scenario 1 and 442,944 on
other stands. If it ever fired, the page would show the server's general "outcome unconfirmed" message in its status line
(HTTP 500, read from the code). The stand is in memory only, so no save could be harmed.

## The new D1 test

It is independent of the explainer: it reads the finished text and checks it against production's own records. I ran it against
deliberately wrong explainers in scratch copies:

| Explainer | D1 test |
|---|---|
| Old explainer (`10af2f20`) | Fails, 12,900 violations (51 on the fresh stand) |
| Cites rack-gap picks | Fails, 12,594 |
| Cites a promotion the stem itself triggered | Fails, 259 |
| Cites later radial promotions | Fails, 2,020 |
| Cites a tree beyond 7 m | Fails, 38,891 |
| Cites unsafe-stem picks | **Passes** (note 1) |

## Zero selection change

- `10af2f20..d03e385e` changes three files: the explainer, `tests/Core/Calibration/CalibrationReasonTests.cs` and
  `1280x720-compare.png`. All are within the repair's limits.
- Everything in `src/Core` outside `MultiArea/Calibration/` has identical Git content at both commits, and so does all of `src/Ui`.
  The previous review's proof (about 225,000 comparisons, 0 different) therefore carries over. I did not repeat it.

## Screenshot

`1280x720-compare.png` now says R1-78 is covered by R1-92 (5.3 m) and R1-85 by R1-92 (3.6 m), "kept by its pocket before the
fallback began". Both match the engine. My own run of the UI driver reproduced all three committed screenshots with 0 pixels different.

## Notes (not blocking)

1. `CalibrationReasonTests.cs` (D1 sweep): its states never include an unsafe-stem pick near a cited stem, so a future mistake of
   that one kind would pass. Such states can be reached on the page with many marks. The current explainer is right in them: my
   probe found 0 wrong, and flagged 279 when I made the explainer cite these picks. Adding one heavily marked state would close it.
2. `HANDOFF.md` has three out-of-date lines, outside this repair's limits: line 86 (says R1-79 covers R1-78; it is R1-92), line 104
   (20/20; now 21/21) and line 178 (describes the older, looser radial check).
3. The "could offer neither" and "unsafe-stem step" texts have no test that reaches them. This matters only when another stand is added.

## Checks on this commit

| Check | Result |
|---|---|
| Solution and UI builds, Release, SDK 8.0.133 | `0 Warning(s)`, `0 Error(s)` each |
| Core.Tests | `560/560 passed, 0 failed` |
| Frozen anchors | `9/9 frozen SHA-256 anchors verified` |
| Calibration engine tests | `CALIBRATION-SUMMARY checks=21 passed=21 failed=0` |
| API test | `CALIBRATION-API passed=65 failed=0` |
| UI driver, both sizes | `CALIBRATION-UI passed=62 failed=0` |
| Module graph | `MODULE-GRAPH PASS: 52 modules` |
| `.p0ref` DLL sha256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Not tested

- Real model services and real CLI messages, Windows and Unity.
- Parts cleared by the earlier reviews and untouched here (server, security, Habitat, Extend), beyond the suites above.
- The page's behaviour if the drift error fired, because nothing can trigger it.

---

# Round 2 review (history)

- Commit reviewed: `10af2f20575f1bbad0f88e5c64f9f6126b67c682` (round 1: `5a622e0d`; base: `53f2fb5e238ef94b7656f586c4f6b4f72a8ee091`)
- Reviewer: Claude Opus 5.6 (medium). Did not write the work or the round 1 review. Headless Chromium only; Unity not opened.

Round 2 result: needs changes

**Zero selection change: confirmed.** The recording hooks do not alter which trees the live game offers. F1-F4 are fixed as
reported. One new blocking finding remains, in the workbench's explanation text only: many reasons name a tree that was not
yet a candidate when the step ran. The one repair and one re-review allowed are now used, so the next step is the owner's decision.

## Blocking finding

**D1. "Covered within 7 m by X, so the radial fallback passed it over" often names the wrong tree.**
`src/Core/MultiArea/Calibration/CalibrationExplainer.cs:247-248` (under `Tools/MultiRackSitkaP1Lab/`).

The radial fallback runs before the rack-gap step. The explainer picks the nearest tree from the *final* candidate set, so it
can name one the rack-gap step added later. That tree cannot be why the radial fallback passed the stem over.

- Reproduce: fresh stand, inspect R1-78, or compare R1-78 with R1-85. It says "Covered within 7 m by Crop candidate R1-79
  (3.0 m away), so the radial fallback passed it over." R1-79 is a rack-gap pick. The committed `1280x720-compare.png` shows this text.
- Two reasons contradict each other: fresh stand, R2-121 says R2-115 covered it, so the fallback passed it over. R2-115 says
  it was promoted because R2-121 "had no Crop Tree or candidate within 7 m".
- Extent on the fresh stand: 159 reasons use this sentence. 46 name a later rack-gap pick, and one more is R2-121. In all 46,
  making the named tree ineligible for the rack-gap step and re-running production `Select` still gave no radial promotion.
- Comparisons: "What stops" the loser names a later rack-gap pick in 384 of the 10,640 fresh pairs with a winner (e.g. R1-1 vs R1-2).
- What changed: 90 of the 246 single Crop marks give at least one such exit line (129 of 1,077 exits).
- The chat receives the same text as authoritative context.
- The builder's sweep passes because `CalibrationReasonTests.cs:401` accepts any final candidate within 7 m as "real cover".
- Needed: name a tree that was already cover at that stem's turn (retained, kept by a pocket, or promoted earlier in the radial
  step). When the stem itself triggered a promotion, say its stronger neighbour was offered in its place. Make the test check
  the order, and regenerate the compare screenshot.

Verdicts, candidate sets and delta sets are correct. No live game file needs to change for this.

## Zero selection change

I compared the three Core files line by line, then ran one probe program against the base Core and the final Core and compared
everything the base returns, in order: flags, notes, ranks, medians, pockets, promotion order and the display filter.

| Inputs | Cases | Different |
|---|---|---|
| Crop `Select`, random stands with DBH ties and exact boundary distances, each also shuffled | 80,000 calls | 0 |
| Habitat `Select`, the same way, with rank ties | 80,000 calls | 0 |
| Full Marteloscope result: Scenario 1, four 0.64 ha five-rack presets, both Scenario 2 stands, two Demo 1 stands (3 and 4 racks), with random Crop/Habitat/Fell marks, forced defects and rounded positions | 4,500 | 0 |
| Live mark, unmark and pending-Fell commands on Scenario 1 | 300 steps | 0 |
| `ReleaseRivals` called directly (214,795 rivals found) | 60,000 | 0 |
| Null, empty, single, duplicate-ID, not-a-number and no-area inputs | 7 lines | 0 |

- **The comparison can fail.** Six deliberate one-token changes were each detected: 5.5 m floor made exclusive (64 of 6,900
  cases), Habitat 8 m made inclusive (450 of 6,900), and in `ReleaseRivals` the height margin, 5% advantage, three strongest
  and 8 m radius (12,798, 1,066, 23,853 and 263 of 60,000). The height change was not seen by the stand-level cases, which is
  why I added the direct rival test.
- **Side effects:** none. Inputs were unchanged and results did not depend on input order.
- **Cost:** full assessment, base to final: 4.9 to 5.6 ms (246 trees), about 22 to 23.5 ms (1,344 trees). Not meaningful.

## Round 1 findings

| Finding | Status |
|---|---|
| F1 rack-gap exits blamed on 7 m coverage | Fixed. R1-15 leads with R1-2 inside the 8 m rack-gap clearance. In 2,101 exits none led with old cover. D1 is a separate fault in the secondary radial line. |
| F2 deciding factor favours the loser | Fixed. R2-56 vs R1-111 names the rack-gap pick and the pocket drop. 0 wrong in 102,916 comparisons with a winner (text truth: see D1). |
| F3 "offers it instead" | Fixed. 0 wrong in 47,996. |
| F4 hidden full rack, "several" | Fixed. 0 wrong in 7,889 eligible-stem decisions, checked with my own re-run of the shortlist order. |

**Are the builder's reason tests circular?** Mostly not: they check text against production records, and distances, counts and
named trees can fail. The radial line is the gap (D1).

My own probe covered 618 stand states and used none of the test helpers. It also found no error in rack-gap run lengths, split
trees and clearances, 1,304 radial promotions, delta sets, or 554 Extend proposal checks.

## Other checks

- **B-01:** the diff adds the one Casebook file, raises the count from 2 to 3 and updates the name and comment. The banned list
  and scan are unchanged. `CalibrationFileSeam.cs` is the only new source file that writes files.
- **Scope, base to final:** only allowed files changed.
- **N1-N4:** fixed; the API test exercises N1-N3 and I read N4. N5 and N6 remain, as agreed.
- **Page:** I viewed the three committed screenshots and two fresh captures (one per size). Layout is usable at both sizes.

| Check | Result |
|---|---|
| Solution and UI builds, Release, SDK 8.0.133 | `0 Warning(s)`, `0 Error(s)` each |
| Core.Tests | `560/560 passed, 0 failed` |
| Frozen anchors | `9/9 frozen SHA-256 anchors verified` |
| Calibration engine tests | `CALIBRATION-SUMMARY checks=20 passed=20 failed=0` |
| API test | `CALIBRATION-API passed=65 failed=0` |
| UI driver, both sizes | `CALIBRATION-UI passed=62 failed=0` |
| Module graph | `MODULE-GRAPH PASS: 52 modules` |
| `.p0ref` DLL sha256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Not tested

- Real model services and real CLI messages, the full 120 s timeout, Windows and Unity.
- Custom-builder woodlands and stands grown past their starting year (the random inputs cover the rules, not those stands).
- The wording of chat replies. I read the context builder but did not judge a model's use of it.

---

# Round 1 review (history)

- Commit reviewed: `5a622e0dabf5180ff6d315a213105e17c2ebc97d` (base `53f2fb5e238ef94b7656f586c4f6b4f72a8ee091`)
- Reviewer: Claude Opus 5.6 (medium). Did not write the work. Headless Chromium only; Unity not opened.

Round 1 result: needs changes

The verdicts are right: every explained verdict I checked matches production. Some of the **reasons** are wrong, on the
fresh stand and after a single mark. Reasons are the purpose of this tool, and the chat receives the same text as
authoritative context. The server, security and player-isolation work is sound.

## Blocking findings

Paths are under `Tools/MultiRackSitkaP1Lab/`. "Explainer" is `src/Core/MultiArea/Calibration/CalibrationExplainer.cs`.

**F1. Trees that leave the Crop set are blamed on the 7 m coverage rule when that rule did not remove them.**
Explainer:200 (reason built at :238; delta reasons reuse it in `CalibrationWorkbench.cs`, `Delta`).
- Reproduce: fresh stand, select R1-2, Mark Crop, open What changed. R1-15 "left — … Not needed by the fallback: Crop
  candidate R1-24 is 2.2 m away, inside the 7 m coverage radius". R1-24 was already a candidate at that distance *before*
  the mark, while R1-15 was being offered.
- Real cause: R1-15 was a rack-gap choice (`FillRackGaps`), which ignores 7 m coverage but requires 8 m from any marked
  Crop Tree (`RackGapClearanceM`). R1-15 is 6.63 m from R1-2. No gate or reason ever uses that rule.
- Extent: marking each of the 246 trees in turn, 85 marks give at least one such reason (100 exits) where the named tree
  was a pocket-kept candidate both before and after. Of 215 exits blamed on coverage at 5.5-8 m from the mark, 152 are
  decided by the 8 m clearance: moving only the tree's X in the production `Select` input, it is refused at 7.95 m and
  offered at 8.05 m.
- Needed: explain rack-gap entry and exit separately from radial coverage, including the 8 m clearance and the
  8-stem run. The promotion text (Explainer, gate `fallback`) should also say which of the two applied.

**F2. Compare can name a "Deciding factor" that the winner failed and the loser passed.** Explainer:488 (first differing gate).
- Reproduce: fresh stand, click R2-56, Shift+Click R1-111. "R2-56 is a Crop candidate and R1-111 is not. Deciding factor:
  DBH threshold — R2-56: DBH 19.8 cm … below it. R1-111: DBH 22.9 cm …". DBH favours the loser. R2-56 is offered by the gap
  fallback.
- Extent: 473 of the 10,640 fresh-stand pairs that have a winner. The key can be form, vigour or DBH.
- Needed: when there is a winner, the deciding factor must be what admitted it and what stopped the other tree.

**F3. The stronger-neighbour reason says "so the engine offers it instead" when the engine does not offer that neighbour.** Explainer:133.
- Reproduce: fresh stand, inspect R1-3. It says R1-8 is offered instead; R1-8 is "Not a Crop candidate". Likewise R1-51
  (R1-45), R1-68 (R1-65) and R1-77 (R1-78).
- Extent: 16 of the 83 fresh-stand stems with a stronger neighbour.

**F4. Habitat reasons hide a full rack and say "several" for one tree.** Explainer:330 and :333.
- Reproduce: fresh stand, Habitat mode, inspect R1-101: "Within 8 m of several accepted trees (R1-96 2.0 m); removing any one
  alone would not let it in." Only one tree is near. Removing it does not help because the rack already held its 3 when
  R1-101's turn came, but the cap gate shows Info, not Fail, because `capped` requires that no accepted tree is near.
- Extent: 4 of the 7 eligible but unselected stems on the fresh stand (R1-83, R1-101, R2-62, R2-125). R1-83 does have two
  near trees; its cap failure is hidden in the same way.

The committed tests check verdicts and set membership against production, but not whether general reasons are true, so all
four pass today. The repair should add checks for these examples.

## Owner decision still open (not a reviewer finding)

Core test `644 B-01` fails because it allows file writes only in two reviewed save stores. Whether to extend that list is
the owner's decision, and the commit cannot be approved while it is open. Facts for that decision:
- `src/Ui/Calibration/CalibrationFileSeam.cs` is the only place in the new code that writes files (source search). The
  `claude` program it starts manages its own files.
- Names come from the server only (UTC time plus random hex), files use CreateNew, and I observed folder mode 700 and file
  mode 600. A symbolic-link folder is refused. The temporary CLI folder was gone after success, failure, too much output
  and a dropped connection.
- Two small gaps are listed as N1 and N2.

## Notes (not blocking)

- N1. `CalibrationFileSeam.cs:27`: if the configured casebook folder is an existing file or cannot be created, the page
  gets a 500 "Outcome unconfirmed" and the server's own stderr shows the path. A plain refusal would be clearer. Nothing is overwritten.
- N2. The symbolic-link refusal is skipped if `CCF_CALIBRATION_CASEBOOK_DIR` ends in `/`. Only the server's owner can set it.
- N3. `CalibrationService.FromEnvironment` gives the scrubber the untrimmed key, while the providers trim it. With a trailing
  newline only the `sk-…` pattern protects it. Real keys have that shape, so nothing leaked; trim both.
- N4. `RankInRack`, the pocket `keptBefore` count and the DBH cut rank restate production ordering, and 8 m, "1 m shorter" and
  "three strongest" are typed in rather than read. They affect wording only, never a verdict, but can drift.
- N5. Mark Habitat on a Crop Tree replaces the Crop mark (production behaviour), but the banner does not say so.
- N6. After a browser reload the toolbar says "No tree selected" while the live context still names, and sends, the old selection.

## R1-78 vs R1-85: confirmed from the engine

| | R1-78 | R1-85 |
|---|---|---|
| Position (x, z) | 13.528, 25.227 | 13.409, 27.556 |
| DBH, rank of 246 | 20.1 cm, 128 | 23.2 cm, 42 |
| Crown, stem | Co-dominant, straight | Co-dominant, straight |
| Base rule (cut 22.8 cm) | Fails | Passes |
| Fresh Crop candidate | No | No |

They are 2.332 m apart. R1-85 is dropped from the pocket led by R1-92, which keeps R1-92 and R1-110. Marking R1-85 through the
production command takes candidates from 56 to 55: R1-82 and R1-85 enter; R1-79, R1-88 and R1-92 leave. R1-78 is never a
candidate. The hand-off's account is correct.

## What I ran

| Check | Result |
|---|---|
| Solution and UI builds, Release, SDK 8.0.133 | `0 Warning(s)`, `0 Error(s)` each |
| Calibration engine tests | `CALIBRATION-SUMMARY checks=11 passed=11 failed=0` |
| API test | `CALIBRATION-API passed=57 failed=0` |
| UI driver, both sizes | `CALIBRATION-UI passed=62 failed=0` (first run stopped: Chromium is not at the driver's default path here; passed with `CHROMIUM` set) |
| Module graph | `MODULE-GRAPH PASS: 52 modules` |
| `.p0ref` DLL sha256 | unchanged, `9a99f781…934b3` |

- **Truth probe:** 77 stand states (18,942 tree explanations) and 874 deltas, covering Crop, Habitat, Pending Fell, Clear and
  random mixes. No verdict mismatches, no wrong delta sets, no exceptions. F1-F4 came from this probe.
- **Accessors:** `StrongerNeighbourIds` adds one small dictionary copy per `Select`; `ReleaseRivals` changes visibility only.
  Neither changes behaviour or adds meaningful cost.
- **Scope:** only allowed files changed.
- **Guards:** wrong Host, Origin, token and method on every new route, plus content type, unknown member, malformed and
  oversized bodies on every POST: 0 misses. The path rewrite bypasses nothing (encoded slashes, dot segments, extra segments,
  double slash, POST, query override).
- **Keys and script injection:** no planted `sk-…` key reached a response, error, casebook or log. HTML in notes, messages and
  replies stayed text.
- **Chat routes:** the mock is refused in normal mode even with its other test variables set. Sonnet 5.5 is not offered.
- **CLI child:** one short real message with the workbench's flags reported `tools: []` and `mcp_servers: []`; settings files are
  not loaded. With a stand-in `claude`: no API key or other token in its environment, output capped, and its whole process tree
  gone after a dropped connection.
- **Player isolation:** the `/multi` view was byte-identical after workbench marks, tags, chat and casebook; no save files appeared.
- **Page by hand, 1920x1080 and 1280x720:** marking, comparing, tagging, three modes, clear, refusal, casebook save and cancel,
  reload, reset. All 246 trees are clickable at Fit, with no sideways scroll. I viewed the three committed screenshots and a
  selection of mine; the layout is usable at both sizes.

## Not tested

- The full Core suite and the 9 anchors (559/560 and 9/9 are the builder's figures).
- The real Anthropic and OpenAI services, the full 120 s timeout, and Windows.
- Extend reasons beyond reading them against the engine source and the committed test.
