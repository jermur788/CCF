# Independent review: Custom Woodland Builder audit and repair

* Commit reviewed: `79be0a99a2cf94140d0e6248ad67092d408f956d` (`origin/review/multi-2d-woodland-builder-audit-fix-20261218`)
* Base: `2148787762196efdfa5f82d127a781965350a14e`
* Reviewer role: independent, read-only on the work under review. This file is the only addition.
* Environment: Linux, .NET 8, Node 22, `/usr/bin/chromium-browser` headless with WebGL (ANGLE gl). P0 reference copied read-only and verified (`SitkaLab.Core.dll: OK`). Every server and browser I started was stopped. No Windows launcher or Unity run.

## Decision

**NEEDS CHANGES.** There is one blocking finding (B-1). The other changes held up under checks that were new to this review.

## Blocking

### B-1: Custom "cleared extraction racks" cut across the management racks instead of separating them

**What happens.** The full builder's racks (lanes) are **east-west bands**. `LaneClipper.Clip` splits the field along its length (`src/Core/CustomWoodlandBuilder/LaneClipper.cs:124`, `bandHeight = polygon.LengthM / laneCount`). The new custom clearance reuses the Demo 1 layout unchanged: `Year0RackClearance.LayoutFor` → `BuildDemo1Layout(recipe.WidthM, recipe.LengthM, recipe.LaneCount)` (`src/Core/MultiArea/ForestMaker/Year0RackClearance.cs:123`). That layout is for Demo 1 racks, which are split across the **width**. So the 4 m cleared strips run **north-south** at `x = width·i/racks`. Each strip crosses every management rack and never lies on a shared rack boundary. The recipe documents the corridors as sitting on "every shared boundary between two adjacent racks", which these do not.

**Reproduce (API).** Run `POST api/multi/woodland/preview` with the default builder recipe, `widthM 60, depthM 40, laneCount 3, clearRacks true`. You get:
* rack polygons `[0..60]×[0..13.33]`, `[0..60]×[13.33..26.67]`, `[0..60]×[26.67..40]` (horizontal bands);
* `extractionCorridors` at x `18–22` and `38–42` (vertical strips spanning all three bands).

The same pattern appeared on every size I checked: 40×40/2, 45×40/3, 48×50/3, 80×50/5, 112×40/8, 80×60/3, 100×60/7 and 70×60/5.

**Reproduce (screen).** Open `?unlock=builder`, then Woodland Builder → **Full custom builder**, with Rectangle 60 × 40 m and 3 racks. The builder's own preview map shows three horizontal rack outlines and two pale vertical cleared strips running through all of them. After **Create**, the Overhead (T) 2.5D view shows the rack outline lines running perpendicular to the two cleared rides. The entrance gate sits on one of those rides.

**Why it blocks.**
1. Checklist item 3 asks for cleared 4 m racks laid out with the racks on 2, 3, 5 and 8-rack layouts. The geometry is wrong for every layout. A cleared ride that bisects each rack is not an extraction rack between management racks.
2. The full form always sends `clearRacks: true` (`src/Ui/multi/dialogs/woodland.js:185`). Every eligible new custom stand therefore loses real stems in this wrong pattern. The opt-in is persisted (`ClearExtractionRackCorridors` in the canonical recipe), so saves made now would keep regenerating the wrong layout. A later fix would need a legacy path for them.
3. The eligibility rule measures the wrong axis. `CanClearCustomRacks` requires `WidthM >= LaneCount × 14 m` (`src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs:146-149`), but custom rack width is `LengthM / LaneCount`. Two consequences: 112 × 40 m with 8 racks (5 m-deep racks) is accepted, and 40 m wide × 120 m long with 3 racks (40 m-deep racks) is refused.
4. The new checks pass while the layout is wrong. Each one encodes the same x-axis assumption:
   * `tests/Core.Tests/BuilderAuditTests.cs:51-55` compares stems against `Demo1CorridorCentresMm(recipe.WidthMm, …)` only;
   * `tests/woodland-builder-audit-20261218/api.mjs:47` checks only `t.xm` against `westXM/eastXM`;
   * the browser suite's "racks clear and gate aligned" check counts strips and checks only x.

   None of them checks that a corridor lies on a boundary between two racks.

**What a repair needs.** Corridors must be centred on the actual custom rack boundaries (`z = depth·i/racks`, running east-west), with the gateway on an edge those corridors reach, and the 14 m rule applied to the custom rack depth. Alternatively, keep custom clearance off until that geometry exists. Add a check that every corridor's centre line coincides with a shared rack boundary and that every corridor runs along the racks.

## Notes (not blocking)

