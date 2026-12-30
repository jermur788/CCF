# Build handoff: Scenario 3 bare-ground woodland engine

Written by the builder. This is not an independent review. Nothing is pushed or merged.

## In short

This adds the engine for starting a new farm woodland on bare ground and running it to Year 14. It covers racks, planting, weeds, cleaning and pre-commercial thinning.

Nothing uses it yet. No screen, save or existing woodland calls it. Almost every number in it is a gameplay value that still needs your approval (see "Numbers that need approval").

| Item | Value |
|---|---|
| Base | `3d7717ef99caf153d17a70c7e1c7824c25d16bf3` |
| Branch | `feat/engine-scenario3-bare-ground-woodland-v1-20261230` |
| Last code and test commit | `b1efd1015f0f5dd72b5cefba9491069159129bb3` (later commits are docs only) |
| Engine | `src/Core/Establishment/`, 12 files |
| Changed outside that folder | `src/Core/RngSalts.cs`: three new entries |
| Tests | Three new `Scenario3*.cs` files in `tests/Core.Tests/`, plus registration and a `--scenario3` filter in `Program.cs` |

Paths are relative to `Tools/MultiRackSitkaP1Lab/`.

## What it does

1. **Bare ground.** A site has a boundary, a soil class, a moisture class and an exposure class. Its 4 m racks are laid out at Year 0. There are no trees.
2. **Site fit.** For each species it reports soil, moisture and exposure separately, each with a plain reason, and names the weakest factor. There is no overall or biodiversity score.
3. **Planting.** Species go in as whole rows or as square groups. The result reports trees requested, trees placed, places lost to racks and places left empty.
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
- Bad input raises `P1Refusal` with a code from `EstablishmentRefusals`. A refused call changes nothing.
- Pass the same seed every year. The state does not store it.
- `EstablishmentFingerprint.Compute` gives a SHA-256 of the whole state.

## Rules

| Topic | Rule |
|---|---|
| Rack edge | A tree is judged by its centre. A centre exactly on the edge of the 4 m strip counts as in the rack. This matches the existing Year-0 rack clearance |
| Rack mouths | The strip is kept clear right across the site. The shared generator stops a rack short where the field edge crosses it at under about 18 degrees, so I follow the whole strip instead |
| Regrowth in racks | Allowed and labelled. Only rack clearance cuts it. Cleaning and thinning leave racks alone |
| Rows | Always parallel to the racks. Spacing must be stated, because no planting density is approved |
| Species pattern | Repeats row by row, or group by group in both directions. Each species fills its own places in order until its request is met |
| Weakest factor | The yearly rules use only the worst of soil, moisture and exposure. The three are never multiplied together. Starting off and later growth stay separate |
| Unsuitable ground | "Not recommended" when any factor is very poor, and always on deep peat or stagnant bog, which may be peatland habitat. The advice says leaving it unplanted is a sound choice. Planting is still allowed, and losses then follow the site rules |
| Weeds | Grass and bramble are tracked for each planted tree. The stronger one counts. The effect fades from 0.3 m tall and ends at 1.5 m |
| Cleaning | Cuts natural regrowth close to planted trees. It can also thin the remaining regrowth. Never cuts planted trees |
| Pre-commercial thinning | Where two trees are closer than the stated spacing, the taller stays. Species can be protected, and trees can be named |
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
| Weeding | Leaves 10% of the weeds | My choice |
| Weed losses | Up to 35% a year; full effect to 0.3 m, none from 1.5 m | From `Model2Trial.md`, a trial for bramble and bracken. Using it for grass is my extension |
| Weed effect on growth | Up to 40% less | My choice. The trial affected survival only |
| Site losses, Years 1–3 | 2% a year on good ground, up to 38% on very poor | My choice |
| Yearly growth variation | Plus or minus 10% | My choice |
| Crowding | 10% less growth per taller neighbour, never below 40%. A neighbour reaches half its height, from 1 m to 3 m | My choice |
| Natural seedlings | One chance per 5 m cell a year, 0.3 m tall, 1 m clear space needed | My choice. The scenario sets the chance and the species |

