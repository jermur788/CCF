# Tree Inspector titles and the J99 page check

**State:** built and tested on `feat/multi-2d-s1-inspector-j99-fix-20261224`, from `fdb5702b`. The independent
review of `837330303` asked for one change (B1, below). It is repaired in `18dbd802e`, the final code commit; only this
handoff follows it. The repair has not been re-reviewed. Not pushed, not merged. Unity was not run.

## Repair of B1: a title that cut its own text still passed

The clipping check looked only at the elements around the title. With the reviewer's change, which cuts the title at 140 px,
the old check gave 46 passed, 0 failed.

- The check now starts at the title itself and tests width and height separately. It also reports `clip-path`, `clip`, masks
  and paint containment.
- The title's own box is compared with the height of its letters, because the font's line box can be taller than the title's
  box without any letter being cut. Elements around the title must still hold the whole line box, as before.
- Once per size and species group, the check now cuts the title on purpose in six ways: its own width, width with an
  ellipsis, its own height, first line only, a `clip-path`, and a cut by the element around it. Each cut must be reported by
  the same code the real checks use, and the title must then be whole and its styles unchanged. A seventh case hides overflow
  without cutting anything and must stay silent.

Only `live-check.mjs` changed. No existing assertion was removed or loosened. The new cases add 14 checks to each run.

## What changed

**A. Tree titles.** At 1920x1080 a title such as "Rack 1 · Tree 182" was 215 px wide in a 209 px space beside the portrait,
so the last digit was cut. The title beside a portrait is now slightly smaller there (1.75rem instead of 1.85rem) and is
203 px wide. Its line height is unchanged, so nothing below it moves. 1280x720 already had room and is unchanged. A title
that is still too long, such as "Rack 1 · Tree 1000", now wraps to a second line instead of being cut.

Titles without a portrait (dead or felled trees) keep the old size, because they have more room.

**B. J99.** The check failed because the script's stand-in for a browser lacked two features the live page now uses. The page
stopped at start-up, so none of the page checks ran. Both features were added. The whole page witness now runs and passes.

**C. Stricter title check.** `live-check.mjs` used to accept a cut title if Sitka was cut too. Any cut title now fails. Sitka,
pine, birch and alder are each checked with a three-digit title as Woodland, Crop Tree, Habitat Tree and Pending Fell.

The live check also now waits for a control to stop moving before clicking it. The panel moves about 45 px while a tree's
readings arrive, and some test clicks landed on the neighbouring control. The check then retried after a minute.

## J99: what was stale

| Old | Why it was stale | New |
|---|---|---|
| Stand-in had no `ResizeObserver`; the page stopped at `survey-map.js:378` | `40834c155` (survey import) uses it at start-up | A `ResizeObserver` that never fires, because the stand-in has no layout |
| Stand-in had no `setInterval` or `clearInterval`; the page stopped at `main.js:2059` | `303bed0c1` (one loading screen) starts that timer at start-up | The real timers |

**No assertion was changed, removed or loosened.** The `#area-switch` check named in the task was already replaced in
`0a33c3733`, before this base. The script already uses the live rack buttons and the short tree labels (`R2-…`). Once the page
could start, no stale assertion was left.

## Results on `18dbd802e`

| Check | Result |
|---|---|
| Release and Debug builds | 0 warnings, 0 errors on `0533772a0`; not rebuilt, because no built file changed |
| `module-graph.mjs` | PASS, 55 modules |
| `inspector-portraits.test.mjs` | 29 passed, 0 failed |
| `live-check.mjs` 1920x1080 | 132 passed, 0 failed (birch and alder 72, pine and Sitka 60) |
| `live-check.mjs` 1280x720 | 132 passed, 0 failed (72 and 60) |
| `ui-smoke-multiarea.sh` | OVERALL PASS, 385 passed, 0 failed, J99 green. Before: 308 passed, 1 failed |

The live check ran as two `--species` groups per size, which together cover all four species.

Portraits stay exactly 64x76 and 56x66. Measured before and after with no badge, Crop, Habitat and Pending Fell: nothing else
in the panel moved by more than 0.02 px at 1920x1080, and nothing changed at all at 1280x720.

## Proof that the checks fail when they should

These used temporary builds outside the repository. None of it was committed. The first two were run on `18dbd802e`. The
1280x720 run on the old CSS and the page witness proofs are from `0533772a0` and were not repeated.

- **The reviewer's change from B1, 1920x1080, pine and Sitka:** exit 1, 24 passed, 36 failed. All eight three-digit title
  checks fail, naming the title itself (`insp-id horizontal`).
- **Old CSS, new live check, 1920x1080:** 71 failures (pine and Sitka 34, birch and alder 37). All 16 three-digit title checks fail: four species, four roles each,
  Sitka included. At 1280x720 the old CSS passes (run for pine and Sitka), because the title was never cut there.
- **Page witness, raw engine IDs shown instead of short labels:** fails J07.
- **Page witness, rack buttons ignored:** 13 failures, starting with the rack switch. Stopped at a time limit.
- **Page witness, late structure answer accepted:** fails S2o. This needed both of the page's guards removed; with one left the
  page still behaved correctly and the witness correctly stayed green.

## Not tested

- Windows, Microsoft Edge and Unity.
- Core, save, tutorial and Calibration Workbench suites, as instructed.
- Window sizes other than 1920x1080 and 1280x720.

No product bug was found.

## Screenshots

Tree 100 in Rack 1, Sitka spruce, cropped to the inspector.

| State | 1920x1080 | 1280x720 |
|---|---|---|
| No badge | [before](screenshots/before-1920x1080-woodland.png), [after](screenshots/after-1920x1080-woodland.png) | [before](screenshots/before-1280x720-woodland.png), [after](screenshots/after-1280x720-woodland.png) |
| Crop Tree | [before](screenshots/before-1920x1080-crop.png), [after](screenshots/after-1920x1080-crop.png) | [before](screenshots/before-1280x720-crop.png), [after](screenshots/after-1280x720-crop.png) |
| Habitat Tree | [before](screenshots/before-1920x1080-habitat.png), [after](screenshots/after-1920x1080-habitat.png) | [before](screenshots/before-1280x720-habitat.png), [after](screenshots/after-1280x720-habitat.png) |
| Pending Fell | [before](screenshots/before-1920x1080-pending-fell.png), [after](screenshots/after-1920x1080-pending-fell.png) | [before](screenshots/before-1280x720-pending-fell.png), [after](screenshots/after-1280x720-pending-fell.png) |
