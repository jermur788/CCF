# Independent review of the 2D test tidy

Reviewed `946e48d0f45318fc2ec6044ff628693c1b264395..cf4f04c4771c2ffcd8b71eefcb785ebd9c35571a` on 2026-12-27. The code at `942b43925` is unchanged at the reviewed tip. The last commit adds only the build handoff. The range changes tests and the handoff only. Paths below are relative to `Tools/MultiRackSitkaP1Lab` unless stated otherwise.

## Blocking B1 — The encyclopedia test rejects valid links in two live stages

`tests/encyclopedia/encyclopedia.test.mjs:125–130,189–192,262,349–352` and [the build handoff](BUILD-HANDOFF.md#left-red-a-product-fault), lines 25–31.

The product fault is real. At `src/Ui/multi/tutorial/runner.js:1172–1185` a reason still appears without a topic, but the button to read more is missing. The [approved card table](../s1-2d-playtest-fixes2/IMPLEMENTATION-AND-VERIFICATION.md#card-decisions) and lesson exports agree. Eight Scenario 1 explanations have neither a mapping nor a local topic.

| Stage | Missing links |
| --- | --- |
| 1 | look-around, solo-one |
| 2 | follow-up, review, execute |
| 3 | gap |
| 4 | structure, independent |

The test imports all four stages, but builds the reason list from Stages 1 and 3 only. It also checks the entire mapping table against just those two stages and Controls. The handoff calls the Stage 3 gap Stage 2. The seven obsolete keys it lists are indeed absent from the course.

Reproduced with `node tests/encyclopedia/encyclopedia.test.mjs` in a scratch copy.

1. With the reviewed source the final assertion reports three missing and seven obsolete links.
2. Remove those seven mappings in `src/Ui/multi/encyclopedia/links.js`. Add trees-lens for look-around, crop-trees for solo-one and regeneration-lens for gap. The file passes despite five missing links.
3. Add mappings for the five remaining live keys under `s1-02-second-thinning` and `s1-04-expanding-light`. I used crop-trees as an existing topic to isolate key validation. All five are now reported as steps that no longer exist, irrespective of topic choice.

Keep the test red for the product issue. Correct the test and handoff before merging. Check all four lists of reasons, validate keys against the live lessons, and handle the unrestricted result of `guidedTopicIds` for Stages 2 and 4 (`encyclopedia/discovery.js:76–77` returns null for all topics open). Keep checking that each linked topic exists. A complete mapping repair should pass. The false rejection of real steps is the blocker.

## Review of the other changes

- The course replacement in `0fa08e261`, later copy in `0a10119a2` and the [unified script](../s1-unified-2d/UNIFIED-SCRIPT-AND-PICK.md) support the 15-card opening, independent choices, explicit half finishes, Rack 2 observation, Year 4 finish and recovery of old progress. The extra welcome, readouts, marks check, overhead scan, draft review and growth response cards are gone. The old release example has no lesson caller. The remaining pin in `adapter.js:788–808` labels an Extend proposal. It does not show the old three-mark receipt.
- `tests/tutorial-planting/chapter2.test.mjs:570,1479–1552` restores the live steps in a finally block. The fixture exercises the retained evidence reader. The live runner separately checks inspection, shelter and execution, cancellation, unrelated clearing and elapsed years. The script explicitly permits an existing sheltered planting. Moving the old baseline checks off the live course is justified.
- `67f9a2fd7`, `2198d73bb`, `89771ac87` and `590909aa8` support marked-tree Tab fallback, Overhead keeping the centre, the short inspector heading and visit-specific walk messages. The rings driver uses the card's Find button and still checks the rendered dashes and solid line. The walk drivers still check actual bridge traffic, focus, cancellation and draft state.
- At `tests/playtest-tidy/tutorial-restart.test.mjs:62–76`, the first-start rule follows an explicit change to `runner.js:399` in `0fa08e261`. At `tests/walk-rack/drive-flow-a.mjs:197,566–568`, the expected tree comes from the earlier rack state, independently of the displayed comparison. `tutorial/checks.js:286–295` picks the first new mark, and the script asks for one earlier Crop Tree. Neither requires a product decision. The exact ordering and camera reset are implementation choices.

## Note N1 — The saved baseline shares its expected value

At `tests/map-welcome-intro/map-welcome.test.mjs:19–26`, `salvageLesson` copies the entry but reuses its baselines (`src/Ui/multi/tutorial/persistence.js:56`). In scratch, just before deleting the welcome flag in `tutorial/runner.js:1945`, I changed every saved baseline year to 999 when that flag was set. The file still passed. Take a deep copy of the expected lessons before migration. This limits a new preservation check. The flag and active lesson checks remain effective.

## Fallback and fingerprint evidence

- The nine legacy geometry and picking tests plus the fingerprint withhold only sitkaforms, oakforms and beechforms. The hook fails actual pack reads. The browser mocks also simulate missing form requests where needed. This reaches the retained Pass 7 and Pass 5 paths when the living forms added in `a3a8c6046` and `d6a0a4052` are unavailable. Run these files in separate Node processes since the read hook lasts for the process. The deferred Sitka request matches `8d3660525`. The readiness checks still hold back images, reject partial draws and require a complete first draw.
- Independently ran the living-form suites. Sitka passed 16 assertions, golden selection 8 and broadleaves 26. Forcing the display form to null in `map/view25d/geometry.js:7709` broke both scene suites on their actual form batches. These tests exercise real forms, including stem fitting and picking targets. They do not replicate every mixed-species fallback scene.
- Ran the new fingerprint against an archive of `cfbb8279`. Both stand digests and the asset digest matched before the expected failure on old marks. All five matched at the reviewed tip. I also instrumented a scratch copy of the original scene probe to compare both frames object by object, including material properties, position data, instance matrices and management diagnostics. Only the Crop halo disappeared. Changed matrix entries were scales, with no translation changes. Ring and bracket shapes, radii and insets match `218fdadfc`. Habitat colour and dashing match `9a3b8cf9f`, and the 0.58 suggestion and 0.98 soft Crop opacities match `590909aa8`. Rack and snag counts match `0dfed05b4` and `d829789fd`. The separate overlay update in `7f09fad70` explains the order change.

## Note N2 — Split digests omit order between the two groups

`tests/view25d-sitka-variations/test-fallback-fingerprint.mjs:44–50` preserves order within each group. In scratch, immediately after `applyOverlayState(frame, true)` in `src/Ui/multi/map/view25d/geometry.js:9507`, I stably sorted the root children with all mg- objects before the other children. All five checks still passed. The former combined digest included this relative order. No rendering fault was demonstrated. If marks following paths is intended as a lasting constraint, pin that relationship separately.

## Verification

- Built `src/Ui` in Release with .NET 8.0.133, zero warnings and errors. The supplied reference DLL remained at SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Reviewed the completed coordinator rerun marked ALLDONE in `coord2`. It recorded 58 of 59 unit files passing, only encyclopedia failing, and 44 of 44 older 2.5D files passing. Wave 3 still skips the external originals check.
- Additional scratch mutations all failed at the intended checks. A three-year review and a wrong R1-122 button each failed `chapter2`. Suppressing the initial camera reset failed `tutorial-restart`. Ignoring structural revision failed `test-light-overlay`. Removing the snag key failed `test-overlay-seam`. Changing unselected Crop opacity to 0.6 failed the marks digest after the stand checks passed.
- Ran Chromium with ANGLE GL at 1280 × 720 against isolated servers, with a 180-second timeout per script. I logged console errors and page errors and added a CSP violation listener for the Playwright runs. Browser acceptance has its own CDP checks.

| Browser check | Independent result |
| --- | --- |
| browser-acceptance | Pass |
| drive-reshuffle rings | 13 passed |
| drive-walk | Pass, including real expiry and reload |
| drive-flow-a | Both browser and simulated bridge passed |
| drive-walk-focus | 9 passed. The observer saw one expected HTTP 500 console message during the deliberate failed read at lines 106–111 |

No unexpected console errors, page errors or CSP violations appeared. All five scripts exited zero. Their browsers and isolated servers closed.

I did not independently repeat the complete unit and 2.5D sweeps, solution build, module graph, Core tests, other browser drivers, other reshuffle variants, 1920 × 1080, Unity, Windows or a real desktop walk. No product or test edits were made in the checkout. No push or merge.

INTEGRATION DECISION: NEEDS CHANGES
