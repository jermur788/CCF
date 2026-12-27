# Independent Review (Round 2): 2D Look for the 3D Field Tablet and Tree Inspector

## Reviewed Commit

- **Head under review**: `52b032c08982dd2fe1cbe1eca2f58c81f4f2abce` (docs/handoff commit)
- **Last code commit**: `38927f6975f6533eec35868cdc1cf73a4b85cec7`
- **First reviewed commit**: `275e7a4b8c5a9078e1550dca9063f0191c5315c0`
- **Approved base**: `7f4ba6da4e75179eeb675ddecd1739698b107ebd`
- **Player tested**: `CCF-S1-20261226-L99-38927f6-Linux-x64` (`CCF.x86_64`) against the real 2D host (`sitkap1-ui.dll`)

---

## Summary of What Was Run and Seen

### Live Player Walks (Independent Harness, Real 2D Host)

Ran **10 independent walks** against the real 2D host across 5 walk scenarios at both **1920x1080** and **1280x720**, capturing **340 screenshots** (`170` at `1920x1080`, `170` at `1280x720`) and inspecting them at actual size, line by line on the details side. Every walk exited cleanly (`exit=0`, `state=released`, `unlocks=1`) with **0 Unity exceptions** across all 10 `Player.log` files. Across all 10 walks, the player logged **250 `CCF_TABLET_FIT` lines** with **0 faults** (smallest spare space: `26.7` panel units, upright at `1280x720` with `Rack 2 · Tree 95` picked, 2-line stem form including `· Competitor 3 of Tree 92`, 5 rows, and 5-icon symbol key).

| Walk Scenario | 1920x1080 Shots | 1280x720 Shots | `CCF_TABLET_FIT` (Faults) | Exceptions | What Was Exercised |
|---|---:|---:|---:|---:|---|
| `mixed` (Scenario 2, Rack 2 mixed species) | 52 | 52 | 52 (0) | 0 | Mutual Crop Tree pair `Rack 2 · Tree 92` <-> `Rack 2 · Tree 95`: 5 stationary 6-frame bursts per resolution (Badge 3 left, Badge 3 right, still after click, two trunks); picking feel (move off after click, click another badge `Tree 96`, zoom in/out and switch all 4 holds while picked, `Clear pick`, empty-ground click at 720p, lower/raise tablet reset); live European beech (`Rack 2 · Tree 70`); whole rack and `Wider view`; uncoached Inspector on `Tree 92` |
| `opening` (Scenario 1, Rack 1 opening walk) | 22 | 22 | 13 (0) | 0 | Exact repro of First Review Finding 1 (`Portrait 90°` with `Tree 99` `IN SIGHT`, `Portrait 90°` and `Straight on` with `Tree 93` `Marked to fell` + `Coarse branching`, unmarked `Tree 96`, `Clear pick`); coached Inspector on unmarked, Crop, Fell, and Habitat trees; fast `E`, switch, same-trunk close, `Esc` close, empty-ground `E` close; live spraying, clear, and re-mark with Inspector open; separate competitor list (`Left-click`); `R` HUD modes |
| `second` (Scenario 1, Rack 1 second-half walk) | 58 | 58 | 147 (0) | 0 | All 4 holds x 2 sizes (`Portrait 90°`, `Straight on`, `Angled towards`, `Angled away` x `Expanded` / `Compact`) with `Tree 65` `IN SIGHT` in all 8, and `ON THE MAP` hover + `MAP PICK` in all 7 map-hit poses (`Portrait Expanded` and all 6 landscape poses); competitor note (`· Competitor 3 of Tree 69` in `Towards Compact`, `· Competitor 5 of Tree 88` on `Tree 84` in both `Straight on` and `Portrait 90°`); whole-rack pill clearance (`Portrait` and `Straight`, big and small); `Wider view` (`All racks`) and `This rack`; `Work Plan` (`1/2`, `2/2`, `Previous`); two headings (`SW 212°` / `SE 114°`, north up); walking raised; zoom, drag pan, WASD pan; `R` HUD modes and `M` guide fold; all 5 badges of `Tree 65` (`#1 Tree 57` Fell through `#5 Tree 72`) hovered and clicked |
| `steep` (Scenario 2, Rack 2 80 m slope) | 35 | 35 | 34 (0) | 0 | Second independent mutual Crop Tree pair `Rack 2 · Tree 145` <-> `Rack 2 · Tree 138` plus live European beech Habitat Tree `Rack 2 · Tree 149`: 4 stationary 6-frame bursts per resolution (badge hover, still after click, both Crop/Habitat trunks); whole 80 m rack (`10 m`–`80 m`) pill clearance in 310-unit `Portrait Compact`, `Portrait Expanded`, and `Straight Expanded`; 3-rack `Wider view`; `Towards Compact` and `Away Compact`; uncoached Inspector on `Tree 145` |
| `dead` (Scenario 2, Rack 1 read-only standing dead) | 3 | 3 | 4 (0) | 0 | Standing dead Scots pine (`Rack 1 · Tree 99`) in Tree Inspector (`SCOTS PINE · STANDING DEAD`, uppercase size boxes, `Standing dead`, `E · Close`) and read-only Field Tablet (`Portrait 90°` and `Straight on`, `IN SIGHT`, `Read only` in footer) |
| **Total** | **170** | **170** | **250 (0)** | **0** | **10 walks, 340 screenshots, 18 stationary bursts (108 burst frames)** |