* **N-1: Seat fallback is safe and deterministic.** I swept 320 previews on both builds (2/3/5/8 racks × seeds 1–40 × 800 and 1,500 stems/ha, default 80 × 60 recipe). All 315 previews valid on the base are **byte-identical** on this commit. The 5 base refusals (3/26, 8/9, 8/27, 8/31, 8/37 at 1,500/ha) now succeed. The fallback (`ForestMakerGenerator.cs`, ring search after the unchanged east shift) runs only where the base threw, uses no random draws and iterates in a fixed order. The new Core seating tests fail on the base.
* **N-2: Older saves load unchanged.** I built the base UI separately and saved three stands with it: a 5-rack custom mix with Money On, one executed Fell and Year 1; a 3-rack custom draft with a pending order; and a Demo 1 3-rack 50/50 Sitka-oak stand at Year 2. Loaded on this commit, each gave an identical tree view, pending count and cash. Advancing each 3 more years gave identical trees to the base build. Custom saves carry no corridors; the Demo 1 save keeps its 2.
* **N-3: The Quick-Mark save revision change (01570e2a) is correct.** `Phase1SaveValidator.RequirePlanStateRevision` is a lower bound that counts each Crop mark and Fell order. Advancing by that count in one assignment keeps staging atomic, and an empty proposal still returns early without a change. The validator is unchanged, so no previously loadable save is rejected and there is no upper bound for new saves to break. The API suite asserts the exact delta and a draft save, and would fail on the base. The comment at `src/Core/Phase1/Phase1SaveValidator.cs:279` ("INCREMENTS it, by exactly 1") is now stale and could mention Quick-Mark.
* **N-4: Recipe preservation across Money resets is fine.** The Money switch reply now carries `recipe` through the same `ProjectRecipeDto` as stand, view, load and new replies. It applies only to `economy/session`. The client already applies `recipe` when the key is present (`src/Ui/multi/api.js:783`).
* **N-5: Quick-Mark gating.** Quick-Mark opens on custom stands, both server side (`RequireQuickMarkWoodland`) and client side. The Scenario 1 starter is `PureSitka` with no `CustomWoodland` recipe, and `quickMarkAvailable` still requires `!guidedTutorialActive()`, so the tutorial still hides it. Scenario 2 (`WorkingMixedForest`) is unaffected.
* **N-6: Loading veil.** The veil covers frames only while a first `pine`/`sitka-spruce` pack is pending for the current stand. It is cleared on load success, failure (`deferPack` → re-render), switching away and the 30 s pack cancel. In my Chromium run, a frame watcher counted **0** hidden-tree frames without a veil for oak → Sitka and beech → Scots pine on 60 × 40 m 3-rack stands, and for a six-species 5-rack mix.
* **N-7: Stand Inspection is hidden by an owner instruction, not by a decision-log entry.** `store.js:245-247` reads "Playtest build 2026-12-17 (owner): Stand Inspection is hidden for this build" (commit b097dd82, recorded in `Docs/Handoffs/CcfManagementLauncher-PlaytestFixes-20261217/BUILD-HANDOFF.md` §7). `Docs/Project/decision-log.md` has no entry for it. The builder's claim is therefore true in substance. Respecting the flag is not a defect. The working-when-enabled evidence is only the builder's disposable flag-flip run, which I did not repeat. The owner should confirm that this meets item 4.
* **N-8:** In full-builder mode the dialog keeps the Demo 1 scope, so Jay and natural-process options stay hidden. That is consistent with Demo 1 and is not part of the checklist.

## Browser exercise (this review)

Headless Chromium 1600 × 900 with WebGL, on my own ephemeral ports (none of the reserved ports):
1. Opening introduction → menu, then Woodland Builder (`?unlock=builder`) → **Full custom builder**.
2. Created 100% oak, then 100% Sitka, 100% beech and 100% Scots pine on 60 × 40 m with 3 racks. Each species drew with its asset path, with 0 unveiled hidden-tree frames.
3. Created an 80 × 50 m 5-rack six-species mix with Money On. Quick-Mark staged, then on the Work Plan tab the quote was visible. Approve and Execute ran immediately: cash went from 1,200,000 to 983,557 cents and 26 trees were felled at Year 0. I saved to a new slot and reloaded it; Money, cash, recipe and felled IDs were identical.
4. Menu → Woodland Builder from the running stand: the builder body and **Full custom builder** were visible. Cancel returned to the stand.
5. Builder preview map and Overhead stand capture of 60 × 40 m with 3 racks: these show B-1.
6. The page reported no console errors, exceptions, CSP violations, 404s or failed loads in either browser session.

## Commands also run

* Release build of the solution and UI: 0 warnings, 0 errors. P0 SHA-256 check passed.
* Base-versus-commit preview sweep (N-1), older-save cross-build load and growth check (N-2) and the rack-alignment probe (B-1). These were disposable scripts outside the repository.
