# Review: Scenario 1 owner copy, 2D Stand Map

- Candidate: `a62c5721106fc85196c09693d171af4b3d36bcb3`
- Base: `75029daf285e7097cce0d6ee9ee969e3035092bb`
- Reviewer: fresh, independent session (anthropic/claude-opus-5.6/medium)

## Verdict: CHANGES REQUIRED

One blocking finding. The wording, the "once only" rules, focus and fit are correct.

Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## Findings

### F1. Blocking: the returned-marks message expires behind the welcome card

`src/Ui/multi/tutorial/runner.js:1575` (and `show()` in `welcomeToStandMap`), with `src/Ui/multi/walk.js:200-211` and `:311`.

The toast and the modal card both wait for the loading screen to come down, so they appear together. The toast's fade timer
keeps running under the card.

- With three marks returned, "3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled." sits under
  the card's 72% dark backdrop. Its measured text contrast is 2.1:1 at 1024x768.
- It is gone 3.5 to 3.8 s after it appears, at all three sizes. A player who leaves the card up for about 4 s, then presses
  Continue, finds no toast. The base shows it at full brightness for the same time with nothing over it.
- The same happens to "No draft marks came back."
- `#walk-toast-live` is outside the modal dialog, so it is inert while the card is open. Screen readers would be expected to
  miss it too. This is from reading the code, not from a screen-reader run.

`walk.js` already holds the toast behind the loading screen "so the player really sees it". The card undoes that.

Required: start the toast, its timer and its live text only after the welcome card closes. Keep the normal timing when no
card is shown.

The edited drivers hide this, because each presses Continue at once and only then reads the toast:
`tests/playtest-r3-20261223/drive.mjs:189`, `tests/s1-final-behaviour/drive-final-behaviour.mjs:319`,
`tests/s1-save-continuity/drive-save-continuity.mjs:379`, `tests/walk-rack/drive-flow-a.mjs:181`.
Add one check that leaves the card up for more than 4 s, then expects the toast readable after Continue.

### F2. Minor, not blocking: a held Enter also presses the next button

`src/Ui/multi/tutorial/runner.js:1539`. Continue closes on key-down and focus moves to "Find R1-99". Auto-repeat then
presses it: R1-99 was selected without the player choosing to. A single press is fine. The page guards this elsewhere.

### F3. Minor, not blocking: a second greeting in one narrow case

`src/Ui/multi/tutorial/runner.js:1272` and `:1575`. `mapWelcomeEntry` is kept in memory only. Cancel the opening walk (the
`look-around` card greets the player), reload, then walk and return: the welcome card greets them again. Without the reload
there is correctly no second welcome.

### N1. Note for the owner: the Encyclopedia link also leaves the `crop` card

`src/Ui/multi/tutorial/runner.js:1327-1334`. The link 'Read "Crop Trees" in the Encyclopedia' sits inside the Why control, so
removing the Why line removes the link. This follows from the approved change, but the owner may not have expected it.

## Were any tests weakened?

- The three unit edits are exact (`null`, one named replacement) and fail on the base.
- `drive-map-welcome.mjs` is stronger: exact text, focus, centring, fit, no Why control and no repeat.
- `drive-walk-focus.mjs` changes its expected focus as approved.
- The four toast drivers named in F1 lose the unattended-toast case. No other weakening found.

## Checks run

| Check | Result |
|---|---|
| Release build, solution and UI project | 0 warnings, 0 errors |
| `build/2d-gate/module-graph.mjs` | PASS, 63 modules |
| UnityBridge tests | PASS, 850 checks, plus 1802 live-marking checks |
| Unit tests (tutorial, walk, Scenario 1, wave, Stand Map and shared folders) | 232 of 233 pass, 0 fail, 1 not run; same on base |
| `drive-map-welcome` 1280x720: bridge, browser, refuse | 16, 35, 32 pass, 0 fail |
| `drive-map-welcome` bridge at 1024x768 and 1920x1080 | PASS |
| `drive-map-welcome --mutant=twice` | fails as intended |
| `drive-walk-focus` 1280 | 9 pass |
| `playtest-r3` drive | 82 of 82 |
| `drive-flow-a` 1280 | PASS |
| `drive-reshuffle` 1280: fewer, cancelled | PASS (cancelled 40 of 40) |
| Compass drive: guided, lessons, planting | 8, 70, 24 layouts PASS |
| `s1-final-behaviour` 1280 | 43 pass, 1 fail ("the second half waits for the walk"); identical on base |
| `s1-save-continuity` 1280 | stops waiting for "16 orders" on Approve; same point on base |
| `intro-scen1-order` | stale: many scenarios fail. Stopped part way. Only its `walk` scenario was compared, and it fails the same way on base |

New assertions on the base: `mark-wording`, `reshuffle` and `wave3` each fail 1 test. `drive-walk-focus` and
`drive-map-welcome` refuse fail at the missing card. `drive-map-welcome` browser fails "no empty Why control" twice.

## Own probe (real page, simulated desktop app)

- Return with and without marks: exact text, centred, fits at 1024x768, 1280x720 and 1920x1080 (with marks) and 1280x720 (without).
- Focus starts on Continue. Enter, Space and Esc each close it. Tab stays out of the page behind. C, O, F10 and ? do nothing behind it.
- Focus then goes to "Find R1-99", the lesson header, or the minimise button when the lesson is minimised.
- No second card after another walk, a reload with the card up, a reload afterwards, or a save and load.
- Restart shows it once more, as a new first visit. Resumed `look-around` shows it after the walk; resumed `crop` does not.
- Reload in the middle of the walk, then return: card shown, progress saved.
- Cancelled walk, and a failed woodland read on return: the notice stays visible and no card covers it.
- No desktop app: the `look-around` card is unchanged, no welcome card, and `crop` has no Why control.

## Scope

The lesson diff changes only the `crop` Why line. No change to `src/Core/**`, Assets, Packages or ProjectSettings.
No personal names, handles or host paths in the diff.

## Not tested

Real Unity player, real desktop app, Windows, a screen reader, a save file made by an older version, Scenario 2 and Free
Play walks (by code reading only: the card needs the Scenario 1 opening step), and 1920 runs of the drivers listed as 1280.
