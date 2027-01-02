# Task 3 review: grounded spade, waymark approach, tablet edge, version label

Reviewer claudeAgent/claude-opus-5-6/medium, fresh and independent.
Reviewed: base `b89ae2321`, code `8bfc2e1be136c70a2bca5ec7d01de6f1821aefba`, tip `4cd668833ab4765dcf060606801c7a36cc92e7af`.
Player `CCF-S1-20270102-L03-8bfc2e1`. Comparison player `CCF-S1-20270102-L022-d470b84`.
Evidence root R is `~/ccf-scratch/shift-3d-polish-20270102/review-task3`. My own runs used the real Stand Map server and real X11 keys and mouse.

## Requirements and fail conditions

| Requirement | Result | Evidence in R |
|---|---|---|
| Idle matches the approved pose: blade on the ground, slight lean, glove on the crossbar | VERIFIED real path, both sizes | board-720.png, board-1080.png |
| Walking matches: carried at the balance point, handle ahead, blade low behind | VERIFIED real path, both sizes (blade itself is out of view) | boards, shots/n-*-trans/b-stop-* |
| Full, short and lift strokes match the keyframes | VERIFIED real path, full and short at both sizes | boards, shots/b-*-main/14-full*, 16-lift*, shots/n-*-short |
| FAIL IF spade horizontal or floating, or hand too low | Not triggered at 70 up, 0, 20, 40, 59 and 85 degrees down | shots/b-*-main/01-idle* |
| Idle to walk and back | VERIFIED real path: the kit lowers, changes grip out of view, then rises. No horizontal or floating frame seen | shots/n-720-trans/a-*, b-* |
| Quick turns | VERIFIED real path, kit stays with the body | shots/n-*-trans/c-turn-* |
| Slopes and beside a bank | VERIFIED real path, Rolling Hills Year 8, four headings, both sizes. No clipping through the camera | h720.jpg, h1080.jpg |
| Pause and tablet with the spade out, and both during a stroke | VERIFIED real path. Order kept. Esc stows or pauses as before, tablet hides the kit and it returns | shots/b-*-main/07 to 11, shots/n-*-trans/d, e, shots/n-*-hills/4, 5 |
| Species swap, undo, lift, short-planting setting | VERIFIED real path, server orders read back each time | logs/mainb-*.log, logs/short.log |
| No camera or controller movement | VERIFIED: logged position unchanged through strokes | logs/mainb-*.log |
| Start 6 to 10 m from the waymark, facing it | VERIFIED real path: 7 to 10 m for every pin in the walking rack, facing 1.000. Planting walk was 3.95 m, now 8.00 m | logs/starts.log, logs/starts2.log |
| Both racks, middle, end, corner, shared edge, near trunks | VERIFIED real path, both sizes | s6.jpg, s9.jpg |
| FAIL IF start under 3 m or inside a trunk | Not triggered. Nearest bark 0.72 m, nearest sapling 0.66 m | logs/starts*.log |
| Waymark visible from eye height | VERIFIED in every arrival picture | s6.jpg, s9.jpg |
| Difficult stands still open | VERIFIED real path: 570 and 890 draft beech in the rack, Year 48, rack felled then 14 years, the same with 1,037 beech, hills Year 8, pin in the other rack | logs/starts.log, logs/trans.log |
| Other walks keep their start | VERIFIED old against new player at 720p: free, gap without pin, follow-up, Year 0 with pin. Positions identical | logs/starts.log |
| Side-by-side reference against live | VERIFIED present at both sizes, and agrees with mine | S/task3, boards |
| Label v0.9 | VERIFIED on the opening screen and pause card. Build identity still in the log | s9.jpg, s3.jpg |
| Look-drag beside the tablet | VERIFIED both sizes: no turn at 4 px outside (still case), turns from 10 px | logs/mainb-*.log |
| Spade, spawn and tablet tests fail when broken | VERIFIED, see below | logs/brk.txt |
| EditMode 1,300, PlayMode 27, affected 433, compile | Raw XML inspected: all passed on the code commit. Warnings identical to base. Not repeated in full | S/logs/t3candidate* |
| Only permitted paths changed | VERIFIED: nothing outside `Assets/**` and the handoff folder | git diff |

## Break-the-fix checks (overlays visible only to the test process)

- Old camera-tied pose, 2 m preferred distance and a 7 mm wider tablet edge: 14 tests fail, all in the matching classes.
- Ground height ignored, planting reach 4 cm off, blocked views accepted: 6 tests fail.
- Pin approach switched off in RackStand: both PlayMode waymark tests fail.
- Unchanged code: 84 of 84 pass in the same three classes.
- **Not caught:** in RackStand, sight check always clear, sapling check removed and trunk-base check removed. RackBeechPlayTests 3/3 and 304 EditMode tests still pass (Note 1).

## Findings (none blocking)

1. **Note, medium, test gap.** The rule in RackGroundPin.Approach is well tested with made-up inputs, but no test covers the real trunk, sapling and line-of-sight checks that RackStand passes to it. The live starts prove they work now. A later edit could break them silently. Add one RackStand test with a trunk between the best start and the pin.
2. **Note, low, can a walk now refuse to open?** In code, yes: with no clear spot Approach throws and the walk does not open, where the old search always gave a start. I could not reach it in the real player, even with over 1,000 young trees in one rack. Falling back to the old search would remove the risk.
3. **Note, owner choice.** From level to 20 degrees down no part of the spade shows. The glove first appears at about 40 degrees. This matches the approved level view, and the species chip and planting controls show the tool is out. The owner asked to know the spade is out, so point this out at the playtest.
4. **Note, low.** A pin on the far side edge can give a start straight across the rack (10 m) instead of along it. Distance and view are still good.

## Player-facing text and logs

Text read in my own screenshots: no "CCF-S1" and no "walking the rack". The only changed string is the version label.
46 Player.log files (41 new player, 5 old player): 0 exceptions.

## Not tested

- A rack with no clear start at all, in the live player. Windows. Ground steeper than Rolling Hills.
- Old-against-new starts at 1080p, and the crowded, Year 48 and felled stands at 1080p.
- Smoothness at full frame rate: my nested display ran at roughly 7 to 12 frames a second, so single blend frames may be missed.
- Top, bottom and left tablet edges by live drag (covered by the EditMode test only).

APPROVED
