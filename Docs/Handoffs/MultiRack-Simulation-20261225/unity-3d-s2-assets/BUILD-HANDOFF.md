# Unity 3D: Scenario 2 woodland models in the rack walk

Base: `8956a3b043400cfa5ecb18e2806bbe7cea204004`. Branch: `feat/unity-3d-scenario2-asset-packs-20261225`. The builder only commits locally: Repair 1 was not pushed, merged or put in a pull request by the builder.

**Last code commit (everything below was checked on it unless it says otherwise): `16549f03d6eea044cf2fcb206984ca9fd9b15e99`.** The commit after it only changes this folder.

**This is the repaired version.** The first delivery (code `e881807bb`) was not accepted: the coordinator's check found fungi hanging in the air and a hollow outside the bark on a Habitat Beech. My own checks had missed it. See "The repair". The second version (code `4cf560693`) went to an independent review, which found three blockers. See "Repair 1".

Builder: Claude Opus 5.6 (high). The models come from the approved workshop pack: packs 3, 4 (the leaf rework), 5, 6 and 7. No scene, profile, package, project setting, `Tools/` file, save format or bridge call changed, and Unity does no forestry, growth or timber math.

## Result

- Scots pine, downy birch and common alder stand as themselves: living trees, saplings and stumps. They can be aimed at, named and marked.
- Habitat oak and beech use the reworked models. Both owner watch items pass without any colour or lighting change.
- A living Habitat oak, beech or pine has its Habitat model at every height, planted or not.
- On both Habitat models the fungi, stub, hollows and branches now sit in the wood across the range of sizes the engine sends.
- Dead broadleaves use broadleaf snags. Broadleaf logs, brash, a timber stack, an entry gate, understorey and small flora appear in mixed woods only.
- A pure Sitka stand has none of the new scenery. Its floor layout is identical to the base player.

## The two owner watch items

Measured in the release player's normal daylight at eye level, 1920x1080, on a real Scenario 2 stand with four Habitat marks added. Brightness is the picture's own, 0 to 255.

| Leaves | Darkest 5% | Middle | At or below 4 (black) | Hue | Saturation |
|---|---|---|---|---|---|
| Habitat Oak, from below | 24 | 80 | 0.0% | 76° | 0.59 |
| Habitat Oak, 6 to 9 m away | 28 | 85 | 0.0% | 77° | 0.60 |
| Habitat Beech, from below | 59 | 97 | 0.0% | 80° | 0.66 |
| Habitat Beech, 6 to 9 m away | 21 | 93 | 0.0% | 80° | 0.61 |
| Existing broadleaf beside the beech | 14 | 90 | 0.0% | 79° | 0.64 |
| Existing broadleaf, second place | 21 | 90 | 0.0% | 79° | 0.65 |
| Existing Sitka, from below | 5 | 19 | 1.4% | 90° | 0.38 |

- **(a) Undersides are not black: pass.** `c-habitat-from-below.jpg`.
- **(b) The Habitat Beech green sits naturally: pass.** Its hue is within 2° of the existing broadleaves in the same pictures. Sitka is much darker from below, which is how it already looked. `c-habitat-from-below.jpg`, `d-habitat-level.jpg`.

## Repair 1

The review of `bafd246b0` found three blockers. Each one was reproduced first, with a test that fails on the old code.

| Blocker | Before | Now |
|---|---|---|
| **B1.** Living Habitat oak and beech under 12 m, or with a planted (`PL-`) ID, never got the reworked models | Young pole or older planted model. The review's own input gave no Habitat oak or beech | The same input gives 2 Habitat oaks and 2 Habitat beeches |
| **B2.** A stump dated after the stand's year counted as fresh | 1 brash mat and a small timber stack | No brash, no stack, no fresh log |
| **B3.** The marking test could pass with trees that cannot be aimed at | It never aimed. It marked by ID | It looks from eight sides at the painted bark, through the walk's own look-up, before it marks. With the bark on the Ignore Raycast layer it fails |

**B1, the rule.** The Habitat mark is now read first. Unmarked trees, planted trees without the mark and planted saplings in shelters look as they did.

- **No minimum height was needed.** The engine lets a player mark any living tree, and its smallest living oak or beech is 3.5 m tall. Both models hold up there: size, base in the ground, fungi, hollows and paint were tested at 3.5, 5, 8, 10, 12 m and up, and looked at in the player from up to four sides. `l-small-habitat-trees.jpg`.
- **Siblings.** A Habitat pine between 3 and 4 m had the same fault and was fixed the same way. A planted ID never stopped pine, birch or alder. Birch and alder have no Habitat model, so theirs did not change.

