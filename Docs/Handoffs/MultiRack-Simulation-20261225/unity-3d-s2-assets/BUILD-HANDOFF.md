# Unity 3D: Scenario 2 woodland models in the rack walk

Base: `8956a3b043400cfa5ecb18e2806bbe7cea204004`. Branch: `feat/unity-3d-scenario2-asset-packs-20261225`. Local only: not pushed, not merged, no pull request.

**Last code commit (everything below was checked on it unless it says otherwise): `e881807bbe23c773cde4ebefe4d39bf50e90adb0`.** The commit after it only adds this folder.

Builder: Claude Opus 5.6 (high). The models come from the approved workshop pack: packs 3, 4 (the leaf rework), 5, 6 and 7. No scene, profile, package, project setting, `Tools/` file, save format or bridge call changed, and Unity does no forestry, growth or timber math.

## Result

- Scots pine, downy birch and common alder stand as themselves: living trees, saplings and stumps. They can be aimed at, named and marked.
- Habitat oak and beech use the reworked models. Both owner watch items pass without any colour or lighting change.
- Dead broadleaves use broadleaf snags. Broadleaf logs, brash, a timber stack, an entry gate, understorey and small flora appear in mixed woods only.
- A pure Sitka stand has none of the new scenery. Its floor layout is identical to the base player.

## The two owner watch items

Measured in the release player's normal daylight at eye level, 1920x1080, on a real Scenario 2 stand with four Habitat marks added. Brightness is the picture's own, 0 to 255.

| Leaves | Darkest 5% | Middle | At or below 4 (black) | Hue | Saturation |
|---|---|---|---|---|---|
| Habitat Oak, from below | 31 | 81 | 0.0% | 76° | 0.59 |
| Habitat Oak, 6 to 9 m away | 33 | 85 | 0.0% | 77° | 0.60 |
| Habitat Beech, from below | 48 | 97 | 0.0% | 80° | 0.66 |
| Habitat Beech, 6 to 9 m away | 20 | 95 | 0.0% | 80° | 0.61 |
| Existing broadleaf beside the beech | 22 | 91 | 0.0% | 79° | 0.66 |
| Existing broadleaf, second place | 18 | 92 | 0.0% | 78° | 0.66 |
| Existing Sitka, from below | 5 | 21 | 0.2% | 90° | 0.43 |

- **(a) Undersides are not black: pass.** `c-habitat-from-below.jpg`.
- **(b) The Habitat Beech green sits naturally: pass.** Its hue is within 2° of the existing broadleaves in the same pictures. Sitka is much darker from below, which is how it already looked. `c-habitat-from-below.jpg`, `d-habitat-level.jpg`.

## Which model a tree gets

| Tree | Rule (same tree, same model, every time) |
|---|---|
| Scots pine, 4 m and up | Habitat mark: Habitat form. Wide crown for its height: open form. Otherwise 28% by tree ID take the edge form (never a Crop Tree), the rest the interior form |
| Birch and alder, 4 m and up | Wide crown, Habitat mark, or 28% by ID: open form. Otherwise interior |
| Pine, birch, alder under 4 m | Their own sapling. This also holds for natural young trees |
| Habitat oak and beech | Always the reworked Habitat model. The older broken, cavity and rot forms stay in the project but are no longer picked |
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
| Habitat oak and beech, **shape** | Wide open crowns | Limbs drawn in towards the trunk, in a derived copy | Real rack crowns are narrow. Scaling squashed the wide model 4 to 5 times |
| Five Scots pine models, **base** | Hidden underside up to 14 mm uneven | Flattened | One side of the base could float |
| Habitat oak and beech **colour** | - | No change | - |

The source packs were not touched. The Habitat reshaping is the change most worth an owner look.

## Checks

| Check | Result |
|---|---|
| Compile | 0 errors. The same warnings as the base (549 lines, 272 different) |
| Whole EditMode suite | **586 of 586 passed** (base 508 of 508) |
| Deliberate faults | 15 single-line faults in 3 runs. All caught, see the note below |
| Release Linux player | Built. 1.85 GB (base 1.64 GB) |
| Walks | 10 with pictures on this build: six species (twice), marking, extra forms, real mixed, pine and valley woods, Scenario 1 (three times). Also 6 timing runs. 0 exceptions, all closed normally |
| Marking | Pine, birch, alder and Sitka sprayed as Crop Trees. Marks, names, ground rings, hand and can are right |
| Scenario 1 against the base | Same floor layout on two stands. From the same spot at most 0.07% of the picture differs |
| Standing still | At most 0.03% of the picture changes between frames for pine, birch and alder |
| Whitespace check | Code and docs clean. Unity's own `.meta`, `.mat` and `.prefab` files have the trailing spaces it always writes |
| Fence and privacy | Only the allowed folders. No names, accounts, addresses or local paths in the diff, messages or binaries |
| Size | About 115 MB added before this folder. Largest file 6.3 MB. No texture stored twice, no LFS |

Changed tests: four stump cases became wider ones, and one recorded floor layout changed (`3567FD05` to `85DE9A81`) because natural pine, birch and alder saplings now use their own models. Putting the old sapling models back gives `3567FD05` again, so nothing else moved.

Note on the faults: ignoring the open strip was caught by the brash and plant tests, but the fallen-log test did not notice it by itself.

### Frame time

GTX 980M, 1920x1080, no frame cap, one player at a time, middle frame in milliseconds. The graphics card was hot (83 to 87 °C) and slowed itself, so single runs drift.

| View | Base runs | New runs | Middle |
|---|---|---|---|
| Scenario 1, sunlit gap | 17.2, 18.1, 18.4 | 18.1, 18.2, 18.6 | 18.1 to 18.2 |
| Scenario 1, closed canopy | 14.6, 18.3, 15.0 | 14.8, 15.2, 16.0 | 15.0 to 15.2 |
| Six species, looking south | 31.9, 31.3 | 33.4, 33.4 | +1.8 |
| Six species, looking north | 27.5, 26.7 | 30.8, 30.6 | +3.6 |
| Six species, looking up | 25.4, 29.5 | 29.0, 33.0 | +3.5 |

Scenario 1 shows no difference larger than the drift. The six-species wood costs about 2 to 4 ms more and runs near 30 frames a second on this card. It was already slow there with stand-in models. Nothing was removed to improve a number.

## Not tested, and limits

- The six-species stand is **synthetic**: a real stand with species, dead trees and saplings relabelled. The mixed, pine and valley stands are real host output. Habitat marks were added to the mixed one for the pictures.
- Windows was not built or run.
- Flicker while walking was not measured. Standing still was, and a test checks that every new material has the pass the walk's shading needs.
- Birch, alder and pine have no pole-stage model, so a tree just over 4 m is the mature model made small.
- Birch and alder have no Habitat model. Their open form is used.
- A display-only bush can stand between the player and a trunk. The aim passes through it and names the engine's tree behind.
- Brash reads as low, flat mats, not deep heaps. The player walks through it.
- The teal young conifers in the pine and valley woods are the existing young Sitka model, which was not changed.

## Pictures

`a-new-species.jpg` pine, birch, alder, six species. `b-marked.jpg` marks. `c-habitat-from-below.jpg`, `d-habitat-level.jpg` watch items. `e-props.jpg` gate and stack, brash and heather, log, dead oak. `f-understorey.jpg` hazel, holly, rowan, pine floor. `g-scenario1-base-left-new-right.jpg` comparison. `h-stumps-saplings.jpg` stumps and a birch sapling.
