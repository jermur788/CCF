# Field Tablet and Tree Inspector · Option A

Local branch `feat/unity-3d-option-a-tablet-inspector-20261226` from `f57ee2d41becfe5abaa459b63791ead44523e2ec`. Last code `3c4082a7e1fdc2402ed7fd0b3bbb9d2ed062a1da`. Review and integration remain outstanding.

## What changed

- `5e4666e9a` adds 24 drawings, import metadata and the per-file source table under `Assets/ForestPrototype/Bridge/Resources/TreePortraits`.
- `fd172e0b1` draws a light notebook page on the existing glass and a right-hand Inspector. The map uses the snapshot’s east and north axes. The heading arrow and bearing follow the camera. The list and numbered map markers use the ranks supplied by the engine.
- `0ab539c10` addresses the first player's portrait title and column wrapping, crowded map symbols, bearing and clearance over the bottom controls during coaching.
- `c405c5ca2` updates the display copy in `RackCoach.cs` because the guide shown alongside the tablet supplies the old competitor wording and abbreviated identifiers. An intermediate full run caught a mismatch between authored and rendered text. The guide now supplies the intended text directly, and the original full-explanation assertion remains intact.
- `3c4082a7e` reduces glyph size when zoomed right out, keeps the selection brackets under the glyphs and gives the uncoached Inspector extra clearance above the key strip.

The runtime files under `Assets/ForestPrototype/Bridge` are `RackCoach.cs`, `RackTablet.cs`, `RackTabletView.cs`, `RackMapInk.cs`, `RackWalkHud.cs`, `RackHudState.cs`, `RackStand.cs` and `Resources/WalkOverlays.uss`. Tests are in `Editor/RackFirstWalkTests.cs`, `Editor/RackTabletTests.cs`, `Editor/RackGuidePanelTests.cs` and `Editor/RackHudTests.cs` under `Assets/ForestPrototype`. The Inspector carries an inspected tree’s facts together. Its cache follows tree, rank set and mark changes. No input, marking, scoring, simulation, save, bridge request, package, scene, prefab or grip change.

The mockup’s landscape layout fits the map on the left and the key and competitors on the right. The upright hold stacks them and makes room for Inspect, Work Plan and the lowering hint by omitting the repeated Field Tablet title. The real map retains crown sizes, the suggestion rings and rack boundaries. The letter and slash symbols distinguish marks without colour. In dense views the layer gives the player and marks priority over rank bubbles. The list retains the numbers and names. The compact holds give less physical space to the text. B expands the page. A coached Crop Tree uses a smaller portrait and tighter spacing to keep all five rows, notes and spray controls visible.

## Evidence and limits

Evidence is relative to `Verification/Unity3D-OptionA-20261226`. The real 2D host and the artwork come from `837a67863c6f4f61640952eb6cd8648adc689874` on the 2D integration line. The isolated Release host build returned zero warnings and errors. The test walks use disposable sessions.

Unity 6000.6.0f1 could import the SVGs with the installed module. Texture renders lost detail compared with Chromium, including foliage and branches. See `portraits/unity-pairs.png` and `logs/compare-svg2`. Chromium rendered the transparent 144 × 180 PNGs from `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/tree-illustrations.js`. All 24 Unity texture readbacks matched the browser on notebook paper, with zero RGB difference (`portraits/import-pairs.png`, `logs/compare-png`). `PORTRAIT-SIZE.md` records 819,546 repository bytes including metadata and provenance, 752,480 of them PNGs. Imported player texture payload is 2,488,320 bytes for 24 single-level RGBA32 textures before packaging and object metadata.

Habitat takes precedence over Crop, then a positive lift count selects pruned, otherwise woodland. Dead and unknown trees have no drawing. The walk lacks a pruning record and per-tree age. Live lifts are zero, so a previously pruned tree without a Crop or Habitat mark uses woodland. The pruned path was exercised in tests. No age is inferred. Only a living Crop Tree in this rack gets a display list from the existing in-memory rank data. An outstanding list and a returned empty list have different messages. The measurements beside each competitor are its DBH and horizontal distance between trunks on the X/Z plane. No local crowding estimate is made.

## Walk checks

- [x] Raise and lower with T. The guide remains beside the tablet, with the lowering prompt, draft counts and READ ONLY visible. There is no fixed right-hand map.
- [x] G cycles portrait, straight, angled towards and angled away. B toggles each size. The existing hand and case are retained.
- [x] Compare north with an eastward heading from the same spot by lowering, turning and raising. North stays up. Tab switches between using the map and walking with WASD. The original controller holds the look direction while raised.
- [x] Zoom both ways, drag, pan with keys, point, click to keep a tree, widen to all racks, and inspect both Work Plan pages.
- [x] On the opening walk, E on Tree 99, E on Tree 93 to switch, E again to dismiss. Reopen, Esc to dismiss. Inspect while painting Crop, Fell and Habitat. Left-click the Crop Tree for the separate list. Look down at clear ground and press E to dismiss.
- [x] On the Scenario 2 hillside after three years, inspect the standing dead Scots pine, Rack 1 · Tree 99. The read-only walk shows no portrait, guessed form or spray prompt.

### Automated checks

The comparison starts with 742/742 in `logs/base.xml`. Five headings, six species with four drawings each, absence of portraits, switched and closed cards, displayed facts, missing and empty lists and engine rank gaps have test coverage. The rank fixture sends 5 and 2 out of order. The smaller, more distant tree must still display as 2. In a disposable negative run the arrow was locked north, Habitat precedence bypassed, the Inspector rank forced to 1, the waiting text removed and a stale sheet returned after closing. Fourteen of 16 failed including each targeted fault (`logs/mutations.xml`). Restoring the code gave 23/23 targeted passes in `logs/notebook.xml`. Temporary mutations and import probes are absent from the branch.

