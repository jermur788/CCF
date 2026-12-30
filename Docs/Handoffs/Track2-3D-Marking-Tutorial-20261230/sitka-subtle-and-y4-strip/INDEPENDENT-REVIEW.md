# Independent review: subtle Sitkas, thin dead branches, return-visit strip

**Reviewed:** `55af23256dc3c427fbae4a848ac5aa3df5abfe7c` (docs only on top of the built code `2dccd831f189b91ae10d8bb89aa5b7f0699801e7`), against base `c94eb540d79d2494064ea3b848d0504e5d81e7b1`. The player's `build-identity.json` names `2dccd831f`.

**Result:** no blocking findings. One note is worth the owner's eye when playing: the dead branches now start about 1.3 m higher up the trunk than before (N1).

Builder pictures are in `~/ccf-scratch/sitka-subtle-and-y4-strip-20261230/proof/`. Mine are in `~/ccf-scratch/sitka-subtle-and-y4-strip-20261230-review/shots/`.

## Items

| Item | Result | Screenshots | What I found |
|---|---|---|---|
| 1. Subtle Sitka shapes in the 3D walk | VERIFIED (with screenshot) | `01-sitka-variations-side-by-side-{1080p,720p}.png`; raw `forms-*-line`, `detail-*-alt`, `adjust-*-c`, `side-*-forkeast`; mine `open720-s_before/s_marked/s_unmarked/s_up`, `open720-c_*`, `base720-c_up` | All three shapes appear and match the approved line-up. The bow in A is weak in proof 01 because of the viewing side, but clear on tree 74. B's bulge and C's two uneven tops are plain. The coarse and low-fork trees are right. Coarse needles are a cool dark green, clearly duller than on the base, with no glow close up or at mid distance. Marking and unmarking 74 and 75 changed only the paint and HUD. |
| 2. Thin lower dead branches | VERIFIED (with screenshot) | `02-sitka-thin-lower-dead-branches-closeup-{1080p,720p}.png`; `extra/same-tree-{1080p,720p}.png`; mine `dead1080-a32/b32/c32`, `prune0/1/2-a` and `-b` | Thin, tapering, drooping and joined to the bark, including on swept trees 111 and 74 and after one and two pruning lifts. No thick pegs and no floating limbs. See N1 and N2. |
| 3. Year 4 and post-thinning strip | VERIFIED (with screenshot) | `03-year4-and-post-thinning-top-strip-{1080p,720p}.png`; `extra/objectives-open-*`, `extra/tablet-raised-*`; raw `state-*`, `nostump-start`, `gap-strip`, `closing-strip`; mine `follow720-*`, `follow1080-*`, `after1080-*` | The real instruction shows with O closed at both sizes. It is not clipped and does not overlap the compass, reticle, tablet card or tools. It changes correctly at the stump and after the crown check. |

## Old Sitka assets: confirmed

- **Replaced in place (4 models):** `sitka-crop-interior.fbx`, `sitka-crop-interior-b.fbx`, `sitka-forked.fbx`, `Sitka_CoarseWolf.fbx`. Each `.meta` file is unchanged.
- **Added:** three models, three prefabs and one coarse needle material, all with paired `.meta` files.
- **Removed:** no file. The old Sitka branch generator code is gone.
- All seven models are byte-identical to the approved workshop exports, and the workshop checksums pass.
- A GUID search finds each model used only by its own prefab. No scene or protected stand uses those prefabs. The original coarse needle material is untouched and still serves `SitkaLowFork`.

## Unintended species or HUD regressions: none found

- **Other species:** no oak, beech, birch, alder or pine asset changed. I compiled the old and new branch generators side by side, and all eight Scots pine peg meshes are identical in every value. Only the sessile oak view was compared by eye.
- **First-half and second-half strips:** their code path gives the same text as before. The opening strip was seen live. The wording in `RackFieldVisit.cs` is unchanged.
- **Paths:** only permitted paths changed. There are no scene, ProjectSettings or Packages changes.

## Questions the brief asked

**What are the teal trees?** Young Sitka poles, the existing model for Sitkas under 12 m. I walked to one (tree 71, 11.3 m) in both players: same model, same colour (`base720-pole_up`, `open720-pole_up`). Neither the model nor its material is in this change. The fail condition names coarse Sitka needles, so this does not breach it. The small teal plants on the ground were not identified individually.

