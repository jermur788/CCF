# Task 3 — European beech at the waymark
Local branch `feat/unity-3d-stage3-beech-planting-at-pin-20270102` from `1d9ba20e2eeeb674ddb5de76518ff54ef3415581`.
Code `f0d8ecac7519ad84f79bbf8cdb1626ddfad19d4d`. Tablet change separately committed as `5aae7ac3d`. Pending independent re-review and coordinator publication.
Changed the rack session, planting tool, pin, stand, HUD, objective list, journal and tablet, plus EditMode and PlayMode coverage. The test assembly references the installed Input System, test framework and JSON library.
No changes to scenes, packages, ecology, simulation, save formats, Stand Map code or approval rules. No unrelated edits retained.

## Contract and behaviour
The page registers `{rackIndex, fence, walkKind:"rack", mode:"mark", objective:null, groundPin:{x,z,rackId[,label]}, preferences?}`. No launcher stage is needed.
Guided planting requires a live walk and snapshot, an unapproved writable starting rack with area ID, ecological year ≥8 and both `draftPlanting` and `draftPlantingRemoval` true on status.
Pins require finite numeric x/z inside or on the named rack polygon, a nonempty string rackId, no unknown fields and an optional 1–120 character label without control characters.
Missing objectives, `s1-gap` and new IDs qualify. Exclusions are `s1-pocket`, `s1-replicate`, `s1-walk-mark`, `s1-after-thinning`, `s1-follow-up`, `s1-closing` and pocket/replicate launcher hints.
Observe stays read-only. Missing or invalid pins retain prior access and species defaults. Cross-rack pins need a matching fenced neighbour. Planting remains in the starting rack.
Eligible free walks keep marking and can ignore the guidance. They face the waymark on arrival. P starts with beech, scroll changes species and shade stays advisory.
A confirmed beech from this walk within 1 m horizontally ticks the card. This is a gameplay tolerance of two minimum planting spacings. Other orders remain in the draft.
On entry and refresh the waymark also counts a pending or approved beech order or a living planted European beech within the same radius. The bridge omits dead and inactive saplings.
A matching approved plan shows completion in read-only mode. Only orders added on this walk enter Undo or Lift. Earlier off-target planting gives no “added elsewhere” feedback.
Undo or lift of the last matching order clears the tick. A completed card lets Esc stow and pause together. Task 2’s highlight persists through Resume until used.
Tab refits the available map at 1× on reopening in another rack or with the arrow off the map. Otherwise it keeps the zoom.

## New player text
- Waymark
- Plant a European beech at the waymark
- Walk to the waymark. Oak needs more light and comes later.
- [P] Take out the spade
- Click to add to the draft Work Plan
- Draft added elsewhere. Plant within 1 m of the waymark.
- European beech added to the draft Work Plan.
- A European beech is already in the Work Plan.
- A European beech is growing at the waymark.
- [Esc] → Return to Stand Map
- Open the waymark’s rack from the Stand Map to plant there.

Reused labels include “Planting   ·   Draft only” on entry and “Pause” on completion.

