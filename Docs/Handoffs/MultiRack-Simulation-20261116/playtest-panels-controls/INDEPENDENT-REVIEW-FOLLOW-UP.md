# Independent review follow-up: empty target card explanation

- Commit reviewed: `6e87877a75648389f43e9294ac4b1dc1bf43d76e` (code commit `0feb2b9202e9c58bbb020b59a5c77b12d6a4eb25`).
- Range reviewed: `1fb9e0fce31ea36474f06221b6940991083889c9..6e87877a75648389f43e9294ac4b1dc1bf43d76e` only. Earlier work was already approved.
- Live `integration/2d-sim` at review: `89915b14483461dfb07e6963afe0bee3b9a05324`.

## What was done

- Read the diff, the card renderer, the `el` helper, and every return path of `TargetSummary` on the integration branch.
- Made a detached scratch merge of the two commits above. It merged without conflicts and the Release UI built with 0 warnings and 0 errors (.NET SDK 8.0.134, pinned `SitkaLab.Core.dll` hash checked). The merge was never pushed.
- Ran the real app in headless Chromium at 1280×720 with an isolated save folder. Woodlands were created in the Woodland Builder. Marks, orders, approval, execution and years went through the app's own API, then the page re-read the woodland. Nothing was mocked. The only injected value was the stored "Scenario 1 complete" flag that unlocks the Woodland Builder.

| State of the target rack (Scenario 1 Replica, sample Rack 1) | Proposed Crop / Habitat / fell | Summary on the card |
|---|---|---|
| Year 0, sample marked | 3 / 0 / 6 | Absent |
| Year 0, after accepting the proposal (no earlier thinning) | 0 / 0 / 0 | Once: the figures sentence (see note 1) |
| Year 5, after a Year 0 thinning | 0 / 0 / 4 | Absent |
| Year 5, plus 11 player Fell orders in Rack 2 | 0 / 0 / 0, 4 trimmed | Once: "No more trees can be felled within this year's thinning limits." |
| Year 5, after accepting the proposal | 0 / 0 / 0 | Once: "After counting this year's cuts and Fell orders, no more trees fit the sample pattern." |
| Year 1, after 85 of 126 Rack 2 trees were felled (Not comparable) | No proposal | Once: "No proposal: this rack is too different from the sample." |

Both explanations sit under the count tiles on two lines, in the panel's normal text colour at about 12.6 px, with no overflow. Screenshots of both were inspected. A 3-Rack Mixed Showcase screenshot with proposals also showed no summary on the visible Rack 2 card.

## Requirements

- Explanation shown exactly once when nothing is proposed, absent when anything is proposed: met.
- Ineligible cards unchanged: met. That branch is untouched and still prints its own sentence once.
- No string matching, forestry calculation or inline style: met. The condition only tests whether the three lists are empty.
- Files: only `panels/work-plan.js` and `BUILD-HANDOFF.md` changed.
- Null handling: the three lists and the summary are non-null in the server's response type, and the lists are empty arrays when there is no proposal. The same lists were already read without guards a few lines above, so the new line adds no new failure case.

## Findings

Blocking: none.

Notes:

1. An eligible rack with no earlier thinning and nothing proposed gets the ordinary figures sentence from the server, so the card now repeats its tiles and bar. Reproduction: new Scenario 1 Replica, mark a sample in Rack 1, accept the Extend proposal in Year 0, then open Extend again. The card reads "0 Crop Trees, 0 Habitat Trees, 0 trees to fell · 6% of basal area removed this year, 48.5 m²/ha left". It is accurate and harmless, but it explains nothing. The server only writes an explanation for earlier-thinned racks, so the better fix is a server sentence for this case, not a text check in the page.
2. The browser logged one "Woodland pack timed out: deadwood" error in each logged run. It comes from 3D asset loading under slow software rendering, not from this change.

## Not verified

- Other window sizes, other browsers, Windows, hardware rendering and screen readers.
- The same states reached only by mouse and keyboard: the page controls were used to build woodlands and open Extend, and the API for the rest.
- Save and reload in this run; the builder reported it.
- The remaining Builder presets, Core tests, save tests, `selftest.sh`, the full 2D gate and Unity. Module graph and `git diff --check` results were taken from the builder's evidence.

INTEGRATION DECISION: APPROVED
