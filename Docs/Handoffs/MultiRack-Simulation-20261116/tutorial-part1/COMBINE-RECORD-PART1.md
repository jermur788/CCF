# Combine record — Two-Dimensional Tutorial & Learning System, Part 1

- **Date:** 2026-12-01
- **Role:** single integrator (Claude Opus 5.5), under the Manager go-ahead for the Part 1 combine
- **Result:** `origin/integration/2d-sim` fast-forwarded `96609dfa` → **`79d56047560c0a960363e72f696ccb067ed75495`**
- **Merge:** `--no-ff` merge of `feat/multi-2d-tutorial-part1-v1` @ `ac0aac61` (independently APPROVED WITH NOTES at review r3 `14ec08c3`). Parents: `96609dfa` (Custom Woodland Builder Part 2 `e3a5ad49` and Roadmap v1.38) and `ac0aac61`.
- **Untouched:** `origin/main` (`bdeb6a32`), `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Ui/wwwroot/**`, protected 3D stands, and `2D_Simulator_Strategic_Roadmap.md` (still v1.38).

## Conflicts (7 files)

All were resolved by keeping both features:

| File | Resolution |
|---|---|
| `src/Ui/MultiApi.Stand.cs` | The lane stand serializer takes both the tutorial's root `WoodlandViewExtras` and Custom Woodland's `tableCompaction`. |
| `src/Ui/MultiApi.View.cs` | The projected area keeps `MoistureCells` and adds `DisplayLabel`. |
| `tests/Core.Tests/Program.cs` | All four test registrations are kept. |
| `src/Ui/multi/api.js` | Custom Woodland's malformed-frame guard runs first, then the tutorial's display-label overview. |
| `src/Ui/multi/multi.css` | The tutorial block follows the Custom Woodland styles. The file keeps the served-asset no-trailing-LF rule. |
| `src/Ui/multi/multi.html` | The Custom Woodland builder form is kept. The tutorial's wording edits applied only to the rectangle form Part 2 removed, so they are dropped with that form. |
| `src/Ui/multi/dialogs/woodland.js` | Part 2's `addRadio(rows, …)` helper is used with the tutorial's rack preset titles. Part 2's builder population is kept. |

## Integration fixes (not textual conflicts)

The two features clashed in places git merged cleanly. Each fix below was found by reading the code or by the Edge suites.

1. **Tutorial starter woodland.** `createStarterWoodland` filled in the `fm-*` rectangle fields, which Part 2 removed. Tutorial 1 could not create its woodland. The lesson's starter recipe now goes to Core as the legacy Forest Maker recipe on the `custom` choice, through the same preview and create path. That path keeps the same fence, the same unsaved-progress confirmation, the same refusal display and the same request, including `siteMoisture: NeutralLegacy`. Core still accepts that recipe, so the woodland is identical to the one the lesson was written for. **Changed from the reviewed behaviour:** the dialog no longer shows typed rectangle fields during the starter step, because Part 2 has none.
2. **Header badge.** Custom Woodland woodlands share the Forest Maker generator ID, with `speciesMix: CustomWoodland`. The tutorial's `experimentBadgeText` would have labelled them "Forest Maker". They now keep the server's own badge.
3. **Full-tier `/view` lost the moisture cells.** The tutorial's field-for-field mirror `MultiFullAreaViewDto` predates Core's `MoistureCells`. Custom woodlands lost their 2.5 m cells in tier-0 `/view` replies and after a V3 reload. The Edge suite showed this. The mirror now carries `MoistureCells` in Core's order, omitted when null.
4. **Drivers.**
   - `custom-woodland-ui/drive-custom.mjs` now seeds the tutorial opening as `none`, as R2-1 did for the other `/multi` drivers.
   - `tutorial-part1-ui/drive-tutorial-part1.mjs` now uses Part 2's radio ID `#woodland-choice-custom` instead of `#wc-custom`.

## Verification

All runs used SDK 8.0.133 (`global.json`) and the P0 seed `9a99f781…4b3`, verified read-only. Evidence is at `/home/jer/.ccf-orch/evidence/t1-combine-20261201/`.

| Check | Result |
|---|---|
| `build/2d-gate.sh --headless-only` on `79d56047` | **G0–G7 PASS** (exit 5 = browser tier intentionally skipped) |
| Clean builds | 0 warnings / 0 errors |
| Core.Tests | 372/372 |
| Phase1.Save.Tests | 104/104 |
| Frozen anchors (G3) | 9/9 |
| v2 golden (G4) | Verified; `src/Core/Phase1` unchanged |
| Protected paths (G7) | 410 paths checked; wwwroot and P0 trees unchanged |
| ui-smoke-multiarea | 377/0 |
| ui-smoke | 250, plus the 4 known T0 #885 failures |
| Tutorial Part 1 Edge suite (4 groups × 1920×1080 and 1280×720) | 426 passed, 10 failed. **All 10 are R23 wording on Part 2's New Woodland dialog copy** (`#woodland-intro`, the custom option text, `#cwb-bounds-hint`: "lanes", "Core engine"). This is the owner-deferred §4 copy pass. The copy and the test are unchanged. |
| Custom Woodland Edge smoke (1920 + 1280 + restart) | 69 passed, 1 failed. The failure is the 1280×720 "three-lane read around lane C" timeout. It **fails the same way at base `96609dfa`**: 2/2 runs at base and 2/2 at the merge, interleaved. It is pre-existing and not caused by this combine. |

`NB1c` is the known flaky Save test, ruled out of scope by the owner. It failed on 3 of the first 4 gate runs. Standalone, it passed 10/10 runs at both base and the merge, interleaved. It passed in the last two gate runs. The merge changes no save code and no save tests.

As instructed, these were skipped: `selftest.sh`, Unity, old-save migration and full sweeps.

## Owner notes recorded (no history rewritten)

- The Part 1 `plan.md` file list omits `src/Ui/multi/map/minimap.js` and `src/Ui/multi/dialogs/saves.js`, which the branch changes. This is recorded here; the plan is not edited.
- There is a commit authorship discrepancy on the feature branch, corrected in its own handoff doc (`ac0aac61`). Recorded here; no history was rewritten. The combine commit's author is "Claude Opus 5.5 (single integrator)".
- Deferred to the next UI pass: R15 multi-rack north-border ruler labels and the R13 spotlight Tab-order check. The pre-existing `phase2b2b` timeout is ignored.

## Pre-existing drift found (not in scope, not changed)

The Scots pine Part 2, birch-alder Part 2, standing-deadwood Part 2 and jay-windstorms Part 2 Edge drivers still click `#wc-*` radio IDs. Custom Woodland Part 2 renamed them to `woodland-choice-*`, so those suites are already broken at `96609dfa`.

## Playtest Tutorial 1

```bash
cd ~/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-20261125/Tools/MultiRackSitkaP1Lab && ~/.dotnet-8.0.133/dotnet build src/Ui/SitkaP1.Ui.csproj -nologo -v q && ~/.dotnet-8.0.133/dotnet src/Ui/bin/Debug/net8.0/sitkap1-ui.dll fixtures/derived
```

Open the printed `…/s/<capability>/multi` URL. On a browser profile that has not opened `/multi` before, the dialog "How would you like to start?" appears. Choose **Guide me through transforming a small woodland**. Tutorial 1 then creates its starter woodland and opens the **Learn** pane. If the dialog was dismissed earlier, start Tutorial 1 from the **Learn** pane.
