# Build handoff: Scenario 3 bare-ground woodland engine

Written by the builder. This is not an independent review. Nothing is pushed or merged.

## In short

This adds the engine for starting a new farm woodland on bare ground and running it to Year 14. It covers racks, planting, weeds, cleaning and pre-commercial thinning.

Nothing uses it yet. No screen, save or existing woodland calls it. Almost every number in it is a gameplay value that still needs your approval (see "Numbers that need approval").

| Item | Value |
|---|---|
| Base | `3d7717ef99caf153d17a70c7e1c7824c25d16bf3` |
| Branch | `feat/engine-scenario3-bare-ground-woodland-v1-20261230` |
| Last code and test commit | `2c0c6b22474f4ea1cb5a032a60d6742ba6d19909` (Repair 1; later commits are docs only) |
| Engine | `src/Core/Establishment/`, 12 files |
| Changed outside that folder | `src/Core/RngSalts.cs`: three new entries |
| Tests | Three new `Scenario3*.cs` files in `tests/Core.Tests/`, plus registration and a `--scenario3` filter in `Program.cs` |

Paths are relative to `Tools/MultiRackSitkaP1Lab/`.

## Repair 1

The independent review of `a9c46595e` found three faults. Each now has a test that failed on the old code and passes on the new code.

| Finding | Before | Now |
|---|---|---|
| B1: bramble never mattered | Removing all bramble changed nothing | Oak neglected to Year 6 on moist mineral soil: 63% alive with bramble, 68% without |
| B2: two different rack layouts had the same fingerprint | Spacings of 17,999 mm and 18,000 mm matched, but planted 140 and 120 trees | The fingerprints differ, at Year 0 and after a year |
| B3: thinning called taller trees "shorter" | S3-P-000001, at 3,870 mm, was "shorter" than a 2,456 mm oak | It "makes way for a protected tree" |

- **B1 rule.** Grass now stops mattering at 1.0 m and bramble at 1.5 m. Grass is quick but low, so a tree soon outgrows it. Bramble is slower but climbs higher.
- **B1 grass-only soil.** Bramble no longer grows on deep peat. Its full cover there was 10% and is now 0%.
- **B2.** The fingerprint now holds the exact rack spacing and first offset. Its format is version 2. A test changes every site input and every stored tree field in turn, and each one changes the fingerprint.
- **B3.** Cleaning and rack clearance reasons were already true. The tests now check them exactly.
- **Pinned run.** The Year 14 fingerprint moved because the weed rule and the fingerprint format both changed.

## Repair 2

The re-review of `7f48b0f87` found the engine repairs correct and one false statement in this document. It said thinning always cuts one of two trees that stand too close. That is wrong when both are protected: both stay. This version corrects that and other wording that was too absolute. No code, comment or test changed.

## What it does

1. **Bare ground.** A site has a boundary, a soil class, a moisture class and an exposure class. Its 4 m racks are laid out at Year 0. There are no trees.
2. **Site fit.** For each species it reports soil, moisture and exposure separately, each with a plain reason, and names the weakest factor or factors, if any falls short of good. There is no overall or biodiversity score.
3. **Planting.** Species go in as whole rows or as rectangular groups. The result reports trees requested, trees placed, places lost to racks and places left empty.
4. **Each year.** Weeds hold small trees back, some trees die, the rest grow, and natural seedlings may arrive.
5. **Work.** Weeding (any year), rack clearance (any year), cleaning (Years 4–5) and pre-commercial thinning (Years 8–12).

## How a later screen would call it

```csharp
var site    = BareGroundSite.Create(new BareGroundSiteRequest { ... });   // racks included
var bare    = EstablishmentState.Begin(site);                             // Year 0, no trees
var fit     = site.Evaluate("sessile-oak");                               // soil, moisture, exposure, advice
var planted = PlantingLayout.Plant(bare, new PlantingPlan { ... });       // counts and new state
var preview = EstablishmentOperations.SelectThinning(state, request);     // what would be cut, and why
var year    = EstablishmentYear.Advance(state, new EstablishmentActions { Weeding = new() }, seed);
```

