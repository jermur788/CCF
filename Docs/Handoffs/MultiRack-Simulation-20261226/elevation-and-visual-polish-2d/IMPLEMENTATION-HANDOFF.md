# Inspect Cell and 2D visual polish

Local feature branch based on `837a67863`. No push or integration. The three changes are `c526f68c1`, `9fb3f63c7` and `a335e1e55`.

## Inspect Cell

Core samples the current snapshot’s ground profile at the cell’s recorded centre. Only the single-cell detail gains a nullable height. A flat woodland leaves it null and omits the JSON field, preserving the old display. Survey uploads use a separate read-only screen that hides the simulation workspace. No changes to saves, simulation, bulk ground, tree payloads or the bridge.

| Woodland and centre (x, z) in metres | Engine grid | Cell response | Inspector |
| --- | ---: | ---: | ---: |
| Scenario 2 (1.25, 41.25) | 9.156537 | 9.157 | 9.2 m |
| Rolling hills (13.75, 1.25) | 7.880438 | 7.880 | 7.9 m |

The tree panel already receives stem-position heights. The server omits exact zero in both tree projections, including a height rounded to zero. A missing value on hilly terrain produces the tree fallback. This is a separate wire convention. No missing tree value was observed in the hillside smoke check.

## Title and loading screens

The unshaded right-hand trees matched the raw WebP rendered at stage size exactly at both resolutions. The image reached opacity 1 over a dark gradient. The title and quote shades only darken it. No light overlay was found. The shared title image alone now uses 1.08 contrast and 0.925 brightness. The original painting, text and other pages are unchanged.

Mean RGB channel value in the clear patch (88–98% of width, y from 28–42.5% of width) fell from 44.6 to 35.5 at 1280×720 and 45.0 to 35.8 at 1920×1080. The loading copy matched the title. At 720p, median text contrast against the background with text hidden, sampled at the same glyph pixels, changed as follows.

| THE | Continuous | Cover | FORESTER | Quote | Attribution | Loading | Continue |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4.05→4.49 | 12.92→13.78 | 14.36→14.94 | 14.93→15.58 | 13.57→14.39 | 12.25→12.85 | 9.81→10.52 | 9.73 unchanged |

Medians also improved at 1080p except the unchanged button. Local contrast varies over the painting. These are comparative measurements, not a claim of accessibility compliance.

## Contours and checks

Contours start off when angled and on overhead. Each view retains its own choice until unmount. The adapter follows the requested view during a snap and the actual angle on free orbit. Fit restores the angled choice. The Scenario 2 lesson explains how to turn lines on.

- Core terrain checks passed 21/21, including clipped cells across racks, restoration and real flat and hillside routes. Scenario 2 browser smoke passed 26/26. Title checks covered first paint, delayed image, fade, title and loading copy at both sizes.
- The repaired terrain driver waits for the opening screen and uses exact viewport dimensions. At 720p both base and branch showed only 98 label pixels from the low occlusion probe. The test now leaves that probe before measuring visibility, retaining the 100-pixel threshold and a non-default camera. It exercises clicks, T, interrupted Fit, Execute, save, load and reload.
- Existing intro checks on the base pin older wording, menu tiles and the former Continue button on page 2. Those pages and assertions were left alone. See the accompanying final test report for exact-head results and any other failures.
- External evidence is under `playtest-2d-20261226-evidence/t2` including `before`, `after`, `contours` and `scenario2`. Linux Chromium only. No real Unity session or Windows run.
