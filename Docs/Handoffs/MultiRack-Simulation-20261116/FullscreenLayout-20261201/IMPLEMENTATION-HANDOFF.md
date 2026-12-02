# IMPLEMENTATION HANDOFF — Full-Screen Map-First Layout & Floating Controls (CCF-2D-FULLSCREEN-20261201)

**Status:** IMPLEMENTED; feature branch pushed. **Not merged** and **not integrated**. Independent review and the
integration gates are still to come.

**Verification scope:** the standalone 2D lab page `/multi` only. Checked with a clean .NET build plus real headless
Microsoft Edge over CDP. No Unity session was used; this change touches no Unity file.

## 1. Identity

| Item | Value |
|------|-------|
| Spec | [`specs/multi-2d-fullscreen-map-layout-v1/`](../../../../specs/multi-2d-fullscreen-map-layout-v1/spec.md) (spec, plan, tasks, requirements checklist, approved mockup) |
| Branch | `feat/multi-2d-fullscreen-map-layout-20261201-v1` |
| Worktree (D-091 fresh) | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-FullscreenLayout-20261201` |
| Pinned base | `origin/integration/2d-sim` @ `901a8b3f525159fa78da5daa7f762c6a0a646944` (re-fetched before push: unchanged) |
| Product HEAD | `6832cc0f045dff66ddab3b6333214d9199771395`. The test driver gained the R5 re-expand assertions in commit 5; the branch tip is the docs commit that adds this file. Full SHAs are in the coordinator report. |
| Model / effort | **Requested:** `claudeAgent/claude-opus-5-5`, effort `high`. **Selected / resolved / executed:** Claude Opus 5.5 (`claude-opus-5-5`), as reported by the runtime's own model statement. The effort level is not observable from inside the session, so it is not claimed. |

Commits on the branch (oldest first):

1. `3c3ec415053d4d5449cddc69595a95418409865b` `specs(2d-fullscreen): add full-screen map-first layout spec quartet + approved mockup`
2. `7309c0ab51b9d4a17684105c6a581c74161c1284` `feat(2d-fullscreen): edge-to-edge map, floating pills, horizontal racks, compact nav, slim inspector, short labels, no completed-work map clutter`
3. `ca3a2c7c580fb6a13956060cc9d5b0f79c493d72` `test(2d-fullscreen): 8-gate headless Edge driver + 4 screenshots`
4. `6832cc0f045dff66ddab3b6333214d9199771395` `fix(2d-fullscreen): keep multi.css without a trailing LF (2d-gate asset rule)`
5. `e1ca437d1b314ad7605883690224aee15c67293e` `test(2d-fullscreen): assert Learn and tree click re-expand the collapsed inspector`
6. this commit: `docs(2d-fullscreen): IMPLEMENTATION-HANDOFF + evidence`

The final evidence run (`final3`) used the product bytes of commit 4 and the driver of commit 5. Its gate lines are
identical to the earlier `final2` run, apart from the added G2 "Learn re-expands" clause.

## 2. What changed (R1–R7)

All changes are in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**`. There are no Core, API, save-schema, Unity, `wwwroot` or
roadmap changes, and no forestry or financial maths in JS.

