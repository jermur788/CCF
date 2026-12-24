# Unity 3D: natural seedlings, bramble, bracken and floor light from the engine (Regeneration Step A)

**Base (Task 2): `7bcdf472e01327f76621044b1a6e985bbff8f9fa`**, the approved Task 1 commit. Branch: `feat/unity-3d-regen-step-a-floor-cues-20261224`. Local only: not pushed, not merged, no pull request, no Windows package.

**Sender: `fdb5702bbb44ce74dc2ee677932dd3209c042ce0`** (`integration/2d-sim`), read only. **Final code commit (tested): `5043d1307ce0149fa2979a4e46a314fd491d19af`**, which includes Repair 1. The commit after it only changes this folder.

Builder: Claude Opus 5.6 (high). The first review (on `d25b9a08b`) asked for one change. Repair 1 makes it and awaits a re-check.

## Repair 1: one wrong cell no longer moves the others

**The fault.** The reader worked out where the grid starts from the first cell in the list. One wrong centre there moved every lookup, so decoration came back on ground with zero cover, and the light shifted.

**The rule now.** The engine creates cells in one place only (`CanopyLightEvaluator.Light`): centre = (index + 0.5) x cell size, from the world's origin. This holds for every rack it supports: rectangular, other convex shapes, custom lanes and slopes. Cells at the edge keep their full-grid centre. The reader checks each cell against that rule, to within 5 mm. Rounding at 20 km is below 1 mm.

| What arrives | What happens |
|---|---|
| A cell whose centre does not match its column and row, anywhere in the list | Left out and counted in `odd=`. Its light, cover and seedlings are never read. Nothing else moves |
| `gridCellM` is null | The cells vote for the size, and the middle vote wins. A few wrong cells cannot change it |
| `gridCellM` disagrees with the cells, half or more of the cells disagree with the rest, or no cell can be read | All floor cues are ignored, natural plants included. One log line; today's floor; marking works |

With `gridCellM` given, it counts as one more vote. On the ground of a cell that was left out, the light fades and today's decoration may stand, as where the engine sends no cell.

**The same kind of fault elsewhere in this reader:**

| Checked | Result |
|---|---|
| A cell with another cell's column and row, listed first, pushed the real cell out | **Fixed** by the same check |
| A natural plant with another plant's `id`, listed first, pushed the real plant out | **Fixed.** Both are drawn at their own places, and it is counted. The same id in the same place is still one plant |
| Coordinates beyond 5 km were refused, but the engine allows 10 km | **Fixed**, now 20 km |
| Light, bramble, bracken | Affect their own cell only, and light the half cell round it, where it blends |
| Band height, abundance, years | Affect their own cell only. Two bands with the same species and years may swap places inside it |
| Height and place of a natural plant | Affect that plant, and bushes and floor shading right beside it |
| The limits of 1,000 | One band can take at most 5 places |
| Two sound copies of one cell | The first is kept, as before |

**Results on the final code**

- Whole EditMode suite: **429 of 429 passed** (325 + 104 new). 0 compiler errors, no new warning.
- The final tests on the old reader: 82 fail. The new ones that pass there are good grids it could already read, the pin on the fixture's layout, and 6 of the 48 wrong-cell cases, where the wrong index belonged to a cell earlier in the list and the old reader dropped it as a repeat.
- 11 of 11 new deliberate breaks caught. The earlier 18 were not repeated.
- Linux player L16, built from the final code. 11 walks at 1280x720, all exit 0 with **0 exceptions**:

| Walk | Result |
|---|---|
| Reviewer's zero-cover input against the same input with the first cell moved 25 m | the same 402 plant sites; `odd=1` |
| The same, with `gridCellM` null; and with the bad cell last and `gridCellM` null | the same 402 sites; `odd=1` |
| Full fixture against the fixture with its first cell moved and `gridCellM` null | the same 603 sites and layout hashes; `odd=1` |
| `gridCellM` 5 on 2.5 m cells, with a mark | one "ignored" line, the legacy payload's layout, marking works |
| Fixture and legacy payload, each with a mark | passed |
| Real host: starter, mixed and pine woodland, each with a mark and undo | passed |

**Good data looks exactly as before.** Layout hashes on L14 (before) and L16 (after) are equal:

| Payload | Reported floor | All undergrowth | Drawn instances |
|---|---|---|---|
| Fixture | `7C480220` | `76623DA2` | `CBAD8391` |
| Legacy | none | `17ED6341` | `40238332` |
| Real starter woodland with a gap | `27941CBC` | `16CFDA00` | `B4C4A5B9` |
| Real mixed woodland | `517A7029` | `D25FCA29` | `53593232` |
| Real pine woodland | `5E88CCE9` | `95125912` | `947CC9B1` |

