# Inspect Cell and 2D visual polish

Local feature branch based on `837a67863`. No push or integration. The three changes are `c526f68c1`, `9fb3f63c7` and `a335e1e55`.

## Inspect Cell

Core samples the current snapshot’s ground profile at the cell’s recorded centre. Only the single-cell detail gains a nullable height. A flat woodland leaves it null and omits the JSON field, preserving the old display. Survey uploads use a separate read-only screen that hides the simulation workspace. No changes to saves, simulation, bulk ground, tree payloads or the bridge.

| Woodland and centre (x, z) in metres | Engine grid | Cell response | Inspector |
| --- | ---: | ---: | ---: |
| Scenario 2 (1.25, 41.25) | 9.156537 | 9.157 | 9.2 m |
| Rolling hills (13.75, 1.25) | 7.880438 | 7.880 | 7.9 m |

The tree panel already receives stem-position heights. The server omits exact zero in both tree projections, including a height rounded to zero. A missing value on hilly terrain produces the tree fallback. This is a separate wire convention. None of 584 Scenario 2 trees or 856 trees on each of four custom shapes sampled at zero. The same-cell stems in the two examples stand at 9.072 and 7.931 m respectively.

## Title and loading screens

The unshaded right-hand trees matched the raw WebP rendered at stage size exactly at both resolutions. The image reached opacity 1 over a dark gradient. The title and quote shades only darken it. No light overlay was found. The shared title image alone now uses 1.08 contrast and 0.925 brightness. The original painting, text and other pages are unchanged.

Mean RGB channel value in the clear patch (88–98% of width, y from 28–42.5% of width) fell from 44.6 to 35.5 at 1280×720 and 45.0 to 35.8 at 1920×1080. The loading copy matched the title. At 720p, median text contrast against the background with text hidden, sampled at the same glyph pixels, changed as follows.

| THE | Continuous | Cover | FORESTER | Quote | Attribution | Loading | Continue |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4.05→4.49 | 12.92→13.78 | 14.36→14.94 | 14.93→15.58 | 13.57→14.39 | 12.25→12.85 | 9.81→10.52 | 9.73 unchanged |

Medians also improved at 1080p except the unchanged button. Local contrast varies over the painting. These are comparative measurements, not a claim of accessibility compliance.

## Contours and checks

Contours start off when angled and on overhead. Each view retains its own choice until unmount. The adapter follows the requested view during a snap and the actual angle on free orbit. Fit restores the angled choice. The Scenario 2 lesson explains how to turn lines on.

- Release build clean, 55 modules. All 53 Node files ran, 262 passed with one optional originals check skipped. Core passed 603/603, including 21 terrain checks covering clipped cells, restoration and flat and hillside routes. Terrain 83/83, elevation routes 2/2, Scenario 2 33/33, builder 46/46, Unity bridge 845 checks, survey upload API 143/143.
- Title checks covered first paint, delayed image, fade, title and loading copy at both sizes. Terrain browser checks passed 80/80 at each size. Scenario 2 browser smoke passed 26/26 in development. A repeat missed a click during startup, so the final driver waits for the button to receive clicks instead of sleeping for 500 ms.
- The repaired terrain driver waits for the opening screen and uses exact viewport dimensions. At 720p both base and branch showed only 98 label pixels from the low occlusion probe. The test now leaves that probe before measuring visibility, retaining the 100-pixel threshold and a non-default camera. It exercises clicks, T, interrupted Fit, Execute, save, load and reload.
- Matching branch and base failures in older intro checks include 13 wording assertions out of 145, one menu assertion out of 15, and two page 2 button assertions out of 210. The Scenario 1 opening driver reaches the map welcome card and waits for an obsolete camera step at both sizes. Those pages and assertions were left alone.
- External evidence is under `playtest-2d-20261226-evidence/t2` including `before`, `after`, `contours` and `scenario2`. Linux Chromium only. No real Unity session or Windows run.
