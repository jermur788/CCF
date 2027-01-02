# Task 2 | Clear undergrowth and the Stage 4 waymark

Local branch `feat/unity-3d-undergrowth-live-and-stage4-oak-20270102` from `45aacafb527af64d68a68809bb37de020100b67d`.
Code `400dcd832ec1f5ab673b6d34074d2abc8ccdc92f`. No push or merge.
`S` means `~/ccf-scratch/shift-3d-pass3-20270102`.

## Behaviour

- One target controls the initial kit, matching drafts, living planted trees, tick and return prompt. Scroll still selects either species.
- Read `walk.lesson` from the initial fenced rack snapshot. Both planting walks keep `objective:null`. The launcher is unchanged.
- Stage 3 sends `{"id":"02-bringing-on-next-generation","stage":3,"plantSpeciesId":"beech"}`. The default and words are unchanged.
- Only `{"id":"s1-04-expanding-light","stage":4,"plantSpeciesId":"sessile-oak"}` switches a valid planting waymark to oak.
- Free play after Scenario 1, missing, malformed and other lessons keep European beech at an eligible waymark. Without one, the kit starts on Sessile oak and there is no planting objective.
- The 1 m rule is unchanged. Earlier orders stay outside Undo. An approved plan stays read-only. Neighbouring pins never move editing rights.
- The existing T and Y controls start off. Y needs all three status flags `draftPlanting`, `draftPlantingRemoval` and `draftSpotClear` true.
- No new clearing action was needed. Extras omit species on send and return null species. Each accepted order gets its own ID.

## All new player wording

- Plant a Sessile oak at the waymark
- Walk to the waymark. Sessile oak needs a bright gap.
- Sessile oak added elsewhere. Plant within 1 m of the waymark.
- Sessile oak added to the draft Work Plan.
- A Sessile oak is already in the Work Plan.
- A Sessile oak is growing at the waymark.
- Open the waymark’s rack on the Stand Map to plant a Sessile oak.

## Live proof

Unity 6000.6.0f1, URP 17.6.0. Compile zero errors, 272 normalized warnings identical to base. Affected EditMode 996/996, full PlayMode 33/33, full EditMode 1335/1335.
The first affected run was interrupted before results. The retry used the same harness with an isolated scratch Temp. The original stale lock was reported to coordination.
Linux x64 export passed at `S/build/CCF-S1-20270102-L02-400dcd8-Linux-x64`. Pack-wide checksum differed, required files matched.
Gate commands and logs are in `S/work2/{gates,resume,recover.log,warnings}` and `S/logs/oak-*`.
The production Stand Map page registered the walks on the combined server `cace4b0c6268b4bd97894e823f9e3a40f39eb3be`.
The scratch driver received the desktop launch message, started the real player, recorded loopback HTTP and sent X11 keys and mouse. The packaged launcher was outside this run.
Reproduce with `bash "$S/work2/suite" fresh-720 fresh-1080 oldcheck-720 oldcheck-1080` using fresh labels. Audit with `S/work2/audit.py` from its directory.
At the Year 8 pin, P starts with European beech. T and Y then left-click add the tree, shelter and clearing. Esc opens the return menu.
Year 12 starts with Sessile oak. Scrolling to beech and planting at the pin leaves the box empty. After Undo, scroll back to oak, press T and Y and click. The box ticks.
U and right-click each untick and remove all three walk orders, preserving the earlier map oak. Replant and return for the Work Plan.
The second walk recognises the draft. After approval P stays unavailable. Executing both oaks advances the Stand Map to cycle review.
The next walk recognises the sheltered living oak. Both new patch readings are zero at execution (bramble and bracken).

## Recorded requests

Exact `planting` arrays at 720p, sent to `POST unity-bridge/proposals` with leaseId, walkId, requestId and fence.
- `[{"kind":"Plant","areaId":"MA-A","xM":18.75,"zM":21.2517967,"speciesId":"beech"},{"kind":"Shelter","areaId":"MA-A","xM":18.75,"zM":21.2517967},{"kind":"SpotClear","areaId":"MA-A","xM":18.75,"zM":21.2517967}]`
- `[{"kind":"Plant","areaId":"MA-A","xM":18.75,"zM":16.2519875,"speciesId":"sessile-oak"},{"kind":"Shelter","areaId":"MA-A","xM":18.75,"zM":16.2519875},{"kind":"SpotClear","areaId":"MA-A","xM":18.75,"zM":16.2519875}]`
- At 1080p only zM changed within these arrays, to 21.2483711 for beech and 16.2538929 for oak.
- Undo sent `[{"kind":"Remove","areaId":"MA-A","orderId":"P2W0008"}]`, then separate requests for P2W0009 and P2W0007 (shelter, clearing, plant). Lift removed P2W0011, P2W0012, P2W0010.
- The final 3D oak, shelter and clearing were P2W0013–15. P2W0005 was the earlier map oak.

## Evidence and limits

- Updated server across both sizes gave 24 proposals, 40 accepted entries and zero rejections. All 510 recorded HTTP replies were 200.
- Pass2 server `44fa9a1ea` hid Y and kept the beech words at both sizes. All four entries were accepted. No exceptions in any of the 12 player logs, no server or page errors.
- `S/task2/readback` holds status, walk, snapshot plan and living trees at each checkpoint, plus requests and replies in `proposals.jsonl` (lease omitted), server and HTTP logs. Raw player logs are under `S/work2`.
- `S/task2` holds paired 720p and 1080p PNGs. 01–02 beech, 03–08 oak and undo/lift, 09–10 draft and walk receipt, 11–14 repeat, approved, executed and living, 15 Pass2.
- 09 comes from each matching player run. The supplemental 10 receipt uses the same 1080p walk at both page sizes. At 720p scroll to see all three orders.
- The two labels and On/Off states fit without overlap. Foliage partly hides the ribbon and rings at this moderate-light oak pin. The post moved 44 cm clear of the shelter.
- Neighbouring rack, earlier oak at the pin, living beech at the pin, off-pin then on-pin oak and malformed lessons were covered by Unity tests. The post-scenario fallback follows the missing-lesson path. No full post-scenario playthrough or Windows check.