- A state cannot be changed. Each call returns a new one.
- A bad request raises `P1Refusal` with a code from `EstablishmentRefusals`. Passing null instead of a state, plan or request object is a programming error and raises an ordinary .NET exception. Either way nothing changes.
- Pass the same seed every year. The state does not store it.
- `EstablishmentFingerprint.Compute` gives a SHA-256 of the whole state.

## Rules

| Topic | Rule |
|---|---|
| Rack edge | A tree is judged by its centre. A centre exactly on the edge of the 4 m strip counts as in the rack. This matches the existing Year-0 rack clearance |
| Rack mouths | No tree is planted anywhere along the strip, right across the site. The shared generator stops a rack short where the field edge crosses it at under about 18 degrees, so I follow the whole strip instead |
| Regrowth in racks | Allowed and labelled. Only rack clearance cuts it, and it cuts all regrowth standing in the racks at the start of the year. New seedlings can arrive in the racks later the same year. Cleaning and thinning leave racks alone, and naming a tree in a rack for thinning is refused |
| Rows | Always parallel to the racks. Spacing must be stated, because no planting density is approved |
| Species pattern | Repeats row by row, or group by group in both directions. Rows and places inside racks still count in the pattern, so a rack can cut through a group. Each species fills its own places in order until its request is met or its places run out |
| Weakest factor | The yearly rules use only the worst of soil, moisture and exposure. The three are never multiplied together. Starting off and later growth stay separate |
| Unsuitable ground | "Not recommended" when any factor is very poor, and always on deep peat or stagnant bog, which may be peatland habitat. On peat or bog the advice says leaving it unplanted is a sound choice. Elsewhere it suggests another species or leaving the ground unplanted. Planting is still allowed, and losses then follow the site rules |
| Weeds | Grass and bramble are tracked for each planted tree. Each has its full effect up to 0.3 m tall. Grass fades out at 1.0 m and bramble at 1.5 m. The stronger effect counts. Grass leads at planting. Bramble can take over later on neglected trees, except on deep peat, where it does not grow. Common alder on good soil can outgrow the grass within a year |
| Cleaning | Cuts natural regrowth between the racks that is within the stated clearance of a living planted tree. If a second spacing is given, it also thins the remaining regrowth, keeping the taller. Never cuts planted trees. New seedlings can still arrive later the same year |
| Pre-commercial thinning | Named trees are cut first, even if their species is protected. The spacing rule then keeps every remaining protected tree, even where two stand too close together. It cuts an unprotected tree only when it is closer than the stated spacing to a tree already kept. Between two unprotected trees it keeps the taller, then the planted one, then the lower id. So the stated spacing is not guaranteed between protected trees |
| Reasons | Each cut tree has one reason: in a rack, near a planted tree, too close to kept regrowth, named, shorter than a kept tree, making way for a protected tree, or same height as a kept tree. For the spacing rule, the reason compares it with the nearest kept tree. A tree shorter than a protected neighbour is reported as shorter |
| Records | Dead and removed trees stay in the record with their year and cause, so a tree can end only once |
| End | Stops after Year 14. The established-stand model would take over, but that link is not built |

Order within a year: check requests, clear racks, clean or thin, weed, losses, growth, weeds grow back, seedlings arrive.

## Numbers that need approval

All are labelled **Calibration** in the code unless noted. `EstablishmentRules.Values` lists the first group with sources.

