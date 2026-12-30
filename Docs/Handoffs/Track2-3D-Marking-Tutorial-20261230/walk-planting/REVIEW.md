# Independent review: planting in the Unity 3D walk, Build B step 1

- **Commit reviewed:** `d1eb8e67eeb43c80acd5975ddf3999d6eec7d3ec`. Built code is `8bf042716de5d51b9f10232d60a197d3549150d7`; only the handoff changed after it.
- **Base:** `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`
- **Server:** the Build A server built from `8b75fac7b84964dc1a96dc37ac4fa7b4ae7b549f`
- **Reviewed:** 2026-12-30, on `review/unity-3d-walk-planting-20261230`. The reviewer did not write the code and added only this file.
- **How:** full diff read, all 10 proof sheets viewed, and the supplied Linux player run with real keyboard, mouse and wheel input on random private ports. The Unity Editor was not opened, so the EditMode and PlayMode suites were not rerun.

No blocking problem was found. The owner should look closely at the ghost sapling (finding 1).

## Evidence names

- **Own captures** are in `~/ccf-scratch/unity-3d-walk-planting-20261230-review/shots/`. At 720p, `02-oak-ghost` means `rfree720-first-02-oak-ghost.png`; numbers 20 and above start `rfree720-return-`. At 1080p, files start `rstory1080-first-`, `rstory1080-return-` or `rguards1080-guards-`. Guided captures start `rguided720-guided-` and `rguided1080-guided-`.
- **Builder sheets** are `01` to `05` in `~/ccf-scratch/unity-3d-walk-planting-20261230/proof/`.
- **Builder records** means the reviewer checked the builder's saved requests, snapshots and logs but did not repeat that step.

## Sign-off

| Requirement or owner decision | 1920x1080 | 1280x720 |
|---|---|---|
| P takes out and stows the tool; the wheel changes species | VERIFIED (02-oak-ghost, 03-tool-off, 05-beech-ghost) | VERIFIED (same names) |
| Sessile oak and European beech planted as drafts | VERIFIED (04-oak-planned, 05-beech-ghost) | VERIFIED (same names) |
| One click sends one request; a double click never adds two saplings | VERIFIED (25-slow-double; see finding 2) | VERIFIED (15-after-double, 25-slow-double) |
| Tablet, free cursor, pause, Esc and lost focus cannot plant | VERIFIED (09-tablet, 12-paused; focus and cursor by server order count) | VERIFIED (09-tablet, 10-cursor, 11-esc-stowed, 12-paused, 29-unfocused) |
| Too close to a tree or sapling is refused by the server, with nothing added | VERIFIED (07-spacing, 08-adult) | VERIFIED (06-same-spot-again, 07-spacing, 08-adult) |
| Outside the rack: no ghost, no request, clear notice | VERIFIED (28-outside) | VERIFIED (28-outside) |
| U reverses the newest action, planting then mark | VERIFIED (21-mark-and-planting, 22-undo-one, 23-undo-two) | VERIFIED (same names) |
| U never removes an order from an earlier walk | VERIFIED (20-return; no request sent) | VERIFIED (20-return; no request sent) |
| Planned saplings return in place, with dashed rings, from the server snapshot | VERIFIED (20-return) | VERIFIED (20-return) |
| Approve and execute stay on the Stand Map; an approved plan cannot be changed in 3D | VERIFIED (sheet 03; builder records) | VERIFIED (sheet 03; builder records) |
| Executed saplings appear once, as normal saplings without a ring | VERIFIED (sheet 03; builder records) | VERIFIED (sheet 03; builder records) |
| Drafts and planted saplings survive save, close and load | VERIFIED (builder records; no separate image) | VERIFIED (builder records; no separate image) |
| A lost reply repeats the same request and adds one order | VERIFIED (sheet 01; builder records) | VERIFIED (sheet 01; builder records) |
| Light word and mild warning; no "too dark" refusal | VERIFIED (05-beech-ghost; that spot was then accepted) | VERIFIED (05-beech-ghost; that spot was then accepted) |
| Ghost never signals "allowed"; no spacing rule copied into Unity | VERIFIED (08-adult: same blue ghost at a refused spot; code) | VERIFIED (08-adult; code) |
| Ghost and planned saplings stand on the true ground | VERIFIED (sheet 02, steep ground; code) | VERIFIED (sheet 02, steep ground; code) |
| Ghost, planned and planted look clearly different | VERIFIED (sheet 02; owner still judges the look) | VERIFIED (sheet 02; owner still judges the look) |
| Guided Scenario 1 has no tool and an unchanged HUD | VERIFIED (40-guided, 41-guided-after-p, sheet 05) | VERIFIED (40-guided, 41-guided-after-p, sheet 05) |
| Frame time within 10% of the approved cleanup player | VERIFIED (builder's `frames.md`, worst +3.2%; not remeasured) | VERIFIED (builder's `frames.md`, worst +2.7%; not remeasured) |

These do not depend on screen size:

