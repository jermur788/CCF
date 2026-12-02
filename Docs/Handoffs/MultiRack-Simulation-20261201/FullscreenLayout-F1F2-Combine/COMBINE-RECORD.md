# COMBINE RECORD — Full-Screen Map-First Layout × Renderer Seam F-1/F-2

- **Task class:** Integration — merge-conflict resolution only (no feature work, no refactoring)
- **Role:** Implementation sub-agent (author of the Full-Screen Map-First Layout lane), resolving its merge into the moved `integration/2d-sim`
- **Date:** 2026-12-01
- **State:** `MERGED ON BRANCH merge/multi-2d-fullscreen-into-integration-20261201` · `NOT INTEGRATED` (integration/2d-sim not advanced) · `NOT VERIFIED IN UNITY` (no Unity in scope) · `NOT ACCEPTED`

## Merged sources

| Parent | SHA | Lane |
|---|---|---|
| 1 (ours) | `468079ddfcac2b69c1db000d5dcf739bfdf11fae` | `origin/integration/2d-sim` tip — includes Renderer Seam F-1/F-2 (`519e33af`, merged at `243cf53d`) |
| 2 (theirs) | `e5e01132303f9c8b4cd8fe7450f1909ddb5d12e1` | `feat/multi-2d-fullscreen-map-layout-20261201-v1` — Full-Screen Map-First Layout & Floating Controls (R1–R7 + repair cycle 1) |

- Common base: `901a8b3f525159fa78da5daa7f762c6a0a646944`.
- `git merge --no-ff e5e01132` → three content conflicts: `src/Ui/multi/main.js` (8 hunks), `src/Ui/multi/map/renderer-svg.js` (23 hunks), `src/Ui/multi/panels/work-plan.js` (1 hunk). `map/minimap.js` and every other file auto-merged.

## Method

For each conflicted file I started from the **seam lane's version** (parent 1) and re-applied **every hunk of the fullscreen lane's own diff** (`901a8b3f..e5e01132`) by hand, translating any read of `store.state` or any store selector inside the renderer into a `MapFrame` field. I did not take the conflict markers' "theirs" side wholesale, I did not restore any store import into the renderer, and I did not remove any seam plumbing. Afterwards a token-count cross-check confirmed that every fullscreen construct appears in the merged renderer exactly as often as in `e5e01132` (`displayViewBox` 3, `displayOf` 7, `upright(` 15, `drawRackNames` 3, `drawSelectionTag` 3, `badgeRects` 3, `rackBounds` 3, `GUTTER_` 5, `RULER_LABEL_LIFT` 2, `LEGEND_ITEM_ID` 3, `aria-label` 10, `svg('title'` 0, `'zoom-state'` 0).

## The three conflicts and how both contracts were kept

### 1. `map/renderer-svg.js` (23 hunks)

| What the seam lane wanted (FR-12/13/14, AC-9/10) | What the fullscreen lane wanted (R3–R7) | Resolution |
|---|---|---|
| Renderer imports nothing from `store.js`/`api.js`; draws only from the frozen `MapFrame`; camera is renderer-local (`activeCamera`), shared state is committed by `main.js` | 90° display-only rotation, full-pane viewport with fixed gutters, upright glyphs, rack names left of racks, ruler on the active rack, selection tag `R<n>-<num>`, no native tooltips, no `COMPLETED` pills | Kept the seam's frame-driven structure (`renderMap(frame…)`, `viewBox(frame, area, zoomOverride, centreOverride)`, `activeCamera`, intents). Added the rotation helpers `displayToWorld` / `displayViewBox` / `displayOf` / `upright` as **non-exported** internals (FR-3). The fullscreen `mapFrame` / `viewBox` / `applyViewport` geometry now reads `activeCamera.zoom/centre` (or the explicit overrides used for camera proposals) wherever it used to read `state.zoom` / `state.centre`. The maths is unchanged. |
| Hit-testing is renderer-owned (`hitTestClientPoint`), no SVG maths in `main.js` | Exact `(screenX, screenY) ↔ (u, v)`: the SVG point is in rotated display units and must go through `displayToWorld` before the rack lookup | The `displayToWorld` call moved from the old `main.js` `onMapClick` into `hitTestClientPoint`, between the `getScreenCTM().inverse()` transform and `resolveMapPoint`. `main.js` still has zero `getScreenCTM`/`DOMPoint`/`viewBox` (AC-5). |
| No forestry/economy selector inside the renderer (AC-10); labels and species come from the frame | `treeLabel()` on the selection tag, rank-button `aria-label`, map status | The renderer no longer calls `treeLabel`. `main.js` `buildAreaFrame` adds one pre-formatted field to each frozen frame item: `label: treeLabel(item.treeId)`. The renderer reads `item.label` (selection tag) and `want.item.label` (rank buttons). Rack names come from the frame's `area.rackName` and the active rack from `frame.areaId`: `rackBounds(area, …)` and `drawRackNames(box, racks, activeAreaId)` replace `rackName()` / `state.areaId`. |
| Status pills / leaders / rank buttons placed by `layoutCallouts` with `blockedReason` from the frame | Rotated `screenOf`, `displayOf` for pills and leaders, rank buttons placed in pixels (`px`/`py`), no `title` tooltip | Both kept: ranks carry `blockedReason` (seam) and `px`/`py`/`label` (fullscreen). `STATUS_PILL.completed` removed and Felled = stump only (R7). |
| `<title>` text comes from frame fields (`record.title`, `j.speciesLabel`, …) | No native tooltips over the map (R6); accessible names without engine IDs | `<title>` became `aria-label` on the same frame fields. The deadwood `title` string is built in `main.js`, which now omits the `deadwoodId` prefix, as the fullscreen lane did. The `orderId`/`recruitId`/`shelterId`/`juvenileId` prefixes are dropped exactly as before. |
| Legend from `frame.legend`; legend entries call `referenceMarks(item, mpp, false)` and `crownDecoration(item)` | Felled-stump legend entry; chips without `title`, with `sr-only` text | Felled entry uses the seam signatures: `crownDecoration({ …item, status: 'Felled', speciesId: 'sitka-spruce' })` + `statusMarks(stump, mpp, null)`. |
| (seam kept `zoom-state`, `map-dock`, `rightStrip`, grid labels, `axisLabelRects`, `selectionRects`, `tag`) | Those elements are **removed from the DOM** (R4) | Removed from the renderer. With the fullscreen `multi.html` (auto-merged) they would have thrown on `byId(null)`. |