**Can the shape depend on marks, selection or lens?** No. With a form supplied by the server, the choice uses only the tree ID, that form and the recorded defect. An unknown form throws an error. A missing form keeps the old fallback. Poles and other species branch off earlier. I recomputed the hash for all 246 trees and it matches. Thirty trees recorded "Straight bole" stay straight here but are swept in the Stand Map's 2.5D view, as the coordinator decided.

**Do the ignored strip messages lose anything?** No. With gap outlines on, the tool area still shows "Q Hide gaps" (`follow1080-preview`). With the tablet raised, the strip says "Esc Lower tablet". Notices still appear, such as "Marked to fell recorded in the draft."

**Can the tests fail?** Yes. The builder's run on the base code failed 8 of 11 for the expected faults: old shapes, a 37.3 mm branch and the wrong strip text on all four visits. One of the eight was the builder's own wrong test number, since corrected.

## What I ran

| Run | Size | Exceptions in Player.log |
|---|---|---:|
| Opening walk: mark and unmark 74 (swept) and 75 (coarse), visit pole 71 | 1280x720 | 0 |
| Year 4 follow-up: stump, crown check, O, tablet, Tree Info, refused mark | 1280x720 | 0 |
| Year 4 follow-up: mark rival 93, gap outlines, clear | 1920x1080 | 0 |
| Post-thinning walk: start, Tree Info, look up | 1920x1080 | 0 |
| Dead branches from 3.2 m | 1920x1080 | 0 |
| Crop Trees 74, 73 and 61 with 0, 1 and 2 pruning lifts (three launches) | 1280x720 | 0 |
| Base player: trees 75 and 71 | 1280x720 | 0 |

**Total: 0 exceptions in 9 launches (8 new player, 1 base).** One earlier pruning attempt stopped before any player launch because of a mistake in my own script.

I opened every comparison sheet at both sizes, plus a selection of the raw captures. All raw files are byte-identical to the original captures. Sheets 02, 03, the paired sheets and the stand view in 01 contain the raw pixels unaltered. I did not pixel-check the five cropped panels in 01 or the marking sheet.

## Blocking findings

None.

## Notes

**N1. Dead branches start higher on the trunk (worth a look).** The approved plan stretched each set over the whole bare trunk. The build caps that stretch and packs the whorls closer together. Over the 219 ordinary Scenario 1 trees, by my calculation:

| | Base | Now |
|---|---:|---:|
| Average height of the lowest branch | 2.5 m | 3.9 m |
| Branches below 3.5 m, per tree | 5.3 | 2.3 |

- All 219 still have dead branches, about 30 each, so they are not lost. But the lower trunk looks cleaner than approved render 01, for example on trees 124 and 126.
- The three low forks and eight coarse trees get no dead branches, and the approved small stubs on their trunks were removed at import.
- The packet's fail condition covers thickness and attachment, and both pass. Reproduce: `dead1080-b32`, `dead1080-c32`; `an.py` in the review folder.

**N2. Fine twigs look dotted against the sky** at both sizes, and the builder reports shimmer when panning. Main limbs stay solid. Reproduce: look up at tree 124.

**N3. Young poles look more teal than the trees around them.** This was already so on the base, but stands out more now that the coarse trees are calmer. It would be a separate task.

**N4. `Tools/Build/Woodland/ImportSitkaVariations.cs` still describes the old models.** The handoff says so. Rerunning it would not recreate the new prefabs.

**N5. The full thickness survey needs an outside file.** Without `CCF_SITKA_SURVEY`, the committed test checks 24 fitted trees rather than 270. The separate check of all 32 meshes always runs. My own measurement of those meshes gave 6.0 to 18.9 mm at the collar.

## Not checked

- Full EditMode, PlayMode, compile and player build were not repeated, as instructed. I read the result files: 1055/1055 and 8/8.
- Frame times and shimmer while moving; those are the builder's figures.
- Wrong-rack guidance live. It was checked in code and by the builder's test only.
- Gap, Closing and no-stump walks: seen in the builder's 1280x720 captures, not run by me.
- CropReleased, BrokenTop, Habitat and legacy Wolf trees live. They do not occur in the opening Scenario 1 stand.
- Pine, beech, birch and alder by eye against the base; a live side-by-side with the Stand Map; Windows; a long play session.

INTEGRATION DECISION: APPROVED
