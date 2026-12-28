# Independent review 2: repair of the Scenario 1 copy editor

- Reviewed commit `8fa01f983a417d5ef1a61fc83311d3d018972384` (code `17603234fa692583b3ae6c9f4db850e58827566a`). Repair diff from `e136cfcf6508897df9e124dbc1193ac4e8d54b86`, base `434bb481927252000204140646f8a776e2180818`, walk source `9684229f3fa28fe57c9344b7428c74ff79095c20`.
- HEAD was correct, and the checkout was clean before and after. All experiments ran on temporary copies, now removed.

## Summary

All six earlier findings are fixed. I found no blocking problem and nothing the repair broke. There are three new notes, all optional.

## Status of the six earlier findings

| # | Finding | Status |
|---|---|---|
| 1 | Three walk-opening instructions missing, coverage check blind to map text, no 1-120 limit | **Fixed.** They are cards 1, 22 and 32, each directly before its walk. Removed map strings now fail the check. Bad values are blocked in the page and by `apply.mjs`. |
| 2 | Rack 1 refusal and shaded-half labels missing | **Fixed.** Included as versions of the relevant cards. |
| 3 | "Too long" on unedited text | **Fixed.** No alarm in 2,401 unedited views per size. Long text raised the alarm in every one of those views. |
| 4 | Single line break previewed differently from the map | **Fixed.** Single breaks join; a blank line starts a paragraph. |
| 5 | Two tabs could overwrite each other | **Fixed.** The older tab warns, stops saving and can still export. |
| 6 | Walk field labels untested | **Fixed for the main copy of each walk card.** Other versions are still unchecked, see note 2. |

## What I ran

| Check | Result |
|---|---|
| My own browser script, 1280x720 and 1920x1080 | 59/59 at each size |
| `browser.mjs`, run once in a temporary copy | Pass at both sizes |
| `coverage.mjs` and `roundtrip.mjs`, unmodified | Pass |
| 25 mutations and source changes (below) | 21 caught, 4 passed (notes 2 and 3) |
| Page export applied to temporary copies of both sources | Pass. The dry run wrote nothing. The write changed only the 8 edited strings, in 4 files. A second application was refused. |
| 12 hand-altered bundles (empty, 121 characters, line break, U+0085, for each instruction) | All refused, nothing written |
| Edited `main.js` and `walk.js` syntax, edited lesson imported | Pass, awkward text exact |

**Instructions.** For each of the three I tried empty, 121 characters, a line break, a tab, U+0085 and 61 emoji (122 units). All disabled export, and a bad draft stayed blocked after a reload. Exactly 120 characters was accepted.

**Tabs.** I used two real tabs in one profile, with edits in both, reloads, Reset card, Reset all and eight simultaneous edits. Nothing was lost without a warning. In a single tab, typing, reload, Reset card and Reset all all worked, with no false warning.

**Mutations caught.**
- Removed: approved-plan text, "Returned from 3D walk", a shaded-half label and "Show the first one".
- Changed labels: four walk-card swaps and a map Body/Why swap.
- Limits and order: a removed limit flag, a limit of 121 and a wrong opening instruction.
- New strings in the working copies of `walk.js`, `checks.js` and `main.js`.
- New strings in a moved snapshot of `runner.js`, `walk.js` and `main.js` before the recorded hash is refreshed. Ordinary quoted strings in `runner.js` and `walk.js` are still caught after refreshing it.

On my first browser run one check failed because my test text dropped a required placeholder. The page was right to block it. I corrected the script and reran it at both sizes.

**Screenshots.** The new cards, error message, conflict banner and Changed list are clear and readable, with no overlap.

**Files, privacy and trailers.** Every changed file is inside the permitted folders. I found no host paths or personal names in the added lines. All seven commits carry an Executed-By trailer. The repair touches nothing under `Tools/MultiRackSitkaP1Lab`, so the quote change is exactly as first reviewed.

## New findings

### 1. NOTE: a walk instruction made only of spaces is accepted

Type three spaces into card 1: export stays enabled. The game's bridge also accepts it, so the walk still opens, but the dialog would show a blank line. Rejecting blank text would cover it.

### 2. NOTE: the coverage check does not look at each card's other versions

- Removing "Walk has opened" from the opening cards in `catalog.mjs` passes, because the same string is still used on other cards.
- Swapping Body and Prompt in the "No suggestion" version of `walk-inspect` in `walk.mjs` passes, because only main copy labels are checked.

No string can disappear from the editor this way, and an edit still goes to the right source text.

### 3. NOTE: after a deliberate hash refresh, some new map strings are not itemised

The recorded file hashes catch every source change first. If someone moves the snapshot and refreshes the hash without reviewing, a new backtick string in `runner.js` passes, as does any new string in the broadly excluded parts of `main.js`. The README already requires a review before refreshing.

## Not tested

- Unity, real 3D wrapping, the live walk dialog and a full playthrough.
- The game's C# build with edited text.
- `quote-contrast.mjs`, because the quote files are unchanged since the first review.
- The Release build, module graph, `generate.mjs --check` and `.p0ref` hash, which the coordinator had already run.
- Browsers other than Chromium.

APPROVED
