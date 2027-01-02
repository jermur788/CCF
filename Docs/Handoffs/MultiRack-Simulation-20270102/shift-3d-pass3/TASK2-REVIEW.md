# Task 2 review | Clear undergrowth live, and the Stage 4 Sessile oak goal

Reviewed tip `9aea3f7b795b7f835ef3b7162429b110695960aa`, code `400dcd832ec1f5ab673b6d34074d2abc8ccdc92f`, base `45aacafb527af64d68a68809bb37de020100b67d`.
Player `CCF-S1-20270102-L02-400dcd8-Linux-x64`, Stand Map server source `cace4b0c6268b4bd97894e823f9e3a40f39eb3be`.
Evidence is in `~/ccf-scratch/shift-3d-pass3-20270102/review-task2/out` (`a` Stage 3 and beech at the pin, `b` main Stage 4 run, `c` other rack and map oak, `d` end of scenario, `u` unknown lessons). `-720` and `-1080` are separate runs.
All runs used the real Stand Map page and lessons, the real server, and X11 keys and mouse. The page's own launch message started the player. The `u` run alone registered its walks through the API.

## Requirements

| Requirement | Result | Evidence |
|---|---|---|
| Y toggle appears beside T, both start Off, On/Off obvious | VERIFIED real path, both sizes | `a-*-s3/01-kit`, `03-both` |
| Correct field and action sent: Plant, then Shelter, then SpotClear, no species on extras | VERIFIED real path | `*/proposals.jsonl` |
| T and Y as none, T, Y, both give exactly those orders | VERIFIED real path, both sizes | `s3-1080.log`, `a720.log` |
| Orders land in the draft Work Plan, no rejection of a valid planting | VERIFIED real path | `b-720/page-plan1.png`, `b-*/oak-returned.json` |
| Undo and lift remove shelter, clearing, then tree, and untick | VERIFIED real path | `b-*-oak/04-lifted-pin`, `a-720-s3/04-*` |
| Duplicate and refused spots leave no orphaned order | VERIFIED real path, both sizes | `a-*-beechpin/02`, `04` |
| Stage 3 words, beech default and tick unchanged | VERIFIED against the Pass2 player at 720p; also read at 1080p | `old.jpg`, `a-1080-s3` |
| Stage 4 oak default, oak wording, oak ticks, beech does not | VERIFIED real path, both sizes | `b-*-oak/00` to `05` |
| Off-pin oak, then pin oak, then lift returns to "elsewhere" | VERIFIED real path, both sizes | `b-*-oak/01`, `03`, `04` |
| Pin in the other rack | VERIFIED real path, both sizes | `c-*-otherrack` |
| Oak already queued on the Stand Map at the pin | VERIFIED real path, both sizes | `c-*-queuedoak` |
| Living beech at the Stage 4 pin | VERIFIED real path, both sizes | `a-*-beechpin` |
| Second walk, approved read-only, executed, living oak after the review step | VERIFIED real path, both sizes (second-walk screen read at 720p only; 1080p from the server readback) | `b-*-second`, `-approved`, `-review`, `eco.json` |
| Unknown or incomplete lesson never blocks a walk | VERIFIED real path at 720p | `u-720` |
| Malformed lesson never blocks a walk | NOT VERIFIED live: the server refuses to register one (400). Unity tests cover it | `unknown-720.log` |
| Older server: no clearing toggle, today's words | VERIFIED real path at 720p | `oldserver-720` |
| No HUD overlap at 1280x720 | VERIFIED real path | `b-720-oak`, `c-720` |
| Stake works with oak, shelter and clearing | VERIFIED real path, both sizes | `b-*-oak/05-both` |
| Fail: clearing hidden or rejected | Did not occur | as above |
| Fail: Stage 4 shows beech or does not tick for oak | Did not occur | as above |
| Fail: Stage 3 wording regressed | Did not occur | `old.jpg` |
| Fail: any Player.log exception | 0 in 26 logs | `out/*/*/Player.log` |
| Only `Assets/**` and the handoff folder changed | VERIFIED with git | `git diff --name-only` |

My runs sent 70 planting requests with 122 entries: 107 accepted, 15 refused. All 15 came from my deliberate clicks on occupied spots. When only the extras were accepted, the walk removed them at once. All 1,261 recorded bridge replies were 200. No page errors.

## Tests

The builder's raw XML holds up on the code SHA: EditMode 1335/1335 and 996/996, PlayMode 33/33, normalized warnings identical to base.
I broke six rules in an overlay only my Unity process could see. Each was caught: lesson ignored (5 failures), loose lesson check (4), any species ticks (6), beech default (1), beech words (1), extras in the wrong order (4).
Without an overlay, RackPlantingTests passed 96/96 and RackBeechPlayTests 9/9.

## Findings (no blockers)

1. Low, for the owner. After Scenario 1 finishes, a walk with a pin away from any beech reads "Plant a European beech at the waymark" and "Walk to the waymark. Oak needs more light and comes later.", with European beech in the kit. Oak has already been taught and planted by then. The packet asks for today's behaviour when the lesson is absent, and the handoff says so. Reproduce: finish Stage 4, pin a square, walk (`d-*-freeplay`).
2. Low. The Stage 3 pin stays in place when Stage 4 starts. A player who does not move it is sent to the spot where their beech grows. Clicking on the beech gives "Too close to another sapling." Planting 0.5 to 1 m away works and ticks, but nothing says to step aside or choose a new pin. Reproduce: start Stage 4 and walk without pinning again (`a-*-beechpin`).
3. Note. The Stage 4 check needs an exact three-field match, so any field added to the lesson later would bring back the beech goal. Today's server allows only those three fields.

## Player-facing text

Read in my own screenshots at both sizes. All seven new oak sentences appeared and read correctly. No "CCF-S1" and no "walking the rack".

## Not tested

Windows, the packaged launcher, a full Year 0 to finish playthrough (I started from the Stage 3 checkpoint), and an approved plan with the pin in the neighbouring rack.

APPROVED
