# Planting on a free rack walk · Build B

Local implementation on `feat/unity-3d-walk-planting-20261230`. The branch starts at the approved 3D cleanup tip `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`. That is also the task context. The project instruction snapshot on this branch is `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e`. The manager packet assigned one builder using OpenAI Codex GPT-6.3 Astra high for Unity, native input and local verification. No other writer or delegate.

The approved Step 1 brief and owner decisions cover a free marking walk only. The Linux player was built at `8bf042716de5d51b9f10232d60a197d3549150d7`. The handoff commit changes only this document. The server was built from an archive of Build A `8b75fac7b84964dc1a96dc37ac4fa7b4ae7b549f`, including its two linked simulation source files. The read-only reference DLL stayed at `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Neither branch was pushed or merged by this builder.

## How to try it

1. Open a free marking walk from the Stand Map against Build A. Press P, look at clear ground in the starting rack within 4 m and scroll to switch between Sessile oak and European beech.
2. Check the square’s light. The figures come from the standing canopy at entry. Marking a tree to fell does not change them. The bands in `Ui/multi/store.js` start Low at 0.10, Moderate at 0.35 and Bright at 0.65. Below 0.10 is Very shaded. Missing readings show Light not known.
3. Left-click once. The preview waits for the server. An accepted planting stays in the draft with a dashed ring. U or Backspace reverses the most recent confirmed mark or planting from this visit. Re-entering shows the draft again. Remove earlier orders on the Stand Map.
4. P or Esc stows the tool. A paint key switches back to paint. Esc closes the tablet first. Approve and execute on the Stand Map. Re-enter to see the living planted saplings without draft rings.

## Changes and boundaries

- `Bridge/RackSession.cs` reads both capability booleans. A missing flag, a missing status route, a guided objective, an observation or an approval keeps the tool unavailable. Marking retains its own permission checks. Plant and Remove share the existing edit channel, lease and fence with marks. A lost answer replays the identical body. A stale refusal permits one new attempt after a matching rack and walk refresh. The client reads the nested planting counts and matches `planting.results` by position. A refused Remove may have a null order ID. Only a confirmed Plant supplies the area and order ID for Undo. No snapshot populates history.
- `Bridge/RackGround.cs` exposes the existing walking surface collider. `Bridge/RackStand.cs` routes input and connects the current rack, light grid and ground to `Bridge/RackPlanting.cs`. The first hit must be that floor inside the rack polygon. A local outside click never sends a proposal. X and Z already use Stand Map metres. Height follows the drawn relief, including on slopes. The engine alone decides spacing, survival and every planting rule.
- `Bridge/RackSaplings.cs` reuses the existing 0.6 m nursery models for previews and plans. The preview uses a private transparent material copied from SprayMist and a continuous pale ring. Planned saplings use the existing dashed ground ring and no shadows. A second ring pass over low plants follows the existing lens approach. Executed saplings retain the original renderer. Neither preview nor plans change cover or colliders. Pending and approved Plant orders come from the rack snapshot, including Stand Map orders. Shelter and clearing entries are skipped.
- `Bridge/RackHudState.cs`, `Bridge/RackWalkHud.cs`, `Bridge/Resources/WalkOverlays.uss` and `Bridge/StandaloneSessionMenu.Bridge.cs` present the planting chip, controls and notices, and release the temporary objects on exit. The tutorial keeps its existing copy and order.
- Tests use `Editor/RackPlantingTests.cs`, `Editor/RackSessionTests.cs`, `Editor/RackTabletFitTests.cs` and `Tests/PlayMode/RackWalkPlayTests.cs`. Both new scripts have matching metadata. All Unity paths above are under `Assets/ForestPrototype`.
- No server edits, new art, scene, prefab, shared shader or material changes. No change to packages, saves, the standalone planting system, the frozen reference or forestry rules. No added species advice, shelters, tablet planting controls or approval in the walk.

## New wording for owner approval

- “Very shaded · Little light in this square.”
- “Aim at ground within 4 m.”
- “Planting added to the Work Plan.”
- “Planting removed from the Work Plan.”
- “Choose ground in the rack where you started.”
- “Too close to a tree.”
- “Too close to another sapling.”
- “You can’t plant this species here.”
- “Choose another spot on the ground.”
- “That spot is already in the Work Plan.”
- “Remove earlier plantings on the Stand Map.”
- “That planting is no longer in the draft.”
- “The walk ended. Check your planting on the Stand Map.”
- “Planting could not be confirmed. Check the Stand Map.”
- “Check the Work Plan and reopen this rack.”
- “There’s no sapling here to shelter.” and “This sapling already has a shelter.” These are defensive refusal translations only. The tool cannot request a shelter.
- “Approve and execute on the Stand Map.”
- “Take out or stow the planting tool. Scroll to choose a species. Left-click to add a draft.”
- “Close the tablet, stow the planting tool, then pause and choose Return to Stand Map.”

The short HUD labels are “Draft planting”, “Dashed ring · Planned”, “Planting   ·   Draft only”, “Species”, “Stow”, “P  Plant”, “[P] Plant”, “Left-click  Plant   ·   U  Undo   ·   P  Stow” and “Left-click  Plant    Scroll  Species    [U] Undo    [P] Stow”. The remaining readings are “Low light in this square”, “Moderate light in this square”, “Bright light in this square” and “Light not known”.

## Verification

The external evidence root is `~/ccf-scratch/unity-3d-walk-planting-20261230`. The 12 GB packet floor was used for dry-run preflight. There was no reclamation. The Unity version is 6000.6.0f1 on Linux x64 with Vulkan. Runs were serialized with a machine-wide lock. The integration branch’s `run-unity-gate.sh` supervised the matched Editor suites. The supplied Linux builder has its own temporary Editor method, privacy checks and build identity. The gate reserves that method argument and targets a different executable name, so the builder ran directly under the same lock.

The first isolated Editor start needed the Hub licence. After that failed start left a lock file, the gate refused to launch. With the originating process gone and the file unowned, the previous locked test launcher let Unity handle its own file. That fresh-preference EditMode run passed 1,060 of 1,063. The three failures were the existing distant rival tests `ANewCropTreeReplacesThePreviousComparison`, `ClearingTheNewCropTreeGoesBackAndMarkingItAgainReturns` and `ItsRanksMayArriveLate`. Fresh PlayMode passed 8 of 8. The baseline and candidate comparisons below use the cleanup handoff’s AutoCompetitors-off qualification profile. No rival behaviour or assertion was changed.

The new capability check failed before implementation at `2bc8fb3d0` because the opening sequence contained no GET status. The result is under `logs/red`. The tests cover the server flags, mark-only fallback, request shape, positional results, transport replay, stale fence, refusal text, visit ownership, mixed Undo, light edges, slope placement, input priority, layout and disposal.

| Gate | Matched baseline | Built code |
|---|---|---|
| Compiler | 0 errors, 272 warnings | 0 errors, same 272 warnings |
| EditMode | 1,063 / 1,063 | 1,107 / 1,107 |
| PlayMode | 8 / 8 | 13 / 13 |

There were 44 additional EditMode cases and 5 additional PlayMode cases, with no skips in the matched runs. The warning lists in `logs/matched.norm`, `logs/candidate.norm` and `logs/final.norm` compare byte for byte. XML is under `logs/matched` and `logs/candidate`. The builder reported a whole art pack checksum mismatch. The required art files matched the manifest and the Linux package check passed for 187 files.

To repeat the suites in the same environment, use the built code checkout with the Editor closed and the same isolated preferences. For each suite run the following under the shared Unity lock and display. Use `editmode` with `^Rack.*Tests\.` and `playmode` with `^Rack(Walk|Branches)PlayTests\.`. The script is the copy from `origin/integration/2d-sim` in the evidence directory. Keep the licence outside Git.

```bash
bash "$S/run-unity-gate.sh" "$suite" --project "$PWD" --artifacts "$S/logs/repeat" --unity-bin "$U" -- -buildTarget StandaloneLinux64 -force-vulkan -job-worker-count 3 -desiredWorkerCount 2 -testFilter "$filter"
```

The PlayMode cases drive the walk handlers in Unity. The live checks below use actual keyboard, mouse and wheel input in the Linux player. The private server used a temporary data directory. Stand Map actions and comparisons used its HTTP routes directly. This checks the data the page receives. Browser controls and page rendering were outside this test.

## Live walk evidence

Both 1280×720 and 1920×1080 used the same two-rack, 40 m square mixed woodland, seed 20261. The private server executed a small thinning first to expose two light bands. Each visit ran in a new player process. See `play/runs/live-720p` and `play/runs/live-1080p` for snapshots on entry and exit, Stand Map responses, per-visit logs, inputs and proposal receipts. From the evidence directory run `python3 verifylive.py live-720p live-1080p` to compare them.

| Step | Result at both sizes |
|---|---|
| 1 | P showed Sessile oak in Low light. Scrolling selected European beech in Very shaded light. Both were accepted. |
| 2 | The server refused the tree and sapling locations with `PlantTooCloseToAdult` and `PlantSpacingTooClose`. The two existing orders remained. A click into the adjacent rack showed the boundary notice without a ghost or request. |
| 3 | H and a click protected tree MA-A-0074. A beech followed. U sent Remove for P2W0003 and left the mark. The second U sent ClearMark for MA-A-0074. |
| 4 | Adding the beech again produced P2W0004. The Stand Map and walk agreed on the three IDs, species, rack and positions below. |
| 5 | Re-entry loaded each order once. U sent nothing. The new walk could see all three but owned none of them. |
| 6 | Approval made the walk observe-only. P and U sent nothing and all three approved orders kept their rings. Refusal of a Remove already in flight is covered separately by automated tests. |
| 7 | Execution removed all three plans. The next player drew PJ0001, PJ0002 and PJ0003 once each at 0.6 m without rings. |
| 8 | With the player closed, saved and stopped the server, restarted and loaded, then reopened the walk. Repeated after execution. Each transition preserved all three records, including IDs and positions. |
| 9 | After advancing one year all three were alive at their original coordinates. The Stand Map and snapshot heights matched. The walk logged the same living IDs. These are game simulation results. This sample did not produce a death. |
| 10 | A local relay closed the connection after the server accepted the first oak, before forwarding any response. The retry repeated the request ID and payload and returned the same acceptance for P2W0001. There was one order, one model and the acceptance notice. |
| 11 | The guided Scenario 1 visit kept the compass, tutorial and checklist. P had no effect. H and a click marked MA-A-0068, ticked the Habitat Tree objective and left the current tutorial step at FirstInspect as in the cleanup player. |

| Order | Planted ID | Species | X, Z (m) | Height after one year (m) |
|---|---|---|---|---|
| P2W0001 | PJ0001 | Sessile oak | 10.593891, 22.094608 | 0.82968473 |
| P2W0002 | PJ0002 | European beech | 8.825911, 21.753078 | 0.6355914 |
| P2W0004 | PJ0003 | European beech | 11.256956, 21.142324 | 0.93213224 |

## Images

Open the PNG pairs in `proof/`. Each stem below has both `-720p.png` and `-1080p.png`. I reviewed all ten sheets. The 36 full frames in `proof/raw/` match the native captures byte for byte and the pixels below the plain labels match the originals.

- `01-planting-ghost-chip-light` shows Low, the confirmation after interruption and Very shaded. The longer warning wraps in the chip without covering controls.
- `02-planned-vs-planted-states` shows a preview, an executed oak and a beech added through the Stand Map. The separate steep woodland fixture used four annual steps after thinning. The terrain reaches 31.2 degrees and the walk reported 612 seedlings, 151 bramble and 232 bracken entries. The second angle puts the preview amongst the bracken. The rings identify the bases even when leaves obscure part of a sapling. The preview can overlap a stump or a plan when aimed directly through them. Its base stays on the ground. It does not indicate server permission.
- `03-undo-and-return` shows removal with the habitat mark still present, the re-added beech, the matching return visit, approval and execution.
- `04-refusals` shows both spacing messages and the boundary notice.
- `05-scenario1-unchanged` compares the cleanup player with the build at the same pose before and after the mark. The guided state records match apart from build identity. The rendered woodland varies between frames. The tutorial, objectives, compass and controls remain clear. Free walks put the chip in the lower toolbar, with the preview centred on the aiming point. Guided walks have neither.

## Frame time

The existing cleanup player at `cd89615757728fc0e9b00b50db69bb08f61f4be4` was measured first. A preliminary sample overlapped a compile and an early attempt was interrupted. The comparison uses the subsequent complete, isolated runs, retained under `play/runs/before-*` and `play/runs/after-*`. Run `python3 perf.py` from the evidence directory to regenerate `proof/frames.md`. Each entry is one six-second stationary window with the first six and final sample excluded. The two medians and their percentage changes are separate, with percentages computed before rounding.

Both Linux Vulkan players used the same computer, virtual display settings, private server version, six preloaded drafts, input sequence and poses. The cleanup player ignores P and cannot draw the plans. Tool away faces 130 degrees at 12 degrees down, ghost faces −39 at 43 down, and the planned view faces 22 at 33 down. All 24 comparisons were inside 10%. The largest increase was 3.2%. This is a relative check on a slow baseline. It does not establish smooth play on other hardware.

| Size | Thinning | View | Before 1 / 2 (ms) | Build B 1 / 2 (ms) | Change 1 / 2 |
|---|---|---|---|---|---|
| 1280x720 | Before | Tool away | 83.67 / 83.58 | 85.16 / 85.16 | +1.8% / +1.9% |
| 1280x720 | Before | Ghost | 89.70 / 89.72 | 91.71 / 91.70 | +2.2% / +2.2% |
| 1280x720 | Before | Six planned | 94.47 / 94.45 | 96.97 / 96.95 | +2.6% / +2.7% |
| 1280x720 | After | Tool away | 85.52 / 85.52 | 84.16 / 84.17 | -1.6% / -1.6% |
| 1280x720 | After | Ghost | 86.59 / 86.52 | 86.09 / 86.03 | -0.6% / -0.6% |
| 1280x720 | After | Six planned | 93.10 / 93.06 | 92.40 / 92.29 | -0.7% / -0.8% |
| 1920x1080 | Before | Tool away | 112.22 / 112.26 | 112.58 / 112.46 | +0.3% / +0.2% |
| 1920x1080 | Before | Ghost | 113.35 / 113.32 | 115.18 / 115.09 | +1.6% / +1.6% |
| 1920x1080 | Before | Six planned | 118.99 / 118.94 | 120.83 / 120.82 | +1.5% / +1.6% |
| 1920x1080 | After | Tool away | 112.93 / 112.93 | 114.44 / 114.88 | +1.3% / +1.7% |
| 1920x1080 | After | Ghost | 110.03 / 109.93 | 112.57 / 113.17 | +2.3% / +2.9% |
| 1920x1080 | After | Six planned | 117.03 / 116.97 | 120.03 / 120.68 | +2.6% / +3.2% |

## Package and limits

- Player relative to the evidence root is `build/CCF-Linux-x64/CCF.x86_64`. Its sibling `build-identity.json` identifies the built code commit above.
- Executable SHA-256 is `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`. The two players use the same Unity launcher. The folder digest covers the game data too.
- Folder digest is `6319bdfbdeda6241971cc500870f557b1925314543d056102d42cd49f49a7419`. Reproduce inside the player folder with `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum`.
- All 31 retained player logs showed zero exceptions, including the preliminary runs. The task’s Unity, private servers, players and virtual displays are closed. The earlier player remains in its original location. Free space was above 13.5 GB at handoff.
- The live exercise covered a first guided visit through one checklist mark. It did not replay the entire tutorial. Changed walks, stale requests, batch refusals, unavailable flags and rapid input were exercised with test doubles or Unity tests. The live interruption was a dropped reply followed by recovery. A prolonged real outage, a live death, other operating systems and other screen sizes were not exercised.
- This is a local branch awaiting independent review, owner wording approval and the owner’s rendered playtest before integration. No publication, integration or owner approval is claimed.