### Host-Fact Parity Check

Compared displayed species, status chip, diameter, height, crown radius, stem form, vigour, defect note, competitor ranks, badge icons, and distances against live `GET /api/unity-bridge/rack-snapshot` JSONs for `MA-A-0099`, `MA-A-0065`, `MA-B-0092`, `MA-B-0095`, `MA-B-0145`, `MA-B-0138`, and standing dead `MA-A-0099`. Every displayed figure, badge icon, and symbol-key entry matched the host data and 2D `fieldTagData` rules (`837a67863:Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/map-key.js`) 100%, and all 5 badges of `MA-A-0065` hovered and clicked to their exact trees (`Tree 57`, `Tree 67`, `Tree 62`, `Tree 73`, `Tree 72`) at both resolutions.

---

## Verification of First-Review Findings and Repair Items

### 1. First Review Finding 1 (Tablet details card vertical overflow) — **FIXED**

- **Reproduced and verified fixed**: Re-ran all three first-review reproduction cases at both `1920x1080` and `1280x720`:
  - `opening` `Portrait 90°` with Crop `Rack 1 · Tree 99` `IN SIGHT`: `C · Crop Tree` chip has its full border with clean clearance above `DIAMETER`, all 5 rows are evenly spaced, and all 5 icons in use (`Straight`, `Forked`, `Coarse`, `Level`, `Shorter`) sit clearly above the footer (`45.3` spare units at 1080p, `44.2` at 720p).
  - `opening` `Portrait 90°` and `Straight on` with `Rack 1 · Tree 93` (`X · Marked to fell`, `Coarse branching`) picked: chip intact, figures centred inside size boxes, `· Coarse branching` wraps cleanly to line 2 in landscape with zero overlap, row 1 is outlined in gold, and all 5 symbol-key icons fit above the footer (`35.2` spare at 1080p, `32.0` at 720p).
  - `mixed` `Straight on` and `Portrait 90°` with `Rack 2 · Tree 95` (`C · Crop Tree`, `· Straight bole · Competitor 3 of Tree 92`) picked, plus `second` `Rack 1 · Tree 84` (`· Competitor 5 of Tree 88`) and `Tree 66` (`· Competitor 3 of Tree 69`): the competitor note rides cleanly at the end of the stem-form line with zero overlap, 5 rows + all icons in use (`Straight`, `Sweep`, `Taller`, `Level`, `Shorter`) sit well above the footer (`26.7–37.9` spare units).
  - Live `European beech` (`Rack 2 · Tree 70` unmarked in `mixed`, `Rack 2 · Tree 149` `H · Habitat Tree` in `steep`), standing dead `Rack 1 · Tree 99` in `dead`, coached steps in `opening`, and `Clear pick` all rendered cleanly without overlap, truncation, or squeezed text.