Drawing did not change, so frame times were not measured again.

**Good to know.**

- The engine always lays these cells at 2.5 m, but reports `gridCellM` from the woodland's own options. A save file with that option set to 5 would send 5 with 2.5 m cells, and the floor cues would be ignored. No screen offers that option today. The fix for that would belong in the sender.
- One focused test run ended with the Editor crashing as it closed, after all its results were written. It did not happen again in later runs.

The rest of this page is the original handoff, updated only where Repair 1 changed a fact. Its test counts, walks and frame times are from `e8407ca4f`.

## What the player sees

- **Natural seedlings** of all six species stand on the rack floor at the heights the engine sends. They have no tube and no stake, so they do not look like planted trees.
- **A closed canopy has a darker, cooler floor; a gap has a lighter, warmer one.** The change is soft, and follows the engine's `light`.
- **Bramble and bracken stand where the engine reports cover**, thicker where cover is higher and absent where it is zero.
- **Planted saplings of all six species** are drawn. Pine, birch and alder were skipped before.
- **No new text.** Nothing on screen gives a count or says that a seedling is growing, stalled or dead.

A snapshot without `regeneration` gives today's floor.

## Field by field

| Field | Read as | What the player sees |
|---|---|---|
| `regeneration` missing or null | no report | Today's floor, unchanged |
| `gridCellM` | cell side, 0.5 to 20 m. Null: worked out from the cells | Nothing by itself |
| `cells[].column`, `row`, `centreXM`, `centreZM` | which ground a cell covers | Nothing by itself |
| `cells[].light` | 0 to 1, or no value | Floor brightness, and the brightness of the plants on it |
| `cells[].bramble`, `bracken` | cover 0 to 1, or no value | Bramble and bracken clumps |
| `bands[].speciesId`, `heightM` | engine species ID, metres | Model and height of a small group |
| `bands[].abundance` | abstract amount | 1 to 5 plants stand for the band. Never a count |
| `bands[].represented` | true or false | False is not drawn |
| `bands[].establishYear`, `originYear` | whole years | Only fix the group's place in its cell |
| `bands[].expectedBrowsedFraction`, `browseAssessmentYear` | **not read** | Nothing. They are a forecast, and the floor has no way to show one |
| `naturalPlants[].id`, `speciesId`, `xM`, `zM`, `heightM` | as sent | One plant exactly there |
| `naturalPlants[].rackIndex`, `inBuffer`, `establishYear` | **not read** | Nothing. Buffer plants are drawn like the others |
| `plantedSaplings[].species` | six names | All six drawn, with the shelters sent |

Also logged, for testers only: one `CCF_RACK_REGENERATION` line per walk with the cells, bands, items skipped and a hash of the layout.

**Missing and bad data.** A null is kept as "no value" and never becomes zero. An unknown species is skipped and counted (`unknown=`), and a bad item is skipped and counted (`odd=`) without moving any other. If the whole member cannot be read, or its cells do not agree on one grid, one line is logged and the floor is today's. Marking is not touched in any of these cases.

## From the engine, and chosen for display

| From the engine | Chosen for display (not ecology) |
|---|---|
| Species and height. The tallest plant of a band has the band's height | The other plants of a band are up to 22 % shorter |
| Which cell a band is in | Where in the cell its group stands |
| Which of two bands has more abundance | 1 to 5 plants a band, most at 0.045 per m² and above; at most 9 a cell (more only if a cell has more than 9 bands, one each) and 1,000 a walk |
| The exact place of each `naturalPlants` item | Its facing |
| Cover of bramble and bracken in a cell | 0 to 5 clumps of each in a cell, their size and place; at most 1,000 in a walk |
| `light` of a cell | Tone = square root of `light`, blended between cell centres. The square root keeps the very low values of a closed canopy apart |

Every display choice comes from a hash of the rack, cell, species and years, so the same report gives the same floor on every visit. Groups keep clear of trunks, stumps, planted saplings and the two wheel marks.

`light` is the engine's modelled index. It is not a measured percentage, and nothing in the walk calls it one.

## Decoration that gives way

Where a cell reports a bramble value, even zero, the old decorative bramble is removed and only reported bramble stands. Bracken works the same way. **Decorative ferns also go where bracken is reported**, because from a few steps away a fern reads as bracken. A null value leaves today's decoration in that cell.

The engine sends cells for the walked rack only. The 25 m of woodland round it keeps today's look.

## Model stand-ins

