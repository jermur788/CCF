# Independent re-review: Compare rings and updated tests

Commit reviewed: `3ccde4b831bc4c477d626b1913c89ac04e3a2027`. Delta: from the merge `526e44062` to that commit, 9 files.
Reviewer: Opus 5.6, not involved in the build. Nothing in the reviewed work was changed.

**Result: all three requests are met. No blocking findings. Three notes.**

## What was asked

| Request | Result | What I saw |
| --- | --- | --- |
| a) Compare rings in the second half | Met | With Rack 1 on screen, the map draws the 3 Crop and 2 fell rings listed in the table, and the white dashed outline stays within 0.001 px of its place. Same at 1280×720 and 1920×1080. |
| b) Tests follow the new course | Met | Each changed expectation comes from the removed Rack 2 walk or the new wording. |
| c) Stage 2 handoff unchanged | Met | No handoff code changed. The `acts` driver still checks `s1-follow-up`, mark mode, Rack 1, Year 4 and a message without `tutorialStage`. |

## When the rings go away

I drove the app in Chromium at both sizes with no failed checks and no page errors.

| Action | Rings | Outline |
| --- | --- | --- |
| Hide comparison, or open another tab | Gone | Stays (checked with Hide in the second half) |
| Switch to Rack 2 | Stay, because the proposal is for Rack 2 | Hidden, and back on Rack 1 |
| Finish the half with Compare open | Stay until the comparison is hidden (N1) | Gone |
| Extend card in the tutorial | Preview rings show from either rack, and go after Apply | None |
| Extend and Compare in free play (Scenario 1 replica, Scenario 2) | Show, and go when closed | Not checked |

The Extend tab is disabled during the second half, so its preview cannot meet the outline there.

## Tests

- **The new check catches the fault.** I served the page without the one-line fix and ran the `acts` driver at 1280×720: 46 passed, 3 failed. The three failures were the new ring checks (0/8, 0/8, 0/10).
- **Percentage rule.** Only the exact sentence "About 15–20% removal is a guide for the full first thinning." is allowed, and it must be present in both versions of the second-half card. Any other percentage in the copy it reads still fails. The rule now also reads the map version's note, which it skipped before.
- **`drive-flow-a` counts.** One fewer walk follows from the removed card (3 to 2, then 4 to 3 after Restart). This script never launched the Stage 2 walk. That launch is covered by the `acts` driver.
- **"Observe only".** Still covered in a browser by the `acts` driver's closing walk, and in `continuity.test.mjs` for the gap and closing walks.
- The four Node files I ran again (encyclopedia, map welcome, wave 3, continuity): 42 passed, 0 failed, 1 optional skip.

## Findings

**N1 · NOTE · Finishing the half does not close an open comparison.** Reproduce: open Compare in the second half, then choose "I've finished the second half". The next card appears with the Work Plan tab, the table and its rings still open. This matches the code's stated rule: the comparison closes with its tab, a new lesson or another woodland. The follow-up did not change that rule. "Hide comparison" clears it.

**N2 · NOTE · `drive-final-behaviour` and `drive-pacing` still cannot finish.** The builder's account is right. The logs show both stopping at "the Woodland Map welcome comes before Step 1", on this commit and on the shared branch. The shared branch removed that welcome on purpose in `0fa08e261`, and `passMapWelcome` in `opening-flow.mjs` is labelled for older drivers only. No product fault is hidden at that point: the course opens on its first card, as `passFirstCard` expects. Two consequences:

- The edited lines in these two scripts have been read, not run.
- Both scripts also expect the retired `stand-metrics` and `check-marks` cards, so removing the welcome alone will not repair them. Until they are repaired they provide no coverage.

**N3 · NOTE · Two other browser drivers use the same retired welcome.** `drive-extend-compare.mjs` and `drive-trackb.mjs` also call `passMapWelcome`. Found by reading. Neither was changed here.

## Limits and housekeeping

- The merge commit's tree is identical to an automatic merge of its two parents, so nothing extra was added.
- Only permitted files changed. The whitespace check is clean, and the added lines contain no personal names or absolute host paths.
- Both Release builds: 0 warnings, 0 errors.
- The review branch differs from the reviewed commit only by the earlier `REVIEW-OPUS.md`.

## Not tested

- Real Windows, the real desktop app window and the real Unity player. The walk was simulated against the real local bridge.
- The full Node suite, the unbroken `acts` runs and `drive-flow-a` were not repeated. I relied on the supplied logs.
- To save time, my own route placed marks through the local API and moved the saved tutorial step forward. The `acts` driver covers the full click-through.
- A proposed Habitat ring in Compare: my route proposed none. The `acts` check compares all three ring types by tree ID, but I did not confirm that its proposal contained a Habitat Tree.

INTEGRATION DECISION: APPROVED