| Number | Value | Basis |
|---|---|---|
| Thinning window | Years 8–12 | My choice |
| Earliest first commercial thinning | Year 15 | Transfer + Calibration. The growth composite gives about 15–17 years for Irish Sitka on the best sites and 25–29 on the poorest. It calls these anchors, not game triggers. I use one year for all six species |
| Height at planting | 0.4 m | My choice |
| Grass | Starts at half the soil's full cover, closes 60% of the gap each year | My choice |
| Bramble | Starts at 0, closes 30% of the gap each year | Rate from `Model2Trial.md`, itself a trial value |
| Weeding | Leaves 10% of the weeds, which start growing back the same year | My choice |
| Weed losses | Up to 35% a year | From `Model2Trial.md`, a trial for bramble and bracken. Using it for grass is my extension |
| Height where weeds stop mattering | Full effect to 0.3 m. None from 1.0 m for grass or 1.5 m for bramble | 0.3 m and 1.5 m are from the same trial. **1.0 m for grass is my choice (Repair 1)** |
| Weed effect on growth | Up to 40% less | My choice. The trial affected survival only |
| Site losses, Years 1–3 | 2% a year on good ground, up to 38% on very poor | My choice |
| Yearly growth variation | Plus or minus 10% | My choice |
| Crowding | 10% less growth per taller neighbour, never below 40%. A neighbour reaches half its height, from 1 m to 3 m | My choice |
| Natural seedlings | One chance per 5 m cell a year, 0.3 m tall, 1 m clear space needed | My choice. The scenario sets the chance and the species. The chance is lower where the ground suits the species less |

| By species | Sitka spruce | Sessile oak | European beech | Scots pine | Downy birch | Common alder |
|---|---|---|---|---|---|---|
| Best growth, m a year | 0.5 | 0.3 | 0.3 | 0.4 | 0.5 | 0.6 |

| By soil | Freely draining | Moist mineral | Wet gley | Podzol | Peaty gley | Deep peat |
|---|---|---|---|---|---|---|
| Full grass cover | 80% | 90% | 80% | 50% | 60% | 40% |
| Full bramble cover | 80% | 80% | 50% | 30% | 20% | **0%** (was 10%) |

**Site tiers.** Each pair is starting off, then later growth. G good, M moderate, L limited, X very poor.

| Species | Freely draining | Moist mineral | Wet gley | Podzol | Peaty gley | Deep peat |
|---|---|---|---|---|---|---|
| Sitka spruce | G G | G G | G G | G M | M M | L L |
| Sessile oak | G G | G G | M M | M L | L L | X X |
| European beech | G G | G G | L L | M M | X X | X X |
| Scots pine | G G | G G | M L | G G | M L | L L |
| Downy birch | G G | G G | G M | G M | M M | M L |
| Common alder | M M | G G | G G | L L | M L | L X |

| Species | Sheltered | Moderately exposed | Exposed | Severely exposed |
|---|---|---|---|---|
| Sitka spruce | G G | G G | G M | M L |
| Sessile oak | G G | G M | M L | L X |
| European beech | G G | G M | M L | L X |
| Scots pine | G G | G G | M M | L L |
| Downy birch | G G | G G | M M | M L |
| Common alder | G G | G G | M M | L L |

- The Sitka soil row is an **inference** from the site matrix in the growth composite, section 6. That matrix describes growth and stability in words. The starting-off tiers are mine.
- The other soil rows and all exposure rows are my values. I have no source for them.
- Moisture tiers and the four tier strengths come unchanged from `SpeciesMoistureTable`.

## What the numbers produce

One trial: 1 ha of sheltered moist mineral soil, all six species in groups of 4 rows by 4 trees on a 2 m x 2 m grid, seed 7. Downy birch seeds in naturally, with a chance of 100 per thousand for each 5 m cell a year. Of 2,500 grid places, 850 fell in racks and 1,650 were planted. These figures show how the rules behave. They are not a forecast. In this trial, neglect costs fewer trees than before Repair 1, because grass now lets go at 1.0 m.

| Alive at Year 5 | Sitka spruce | Sessile oak | European beech | Scots pine | Downy birch | Common alder |
|---|---|---|---|---|---|---|
| Never weeded | 79% | 63% | 62% | 72% | 76% | 77% |
| Weeded in Years 1–3 | 94% | 91% | 90% | 91% | 91% | 92% |

What bramble alone costs in a second trial: the same hectare, seed and grid, planted only with oak, never weeded, with no natural seedlings. Only the soil class changes:

