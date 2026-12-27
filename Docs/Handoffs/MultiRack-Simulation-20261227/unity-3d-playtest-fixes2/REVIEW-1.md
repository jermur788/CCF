# Independent review: 3D walk fixes 2

- **Commit reviewed:** `82a3761c8c2c644e58aa10200d44dcb9ec304393` (code `f36e7cafdc49d0fc6513d591527b35802f6e6bee`; the last commit changes only the handoff and its pictures)
- **Base:** `0b593efa1bad94b7a1b53d323be8d53e7303617d`
- **Player:** `CCF-S1-20261227-L104-f36e7ca`, Linux x64. Its build identity matches the full code SHA.
- **Reviewer:** Claude Opus 5.6, medium effort, fresh read-only thread

## Result in brief

Everything asked for works in the two-rack Scenario One woodland, at both screen sizes. One defect remains in woodlands with three or more racks. The walk shows part of a further rack and lets the player in, but the label keeps the previous rack's number and the floor there has no seedlings although the engine has them. The brief states both rules without a two-rack limit, so I count this as a broken requirement.

## Finding that needs a change

### F1. A partly shown rack keeps the wrong label and has no seedlings (blocking)

`RackMaps` lists a neighbouring rack only when the whole rack fits inside the 25 m buffer. `TrackRack`, the extra rack reading and the lenses all use that list. The trees do not: every tree the host sends is planted, including those in a rack that only partly fits.

| Woodland, started in Rack 1 | Where I stood | Label shown | Trees sent for that rack | Seedling layout |
| --- | --- | --- | ---: | --- |
| 60 × 40 m, three 20 m racks, Year 8 | Rack 3, x = 42.9 m | Rack 2 | 36 | Racks 1 and 2 only. The host has 150 bands in Rack 3. |
| 40 × 40 m, four 10 m racks, Year 8 | Rack 4, x = 31.9 m | Rack 3 | 36 | Racks 1 to 3 only. The host has 36 Rack 4 bands inside the buffer. |

In the four-rack case the tablet also says Rack 3 and draws the player's arrow outside the rack on its map. Starting in Rack 2 of an 80 × 60 m four-rack stand likewise laid out no seedlings for Rack 4.

**Steps to reproduce**

1. Create a custom woodland, 60 × 40 m, three racks, pure Sitka, seed 20261130. Advance eight years.
2. Start a marking walk in Rack 1 with no lesson.
3. Walk east past x = 40.25 m. The label stays on "Rack 2" and the floor is bare.

**Why it matters.** This is the wrong-label fault the task set out to fix, still present in a supported layout (the custom builder allows two to eight racks). No draft data is at risk, because marking stays limited to the starting rack. It is no worse than the base, which always showed the starting rack. The handoff says the label follows "known map bounds" but does not mention this limit.

**Suggested repair.** Include every rack that has trees in the walk. The read-only snapshot already requested for neighbours also returns that rack's exact bounds. Add a three-rack test, because every current crossing test uses two racks.

**Scope.** Both Scenario One woodland choices have two 20 m racks, so the guided Stage 2 walk is not affected. If the owner decides these rules cover only two-rack woodlands, F1 becomes a note and I have no other blocking finding.

## Notes (not blocking)

- **N1. No message when neighbour data is missing.** With the extra reading stalled, the walk works, but after crossing both lenses say ON and show no rings. A short notice would explain why.
- **N2. Inspector offers paint that will be refused.** Inspecting a tree in the other rack still shows "C / H / X Choose a can" and "Left-click Spray". Spraying is correctly refused with a clear message.
- **N3. Leftover wording.** The bottom bar still says "Buffer" for a neighbouring tree. One paint message still says "single-stem bark".
- **N4. A slow extra reading can hold up one check.** After a mark, suggestions count as out of date until the neighbour reading ends, for at most 0.75 s per attempt. In Year 4 a new Crop Tree mark can be refused with "Wait" during that time.
- **N5. Thin pin tests.** The unit tests set the pin directly and do not go through the tablet's mouse handling. A broken click path would pass them. The builder's walks and mine cover that path in the player.

