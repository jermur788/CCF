# Wave 2 · 3D polish: unused art, floor light, tablet freeze and mixed floor

Local Linux candidate on Pass C `8905a15e6`. Not pushed or merged. The coordinator owns publication and integration.

## 1. Unused 3D art and dead code

Removed in its own commit, `ef9439c5e`: 245 files, 130.25 MB (130.78 MB with their `.meta` files). Git history keeps every one of them, so `git checkout 8905a15e6 -- <path>` brings any of them back.

| Folder under `Assets/ForestPrototype/` | Files | MB | Evidence |
|---|---:|---:|---|
| `Art/CropTreePruning/Sitka_Mature_01` | 25 | 39.06 | see below |
| `Art/CropTreePruning/Sitka_Mature_02` | 25 | 8.26 | see below |
| `Art/CropTreePruning/Sitka_Mature_03` | 25 | 8.09 | see below |
| `Art/CropTreePruning/Sitka_OldLarge_01` | 25 | 9.06 | see below |
| `Art/CropTreePruning/Sitka_OldLarge_02` | 25 | 8.68 | see below |
| `Art/CropTreePruning/Sitka_Pole_01` | 26 | 11.27 | see below |
| `Prefabs/Forestry/Pruning/` (the same six names) | 42 | 0.76 | prefabs of the six sets |
| `Art/CoarseBranchSet` | 23 | 23.67 | "ready, not spawned" in its own notes |
| `Art/SitkaRingBarked` | 24 | 21.84 | "ready, not spawned" in its own notes |
| `Prefabs/Forestry/Defects` | 5 | 0.08 | prefabs of the two sets above |

The evidence is the same for every row:

- Unity's own dependency query from every scene, `Resources` folder and build setting reaches none of these files, and nor does a text search for their GUIDs.
- No runtime code names them. Only the Editor set-up tool `ForestryAssetSetup.cs` did, and its rows went with them.
- None of them is in the list of files packed into player C4 (`included-assets.txt`).
- After the removal, all 749 scene dependency rows are the same as before. No kept art file, material, prefab or texture changed, and no kept file refers to a removed one.

The owner's figure of about 106 MB covers the models of the six Sitka variants plus the ring-barked and coarse-branch sets. The total is larger because the contact sheets, prefabs and notes of those same sets went too.

| Size in bytes | Before (`8905a15e6`) | After |
|---|---:|---:|
| Tracked `Assets/` | 1,558,837,679 in 5,417 files | 1,428,470,911 in 4,904 files |
| Linux player | 2,006,082,669 | 2,006,498,333 |

**The player does not get smaller from this.** Unity had already left these files out. The 0.4 MB it gained is the mixed-stand floor picture of item 3. What shrinks is the project, its imports and its clean checkout. The build reports 0 errors.

Dead code removed with them: the six unused tree rows, five prop rows and the coarse-branch and ring-barked material set-up in `ForestryAssetSetup.cs`, its uncalled `DumpFbxMaterials`, `ForestSceneBuilder.NatureSprucePrefabPath`, `RackRingPlan.OtherDim` and `TeachingDiagram.PR`.

Kept on purpose:

- The coarse-branched Sitka in use, `SitkaDefects/SitkaCoarseWolf`. It is a different set.
- Source and preview files whose finished asset is in use: `SitkaMatureBenchmark/Previews` (21 MB), `WoodlandUpgrade/Splash/Source` (6.5), `Sessile_Oak_Three_Stages/Docs` (6.4), `ForestryGround/Previews` (4.5) and the contact sheets of the remaining pruning sets.
- Doubtful files: `Ground_Moss_Flat_01` (12.9 MB), `Tree_Variation_Additions/Textures` (5.8), unused textures and models of `Trees/Sitka_Pole_01`, `Sitka_Mature_01` and `Sitka_Seedling_01`, spare bent and cavity textures, `Species/ScenarioTwo`, test fixtures and the other scenes.
- Doubtful code: `ScenarioOneManager`'s three button colours (protected-stand code), unused public members of the older scenarios, and Editor tools with a menu item.

Three research lists (`Docs/Research/ScenarioOneAssets/*.csv`, `Docs/Research/WindthrowV1/StormAssetAudit.md`) still name removed folders. They are dated records outside this task's files, so they are unchanged.

## 2. Floor light and the live light grid

No code change was needed. Pass C already reads `regeneration.gridCellM` and `regeneration.cells[].light`. This pass checked it end to end against the Wave 1 server (`51d53d148`).

- **Every cell is equal.** Scenario 1 before thinning, after thinning and a year later, and the mixed stand: 256 of 256 cells in each hold the server's own number. At each cell centre the floor's brightness is 0.10 + 2.20 × √light, to within the 8-bit rounding of the floor grid (0.0043).
- **Thinning changes the matching places.** Felling 83, 88, 91, 93, 96, 101 and 104 in Rack 1 changes the light in 24 cells. The floor brightens in those 24 and nowhere else. The cell at (8.75, 28.75) goes from light 0.008 to 0.777, and its floor from ×0.29 to ×2.04.
- **Dark stays dark.** The darkest cell (light 0.0001) draws at ×0.12, before and after.
- **Missing data stays neutral.** A small relay between the server and the player removed or nulled `regeneration`, and removed or nulled every `light`. All four walks opened, the floor was the neutral ×1, and there was no exception.
- The floor brightness map and the Stand Map's Light Guide of the same stand show the same gap, rack and dark cells side by side.

This is a brightness curve for display. It is the engine's light index of the current canopy, not a measured light level.

## 3. First tablet opening, and the mixed stand's floor

