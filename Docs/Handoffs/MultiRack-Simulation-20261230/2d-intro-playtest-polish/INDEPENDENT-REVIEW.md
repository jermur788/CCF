# Independent review: opening screen and Stand Map polish

- Reviewed commit: `bff4e1e675126b27be061c9c87d0989908791624`
- Base: `3b33fa252f135c2c485c5dc3d182d0365821b9de`
- Reviewer: fresh session, did not write the change. All results below are the reviewer's own runs.

## Items

| Item | Status | Evidence |
|---|---|---|
| 1. Opening quote | VERIFIED (with screenshot) | `screenshots/01-*` at both sizes, plus fresh title captures at both sizes and the real loading screen at 1280 × 720. Three separate bare-text placements. The live code is Option 1 (`top:3.4cqw`). The two documented `top` values work on the title and loading screens at both sizes, with no clipping or overlap. |
| 2. Felling marks | VERIFIED (with screenshot) | `screenshots/02-*`, plus fresh captures at both sizes and a pixel comparison with the base. All four marks remain, as slanted bands inside the trunks. Paint width fell from 17–22 px to 9–13 px in the 2560 px painting. Exactly 3,606 pixels changed, all inside four 34 × 30 areas, and 0 outside. No patch shows at normal size. |
| 3. Tutorial card | VERIFIED (with screenshot) | `screenshots/03-*`, plus fresh captures. Both counter lines and their zero forms are gone from the code and the screen. Stage 1, the Work Plan and entry to Stage 2 still advance. |
| 4. Space | VERIFIED (with screenshot) | `screenshots/04-*`, plus fresh captures. One press adds both ticked rivals by checkbox, overhead badge, angled map and number keys. The base fails three of those four routes, and the new test catches it. |
| 5. Stand Map darkness | VERIFIED (with screenshot) | `screenshots/05-*`. Re-measured on the hardware renderer. Values match the handoff. No setting, default or rendering code changed. |

## Confirmations

- Dark box removed: YES, on the title and loading screens. Nothing replaces it. The existing letter shadow stays.
- Both counter lines removed: YES, including the zero forms.
- Scenario 1 prose untouched: YES. The text diff removes only `openingObjectives` and `halfCounts`. No lesson file changed.
- Scope: YES. Only `src/Ui/multi/**`, `tests/**` and this handoff folder changed. No Core, Assets, Packages or ProjectSettings edits.
- Edited old tests: not weakened. They now check that the counters are absent and read the real mark counts. The art checks use the new hash, size and version.

## Checks

| Check | Result |
|---|---|
| Release build | 0 warnings, 0 errors |
| Module graph | PASS, 63 modules |
| Tutorial pacing / stages | 27 of 27 / 12 of 12 |
| Intro contract / intro browser | 145 of 145 / 210 of 210 |
| Time safety shortcuts | 56 of 56 |
| Walk flow, walk and playtest R3 unit tests | 11, 2 and 10, all passed |
| New browser routes, this commit | 7 of 7: intro, space, keyboard, tag, canvas, number, light |
| New Space routes, base | canvas passed; space, tag and number failed because nothing was added |
| New keyboard guard route, base | passed, as expected |
| Playtest overhaul at 1280 | 75 of 75 |
| `walk-rack/drive-flow-a.mjs` at 1280 | 0 passed, 1 failed at line 256 (`HighFork`), identical on the base |
| `git diff --check` | clean |
| Reference DLL SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, as required |
| Protected ports and processes | ports not used; no reviewer processes left |

The `HighFork` failure is a tree-form expectation that this change does not touch.

### Extra Space probes, this commit against the base

- A second tick-and-Space cycle works. An extra Space with nothing ticked does nothing.
- A cancelled click leaves nothing ticked and no stale focus jump. Space on a keyboard-focused checkbox still ticks and unticks it, and focus stays there.
- Unticking one of two rivals keeps the other ticked. Typing a space in the fell note or the tree finder adds nothing.
- With an approved plan, a click or number tick returns the plan to draft, keeps its orders, and the first Space adds the new rival. The base fails this after a number tick.
- The new test also confirms no camera movement, no double add on a held key, and normal Space behaviour in a dialog and on a button reached with F6 and Tab.

### Brightness, mean relative luminance

| Build | Size | Clean | 75% | 100% | 120% |
|---|---|---:|---:|---:|---:|
| This commit | 1080p | .05754 | .03246 | .05754 | .08367 |
| This commit | 720p | not run | .02542 | .04449 | .06426 |
| Base | 1080p | .05754 | .03246 | .05754 | .08367 |
| Last playtest build | 1080p | .04682 | .02669 | .04682 | .06771 |

Measured: the last playtest build is 18.6% darker than this commit at 100%, and the slider works in the right direction. The interface source between those builds differs only in Sitka tree-form assets and geometry. Inferred: the new tree forms explain the difference. Unknown: the physical screen and the owner's browser. The handoff keeps these separate, so making no change is justified.

## Findings

No blocking findings.

## Notes, not blocking

1. In Option 1, the first few words of the quote cross pale sky and are harder to read. Options 2 and 3 sit on darker trees. The owner chooses.
2. The felling marks are small at 1280 × 720, but visible. At about 10× zoom, faint vertical streaks show beside the trunks.
3. The painted water reflections of the old marks are unchanged and still look slightly blocky.
4. The current painting has no mark above step 3. All four existing marks were replaced, as the coordinator directed.
5. By code reading, a number tick made while a button has keyboard focus moves focus to the map. This is what makes the next Space work.

## Not tested

- The full 2D gate, selftest, Core.Tests, Phase1.Save.Tests and Unity (skipped as directed).
- The `s1-paintings` driver. Its edit was read, and the page 2 hash was checked separately.
- Software-renderer brightness, a physical display, Windows, and a real desktop walk. The walk loading screen was checked through the test's simulated state.
- Later steps of `drive-flow-a.mjs`, which stop at the existing failure.

INTEGRATION DECISION: APPROVED
