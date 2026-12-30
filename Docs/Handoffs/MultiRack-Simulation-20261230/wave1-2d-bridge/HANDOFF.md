# Wave 1 handoff: Scenario 1 Stage 2, Work Plan and the 2D↔3D bridge

- Date: 2026-12-30
- Branch: `feat/multi-2d-s2-flow-workplan-bridge-20261230` (local only: not pushed, not merged)
- Base commit: `3d7717ef99caf153d17a70c7e1c7824c25d16bf3`
- Lab folder ("LAB" below): `Tools/MultiRackSitkaP1Lab`
- Executed by: anthropic/claude-opus-5-6/high. Not independently reviewed yet.
- Not touched: `src/Core`, `src/Ui/wwwroot`, `.p0ref`, the Calibration Workbench, `Assets`, `Packages`, `ProjectSettings`.

## What changed

### 1. Stage 2 order

Stage 2 now runs: Then vs. Now → 3D follow-up walk → **Check Rack 1 on the Stand Map** (new card) → Extend to Rack 2 →
scan both racks → decide → Year 8. The four-year advance is still the last card of Stage 1, so it comes just before.

- `STAGE_2` in `src/Ui/multi/tutorial/lessons/01-reading-releasing.js`. Step ids are unchanged. `rack1-check` is new.
- The count of new marks and work in Stage 2 (the one-new-Crop-Tree limit, the final decision) starts when Stage 2 opens, as before. It is
  no longer taken again when the walk card opens (`activateStep` in `runner.js`).
- Saved games (`migrateLessonEntry`): a save waiting for the old first walk opens on Then vs. Now. A save on Then vs. Now
  that already did the walk goes on to the Rack 1 check. A save at Extend or later stays there and never returns to
  the earlier cards. Finished stages stay finished.

### 2. Then vs. Now keeps the comparison open

During that card, with Results open, clicking a Crop Tree or pressing Tab keeps Results open and compares the tree just
picked. Trunk diameter and crown radius are both shown as bars. A Crop Tree with no Year 0 reading says so. A tree
that is not a Crop Tree still opens the Tree tab, and so does every tree outside this card.
The full readings (height, stand totals, crowding) exist only for the first recorded tree, as before. Other trees show
diameter, crown and the stand's basal area, and say "Earlier competition not recorded."

### 3. Extend and extra Fell marks

Cause found on the base build: any tree click left the Extend tab, and leaving that tab dropped the proposal. The Work Plan then
listed every Fell order the same way. In the approved plan the lists were closed, and a redraw could close one the
player had opened.

- Clicking a tree while Extend is open now keeps the panel and the proposal, and names the tree in a small card with **Open Tree panel**.
- The source rack and ticked racks come back when the player returns to Extend in the same woodland and year.
- When a plan holds Extend orders, each rack lists **Added by you** first, then other sources, then **From Extend**. One line adds
  them up, for example "5 Fell = 3 added by you + 1 marked in 3D + 1 from Extend".
- The source is read only from the reason stored with each order, which the engine saves, so it is the same after a reload. An order with
  no reason reads "Source not recorded". One limit: a player who types a note starting "Extend Treatment from …: " would be
  counted under Extend.

### 4. Money-on Work Plan at 1280×720

- F1: the Disposition heading and both pills now sit on one line, clear of their borders. This applies at every window size.
- F2: in windows up to 820 px high the quote is four single lines, basal area is one row and the pruning card is shorter. The first draft
  order and the first approved order are both in view without scrolling. Approved lists open by themselves.
  In taller windows only the lines above the approved list are closed up, and the first approved order is in view at 1920×1080 too.
- Every figure, choice, warning and button is still there. Money off keeps its layout.
- In that same Money-on, short-window case the three approved-plan buttons share one row.

### 5. Bridge

See the two contracts below. 5a needed no code change. 5b is new and optional.

## Contract 5a: floor light grid (already in the snapshot, confirmed)