## What I exercised

I made 26 launches of the real player with real key and mouse input, on routes of my own. All 26 returned and unlocked with exit code 0 and no exceptions. Look-only walks and walks without intended marks left the draft unchanged.

| Area | Size | Result |
| --- | --- | --- |
| Rack 1 lesson from start to Review with no lens key, all three cans, and a crossing in the middle | both | Lenses off on every logged frame. Card and target cue kept. |
| Crop and Habitat Lens, mark, undo, right-click clear, two Crop Trees, hidden HUD | both | Lenses independent. The ring goes with the mark and returns on undo. One rival group at a time. |
| Refused marks: an unsuggested tree and a second new Crop Tree in Year 4 | 720p | Refused, with a reason shown |
| Year 4 from each rack: eight crossings, then small steps on the shared edge | Rack 1 at 720p, Rack 2 at 1080p | Exactly eight label changes, no flicker. Label, card and tablet agree. |
| Other rack with the Inspector and both lenses on, attempted marks, F10 with the tablet up | same | No writes, clean return |
| Second launch on the same host and profile, in the other rack | same | Correct label, lenses off, no pin, no repeated controls cue |
| Stump step from each rack | same | Looking at the stump, or up from far away, does not complete it. Looking up at the Crop Tree does. |
| Pin: left and right click, replace, right-drag, press outside the map, Work Plan page, Clear pin button, Delete, lower, arrive, cross, new walk | marking at 720p, look-only at 1080p | All correct, no draft writes |
| Controls cue dismissed by its button and by lowering the tablet | 720p and 1080p | Shown once, remembered on the next launch |
| Extra rack reading made to hang for 3 s through a local proxy | 720p | Walk opened, marked, undid, crossed and returned normally |
| Three- and four-rack woodlands | 720p | F1 |

Six other checks failed because of my scripts, not the player:

- Three in the first lesson and marking runs used the wrong can, and two in the first pin run clicked the wrong place. I corrected the scripts and all five passed on the repeat. I also corrected and repeated a refusal check that had passed with the wrong can.
- "Looking up away from the Crop Tree" ran 0.8 m from the trunk in Rack 2, where the documented rule accepts any direction. The same check passed from 4.6 m in Rack 1.

I looked at pictures from both sizes. With the Inspector open at 1280 × 720, nothing overlapped or was cut off.

## Code, tests and scope

- **Merge `fa0f12385`:** the resolution keeps the visit guide, look-only lenses, full-screen map and held map view from one side, and the canopy map, Inspector and pointer behaviour from the other. I did not review the approved design again.
- **Tests:** the candidate, label and card tests are recorded failing before the fix for the right reasons. They drive the real walk classes and check the ring mesh or the displayed text. Their gap is the third rack (F1).
- **Forestry rules:** candidates, ranks, bands and light all come from the host. I found no forestry calculation added to Unity.
- **Scope:** changes are confined to the prototype's code, tests and resources, and the handoff folders. No `src/Core`, `Tools`, `.p0ref`, protected stand, package, scene, prefab or settings changes. `git diff --check` is clean.
- **Privacy and trailers:** I found no personal names, account handles or absolute host paths in the added text. All 21 first-parent commits and the merged commits carry an `Executed-By` trailer.

## Relied on, not repeated

The records for 880 EditMode tests, 4 PlayMode tests, the build with 0 errors, 12 builder walks and 42 tablet layout checks, all on the exact code commit. I also relied on the builder's lens badge clicks with the mouse, seedling counts and frame timings.

## Limitations

- Linux only, on a private nested display. Windows was not tested.
- A refusal sent by the host during a mark was not produced live. The unit test covers it. My refusals came from the walk's own Year 4 rules.
- Woodlands with irregular rack shapes were not walked. From the code, only the starting rack is listed there, so F1 probably applies to them too.
- The base player was not run again. Statements about it come from the code and the builder's records.

INTEGRATION DECISION: NEEDS CHANGES
