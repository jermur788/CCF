# Tree Inspector · design comparison

**I recommend Option 2, rows and trait pills.** The eye can follow one right edge for class and crown, then count the traits. Even the two-trait beech fits on one pill row, with 53 px clear at 720p. Option 1 buys another 7 px on that tree.

- **1 · Matching tiles** repeats the measurement strip. The crown fits on one line and a second trait takes a second line inside its tile.
- **2 · Rows and trait pills** uses fine rules and a pill for each known trait. The labels stay in place as the values change.
- **3 · Field card** separates the measurements from a recessed Form & Traits panel. Its full-width final row preserves the combined wording.

All three use nested flex rows, text, borders, flat fills and the existing portraits. Missing assessments and standing dead trees get one explicit state. Neither implies a clean trunk. The dead example has no portrait and no available crown radius.

## In-place measurements

Each cell gives **height / clear gap** in screen pixels. All widths are **374.4 px at 720p** and **561.6 px at 1080p**. Heights round to the nearest pixel. Gaps round down from the measured bottom edge to the first row of the can, even though the hand is across the screen.

| Frame | Tree | Current | 1 · Tiles | 2 · Rows | 3 · Field |
|---|---|---:|---:|---:|---:|
| 720p | Clean Crop Tree | 237 / 85 | 248 / 74 | 256 / 66 | 259 / 63 |
| 720p | 122 · Habitat | 237 / 85 | 248 / 74 | 256 / 66 | 259 / 63 |
| 720p | Long labels | 237 / 85 | 248 / 74 | 256 / 66 | 259 / 63 |
| 720p | Two traits | 249 / 73 | 262 / 60 | 268 / 53 | 271 / 51 |
| 720p | Not assessed | 210 / 112 | 222 / 100 | 215 / 107 | 234 / 88 |
| 720p | Standing dead | 210 / 112 | 222 / 100 | 215 / 107 | 234 / 88 |
| 1080p | Clean Crop Tree | 355 / 128 | 372 / 111 | 384 / 99 | 388 / 95 |
| 1080p | 122 · Habitat | 355 / 128 | 372 / 111 | 384 / 99 | 388 / 95 |
| 1080p | Long labels | 355 / 128 | 372 / 111 | 384 / 99 | 388 / 95 |
| 1080p | Two traits | 374 / 109 | 393 / 90 | 403 / 80 | 407 / 76 |
| 1080p | Not assessed | 314 / 169 | 332 / 151 | 323 / 160 | 350 / 133 |
| 1080p | Standing dead | 314 / 169 | 332 / 151 | 323 / 160 | 350 / 133 |

## Baseline and evidence

- At revision `65cb85bd0`, `ScenarioOneUiRoot.cs` sets a 1600 × 900 reference and a 0.5 width-height match. `UiKit.SetCompact` applies below 900 px. The more specific inspector rule in `WalkOverlays.uss` keeps x 16, y 62 and width 468 in both modes. Scale is 0.8 or 1.2. The walk test keeps the bottom below 420 panel units. The tallest preview ends at 401.2.
- `RackWalkHud.Notes` and `Stat` supply the layout. The [older capture](refs/unity-3d-tablet-waypoint-inspector--inspection.jpg) spans x 946–1266 and y 50–294, with a 76 px gap before the blue can at y 371. The current version sits on the left. The two supplied spray-can PNGs give y 372 and 558. Their orange can, Tree 68 text and marks belong to the background. Press H to toggle preview controls or click the woodland to restore them.
- `RackStand.Plant` reads timberQualityClass, crownVigor and defectNote. `RackInspection`, `RackStand.PlainForm` and `RackFieldRecord.PortraitFor` supply display wording and art. The 29 December tablet portrait handoff records Tree 122’s species, class, crown and coarse branching. Its three measurements here are examples. Clean Crop Tree, long labels, missing assessment and standing dead are illustrative records. “Clean” is shorthand for the straight-trunk example in options 1 and 2.
- Long labels combines European beech, Approved to fell, Subdominant and Coarse branching. The additional two-trait record comes from `RackWalkPlayTests.InspectorAndGuideShareAFrameAndLeaveRoomForTools`, including Co-dominant, the planted tree number and “Coarse branching and forked trunk”. Only that known combined note is split for display.
- Local Figtree and Newsreader web fonts accompany the original TreePortraits art. Headless Chromium measured 48 in-place combinations over file URLs and checked comparison text bounds. Both sizes loaded locally with no console errors or external page requests. The comparison scales cards to fit. In-place PNGs use 1:1 geometry. Text metrics and default label spacing are browser estimates. Unity rendering remains unverified.