| Alive at Year 6 | Freely draining | Moist mineral | Wet gley | Podzol | Peaty gley | Deep peat |
|---|---|---|---|---|---|---|
| With bramble | 66% | 63% | 37% | 38% | 19% | 12% |
| Without bramble | 71% | 68% | 41% | 38% | 19% | 12% |

- **Racks take more places than their area.** A 2 m grid that lines up with the edges of a rack loses three rows for each rack, not two. Setting the first row offset can change this.
- **A 2.5 m thinning spacing on a 2 m grid can cut more than half the planted trees.** In the first trial, with no species protected, thinning in Year 9 cut 915 of 1,508 living planted trees in the weeded run and 665 of 1,180 in the unweeded run. Direct neighbours on that grid are too close. Protecting species changes the result. A screen should show the preview before the player confirms.

## Not modelled

- Replacing dead trees, planting after Year 0, ground preparation, drainage and fertiliser
- Deer, hares, shelters and fences
- Costs, income, timber and stem diameter
- Wind damage, frost and drought
- Deaths from crowding, deaths of natural seedlings, and shade stopping seedlings more than 1 m from a tree
- Any benefit from nurse trees. None is claimed
- Different soils within one site
- Checks for odd combinations, such as deep peat with dry ground
- Saving. There is no save format for this state

## Decisions needed

1. Approve or change the numbers above, first the thinning window, weed losses and site tiers.
2. Should the game stop planting on ground marked "not recommended", or only warn? It only warns now.
3. Trees may stand right beside the 4 m rack strip. Should there be an extra margin for branches?
4. How should a Year 14 woodland pass to the established-stand model, which needs stem diameters?

## Checks

Run on `2c0c6b22474f4ea1cb5a032a60d6742ba6d19909` with SDK 8.0.133, except where the table says not run. Later commits change only documents, so the checks were not repeated.

| Check | Result |
|---|---|
| Full solution build | 0 warnings, 0 errors |
| Core.Tests | 656 of 656 passed (621 before, 35 new) |
| Frozen anchors | 9/9 frozen SHA-256 anchors verified |
| Determinism check (gate G6 script, run alone) | **Fails, and not because of this work.** One hit: `Guid.NewGuid` in `src/Core/Saves/SaveV3Slots.cs` line 242, already in the base and unchanged here. No hit in any file I added or changed. The full 2D gate will stop there until that line is fixed or allowed |
| `.p0ref` DLL | Unchanged, `9a99f781…1934b3` |
| Browser checks, Unity, full 2D gate | Not run, as instructed |

**No drift found in existing woodlands.** The nine anchors are unchanged. A test also searches the C# source text under `src/` and fails if any file outside this module names it or its three salts, apart from the salt list itself.

**Deliberate faults.** I broke the repaired engine in 18 ways in scratch copies: the 14 from the first build, the review's two and two new ones. The tests caught all 18, and the unbroken copies passed. The branch itself was never broken.

| Fault | Tests failing |
|---|---|
| Trees allowed on the rack edge (layout) | 5 |
| Rack edge no longer counts as rack | 5 |
| Rack mouth uses the shared capped check | 1 |
| Regrowth allowed outside the boundary | 1 |
| Cleaning allowed in Year 6 | 1 |
| Thinning allowed in Year 7 | 1 |
| Weeding does nothing | 4 |
| A removed tree can be named again | 1 |
| Thinning keeps the shorter tree | 3 |
| Site factors multiplied together | 1 |
| Cleaning also cuts rack regrowth | 2 |
| Order of the request list changes the layout | 7 |
| Only the first tied limiting factor is named | 2 |
| New salt reuses an existing one | 3 |
| **Review:** bramble forced to 0 in the yearly step | 3 |
| **Review:** thinning reason swapped | 2 |
| **New:** fingerprint leaves out the first rack offset | 2 |
| **New:** protection reported as same height | 2 |

At first only the pinned run caught the missing rack offset, so I added a direct test in the last code commit, which changes tests only. I reran that one fault afterwards. The other 17 ran one commit earlier, on the same engine code.

To run only these tests, add `--scenario3` to the Core.Tests command.
