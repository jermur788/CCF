# Independent review: 2D playtest overhaul

- Commit reviewed: `1615ae67644f5f2c891ebbb07fbe45838cda6470` (confirmed before and after; tracked files clean). Base `f8ecdf3a3`.
- Reviewer: Claude Opus 5.6, medium. No product changes made. `LAB` = `Tools/MultiRackSitkaP1Lab`.

Most of the work is sound. Two things block it. Stage 2 now runs away from the player when they select trees as the card tells them to, and the oak/beech light needs are still not given as labels or ranges.

## Requirements

| # | Result | Evidence |
|---|---|---|
| 1 Whole-stand Crop candidates | PASS | Core test passes and has its own negative control: clipping the stand first brings R1-65 back. The UI now only filters the engine's list. The second half ran out after 6 marks in play. |
| 2 Rack 1 vs Rack 2 figures | PASS, not a bug | The engine gives 123 trees each, with quadratic mean diameters of 20.4039 and 20.4123 cm. Each rack reads its own value; both round to 20.4. Documented in the handoff. |
| 3 Target button advances the step | PARTLY, **BLOCKING B1** | Overhead, Rack tab, Work Plan and Overlays advance once, by mouse or key. Selecting a tree, opening Extend or clicking one cell also ends cards whose work has not been done. |
| 4 "Stand Map" wording | PASS | No player-visible "Woodland View", "Woodland Map" or "Map Backdrop" remains in the 2D source or launcher. The only matches are code comments. |
| 5 Scenario 1 opening | PASS | Objectives show from the briefing and first card (0/3, 0/1, 0/1) and never move. The welcome comes first. The locked Rack 1 handoff text matches exactly. The four phrases to strip are gone from the places named. The pruning introduction is two sentences. The handoff explains why the receipt stays (inline, no extra confirmation). |
| 6 Stage 3 | PARTLY, **BLOCKING B2** (and B1) | Overlays then Light Guide is highlighted in both lenses. Tools sit below the lesson and the map centre is clear at both sizes. "Map background" is tidied. Inspect Cell is introduced with light first. "Click a ground square to plant" is in. Oak and beech have no label or range. |
| Limits | PASS | No changes to `Assets`, `Packages`, `ProjectSettings`, `.p0ref`, `src/Core`, save format or bridge fields. All 8 commits have `Executed-By:`. No panel restyle. |

## Blocking findings

### B1. Auto-advance ends learning cards before the player has done what they ask
`LAB/src/Ui/multi/tutorial/runner.js:506-508, 511`

On the base commit these cards waited for Continue. Now the first selection ends them, and the tutorial has no Back.

**Reproduction, Stage 2 (same at 1280x720 and 1920x1080):**
1. Reach Stage 2, "Revisit the marked Crop Trees in Rack 1". Make Rack 1 active (Q). The card says to Tab through the Crop Trees, check rivals and choose one or two.
2. Press Tab once. R1-15 opens and the card is replaced by "Compare a Crop Tree in Then vs. Now". No rival was checked or chosen.
3. That card says "Tab visits the next marked tree". Press Tab again. R1-99 opens and the card is replaced by "How much of this treatment belongs in Rack 2?".
4. That card now says "There's no new Rack 1 sample to extend", because the player was moved on before choosing one.

Two key presses that follow the instructions skip the main work of Stage 2. The same happens with the tree search box.

**Same cause, two more cards:**
- `wave2` (line 508): with a real Rack 1 sample, opening Extend moves on to "Scan both racks from above" before Rack 2 is ticked, previewed or applied. The instructions for doing so disappear.
- `inspect-gap` (line 511): the card is headed "Compare a bright patch with a shaded one", then asks for the light level, seedlings, bramble and bracken. One click on one square ends it, so the reading instructions vanish as the reading appears. The cell panel does stay open.

**Suggested repair:** keep auto-advance for true target buttons. For `follow-up` and `review`, do not advance on tree selection; leave Continue. For `wave2`, advance after Apply succeeds, or use Continue. For `inspect-gap`, require two different squares, as the Scenario 2 slope card already does (line 490), or leave Continue.

**Tests:** the new driver and the updated pacing and reshuffle drivers now expect these early advances, so they must change with the repair. Add a check that two Tabs in Stage 2 stay on the first card.

### B2. Oak and beech light needs still leave the player guessing
`runner.js:1504`, `modes/interactive.js:334`, `tutorial/lessons/02-next-generation.js:22`

The requirement asked for exact plain-English labels or light ranges. The text says only "Sessile oak needs a brighter square. European beech grows better in shade than oak."

Inspect Cell already shows four exact labels: Very shaded (below 0.10), Low (0.10 to below 0.35), Moderate (0.35 to below 0.65) and Bright (0.65 and above). Neither the card nor the Plant panel connects a species to them.

**Reproduction:** in Stage 3 after a light thinning, the 11 squares I sampled were all "Very shaded" (0.004 to 0.043). The Plant panel then says "European beech tolerates more shade", which reads as a recommendation. In the engine, beech below about 0.05 grows at under 15% of full rate and has a 20% yearly chance of dying from shade (`Phase2Models.cs` beech table, `Phase2Rules.cs:79`).

