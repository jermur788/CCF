# Review of repair 1: Scenario 1 owner copy, 2D Stand Map

- Candidate: `e18abcffc67576836ad0af1863da6f3d76885631` (first version `a62c5721106fc85196c09693d171af4b3d36bcb3`)
- Base: `75029daf285e7097cce0d6ee9ee969e3035092bb`
- Prior review: `25a0df1f979e85793368f892964e8ed519259e9c`
- Reviewer: fresh, independent session (anthropic/claude-opus-5.6/medium)

## Verdict: APPROVED

No blocking finding. F1 and F2 are closed. F3 is closed for the case reported. Two minor findings remain.

Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## Prior findings, measured

| Finding | Result |
|---|---|
| F1 returned-marks message expired behind the card | Closed. Card left up 6 s at 1024x768, 1280x720 and 1920x1080: no toast and no live text. After Continue the toast appears within 20 ms, the live text 60 ms later, and it stays about 3.9 s. "No draft marks came back." behaves the same after 4.5 s |
| F2 held key pressed the next button | Closed. Held Enter and Space (8 repeats) produce one click, on Continue, when released. Held Escape closes the card and triggers nothing else. No tree is selected |
| F3 second greeting after cancel, reload, walk | Closed. No card, and the returned-marks toast shows normally |

## Findings

### R1. Minor, not blocking: a key pressed before the card opens dismisses it on release

`src/Ui/multi/tutorial/runner.js:1558`. The key-up handler does not check that the key went down on Continue. Press Enter
under the loading screen, let the card open, then release: the card closes without being read. On `a62c57211` the same single
press leaves the card up, so this is new in the repair. The window is short and the result is one missed greeting. Lesson
progress and the returned-marks message are unaffected. Fix if the file is touched again: act on key-up only after a
key-down without `repeat` on the same button.

### R2. Minor, not blocking: loading a save can still give a second greeting

`src/Ui/multi/tutorial/runner.js:1535` and `:1540`. The flag holds the session number, and loading a save makes a new one.
Cancel the opening walk (the `look-around` card greets), save, load, then walk and return: the welcome card greets again.
Reading the code, closing and reopening the app also clears the flag. This is a narrower relative of F3, and harmless.

### N1. Note: one error message changed

`src/Ui/multi/walk.js:327`. If the woodland cannot be read after a guided walk, the notice now stays "Walk ended. Re-read the
woodland to check the current Work Plan." On the base, a "Try Walk This Rack in 3D again" message replaced it at once. The
new one is the more useful, because the walk button is disabled until the re-read. The focus driver now checks it.

### N2. The overlap at 1024x768 is not new

The toast covers the lesson card's right edge by 58 x 60 px at 1024x768. The base has the same toast box and the same
overlap. There is none at the two larger sizes.

## The repair as new code

- **Other messages:** the order in `finish()` is sound. Cancelled, failed-read and ordinary returns keep their own message.
- **While the card is up:** re-reading the woodland keeps the receipt for later. An error stays visible after Continue and is
  not replaced by the older receipt. The Work Plan still lists the returned changes in that case.
- **Re-render and navigation:** the card sits outside the re-rendered lesson. Reloading with it up drops the card and the
  receipt; the saved lesson step continues.
- **Focus:** Continue, then "Find R1-99" or the lesson header. Focus moves before the live text changes.
- **Other input:** mouse and script-generated clicks (as screen readers send) close it. Pressing Enter, tabbing away and
  releasing leaves it open. Tab then returns to Continue.
- **Flag:** blocked `sessionStorage` falls back to memory. Restart after a map greeting shows the card again, as a new visit.
  Two tabs keep separate flags (code reading only).

## Were any tests weakened?

No. `playtest-r3` now waits 4.2 s under the card before reading the toast, which closes the gap named in F1.
`drive-walk-focus` adds held keys and the F3 reload case. Nothing was removed.

With these two drivers run against `a62c57211`:

- `playtest-r3` fails "no toast or live text under the welcome" and then finds no toast after Continue.
- `drive-walk-focus` fails "Enter lesson clicks 4" and "no second welcome after cancel, reload and retry".

## Checks run

| Check | Result |
|---|---|
| Release build, solution and UI project | 0 warnings, 0 errors |
| `build/2d-gate/module-graph.mjs` | PASS, 63 modules |
| UnityBridge tests, all four parts | PASS, including 850 and 1802 live-marking checks |
| Unit tests, 41 files (tutorial, walk, Scenario 1, wave, Stand Map, shared) | 0 outstanding failures, 1 skipped. See the note below |
| `drive-map-welcome` 1280x720: bridge, browser, refuse | 16, 35, 32 pass, 0 fail |
| `drive-walk-focus` 1280 and 1920 | 10 and 10 pass, 0 fail |
| `playtest-r3` (1280x720 and 1920x1080), run twice | 84 of 84 each time |
| `drive-flow-a` 1280 | 2 pass, 0 fail |
| `drive-reshuffle` 1280: fewer, cancelled | 44 and 40 pass, 0 fail |
| Compass drive: guided, lessons, planting | 8, 70, 24 layouts PASS |
| `s1-final-behaviour` 1280 | 1 fail ("the second half waits for the walk"); same results on base |
| `s1-save-continuity` 1280 | stops waiting for "16 orders" on Approve; same point on base |

Unit note: the first run, started before the UI server was built, gave 244 pass, 4 fail, 2 cancelled and 1 skipped of 251.
The failures were three files that start that server. Run again after the build, all three pass.

Own probe: no page errors except the deliberate failed read.

## Scope

The lesson change is only the `crop` Why line. No change to `src/Core/**`, Assets, Packages or ProjectSettings. No personal
names, handles or host paths in the diff.

## Not tested

Real Unity player, real desktop app, Windows, a real screen reader, two live tabs, reduced motion with the delayed toast,
planting orders on a first return, and `intro-scen1-order` (stale on the base in the prior review).