`GET api/unity-bridge/rack-snapshot?rack=N` → `regeneration`:

```json
{ "regeneration": { "gridCellM": 2.5, "cells": [
  { "column": 0, "row": 0, "centreXM": 1.25, "centreZM": 1.25, "light": 0.31, "bramble": 0.0, "bracken": 0.0, "bands": [] } ] } }
```

(Values shortened for the example.)

- `gridCellM` is 2.5. Each 20 × 40 m Scenario 1 rack has 128 cells (8 × 16), covering the whole rack. Both racks together have 256.
- `centreXM` and `centreZM` are woodland metres, the same axes as the trees. `column` and `row` are the engine's own cell numbers.
- `light` is the engine's Modelled Light Index, 0 to 1. It is the same number the 2D Light Guide draws.
- Only the walked rack is included. There are no cells for the neighbouring rack's buffer strip.
- `light` follows the standing canopy. It changes after **Execute** and after each year. A draft or approved Fell does not change it.
- Tested on real Scenario 1 snapshots from Year 0 to Year 12, before any thinning and before and after each cut.

## Contract 5b: draft planting and shelters from 3D

**Check first:** `GET api/unity-bridge/status` → `"draftPlanting": true`. If the member is missing, do not send `planting`. An older
server refuses the whole request with 400. `contract` is still 2, so today's 3D builds work unchanged.

`POST api/unity-bridge/proposals`

```json
{ "leaseId": "…", "walkId": "…", "requestId": "plant-1", "fence": { "…": "from the last reply" },
  "proposals": [ { "treeId": "MA-A-0096", "mark": "PendingFell" } ],
  "planting": [
    { "kind": "Plant",   "areaId": "MA-A", "speciesId": "sessile-oak", "xM": 18.75, "zM": 33.75 },
    { "kind": "Shelter", "areaId": "MA-A", "xM": 18.75, "zM": 33.75 } ] }
```

- `planting` is optional. `proposals` may be left out or empty only when `planting` has at least one entry.
- `kind` is `Plant` or `Shelter`. `speciesId` is required for Plant. For Shelter leave it out or send `""`.
- Marks run first, then planting in list order, so a Shelter can follow the Plant it protects.
- One refused entry does not stop the others.

The reply is the usual one, plus `planting` as its last member:

```json
{ "requestId": "plant-1", "fence": { "…": "new fence" }, "accepted": 1, "rejected": 0, "results": [ "…marks only…" ], "progress": "…",
  "planting": { "accepted": 1, "rejected": 1, "results": [
    { "kind": "Plant", "areaId": "MA-A", "speciesId": "sessile-oak", "xM": 18.75, "zM": 33.75,
      "accepted": true, "code": "Accepted", "reason": "Added a draft planting.", "orderId": "P2W0001" },
    { "kind": "Shelter", "areaId": "MA-A", "speciesId": null, "xM": 2.0, "zM": 2.0,
      "accepted": false, "code": "ShelterNoTarget", "reason": "…the engine's own words…", "orderId": null } ] } }
```

- The top-level `accepted`, `rejected` and `results` still count marks only.
- Without `planting`, or with `[]`, the reply has exactly the same shape as before.
- The live walk reply (`GET api/unity-bridge/walk`) gains `planting: [{ orderId, kind, areaId, speciesId, xM, zM }]` as its last member, only when
  the walk added some. The 2D page uses it for its return message.
- Orders appear in the Work Plan as ordinary draft planting orders and can be removed there. The bridge never approves, executes or moves time on.

