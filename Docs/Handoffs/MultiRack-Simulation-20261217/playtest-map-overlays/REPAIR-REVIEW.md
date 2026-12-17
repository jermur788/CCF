# Independent repair review: Lane A, proposed-removal rings (B1)

- Commit reviewed: `0f6a4a1209e8649574e521af52068f111ae601e3` (last Tools change `035c93a6a42cf75d2eeb85bc65c9b7da8f5e2270`)
- Previous review: `35e9e7cf3f33a71c516892d625eaa149bbd36eb1`, NEEDS CHANGES, see `REVIEW.md`
- Lane base: `4e9f838d7fa9c87baae062227ccb6517e4b80547`
- Reviewer model: Claude Opus 5.5 (`claude-opus-5-5`). The reviewer did not build this work and used no sub-agents.

## Result

**B1 is closed.** At the default fit view of a 5-rack woodland, all 23 proposed removals can be found without zooming. They stay compact, and they read differently from every other mark. No blocking finding.

## How it was checked

- Release build of this commit: 0 warnings, 0 errors. The P0 reference hash matched.
- The real page and the built DLL's real multi-area session, through the small external loopback host, because the stock launcher refuses this fixture on Windows.
- Headless Chrome, 1440 x 900, software WebGL2, with a new driver written for this review. Buttons, tree clicks, M and T used real mouse and key events. Sample marks, plan approval and cancel went through the API. The rack selector and the source list used scripted events.
- Large draw calls were skipped between checks. Full drawing was restored for every screenshot.
- The screenshots were looked at directly, and also in greyscale for the 5-rack view.

## What was seen

**B1 steps, 5-Rack Sitka Plantation.** Rack 1 had 4 Crop Trees, 1 Habitat Tree and 6 pending Fells. Extend, then the fit button, showed 16 crop, 4 habitat and 23 removal proposals. Each kind was hidden in turn and the screenshots compared:

| Mark | Count | Pixels changed per mark | Lowest single mark |
|---|---|---|---|
| Proposed removal, this commit | 23 | 106 | 48 |
| Proposed removal, first review | 21 | 47 | not recorded |
| Proposed habitat, this commit | 4 | 168 | 161 |
| Proposed crop, this commit | 16 | 276 | 207 |

The lowest mark (`MA-E-0197`) is partly behind a broadleaf crown. The rings are about 7.5 to 11 pixels in radius.

**Telling marks apart.** Removals are small, solid, orange rings. Crop and habitat proposals are larger and dashed. Pending Fells are dashed with a clock and `Fell` badge. Approved Fells are thin, blue and solid with a tick and `Fell` badge. In greyscale the size, the dashes and the badges still separate them (see N1).

**Other views.** The 2-rack default view, zooms of 1.95 times in both woodlands, and overhead in both woodlands were clean. The rings have open centres and the trees stay readable. There are no crosses. Two close rivals can have touching rings, and each is still clear.

**Behaviour.**

- Picking: the rings never take a click. Picks at 46 points on and inside the rings were the same with the preview open and closed. Aiming at the crown below each ring picked the marked tree for 23 of 23.
- Dismiss and reopen, 5 rounds: 0 ring batches when closed, 1 of each kind when open. Geometries stayed at 73, textures at 39, and materials at 41 closed and 44 open. Later steps (tree selection, rack changes, M, views, approval) added 2 geometries and 3 textures, with the same 41 and 44 materials.
- Unticking a target rack removed its rings, and ticking it put them back. A source rack with no marks cleared all rings, and Rack 1 restored them.
- Changing the active rack, leaving for the Rack tab, reopening Extend, and M in both directions all redrew the right rings (6 in single-rack view, 23 in full).
- Apply (2 racks): all 6 removals became pending Fells, with 3 of 3 Crop and 1 of 1 Habitat marks placed. The preview rings cleared. Reopening Extend showed no proposed changes.
- The Crop Tree and Habitat Tree rings still use the thin ring, with its band at 0.955 to 1. Only removals use the new band, 0.82 to 1.
- No exception was seen. The only console error was the 409 in N2.

**Handoff.** `BUILD-HANDOFF.md` describes the repair correctly. Its pixel figures match the builder's saved evidence and are close to the figures above. It names six outdated suites. All six were run here, and each fails only on the superseded expectation described.

## Findings

No BLOCKING findings.

- **N1. NOTE: an approved Fell without its badge looks similar to a removal in greyscale.** Badges thin out when trees are close, so 6 approved Fells showed 5 badges at fit. The sixth has only a thin solid ring. It is larger and thinner than a removal ring, and blue in colour. Apply is disabled while a plan is approved, so this cannot cause a wrong Apply. To reproduce: approve the Rack 1 sample, open Extend, press fit.
- **N2. NOTE: choosing an unmarked rack as the source logs a 409 in the browser console.** The panel shows a plain message and recovers. The Core, server and panel code is unchanged from the lane base, so this repair did not cause it. To reproduce: in Extend, set Source sample to Rack 3 with no marks there.
- **N3. NOTE: a click in the middle of a ring at the angled view can pick the tree behind.** The ring sits at the treetop, like every other canopy mark, so the player should click the crown just below it. This is existing behaviour and is the same with the rings hidden.
- Notes N2 to N5 of the first review still stand. Its N1, the missing sixth suite, is fixed.

## Not tested

- The other four lane items were not repeated. Their code has not changed since the first review passed them.
- The stock launcher, saving and loading, Linux and Unity.
- A real graphics card, other window sizes, high-density screens and frame rate.
- Zooming out beyond the fit view, woodlands with more than 5 racks, and Regeneration with the preview open.
- Apply in the 5-rack woodland. It was tested in the 2-rack woodland only.
- The first browser attempt ran out of memory on this small machine and was restarted with drawing deferred. It showed no fault in the page.

INTEGRATION DECISION: APPROVED