| By species | Sitka spruce | Sessile oak | European beech | Scots pine | Downy birch | Common alder |
|---|---|---|---|---|---|---|
| Best growth, m a year | 0.5 | 0.3 | 0.3 | 0.4 | 0.5 | 0.6 |

| By soil | Freely draining | Moist mineral | Wet gley | Podzol | Peaty gley | Deep peat |
|---|---|---|---|---|---|---|
| Full grass cover | 80% | 90% | 80% | 50% | 60% | 40% |
| Full bramble cover | 80% | 80% | 50% | 30% | 20% | 10% |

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
- The other soil rows and all exposure rows have no source in the repository.
- Moisture tiers and the four tier strengths come unchanged from `SpeciesMoistureTable`.

## What the numbers produce

One trial: 1 ha of good, sheltered ground, 2 m x 2 m groups of all six species, seed 7. Of 2,500 grid places, 850 fell in racks and 1,650 were planted. These figures show how the rules behave. They are not a forecast.

| Alive at Year 5 | Sitka spruce | Sessile oak | European beech | Scots pine | Downy birch | Common alder |
|---|---|---|---|---|---|---|
| Never weeded | 68% | 47% | 49% | 58% | 69% | 66% |
| Weeded in Years 1–3 | 93% | 86% | 87% | 89% | 90% | 91% |

- **Racks take more places than their area.** A 2 m grid that lines up with the edges of a rack loses three rows, not two. Setting the first row offset changes this.
- **A 2.5 m thinning spacing on a 2 m grid cuts more than half the planted trees,** because every direct neighbour is too close. A screen should show the preview before the player confirms.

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
3. Is 4 m between tree centres enough at the rack edge, or should there be an extra margin for branches?
4. How should a Year 14 woodland pass to the established-stand model, which needs stem diameters?

## Checks

All run on `b1efd1015f0f5dd72b5cefba9491069159129bb3` with SDK 8.0.133.

| Check | Result |
|---|---|
| Full solution build | 0 warnings, 0 errors |
| Core.Tests | 652 of 652 passed (621 before, 31 new) |
| Frozen anchors | 9/9 frozen SHA-256 anchors verified |
| Determinism check (gate G6 script, run alone) | **Fails, and not because of this work.** One hit: `Guid.NewGuid` in `src/Core/Saves/SaveV3Slots.cs` line 242, already in the base and unchanged here. No hit in any file I added or changed. The full 2D gate will stop there until that line is fixed or allowed |
| `.p0ref` DLL | Unchanged, `9a99f781…1934b3` |
| Browser checks, Unity, full 2D gate | Not run, as instructed |

**No drift in existing woodlands.** The anchors are unchanged. A test also scans the Core and UI source and fails if anything outside this module uses it or its three salts.

**Deliberate faults.** I broke the engine in 14 ways in scratch copies. The tests caught all 14, and the unbroken copies passed. The branch itself was never broken.

| Fault | Tests failing |
|---|---|
| Trees allowed on the rack edge (layout) | 4 |
| Rack edge no longer counts as rack | 4 |
| Rack mouth uses the shared capped check | 1 |
| Regrowth allowed outside the boundary | 1 |
| Cleaning allowed in Year 6 | 1 |
| Thinning allowed in Year 7 | 1 |
| Weeding does nothing | 3 |
| A removed tree can be named again | 1 |
| Thinning keeps the shorter tree | 2 |
| Site factors multiplied together | 1 |
| Cleaning also cuts rack regrowth | 2 |
| Order of the request list changes the layout | 5 |
| Only the first tied limiting factor is named | 2 |
| New salt reuses an existing one | 2 |

The second and third faults ran after the rack-mouth fix. The other 12 ran just before it. To run only these tests, add `--scenario3` to the Core.Tests command.