- **Shorter upright map check**: Reducing `.portrait .tablet-map` from `350px` to `310px` caused no regression at whole-rack zoom: in both `second` (with 2-row 6-entry map key) and `steep` (80 m slope, `Portrait Compact` and `Portrait Expanded`), the full rack and its marks remained clear of the top pills at both resolutions.

### 2. First Review Finding 2 (Oscillation/flicker on Crop-Tree competitor badge) — **FIXED**

- **Verified fixed across two independent mutual Crop Tree pairs at both `1920x1080` and `1280x720`**:
  - **Pair 1 (`mixed`, Rack 2 `Tree 92` <-> `Tree 95`)**:
    - Stationary hover on Badge 3 left side (6 frames): `0` changed pixels at 1080p and 720p (`ON THE MAP`, `Rack 2 · Tree 95`, `Competitors of Tree 92`, row 3 gold-outlined; map stays on `Tree 92`).
    - Stationary hover on Badge 3 right side (6 frames): `0` changed pixels at 1080p and 720p.
    - Click Badge 3 and leave pointer completely still (6 frames): `0` changed pixels at 1080p and 720p (`MAP PICK`, `Clear pick`, `Rack 2 · Tree 95`, `· Competitor 3 of Tree 92`, map and `Competitors` list switch cleanly to `Tree 95` with `Tree 92` at rank 5, and hold completely still).
    - Hover trunks after click (6 frames each): `0` changed pixels at 1080p; `0` and `2` pixels by `1` colour level (`0` pixels > 20) at 720p.
  - **Pair 2 (`steep`, Rack 2 `Tree 145` <-> `Tree 138`)**:
    - Stationary hover on badge (6 frames), still after click (6 frames), hover `Tree 145` / `Tree 149` trunk (6 frames), and hover `Tree 138` own trunk (6 frames): `0` changed pixels across all 8 bursts (`1080p` and `720p`).
  - **Consistent frame state**: In every inspected frame, map badges, dashed rings, leader lines, list rows, and list heading belonged to the same single Crop Tree.
  - **Picking feel**: Moving off after a click restored hover cleanly without re-ranking; clicking another badge (`Tree 96`, non-Crop) switched `MAP PICK` cleanly and returned map focus to the nearest Crop Tree (`Tree 92`, row 4 outlined); zooming (`x6.3`) and cycling holds (`Towards`, `Away`, `Portrait`, `Straight`) preserved the pick and focus; `Clear pick`, empty-ground click, and lowering/raising the tablet each cleared the pick cleanly.

### 3. Small Repair Items — **FIXED**

- **Lone middot on wrap**: Fixed in both `Assets/ForestPrototype/Bridge/RackWalkHud.cs:548-550` and `Assets/ForestPrototype/Bridge/RackTablet.cs:1228-1231`. Visually confirmed wrapped `· Coarse branching`, `· Forked stem`, `· Minor sweep`, `· Straight bole`, and `· Competitor N of Tree M` start line 2 with the dot in both screens at 1080p and 720p.
- **Uppercase size-box labels**: `DIAMETER`, `HEIGHT`, `CROWN RADIUS` (Inspector) and `DIAMETER`, `HEIGHT`, `CROWN R.` (Tablet) confirmed fitted and legible at both resolutions.
- **Dead code & handoff text**: Verified removal of unused `tablet-brand`, duplicate `Show(portrait, true)`, unused 7th `formWords` label, unused `UsualStems`/`Heights` in `RackMapInk.cs`, and the redundant 24-direction zero-distance badge check (`RackTablet.cs:606`). Confirmed `Docs/Handoffs/MultiRack-Simulation-20261226/2d-look-tablet-inspector/HANDOFF.md:121` states Suggested trees have solid amber rings.

---

## Code, Test, Fence, Privacy, and Frame-Time Audits (`7f4ba6da4..52b032c08`)