| Req | Implementation |
|-----|----------------|
| **R1** | The solid `.topbar`, the rack/plan summary strip, the notice line and the in-flow alert region are **deleted from the page flow**. The map pane fills the window. Long details and secondary actions move to a **Woodland details** dialog (the `⋯` button): experiment badge, Money On/Off, Inspect real woodland, Skip to review year, Re-read, economy readouts, rack cards, View plan, disclosure/provenance. Alerts float as a toast behind a quiet badge in the status pill. Blocking alerts and newly raised alerts (refusals, search misses) open the toast; passive notices wait behind the badge. |
| **R2** | **Top-left:** New · Saves · History · Learn (+ `⋯`), then the five-lens bar, then a separate small **tools** row (Select Tree / Inspect Cell / Plant / Spot Clear, overlay, single-rack focus), so lenses still only change the display. **Top-right:** Year · Cash and Landowner hours (only when Money is On) · Avg DBH · BA · ⚠ alert badge (only when alerts exist) · **Advance Year**. `.map-overlay` wrappers use `pointer-events: none`; only the pills take events. |
| **R3** | `#map-world` carries `transform="rotate(90)"`, so map point (U, V) is shown at display point (X, Y) = (−V, U). Racks run left to right, Rack 1 is at the top and north points right. Crown geometry, the 10 m ring and all distances are unchanged (a pure rotation). A click goes through `getScreenCTM()` and then `displayToWorld` (U = Y, V = −X) into the **unchanged** `resolveMapPoint` and `api/multi/hit`. The camera keeps map units with the screen axes swapped. Text that must read upright (rack names, ruler, callouts, selection tag) is drawn in the unrotated `#map-display` layer; badges, icons and side-view saplings left in the world layer turn back by −90° about their own centre. The **ruler** runs along the active rack's top edge: a tick every 5 m, a label chip every 10 m, labelled in engine metres, and no label is ever dropped. **Rack names** sit left of each rack, 24 px clear of the rack end, so they cannot touch a ruler label. The **mini-map** is drawn horizontally. Three racks are shown on every desktop width (`maxAdjacentLanes`). |
| **R4** | `#map-dock` (compass, zoom row, rack chips `#area-switch`, `#zoom-state`) is **removed from the DOM** together with its CSS (35 dead rules) and the north-arrow block. The new `#map-nav` is a floating widget, **138 × 106 px**, at the bottom right beside the mini-map: `+`, `−`, `⤢` fit, and a pad. |
| **R5** | Slim inspector: **320 px** (≥ 1600 px wide) / **290 px** (below). The `«` / `»` toggle collapses it. `showPane()` (tree click, Work Plan, Learn, Results…) expands it again through `hooks.expandInspector`. All existing inspector, competitor, Work Plan and Learn content is kept unchanged inside it. |
| **R6** | One helper in `store.js`: `treeLabel(id)` → `R3-215` and `treeTitle(id)` → `Rack 3 · Tree 215`. The rack number follows the page's own rack order; the tree number is the trailing digits of the engine ID (promoted saplings `PL-…` → `P`). It is used for every on-screen tree name: map tag, hover, inspector header, competitors, Work Plan, receipts, execute/consent lists, history tables and announcements. Raw IDs stay in payloads and `data-*` attributes. The exact-ID search box also accepts `R3-215`. The SVG `<title>` ("…north up") and every native `title` over the map are gone (legend chips, rank buttons, layer titles, tutorial prompt). Hovering a crown shows only `<Species> · R<n>-<num>`, with the species taken from the live species map. |
| **R7** | A felled tree draws only its stump (disc, rings, ×). The `COMPLETED · HISTORY LOG` map pill and its badge are removed, and the legend entry is now **Felled stump**. PENDING / APPROVED pills still come only from live pending/approved orders, so they disappear on Execute. |

One supporting change outside the main modules: `tutorial/lessons/controls.js` step 1 "show me" now points at the
mini-map instead of the deleted rack chips. Its one-line *how* text changed to match ("Click a rack in the mini-map…"). That
text is owner-approved copy (B-3), so the owner should confirm the wording.

## 3. Gate results (driver output, final run at the committed product bytes)

Run: `tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh` on headless Edge, Windows node v26, WSL server. Setup:
5-rack Forest Maker preset `fm-064-sitka-edge-broadleaves-v1`, Rack 3 focused by a real mini-map click, Money Off.
**16/16 gate checks PASS, OVERALL PASS.**

