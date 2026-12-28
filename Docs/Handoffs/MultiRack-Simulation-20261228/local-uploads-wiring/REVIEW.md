# Independent review · local survey upload wiring

**Commit reviewed:** `7efcd6585e761afeb36a4c51ec05d6efc7a17165`, base `aed74120cb2d133e0fcd34a9919999e80631ce61`.

INTEGRATION DECISION: NEEDS CHANGES

The game itself does what the owner asked, and no product change is required. One new test does not protect the new "Estimated" labels: it passes when the player cannot see them. That needs a one-line test repair.

## Blocking

### B-1. The tree list label test passes when the labels are invisible

`Tools/MultiRackSitkaP1Lab/tests/local-survey-upload/e2e.mjs`, the check "the list marks L2 species and diameter as estimated, leaving recorded height unmarked".

The check looks for the label's element in the page, not for text the player can see. These labels are one of the gaps this change closes, and no other check covers their visibility in the list.

To reproduce, in a scratch copy of the test or its served response only:

1. Serve `multi.css` with this extra rule: `#inspection-tree-list .survey-badge { display: none; }`
2. Run `e2e.mjs --sizes 1280x720 --parts import`.
3. The list now shows L2 as plain "Picea sitchensis" and "25 cm". The run still reports 113 passed, 0 failed, exit 0. The log confirmed that the altered stylesheet was served.

Repair tried in scratch: choose the cells with `/estimated/i.test(cell.innerText)` instead of `cell.querySelector('.survey-badge.estimated')`. With the fault the run gave 112 passed and 1 failed, at this check. Without it, 113 passed and 0 failed.

## Notes, not blocking

1. **Two Escape presses while a survey is opening.** The browser lets the second press close the import window. From Inspect, the catalogue then reopens on top of the loaded survey, and Cancel or Escape clears it. Reproduce by holding the `step=open` reply, choosing "Look at this plot" and pressing Escape twice. The page error `Cannot read properties of null (reading 'check')` in `setOpening` also occurs from the ordinary import entry, in code this change did not touch. Only the reopened catalogue is new. Nothing is lost.
2. **A second click can reach the screen behind.** The import window opens just after Inspect closes. A second click in that gap lands on the Starting Menu and can start a menu choice behind the import window. It happened with no delay between clicks, and with a 100 ms double click when the page was stalled for 300 ms. Double clicks spaced 20 to 180 ms apart were safe on a responsive page. The woodland data did not change. Opening the import window in the same step as closing Inspect would remove the gap. Consider this before Inspect is made visible.
3. **A file of nothing but commas is very expensive.** A 15 MB comma-only CSV was correctly refused, but each request took 51 to 53 seconds and the server peaked at about 6.9 GB of memory. A 3 MB one took 9 seconds. This is in the existing Core reader, outside this change's limits. More believable bad files were quick: 16,000 trailing commas took 0.06 s, 15 MB of short rows 0.3 s, and 3,000 trees with 1,000 extra columns 2.6 s. A cap on column count would be a sensible separate task.
4. **The tree list scrolls sideways at 1280x720.** The diameter label is partly cut off until the player scrolls the list. The list already overflowed without the labels (397 px of content in 271 px); they raise it to 428 px. It fits at 1920x1080.
5. **Species mapping table.** An inferred species appears under "Recorded name" without an estimate label. The name is in the file, and the tree details, list, map key, banner and source panel all mark it as estimated.
6. **Empty surveys open.** A file with a valid header and no trees opens as a survey of 0 trees. This is existing behaviour.

## Owner's requirements against the running game

| Requirement | Result |
|---|---|
| CSV, GeoJSON/JSON and Darwin Core ZIP, read by `LocalWoodlandUploadService` | Met |
| 64 MiB, 3,000 living and 20,000 record limits, with typed refusals | Met. The new tests cover each limit and one over, on both steps. |
| No unhandled 500 on damaged files | Met in every case tried |
| Several plots: the player chooses, never merged | Met |
| Read-only Year 0, time locked | Met. No tested key or route advanced time. |
| Upload beside Donadea and Mersch | Met inside the dialog. Its entry is hidden by an earlier owner decision and is not counted against this change. |
| Observed, inferred and missing kept apart | Met. See note 5 for one minor wording gap. |
| Source, drone caveats and reasons Advance is disabled | Met |

The changed files are within the limits. I found no inline styles, outside links, personal names or home paths in the added text. All five commits carry an `Executed-By` trailer.

## What I ran

- **Build:** Release completed.
- **Damaged files over HTTP:** 872 checks, 870 passed. The two failures are the comma-only file in note 3, which exceeded my 8-second limit on both steps. The set had 55 hand-made cases and 380 randomly damaged files, each sent to both check and open, plus two checks that the woodland was unchanged. It included wrong extensions, false ZIP sizes, offsets and counts, bad checksums, expansion bombs, XML entity attacks, deeply nested JSON and bad text encodings. Every reply was 200 or a worded 409. No refusal changed the open survey, and the woodland was unchanged at the end.
- **Six simultaneous 64 MiB archives:** all answered 200, in 8.5 s together.
- **Hand-over in Chromium:** 23 checks at each of 1920x1080 and 1280x720, with 22 passed at each. The failure at both sizes is note 1. Covered mouse, keyboard, double clicks, repeated cycles, a slow catalogue, cancelling during a check, a survey already open, and opening from the menu and from a woodland. No window reopened later.
- **Click timing:** separate runs for note 2, at both sizes for the spaced clicks and 1280x720 for the stalled page.
- **Deliberate faults against the import tests, 1280x720:** seven tried, six caught. Caught: diameter label removed from the list, no return to Inspect, Inspect always reopening, upload button hidden, missing values shown as 0, drone caveats removed. Missed: B-1. My first attempt at the two stylesheet faults did not reach the page, so I corrected the address and reran both.

## Not tested

- The long suites the coordinator had already passed on this commit were not repeated in full. My clean import run used the repaired scratch copy.
- Windows, the launcher, Unity, screen readers, real drone exports and browsers other than Linux Chromium.
- The Inspect entry as a visible button. I triggered its existing click handler from the page.
- Memory use on a low-memory computer.