**Two more faults showed up at the small sizes, and both are fixed.**

- **Paint over limbs.** Habitat oak and beech branch low, so on a small tree the usual mark height is among the limbs. The mark now stays on the one trunk under the lowest limb: at 1.3 to 1.6 m on a 12.9 m beech, 0.27 to 0.55 m on a 5 m one, 0.08 to 0.36 m on a 3.5 m one. Habitat beeches from 12 to about 13 m tall carry their triangle up to 17 cm lower than before. Crop and Fell marks on Habitat beeches up to about 17 m move down too.
- **A steep look named no tree.** The look landed on the walker's own invisible body. This is an old fault that affected every tree in the base player as well, but it matters more now that small trees carry low marks. The walk now puts the walker on the Ignore Raycast layer.

**B2, the siblings.** Brash, the stack and fresh logs now all need an age of 0 to 2 years, tested at -1, 0, 2 and 3. A future stump also no longer makes a young stand count as thinned for old logs. Two older rules were left alone: the future stump itself is still drawn, as a fresh one, and the plants round it still treat the ground as just disturbed.

**B3, how the test aims.** The test Editor has no graphics card, so it reads the bark from the model files. The colliders are otherwise the ones the walk makes.

## The repair

**What was wrong.** On Habitat Beech Tree 135 (DBH 23.8 cm) the lowest bracket fungus hung clear of the bark and the dark wall of the hollow stood outside the trunk as a black slab. Measured on the first delivery: a beech fungus up to 31 mm clear of the bark, hollow walls up to 29 mm (beech) and 26 mm (oak) outside it. The Unity test also counted 234 beech and 195 oak branch pieces that no longer touched the wood they grow from.

**Cause.** My own step that made the narrower copies of the two Habitat models. It drew the trunk in by one amount, but moved each loose piece (fungus, hollow wall, branch) by a different one, so the pieces ended up too far out. The approved source models do not show the fault: their fungi sit 35 to 65% in the bark and their hollows lie 45 to 116 mm inside it. The Unity code that fits a stem to the engine's DBH is not to blame either. It moves everything at one place by one rule.

**Fix.** Trunk, hollow lip and hollow walls now move together about the trunk's own middle line. Every loose piece moves with the wood it grows from. Bracket fungi keep their shape and are set at least half into the bark. Nothing was deleted. Only the two models and their measured sizes changed; no Unity code did.

**Checked on the fitted mesh at fourteen sizes, from 3.5 m and 4.2 cm to 30 m and 62 cm** (six small ones were added in Repair 1; beech and oak in the real test stands run from 16 to 44 cm):

| Model | Attached or recessed detail | Result |
|---|---|---|
| Habitat Beech | 4 bracket fungi, 2 hollows | Fungi at least 72% in the wood. Hollow walls at most 3.1 mm past the outline, at 62 cm DBH. It was given as 1.4 mm, which is the figure for Tree 135 (23.8 cm) |
| Habitat Oak | 1 stub, hollows | Stub 36% in the wood. Hollow walls 0.0 mm past the outline |
| Both | Branches | None hang free |
| Scots pine, Habitat and open forms | Stubs | Same as the approved source |
| Tall and hollow broadleaf snags | Fungi, stubs | Same as the approved source |
| Birch and alder, open forms | None low on the trunk | Nothing to come loose |

**The oak's "doubled" triangle is normal.** The Habitat mark is painted three times round a trunk under 30 cm DBH and four times round a thicker one, so it can be seen from any side. The second one at the trunk's edge is the next copy. On these two models a hollow can also cut through a copy.

**Pictures.** `k-beech-135-before-after.jpg` shows the reported tree from the same place. `i-habitat-beech-four-sides.jpg` and `j-habitat-oak-four-sides.jpg` show each species at two DBH values from four sides, a quarter turn apart, in the player's own pixels. Those trees are real host trees with a Habitat mark added.

**Why it was missed.** No test measured loose pieces after the narrowing, and I judged that model by its crown and leaf colour, not close up from every side. Three new tests now do the measuring.

## Which model a tree gets