## Repair 1 and verification
Started at `8c9e8302850b98cfe4a9d46bc8c3d59900eb53c8` following review `e916ebce6`. Evidence root E is `~/ccf-scratch/shift-3d-20270102-evidence/task3/`.
B-1 reproduced on L03. The page returned P2W0001 and then living PJ0001, yet the card stayed empty both times. See E/`r1-before-720-{again,executed}/{arrival,pause}.png`.
B-1 repair `f0d8ecac7` separates current orders from earlier planting. It uses the matching rack snapshot, including a fenced neighbour. EditMode covers stale snapshots, lost or cleared planting, oak, distance, approval, lift and Undo.
B-2 reproduced by bypassing the refit call in Render. The old tablet suite passed 29/29. The new PlayMode tests failed for both a visible crossing and a same-rack offscreen arrow, each still at ×4.0.
B-2 repair `50dadea35` exercises real RackTablet rendering, lowering, reopening and the zoom label. With the call restored both refits show ×1.0 and the visible same-rack control keeps ×4.0.
Unity 6000.6.0f1 Linux x64. Compile 0 errors. All 272 normalized warnings match baseline. Final affected EditMode 716/716, full PlayMode 26/26, full EditMode 1,263/1,263.
`RackBeechPlayTests.WaymarkToDraft` uses real Input System events against a loopback HTTP test double. Both cases failed with the unlock removed on the initial build.
Gate logs in `~/ccf-scratch/shift-3d-20270102/logs/` under r1old, r1mut, r1reopen, r1final, r1affected, r1full and t3mutant.
Player `~/ccf-scratch/shift-3d-20270102/build/CCF-S1-20270102-L04-f0d8eca-Linux-x64/`. L02 and L03 retained.
Folder SHA-256 `93bedc474607a03ce55f4f766dedb53e7d73d7a579481669267af67c342652ed`. Executable SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`.
A second local digest calculation matched. The existing full art-pack checksum warning remains. Required files matched.

## Live verification at 1280×720 and 1920×1080
Combined server at `975483b27`, headless Chromium and L04 on private displays. Only the native launcher was substituted. The harness launched Unity from the page’s actual walk message.
Load Agent Stage 3, open the first observation walk, return, inspect a ground cell and pin MA-A (13.75, 21.25). Continue to choose-planting and open Walk again.
The page registers mark with null objective. Walk forward with W, aim at the cyan waymark under the compass cue, press P and click despite “Very shaded here.”
See the tick, press Esc once, resume, press Esc again and click the gold Return to Stand Map button. The player exits cleanly and the page lists one pending European beech.
For H = 720 or 1080 see E/`r1-H-plant/{arrival,aim,planting,complete,pause,resumed,pause-return}.png` and `confirmed.json`.
Both snapshot and walk returned P2W0001, Plant, MA-A, beech. Coordinates below are metres east and north, first snapshot then walk.
- 720p (13.751657, 21.250553) and (13.7516565, 21.2505531).
- 1080p (13.749648, 21.249882) and (13.7496481, 21.2498817).

Reopen the same rack and pin while pending, after approval, then after Execute. Each return shows a tick with accurate text and one Esc opens pause. Fresh private preferences exercise the first-use highlight for each case.
See E/`r1-H-{again,approved,executed}/{arrival,pause}.png` and `r1-H-approved/blocked.png`. P and click on the approved walk leave the order unchanged.
E/`r1-H-page/` contains survey-pin, pending, approved and executed PNGs and per-walk entry, snapshot and returned JSON. Only the Stand Map approved and executed the draft.
E/`r1-H-tablet/{zoom,keep,walked,cross,offscreen,restored}.png` shows held zoom, Rack 1 to 2 reopening at 1× and offscreen arrow reopening at 1×.
At 720p, queue beech and shelter at the pin on the page. The tick appears on entry. See E/`r1-720-queued/{queued,arrival,pause}.png`.
E/`r1-720-lift/{earlier,beside-right,kept-right,beside-u,kept-u}.png` shows removal of a second nearby order by Lift then Undo. Earlier beech and shelter, and the tick, remain.
E/`r1-720-gap/{waiting,refused,oak-accepted,complete,unticked}.png` covers s1-gap mark, off-target, duplicate, oak, beech and final Undo. Observe rejected edits (409), invalid pin rejected on registration (400).
The page’s separate sheltered-planting lesson still awaits a shelter for the unsheltered Unity draft. Invalid-pin fallback and cross-rack completion have automated coverage only.
The first 720p page capture read the approved snapshot after the page already executed. The repeat waited for each capture before continuing. Use r1-proof-720.log for the final 720p page files.
The 1080p tablet run was interrupted after crossing racks. The complete rerun is recorded in r1-tablet-1080.log.
Scratch scripts and logs under `~/ccf-scratch/shift-3d-20270102/task3/`. See go1, play/r1.py, play/r1.cjs, r1-720.log, r1-proof-720.log and r1-1080.log. Zero Player.log exceptions.
