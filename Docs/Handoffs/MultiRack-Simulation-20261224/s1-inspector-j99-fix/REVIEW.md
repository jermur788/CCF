# Independent review of Tree Inspector titles and J99

INTEGRATION DECISION: NEEDS CHANGES

Reviewed `837330303db5536d516df8720abc4841cbc6a4e8` against `fdb5702bbb44ce74dc2ee677932dd3209c042ce0`. The last code change was `0533772a0960bd722deccff4e55665f57a3f393a`. Both checkouts started clean at the requested tip. All 21 changed files are in scope.

## Blocking finding B1 — the title can clip itself and still pass

In `tests/inspector-portraits/live-check.mjs`, the clipping check starts at `heading.parentElement`. The range reports the full text bounds even when the title span hides part of the text. The overflow list also skips the span. All eight three-digit checks for Scots pine and Sitka spruce passed with only 140 px of a 203 px title visible. The full run exited 0 with 46 passed and 0 failed.

To reproduce, use a temporary copy of the driver with its imports pointing to the same helpers. In the snapshot just after looking up `heading`, apply the following browser-side change before measuring the range. Leave every assertion unchanged.

```js
if (/[0-9]{3}$/.test(heading.textContent)) {
  heading.style.display = 'block';
  heading.style.width = '140px';
  heading.style.whiteSpace = 'nowrap';
  heading.style.overflow = 'hidden';
}
```

Run the copy with `--only=1920 --species=scots-pine,sitka-spruce`. Compare `heading.clientWidth` and `heading.scrollWidth` for Woodland, Crop Tree, Habitat Tree and Pending Fell. The check should exit nonzero. Include the heading itself when checking clipping boxes, check each axis separately and retain this case as a negative test. This is a defect in the required test. I found no clipping in the shipped title styling at the requested sizes.

## Other observations

- The CSS change is confined to the title beside a portrait. The supplied Sitka crops show the complete last digit at 1920×1080 with the same panel positions. The 1280×720 crops show the same layout in all four roles.
- In Chromium I selected downy birch Tree 202, then temporarily appended an 8 to its title. All 10 measurements across 1920×1080, 1599×821, 1600×820, 1600×821 and 1280×720 were clear of clipping ancestors and the Close button. The three-digit title wrapped only at 1599×821. The four-digit title wrapped at the three taller sizes. Portraits measured 64×76 at heights above 820 and 56×66 otherwise.
- The 300 ms pause checks that the control remains connected and its top position stays fixed. The driver still clicks the control and checks the resulting state. It does not test clicks during movement.
- Commit `0a33c3733` is an ancestor of the base and already replaced the obsolete area switch and raw tree label checks. The base lacks the observer used at survey map startup and the interval timers used by the opening veil. The patch supplies those browser APIs in the layout-free stand-in. No smoke assertions or live game scripts changed.

## Independent checks

| Check | Result |
|---|---|
| SDK 8.0.133 Release build | 0 warnings, 0 errors |
| Module graph | 55 reachable modules, no cycle |
| Portrait tests | 29 passed, 0 failed |
| Multi-area smoke with existing Debug build | 385 passed, 0 failed, J99 passed |
| Replace rack-selector with area-switch in the scratch page witness | 309 passed, 1 failed, J99 failed at the rack lookup as expected |
| Chromium at 1280×720, birch and alder with added resize measurements | 58 passed, 0 failed, including two felled trees and a naturally dead birch after nine years |
| Chromium at 1920×1080, pine and Sitka with deliberate clipping | 46 passed, 0 failed, false pass described in B1 |

I did not rebuild Debug, run the base, repeat the full unmodified browser matrix, or run Windows, Edge, Unity, Core, save, selftest, Calibration Workbench or tutorial suites. The test checkout remained clean. Temporary probes and their browser profiles were removed.
