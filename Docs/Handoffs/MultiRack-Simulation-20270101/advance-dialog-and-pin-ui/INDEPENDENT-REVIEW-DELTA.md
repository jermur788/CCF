# Independent review: Clear pin colour and two Scenario 1 map cards

- Commit reviewed: `0cbd6df70dc9fba37645debbd96ba9e6b4ec4f9d`
- Delta from the approved commit: `255a9d34466252ffc792f5a1fc9dff940cec26c2` (one commit, 9 files)
- Integration base: `6c739f8ac7bdc38f7e378686fa7100d64cabdffe`
- Screenshots are in `~/ccf-scratch/pin-ui-20270101-evidence/`. This reviewer's own are in its `review/` folder.

## Sign-off

| Requirement | Result | Evidence |
|---|---|---|
| Only `look-around` and `follow-up` changed | VERIFIED | Both versions of `curriculum.js`, `runner.js`, `checks.js` and all five lesson files were loaded and every exported field compared. The only differences are `overhead.how` on those two cards. `runner.js` is unchanged. |
| The new wording is true | VERIFIED | In the browser, clicking a crown with no tool on opened R1-82 in the Tree panel. With Inspect Cell on, one Esc switched the tool off. `delta-look-around-1280x720.png`, `delta-follow-up-1280x720.png`: no clipping. |
| Clear pin is gold, then cream on hover and focus | VERIFIED | Computed colours: normal `#f2d472`, hover and focus `#fffef3`. `cell-pinned-clear-gold-1280x720.png`, `review/delta-review-clear-pin-normal-1280x720.png`, `-hover-`, `-focus-`. It matches the gold pin on the map and reads clearly. |
| Crisp contrast | VERIFIED | Own measurement against the lightest pixel behind the label: normal 10.88:1, hover 11.42:1, focus 15.62:1. The blue focus outline is still visible. |
| No cyan `#6ff0ff` left in the 2D page | VERIFIED | No match in `src/Ui`, in hex or as decimal RGB. |
| Tests stay exact | VERIFIED | `mark-wording.test.mjs` compares the whole Scenario 1 lesson file. It passes as committed. It failed when one word was changed on another card (`rack1-check`), and when the new `follow-up` text was altered. Both trial edits were reverted. |
| Scope and protected paths | VERIFIED | Only `multi.css`, `01-reading-releasing.js`, six test files and the README changed. |
| Trailers and privacy | VERIFIED | `Executed-By` is on every commit from the base. No names, handles or absolute host paths were added. |
| Build and short browser run | VERIFIED | Release build on SDK 8.0.133: 0 warnings, 0 errors. Headless run passed with no console or page errors. Clear pin still removes the pin. |

Nothing is MISSING.

## Findings

Blocking: none.

Notes, all older than this delta and outside the owner's exception:

1. The Inspect Cell hint on the map still says "Esc returns to Select Tree". Similar wording remains in the Plant and Spot Clear hints, three close-button tooltips, the encyclopedia and some later lesson text. It names a button players no longer have. Worth a separate wording pass if the owner wants one.
2. The Clear pin button inside the Cell panel keeps its normal pale text. Only the map's Clear pin was cyan, so only that one changed.

## Unverified

- The full suites were not rerun. The implementer's logs for this commit were spot-checked and show passes: module graph 63, map-welcome 126, pin, layout and lenses.
- The `follow-up` card was checked from its screenshot and text. This reviewer did not replay Stage 1 to reach it.
- After Esc, the map was back in tree mode, but the click that followed landed on the tree already selected, so it does not separately prove a new selection.
- Contrast was measured at 1280 x 720 only. No Unity, physical screen or physical cursor check.

APPROVED
