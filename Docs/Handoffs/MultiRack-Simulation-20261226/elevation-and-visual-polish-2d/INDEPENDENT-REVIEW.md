# Independent review: Inspect Cell elevation, opening screen and contour defaults

Reviewed commit `5a0b44b42c23dbb994c6d51bfbaf7f4e1b0e69d3` against base `837a67863c6f4f61640952eb6cd8648adc689874`. Linux, headless Chromium with GPU drawing, at 1280x720 and 1920x1080 unless stated. Nothing under review was changed.

No blocking findings. Four notes; N1 deserves the owner's attention before the next playtest.

## Conclusion on the milky tint

- I could not reproduce a light layer on the title or loading screens, on the base or on this commit. I listed every visible element covering at least a quarter of the window, with its pseudo-elements and backdrop. Nothing light or partly transparent lies over the title painting. The builder's statement is right for those screens.
- The new filter takes about 9 of 255 brightness levels off the whole painting. Colour strength does not change. That is the effect of removing a thin, even white lift, but it is subtle side by side.

| Title painting at 1920x1080 | Mean, base to branch | Darkest 1%, base to branch |
| --- | --- | --- |
| Sky | 184.5 to 175.6 | 98.7 to 89.7 |
| Right-hand trees | 45.2 to 36.0 | 21.0 to 12.0 |
| Road | 115.9 to 106.7 | 79.3 to 71.0 |

- The title lettering is unchanged and as crisp as before: 43,937 of 43,948 solid letter pixels are identical. The background behind it is darker, so contrast is slightly better. The builder's contrast log agrees; I did not recalculate its ratios.
- The pale misty sky is painted into the picture and is still there. If that is what the owner meant, this change only softens it. The owner should judge this by eye.
- There is one real milky white screen in the opening sequence, and it is not on the title. See N1.

## Findings

### N1. Note: a pale, almost white screen flashes at each painted page change (already on the base)

Moving from the title to introduction page 1, from page 1 to page 2, and from the Starting Menu to the Scenario 1 briefing shows a full pale blue-white page (`#C9DADC`, mean brightness 209) before the painting appears. The screens either side average 64 to 134. It lasted about 33 to 67 ms, in 18 of 18 such changes on this commit and 18 of 18 on the base, both at a quick pace and after waiting 1.5 s on each page.

- Cause: `src/Ui/multi/intro/intro.css:20` gives `.pv .scr` the pale `--base` background. Only `.title-screen` has the dark fallback (`intro.css:103`). The paintings use `decoding="async"` (`src/Ui/multi/multi.html:1897`, `:1910`, `:1928`), so a page is shown before its painting has been decoded.
- If a painting is slow or fails, the pale page stays and its lower text is very hard to read.
- Reproduce: record frames while pressing Continue, Next, Starting Menu, then Start Scenario 1.
- Not blocking: it is unchanged from the base, very brief, and on the pages after the title. It is still the closest match I found to "milky white", and the handoff does not mention it. A small follow-up would be a dark fallback for these pages, or decoding each painting before showing its page.

### N2. Note: "Follow a line across the hillside" is hard to do as written

`src/Ui/multi/tutorial/lessons/03-timber-habitat.js:205`. In Scenario 2 the crowns hide most of each contour line, in both views. With Reduce crown opacity on, the lines and the +5 m and +10 m labels are clear. Mentioning that button would help a beginner. The crowns hid the lines before this change too.

### N3. Note: the lesson summary still has the old order

`03-timber-habitat.js:179` says "switch contour lines off and on". They now start off in the angled view. It is not false, only back to front.

### N4. Note: the title test cannot see N1

`tests/intro-three-page/drive-title-light.mjs` covers the title and loading screens only. It is honest about those.

## Elevation: requirement met

- I compared served heights with my own interpolation of the engine's ground grid. All agree within 1 mm (worst 0.00075 m).

