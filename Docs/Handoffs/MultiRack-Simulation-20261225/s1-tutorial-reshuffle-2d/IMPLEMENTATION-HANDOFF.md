# Scenario 1 tutorial reshuffle, 2D side: 3D -> 2D -> 3D -> 2D

- Branch: `feat/multi-2d-s1-tutorial-reshuffle-20261225`, from `7da86c9d760d6acf17bc748ecb466525d6cfd154`
- Tested code commit: `28dd2049331da708cd7cfedc1b2a5fb346976387`. The commit after it changes only this folder.
- Reviewed once at `3b9e955d`: NEEDS CHANGES, one blocking point. Repaired below. **The repair is not reviewed yet.**
- Pushed as a feature branch only. Not merged, not packaged.
- **No real Unity player ran.** The desktop app was a stand-in, and the test played the 3D player's part over the real local bridge.

## In short

| Act | What the player gets now |
|---|---|
| 1 -> 2 | Marks from the opening walk are recognised. Three Crop Trees with rivals and one Habitat Tree go straight to the first half of Rack 1. Nothing is asked for twice |
| 2 | Step 4 is two cards: the two figures at the top of the page, then **Check my marks**. The first-half card is three sentences, with a short guide to the stem icons and the finish button at the bottom |
| 3 | With the desktop app, the card always asks for the 3D walk, also after a cancelled one. **Mark it on the Woodland Map instead** stays there |
| 4 | Coming back with second-half marks goes straight on: scan from above, full Rack 1 plan, R2-13, Extend, approve and execute, then walk Rack 2 in 3D |

Suggested and designated Habitat Trees now look different, and **Show me how** folds away on the second click.

![First half of Rack 1 at 1280x720](screenshots/first-half-1280.jpg)

## Repair 1: one or two competitors for each Crop Tree

**The fault.** The first-half card asks for one or two competitors for each Crop Tree. Its **Show me how** text then said a tree with
room could be left alone, which is a second answer of none. The test missed it, because it looked for a few phrases and never
read the hint by itself.

**First the test.** `reshuffle.test.mjs` now reads every string on the first-thinning steps one by one: notes, hints, reasons, the
wordings after a walk and without 3D, the "finish with none" notes, the shortcuts and the by-hand Rack 2 cards. It also reads the
drawn cards of both halves with the hint open. On the old text **5 of its 33 tests failed**, naming three places. Now 33 of 33 pass.

| Place | Before | Now |
|---|---|---|
| First half, **Show me how** | "If a crown already has room on every side, you can leave its neighbours alone." | Removed |
| Count line on both half cards | "… no rival to fell. That is fine if the crown already has room." | "… no rival to fell. You can pick one or two for each." |
| Rack 1 plan review | "Check that each crowded Crop Tree has one or two competitors marked." | "Check that each Crop Tree has one or two competitors marked." |

**The choice is still the player's.** Nothing checks the number, and the finish button works with any. The new tests finish both
halves with two Crop Trees and no rival. The second thinning (Stage 2) is unchanged.

![The open hint at 1280x720](screenshots/first-half-hint-1280.jpg)

Left as they were, as asked: after the plan is approved on the walk card, the first-half summary shows no rivals (review note N1), and
map marks count towards the second half when a later walk changes nothing (N2, described below).

## Causes found

### 1. The "vanishing" Habitat ring

**The designated ring itself never left the map.** On the version before this change I recorded every rendered frame, and the
pixels, through clicks, overlays, camera moves, panels and marks. It was there each time. Two other things made it look lost:

- **Suggested rings blinked off.** Every mark makes the page read the suggestions again. Until the answer came (about 0.3 to 1
  second) `candidateHaloLists` in `main.js` returned nothing, so every suggested ring disappeared and came back. A suggested ring
  had the same shape as a designated one: a single unbroken green line.
- **The designated ring was darker than the suggested one.** On being designated, a tree swapped its bright green ring for a thin
  dark green one (`#3f9b54`) that is nearly lost on dark crowns.

Fix: the last suggestions stay on the map until the new ones arrive, and the two rings now differ in shape. If the owner still sees
a ring go, a note of what was clicked just before would help, because that would be a different fault.

