# Independent review: opening quote and Scenario 1 copy editor

- Reviewed commit `e136cfcf6508897df9e124dbc1193ac4e8d54b86` (code `7a8e7198522c18681d33c3a440c5c8c5246dcca8`), base `434bb481927252000204140646f8a776e2180818`, walk source `9684229f3fa28fe57c9344b7428c74ff79095c20`.
- HEAD was correct, and the checkout was clean before and after. All experiments ran on temporary copies, now removed.

## Summary

The quote is fixed and reads well. The editor is easy to use, kept every edit I made, and its export applied correctly to both codebases. One owner requirement is not met: three player-visible tutorial instructions are missing from the editor, including the first one a desktop player sees in Scenario 1. The handoff lists them as "undisplayed", and the coverage check cannot notice missing map text.

## Findings

### 1. BLOCKING: tutorial instructions shown before the 3D walks are missing, and the coverage check passes without them

The owner asked for every Scenario 1 tutorial step. These strings are not in `Tools/TutorialCopyEditor/index.html`:

| Text | Source (under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`) | When shown |
|---|---|---|
| "Find R1-99, choose a rival and protect R1-122. Keep two more Crop Trees." | `tutorial/lessons/01-reading-releasing.js:9` | Before the first walk |
| "Review the second half of Rack 1. Leave groups alone where there is room." | `tutorial/lessons/01-reading-releasing.js:10` | Before the second walk |
| "Revisit your marked Crop Trees" | `walk.js:10` | Before the Stage 2 walk |

`walk.js:338` shows the objective title in the walk dialog while a marking walk opens. `HANDOFF.md:26` wrongly excludes these as "undisplayed objective metadata".

Reproduction: in headless Chromium at 1280x720 I stubbed the desktop bridge, chose Start Scenario 1, then Begin Scenario 1. The dialog on the loading screen visibly read "Find R1-99, choose a rival and protect R1-122. Keep two more Crop Trees." I confirmed the first string live. The other two follow from the same code path and were not run live.

The check gap: `tests/coverage.mjs:53` compares map files with the snapshot, then skips the string-by-string accounting used for the walk files. In temporary copies I removed the mappings for "Too many proposed Crop Trees" and "New Crop Tree refused", and separately "Protection lost". `coverage.mjs` and `roundtrip.mjs` passed both times. The same removal on a walk card fails correctly.

To close this:
- Add the three titles at their place in the playthrough, with context notes.
- Account for map strings as the walk files are, with a reason for each exclusion.
- Correct the handoff.
- Limit these fields to 1–120 characters with no line breaks. `MultiApi.UnityBridge.Live.cs:59` refuses anything else, so an unchecked edit could stop the walk from opening.

### 2. NOTE: two other Scenario 1 texts are neither included nor listed as excluded

Both are in `main.js`, which the editor does not read:
- `main.js:2439`: the refusal "For this tutorial, please select a Crop Tree in Rack 1 so we can follow the steps in order."
- `main.js:1086-1087`: the map labels "Opens after your 3D walk", "Saved for your 3D walk" and "Saved for the second half".

Similar refusals from `runner.js` are included. Either add these or list them as exclusions while fixing finding 1.

### 3. NOTE: "Too long" appears on unedited text in some variants

At 1280x720, 69 variant views are flagged on the current wording. At 1920x1080 it is 7. No main copy appeared among the flagged views I listed (12 of the 69, and all 7). Alternatives that never appear together are stacked into one preview, for example the refusals in "Plan rejects mark" (`editor.js:140`). The warning is misleading there.

The limits themselves are sound. The walk limits, 738 and 716 px, match `.walk-guide` in `WalkOverlays.uss`. The map limits match the dock's `max-height` in `multi.css:1693`. The walk preview leaves out the diagram (about 130 px plus captions), so a long card with a diagram could clip while the preview says it fits. The page does say it is approximate.

### 4. NOTE: a single line break previews differently from the map

The preview keeps single line breaks (`template.html:69`). The map card starts a new paragraph only at a blank line (`paragraphsOf` in `runner.js`), so "First" and "Second" on separate lines would run together. No text is lost.

### 5. NOTE: two open tabs can overwrite each other's draft

`persist()` (`editor.js:43`) writes the whole draft without checking for a newer one. Typing in an older tab would replace edits saved by another tab. Found by reading, not run. A `storage` event warning would cover it.

### 6. NOTE: walk field labels are not tested

Swapping Body and Prompt on every walk card in a temporary copy still passed `coverage.mjs` and `roundtrip.mjs`. The labels I compared with the source are correct today.

## What I ran

| Check | Result |
|---|---|
| Editor used as the owner would, 1280x720 | 14/14 pass |
| Same, 1920x1080 | 14/14 pass |
| My 1280 export: dry run, then write to temporary copies | Pass. Only the edited strings changed, in 2 files |
| Edited map lesson imported | Pass. Awkward text exact, empty "Why" kept empty |
| Edited `RackCoach.cs` through the C# compiler | No syntax errors. Missing-reference errors only, as expected without Unity |
| Refusals: changed walk file, swapped checkouts, second application | All refused. For the changed walk file I also confirmed the map copy was untouched |
| `coverage.mjs`, `roundtrip.mjs` on an unmodified copy | Pass: 33 steps, 54 cards, 513 fields |
| Six mutations of the editor tools | 3 caught (wrong walk order, missing walk variant, removed stale-file check). 3 missed (findings 1 and 6) |
| `quote-contrast.mjs`, both sizes | Pass. Quote at least 7.76, credit at least 5.90 |
| Two mutations of the quote | Both caught (weak backing, overlap with the title) |
| `check-intro-contract.mjs` on this commit and on the base | The same 14 of 145 fail on both |

The editor run covered 3D and map edits, a variant, shared wording, missing and doubled placeholders, reload, export, summary and card reset. Awkward text included quotes, an apostrophe, backslashes, a line break, braces, an emoji, HTML tags and an empty field.

**Order.** The card order matches `runner.js`, the lessons, `RackCoach.cs`, `RackFirstWalk.cs` and `RackFieldVisit.cs`. The map's first card correctly follows the opening walk as an "If needed" card.

**Quote.** At both sizes the text is crisp and easy to read, and it is clear of the title, Continue button and walk dialog. The backing is a plain rounded dark panel. Its left third is empty because the text is right-aligned, which is a matter of taste.

**Files, privacy and trailers.** Every changed file is inside the permitted folders. No tutorial copy changed. I found no personal names, account handles, host paths or "corridor" in the added lines. All four commits carry an Executed-By trailer.

## Not tested

- Unity, real 3D wrapping, and a full playthrough.
- The game's C# build with edited text.
- The builder's `browser.mjs` was read, not run. I used my own browser script instead.
- The other legacy failures listed in the handoff.
- The checks the coordinator had already run, apart from `coverage.mjs` and `roundtrip.mjs`.

NEEDS CHANGES