| Requirement | Result | Evidence |
|---|---|---|
| Tool hidden unless both server flags are true | VERIFIED | `RackSession.Snapshot` and the `MissingCapabilityLeavesMarkingAlone` cases |
| Hidden on guided, look-only and approved walks | VERIFIED | `CanPlant` requires `CanMark` and `FreeWalk`; tests cover each case |
| One retry after an out-of-date fence | VERIFIED | `SendPlanting`; the `stale` and `twice` tests |
| Results read from `planting.results` by position; a refused Remove with a null order ID is handled and the sapling stays | VERIFIED | `PlantingResult`; `NullRemovalIdDoesNotShiftBatchPositions` and `RefusedRemovalKeepsTheOrderAndItsUndo`. Not provoked live |
| Shared materials untouched | VERIFIED | The ghost and rings use `new Material(...)` copies. The SprayMist asset is not in the diff |
| Temporary objects released on leaving | VERIFIED | `RackPlanting.Dispose`; `LeavingDestroysTheGhostAndItsPrivateMaterials` |
| `RackGround.cs` change is needed and harmless | VERIFIED | It only returns the floor collider that was already created, so aiming can recognise ground |
| Only permitted files; no private names or absolute home paths | VERIFIED | 16 files; no scene, prefab, material, shader, ProjectSettings, Packages, save-format or server change |
| Player and proof come from the stated code | VERIFIED | `build-identity.json` and every AFTER capture record name `8bf042716`; BEFORE records name `cd8961575`; all 36 raw frames match the native captures byte for byte |
| No exceptions | VERIFIED | 0 in the reviewer's 7 Player.log files and 0 in the builder's 31 |

## Findings

None are blocking.

1. **Medium, for the owner's visual check: the ghost looks nearly solid, not see-through.** Its leaves are drawn as overlapping pale blue squares, because the replacement material has no leaf cut-out. It is easy to tell from planned and planted saplings, but hides what is behind it and barely shows the species. Reproduce: press P and compare oak with beech (`05-beech-ghost`). File: `Assets/ForestPrototype/Bridge/RackPlanting.cs`, `GhostMaterial`, and `RackSaplings.cs`, `Draft`.
2. **Low: a normal-speed double click sends a second request.** With about 0.4 s between clicks, the first reply has already arrived, so the second click is sent and refused. The success notice is replaced by "That spot is already in the Work Plan." There is still only one order. A faster double click sent one request. Ignoring clicks while the aim has not moved from the sapling just placed would fix it. Reproduce: P, then double-click (`25-slow-double`). File: `RackPlanting.cs`, `Aim`.
3. **Low: "Planting added to the Work Plan." can outlast a quick Undo by up to about 3 seconds.** Mark notices are withdrawn when they stop being true; planting notices are not. Found by reading, not captured. File: `RackPlanting.cs`, `Confirm`.
4. **Low: a removal refused because the order no longer exists would block Undo for the rest of the visit.** The entry stays on top of the list, so earlier marks cannot be reached with U. The Stand Map is locked during a walk, so this should not happen in normal play. Found by reading. File: `RackSession.cs`, `SendPlanting`.
5. **Note: the tool also appears on an unguided marking walk within a Scenario 1 woodland.** The check is for a guided visit, not for the woodland. This matches the design, which excludes guided visits only. The Year 8 lesson also needs a shelter, which this tool cannot add. Found by reading.
6. **Note: the pause card still says "Spray: none. Confirmed marks stay in the draft."** It does not mention plantings. Existing wording, seen in `12-paused`.

## Wording notes for the owner

No line states a rule the engine lacks. The light words and limits match the Stand Map.

- **"Very shaded · Little light in this square."** says the same thing twice and wraps onto two lines at 1080p, and for beech at 720p. The Stand Map says "Very shaded is poor for both", which is more useful. Shorter option: "Very shaded · Poor for oak and beech".
- **"Too close to a tree."** is true, but the rule covers living trees only. A stump does not block planting. "Too close to a living tree." is more exact.
- **"Choose ground in the rack where you started."** is clear and matches the existing marking message.
- **"Planting added to the Work Plan."** could be read as already planted. "Draft planting added to the Work Plan." is safer.
- **"Dashed ring · Planned"** appears under "Draft planting" even before anything is planned. It works as a key, but may puzzle a first-time player.
- **The two shelter messages** cannot appear in this step. Approving them now is harmless.

## Do the new tests catch breakage?

Yes. The builder's saved result for the first capability test shows it failing before the code existed (`logs/red`, 1 run, 1 failed). By reading: if `Plant` stopped checking `Sending`, `OneClickOneDraftAndSharedUndoOnlyWithinThisVisit` would fail, because it holds the first reply and expects the second `Plant` call to return false. If the lost-reply path made a new request ID, the `lost` case would fail, because it compares the two requests exactly. No fault was injected and run, because that needs the Unity Editor.

A gap: `ASecondClickWaitsAndReadOnlyWalksCannotEquip` covers a second click only while the first is still being sent, so it does not notice finding 2.

**AutoCompetitors-off profile:** it does not hide a fault from this change. The three distant-rival failures are in the saved run of the untouched base code, and this diff does not touch that preference or the rival comparison. A fresh-preference run of the new code was not made.

## Not checked by the reviewer

The Unity test suites, frame times, approve/execute, save/load, year advance and the dropped reply were not rerun. The builder's frame times were only read. The saved records for the other steps were rechecked with the builder's comparison script and passed at both sizes. Windows, other screen sizes, a long outage and a full guided Scenario 1 playthrough remain untested. All players, servers and displays started for this review are closed.

INTEGRATION DECISION: APPROVED