| | Before | Now |
|---|---|---|
| Suggested | one unbroken green line | one **dashed** green line, no letter |
| Designated | one unbroken dark green line | **double** bright green line and a white **H** |

![Suggested, then designated](screenshots/rings-1920.jpg)

The Map Key, the Overlays switch and the Habitat card describe the same two rings.

![Map Key at 1280x720](screenshots/map-key-1280.jpg)

### 2. "Show me how" did not close

`onShowMeHow` in `runner.js` could only open. A second click now folds it, on every card. Closing changes nothing else: same
panel, lens, rack, tree and highlight.

### 3. The second half asked for 2D even with the desktop app

After any cancelled, expired or failed walk, `walk.js` marks 3D as unavailable for the rest of the session. The tutorial read that
as "no 3D", so one cancelled opening walk was enough. It now asks only whether the desktop app is there. `walk.js` is unchanged.

## What happens after each second-half walk

| The walk | The card |
|---|---|
| Returned with marks in the second half | Goes on to the scan from above |
| Returned, with no second-half mark added since the card opened | Opens the second half on the map. 3D can still be used |
| Returned with no changes, after marks were added there on the map | Goes on to the scan. Marks from the map count too |
| Stopped responding after marking there | Opens the second half on the map |
| Cancelled, or never opened, with nothing marked | Keeps asking for the walk, and offers the map |

![After a cancelled walk](screenshots/second-half-after-cancel-1920.jpg)

## Choices worth knowing

- **One mark is enough to move on.** A returned walk with a single mark in the second half completes the card. The next two cards
  still let the player add more. This follows "advances smoothly"; it asks for no number.
- **The Rack 2 walk is a new card after Execute**, and Continue always works on it. Stage 1 now has 17 steps instead of 15.
- **Rack 2's Habitat Tree still comes before Extend**, as before.
- **Older saves:** one on the old Step 4 opens on the figures card and then gets the check. Anything further on skips the new cards.
- The H uses the same small drawn badge as the Crop Tree's C. No mesh, texture file or tree geometry changed.

![The Rack 2 walk](screenshots/rack2-walk-1920.jpg)

## Checks

Browser runs use a real headless Chromium with real clicks.

### Run on the repaired commit, `28dd2049331da708cd7cfedc1b2a5fb346976387`

