# Follow-up: "Go to Rack 2" button

- Branch: `fix/multi-2d-go-to-rack-2-label-20261225`, from `b5b0f96f83a103c26eec3dd2d07580ec7104b8f1`
- Wording commit: `a007686c6e4d9046483104a3ebcbba27a5b7c715`
- Tested code commit: `bba5e073ef571d6b518bda3d17ec9c1da0b65ad7`. The commit after it adds only this file.
- Not pushed, not merged, not independently reviewed.

## What changed

The button on the "Review your Rack 1 draft" card now says **Go to Rack 2** instead of "Compare Rack 2". It compares nothing; it moves
on to the Rack 2 Habitat Tree card. The Stage 1 introduction still says "compare Rack 2", as asked.

- `src/Ui/multi/tutorial/lessons/01-reading-releasing.js`: the label only.
- `tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs`: the approved-wording pin moved to the wording commit, and its
  description now says "draft card button".
- No test or driver used the old button text, so nothing else needed updating.

## Results

| Check | Result |
|---|---|
| Release UI build | 0 warnings, 0 errors |
| Module graph | PASS, 55 modules |
| 29 unit files that mention the tutorial, including mark-wording, pacing and stages | 186 tests: 185 passed, 0 failed, 1 skipped |
| `drive-pacing.mjs` few, 1920x1080 | 63 passed, 0 failed |
| `drive-pacing.mjs` few, 1280x720 | 63 passed, 0 failed |

- The skipped test compares supplied artwork originals.
- In the 1280x720 screenshots the whole button is visible, and pressing it opens "A Habitat Tree for Rack 2" (step 11 of 15).

## Not run

Core.Tests, Phase1Save.Tests, selftest.sh, the full 2D gate and Unity, as the brief says. Windows was not tested.