| Gate | 1920×1080 | 1280×720 |
|------|-----------|----------|
| G1 Map Height | **PASS**: map top 0.0 px; height 1080/1080 = **100.0 %**; page 1920×1080, no scroll | **PASS**: top 0.0 px; 720/720 = **100.0 %**; no scroll |
| G2 Map Width | **PASS**: open 1600/1920 = **83.3 %**, inspector **320 px**; collapsed 1920/1920 = **100.0 %**; Learn re-expands the collapsed inspector: true | **PASS**: open 990/1280 = **77.3 %**, inspector **290 px**; collapsed 1280/1280 = **100.0 %**; Learn re-expands: true |
| G3 Horizontal Rack & Ruler | **PASS**: Rack 2 1444×289 @y187, Rack 3 1444×289 @y476, Rack 4 1444×289 @y764 (w>h, top-down); labels 0/10/20/30/40 m visible; **0** label/pill overlaps (3 pills) | **PASS**: Rack 2 859×172 @y182, Rack 3 859×172 @y354, Rack 4 859×172 @y526; 0–40 m visible; **0** overlaps |
| G4 Compact Floating Nav | **PASS**: `#map-nav` **138×106 px**, bottom-right, inside map, 7/7 controls, bg `rgba(12, 23, 37, 0.8)`; `#map-dock` absent | **PASS**: same 138×106 px; old dock absent |
| G5 Short Tree Label | **PASS**: raw `MA-…-NNN` visible: map 0, competitors 0, inspector header 0, Work Plan 0 (short labels seen: competitors 5, Work Plan 2, header "Rack 3 · Tree 114") | **PASS**: all 0 (header "Rack 3 · Tree 108") |
| G6 Minimal Species Hover | **PASS**: tag "Sitka spruce · R3-114" (one line, 27 px); native titles over map 0, SVG `<title>` 0, "north up" texts 0 | **PASS**: "Sitka spruce · R3-108"; 0 / 0 / 0 |
| G7 Core Interaction | **PASS**: real click on R3-114 at (732, 586) → selected R3-114; Crop Tree on/off; marked R3-106, R3-121 → Approve → Execute → 2 felled; console 0, CSP 0, 404/5xx 0 | **PASS**: click R3-108 → R3-108; marked R3-106, R3-116 → 2 felled; 0 / 0 / 0 |
| G8 No Completed Clutter | **PASS**: after Execute 0; after Advance to Year 1: 0 visible + 0 SVG `COMPLETED`/`HISTORY LOG` texts, 0 status pills, 2 stumps drawn as symbols | **PASS**: same, 0 / 0 / 0, 2 stumps |

Gate details:

- **G7** uses a hit-tested real mouse click. `elementFromPoint` must land on the target crown's own group first, so a
  covered crown cannot pass.
- **G3** compares real bounding boxes of every `#ruler text` against every `.rack-name-pill`.
- **G5** walks rendered text nodes (non-zero client rects, not `visibility:hidden`, not `.sr-only`).

INFO checks (reported, not gates):

| Check | Result |
|-------|--------|
| Pan pad | Pad **N** (right-hand button) moved the view centre V 40.00 → 35.24 m (north), with U unchanged; Fit resets the view. |
| Woodland details dialog | Opens and closes. |
| Single-rack focus | One horizontal rack, ruler 0–80 m, "Rack 3" name. With the inspector collapsed, a real crown click selected R3-155 and re-expanded the inspector (R5). |
| Money On | Status pill "Year 0 · Cash €12,000.00 · 40 / 40 hrs · Avg DBH 16.2 cm · BA 44.5 m²/ha · Advance Year". |
| Ruler labels under floating pills | None. |

Extra static check: `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable
from main.js, 1 module script tag`.

## 4. Screenshots (real Edge captures, final run)

Committed in Git for comparison with
[`approved-fullscreen-layout-mockup.png`](../../../../specs/multi-2d-fullscreen-map-layout-v1/assets/approved-fullscreen-layout-mockup.png):

- `evidence/1920x1080-panel-open.png`
- `evidence/1920x1080-panel-collapsed.png`
- `evidence/1920x1080-tree-hover.png` (hover tag visible)
- `evidence/1280x720-panel-open.png`