**Cause of the freeze.** The first map drawn, on the tablet or in the corner, read the oak, beech and Sitka crown files, decoded their pictures, unpacked their models and compiled its shaders in a single frame.

**Change.** The files are now read and unpacked on worker threads while the walk loads, in waits that were already there. Textures and models are built in slices of about 100 ms behind the opening picture, and the first map picture is drawn before it lifts. Sitka starts during the wait for the server's first answers, because nearly every stand has it. A species that first appears later still loads when it is needed, as before.

Old and new players ran in turn on the same stand, five times each. The middle value is given first and the full range in brackets. The single runs are marked.

| Longest frame, 1280 × 720 | Before (C4) | Now |
|---|---:|---:|
| Oak/beech, first tablet open | 982 ms (952–1,044) | 231 ms (125–299) |
| Oak/beech, first tablet open, empty graphics cache (one run) | 989 ms | 155 ms |
| Oak/beech, Tab on the very first frame of the walk (one run) | 912 ms | 115 ms |
| Oak/beech, corner map first (one run) | 942 ms | 211 ms, when ordinary frames took 190 ms |
| Oak/beech, longest frame in the first minute of walking (one run) | 237 ms | 152 ms |
| Scenario 1, first tablet open | 298 ms (221–579) | 267 ms (139–284) |
| Scenario 1, first tablet open, empty graphics cache (four runs) | 385 ms (209–394) | 364 ms (302–370) |
| Scenario 1, longest frame in the first minute of walking (one run) | 108 ms | 110 ms |

An ordinary frame in these runs takes 60–80 ms, because the test display draws slowly and is not the owner's screen. So what is left on the first oak/beech open is about 0.1–0.2 s. **Scenario 1 is about the same as before.** Its first open still has one longer frame of roughly a quarter of a second, once per walk.

- **The work moved into loading, not into the walk.** From the opening picture to the first walk frame, the quietest runs took 2.5 s against 2.3 s in Scenario 1 and 4.7 s against 4.0–4.9 s in the oak/beech stand. Over the five pairs, the whole start (including starting the program) took a middle value of 6.5 s against 8.3 s in Scenario 1 and 10.2 s against 9.0 s in the oak/beech stand. Start times vary by several seconds on this computer, so only the first pair of figures says much: up to about 0.2 s longer in Scenario 1, and up to about a second longer with oak and beech.
- **Memory is not higher.** Peak main memory fell from 646–672 to 553–594 MB in the oak/beech stand and from 444–459 to 431–444 MB in Scenario 1, both measured after a map had been opened. A player who never opens a map now holds that memory too. Graphics memory is the same (about 2,060 and 1,800 MB).
- Another agent used this computer during many runs, so single timings vary.

**Floor colour.** The tablet drew needle litter in every rack. The Stand Map does that only where at least three quarters of a rack's trees are Sitka. Other racks have its moss, leaf and needle floor on an 8 m tile, and a plainer, greyer rack strip. The tablet now follows the same rule with the same texture (`MixedFloor.bytes`, 0.4 MB, copied unchanged from the 2D pack). The strip's colour is matched to a capture.

The map picture itself, sampled in the same places:

| Average colour (red/green/blue) | Stand Map | Tablet before | Tablet now |
|---|---|---|---|
| Rack 1 floor | 59 / 56 / 34 | 106 / 87 / 60 | 59 / 55 / 34 |
| Rack 2 floor | 34 / 33 / 17 | 56 / 46 / 31 | 34 / 32 / 17 |
| Rack strip | 57 / 56 / 44 | 61 / 51 / 39 | 59 / 58 / 45 |

The Scenario 1 tablet map is pixel for pixel the same as C4's.

On the held tablet every colour, in every stand, shows about 12 levels lighter than this. The walk's exposure setting acts on the tablet's glass. C4 already did that and the Scenario 1 look is approved, so it is unchanged.

## Recheck

1. Start the Wave 1 server, make a 40 × 40 m woodland with 2 racks, 30% oak, 30% beech, seed 20261, and walk Rack 1. Press Tab the moment the walk appears. The map should come up at once.
2. In the browser press Overhead (O) on the same stand. Compare the floor and the rack with the tablet.
3. In a Scenario 1 Replica, keep R1-71, 99 and 108 as Crop Trees and 122 as Habitat, fell 83, 88, 91, 93, 96, 101 and 104, approve and execute. Walk to (9.8, 22.6). North is bright, south is dark. On the Stand Map choose Regeneration, Overlays, Light Guide and compare.
4. `CCF_LOG_WALK_FRAMES=1` makes the player log every frame time as `CCF_WALK_FRAME`.
5. Edit tests `^Rack.*Tests\.`, play tests `^RackWalkPlayTests\.`. Five edit tests are new, all in `RackTabletLookTests`, so the expected count is 1,029. The edit run makes Unity rewrite one line of `Art/Stumps/Materials/OakBarkMossy.mat`, as it already did in Pass C. Restore that file before the play run or a build.

## Limits

- One Linux computer. No Windows build, no laptop and no Scenario 2 session was tried.
- The protected stands were checked by dependency lists and file hashes, not played.
- The rack strip's colour in mixed stands is matched to one capture. It is not the 2D material itself.
- A species without a 2D crown model is left out of the preparation, so it cannot stop the walk from opening. Opening a map with one still fails as it did before.
- `MixedFloor.bytes` is procedural project art from the 2D pack. Like the rest of that pack it has no public distribution licence (`PROVENANCE.md`).
- Proof: `~/ccf-scratch/overnight-hybrid-20261230/wave2/proof/index.md`.
