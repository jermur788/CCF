# Task 3 repair round 1 review: European beech at the waymark, and the tablet refit
Base `1d9ba20e2eeeb674ddb5de76518ff54ef3415581`, first candidate `8c9e8302850b98cfe4a9d46bc8c3d59900eb53c8`, repaired code `f0d8ecac7519ad84f79bbf8cdb1626ddfad19d4d`, tip `00c4ff49bd198ca79224769372c269c32bedf694`.
Player L04-f0d8eca. Folder SHA-256 recomputed: `93bedc474607a03ce55f4f766dedb53e7d73d7a579481669267af67c342652ed`, as delivered.
Evidence root R = `~/ccf-scratch/shift-3d-20270102/review-task3-r1/`. Images are in `R/captures/<run>-<height>-<walk>/`, logs in `R/logs/`. "First review" means commit `e916ebce6`.
All my player runs used the Stand Map candidate build (local commit `746155415`), real X11 keys and mouse, and the delivered player. Only the native launcher was replaced; the player got the address, rack and walk kind from the page's own message. No exception in any of my 54 Player.log files.

| Requirement | Result | Evidence |
|---|---|---|
| **Two-beech lesson from the Agent Stage 3 checkpoint, whole path** | VERIFIED real path, both sizes | t1-a, t2-b; r1-H-page-lesson/*, r1-H-L-plant/* |
| First beech queued on the map, second square pinned, page registers mark, null objective, groundPin | VERIFIED real path, both sizes | same |
| Arrival: no "Look only", waymark on compass and ground, short objective, oak comes later | VERIFIED real path, both sizes | L-plant/arrival |
| P gives the spade with beech chosen; "Very shaded here" warns but plants | VERIFIED real path, both sizes | L-plant/aim, L-elsewhere/away |
| Planting in server snapshot and walk reply: same order, species, rack, position | VERIFIED real path, both sizes | L-plant/planted.json |
| Tick, one Esc to pause, gold Return to Stand Map, still gold after Resume, clean exit | VERIFIED real path, both sizes | L-plant/{ticked,pause,pause2} |
| Return moves the lesson from step 5 to step 6; Approve, Execute; two living beech listed | VERIFIED real path, both sizes | page-lesson/{back-plant,5-approved,6-executed}, page-forms/7-saplings |
| B-1 pending from an earlier walk: ticked on arrival, true wording | VERIFIED real path, both sizes | L-again/* |
| B-1 queued on the Stand Map at the pin | VERIFIED real path, both sizes | L-samespot/* |
| B-1 executed and living: "growing at the waymark" | VERIFIED real path, both sizes | L-executed/* |
| B-1 approved: ticked, stays read only, P and clicks change nothing | VERIFIED real path, both sizes | approved/* |
| Approved plan with no beech at the pin: old look-only screen | VERIFIED real path, both sizes | approvedfar/* |
| Beech elsewhere: box empty, not called "just added"; oak at the pin: box empty | VERIFIED real path, both sizes | far/*, oak/* |
| Undo and lift, no earlier beech: tick clears each time, replanting ticks again | VERIFIED real path, both sizes | L-elsewhere/{ticked,unticked}-* |
| Undo and lift beside an earlier pending or living beech: only the new one goes, tick stays | VERIFIED real path, both sizes | earlier-{pending,living}/* |
| Order cleared, or sapling died | NOT VERIFIED live; unit tests pass | RackPlantingTests |
| Beech planted off the pin is kept; card says plant within 1 m of the waymark | VERIFIED real path, both sizes | L-elsewhere/away |
| s1-gap with mark unlocks; oak does not tick, beech does | VERIFIED real path, both sizes | gap/* |
| Observe walk with a pin: look only, no spade | VERIFIED real path, both sizes | observe/* |
| Pin in the other rack, empty and already planted | VERIFIED real path, both sizes | cross-*/* |
| Plan changed during the walk: real 409 refusal, refresh, retry, correct tick, no lost or doubled order | VERIFIED real path, both sizes | stale-*/* |
| Status dropped or 5 s late: marking screen opens, no spade or planting card; s1-gap falls back to look only | VERIFIED real path, both sizes | dead, deadbeech, deadgap, slow |
| Stage 1 and Stage 2 entry, P and Tab unchanged | VERIFIED real path, both sizes | stage1/*, stage2/* |
| Free walk without a pin: old screen, oak default | VERIFIED real path, both sizes | L-nopin/* |
| Tablet keeps zoom, refits after a rack change, refits when the arrow is off the map | VERIFIED real path, both sizes: 3.052x kept, then 1.000x twice | tablet/* |
| B-2 tablet tests fail when the refit call is removed | VERIFIED | table below |
| Invalid pin refused by the server; spot too close to a living tree refused | NOT RERUN; first review and builder evidence, code not touched by the repair | first review mixed/refused, r1 handoff |
| Automated PlayMode test, waymark to draft | VERIFIED: XML inspected, and it failed on broken code in the first review | r1final |
| Suites on the code SHA; warnings | XML inspected: 1263/1263, 716/716, PlayMode 26/26; 272 warnings, same as baseline | shift `logs/` |
| Files, identity, trailers, private paths | VERIFIED: allowed paths only | git |

Fail conditions: "Look only" on a planting walk, spade missing, waymark missing, planting not reaching the server, sign-off by code reading: none occurred.

## Breakage seen only by the test process
| Broken on purpose | Result |
|---|---|
| Tablet refit call removed | 2 of 26 PlayMode tests fail: rack change and arrow off the map, each still at 4.0x |
| Tablet forgets which rack it was lowered in | same 2 fail |
| Entry check for an existing beech removed | 10 of 148 EditMode tests fail |
| Living saplings ignored on entry | 3 of 148 fail, all living-sapling cases |
| Nothing broken | 148/148 EditMode, 26/26 PlayMode |

## Findings
No blocking finding. B-1, B-2, N-1 and N-2 are closed.
- **X-1 (Medium, Stand Map side, not this player).** Step 4 accepts a pin on the first beech's own square. The 3D walk then truthfully says "A European beech is already in the Work Plan" and offers Return, while the Stand Map still says "You still need a second European beech. Move the pin if needed." The player can recover by moving the pin. The cause is `beechSpotReady` in the Stand Map's `checks.js`, which accepts any pin. Suggested fix there: ask for a different square. Seen at both sizes, `L-samespot/arrival`, `page-forms/back-samespot`.
- N-3 and N-4 from the first review still apply (status failure on an `s1-gap` marking walk gives look only; long pin labels are cut).
- N-5 (Low). The gold button and arrow appear until the button is first used. Later returns show a plain "Return to Stand Map", as Task 2 intended; the "[Esc] → Return to Stand Map" line always shows.

My own false alarms: a few early checks failed because my script clicked during the planting stroke, photographed the pause menu too early, or reused saved preferences. I corrected the script and repeated each one; the logs keep both runs.

Not tested: Windows, the real native launcher, the four-year step after Execute, a sapling dying in the live player, the rest of the Stage 1 and 2 lessons, spraying trees on a pinned walk (first review covers it), a full repeat of the 1263-test suite. The Stand Map candidate's own code was not reviewed.

APPROVED
