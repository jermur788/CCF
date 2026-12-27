# Independent Review: 2D Look for the 3D Field Tablet and Tree Inspector

## Reviewed Commit

- **Head under review**: `275e7a4b8c5a9078e1550dca9063f0191c5315c0` (docs/handoff commit)
- **Last code commit**: `fe06dbb26e66d196a82ee5d0ba8c6540fe80e21e`
- **Approved base**: `7f4ba6da4e75179eeb675ddecd1739698b107ebd`
- **Player tested**: `CCF-S1-20261226-L92-fe06dbb-Linux-x64` (`CCF.x86_64`) against the real 2D host (`sitkap1-ui.dll`)

---

## Summary of What Was Run and Seen

### Live Player Walks (Independent Harness, Real 2D Host)

Ran **10 independent walks** against the real 2D host across 5 walk scenarios at both **1920×1080** and **1280×720**, capturing and visually inspecting **172 screenshots** at actual size (`86` at `1920×1080`, `86` at `1280×720`). Every walk exited cleanly (`exit=0`, `state=released`, `unlocks=1`) with **0 Unity exceptions** across all 10 `Player.log` files.

| Walk Scenario | 1920×1080 Shots | 1280×720 Shots | Exceptions | What Was Exercised |
|---|---:|---:|---:|---|
| `opening` (Scenario 1, Rack 1 opening walk) | 19 | 19 | 0 | Tree Inspector on Crop (`Tree 99`), Habitat (`Tree 122`), Marked-to-fell (`Tree 93`), and unmarked (`Tree 95`/`96`) trees; `E` switch/same-trunk/empty-ground close; `Esc` close; fast `E` toggle; live spraying with Inspector open; clearing and re-marking a Crop Tree with its card open; separate competitor list (`Left-click`); `R` HUD modes (Field Frame / Minimal Sight / Hidden); raising tablet after marking in Portrait and Straight-on |
| `second` (Scenario 1, Rack 1 second-half walk) | 40 | 40 | 0 | All 4 tablet holds × 2 sizes (`Portrait 90°`, `Straight on`, `Angled towards`, `Angled away` × `Expanded` / `Compact`); opening zoom, zoomed in (`×5.5`), dragged pan, whole rack (`×1.0`) pill clearance; panned badge near top pills; Wider view (`All racks`) and `This rack`; Active-half dashed outline & Suggested rings; Work Plan tab & pagination (`1/2`, `2/2`, `Previous`); two headings (`N 000°` vs `SE 114°`); walking with tablet raised; `R` HUD modes and `M` guide fold while raised; hovering and clicking all 5 moved badges (`#1`–`#5`, including fell-marked `#1 Tree 57`) + `Clear pick` |
| `mixed` (Scenario 2, Rack 2 mixed species) | 16 | 16 | 0 | Mixed species crowns (Sitka spruce, Sessile oak, Silver birch, Scots pine); Crop Tree (`Tree 92`) whose Competitor #3 is also a Crop Tree (`Tree 95`, Sessile oak); Tree Inspector on both; rapid stationary hover burst on left and right sides of Badge 3 (`04a-*-f0..f3`, `04b-*-f0..f5`); clicking Badge 3 (`Tree 95`) and Badge 5 (`Tree 92`) |
| `steep` (Scenario 2, Rack 2 80 m slope) | 8 | 8 | 0 | Tree Inspector on `Tree 145` (Competitor #1 `Tree 149` is a Habitat Tree with Badge 1 shown on top of its green `H` ring); whole 80 m rack in Portrait Compact, Straight Expanded, Wider view, Angled towards/away Compact — full rack length (`10 m`–`80 m`) clear of top pills |
| `dead` (Scenario 2, Rack 1 read-only standing dead) | 3 | 3 | 0 | Tree Inspector on standing dead Scots pine (`Rack 1 · Tree 99`: `SCOTS PINE · STANDING DEAD`, size boxes, `Standing dead`, `E · Close`); read-only Field Tablet in Portrait & Straight-on with dead tree `IN SIGHT` and `Read only` in footer |
| **Total** | **86** | **86** | **0** | **10 walks, 172 screenshots** |

### Host-Fact Parity Check

Compared displayed tree identity, species, status chip, diameter, height, crown radius, competitor rank order, stem-form icon, height-comparison icon, and distance against live `GET /api/unity-bridge/snapshot` JSONs for 5 Crop Trees (`MA-A-0099`, `MA-A-0065`, `MA-B-0092`, `MA-B-0095`, `MA-B-0145`) and 1 standing dead tree (`MA-A-0099`, Scenario 2). All displayed data values and badge icon codes matched the 2D `fieldTagData` rules (`git show 837a67863:Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/map-key.js`) 100%, and all 5 badges on `MA-A-0065` hovered/clicked to their exact trees (`Tree 57`, `Tree 67`, `Tree 62`, `Tree 73`, `Tree 72`) at both 1920×1080 and 1280×720.

### Code, Asset, Test, Fence, and Frame-Time Audits

- **Fence & Git hygiene**: Confirmed detached `HEAD = 275e7a4b8c5a9078e1550dca9063f0191c5315c0`. All changed paths fall strictly inside `Assets/ForestPrototype/Bridge/**`, `Assets/ForestPrototype/Editor/**`, and `Docs/Handoffs/MultiRack-Simulation-20261226/2d-look-tablet-inspector/**`. No scenes, prefabs, ProjectSettings, packages, `Tools/`, save format, or bridge calls changed. All 7 commits end with `Executed-By: anthropic/claude-opus-5.5/high`. Privacy scan clean on text diff and commit logs; all 16 committed handoff JPEGs verified stripped of EXIF/ICC/text metadata; `git diff --check` clean on code/docs.
- **Assets & Provenance**: All 18 crown PNGs (`Assets/ForestPrototype/Bridge/Resources/TabletCrowns/*.png`) are SHA-256 byte-identical to `837a67863:Tools/MultiRackSitkaP1Lab/src/Ui/multi/art/crowns/`, 256×256 RGBA, with mipmaps and `alphaIsTransparency: 1` enabled in `.meta`. All 2,794 repository `.meta` GUIDs are unique. All 6 TTF fonts (`TabletFonts/*.ttf`) are static (non-variable), both OFL licence files (`OFL-Figtree.txt`, `OFL-Newsreader.txt`) match `837a67863` by SHA-256, `PROVENANCE.md` is present in both folders, and total asset size is 2,764,280 bytes.
- **Display-only & wording check**: Read the entire code diff (`RackMapInk.cs`, `RackWalkHud.cs`, `RackTablet.cs`, `RackHudState.cs`, `RackMaps.cs`, `RackInk.cs`, `RackTabletView.cs`, `RackStand.cs`, `WalkOverlays.uss`, and all test files). Unity computes no rank, score, or crowding value; no `"Rivals"` string appears in UI; `"Fell"` is in the key; `"Marked to fell"` is used as the status on both screens; names follow `"Rack N · Tree M"`. Palette (`#12302b`, `#17372f`, `#10231f`, `#eef3e6`, `#f2d472`), fonts (Newsreader headings/figures, Figtree body), black HUD bars, and guide panel match the approved mockup.
- **Tests & builder evidence**: Audited `final2.xml` (811/811 passed, including 47 new tests), `mutants_look.py` + `mutant-look-0..9.xml` (all 10 mutations genuine and caught), `neg-pills.xml` (4/4 pill tests fail when `PillBand = 0`), edited existing tests (`RackTabletTests.cs`, `RackHudTests.cs`, `RackFirstWalkTests.cs` — none weakened), L92 build log (`final2.log`: 0 compiler warnings/errors in changed files), all 67 builder `Player.log`s (0 exceptions), and recomputed frame-time medians/p95 from raw L88 vs L91 `timing.json` and `CCF_TICK` logs (1080p tablet 18.83 → 18.85 ms, whole-rack 19.33 → 19.21 ms; 720p tablet 14.81 → 14.63 ms, whole-rack 15.84 → 14.44 ms — no frame-rate loss).

### What Looked Strong

- **Tree Inspector** matches the approved mockup closely across Crop, Habitat, Marked-to-fell, unmarked, and standing-dead trees at both 1920×1080 and 1280×720, stays clear of the aim point, and preserves all `E`/`Esc`/spraying/live-update/competitor-list behaviour.
- **Tablet map rendering** (2D top-down crowns by species at real crown radius, north-up orientation with rotating player arrow, dashed competitor rings, leader lines, Fell/Habitat/Crop marks coexisting with all 5 competitor badges, whole-rack clearance below top pills including the 80 m steep slope, Wider view, and Work Plan pagination) looks crisp and faithful to the 2D game.

---

## Findings

### Finding 1 — Tablet details card overflows vertically, overlapping text/chips and clipping symbol-key icons behind the footer

- **Severity**: High — **BLOCKING**
- **Violated requirements**: *"Every icon that can appear is named in a key"* and *"Nothing overlaps, clips or covers the aim point; text readable at 1280x720"*.
- **Files and lines**:
  - `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss:138-195` (`.tablet-card`, `.tablet-tree`, `.tablet-stats`, `.tablet-form`, `.tablet-note`, `.tablet-row`, `.tablet-symbols`)
  - `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss:210-211` (`.portrait .tablet-map { height: 350px; }`)
  - `Assets/ForestPrototype/Bridge/RackTablet.cs:1066-1230` (`TabletCard`)
- **Cause**: `.tablet-card` has a fixed vertical budget of `421px` in Landscape (`500 - 45 - 34`) and only `371px` in Portrait (`800 - 45 - 350 - 34`). None of the card's vertical children set `flex-shrink: 0`, and their combined natural height when displaying a tree (portrait + status chip + stat boxes + form line + optional competitor note) alongside a 5-row competitor list and a 1–2 line symbol key is roughly `390–455px`. Yoga compresses `.tablet-tree`, `.tablet-form`, and `.tablet-row`, and clips the bottom of `.tablet-symbols` behind `.tablet-footer`.
- **How to reproduce**:
  1. **Portrait (default hold on `T`) — no click needed**: Start the Scenario 1 opening walk (`1920×1080` or `1280×720`), mark `Rack 1 · Tree 99` as Crop and `Tree 93` to fell, aim at `Tree 99` so it is `IN SIGHT`, and press `T` (`Portrait 90°`).
     - Observed (`review/shots/opening-1920x1080/15a-tablet-portrait-crop99-in-sight.png`, `review/shots/opening-1280x720/15a-tablet-portrait-crop99-in-sight.png`): the `C · Crop Tree` chip's bottom border is cut off by the `Diameter` box, rows 1–5 are crushed together with zero gap, and **`▼ Shorter` is completely clipped behind the footer** even though Badges 2, 3, 4, and 5 right above it display `▼`.
  2. **Portrait with any competitor picked**: In the opening walk or second-half walk (`1920×1080` or `1280×720`), click any competitor badge on the Portrait map (e.g., Badge 1 `Tree 93` or `Tree 57`).
     - Observed (`review/shots/opening-1920x1080/15c-tablet-portrait-picked-comp1.png`, `review/shots/second-1920x1080/20-badge-1-hover.png`, `review/shots/second-1920x1080/21-badge-1-click.png` through `21-badge-5-click.png`, `review/shots/second-1280x720/21-badge-1-click.png` through `21-badge-5-click.png`): the `X · Marked to fell` / `No mark` chip is half-buried behind the `Diameter` box, `Competitors of Tree 99` / `Tree 65` touches row 1, all 5 rows are crushed together, and in `opening` `▼ Shorter` is clipped behind the footer.
  3. **Landscape (`Straight on`) with a competitor picked**: Switch to `Straight on` (`G`) and pick `Rack 1 · Tree 93` (opening walk) or `Rack 2 · Tree 95` / `Tree 92` (Scenario 2 mixed walk).
     - Observed (`review/shots/opening-1920x1080/15d-tablet-straight-after-marks.png`, `review/shots/opening-1280x720/15d-tablet-straight-after-marks.png`): `· Coarse branching` overlaps directly on top of `Competitor 1 of Rack 1 · Tree 99`, `X · Marked to fell` is clipped at the bottom, rows 1–5 are crushed together, and **all three height icons (`▲ Taller`, `● Level`, `▼ Shorter`) are completely clipped/missing** from the symbol key (only `Straight / Sweep / Forked / Coarse` remain).
     - Observed (`review/shots/mixed-1920x1080/04a-hover-crop-badge3-left-f0.png`, `04b-hover-crop-badge3-right-f0.png`, `05-click-crop-badge3.png`): `· Straight bole` / `· Minor sweep` overlaps `Competitor 3 of Rack 2 · Tree 92` / `Competitor 5 of Rack 2 · Tree 95`, `C · Crop Tree` is clipped at the bottom, and **`▼ Shorter` is clipped behind the footer** even though Badges 1, 4, and 5 display `▼`.

---

### Finding 2 — Stationary hover on a Crop-Tree competitor badge oscillates every frame and renders torn map/card state

- **Severity**: High — **BLOCKING**
- **Violated requirements**: *"Pointing at or clicking a badge gives the tree it belongs to, even when the badge has moved"* and *"All five show whenever their trees are in view, including trees marked to fell and trees that are Crop Trees"*.
- **Files and lines**:
  - `Assets/ForestPrototype/Bridge/RackTablet.cs:343` (`MapInput`)
  - `Assets/ForestPrototype/Bridge/RackTablet.cs:370-373` (`FocusCrop`, `PlaceTags`, `ShowCard`)
  - `Assets/ForestPrototype/Bridge/RackTablet.cs:489-499` (`FocusCrop`)
- **Cause**: `FocusCrop()` switches the map's focused Crop Tree immediately on **hover** (`foreach (var id in new[] { hovered, picked })`). When Crop Tree A's competitor badge `k` belongs to another Crop Tree B, hovering that badge sets `hovered = B`, which immediately makes `FocusCrop()` switch focus to B and re-run `PlaceTags()` for B's competitors — replacing the badges under the pointer. When B's newly placed badge for A (or another nearby tree) lands under the same stationary pointer coordinates (as happens on the left side of Badge 3 between `Rack 2 · Tree 92` and `Rack 2 · Tree 95`), the next frame's `Pick` hits A's badge, flipping `hovered` and `FocusCrop()` back to A in an infinite loop. Because UI Toolkit redraws elements asynchronously, the player sees **rapid oscillation and torn/split-brain frames** where one tree's card header is paired with the other tree's competitor list and duplicate hybrid badges appear on the map.
- **How to reproduce**:
  1. Start Scenario 2 (`mixed` walk, Rack 2, `1920×1080` or `1280×720`).
  2. Mark `Rack 2 · Tree 92` (Sitka spruce) and its Competitor #3 `Rack 2 · Tree 95` (Sessile oak) both as Crop Trees.
  3. Raise the Field Tablet (`Straight on`, `×4.0` zoom) with `Tree 92` focused and move the cursor onto the left half of Badge 3 (`Tree 95`) and leave the mouse completely stationary.
  4. Observed (`review/shots/mixed-1920x1080/04a-hover-crop-badge3-left-f0.png`, `f1.png`, `f3.png`; `review/shots/mixed-1280x720/04a-hover-crop-badge3-left-f0.png`, `f1.png`, `f3.png`): with no mouse movement, consecutive frames alternate with large pixel diffs (`mean=2.942, max=230` at 1080p; `mean=2.503, max=225` at 720p):
     - `f0`: `Rack 2 · Tree 92` card + `Tree 92` competitors.
     - `f1`: `Rack 2 · Tree 92` header + **`Tree 95`'s competitors** + duplicate hybrid badges (`2, 3, 2, 3, 4`) on the map.
     - `f3`: `Rack 2 · Tree 95` header + **`Tree 92`'s competitors** + duplicate hybrid badges (`1, 4, 5, 5, 1`) on the map.
- **Suggested fix direction**: Drive `FocusCrop()` from `picked` (click) rather than `hovered`, or keep the current focused Crop Tree stable while the pointer hovers over its badges, so hovering a Crop-Tree competitor badge previews that tree cleanly on the card without ripping its badge out from under the cursor.

---

### Finding 3 — Dangling middot before wrapped defect note in Tree Inspector

- **Severity**: Low — **NOTE**
- **File and line**: `Assets/ForestPrototype/Bridge/RackWalkHud.cs:552-553` (compare `Assets/ForestPrototype/Bridge/RackTablet.cs:1146`).
- **Details**: The Tree Inspector adds `"·"` and `tree.Defect` as two separate `Label` elements inside the wrapping `.inspection-form` row. When the defect note (`Coarse branching`, `Forked stem`, `Minor sweep`, or `Straight bole` at 720p) wraps to line 2, `"·"` stays stranded at the end of line 1 (`Stem form Class C · Crown Dominant ·` / `Coarse branching`). Joining `"· " + tree.Defect` into one `Label` (as `RackTablet.cs:1146` already does) avoids the dangling punctuation.
- **How to reproduce**: Inspect any tree with a defect note at `1920×1080` or `1280×720` (e.g., `review/shots/opening-1920x1080/03-insp-switched.png`, `12-insp-fell.png`, `13-insp-habitat.png`, `review/shots/second-1280x720/01-insp-crop-65.png`).

---

### Finding 4 — Compact angled holds at 1280×720 soften small tablet figures and symbol-key labels

- **Severity**: Low — **NOTE**
- **Files and lines**: `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss:165-195` (rendered onto the existing Compact angled 3D tablet pose in `Assets/ForestPrototype/Bridge/RackTabletBody.cs`, untouched).
- **Details**: At `1280×720`, `Expanded` holds (`Portrait 90°`, `Straight on`) and the Tree Inspector are clear and readable, and `Compact` `Portrait 90°` / `Straight on` remain legible. In the smallest perspective-foreshortened holds (`Angled towards` + `Compact` and `Angled away` + `Compact` at `1280×720`), the 800×500 tablet screen maps to ~460×290 screen pixels tilted in 3D, making `12.5px` symbol-key labels and `14px` competitor diameter/distance columns soft (`review/shots/second-1280x720/02-hold-towards-small.png`, `02-hold-away-small.png`, `review/shots/steep-1280x720/07-steep-towards-small.png`, `08-steep-away-small.png`). Players can press `B` to expand, so this is an optional polish note rather than blocking.

---

### Finding 5 — Minor copy, code-hygiene, doc, and test-coverage polish

- **Severity**: Low — **NOTE**
- **Details**:
  1. **Stat-box kicker casing vs mockup**: `Assets/ForestPrototype/Bridge/RackTablet.cs:1082` (`"Diameter"`, `"Height"`, `"Crown r."`) and `Assets/ForestPrototype/Bridge/RackWalkHud.cs:539-541` (`"Diameter"`, `"Height"`, `"Crown radius"`) use title case, whereas the approved mockup uses uppercase (`DIAMETER`, `HEIGHT`, `CROWN R.` / `CROWN RADIUS`).
  2. **Minor dead/redundant code**:
     - `Assets/ForestPrototype/Bridge/RackTablet.cs:1043, 1144-1147`: `formWords` allocates 7 `Label`s, but indices 5 and 6 are always assigned `""` and hidden.
     - `Assets/ForestPrototype/Bridge/RackTablet.cs:1127-1130`: `Show(portrait, true)` is immediately overwritten by `Show(portrait, picture)`.
     - `Assets/ForestPrototype/Bridge/RackTablet.cs:113`: adds unused USS class `"tablet-brand"`.
     - `Assets/ForestPrototype/Bridge/RackTablet.cs:545-549`: `TagPosition` starts `distance = 0`, evaluating the identical zero-offset box 24 times (once per direction).
  3. **Handoff doc inaccuracy**: `Docs/Handoffs/MultiRack-Simulation-20261226/2d-look-tablet-inspector/HANDOFF.md:48` describes Suggested trees as "dashed gold rings", whereas the implementation (`RackTablet.cs:717, 742`) and map key draw solid amber rings (matching the 2D game).
  4. **Pre-existing wording outside the two restyled screens**: Minimal Sight HUD bar (`Assets/ForestPrototype/Bridge/RackWalkHud.cs:258`, untouched by this commit) still displays `"Marked to Fell"` via `RackStand.Label(s.Spray)`; both restyled screens correctly display `"Marked to fell"`.
  5. **Suggested regression tests**: Add EditMode tests asserting (a) `.tablet-card` content fits inside both Landscape (`421px`) and Portrait (`371px`) card heights with a picked/in-sight tree, wrapped defect, competitor note, 5 rows, and all 7 symbol-key entries without overlap or clipping, and (b) hovering a competitor badge that is itself a Crop Tree does not switch `FocusCrop` / displace the hovered badge under a stationary pointer.

---

## What Could Not Be Checked

- **Windows and macOS builds**: Only the Linux x64 player (`CCF-S1-20261226-L92-fe06dbb-Linux-x64`) was run.
- **Waiting and empty competitor messages in the live player**: Against the live 2D host, ranks were always populated before the Inspector/Tablet opened; those two fallback states were verified via code inspection and `RackTabletLookTests.cs` / `RackHudTests.cs`.
- **Gamepad hardware and non-16:9 / >1080p resolutions**: Tested keyboard + mouse at `1920×1080` and `1280×720`.
- **Fresh frame-time benchmark on L92**: Verified L88 vs L91 raw `timing.json` and `CCF_TICK` samples from the builder's runs (L92 changed layout only from L91); did not run a separate timing benchmark on L92.
- **Re-running Unity Editor EditMode tests in the detached checkout**: The detached checkout has no Unity `Library`; audited `final2.xml`, `mutant-look-0..9.xml`, `neg-pills.xml`, `mutants_look.py`, and `final2.log` directly.

NEEDS CHANGES
