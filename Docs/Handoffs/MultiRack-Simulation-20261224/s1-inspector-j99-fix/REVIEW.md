# Independent review of Tree Inspector titles and J99 after the B1 repair

INTEGRATION DECISION: APPROVED

Reviewed `57bc6c9626f13052781c5bdd18463dd2a8293fe1` (final code `18dbd802ed1bd9d7752bb1bb07dad29bf5e5d843`) against the first review at `837330303db5536d516df8720abc4841cbc6a4e8`. Both checkouts started clean. The report checkout differed only by this report.

## Delta review

**Blocking finding B1 closed. No new blockers.** All three changed files are in scope. Only the live driver changed code. The other two files are the build handoff and routing ledger. No existing assertion was removed or weakened. The added lines contain no personal names or absolute host paths.

I used temporary copies of the live driver with the same helpers. Both full probes used Chromium at 1920×1080 with `--only=1920 --species=scots-pine,sitka-spruce`.

| Probe | Independent result |
|---|---|
| Apply the original 140 px injection below in SNAPSHOT after the title lookup, leaving assertions intact | Exit 1, 26 passed, 34 failed. All eight three-digit checks failed with `insp-id horizontal` across both species and all four roles. |
| Remove the injection and start the measurement loop at `heading.parentElement` again | Exit 1, 55 passed, 5 failed. The five tests for the title itself failed. The ancestor cut, fitting control and all seven restoration checks passed. |
| Stop after the first pine Woodland title and the retained probes, then compare screenshots at 19 heights per viewport | Exit 0, 24 passed, 0 failed at each size. All 38 separate pixel comparisons agreed with the detector. |

Both paths embed the same `MEASURE_TITLE` function and call `titleOk`. Each deliberate cut must identify exactly the expected element and cause. The driver restores inline styles in `finally` and compares both style attributes and measurements with their original values. All seven restorations passed at each size with the intact detector.

To repeat the height comparison, display pine Tree 184 as a single block line with no wrapping. Compare a 32 px high visible-overflow reference with hidden overflow at each integer height from 32 through 14 px. Keep height plus bottom margin at 72 px to hold the title still. Compare the same 35 px tall screenshot crop from the title origin each time. At 1920×1080 the first missing row appeared at 22 px, and at 1280×720 it appeared at 14 px. The letter-height allowance let the shorter boxes pass while every letter still fit. It caught every visible cut in this sample.

**Non-blocking note.** The shape checks are conservative. For example, applying `clip-path: inset(0)` to a fitting block still reports a clip path. The current title needs no such style. I found no realistic missed cut in the tested layout. The pixel comparison covers the current Chromium font and integer heights only.

I did not rebuild, repeat the full browser matrix or rerun portrait, module graph, smoke, Unity, Core, save, selftest, Calibration Workbench or tutorial suites. The coordinator reported 132 passed and 0 failed per size, 29 portrait tests passed, 55 modules and 385 smoke checks passed including J99 on this tip.

## First review history

The first review requested changes for B1. The observations below refer to the earlier commit.

Reviewed `837330303db5536d516df8720abc4841cbc6a4e8` against `fdb5702bbb44ce74dc2ee677932dd3209c042ce0`. The last code change was `0533772a0960bd722deccff4e55665f57a3f393a`. Both checkouts started clean at the requested tip. All 21 changed files are in scope.

### Blocking finding B1 — the title can clip itself and still pass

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

### Other observations

- The CSS change is confined to the title beside a portrait. The supplied Sitka crops show the complete last digit at 1920×1080 with the same panel positions. The 1280×720 crops show the same layout in all four roles.
- In Chromium I selected downy birch Tree 202, then temporarily appended an 8 to its title. All 10 measurements across 1920×1080, 1599×821, 1600×820, 1600×821 and 1280×720 were clear of clipping ancestors and the Close button. The three-digit title wrapped only at 1599×821. The four-digit title wrapped at the three taller sizes. Portraits measured 64×76 at heights above 820 and 56×66 otherwise.
- The 300 ms pause checks that the control remains connected and its top position stays fixed. The driver still clicks the control and checks the resulting state. It does not test clicks during movement.
- Commit `0a33c3733` is an ancestor of the base and already replaced the obsolete area switch and raw tree label checks. The base lacks the observer used at survey map startup and the interval timers used by the opening veil. The patch supplies those browser APIs in the layout-free stand-in. No smoke assertions or live game scripts changed.

### Independent checks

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