- **Detached checkout**: Confirmed `HEAD = 52b032c08982dd2fe1cbe1eca2f58c81f4f2abce` with a clean working tree.
- **File fence**: All changed paths across `7f4ba6da4..52b032c08` lie strictly under `Assets/ForestPrototype/Bridge/**`, `Assets/ForestPrototype/Editor/**`, and `Docs/Handoffs/MultiRack-Simulation-20261226/2d-look-tablet-inspector/**`. No scenes, prefabs, ProjectSettings, packages, `Tools/`, save format, or bridge calls changed.
- **Trailers, diff-check, privacy, metadata, GUIDs**:
  - All 9 commits in `7f4ba6da4..52b032c08` end with `Executed-By: anthropic/claude-opus-5.5/high`.
  - `git diff --check 7f4ba6da4..52b032c08` is clean excluding Unity `.meta` files and upstream OFL texts.
  - Privacy scan across commit messages and full text diff found no personal names, account handles, host paths, or file URI links.
  - All 16 committed handoff JPEGs contain no EXIF, ICC, or text metadata chunks.
  - All 2,795 `.meta` GUIDs under `Assets/` (including `Assets/ForestPrototype/Editor/RackTabletFitTests.cs.meta`) are unique.
- **Tests & negative runs**:
  - Audited `final3.xml`: **837/837 passed**, 0 failed, 0 skipped. Audited `final3.log`: 0 compiler warnings or errors in any changed file.
  - Audited `neg-repair.sh` and `neg-repair2.xml`: restoring `275e7a4b8`'s `WalkOverlays.uss` and hover-focus rule fails **19 of 24** new tests (all tree-showing card fit cases in both holds, all upright fit cases on the old 371-unit card, and both mutual Crop Tree stability tests); the 5 passing cases are short landscape no-tree states that already fitted at `275e7a4b8`.
  - Audited edited tests (`RackFirstWalkTests.cs`, `RackTabletLookTests.cs`, `RackTabletTests.cs`) and new tests (`RackTabletFitTests.cs`): no existing test was weakened; `RackTabletFitTests` lays out the real UI Toolkit panel with `ScenarioOneUiTheme`, `ScenarioOneUi`, `WalkOverlays`, and `UpdateWithoutRepaint`, checking bounds, measured text height/width, and pairwise overlap across 11 content cases x 2 holds (22 cases).
- **Code review (`275e7a4b8..38927f697`)**: Read the full diff of `RackTablet.cs`, `RackMapInk.cs`, `RackWalkHud.cs`, `WalkOverlays.uss`, and all 4 test files. `MapPointer` cleanly separates hover and pick, suppresses hover within `MapGesture.DragStart` (6 units) after a click, and resets on `Hide()`. `FocusCrop()` is evaluated once per frame into `focused` and shared across `PlaceTags`, `ShowCard`, and `Draw`. No new bugs or non-display side effects found.
- **Frame times (`L92` vs `L99`)**: Verified all 8 raw `timing.json` files and `Player.log` exception counts (0 exceptions) for `after-bench-L92/L99-bench-{1080,720}-{a,b}`. Every reported median, p95, and frame count matches `HANDOFF.md`; tablet cost over Neither is `2.57 ms` on L99 vs `3.07 ms` on L92 at 1080p, and `1.48 ms` vs `1.50 ms` at 720p (no frame-rate loss).

---

## New Findings

None.

---

## What Could Not Be Checked

- **Windows and macOS builds**: Only the Linux x64 player (`CCF-S1-20261226-L99-38927f6-Linux-x64`) was run.
- **Live waiting/empty competitor messages and `Approved to fell` in the player**: Against the live 2D host, ranks were always populated before the Inspector/Tablet opened and no walk offered an approved draft; those states were verified via code review and `RackTabletFitTests` / `RackHudTests`.
- **Direct map click inside `Portrait Compact`**: `Portrait Compact` was tested live with a tree `IN SIGHT` (`second`) and whole-rack zoom (`second`, `steep`) at both resolutions (logging `card=500x411`, `faults=0`, same card geometry as `Portrait Expanded`), while hover/pick clicks were exercised in `Portrait Expanded` and all 6 landscape hold x size combinations.
- **Gamepad hardware and non-16:9 / >1080p resolutions**: Tested keyboard + mouse at `1920x1080` and `1280x720`.
- **Re-running Unity Editor EditMode tests in the detached checkout**: The detached checkout has no Unity `Library`; audited `final3.xml`, `final3.log`, `neg-repair.sh`, `neg-repair2.xml`, and `player-L99.out` directly.

APPROVED