The final full EditMode run on the last code commit passed 757/757 with no skipped or inconclusive tests (`logs/fullL87.xml`). The Editor log had the same 91 distinct asset diagnostics as the baseline, ignoring line numbers. The release log had 90, all present on the baseline. This includes pre-existing compiler warnings. The Editor also reports the existing walk style scale warning. The release package check passed, with all 24 PNGs in the asset list. The executable relative to the build store is `OptionA-20261226/CCF-S1-20261226-L87-3c4082a-Linux-x64/CCF.x86_64`. It needs the normal registered rack walk from the host.

To repeat in the Editor, use 6000.6.0f1, open Test Runner, select EditMode and Run All. For a player check, open a fresh starter rack with the real host, follow the inputs above and compare the two trees, marks, guide and controls. In the first half, the bridge’s list for the painted Tree 99 was 93, 96, 95, 101, 103 in rank order. The first two measured 23.8 and 24.0 cm. In the second half check the uncoached Tree 65 at the starting position. The slope uses the working mixed forest after year three.

### Screenshots

Full-resolution PNGs are in `before/` (L84) and `after/` (L87). Each set includes `1280x720-` and `1920x1080-` files. Use the `pages-plan` and `pages-next` pair for pagination. The initial L84 second-half pass missed some button centres, so the separate pages pass captures them at the correct coordinates. Interrupted L84 and L87 capture sessions were retained separately and rerun from fresh disposable walks. The earlier L85 and L86 images are exploratory only.

| View | L84 | L87 |
| --- | --- | --- |
| 720p map | [Before](before-1280x720-second-north.jpg) | [After](after-1280x720-second-north.jpg) |
| 720p Inspector | [Before](before-1280x720-opening-crop.jpg) | [After](after-1280x720-opening-crop.jpg) |
| 1080p map | [Before](before-1920x1080-second-north.jpg) | [After](after-1920x1080-second-north.jpg) |
| 1080p Inspector | [Before](before-1920x1080-opening-crop.jpg) | [After](after-1920x1080-opening-crop.jpg) |

Also included are [Habitat](after-1280x720-opening-habitat.jpg), [Fell](after-1280x720-opening-fell.jpg), [the separate list](after-1280x720-opening-list.jpg), [compact portrait](after-1280x720-second-portrait-small.jpg), [map pick](after-1280x720-second-pick.jpg), [the dead pine](after-1920x1080-slope-dead.jpg), [second heading](after-1920x1080-second-turn.jpg) and [Work Plan](after-1920x1080-second-plan.jpg).

Reviewed all 74 PNGs per build and the 16 smaller JPEGs here. At both resolutions the final map stayed north-up at 000° and 069°. Movement with the tablet raised changed the recorded position by 1.09 m at 720p and 0.85 m at 1080p. The five competitor names, guide, lowering hint and footer fit the compact portrait. The Inspector left the sight and spray controls clear with and without coaching. At whole-rack scale the symbols are deliberately small. Zooming in separates nearby crowns and makes room for more rank bubbles.

### Frame times

Each cell gives median / 95th percentile in milliseconds. Use the same second-half stand facing Tree 65 from X 10 m, Z 23 m. Warm both panels first and allow 1.5 s after switching, then sample five seconds per state. The benchmark Vulkan layer timestamps present calls and skips the nested display’s final software copy. These numbers measure the player workload and exclude display latency. Screenshots used normal presentation. Raw intervals and counts are under `runs/*-bench-*/Player.log` and `timing.json`.

| Resolution and order | Build | Neither | Inspector | Tablet |
| --- | --- | ---: | ---: | ---: |
| 1280 × 720, first | L84 | 10.412 / 11.112 | 10.440 / 11.058 | 11.715 / 12.305 |
| 1280 × 720, second | L87 | 10.447 / 11.034 | 10.551 / 11.167 | 11.615 / 12.223 |
| 1920 × 1080, first | L84 | 13.779 / 14.421 | 14.030 / 15.061 | 16.858 / 17.506 |
| 1920 × 1080, second | L87 | 15.434 / 16.104 | 15.446 / 16.031 | 17.304 / 18.019 |
| 1920 × 1080 repeat, first | L87 | 13.566 / 14.228 | 13.613 / 14.587 | 16.822 / 17.403 |
| 1920 × 1080 repeat, second | L84 | 15.361 / 15.935 | 15.434 / 16.207 | 17.852 / 18.563 |

At 720p the largest median change was 0.111 ms. At 1080p the second run was slower in both orders, including with both panels shut. There was no consistent loss attributable to this display change. All 22 completed comparison sessions exited normally and released their walk. The 33 player logs including earlier builds and interrupted attempts contained zero exceptions. Both builds report the same stripped post-processing shader messages.

### Boundaries

This covers the two requested 16:9 sizes on one Linux Vulkan machine. Other aspect ratios, platforms, long play sessions, timing on a physical display, every possible tree and mark combination in the player, and end-to-end save/load, harvesting and construction were outside this display check. The tests cover missing ranks, unknown species and positive pruning history. These were not forced into the live bridge. No user save or installed playtest was used. Git scope, diff whitespace, message trailers and image metadata were checked locally. No publication or integration was performed.