**Engine facts for the wording:**

| Light index | Oak growth, % of full | Beech growth, % of full |
|---|---|---|
| 0.10 | 7 | 35 |
| 0.20 | 30 | 65 |
| 0.35 | about 70 | 100 |
| 0.50 | 100 | 100 |

Oak also needs at least 0.20 to become a full tree.

**Suggested wording:** "Sessile oak: choose Moderate or Bright. European beech: Low is enough, and Moderate is better. Very shaded squares are too dark for either to grow well."

`tests/playtest-ch1-ch2-fixes/fixes.test.mjs:70` forbids index figures on the cards. Labels satisfy both that test and the owner.

## Notes (not blocking)

- N1. The pruning introduction appears twice on screen: on the lesson card and in Work Plan. On the card it comes before "Open Work Plan".
- N2. The Stage completion button changed from "Explore this woodland" to "Pause this lesson". It still leaves the lesson, so the new name is accurate.
- N3. Reloading on the very first card shows the briefing again. No progress is lost.
- N4. Overlays, once Light Guide is chosen, stays open and covers the lower map at 1280x720 until closed.
- N5. The handoff says no matching live client copy was found. It is on the 3D branch; see the list below.

## Other behaviour probed

- **Repeated actions:** pressing Overhead three times or clicking the Rack tab twice advances once only. Unmarking and re-marking a Crop Tree does not move the step.
- **Overhead already on:** pressing O again still completes the "from above" card.
- **Reload mid-step:** the first half, `gap` and `inspect-gap` cards all resumed on the same step.
- **Exhausted second half:** the rings empty and the finish button stays. Tab and Shift+Tab then cycle marked Crop Trees across Rack 1, as the card says. The player is not stuck.
- **Required work:** marks, approval, execution and time still need real evidence. An available 3D walk cannot be replaced by a map action.

## What I ran

| Check | Result |
|---|---|
| Release UI build | 0 warnings, 0 errors |
| Core `--crop-candidates` | 33/33 |
| `playtest-overhaul-20261228/drive.mjs` 1280 and 1920 | 55/55 each, no console, page or HTTP errors |
| Node suites (a subset of the handoff list) | 177 passed, 0 failed, 1 skipped |
| Pacing driver, 1280 `few` (includes old-save resume) | 31/31 |
| Flow A walk driver, 1280 | 2 routes passed |
| My own playthroughs: Stage 1 and Stages 2-3 at both sizes, Stage 2 with a real sample at 1280 | Same steps at both sizes; screenshots inspected |

**Can the tests fail?** In a scratch copy I broke three behaviours: the old fallback to the first half, the Rack tab advance, and the desktop walk gate. The matching test failed each time. The updated older tests were not weakened generally; the exception is that some now expect the B1 behaviour.

## Not tested

- Unity, the real 3D walk and the Windows launcher window. Flow A simulates the bridge.
- Stage 4 and Scenario 2 auto-advance in the browser (code read only).
- Loading a named save made by an older release. Old in-progress tutorial data was covered by the pacing driver.
- The other existing drivers (reshuffle, R3, map entry, final behaviour, satellite). I relied on the builder's results for these.

## 3D follow-ups (at `9684229f3`, not blocking)

Paths are under `Assets/ForestPrototype/`.

- **Groups counter, the "1 of 2 groups" moving goalpost:** `Bridge/RackFieldVisit.cs:117`. The tick rule is at line 120.
- **"Leave a crown alone":** `Bridge/RackFieldVisit.cs:113`. Similar wording at `Bridge/RackCoach.cs:146, 166`. Test: `Editor/RackFieldVisitTests.cs:83`.
- **"Woodland Map" to "Stand Map", player text:**
  - `Bridge/RackCoach.cs:147, 176, 202, 209, 244, 253, 262, 266, 284, 294, 295, 307, 311, 388`
  - `Bridge/RackSession.cs:170, 186, 205, 284, 287, 308, 310, 348, 410, 414, 417, 418, 460, 706, 728, 776, 839, 890, 908`
  - `Bridge/RackCompetitors.cs:62, 65, 68`
  - `Bridge/RackNotices.cs:31`
  - `Bridge/StandaloneSessionMenu.Bridge.cs:231`
  - `UI/StandaloneSessionMenu.Welcome.cs:18, 24`
  - `UI/StandaloneSessionMenu.Walk.cs:224`
- **Tests that quote it:** `Editor/` `RackCompetitorTests`, `RackFirstWalkTests`, `RackHalfTests`, `RackHudTests`, `RackReleaseTests`, `RackSessionTests`, `RackStandTests`, `RackTerrainTests`.
- **Return button:** `Bridge/RackCoach.cs:53` says "Return to Map". Consider "Return to Stand Map".
- **Name clash to check:** `ForestPlayer.cs:1036` already uses "Stand Map" for a different in-game planning map.

INTEGRATION DECISION: NEEDS CHANGES
