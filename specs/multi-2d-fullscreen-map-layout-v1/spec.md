# SPEC — Full-Screen Map-First Layout & Floating Controls (multi-2d-fullscreen-map-layout-v1)

- **Task ID:** CCF-2D-FULLSCREEN-20261201
- **Branch:** `feat/multi-2d-fullscreen-map-layout-20261201-v1`
- **Pinned base:** `origin/integration/2d-sim` @ `901a8b3f525159fa78da5daa7f762c6a0a646944`
- **Owner-approved visual blueprint:** [`assets/approved-fullscreen-layout-mockup.png`](assets/approved-fullscreen-layout-mockup.png)
- **Surface:** the standalone 2D lab page `/multi` (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/**`) only.

## 1. Problem

The `/multi` stand map sits below a solid top bar, a rack/plan summary strip, a notice line, the alert region and a two-row
map toolbar, and above a legend bar and a footer. At 1280x720 the map gets roughly half of the screen. The racks are drawn
north-up as tall narrow strips, so on a wide screen most of the map is empty space. A large navigation block covers the
top-left of the map. Several things on the map also get in the way:

- raw engine tree IDs such as `MA-C-0215`
- a native `<title>` tooltip ("Map of the focused rack and its neighbours, north up")
- rack-name pills that cover the Tutorial 1 ruler labels (R15)
- `COMPLETED · HISTORY LOG` pills beside every felled stump

## 2. Requirements (testable)

| ID | Requirement | Gate |
|----|-------------|------|
| R1 | The map canvas starts at `top <= 4px` and spans `>= 95%` of the viewport height at 1920x1080 and 1280x720. No page-wide scrollbars. The solid top bar, the summary strip, the notice line and the in-flow alert region are removed from the page flow. Long woodland details move to an on-demand **Woodland details** dialog, and alerts become a floating toast plus a quiet alert badge. | G1 |
| R2 | Floating semi-transparent pills sit over the map. **Top-left:** New, Saves, History, Learn, with the five-lens bar (Woodland, Trees, Regeneration, Harvesting, Habitat) directly below; tools stay a separate small row, so lenses still only change the display. **Top-right:** one status pill with Year, Cash (only while Money is On), Landowner hours (only while Money is On), Avg DBH (cm), Basal Area (m²/ha), an alert badge (only when alerts exist) and Advance Year. Overlay wrappers use `pointer-events: none`; only the pills take pointer events. | G1, G2, G7 |
| R3 | Display-only 90° clockwise rotation: each rack runs left to right and neighbouring racks stack vertically (Rack 1 at the top). Crowns stay exact circles of `2 * radiusM`, the 10 m crop-tree ring keeps its true radius, and every screen point maps back exactly to flat engine metres. Engine, API, contract and distances are unchanged, and no display gap is invented between racks. A 5 m / 10 m ruler runs along the top edge of the active rack, every 10 m label is visible, and no rack-name pill overlaps any label. Rack names sit to the left of each rack. The mini-map is drawn horizontally too. | G3, G7 |
| R4 | The old navigation dock (`#map-dock`: compass, zoom row, rack chips) is removed from the DOM. It is replaced by a floating, semi-transparent widget of at most 160x110 px at the bottom right of the map, next to the mini-map, with + / −, a N / S / E / W pan pad and a reset/fit button. | G4 |
| R5 | A slim right-hand inspector, `<= 320 px` wide at 1920x1080 and `<= 290 px` at 1280x720, with a one-click « / » collapse toggle. Collapsed, the map spans `>= 95%` of the viewport width. Choosing a tree, Work Plan or Learn expands the inspector. All inspector, competitor, Work Plan and Learn functions are kept. | G2, G7 |
| R6 | One display helper turns a tree ID into `R<rack>-<tree>` (map, competitor list, Work Plan, hover tag) and `Rack <rack> · Tree <tree>` (inspector header). Raw engine IDs stay in API payloads and `data-*` attributes. No native `title` or SVG `<title>` on the map container. Hovering a crown shows only `<Species name> · R<n>-<num>`. | G5, G6 |
| R7 | No `COMPLETED · HISTORY LOG` text box beside felled trees or completed work, right after Execute or after Advance. Felled trees show only their stump symbol, and history stays reachable by clicking the stump or opening History. Only compact PENDING / APPROVED pills may appear, and only while the order is still in an open Work Plan. | G8 |

## 3. Boundaries

- Edit only `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**`, `Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/**`, this
  spec folder and `Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/**`.
- Zero edits to `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, any `wwwroot/**`, the strategic roadmap,
  frozen anchors, protected 3D stands or `main`. `SitkaP1.Ui.csproj` is out of scope, so **no new embedded JS file** can be
  added: all code goes into existing modules.
- Zero forestry or financial maths in JS. The UI reads existing API payloads only. The species name comes from the existing
  species map. The rack number comes from the rack order the page already uses for "Rack N". The tree number is the trailing
  digit group of the engine ID; promoted saplings (`PL-…`) get a `P` prefix.
- The word **rack** is used on screen; never "lane" or "area".

## 4. Non-goals

- No change to engine geometry, hit-testing API (`api/multi/hit`), the save schema or the selection rules.
- No change to the 3D Unity game. No new packages.
- Legacy browser drivers that look for removed elements (e.g. `#map-dock`, `#area-switch`, the summary strip) are not
  rewritten in this pass. They are listed as known follow-ups in the handoff.

## 5. Acceptance criteria → gates (both 1920x1080 and 1280x720)

| Gate | Pass condition |
|------|----------------|
| G1 Map Height | `#map-pane` top `<= 4px` and height `>= 95%` of the viewport height. Document scroll width `<=` viewport width and scroll height `<=` viewport height. |
| G2 Map Width | `#map-pane` width `>= 75%` of the viewport width with the inspector open (inspector `<= 320/290 px`), and `>= 95%` with it collapsed. |
| G3 Horizontal Rack & Ruler | Each drawn rack border box has `width > height`. Consecutive racks satisfy `next.top > prev.top`. Labels `0 m`, `10 m`, `20 m`, `30 m`, `40 m` exist, are inside the map viewport and have zero bounding-box overlap with every rack-name pill. |
| G4 Compact Nav | `#map-nav` is inside `#map-pane`, `width <= 160`, `height <= 110`, and has + / − / fit / N / S / E / W. `#map-dock` is absent from the DOM. |
| G5 Short Labels | No visible text matching `/\bMA-[A-Z0-9]+-\d+\b/` in the map, competitor list, inspector header or Work Plan. |
| G6 Species Hover | Hovering a crown shows a tag whose full text matches `^<Species> · R\d+-\d+$`, a single line. No `title`, SVG `<title>` or `aria-*` text over the map contains "north up" or "map of the focus". |
| G7 Core Interaction | A real click on a rotated crown selects exactly that tree (its rack/tree label equals the clicked one). The Crop Tree toggle works. Work Plan Mark → Approve → Execute works. Zero console, CSP or 404 errors. |
| G8 No Completed Clutter | After executing a multi-tree felling plan and advancing ≥ 1 year, no visible text inside the map canvas matches `/COMPLETED|HISTORY LOG/i`. |