| Species | Model | Exact? |
|---|---|---|
| Sitka spruce, sessile oak, beech | the project's own sapling models | yes |
| Scots pine | Sitka sapling, lighter and yellower | **stand-in** |
| Downy birch | beech sapling, lighter | **stand-in** |
| Common alder | beech sapling, darker | **stand-in** |

A stand-in has the right height and place but the wrong leaf and shape. No asset was imported and no package, scene, prefab or setting changed.

## Changed files

| File | What |
|---|---|
| `Bridge/RackRegeneration.cs` (new) | Reads the member |
| `Bridge/RackFloorCues.cs` (new) | Places seedlings, bramble and bracken |
| `Bridge/RackUndergrowth.cs`, `RackUndergrowthSites.cs` | Draw them with the existing plants, in one drawer without colliders |
| `Bridge/RackYoungForms.cs`, `RackSaplings.cs` | One table of species, models and stand-ins; six planted species |
| `Bridge/RackStand.cs`, `RackGround.cs`, `WoodlandFloor.cs`, `ForestFloor.shader` | Floor light, stored in two unused parts of the floor's vertex colours |
| `Editor/RackRegenerationTests.cs` (new), `Editor/RackSessionTests.cs` | Tests |
| `Editor/Fixtures/RackFloorFixture.json`, `RackLegacyFixture.json` (new, 95 and 74 KB) | Synthetic snapshots. An `Editor` folder is never put in a player |

All paths are under `Assets/ForestPrototype/`.

The log line `CCF_BRIDGE_SAPLINGS` keeps its first fields and gains `sitka= pine= birch= alder=`.

## Tests

| Run | Commit | Result |
|---|---|---|
| Whole EditMode suite, untouched base | `7bcdf472e` | 271 of 271 passed |
| Whole EditMode suite, before Repair 1 | `e8407ca4f` | **325 of 325 passed**, none skipped (271 + 54 new) |

0 compiler errors. No new warning: the player build log names the same files and warning codes as the base's.

**Deliberate breaks:** 18 of 18 caught by a named test, then reverted. They cover field casing, nulls read as zero, zero cover, bands that are not represented, bad items, unknown species, each limit, random placement, the height rule, decoration against the report, fading at the rack edge, a species missing from the table, a floor planted again on refresh, and plants drawn twice. The first 11 ran on `653ceddf6`, the rest on the final commit. The later commit changed only the batching and the 1,000 limit.

## Real walks

Linux player L14, built from `e8407ca4f`, driven with real keys and mouse on a private display. Real host built privately from the sender SHA. Every walk: exit 0, the walk returned, **0 exceptions**.

| Walk | 1280x720 | 1920x1080 |
|---|---|---|
| Synthetic fixture: seven views, a Crop Tree mark, refreshes | passed | passed |
| Legacy payload, no `regeneration` | passed | passed |
| Real host, starter woodland grown on with a gap: mark, undo, refresh | passed | passed |
| Real host, mixed woodland with natural birch and alder: mark, undo | passed | not run |
| Real host, pine woodland with natural pine: mark, undo | passed | not run |
| Real host, Task 1's whole second half: 6 Crop Trees, 6 competitors, 1 Habitat Tree, tablet check, return. The Woodland Map's own check passed | passed | not run |

- The floor is planted once a walk. After a mark and the refreshes that follow it there is still one `CCF_RACK_REGENERATION` line, and the pictures before and after match apart from the mark.
- Separate walks of the same woodland, at both sizes, gave the same layout hash.
- **Legacy payload:** the layout hashes of plants, loose pieces and logs are the same as on the base player, and so are the pictures side by side.
- The engine's `regeneration` member was identical before and after each real walk.

## Frame times

Median ms a frame at 1280x720 (p95 in brackets). Base player and new player in turn, twice each, same view and same payload. The base player ignores the new member.