| Refusal | Where | Code |
|---|---|---|
| Too close to a tree (0.7 m) or another planting (0.5 m) | entry | `PlantTooCloseToAdult`, `PlantSpacingTooClose` |
| Wrong species, outside the rack, no ground there, repeated order | entry | `Phase2SpeciesUnknown`, `Phase2PointOutsideArea`, `Phase2PointWithoutGroundCell`, `Phase2DuplicateOrder` |
| Shelter with no sapling, or one already there | entry | `ShelterNoTarget`, `ShelterAlreadyPresent` |
| Another rack during a live walk | entry | `OutsideWalkRack` |
| Plan already approved | entry | `WorkPlanAlreadyApproved` |
| Old fence, lost or ended lease, look-only walk | whole request, 409 | `PlayerPlanStateStale`, `UnityBridgeLeaseInvalid`, `WalkObserveOnly` |
| Same `requestId` and same body | whole request | the first reply again, byte for byte; nothing is planted twice |
| Same `requestId`, different body | whole request, 409 | `RequestIdReused` |
| Wrong shape | whole request, 400 | plain message |

**"Too dark" is not a refusal.** The engine has no such rule. The 2D page only gives light guidance, and accepts a dark spot. The bridge does
the same, so a 3D build that wants to warn the player should read `light` for the cell. Adding a real refusal needs an engine change and an
owner decision.

## Checks

Run on the code in this branch, and again on the final commit. Logs and screenshots are outside Git in
`~/ccf-scratch/overnight-hybrid-20261230/wave1/` (`base/`, `final/`, `shots/`, `older/`).

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 63 modules |
| `tests/UnityBridge.Tests` (`--stand`, `--planting`, `--regeneration`, `--bridge`) | all pass. New: light grid 3,272 checks, draft planting 3,407 checks |
| All 60 `*.test.mjs` files | 313 tests, 310 pass, 2 fail (both fail on the base), 1 skipped |
| New browser script, Scenario 1, 1920×1080 and 1280×720 | pass, 31 checks at each size |
| New browser script, Money on, 1920×1080 and 1280×720 | pass, 7 checks at each size |
| Older script `drive-reshuffle.mjs` at 1280 (`browser`, `acts`, `fewer`) | 119, 49 and 44 pass, 0 fail |
| Older scripts `playtest-overhaul-20261228` and `walk-rack/drive-flow-a` at 1280 | pass |

The browser script is `LAB/tests/wave1-2d-bridge-20261230/drive.mjs`. It uses real mouse clicks and keys, and fails on any console, HTTP or CSP
error. `CCF_WAVE1_BEFORE=1` with `UI_DLL` set to the base build shows the old faults. The unit tests are in `wave1.test.mjs` beside it.

### Failures already on the base commit

- `tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs`, test 2: compares the lesson file with an old commit.
- `tests/theme/theme.test.mjs`: cause not investigated.
- `tests/perf-2d-cold-load-20261226/view25d-opening.test.mjs`: failed once on the base, passed here. Cause not investigated.
- `drive-pacing.mjs … empty` stops in Stage 1 (16 pass, 1 fail) on both builds, before it reaches Stage 2.
- `drive-reshuffle.mjs` also stopped in Stage 1 on both builds. Its click on the order list closed a list that is now open from the start. That one
  line is fixed, so the script runs to the end again.

### Tests changed because the order changed

`encyclopedia.test.mjs` (order of the same agreed cards) and the browser scripts `playtest-overhaul-20261228`, `drive-reshuffle`, `drive-pacing`,
`drive-flow-a`, `drive-final-behaviour` and `drive-save-continuity`.

## Not tested

- No real Unity build was used. The browser script plays the 3D view by sending the same requests. Unity does not send `planting` yet.
- Not tested on Windows or in the desktop app.
- `drive-final-behaviour` and `drive-save-continuity` were updated but not run to the end: they printed nothing before their time limit here. They need the launcher
  test host, which was not built. The Stage 2 part of `drive-pacing` was not reached either.
- Saves from the old order are covered by unit tests, not by loading a real old save file.
- Money on was checked with one small two-rack custom woodland. Longer figures can wrap onto a second line.

## Undo

Revert the commits on this branch. Nothing in the engine or the save format changed. A Stage 2 save made with the new order can hold the step id
`rack1-check`, which an older build does not know.