AC-9 greps on the merged file (all **empty**): see *Static gates* below.

### 2. `main.js` (8 hunks)

| Seam lane | Fullscreen lane | Resolution |
|---|---|---|
| Composition root: `buildMapFrame()` / `buildAreaFrame()` / `buildMapStatusText()`; `handleMapIntent` (point-click, juvenile-pick, rank-toggle, **camera-change** commit); `commitFocusArea`; `setLegendExpandedState`; `mount(…, { onIntent, initialFrame })`; nav buttons call `setCamera(MapCameraCommand)` | Status pill (cash/hours/Advance Year), alert badge, inspector `«`/`»` + `expandInspector`, species hover tag, `treeLabel` in announcements, `treeIdFromLabel` search, floating action-row wiring; `renderAreaSwitch`/`areaThumb` and `#area-switch` removed | Seam structure kept in full. All fullscreen hunks re-applied: `renderAlertBadge`, `setInspectorCollapsed`/`expandInspector`, `onMapHover`/`hideMapHover`, status-pill block, wire() block, `hooks.expandInspector`, `treeLabel` in the selection / overlap / close / crop-navigator / draft-cleared announcements and in `buildMapStatusText` ("Reference R1-61 · …"), and `treeLabel(intent.treeId)` in the rank-toggle refusal announcement (moved from the old renderer `onRankToggle` into `handleMapIntent`). `renderAreaSwitch` removed (its DOM no longer exists). The `renderAreaThumb` import was dropped. **`renderAreaThumb` stays exported from `map/minimap.js` (FR-5)** but now has no caller. The old `displayToWorld` import was dropped (see conflict 1). |

The nav (+ − fit N S E W) still routes through `MapCameraCommand` → `camera-change` `MapIntent` → `main.js` commits `state.zoom`/`state.centre` → `setCamera({ kind: 'set' })`. Pan semantics are unchanged on the rotated display: N lowers V (the view moves right on screen) and E raises U.

### 3. `panels/work-plan.js` (1 hunk)

The seam lane removed the renderer import, `ZOOMS`, `zoomMap`/`panMap` and made `renderMapControls(cameraState)` read `MapCameraState`. The fullscreen lane added `treeLabel` to the store import and changed 16 render sites plus `showPane → hooks.expandInspector`. **Resolution:** seam version plus every fullscreen hunk. `git diff e5e01132 -- panels/work-plan.js` on the merged tree is **exactly** the seam lane's `+9 / −43` and nothing else. Every remaining tree-ID render site goes through `treeLabel()`. The Cycle-1 repair sites (each now one line higher because the seam removed one import line) are `work-plan.js:267` (stem dispositions), `:289` (non-harvest Prune line), `:101` (Prune executor `aria-label`), plus `tutorial/runner.js:257-258` and `panels/time-history.js:568/579` (auto-merged, unchanged). No raw `MA-` ID was reintroduced: G5 and M1 below each find 0.

### `map/minimap.js` (auto-merged, verified)