| Payload | View | Base | New | Difference |
|---|---|---|---|---|
| Synthetic fixture | sunlit gap | 33.2 (35.0), 33.3 (34.5) | 36.0 (38.9), 35.3 (37.2) | +2.5 |
| Synthetic fixture | closed canopy | 30.6 (33.2), 30.5 (33.3) | 31.0 (33.5), 30.8 (32.5) | +0.4 |
| Synthetic fixture | planted saplings | 30.2 (32.1), 30.2 (32.2) | 31.1 (32.6), 32.0 (33.8) | +1.4 |
| Synthetic fixture | natural seedlings | 35.1 (38.1), 35.2 (37.5) | 36.4 (39.1), 36.0 (37.8) | +1.1 |
| Synthetic fixture | bands | 32.5 (34.0), 32.5 (33.9) | 34.3 (35.9), 35.2 (39.6) | +2.3 |
| Synthetic fixture | edge of the gap | 33.5 (35.0), 33.8 (35.2) | 34.4 (36.0), 34.0 (35.6) | +0.6 |
| Synthetic fixture | from the side | 35.4 (37.7), 35.4 (37.1) | 37.3 (39.1), 38.1 (41.0) | +2.3 |
| Real starter woodland, year 0 | sunlit gap | 34.0 (36.3), 34.1 (37.0) | 34.8 (36.8), 38.6 (42.6) | +2.6 |
| Real starter woodland, year 0 | closed canopy | 31.4 (33.4), 31.3 (33.1) | 32.1 (33.9), 32.9 (34.8) | +1.1 |
| Real starter woodland, year 0 | from the side | 37.5 (39.1), 37.7 (39.6) | 38.8 (42.4), 39.9 (41.4) | +1.7 |
| Real starter woodland, grown on with a gap | sunlit gap | 33.8 (35.8), 35.1 (37.5) | 36.9 (38.3), 36.7 (39.3) | +2.4 |
| Real starter woodland, grown on with a gap | closed canopy | 30.9 (32.2), 31.8 (33.6) | 33.3 (35.5), 33.4 (35.1) | +2.0 |
| Real starter woodland, grown on with a gap | from the side | 36.3 (38.1), 36.6 (38.8) | 39.9 (41.8), 39.6 (42.1) | +3.3 |
| Densest real rack (925 bands) | looking north | 32.9 (38.9), 30.3 (32.2) | 36.2 (41.8), 36.3 (38.7) | +4.6 |
| Densest real rack (925 bands) | looking east | 31.6 (33.4), 31.6 (33.9) | 37.0 (39.7), 37.2 (39.5) | +5.5 |

One run each on the densest rack from its edge, median ms: base, first version (L11), final (L14).

| View | Base | First | Final |
|---|---|---|---|
| rack behind the player | 28.3 | 32.0 | 30.0 |
| looking up over the rack | 38.4 | 40.8 | 36.8 |
| looking into the rack | 32.4 | 37.5 | 37.2 |

**Where the cost comes from.** Removing one thing at a time from the densest reply (player L13): floor light costs nothing measurable, bramble and bracken about 3.5 ms, seedlings about 2 ms. The graphics card was only 35 to 40 % busy, so the time is the processor submitting each plant.

**What was done about it.** The first version cost 6 to 7 ms on that rack. All plants, old and new, are now batched by 10 m patches so that Unity can skip those out of view, and the seedling limit went from 1,400 to 1,000. That helps when the player looks up or away, not when the whole thicket is in view. Drawing fewer plants is the next step if this is too slow; the limits are `MostSeedlings` in `RackFloorCues.cs` and `MostPlants` in `RackUndergrowthSites.cs`.

## Decisions for the owner

1. **Ferns go where bracken is reported.** The engine has no fern value, and a fern looks like bracken from a few steps away. If you want ferns kept, it is one line in `RackFloorCues.Contradicts`.
2. **Pine, birch and alder are stand-ins.** Real young models would replace them in one table (`RackYoungForms.Sapling`).
3. **The woodland round the rack keeps today's look**, because the engine sends no cells for it. The light fades out over the last half cell, so there is no line.
4. **The new plants cost frame time**, most on a rack full of regeneration (table above). I kept the fuller look.
5. **Bramble and bracken are not drawn on the worn extraction rack**, even where a cell on it reports cover. Seedlings may stand there between the wheel marks.

## Limits and what was not checked

- One snapshot shows one moment. The floor cannot change during a walk, because the engine does not advance the year while a walk is open.
- In the current engine bramble and bracken always have the same value in a cell, so they appear together.
- A planted sapling whose shelter is not active has no tube, as before this task, so it looks like a natural seedling.
- On the pine stand-in the colour difference from Sitka is slight and shows best close up.
- The base player L07 crashed once at startup in native code (signal 11), right after I had stopped another run and its display. One launch in more than 50, never on a player from this task, and not seen again.
- Not checked: Windows, other graphics cards, and frame times at 1920x1080.
- Seen, not changed: the read-only guide shows "Left-click a Crop Tree Its competitors" twice. The base player does the same.

## Screenshots

`a` sunlit gap, `b` closed canopy, `c` natural seedlings beside sheltered planted saplings, `d` and `e` legacy payload, `f` after a mark and refresh: synthetic fixtures. `g`, `h`, `i`: the real host. Each picture named with its size.