| Tree | Rule (same tree, same model, every time) |
|---|---|
| Scots pine, 4 m and up | Habitat mark: Habitat form, at any height. Wide crown for its height: open form. Otherwise 28% by tree ID take the edge form (never a Crop Tree), the rest the interior form |
| Birch and alder, 4 m and up | Wide crown, Habitat mark, or 28% by ID: open form. Otherwise interior |
| Pine, birch, alder under 4 m | Their own sapling, except a Habitat pine. This also holds for natural young trees |
| Living Habitat oak and beech | Always the reworked Habitat model, at any height and with any ID. The older broken, cavity and rot forms stay in the project but are no longer picked |
| Dead oak, beech, birch, alder | Broadleaf snag: tall from 11 m, hollow below that |
| Dead Scots pine | Still the conifer snag, and still says "Stand-in model" |
| Stumps | The species in the snapshot. Oak and beech alternate old and new models by ID |

Tree size comes from the engine's height, girth and crown. After scaling, every base is 14 to 18 mm in the ground.

## What each prop is derived from

| Prop | Fact in the snapshot | Display choice |
|---|---|---|
| Any new scenery | At least one tree or stump is not Sitka | - |
| Brash | A stump of the walked rack cut in the last 2 years. Always within 2.6 m of one | One mat for about three such stumps, at most 18 |
| Timber stack | At least one such stump. Large or small follows their middle girth (24 cm) | It is outside the gate. It says nothing about volume, product, price or sale |
| Entry gate | **None.** The snapshot names no entrance | At the rack's low-Z end, within 3 m of the rack's middle, where there is most room |
| Broadleaf logs | The nearest tree is a broadleaf | The existing display-only log rule decides where |
| Hazel, holly, rowan | Light between the crowns, and at least 20% other species within 7 m | At most 9, spaced 6.5 m |
| Ferns, sorrel, bluebell, heather, bilberry | As above. Heather and bilberry need pine or birch near | At most 220. Bluebell is gone by 30 m |

None of it has a collider, a name, a count or a mark. The middle of the rack (1.4 m each side), any worn lane and the last 8 m before the gate stay open. These rules are artistic, not ecological data.

## Changes to the approved material

| What | Before | After | Why |
|---|---|---|---|
| Scots pine needle tint | 1, 1, 1 | 0.80, 0.80, 0.60 | Needles were mint-pale and teal beside the other trees |
| Brash leaf cutoff | 0.50 | 0.65 | A pale ground in the picture showed as halos |
| Habitat oak and beech, **shape** | Wide open crowns | Limbs drawn in towards the trunk, in a derived copy | Real rack crowns are narrow. Scaling squashed the wide model 4 to 5 times. Beech fungi are also smaller, to suit the thinner trunk |
| Five Scots pine models, **base** | Hidden underside up to 14 mm uneven | Flattened | One side of the base could float |
| Habitat oak and beech **colour** | - | No change | - |

The source packs were not touched. The Habitat reshaping is the change most worth an owner look.

## Checks

| Check | Result |
|---|---|
| Compile | 0 errors. The same warnings as the base (549 lines, 272 different) |
| Whole EditMode suite | **625 of 625 passed** (before Repair 1 598, first delivery 586, base 508) |
| Deliberate faults | 15 single-line faults in 3 runs on the first delivery, all caught. Two more for the first repair, both caught, see the note below. For Repair 1 the new tests were run on the old code first and failed |
| Release Linux player | Built. 1.94 GB (base 1.72 GB). The first handoff gave 1.85 and 1.64, which were thousands of MiB |
| Walks | 10 with pictures on this build: the review's two inputs, real mixed wood with both watch items, small Habitat oaks and beeches from up to four sides (twice), marking (three times), Scenario 1 (twice). Also the base player on Scenario 1 twice. 0 exceptions, all closed normally. The extra forms and the pine and valley woods were last walked on `4cf560693` |
| Marking | Pine, birch and alder sprayed as Crop Trees, and six small Habitat oaks and beeches (3.5 to 11.9 m, two with planted IDs). Marks, names, ground rings, hand and can are right |
| Scenario 1 against the base | Same floor layout on two stands. From the same spot at most 0.08% of the picture differs |
| Standing still | At most 0.03% of the picture changes between frames for pine, birch and alder (first delivery, not repeated) |
| Whitespace check | Code and docs clean. Unity's own `.meta`, `.mat` and `.prefab` files have the trailing spaces it always writes |
| Fence and privacy | Only the allowed folders. No names, accounts, addresses or local paths in the diff, messages or binaries |
| Size | About 115 MB added before this folder. Largest file 6.3 MB. No texture stored twice, no LFS |