The two lanes touched disjoint regions. The seam lane added `renderAreaThumb` (FR-5) and the fullscreen lane rotated the mini-map and changed `keepLegendAboveMinimap`. The merged file contains both unchanged. It imports only `dom.js`/`store.js`, as both parents did. The mini-map is a store-reading panel, not the `MapRenderer`, and FR-14 governs only `renderer-svg.js`.

## Static gates (merged tree)

```
$ grep -nE "from '.*store" map/renderer-svg.js          → (empty)
$ grep -nE "state\.[A-Za-z_]" map/renderer-svg.js       → (empty)
$ grep -nE "(^|[^A-Za-z0-9_])state\s*=" map/renderer-svg.js → (empty)
$ grep -nE "from '.*api" map/renderer-svg.js            → (empty)
$ grep -nE "hooks\." map/renderer-svg.js                → (empty)
$ grep -nE "getScreenCTM|DOMPoint|createElementNS|viewBox|SVG_NS" main.js → (empty)
main.js renderer import: import { svgRenderer } from './map/renderer-svg.js';
other modules importing renderer-svg.js: none
MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag
git diff --cached --check → clean; conflict-marker grep over the 4 files → none
forbidden-path guard (901a8b3f..merge) → NONE; merged tree vs 468079dd under src/Core and tests/Core.Tests → no diff
```

## Build and tests (merged tree, SDK 8.0.134, qualified `.p0ref` sha256 `9a99f781…34b3`)

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` | **0 Warning(s), 0 Error(s)** |
| `dotnet build MultiRackSitkaP1Lab.sln` | **0 Warning(s), 0 Error(s)** |
| Core.Tests | **375/375 passed** |
| Phase1.Save.Tests | run 1: 103/104 (known `NB1c` flake, same text as in the seam combine record); run 2: **104/104 passed** |
| `node build/2d-gate/module-graph.mjs` | **PASS, 26 modules, acyclic** |

`.p0ref` note: a fresh `build-p0-core-ref.sh` on SDK 8.0.134 produced sha `bcbdbf05…`, which the Core project rejects (the pin is the 8.0.133 build). The qualified, git-ignored `.p0ref/` (`9a99f781…`, `sdk=8.0.133`) was copied from the existing Integration worktree. Nothing tracked changed.

## Fullscreen gate suite (merged tree, real headless Edge, `run-fullscreen-layout-edge.sh`) — **17 PASS / 0 FAIL**

| Gate | 1920×1080 | 1280×720 |
|---|---|---|
| G1 Map height | top 0.0 px; 1080/1080 = 100.0 %; no page scroll | top 0.0 px; 720/720 = 100.0 %; no page scroll |
| G2 Map width | open 1600/1920 = 83.3 % (inspector 320 px); collapsed 100.0 %; Learn re-expands | open 990/1280 = 77.3 % (inspector 290 px); collapsed 100.0 %; Learn re-expands |
| G3 Horizontal racks / ruler | Racks 2–4 1444×289 stacked top-down; labels 0–40 m; 0 overlaps | 859×172 stacked; 0–40 m; 0 overlaps |
| G4 Compact nav | `#map-nav` 138×106 px bottom-right, 7/7 controls, old `#map-dock` absent | same |
| G5 Short labels | raw `MA-…` visible: map 0, competitors 0, header 0, Work Plan 0; header "Rack 3 · Tree 114" | same zeros; header "Rack 3 · Tree 108" |
| G6 Hover | "Sitka spruce · R3-114", one line; native titles 0, SVG `<title>` 0, "north up" 0 | "Sitka spruce · R3-108" |
| G7 Core interaction | click R3-114 at (732, 586) → selected R3-114; Crop on/off; Work Plan 2 → Approve → Execute → 2 felled; console/page/CSP errors 0 | click R3-108 at (448, 391) → R3-108; same flow; 0 errors |
| G8 No completed-work clutter | 0 COMPLETED/HISTORY LOG after Execute and after Advance to Year 1; stumps as symbols only | same |
| M1 Money On | — | Work Plan 0 raw IDs (Prune + Fell queued); History 0 raw IDs |

The driver also observed pan/zoom through the store: zoom-in → 1.1487×; N moved the centre V 40.00 → 35.24 m (1920) / 34.93 m (1280) with U unchanged; fit → 1× with the centre reset.

**Screenshots:** `evidence/1920x1080-panel-open.png`, `1920x1080-panel-collapsed.png`, `1920x1080-tree-hover.png`, `1280x720-panel-open.png` were recaptured from the merged tree and are **byte-identical** to the pre-merge captures (sha256 prefixes `6779d3f9…`, `4af69b77…`, `9b5abe39…`, `6a687d23…`). That is expected: the seam lane is specified as zero visual change (no DOM, style or geometry change), the port keeps the fullscreen maths unchanged, and the fixture and art are deterministic. `fullscreen-layout-summary.json`, `run.log` and `module-graph.log` in that folder were refreshed and differ only in timestamps and the module-graph line.

