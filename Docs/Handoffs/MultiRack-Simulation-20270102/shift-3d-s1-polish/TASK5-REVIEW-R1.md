# Task 5 review, repair 1: matched beech and oak saplings

Independent review of tip `14c2bcf22`, code `3e3a2ebce`, repair `52fd4c107..14c2bcf22`, task base `57528d80d`.
Player L05-3e3a2eb, real Stand Map server, real keys and mouse, 1920x1080 and 1280x720.
Evidence: `~/ccf-scratch/shift-3d-polish-20270102/review-task5b/` (shots/, logs/). 16 player runs, all exit 0, 0 exceptions.

## Verdict: APPROVED. B1 is fixed. No blocking findings.

## Findings

| # | Level | Finding |
| --- | --- | --- |
| R1 | Note | No test covers what the depth flag does. With the shader changed to ignore the flag, planted stems drew through a wall, yet RackSpadeTests and RackPlantingTests stayed 106/106. Ignoring it the other way also stayed 106/106. The tests check only that the flag is set. The delivered shader is correct (below). |
| R2 | Note | Unity does not copy the flag when an object is cloned. A clone of a planted stem drew through the wall. No current code clones one: living and planned stems are always created and then seated. |
| R3 | Note | No test holds the oak lean. With the lean removed all 106 passed. Checked by eye only. |
| R4 | Note | The left hand reaches into the left pouch for both species, so an oak appears to come out of the beech side. Not new in this repair. |
| - | Note | N1 (stem turns on release), N3 (living oak hard to see on moss) and N5 (no haze or shadow) remain, as listed in the handoff. |

## Colour
Median twig colour in my own frames, using the first review's measuring script. Lighting position differs slightly.

| Species | Pouch | Hand, last frame | Ground, next frame |
| --- | --- | --- | --- |
| Beech 1080p | 116/77/59 | 122/83/62 | 122/84/64 |
| Beech 720p | 111/76/59 | 116/79/59 | 116/82/61 |
| Oak 1080p | 115/87/65 | 120/91/66 | 122/93/68 |
| Oak 720p | 114/86/65 | 122/94/68 | 119/91/67 |

- The oak's blue drop (65 to 56 before the repair) is gone. By eye, hand and ground are the same plant at release, both species, both sizes.
- Planned and living stems look alike from standing height. They are too thin there for a reliable live number, so that match rests on the rendered test, where all four uses are identical.
- Cause confirmed from the builder's raw log: with batching off, the pouch stem also takes the darker colour. Keeping the brighter, reflected colour follows the pack's smoothness map.

## Requirements

| Requirement | Result |
| --- | --- |
| Pouch, hand and planned match in colour, both species | VERIFIED live, both sizes |
| Freshly living matches too | VERIFIED by eye live; by number only in the rendered test |
| Same model and size | VERIFIED live again; no model, texture, material or .meta file changed in the repair |
| No oversized orange bush | VERIFIED, fresh and after one year in shade |
| Flag in every shader pass | VERIFIED. The shader has one pass, and the flag is read there |
| Hidden behind trunks | VERIFIED live. Beech and oak each vanish behind a trunk, kit in or out, and reappear beside it |
| Held stems over the world | VERIFIED. Pouch stems draw over nearby trunks and ground, still and walking |
| Sheltered stems | VERIFIED. No twigs outside tubes live; in a Unity probe sheltered stems are hidden by a wall |
| Undo, lift, replant | VERIFIED at both sizes. Each removed one order; replanted stems drew correctly |
| Hide and show, re-parent | VERIFIED in the probe, both species |
| Leave and re-enter, Approve, Execute, year on | VERIFIED. All five plants returned each time |
| Save and reload | VERIFIED, fresh and later: saplings identical |
| Several at once, rebuilt stand | VERIFIED. About 20 planted together on a new hilly stand, about 30% slope, no float seen |
| Colour test fails on old code | VERIFIED by my run: 0.036 beech, 0.046 oak against a limit of 0.004 |
| Colour test fails on my own breakage | VERIFIED. A slight tint on planted stems only, and a property block on hand stems only, each failed both species |
| Colour test cannot pass vacuously | VERIFIED for an empty picture by its 1,000-pixel floor (read). A broken shader fails the run through its error log, though the second species alone would pass. An equal dimming of every use passes, as it should |
| Bud through the sleeve | VERIFIED gone at 50, 60, 70, 80 and 85 degrees down, and while walking, both pouches. No new clipping seen |
| Version label | VERIFIED. v0.1.5 on the opening and pause screens, both sizes. No v0.9 left. Matches the 2D branch at `094694029` |
| Frame time | VERIFIED. Builder's logs recomputed: 161.0 to 160.0 ms (720p), 185.9 to 185.2 ms (1080p). My own run of the new player: 161.6 and 185.5 ms. No regression, still slow |
| Draw evidence | INSPECTED raw log: total draws 30 before and after, pass changes 14 to 8 |
| Builder's gates | INSPECTED raw XML at the code commit: 1,314/1,314, 654/654, 30/30, compile 0 errors |
| Handoff corrected | VERIFIED. 50 lines, one-year statement fixed, N1, N3 and N5 listed, numbers match the logs |
| Changed files | VERIFIED. Only `Assets/**` and the handoff folder. No "CCF-S1" or "walking the rack" in my screenshots |

Clean code passed 260/260 in my run of RackSpadeTests, RackPlantingTests, RackSaplingTests and RackFirstWalkTests.

## Not verified
Full light (1.0), planting while facing south, a before-repair frame-time run of my own (that player is deleted), growth beyond one year on this code, the version label on the session and save cards (same constant, by code), and the owner's visual acceptance.

APPROVED

Executed-By: claudeAgent/claude-opus-5-6/medium
