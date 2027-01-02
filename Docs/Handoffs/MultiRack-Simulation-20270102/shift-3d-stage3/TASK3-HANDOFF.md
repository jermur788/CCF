# Task 3 — European beech at the waymark
Local branch `feat/unity-3d-stage3-beech-planting-at-pin-20270102` from `1d9ba20e2eeeb674ddb5de76518ff54ef3415581`.
Code `4d05d920f3e4675fffb95ddd7ea133ecab80af8d`. Tablet change separately committed as `5aae7ac3d`. Pending independent review and coordinator publication.
Changed the rack session, planting tool, pin, stand, HUD, objective list, journal and tablet, plus EditMode and PlayMode coverage. The test assembly references the installed Input System, test framework and JSON library.
No changes to scenes, packages, ecology, simulation, saves, Stand Map or approval. No unrelated edits retained.

## Contract and behaviour
The page registers `{rackIndex, fence, walkKind:"rack", mode:"mark", objective:null, groundPin:{x,z,rackId[,label]}, preferences?}`. No launcher stage is needed.
Unity checks the live walk and snapshot, an unapproved writable starting rack with area ID, ecological year ≥8 and both `draftPlanting` and `draftPlantingRemoval` true on status.
Pins require finite numeric x/z inside or on the named rack polygon, a nonempty string rackId, no unknown fields and an optional 1–120 character label without control characters.
Missing objectives, `s1-gap` and new IDs qualify. Exclusions are `s1-pocket`, `s1-replicate`, `s1-walk-mark`, `s1-after-thinning`, `s1-follow-up`, `s1-closing` and pocket/replicate launcher hints.
Observe stays read-only. Missing or invalid pins retain prior access and species defaults. Cross-rack pins need a matching fenced neighbour. Planting remains in the starting rack.
Eligible free walks keep marking and can ignore the guidance. They face the waymark on arrival. P starts with beech, scroll changes species and shade stays advisory.
A confirmed beech from this walk within 1 m horizontally ticks the card. This is a gameplay tolerance of two minimum planting spacings. Other orders remain in the draft.
Undo or lift of the last matching order clears the tick. A completed card lets Esc stow and pause together. Task 2’s highlight persists through Resume until used.
Tab refits the available map at 1× on reopening in another rack or with the arrow off the map. Otherwise it keeps the zoom.

## New player text
- Waymark
- Plant European beech within 1 m
- Walk to the waymark. Oak needs more light and comes later.
- [P] Spade · Draft only
- Click to add to the draft Work Plan
- Draft added elsewhere. The waymark is still waiting.
- European beech added to the draft Work Plan.
- [Esc] → Return to Stand Map
- Open the waymark’s rack from the Stand Map to plant there.

Reused labels include “Planting   ·   Draft only” on entry and “Pause” on completion.

## Verification
Unity 6000.6.0f1 Linux x64. Compile 0 errors, 272 normalized warnings identical to baseline. Affected EditMode 701/701, PlayMode 23/23, full EditMode 1,248/1,248.
`RackBeechPlayTests.WaymarkToDraft` uses a loopback HTTP test double, real rack construction, input events, aim, request and HUD for null and gap objectives. Both failed when the pin unlock was removed, then passed restored.
Gate logs in `~/ccf-scratch/shift-3d-20270102/logs/` under t3final, t3affected, t3full and t3mutant. Earlier test development corrected an ambiguous input type, missing stand year and focus handling.
Player `~/ccf-scratch/shift-3d-20270102/build/CCF-S1-20270102-L03-4d05d92-Linux-x64/`. L02 retained.
Folder SHA-256 `fd40829fb582a94f322a4c1a1d135b554f3f57b785f19c725bcd790563622f61`.
Evidence `~/ccf-scratch/shift-3d-20270102-evidence/task3/`. L02 before images in old-720-entry, old-720-gap, old-720-tablet and old-1080-main.
Executable SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`. Build reported the existing full art-pack checksum difference. Required files matched.
After an early compiler failure, a scratch harness allowed the verified stale lock once. Unity cleared it. All final gates used the original shared harness.

## Live proof at 1280×720 and 1920×1080
Combined server at `975483b27`, headless Chromium and L03 on private displays. Only the native launcher was substituted. The harness launched Unity from the page’s actual walk message.
Load Agent Stage 3, open the first observation walk, return, inspect a ground cell and pin MA-A (13.75, 21.25). Continue to choose-planting and open Walk again.
The page registered mark with null objective. Walk forward with W, aim at the cyan waymark under the compass cue, press P and click despite “Very shaded here.”
See the tick, press Esc once, resume, press Esc again and click the gold Return to Stand Map button. The player exits cleanly and the page lists one pending European beech.
Both snapshot and walk returned P2W0001, Plant, MA-A, beech. Coordinates below are metres east and north, first snapshot then walk.
- 720p (13.746287, 21.248762) and (13.7462873, 21.2487621).
- 1080p (13.750707, 21.250237) and (13.7507067, 21.2502365).

The page’s separate sheltered-planting lesson still awaits a shelter. Unity sends a draft planting only.
For H = 720 or 1080, see `new-H-main/{arrival,aim,planting,complete,pause,resumed,pause-return}.png` and `confirmed.json`.
See `new-H-page/{survey-pin,work-plan}.png`, `main-entry.json` and `main-returned.json` for the real registration and returned plan.
Direct s1-gap mark in `new-H-gap/` kept C available. Off-target beech stayed pending without a tick. Duplicate refusal added nothing. Undo, then oak at the pin also left the box empty.
Undo again, switch back to beech and plant at the pin. U cleared the tick and both server lists. See waiting, refused, oak-accepted, complete and unticked PNGs.
`new-H-denied/blocked.png` shows observe with pin. P and click did nothing. Direct proposal returned 409 WalkObserveOnly. Invalid pin registration returned 400 with idle walk.
Invalid-pin fallback and cross-rack planting guidance were tested in EditMode only. The live invalid registration never entered Unity.
`new-H-tablet/{zoom,keep,walked,cross,offscreen,restored}.png` shows 3.052× kept on reopening, then 1× after walking from Rack 1 into Rack 2 and 1× after panning off the player.
Scratch scripts and logs under `~/ccf-scratch/shift-3d-20270102/task3/`. Capture retries corrected mouse timing, button targeting and an interrupted run. Zero exceptions in Player.log.
For the final evidence use proof720.log and close1080.log for the page, live720.log and close1080.log for gap, live720.log and proof1080.log for tablet and denied. Earlier attempts are retained.