## Extra interaction smoke (merged tree, real headless Edge, default fixture; out-of-repo driver) — **10 PASS / 0 FAIL**

| Check | 1920×1080 | 1280×720 |
|---|---|---|
| X1 rotated hit-test exactness: `svgRenderer.hitTestClientPoint` at 4 crowns' screen centres vs engine `(u, v)` | max error 6.1e-6 m (tolerance ½ px = 0.050 m); `r` attribute == `radiusM`; crowns round (19.23×19.23 … 46.75×46.75 px) | max 1.8e-6 m (tol 0.084 m) |
| X2 real click on a rotated crown | MA-A-039 → selected MA-A-039, tag "R1-39" | MA-A-001 → MA-A-001, tag "R1-1" |
| X3 nav through `MapCameraCommand` → `camera-change` intent → controller commit | zoom 1 → 1.149 (store == renderer camera); pan E centre u 40.23 → 51.77, viewBox changed; fit → zoom 1, centre null, viewBox back to the Fit value | same |
| X4 legend expand / Escape precedence | open: `legendExpanded` true, panel shown, `aria-expanded` true, 22 symbols; Escape closes the legend **first** (focus back on `#legend-toggle`, tree selection kept); × Collapse works; the next Escape closes the inspection | same |
| X5 console/page errors | 0 | 0 |

Driver and log are kept with the external evidence (`…/Evidence-20261201/merge/extra-smoke.mjs`, `extra-smoke.log`) and are not committed.

## `ui-smoke-multiarea.sh` — FAILS on the merged tree exactly as on the fullscreen parent (pre-existing; needs a coordinator decision)

| Tree | Result |
|---|---|
| `468079dd` (seam parent) | PASS 377/0 |
| `e5e01132` (fullscreen parent) | FAIL 300/1 — J99: the page witness aborts at `byId('area-switch')` (test line 1634) |
| **merge** | FAIL 300/1 — **identical J99 abort** |

- The fullscreen lane removed `#area-switch` on purpose (spec R4). Its own `IMPLEMENTATION-HANDOFF.md` already lists `ui-smoke-multiarea.sh` among the tests that reference it. This failure existed before the merge and the merge did not add it.
- **The seam lane's contract block still runs and passes on the merged tree.** That block (test lines 1553–1605) checks `MAP_RENDERER_METHODS`, `assertMapRenderer`, frozen `createMapFrame`, the `CAMERA_CHANGE`/`SET` intent and command, the F-2 runtime invariant that renderer contract methods never mutate `store.state`, and that no internal helper is exported. It throws on any failure and runs **before** the line-1634 abort.
- **Diagnostic run (not committed):** I ran a copy of the test, outside the repo, with its three `#area-switch` lookups pointed at the mini-map rack buttons. It got 341 passed / 36 failed on both the fullscreen parent and the merged tree, with an **identical set of PASS/FAIL check names**. The 36 failures are checks that expect raw engine IDs where fullscreen R6 now shows `Rack 1 · Tree 61` / `R1-61` (for example "timed out waiting for the inspector to show MA-A-061"), plus cascades of those.
- **Consequence:** seam AC-4 ("ui-smoke-multiarea passes completely") cannot be met on any tree that contains the fullscreen lane until this test is updated to the R4/R6 DOM. That is a test change neither lane made, and it is outside this conflict-only task. I did not change the test.

`ui-smoke.sh` (Phase-1 `wwwroot` page): 250/4 (L01, L02, L06, J31) on the merged tree, **identical on both parents**. It is unrelated to either lane.

## Not verified / not run

- `tests/s0c-parity/run-parity-edge.sh` (seam AC-11 pixel parity vs `7ee30805`): **not run**. It is by design inapplicable to a tree containing the fullscreen lane, which intentionally changes the visuals. The seam lane itself recorded it as NOT TESTED.
- Frozen anchors 1–9 / `v2Golden` / `wwwrootTreeId`: **not re-run**. The merged tree has no diff from `468079dd` under `src/Core`, `tests/Core.Tests`, `src/Core/Phase1`, `src/Ui/wwwroot` or `fixtures`, and Core.Tests passed 375/375.
- `selftest.sh`, other legacy browser drivers (`crown-ui`, `phase1-time-history-ui`, which also reference `#area-switch`, per the fullscreen handoff): not run.
- Unity: not in scope.

## Remote actions

- Pushed **only** `merge/multi-2d-fullscreen-into-integration-20261201`. `integration/2d-sim` and `main` were not pushed or modified.
