# Independent review: 2D reliability, upload safety and test housekeeping

Commit reviewed: `912cfac27f39720d1523788bcf37ad8ff82eae4e` (code tip `ad598da6d`), base `418ce94c895d55fa31b972461d2f5b3b8fda3c80`.
Reviewer: Claude Opus 5.6, read-only. Mutations and probes ran in a scratch copy outside the repo.

## Result
No blocking findings. Five notes.

## Findings

### NOTE 1: Compare stays open when the plan is executed
- Steps: Stage 1, thinning-execute card, open Work Plan, press "Compare with proposed", Approve, Execute.
- Result: the comparison is still open on the "Advance" card. It closes when the year advances (Year 4 opens the Results pane), so it is closed at Year 4 and when Stage 2 starts.
- Both rack halves close it at once, which is the main request. I read "rack half / phase transition" as the end of a half and the move to the next stage. If the owner also meant Execute, that is a small addition.

### NOTE 2: Tab right after H (Habitat mark) is not queued
- By code reading (`main.js`, `stepTabCycle` and `onCropRequest`), only Crop marks set `pendingCropSave`. Tab during a Habitat save still returns on `state.busy`. The packet asked only for C. Undo with Z has the same gap.

### NOTE 3: only the first header problem is now shown
- Steps: upload a CSV whose header has both a duplicate and an unnamed or missing column.
- Result: base listed every header problem; the new code returns `issues[0]`, so the player fixes them one at a time. Some refused drone CSVs with a bad header are also labelled as a generic tree list. The files are refused either way.

### NOTE 4: 512-column limit
- A CSV with more than 512 columns was previously readable and is now refused with a clear message. I know of no realistic tree survey that wide.

### NOTE 5: final-behaviour no longer drives older saves through the browser
- The B2 to B5 and C2 older-save cases were removed from the driver and the handoff does not say so. The migration rules remain covered by unit tests (`history-progress`, `continuity`, `map-welcome`, `playtest-r3` unit: 50/50 passed). Pacing's `old` variant still resumes an old save in the browser, but I did not run it.

## Assessment by item
- **A. Correct.** Presses wait on the same save and candidate read, then step in order. The save reference is released in `finally`. A lock, rack change or new session drops the wait. In the real page, C Tab Tab, C C Tab, and C Shift+Tab Tab each left the mark saved, the page not busy or locked, and the selection where the refreshed list predicts. The new unit test j8 fails on base source (82 passed, 1 failed). The browser check also fails on a base-source build.
- **B. Correct for both halves.** Edits within a half leave Compare open. With the dismissal disabled, the pacing driver fails on "first half closes comparison".
- **C. Correct.** Only `encyclopedia/topics.js` changed. The Basal Area page was also moved to four years, which matches the course. The 5-7 m and 10-12 m wording agrees with the tutorial lessons. No links changed.
- **D. Bounded, and valid results are unchanged.** 20,000 generated small CSV/TSV files were compared between base and new. All 4,190 accepted files gave identical serialized results, and no file changed between accepted and refused. ZIP and GeoJSON parsing code is untouched. Edits to the drone reader and upload service are guard and header plumbing only.
- **E. Real coverage.** The drivers assert the current flow on real state: marks, saved progress, rings and reload.

### Degenerate 15 MiB files (all refused, single run each)
| Shape | Time | Allocated |
| --- | ---: | ---: |
| One line, no commas | 986 ms (first case, includes start-up) | 242 MB |
| Tabs only | 115 ms | 61 MB |
| Unclosed quote | 264 ms | 91 MB |
| Many quoted fields | 102 ms | 61 MB |
| Newlines only / CR only | 135 / 121 ms | 61 MB |
| Many short lines | 163 ms | 92 MB |
| Comma lines | 81 ms | 61 MB |
| Doubled quotes | 184 ms | 76 MB |
| Valid header then commas | 163 ms | 91 MB |
| Valid header then one giant field | 295 ms | 151 MB |
| Valid header, too many rows | 145 ms | 94 MB |
| Unclosed quote in a row | 276 ms | 121 MB |
| 512 columns, empty cells | 442 ms | 170 MB |

## Hard constraints: all pass
- Tutorial diff empty. No changes to Phase1, Assets, Packages, ProjectSettings or wwwroot. All 16 changed files are in permitted paths.
- `.p0ref/SitkaLab.Core.dll` is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- `origin/main` is `bdeb6a324acaf4129c10fb0846faac8b64974360`.
- No owner name or absolute host path in the diff. All nine commits carry `Executed-By:`. `git diff --check` is clean.
- The worktree is clean and still at the reviewed commit.

## What I ran (headless Chromium, private Xvnc :93, 1280x720)
| Check | Result |
| --- | --- |
| Pacing `few`, with extra rapid-key and Compare probes added | 31 passed, 0 failed (two runs) |
| Final behaviour | 44 passed, 0 failed |
| Playtest R3 | 41/41 |
| Map entry, browser route | 28 passed, 0 failed |
| Pacing on base source | fails at C then Tab, as it should |
| Pacing with Compare dismissal disabled | fails, as it should |
| Map entry `--mutant=broken` / `--mutant=twice` | 1 / 2 failures, as it should |
| New candidate-cycling, extend-compare and encyclopedia tests on base source | each fails, as it should |

Not run by me: 1920x1080, the map-entry bridge and refused-Restart routes, the other pacing variants, the desktop shell, and the checks the coordinator already reran.

APPROVED