The same files, plus `run.log`, `fullscreen-layout-summary.json` and `build.log`, are in the external evidence folder
`/home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/final3/` (mode 700). The committed `run.log` and the
JSON summary contain no capability URL, port or token: the runner redacts them, and staging refuses to copy any match.

## 5. Build

`$HOME/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` (SDK 8.0.134,
`global.json` 8.0.133 rollForward latestPatch):

```
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

The worktree needed the gitignored `.p0ref/SitkaLab.Core.dll` (P0 Core binary reference) to build. It was copied
read-only from another lab worktree after checking its SHA-256 against the csproj pin
(`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`). It is gitignored and not part of the diff.

## 6. Boundary diff (`git diff --name-only origin/integration/2d-sim..HEAD`)

```
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/IMPLEMENTATION-HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/1280x720-panel-open.png
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/1920x1080-panel-collapsed.png
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/1920x1080-panel-open.png
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/1920x1080-tree-hover.png
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/fullscreen-layout-summary.json
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/module-graph.log
Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/evidence/run.log
Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/execute-confirm.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/minimap.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/controls.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js
Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs
Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh
specs/multi-2d-fullscreen-map-layout-v1/assets/approved-fullscreen-layout-mockup.png
specs/multi-2d-fullscreen-map-layout-v1/checklists/requirements.md
specs/multi-2d-fullscreen-map-layout-v1/plan.md
specs/multi-2d-fullscreen-map-layout-v1/spec.md
specs/multi-2d-fullscreen-map-layout-v1/tasks.md
```

Zero files under `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Tools/MultiRackSitkaP1Lab/src/Core/**`, any
`**/wwwroot/**`, the strategic roadmap or the frozen anchors. `SitkaP1.Ui.csproj` is unchanged, so no new embedded file was
added; all code lives in existing modules. `main` was not touched.

## 7. Not verified / known limitations (honest list)

1. **Legacy drivers not run and expected to need updates.** As instructed, `selftest.sh`, `build/2d-gate.sh`, Core/Save
   sweeps and the older browser drivers were not run. Several of them assert the removed layout and will need updating by
   the integrator or a follow-up task:
   A grep of `tests/` (excluding the new driver) for removed or changed hooks found these references:

   | Removed / changed hook | Drivers that reference it |
   |------------------------|---------------------------|
   | `area-switch` | `ui-smoke-multiarea.sh`, `crown-ui/drive-crown-ui.mjs`, `phase1-time-history-ui/drive-step2.mjs` |
   | `map-dock` | `crown-ui` |
   | `lane-label-pill` | `crown-ui` |
   | the `COMPLETED · HISTORY LOG` map pill | `crown-ui` |
   | `data-ruler-axis` (R15 labels moved to the z-axis on the active rack's top edge) | `tutorial-part1-ui` |
   | `map-title` | `tutorial-part1-ui`, `crown-ui` |
   | `zoom-state` | `map-first-lenses-ui`, `tutorial-part1-ui`, `crown-ui` |
   | the `topbar` / `economy-strip` layout | `phase1-time-history-ui`, `phase2a-ui`, `phase2b2a-economy-ui`, `phase2b2b-ui`, `tutorial-part1-ui` |

   These drivers were not run, so the size of each breakage is unknown.

   `build/2d-gate/s0a-multi-asset-identity.json` keeps the BOM/CR/no-trailing-LF rules. These were checked by hand and are
   satisfied (no BOM, no CR, no trailing LF on `multi.css` / `multi.html`). The hook/move inventories have
   `gateEnforce: false`. I added one sealed-hook slot, `expandInspector`.
2. **Compass letters differ from the mockup by design.** Once the map turns, north points right. The pad keeps the
   mockup's positions, but each button carries the **true** compass direction on that side: up = W, right = N, down = E,
   left = S. A small "N →" mark is shown. Labelling the top button "N" would be false geography. The INFO check confirms
   "N" moves the view north. **Owner decision needed** if screen-direction letters are preferred.
3. **No grass gap between racks.** The engine racks are contiguous (16 m × 80 m strips). The mockup's grass between racks
   would need a display offset per rack, which would distort cross-rack distances and the 10 m crop ring. That conflicts
   with "do not change any distances", so the racks are separated only by their border lines.
4. **The one-rack woodland render path is not exercised.** `renderMap`'s single-area branch was updated the same way but
   cannot be reached from the builder (the engine needs ≥ 2 racks). Single-rack *focus* (the reachable one-rack view) was
   checked.
5. **Headless Edge only.** Not checked: headed/GPU rendering, colour-blind/greyscale review, keyboard-only focus order
   through the new pills, screen-reader output, or window sizes other than 1920×1080 and 1280×720 (below 1024 px wide
   only two racks show).
6. **Inspector density at 290 px.** The competitor header text is tight at 1280×720, and the long inspector content
   scrolls. The mockup's large "Mark Crop Tree / Mark for Felling" buttons were not re-designed: the existing controls are
   kept, as R5 asked.
7. **Bottom overlays at 1280×720.** The legend pill (bottom left) and the nav/mini-map (bottom right) float over the lower
   edge of the bottom rack, as in the mockup.
8. **Passive alerts sit behind the badge.** A player must click ⚠ to read them. Blocking alerts and newly raised alerts
   still open automatically.
9. **Tutorial copy.** The one-line `controls.js` *how* text changed (see §2). It needs owner confirmation.

## 8. Local launch for Jeremy's live visual check

```bash
cd /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-FullscreenLayout-20261201/Tools/MultiRackSitkaP1Lab
$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug        # needs .p0ref/ (already present in this worktree)
rm -rf /tmp/ccf-fullscreen-play && mkdir -p /tmp/ccf-fullscreen-play && cp -r fixtures/derived /tmp/ccf-fullscreen-play/fixture
XDG_DATA_HOME=/tmp/ccf-fullscreen-play/xdg $HOME/.dotnet/dotnet src/Ui/bin/Debug/net8.0/sitkap1-ui.dll /tmp/ccf-fullscreen-play/fixture
# The process prints its private launch URL (http://127.0.0.1:<port>/s/<token>/). Open that URL with "multi" appended.
# Then click New → choose the "0.64 ha Sitka + edge broadleaves" preset (5 racks) → Start woodland, click Rack 3 in the mini-map
# (bottom right), hover and click crowns, try « / » and the W-N-E-S pad. Ctrl+C stops the server.
```

To re-run the automated gates (evidence goes outside the repository):

```bash
Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh /home/jer/Development/CCF-Multi-2D-FullscreenLayout-Evidence-20261201/rerun
```

## Cycle 1 (bounded repair, 2026-12-01)

The review returned NEEDS CHANGES with three blockers, all raw engine tree IDs visible on screen:

- B-1: `work-plan.js:268`, Felling dispositions table
- B-2: `work-plan.js:290`, Non-harvest labour table
- B-3: `tutorial/runner.js:257-258`, Then-vs-Now table

Each now uses `treeLabel()`. The same rule was applied to the Prune executor `aria-label` (`work-plan.js:102`) and to Prune
ledger references in History (`time-history.js:577-580`). Other fixes in this cycle:

- the 290 px competitor header wraps instead of overlapping (`multi.css:1198-1199`, 290 px only);
- the driver gained Money-On gate **M1** (Prune + Fell queued, 0 raw IDs in `#pane-plan` and History);
- the runner script is committed as executable.

M1 fails on the old code (`["MA-C-0002","Prune MA-C-0001"]`) and passes on the repaired code. Results after the repair:

- build: 0 warnings, 0 errors;
- module graph: PASS;
- driver: 17 PASS, 0 FAIL at 1920×1080 and 1280×720.

`evidence/` was refreshed. §7 item 6 (tight competitor header at 290 px) is resolved. Full record:
[`REPAIR-CYCLE-1.md`](REPAIR-CYCLE-1.md).
