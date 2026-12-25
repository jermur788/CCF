# Stage 4 independent review of Repair 2

I reviewed `4e57087bf2d9c0abd49c29ecf7bae048bdf0da34` against the repair base `b5ca3a2e13635a710417acd56c0359464773110e`, and checked file limits against the feature base `7da86c9d760d6acf17bc748ecb466525d6cfd154`. R1 is fixed, the Lesson 1 sentence is now accurate, and B1 to B4 remain closed. No blocking findings.

## R1: fixed

- `modes/interactive.js` (`renderCellInspector`) reads only `cell.elevationM`. On terrain, a finite number is shown and anything else reads "Not available". Flat woodlands get no row. `terrainElevationAtM` is gone from `store.js` and nothing under `src/Ui/multi` still refers to it.
- No other route found. `state.cellDetail` is only ever the server's cell reply, a "missing" marker or null. The map's ground pick carries a height from the drawn surface, but Inspect Cell passes on only the rack and map position. The map sampler `map/view25d/terrain.js` is unchanged, as agreed.
- On screen, real mouse clicks opened the cell at X 6.25 m, Z 78.75 m, where the last review saw 10.3 m. It now reads "Not available", with Dry free-draining, 27% slope, +68% exposure, 102° aspect and light 0.014 still shown. Four other clicked cells across all three racks behaved the same way.
- I also passed all 768 cell centres (2.5 m steps) through the live panel function. 768/768 read "Not available" and kept the slope reading.
- The live cell reply has no `elevationM` field.

## Lesson 1 wording: accurate

The contour step now says Inspect Cell reads "slope, exposure, moisture and simulated light". All four appear in the panel, and the step no longer promises an elevation. Its "Show me how" text asks only for slope, exposure and moisture. The other elevation mentions in the Scenario 2 lessons point to the Rack panel or Tree panel, which show server values. Review `56de0c316` did not name a faulty sentence, so I judged the sentence the coordinator identified.

## B1 to B4: still closed

- The repair does not touch `api.js`, `main.js`, `tutorial/checks.js` or any panel file. Its one lesson edit is the sentence above.
- **B1:** Lesson 3 still requires an approved Fell. The browser walk completed Approve, Execute, Advance Year and History.
- **B2:** R1-54 showed 4.8 m (server 4.763) and R1-46 showed 3.9 m (server 3.901).
- **B3:** T4-05 passes (one request after a failure, recovery, late replies ignored).
- **B4:** in a scratch copy I replaced each of the four Lesson 3 action checks, one at a time, with the starter check. T3-02 failed 4/4 times, each at the matching case.

## Does the regression test catch R1?

Yes. These runs used a scratch copy, with no tracked file edited.

| Change | Result |
| --- | --- |
| None | 14/14 pass |
| Old calculation restored (`interactive.js` and `store.js` from the repair base) | 12/14. T4-04 fails with `8.6 m`, and T4-02 also fails |
| Any non-null value accepted | 13/14, T4-04 fails |
| Finite check replaced by a truthiness check | 13/14, T4-04 fails |
| Row shown on flat woodland | 13/14, T4-04 fails |

## Checks on this exact commit

| Check | Result |
| --- | --- |
| Release build, SDK 8.0.133, `-m:1` | 0 warnings, 0 errors |
| Module graph | PASS, 55 modules, 1 module script tag |
| `stage4-scenario2-ui.test.mjs` | 14 passed, 0 failed |
| `live-contract.test.mjs` | 4 passed, 0 failed |
| `chapter3.test.mjs` | 19 groups passed |
| `stages.test.mjs` | 25 groups passed |
| `unlock-parity.test.mjs` | 21 passed, 0 failed |
| `scenario2-picker.test.mjs` | 13 passed, 0 failed |
| `demo1-builder.test.mjs` | 47 passed, 0 failed |
| Repair 2 browser script, 1920×1080 | 11 passed, 0 failed |
| Copy of `smoke-browser.mjs`, 1920×1080 and 1280×720 | 24 passed, 0 failed |

The test counts match the builder's claims. The browser checks used the real Release server on a free port, temporary data folders and headless Chromium with graphics hardware. They found no console, page, content security or HTTP errors. On a fresh profile the opening menu had Scenario 2 and the Woodland Builder unlocked, and the Builder opened. A flat Scenario 1 cell showed no elevation or hillside rows.

- **File limits:** 31 changed paths since the feature base, none in a forbidden area.
- **Privacy:** no personal name, account handle or absolute personal path in any added line or commit message.
- **Hygiene:** `git diff --check` is clean and the commit trailer is present. `.p0ref/SitkaLab.Core.dll` still has SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The worktree was clean after testing.

## Notes (not blocking)

- **N1, minor:** every hillside cell currently reads "Not available", because the server sends no cell height. That is the agreed behaviour. A real number needs a server field in a later change. To see it, inspect any Scenario 2 cell.
- **N2, minor, test tooling only:** `smoke-browser.mjs` does not wait for the "Preparing the woodland" loading screen. With slow software graphics, my own script, built on the same helpers, clicked Learn behind that screen and timed out. Both scripts passed with graphics hardware and an added wait for the screen to clear. To repeat, use `CCF_ANGLE=swiftshader` and open Learn straight after launching Scenario 2.

## Not tested

- Windows, Edge, Unity, and loading older player saves.
- The full project test suites, and a live repeat of the B3 blocked-request test (covered here by T4-05 only).
- A live server reply that contains a cell height, since none exists. Finite and zero values are covered by T4-04.
- The unmodified smoke script. The copy I ran had the added wait and Linux browser flags.

INTEGRATION DECISION: APPROVED