| Check | Result |
|---|---|
| `dotnet build` of `SitkaP1.Ui.csproj`, Release, SDK 8.0.133 | 0 warnings, 0 errors |
| `module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag |
| Unit test files (`tests/**/*.test.mjs` and `test-mg-units.mjs`) | 52 of 52 pass. No failures; the tests already switched off for the hidden Stand Inspection stay skipped |
| `reshuffle.test.mjs` | 33 of 33 |
| New driver, `acts`, 1920x1080 and 1280x720 | 47 of 47, 47 of 47 |
| New driver, `browser` (no desktop app), both sizes | 20 of 20, 20 of 20 |
| Older pacing driver, `many`, 1280x720 (its count line changed) | 61 of 61 |
| Files changed outside the allowed list, `git diff --check`, privacy scan | none, clean, clean |
| `.p0ref/SitkaLab.Core.dll` | unchanged, `9a99f781…1934b3` |

### Run before the repair, on `5e34dcb8`, and not repeated

The repair changes wording only, plus one new driver check.

| Check | Result |
|---|---|
| `cancelled` (every walk cancelled once), both sizes | 22 of 22, 22 of 22 |
| `rings` (every rendered frame), both sizes | 19 of 19, 19 of 19 |
| `fewer` (one Crop Tree and rival came back), both sizes | 12 of 12, 12 of 12 |
| `base` checks on this branch, 1280x720 | 31 of 31 |

Older browser drivers, brought up to date and run at 1280x720:

| Driver | Result |
|---|---|
| walk-rack flow-a (browser, then bridge) | 2 of 2 routes |
| walk-rack walk | pass |
| walk-rack walk-focus | 9 of 9 focus checks each time, but **2 of 4 runs failed** on a console error (HTTP 409); see below |
| tutorial loader (trackb), also at 1920x1080 | 2 of 2 routes, 2 of 2 |
| playtest-r3 | 43 of 43 |
| map welcome | 70 of 70 |
| save continuity | 87 of 87 |
| final behaviour | 56 of 56 |
| pacing: few, old, many, empty, dropped | 63, 35, 61, 66, 51: all pass |
| extend-compare: guided, unticked | 20, 26: all pass |

**walk-focus is unreliable, and was before.** Its last step starts Scenario 2 while the page is still reading competitors, so the
server refuses one overtaken read (HTTP 409). The untouched base fails in the same way, and a trace there shows the cause: the
test's own wait (`networkidle`) can return at once. Over the whole job it failed in 2 of 13 runs on the base and 5 of 15 here; run
side by side at the end, 1 of 3 on each. The page makes the same 28 reads on both. I left the driver alone.

### Each new check fails when its subject is broken

- The same driver, run on the version before this change (`base`, 1280x720): **15 passed, 16 failed**. The failures are the reported
  faults: Show me how not folding, no split, no dashed ring, suggested rings blinking after marks, finish button not at the bottom,
  old first-half text and Map Key, no icon guide, and the 2D wording after a cancelled opening walk.
- "The designated ring is on every frame" passes on the old version, as cause 1 says it should. To prove the check works, the
  driver can serve a page whose designated ring is drawn only while its tree is selected (`CCF_BREAK=ring`). It then fails.

### Older tests changed, because the owner changed what they pinned

| Test | Why |
|---|---|
| encyclopedia, map-welcome, stage1-polish, wave3, wave4, 50-year stages, chapter2 | Step order (17 steps) and the new Step 4, Habitat and first-half wording |
| pacing | The same, and the finish button is now last on its card. A cancelled walk no longer opens the second half |
| playtest-r3, flow-a unit, time-safety-shortcuts | Check my marks on its own card; "Pick 1 or 2 rivals to fell" |
| wave2-stand-inspection, demo1-builder | Dashed suggested ring, double designated ring, new Map Key colours |
| 50-year stages, pacing driver (repair 1) | The new count line, "You can pick one or two for each" |
| mark-wording | Pins the lesson file to its new commit, in a commit of its own |
| Browser drivers: opening-flow, flow-a, pacing, playtest-r3, map-welcome, final-behaviour, save-continuity, extend-compare, trackb | Walk through the new cards; a returned walk goes straight on |

## Not tested, and known limits

- **Real Unity, Windows and the packaged app.** The real 3D walk must supply the Act 1 marks (1 guided and 2 assisted Crop Trees).
  That is the 3D side's job. This side was tested with exactly those marks sent over the bridge.
- **The branch `feat/multi-2d-scenario2-ui-and-open-access-20261225`** edits some of the same files and was not combined here.
- **The first-half summary counts by position.** On the walk card, "3 Crop Trees · 2 rivals to fell" can show fewer rivals than the
  player marked, when a rival stands just past the middle of the rack. Nothing is lost. This was so before; left alone.
- **Older drivers that were already out of date** ("Step 4 of 13" and similar) were not repaired or run.
- The opening briefing still names one rival (R1-93). That text is in `multi.html`, outside this job.
- Screen readers were not used. `aria-expanded` was checked.

## Owner playtest

1. Start Scenario 1 and do the opening 3D walk: mark the guided trees, then come back.
2. Go through the first cards. Choose **Check my marks**: every mark you made should be named and pinned.
3. On **Choose Crop Trees across the first half of Rack 1**, look at the Habitat Tree. It should have a double green ring and an H.
   Click around, change overlays and mark a tree or two. The ring should stay, and dashed suggestions should not blink.
4. Click **Show me how** twice. It should open and close.
5. Choose **I've finished the first half**, at the bottom of the card. Choose **Walk This Rack in 3D**, then cancel. The card should
   ask again. Walk it for real this time, mark a tree and a rival in the unmarked half, and return.
6. You should land on **Scan Rack 1 from overhead**, without another question about the second half.
7. Go on through the Work Plan, R2-13, Extend, Approve and Execute.
8. On **Walk Rack 2**, choose **Show me R2-13**, then **Walk This Rack in 3D**. Look for the forked trunk.
