# Task 3 review: European beech at the waymark, and the tablet refit
Base `1d9ba20e2eeeb674ddb5de76518ff54ef3415581`, code `4d05d920f3e4675fffb95ddd7ea133ecab80af8d`, tip `8c9e8302850b98cfe4a9d46bc8c3d59900eb53c8`.
Player L03-4d05d92, folder SHA-256 recomputed and equal to `fd40829fb582a94f322a4c1a1d135b554f3f57b785f19c725bcd790563622f61`.
Evidence root R = `~/ccf-scratch/shift-3d-20270102/review-task3/`. Images are in `R/captures/new-{720,1080}-<walk>/`, logs in `R/logs/`.
Real combined Stand Map server and page, real X11 keys and mouse, both sizes. Only the native launcher was replaced. No exception in any of my Player.log files.

| Requirement | Result | Evidence |
|---|---|---|
| Pin on the real page, walk start registers mark, null objective, groundPin | VERIFIED real path | main720.txt, r2-a.txt |
| Arrival has no "Look only"; waymark on compass and ground | VERIFIED real path | plant/arrival |
| P gives the spade with beech chosen; "Very shaded here" warns but plants | VERIFIED real path | plant/aim, after-click |
| Planting in server snapshot and walk reply, same order, species, rack and position | VERIFIED real path | plant/after-click.json |
| Tick, one Esc to pause, gold Return to Stand Map, clean exit | VERIFIED real path | plant/pause |
| Pending beech in Work Plan, then Approve and Execute; sapling planted | VERIFIED real path | page-main/{pending,approved,executed} |
| **Return with the beech pending, or already executed, same pin** | **FAILED** | again/*, executed/* (B-1) |
| Beech and shelter queued on the map first, pin elsewhere | VERIFIED real path: starts unticked, ticks at the pin, both beeches kept | queued/* |
| Walk without a pin: old HUD, oak default, marking works | VERIFIED real path, 720 compared with L02 | nopin/* |
| Stage 1 and Stage 2 walks unchanged | VERIFIED real path: entry, P and Tab only, 720 compared with L02 | stage1/*, stage2/*, r5-*.txt |
| Observe walk with a pin stays look only, P and click do nothing | VERIFIED real path | observe/* |
| Pin in the other rack: says to open that rack; planting stays in this rack | VERIFIED real path | cross/* |
| Status 5 s late: marking walk still usable, no spade or planting card | VERIFIED real path, both sizes | slow/* |
| Status connection dropped: same | VERIFIED real path, 720 only | dead/* |
| Fell, beech, fell, then U four times: undone in reverse order, tick clears with the beech | VERIFIED real path | mixed/undo1-4 |
| Refused planting near a living tree: reason shown, nothing added or ticked | VERIFIED real path | mixed/refused |
| Labelled pin in Rack 2; beech away from the pin is kept, card says still waiting | VERIFIED real path, 720 only | rack2/* |
| s1-gap with mark unlocks; oak at the pin does not tick | NOT VERIFIED live by me; unit tests pass | builder's new-H-gap |
| Tablet keeps zoom in the same rack, full map after changing rack | VERIFIED real path: 2.441x kept, then 1.000x | tablet/*, r1-b.txt, r4-a.txt |
| Tablet refit when the arrow is off the map in the same rack | NOT VERIFIED live by me | builder's new-H-tablet |
| Tablet refit has a test that protects it | **FAILED** | e4, e4all (B-2) |
| Planting tests fail when the behaviour is broken | VERIFIED, table below | e1-e3, p1-p3 |
| Suites on the code SHA | XML inspected: 1248/1248, 701/701, PlayMode 23/23 | shift `logs/` |
| Files, identity, trailers, private paths | VERIFIED: allowed paths only | git |

Fail conditions: "Look only" shown, spade missing, waymark missing, planting not reaching the server: none occurred in the pinned marking walk. Sign-off was not by code reading.

## Blocking
**B-1. Coming back asks for a beech that is already there, and following the card adds a second one.**
Plant at the pin, return, keep the pin, walk the same rack again. The first beech stands at the waymark and the server lists it as pending, but the box is empty and says "Plant European beech within 1 m", then "Click to add to the draft Work Plan".
Clicking at the waymark gives "Too close to another sapling." U gives "No change to undo in this walk." The box ticks only after a second beech goes in about 0.75 m from the first (P2W0002 beside P2W0001). After Execute it is the same: the living sapling is ignored.
The player can still leave with Esc, but without the gold button or the return prompt. Reproduced at both sizes, `again/{arrival,click,undo,beside-undone}`, `executed/{arrival,click}`.
Cause: `RackSession.nearBeech` is filled only by orders from this walk. `plannedPlanting` and `plantedSaplings` are not read on entry.
Needed: on entry, count a pending beech or living planted beech within 1 m of the pin as done, with wording that is true for an earlier planting. A beech queued elsewhere must still leave the box empty. Add tests for both.

**B-2. The tablet refit test still passes with the refit switched off.**
Making `Hide()` stop remembering the rack disables the whole fix, yet all 701 affected EditMode tests pass. The new test checks only the `NeedsRefit` formula, not that the tablet uses it. The task asked for the fix "with a test".
The real player does refit correctly, so this is a gap in protection, not a player fault. Needed: a test that lowers and reopens a real `RackTablet` after a rack change.

## Notes
- N-1 (Medium, wording). "Plant European beech within 1 m" is true but does not say within 1 m of what. Read alone it can mean 1 m from the player or from a tree. Suggest "Plant a European beech at the waymark".
- N-2 (Low). "[P] Spade · Draft only" does not say what P does. "[P] Take out the spade" is plainer.
- N-3 (Low). If status fails on an `s1-gap` marking walk, it falls back to look only. That is the old behaviour, and the real payload has no objective.
- N-4 (Low). A pin label longer than about 11 characters is cut on the compass ("My beech s…"). The page sends no label today.

## Breakage seen only by the test process
| Broken on purpose | Result |
|---|---|
| Tick distance 3 m; rack change ignored in `NeedsRefit`; other-rack flag off | 5 tests fail, each for its own reason |
| Year 8 limit removed; undo keeps the tick | 4 fail |
| `s1-gap` never restricted | 4 fail |
| Beech default, return prompt, or tick drawing removed (three PlayMode runs) | 2 of 23 fail each time |
| Tablet refit never runs | **all pass** |
| Nothing broken | 133/133 EditMode, 23/23 PlayMode |

Not tested: Windows, the real native launcher, the tutorial's future second-beech step, the rest of the Stage 1 and 2 lessons, a full repeat of the 1248-test suite.

NEEDS CHANGES
