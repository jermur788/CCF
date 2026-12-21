# Independent review: Track 2 Lane D, Scenario 1 Flow A and Management return receipt

- **Commit reviewed:** `e97a59cb980cb2085bfe9ff6412102436e67b0a4`
- **Base:** `6bb866c7a80761b2a274b27dcfa76c693830aada` (also the merge base)
- **Spec tip:** `074ee59f70b71f2c74ba09d54309762ad56c6a00`. The owner's later settled requirements take precedence.
- **Reviewer:** Claude Opus 5.5, fresh and from a different model family than the builder. No code under review was changed.
- **Result:** no blocking findings, seven notes.

## Commands and counts

Run from `Tools/MultiRackSitkaP1Lab` with SDK 8.0.134, Node 22.22.1 and Chrome for Testing 160. The `.p0ref` reference SHA-256 matched `9a99f781…34b3`.

| Command | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | succeeded, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 48 modules, acyclic |
| `node --test tests/walk-rack/walk.test.mjs tests/walk-rack/flow-a.test.mjs tests/tutorial-stage1-ladder/ladder.test.mjs` | 18 pass, 0 fail (2 + 8 + 8) |
| `node tests/tutorial-s1-50yr/stages.test.mjs` | 24 groups pass, 0 fail |
| `node tests/walk-rack/drive-flow-a.mjs <evidence> 1920` | 2 pass, 0 fail |
| `node tests/walk-rack/drive-flow-a.mjs <evidence> 1280` | 2 pass, 0 fail |
| `node tests/walk-rack/drive-walk.mjs <evidence> 1920` | 3 PASS groups, exit 0 |
| `node tests/walk-rack/drive-walk.mjs <evidence> 1280` | 4 PASS groups, exit 0 (one group runs only at 1280) |
| `node tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs <evidence>` | 1920: 72 assertions, 16 groups, 0 failed. 1280: 74 assertions, 16 groups, 0 failed |

`drive-walk.mjs` first exited 1 before any check ran, because its `import()` cannot load a directory. It passed with `PLAYWRIGHT_MODULE` pointing at Playwright's `index.mjs`. That import line is older than this change.

## Requirements

| # | Requirement | Result |
| --- | --- | --- |
| 1 | Intro observe-only, rack walk interactive when permitted | Met. The host message, the registration and the server snapshot agree. An older bridge, an approved plan or a server downgrade gives an observe-only walk. |
| 2 | Targets 1 / 1 / 2, card and check agree, no Stage 5 step | Met. One constant feeds the card, the check and the 3D objective. One competitor does not complete the step. `02-next-generation.js` is unchanged. |
| 3 | No claim that Habitat marks are lost on reload | Met. No such copy. A save and load kept the Habitat marks. |
| 4 | Refresh, then a calm receipt, legible and clear of the Work Plan | Met at 1920x1080 and 1280x720, by screenshot and measurement, including the longest version with a "Removed" count. A failed refresh shows a re-read message and claims no marks. |
| 5 | Browser-only play fully completable | Met for the changed part: Stage 1 completes on the map through Execute to the Year 4 step. Later stages are unchanged in code and were not replayed. |
| 6 | No forestry maths in JS, engine state only | Met. New code compares tree IDs and counts them. Competitor ranks come from the server's `rivalsOf`. |
| 7 | "Racks" wording, no names or host paths | Met in the diff and the commit messages. |
| – | File fence | Met. 12 files changed, all inside it. `git diff --check` is clean. |

## Extra probes

Real page, server, lease and proposals. Only the desktop message receiver was simulated. All of these behaved safely, and no probe showed a page error beyond the network failures it injected.

- **Cancelled walk, one mark made:** the mark stays, the count reads 1/1, and a late request from the old walk is refused. A second walk is interactive again.
- **Expired walk (real 60-second lease):** the mark stays, and the step then completes on the map.
- **Unmarking on a second walk:** the count drops back and the receipt reports the removal.
- **Reload mid-walk:** the walk dialog returns, then the normal receipt, and the step completes. **Reload mid-step:** the counts are kept.
- **Older bridge:** the original two-field registration is sent, the walk is observe-only, and the step completes on the map.
- **Failed registration:** clear message, map instructions shown, and a retry works.
- **Rack 2 walk during the step:** no objective is sent, the receipt names Rack 2, and Rack 1 counts are unaffected.
- **Load into another session:** counts restart from the loaded woodland and the step can still be completed.
- **Stored progress from before this change:** players at `rack1-framework`, `prune` and `growthResponse` stay there. A player at `habitat` continues into the new step.
- **All-3D journey at both sizes:** two walks, plain Fell marks with no named Crop Tree, Extend, Approve, Execute, then the Year 4 step.

## Can the tests fail?

I broke a scratch copy in 19 ways. The unit and stage tests caught 14 of 15 logic breaks. The browser driver caught all 4 page breaks: clipped receipt, receipt over the side panel, missing refresh and missing engine ranks. The one survivor is N1.

## Findings

### Blocking

None.

### Notes

- **N1, test coverage. `tests/walk-rack/flow-a.test.mjs`, the receipt test.** Its fixture has one Crop Tree and one Habitat Tree, so printing the Crop count in the Habitat place still passes. The shipped receipt is correct: probes with unequal counts showed the right numbers. Using unequal counts in the fixture would close the gap.
- **N2, copy. `lessons/01-reading-releasing.js:210`.** The review card says 3D Fell proposals "are labelled" with their reason. In the Pending Tree Orders list that reason is only a hover tooltip on the row (`panels/work-plan.js:137`). It is written out only as the tree's "Recorded reason" in the Tree tab. The separate "Draft changes from your 3D walk" list does show the marks plainly.
- **N3, copy. `walk.js:164` and `lessons/01-reading-releasing.js:192`.** After a player cancels a walk, the card says "The 3D walk isn’t available here", although the button still works.
- **N4, stale card. `walk.js:78` and `walk.js:292`.** Approve the plan during the step, walk, return, then cancel the approval. The card keeps saying 3D is unavailable until the next walk starts. That walk works and corrects the card.
- **N5, copy. `runner.js`, `walkCard`.** With an approved plan, the card asks for marks but does not say that the approval must be cancelled first. The Work Plan shows Cancel and Edit buttons.
- **N6, copy. `walk.js:22`.** Cancelled and expired walks say how many marks stay in the draft, but not that nothing was approved or felled. The settled requirement covers returns, which do say it.
- **N7, record. Spec 01 section 4.2.** The optional Stage 2 `wave2` sentence inviting a 3D walk was not added, and the build handoff does not mention it.

## Not verified

Unity, the Windows launcher, a packaged build, real 3D input and the 3D spray controls described in the card. Also Core, Save and C# bridge tests, the selftest, the full gate, and Stages 2 to 5 in a browser. Lane C still has to pair its tree forms and display with this before native release.

INTEGRATION DECISION: APPROVE
