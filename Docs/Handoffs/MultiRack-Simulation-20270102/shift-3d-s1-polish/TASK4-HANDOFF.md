# Task 4 — Planting options on foot

Branch `feat/unity-3d-planting-undergrowth-and-shelter-20270102` from `520ca97ae`. Local commits only.
Pin fallback `14b74a9ae`, grouped delivery `0413bf793`, final code `07195e128b61c5dee88789d6ab1bdfeb1ec8029e`.
Evidence root S is `~/ccf-scratch/shift-3d-polish-20270102`. No server, model, save format or simulation changes.

## Behaviour and controls

- P equips the spade. T toggles protection. Y toggles clearing only with boolean `draftSpotClear: true`. Both default off and survive stowing during the walk.
- The current server advertises draft planting and removal only. Clearing is **not live**. It needs SpotClear validation, recording, ordered results, removal and snapshot support before advertising the flag. This client never sends SpotClear without it.
- One confirmed click adds one undo entry. U or right-click removes only this walk's accepted IDs, waiting for each extra before the plant. A refused extra leaves the plant. If Plant fails, immediately remove any extras accepted from that request.
- Pending and approved shelters match by rack, state and exact x/z. The existing active tube uses the same slope placement as an executed shelter. The spade reveals the group together after the stroke. Clearing adds a 0.564 m ring.
- If no pin approach qualifies, use the normal start search. Tests exercise trunk diameter, sapling spacing and a physics collider between the walker and the pin.

## New player text

- The species and light chip gains `[T] Add browse shelter Off` or `[T] Add browse shelter On` and, when supported, `[Y] Clear undergrowth Off` or `[Y] Clear undergrowth On`.
- Controls key `T` — “Add browse shelter while planting. It protects the sapling from deer for 8 years.”
- Controls key `Y` — “Clear undergrowth on about 1 m² around each new sapling.”
- Partial refusal begins “Planting added.” followed by “No browse shelter was added.” and/or “Undergrowth clearing was not added.” No other player text changed.

## Wire contract

The proposals POST retains `leaseId`, `walkId`, `requestId`, `fence` and `planting`. The array below uses the 720p page coordinates. The live click sent the first two entries only. SpotClear shows the optional third entry for a supporting server. Species is beech or sessile-oak. Coordinates are identical across entries.

```json
[{"kind":"Plant","areaId":"MA-A","xM":13.749771,"zM":21.25262,"speciesId":"beech"},{"kind":"Shelter","areaId":"MA-A","xM":13.749771,"zM":21.25262},{"kind":"SpotClear","areaId":"MA-A","xM":13.749771,"zM":21.25262}]
```

Lift and undo send `[{"kind":"Remove","areaId":"MA-A","orderId":"P2W0002"}]` for Shelter, then any SpotClear, then Plant with its own ID. Each uses the returned fence. Refused-plant cleanup batches only accepted extras.

## Verification

- Unity 6000.6.0f1 on Linux. S/logs/t4release*.commit and build.commit identify the final code. Compile 0 errors, 272 normalized warnings identical to base. Affected EditMode 1,071/1,071, PlayMode 30/30, full EditMode 1,309/1,309. An earlier PlayMode run exposed a reflective helper using the old argument count. Fixed and reran all gates.
- S/build/CCF-S1-20270102-L04-07195e1-Linux-x64 passed with 187 files. Same 209 build warnings as L03. The pack checksum differs from its manifest, but all required files match.
- S/work4 holds raw logs and snapshot evidence. S/task4 holds original PNGs at 1280×720 and 1920×1080.
- Real keys in the Year 8 checkpoint, Rack 1. Equip P, press Y on the current server and click near (13.75,21.25). Only Plant P2W0001 appeared. Press T and click the same spot. Duplicate refused, original stayed alone. U emptied the draft.
- At both sizes P2W0003 Plant and P2W0004 Shelter stayed pending through pause/resume. U removed both. P2W0005 Plant and P2W0006 Shelter disappeared together on right-click. No other orders remained. At 720p the spot was (13.7498665,21.251514), at 1080p (13.750381,21.245632).
- The older page script expected an initial survey walk. That attempt ended early. The current Stage 3 starts with Overlays. Use Regeneration to queue a sheltered beech on the Stand Map, pin a second square, then P, T, click near the pin. Check the tick, Esc and Return to Stand Map. Inspect Work Plan, Approve, then Execute.
- Work Plan readback for both sizes in S/work4/proof-{720,1080}-page. The Stand Map pair P2W0001/2 was near (18.75,11.25). The walk pair P2W0003/4 was at (13.749771,21.25262) and (13.749941,21.250687) respectively. Each pair was Plant then Shelter at identical coordinates.
- Earlier orders survived right-click and U on re-entry. All four changed from pending to approved. Guided entry was blocked while approved. Pausing the lesson allowed an observe-only walk. P, T, Y, clicks and U left all four intact.
- Execute emptied the plan. PJ0001 and PJ0002 returned as living European beeches at the original spots, height 0.6 m, hasShelter and shelterActive both true. An interrupted post-execution capture was repeated in full.
- PlayMode RackBeechPlayTests uses real Input System events against a bridge double and checks exact ordered additions and removals, waymark tick, return and undo. Both flag states passed. A plant accepted with a refused extra was covered by EditMode doubles only. The server does not offer atomic rollback if communication fails during cleanup.
- Captures 01–12 cover off, shelter-on, sheltered, after-undo, work-plan, reopened, approved, executed, map-queued, after-lift, refused and resumed. 13–17 are explicitly labelled double-off, double-clear, double-shelter, double-both and double-minimal. The layout double blocks all proposals. Suffixes are -1280x720.png and -1920x1080.png.
- Separate Stand Map–only runs confirmed that the draft shelter appeared and neither lift nor undo removed the earlier pair. All 21 Player.log files contained zero exceptions, including baseline and interrupted runs. See S/work4/audit.log.
- No server-backed SpotClear result was attempted. The completely blocked rack fallback was tested in EditMode only. No push, merge or integration claim.

Executed-By: codex/gpt-6.3-astra/high
