# Stage 3 playtest checkpoints

Implementation on `feat/multi-2d-stage3-checkpoints-20270101` from `75029daf285e7097cce0d6ee9ee969e3035092bb`. The implementation and tests end at `0089d8611db0df3da6870765e76a07069ae98fc4`. This handoff is the documentation commit that follows it. Publication, independent review and integration remain with the coordinator.

## Player result

Open **Menu → Load / Continue Save → Playtest Checkpoints**. The Agent action starts at Year 8. Saving My checkpoint needs Scenario 1 at Year 8 or later. Its status includes year and UTC time. Replacement and discarding unsaved progress ask first. Both loads open the live Stage 3 first card. For a desktop walkthrough, walk the rack, return, turn on Light Guide, inspect a cell in Regeneration, pin the spot, continue and walk again to queue beech and shelter. Approve and execute in Work Plan.

## Files and decisions

All lab paths are relative to `Tools/MultiRackSitkaP1Lab`.

- `fixtures/checkpoints/agent-stage3.ccf2d.json` contains the unedited v3 woodland. Its adjacent `README.md` records generation, decisions and SHA-256. The 341199-byte file has two work events, six trees felled at Year 0 and four at Year 4 across both racks, two Habitat Trees, ten Crop Trees and eight annual records.
- `src/Ui/SitkaP1.Ui.csproj` embeds those bytes. `MultiRoutes.cs` adds checkpoint routes before the existing bridge writer guard. `MultiApi.Saves.cs` reuses strict decoding, restore, atomic save, verified backup and explicit recovery. My slot is `ccf-multi-2d-saves/checkpoints/my-stage3.ccf2d.json` in local data. Ordinary slot names, listing and limits stay separate. A load checks the recipe, replica badge, Money mode and year, prepares the response and rechecks the current session before publishing. A live 3D lease still protects edits. A successful reset discards an old opening or completed walk.
- `src/Ui/multi/multi.html` and `multi.css` add a collapsible section using existing dialog styling. `main.js` wires confirmation and panel reset. `dialogs/saves.js` handles status, save, recovery and load. `store.js` supplies the two hooks. `walk.js` forgets previous walk state.
- `tutorial/runner.js` rebuilds only Scenario 1 records from the current course. It clears old Then vs. Now evidence and captures a fresh opening baseline on render. `tutorial/persistence.js` retains the checkpoint session ID so a personal stand without recorded thinning can still complete the gap visit after a page reload. Ordinary sessions retain the existing thinning gate.
- `tests/stage3-checkpoints/golden.mjs` drives all 15 and 7 cards via the real Stand Map route and the game's own Save API. Only explicit `--write` replaces the fixture. `checkpoint-api.test.mjs` validates the embedded woodland, isolation, refusals and recovery. `progress.test.mjs` checks all eight active/paused cases plus empty progress. `drive.mjs` checks rendered controls, state identity, reload, cancellation, opening walk and planting.
- No changes to Core, lesson wording, existing fixtures, Unity assets, packages or settings. No new dependencies. The checkout started clean.

## Verification

The pinned .NET 8.0.133 and frozen DLL hash `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` were checked. Use the supplied environment, isolated scratch data and one headless Chromium at a time. Results below describe builder runs and the baseline. The final commit rerun is reported separately so this file does not require another commit.

| Gate | Builder observation |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Clean, 0 warnings and 0 errors |
| `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | 63 reachable modules, acyclic, one module script |
| `CCF_ANGLE=gl timeout 180s node tests/stage3-checkpoints/golden.mjs --write` | Year 0 to Stage 3 in 21.5 s on the base engine. Normal runs omit the write flag |
| `node --test tests/stage3-checkpoints/*.test.mjs` | 10/10 passed |
| `CCF_ANGLE=gl timeout 180s node tests/stage3-checkpoints/drive.mjs <evidence> <width>` | 1280×720 and 1920×1080 passed. Each ran four sheltered beech executions. The final cancellation, bad reply and outstanding walk cases also passed at 1280 before handoff |
| `dotnet run --project tests/Phase1.Save.Tests -c Release` | Base 155/155. The first 180 s limit was too short. Allow 900 s for this console suite |
| Base Node suite | 64 files with `node --test --test-concurrency=1`, 323 passed, 1 failed, 1 skipped. Separately `view25d-opening.test.mjs` passed 47 assertions and `view25d-packs-table.test.mjs` passed all 75 rows with serial `--part 0/9` through `8/9`. The first combined run timed out under memory pressure |
| Base Scenario 1 drivers | Pacing 1280 many 23/23, reshuffle 1920 fewer 44/44 and Step 8 both sizes passed |

The browser compares engine areas, work events, annual history, orders, ecology, recipe, source and Stage 4 state. Only the changing session IDs in ecology and Stage 4 are removed from those values. It adds an extra Habitat Tree for My stand, executes a sheltered beech between loads, compares both checkpoint files and checks geometry and console/page errors. The test plays the desktop message receiver and Unity client over the real registration, lock, rack snapshot, proposals and unlock routes. One failure check intercepts an attempted load with an empty reply. No Unity, WebView2, packaged executable or Windows filesystem was run.

## Existing failures and evidence

- Demo 1 C02 reports a CSSOM colour bridge on the base. The external Cut corners originals check skips. Six internal Stand Inspection checks report disabled in this build.
- The old Continue driver cannot import the retired STAGE_5. Final Behaviour 1920 passed 43/44, failing the second-half walk wait. Save Continuity 1280 reached check 84 and timed out waiting for the old Approve count. Intro order 1280 failed its unsaved, transport-error and replay cases. Replay expects an observe-only intro walk in place of the current pocket walk.
- Scratch logs are in `~/ccf-scratch/stage3-checkpoints-20270101/` under `base`, `base-full` and `final`. Proof goes in `~/ccf-scratch/stage3-checkpoints-20270101-evidence/` as `empty-<width>.png`, `saved-<width>.png`, `agent-<width>.png` and `mine-<width>.png` at 1280 and 1920.
- Ready for review subject to final rerun and owner visual review. No push or merge by the builder.