| Woodland | Cells | Clipped | Lowest to highest served |
| --- | ---: | ---: | --- |
| Scenario 2, every cell | 768 | 0 | 0.128 to 11.171 m |
| Gentle slope | 195 | 60 | 0.156 to 5.498 m |
| Rolling hills | 226 | 40 | 0.358 to 11.972 m |
| Valley and ridge | 306 | 64 | 0.068 to 24.744 m |
| Steep mountain side | 204 | 75 | 0.641 to 32.165 m |

- Custom woodlands were sampled with all edge cells plus the lowest and highest in each rack. Every rack was covered.
- Scenario 2 (306 cells) and Rolling hills (226 cells) were repeated after Execute, after Advance Year, and after save and load, with no mismatch.
- Tree heights and contour lines agree with the same grid (worst 0.9 mm and 5.9 mm).
- Flat ground: 195 of 195 cells omit the field and the panel shows no Elevation row.
- Real clicks on lowest, highest, corner, clipped, near-contour and beside-a-tree cells showed the served height to one decimal.
- No cell with a true height of zero turned up. I replaced one reply with 0 in the browser and the panel showed "0.0 m". The server omits only a missing value, so it would send a zero.
- The page does no terrain arithmetic for this value. It formats the served number (`src/Ui/multi/modes/interactive.js:209`).
- The same 85 requests to base and branch servers, covering Scenario 2, flat and hilly woodlands, differed only in `cell.elevationM` on `POST api/multi/cell`, apart from per-session ids, keys, times and checksums. 16 of the 85 were refusals or missing routes, identical on both.

## Contours: requirement met

- Off by default when angled, on by default overhead. The button, tooltip and pressed state matched what was drawn in every state, and pixel comparison confirmed the lines appear and disappear in both views.
- Checked: T, the Overhead button, Fit, repeated T during a snap, a snap cut short by Fit, Contours pressed during a snap, free orbit out of overhead and back, orbit up from the angled view, T pressed while the stand was loading, Advance Year in both views, the menu and back, reload, and flat ground (button hidden).
- The button never moved the camera, in the angled view, overhead or after an orbit.
- Overhead (T) only enters overhead and Fit leaves it. That is unchanged from the base.
- A new woodland and a load were covered by the builder's driver, not repeated by me on the page.

## Text

The changed lesson card is true. Its west and east clicks work without changing rack (Rack 1 10.7 m, Rack 3 0.6 m). It fits at 1920x1080. At 1280x720 it scrolls by 11 px with "Show me how" open and Continue stays in view. The Contours button is outlined from both views. I found no other tutorial or encyclopedia text that is now false.

## Tests

- The title driver fails on the base (44.6 against its limit of 41). The contour driver fails widely on the base, including the defaults and "Not available" heights.
- The changed label camera angle is still an honest check. Hiding only the labels makes the label checks fail, and making the button move the camera fails exactly the two camera checks. The pixel limit is unchanged and the angle is not the default one.
- The Core tests compare with the engine grid itself and check that the bulk ground list stays unchanged.

## Check counts

- My contour script: 32 of 32 and 14 of 14 at each size.
- My inspection script: 22 of 22 at 1920x1080. At 1280x720, 17 of 22 with the lesson open. All five misses were one corner cell whose click did not register. With no lesson open that cell passed on Scenario 2 and flat ground (15 of 15); I did not repeat it on the valley woodland at that size.
- An early version of my contour script failed because it wrongly assumed the Overhead button also leaves overhead. I corrected the script.
- Release build: 0 warnings, 0 errors. No page errors in the opening or contour runs.
- Opening screens were also viewed at 2200x900 and 1000x1100, and the title at sizes equivalent to 80% and 150% zoom.

## Scope

Only the ten expected files changed. No saves, simulation, bridge, package, artwork or Unity files. No absolute host paths, account handles or "corridor" wording in the added lines. All five commits carry an Executed-By trailer.

## Not tested

Windows, the desktop launcher, real Unity, and the loading screen during a real 3D walk (a browser only offers a notice to open the desktop app). The suites already reported as passing on this commit were not repeated.

APPROVED