Changed tests: four stump cases became wider ones, and one recorded floor layout changed (`3567FD05` to `85DE9A81`) because natural pine, birch and alder saplings now use their own models. Putting the old sapling models back gives `3567FD05` again, so nothing else moved.

New tests in Repair 1: `ALivingHabitatOakBeechOrPineHasItsHabitatModelAtEveryHeightAndOriginAndCanBeAimedAt`, `ATreeWhoseBarkTheLookPassesThroughIsNotInReach`, `AHabitatMarkStaysOnTheTrunkAtEverySize`, `AStumpFromTheFutureBringsNoLogs`. The marking test for every species now aims first, and the brash and stack test has the ages -1, 0, 2 and 3.

New tests in the first repair: `WhatGrowsOnATrunkSitsInItsBark`, `AHollowStaysInsideTheOutlineOfItsTrunk`, `NoBranchHangsInTheAir`. With the first delivery's models put back, 6 of the 12 cases fail, which are all six for Habitat oak and beech. The fallen-log test can now fail too: it first proves that logs would cross the open strip if the rule were left out, and with the rule taken out of the code it fails.

### Frame time

GTX 980M, 1920x1080, no frame cap, one player at a time, middle frame in milliseconds. The graphics card heats up to 87 °C and slows itself, so single runs drift. Runs are in the order taken, base and new alternating.

| View | Base runs | New runs | Difference of the middle runs |
|---|---|---|---|
| Six species, looking south | 26.5, 31.2, 31.3 | 27.3, 33.1, 33.4 | +1.9 |
| Six species, looking north | 22.1, 26.8, 26.7 | 25.0, 30.8, 30.9 | +4.1 |
| Six species, looking up | 25.6, 25.4, 25.5 | 28.3, 33.7, 29.0 | +3.5 |

The six-species wood costs about 2 to 4 ms more than the base and runs near 30 frames a second on this card once it is hot. It was already slow there with stand-in models. These runs are from code `4cf560693`. **They were not repeated after Repair 1**, which gives small Habitat trees a full model instead of a young pole, so a rack with many of them would cost more. Nothing was removed to improve a number.

Scenario 1 was not timed again, because nothing drawn there changed. On the first delivery it was 18.1 to 18.2 ms in the sunlit gap and 15.0 to 15.2 ms under closed canopy, less than the drift.

## Not tested, and limits

- The six-species stand is **synthetic**: a real stand with species, dead trees and saplings relabelled. The mixed, pine and valley stands are real host output. Habitat marks were added to the mixed one for the pictures.
- The small Habitat trees in the player are **synthetic**: a real stand with ten trees made smaller, two of them with planted IDs. No real host save with a small Habitat tree was available.
- The two new Habitat shapes are measured by tests at fourteen sizes. In the player they were looked at closely at seven sizes for beech and seven for oak.
- A 3.5 m Habitat oak or beech is the mature model made small, hollow and all. It looks like a small old tree, not a sapling.
- Windows was not built or run.
- Flicker while walking was not measured. Standing still was, and a test checks that every new material has the pass the walk's shading needs.
- Birch, alder and pine have no pole-stage model, so a tree just over 4 m is the mature model made small.
- Birch and alder have no Habitat model. Their open form is used.
- A display-only bush can stand between the player and a trunk. The aim passes through it and names the engine's tree behind.
- Brash reads as low, flat mats, not deep heaps. The player walks through it.
- The teal young conifers in the pine and valley woods are the existing young Sitka model, which was not changed.

## Pictures

`a-new-species.jpg` pine, birch, alder, six species. `b-marked.jpg` marks. `c-habitat-from-below.jpg`, `d-habitat-level.jpg` watch items. `e-props.jpg` gate and stack, brash and heather, log, dead oak. `f-understorey.jpg` hazel, holly, rowan, pine floor. `g-scenario1-base-left-new-right.jpg` comparison. `h-stumps-saplings.jpg` stumps and a birch sapling. `i-habitat-beech-four-sides.jpg`, `j-habitat-oak-four-sides.jpg`, `k-beech-135-before-after.jpg` the first repair. `l-small-habitat-trees.jpg` Habitat beech and oak from 3.5 m up. Only `l` was taken on the Repair 1 build; the others are from `4cf560693`, whose models are the same.
