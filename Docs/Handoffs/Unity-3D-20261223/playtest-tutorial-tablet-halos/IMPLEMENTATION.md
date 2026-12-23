# Playtest fixes: tutorial guide, Field Tablet map and floor rings in the 3D rack walk

Base: `61cd39a280e4ef98dbb8a49d097f72b98a77dd41`. Branch: `feat/unity-3d-playtest-tutorial-tablet-halos-20261223`. Pushed to `origin` only. Not merged to `main` or `integration/2d-sim`, no pull request, no Windows package.

Executed by Claude Opus 5.5 (high) as Primary Builder. Unity stays a display and marking client: every forestry decision (candidates, rivals and their ranks, progress, approval) still comes from the engine through bridge contract 2. No scene, prefab, package, project setting or bridge route changed.

## What changed

### Slice 1: tutorial (`daeb4744d`, fixed in `40cb46188` and `c4cc63c5c`)

- **The soft-lock.** The 3D guide used the objective's counts. Those counts are net per walk, so on a returning walk the guide could keep asking for marks while the Woodland Map waited, or say "done" while the map still refused. The guide now mirrors the 2D `rackHalfDrafted` check (`checks.js` `halfFigures`, replicate mode) in `RackHalf`:
  - four new Crop Trees in the untouched half (z < rack middle), each with a new Pending Fell taken from the engine's `rivalsOf`;
  - every older Crop Tree still has a rival;
  - four first-half Crop Trees;
  - `MA-A-0122` still a Habitat Tree;
  - plan not approved;
  - every marked Crop Tree living.

  The guide names what is missing: an unpaired Crop Tree, a mark in the wrong half, a fell that frees no tree, or a cleared Habitat Tree.
- **Returning walks.** A returning walk in the same step keeps the first walk's starting marks: one PlayerPrefs record of tree IDs, keyed by session, area and objective. This matches the map's baseline.
- **Rival re-reads.** A new Crop Tree's ranked rivals are read again through the existing rack-snapshot route. They are kept only while the fence still matches.
- **Second-half Habitat Tree.** Asked for once, never required (2D does not require it either).
- **Tablet sequence.**
  - A: "Press [T] to open your Field Tablet".
  - B: "Check your marks on the tablet".
  - C: "Return to the Woodland Map".

  Using the map (zoom, pan, point) or 2.5 s with it raised counts as checking. Opening the tablet early skips nothing.
- **M and Esc.** `M` toggles "[M] Show me more" (the existing Crop tree tips note) without touching the cursor. Tab still frees the cursor. Esc closes an open note or inspection first; the next Esc pauses.
- **Wording.** Every player-facing "Management" in the walk now reads "Woodland Map". Code keeps `Management` for the server it talks to.
- **Fix found in the player run (`40cb46188`).** The stand is planted before the walk is Ready. The old choice of rule asked `CanMark` at planting, which is always false then, so the second-half rule never switched on in a real player. `RackStand.TracksHalf` now uses only what is known at planting. `HalfMode` still asks `CanMark` every frame.
- **Fix found in the player run (`c4cc63c5c`).** The three second-half checks are whole phrases and overlapped on one row. They now stack when the guide has a section.

### Slice 2: Field Tablet (`def127463`)

- **Map contents.** The tablet draws:
  - crowns at their real size and species shape;
  - rack edges;
  - Crop, Habitat and pending-removal markers;
  - the engine's ranked rivals of each Crop Tree;
  - the player with a facing arrow and view cone;
  - the active section outline.

  Markers use the same ring patterns as the forest floor.
- **Cursor free (the default on raise):**
  - the wheel zooms about the pointer;
  - a drag, or WASD/arrow keys, pans;
  - pointing at a crown shows species, tree number, DBH, mark and rival rank, and a click keeps it.

  Zoom is clamped to 1 to 8 times and pan to the racks. Tab locks the cursor so WASD walks; Tab again frees it. G, B and R still work. New Input System only.
- **Hand anchors.** The can hangs from an empty pivot `SprayHandAnchor` and the tablet from `TabletHandAnchor`, both children of the main camera. No hand model is added.
  - The anchor carries the pose. The model sits at identity local position and rotation under it and keeps its own model scale.
  - `SprayHandAnchor` axes: origin at the can's model origin, with the nozzle at (0, 0.13, 0.043) m. +Y runs up the can, +Z is the way the spray hole faces, and +X is the can's right. Scale 1, in metres.
  - `TabletHandAnchor` axes: origin at the centre of the case. +X runs along the long edge, to the player's right when held straight; +Y runs along the short edge, towards the top; +Z points out of the back, away from the player (the glass faces -Z). Scale is uniform: at 1 the case is its delivered 0.27 m x 0.185 m, and the anchor's scale fits it to the chosen hold. The upright hold turns the anchor a quarter turn about +Z.
  - Full notes are in `RackCanister.cs` and `RackTabletBody.cs`.

### Slice 3: rings, minimap, loading art (`b8e367ad5`, fixed in `c4cc63c5c`)

- **Floor rings.** One mesh of flat quads that follows the ground. Each kind has its own colour and its own pattern:

  | Ring kind | Colour | Pattern |
  |---|---|---|
  | Crop Tree | blue | double ring |
  | Crop Candidate | 2D amber | dashes |
  | Habitat Tree | white | ring with dots |
  | Habitat Candidate | 2D green | dots |
  | Competitor | 2D competitor scale by `rivalsOf` rank: `#d94848` (rank 1), `#e66c37`, `#f09336`, `#f2b84b`, `#eed268` (rank 5) | solid ring with four ticks |
  | Tree marked to fell | — | short dashes with ticks |

  An unmarked tree gets a ring only as the engine's candidate for the step, or as a ranked rival of the Crop Tree in view.
- **Fix found in the player run (`c4cc63c5c`), linear colour space.** The ring mesh wrote sRGB tints straight into vertex colours. The project renders in linear space, so red showed as tan and blue as pale blue. The old LineRenderer rings were converted by Unity; the mesh now converts them itself (`RackStand.VertexColour`).
- **Fix found in the player run (`c4cc63c5c`), all five ranks.** Only three unmarked trees were ever ringed. Rival steps now ring all five ranked competitors; other steps still suggest three.
- **Active-section outline.** The Field Frame minimap and the tablet outline the section the guide is asking about (the second half of Rack 1, north up) in dashed gold. Nothing is drawn when no section is active.
- **Loading and title art.** Now the refined painting `ccf-intro-page-0-title-2560x1440.webp` from `integration/2d-sim` (`60f62032`; last changed in `fe40e8f3e`).
  - Decoded losslessly to the source PNG, then lettered by `Tools/Build/S1B/compose_opening.sh`. Both files keep their GUIDs (title `8dee801396634ef2b0233b1ade2d01ac`, source `0c293b7c9049b4368ab0272bc845dfae`).
  - The art register `Docs/Handoffs/Unity-Visual-Overhaul-20261216/PROVENANCE-AND-LICENCES.md` now lists the new hashes and keeps the old ones as history.

| File | SHA-256 |
|---|---|
| WebP original | `fb6d605f2a3394b0733d525a878efce0760df082e48837d168b8c0be7a016118` |
| `Splash/Source/CcfOpeningLandscape.png` (identical pixels) | `002b479a360a46567df8705b3cd2fc7344c943113fcb2ec30111ac6928224ec1` |
| `Splash/Resources/CcfOpeningTitle.png` | `bce354655567ef454ece98fb36afb684caaa2cbd69fbedb3e185f465f7dec7d8` |

ImageMagick 7.1.2-36 reproduced the previous title (`25b82da8…b61df3`) byte for byte from the previous source before the new one was lettered, so the tooling is the same.

**Footprint:**
- Title: 4,653,915 → 6,540,608 bytes.
- Source: 4,618,469 → 6,519,869 bytes.
- Net: +3.79 MB.

Only the title is packed into the Player.

## Decisions recorded

1. "Show me more" is the existing Crop tree tips note. No new panel.
2. The habitat rule is `MA-A-0122` only, exactly as 2D. An earlier draft also followed first-half Habitat Trees from the start marks; 2D does not, so that was removed.
3. Rivals are re-read through the existing rack-snapshot route. No new bridge route.
4. Rings use the exact 2D competitor colours by rank only. The snapshot carries ranks, not crowding figures, so no crowding value is shown. An unranked pending fell is orange (255, 122, 26).
5. The tablet map opens with the cursor free. Tab switches to walking.
6. Ring alpha:
   - 0.92 for suggestions before any mark;
   - 0.8 once marking has begun;
   - 0.6 for existing marks, so a mark reads quieter than a suggestion.

## Assumptions and known limits

- 2D marks made between the start of the walk-mark step and the first 3D walk are not in the 3D baseline: the 3D walk can only record the marks it sees at its own start. The 2D page keeps its own baseline, so the Woodland Map is still right; only the 3D guide could count such a mark as old.
- The 2D page's own text still says "Return to Management" (2D was out of scope).
- **Observation, not changed.** A 3D walk opened while the Woodland Map is already at draft review gets `tutorialStage=replicate` but no objective targets. The 3D guide then falls back to its own counts and asks for "another Crop Tree". This is the same in the base build. The map itself is not blocked.

## Deliberate changes to base tests

1. `RackHudTests.LiveGuideRewindsWithTheNetConfirmedProgress` now expects the Tablet step after the marks, not Review (the new A/B/C sequence).
2. `RackHudTests.CandidateColoursRemainDistinctAsProgressDimsThem` now checks `RackStand.RingTint` (the 2D amber and green) instead of the removed `RingColour`.

## Verification

All of it ran locally: Unity 6000.6.0f1 on Fedora, Linux Player under a nested virtual display (Vulkan, Intel UHD 630).

### EditMode

| Run | Commit | Result | New compiler warnings |
|---|---|---|---|
| Baseline | `61cd39a28` | 150/150 | — (272 unique) |
| After slice 3 | `b8e367ad5` | 178/178 | 0 |
| After test strengthening | `246811b97` | 178/178 | 0 |
| After the planting fix | `40cb46188` | 180/180 | 0 |
| Final code | `c4cc63c5c` | **182/182** | **0** (same 272) |

30 new test methods (32 cases) are spread over `RackHalfTests` (15), `RackRingTests` (7), `RackTabletTests` (6) and `RackSessionTests` (2).

### Each new test fails when its rule breaks

Each rule was broken on its own (one mutant per rule), the suite was run, and the file was restored. All 30 tests failed under their mutant:

| Mutant | Rule broken | Test that failed |
|---|---|---|
| M1 | four new Crop Trees needed | FourNewReleasedCropTreesInTheSecondHalfPass |
| M2 | a rival must be a ranked one | ObjectiveCountsAloneNeverMakeTheHalfComplete |
| M3 | only the second half counts | ACropTreeInTheWrongHalfDoesNotCount |
| M4 | guide names the unpaired tree | TheGuideNamesTheCropTreeThatStillLacksARival |
| M5 | old marks are not new | MarksFromBeforeTheWalkDoNotCountAsNew |
| M6 | older Crop Trees keep a rival | ClearingAnOldRivalOrTheHabitatTreeIsShownAndRepaired |
| M7 | habitat rule is MA-A-0122 only | OnlyTheWoodlandMapsHabitatTreeCounts |
| M8 | half Habitat Tree never traps | TheSecondHalfHabitatTreeIsAskedForButNeverTrapsThePlayer |
| M9 | a dead Crop Tree blocks | ADeadCropTreeBlocksTheHalf (after strengthening) |
| M10 | tablet order A, B, C | TabletOrderIsOpenThenInspectThenReturn |
| M11 | no objective, no targets | FreeMarkingWithoutAnObjectiveHasNoTargets |
| M12 | Esc closes the note first | MTogglesTheNoteAndEscClosesItBeforePausing |
| M13 | "Woodland Map" wording | GuideTextSaysWoodlandMapNeverManagement, NoWalkStringSaysManagement |
| M14 | returning walk keeps first start | AReturningWalkKeepsTheStepsFirstStartingMarks (after strengthening) |
| M15, M16 | rivals re-read on the same fence only | ANewCropTreeRereadsItsRankedRivals (both cases) |
| M17 | zoom clamp | ZoomStaysBetweenTheWholeMapAndEightTimes |
| M18 | zoom about the pointer | ZoomKeepsThePointUnderThePointer |
| M19 | pan clamp | PanningNeverLeavesTheRacks |
| M20 | Tab walk resets on lower | TabLocksTheCursorToWalkAndLoweringFreesItAgain |
| M21, M22 | anchor names and parenting | TheCanHangsFromSprayHandAnchor, TheTabletHangsFromTabletHandAnchor |
| M23 to M27 | ring patterns, 2D colour scale, which trees ring, flat on floor, section outline | the five original RackRingTests |
| M28 | half rule chosen at planting (old `CanMark`) | TheSecondHalfRuleIsChosenWhileTheStandIsPlanted (replicate case) |
| M29, M30 | linear vertex colours; five rival rings | RingColoursAreConvertedForALinearColourSpace, ARivalStepRingsAllFiveRankedCompetitors |

Two tests passed their first mutant and were strengthened (`246811b97`):
- the returning-walk test only covered Encode/Decode; it now goes through PlayerPrefs;
- the dead-Crop-Tree test could be blocked by a too-short first half; it now keeps four living first-half Crop Trees.

### Soft-lock proof

1. **Harness.** The real 2D page and engine from `integration/2d-sim` `60f62032` (own local server, own Chromium over CDP), with `RackHalf.cs` compiled into a C# harness. Over three walks the guide and the Woodland Map agreed at every checkpoint, including a returning walk where the objective's net progress was false but the rule passed.
2. **Linux Player, L04 `c4cc63c5c`, at both 1920x1080 and 1280x720:**
   1. Walk 1 recorded the step's baseline.
   2. A bridge walk added four second-half Crop Trees, paired three, and marked a Habitat Tree. The Woodland Map stayed at walk-mark: "3 of 4 Add a rival for R1-21".
   3. In walk 2 the player aimed at Tree 21's rank-1 rival (Tree 26), pressed X and clicked. "Marked to Fell recorded in the draft."
   4. The guide went straight to A, then T showed B, then C. That walk's own net progress was one Fell, so the old count-based guide could never have passed.
   5. Esc → Return to Woodland Map. The 2D page advanced to **draft-review**.

### Build and Player

- **Builds.** Linux Players from `Tools/Build/S1B/build_linux.py` on a clean detached checkout:

  | Build | Commit | Exit | C# errors | Warning files |
  |---|---|---|---|---|
  | L01 (base) | `61cd39a` | 0 | 0 | 52 |
  | L02 | `246811b` | 0 | 0 | 52 |
  | L03 | `40cb461` | 0 | 0 | 52 |
  | L04 | `c4cc63c` | 0 | 0 | 52 |

  The warning files are the same set as base in every build.
- **Player.log.** 0 exceptions in all 15 runs (base, L02, L03, L04).
- **Base crash.** One early base rig check crashed (SIGSEGV in GPUResidentDrawer on the loading screen) while a Unity build was running at the same time. A later base run with nothing else running did not crash.

### Frame times

The same start position in each build, 20 s each, counted from the window's presented frames. The nested virtual display is slow, so the absolute figures say nothing about a real desktop; only base against head counts.

| Resolution | Tablet | Base L01 mean / p95 ms | Head L04 mean / p95 ms |
|---|---|---|---|
| 1920x1080 | lowered | 174.8 / 177.5 | 172.9 / 176.1 |
| 1920x1080 | raised | 163.9 / 167.4 | 163.5 / 167.5 |
| 1280x720 | lowered | 127.8 / 130.6 | 128.1 / 131.5 |
| 1280x720 | raised | 120.8 / 124.4 | 122.5 / 126.3 |

The player's own `CCF_WALK_FRAME` log (lowered only) agrees within 0.3 ms.

### Screenshots (inspected)

Full size: `~/ccf-scratch/playtest-fixes-20261223/evidence/final/`. Small JPEG copies: `/tmp/ccf-3d-playtest-fixes-verify/final-jpg/`.

- M note: `1920-M-note-open`, `1920-M-note-closed`, `1280-M-note-open`, `1280-M-note-closed`.
- Tablet prompts: `1920-tablet-prompt-A/B/C`, `1280-tablet-prompt-A/B/C`.
- Tablet map: `1920-tablet-zoom-out`, `1920-tablet-zoom-in`, `1920-tablet-hover`, and the 1280 versions.
- Rings: `1920-rings-rival-red-gradient`, `1280-rings-rival-red-gradient`, `1920-rings-crop-and-fell`, `1920-rings-candidates`.
- Minimap outline: `1920-first-minimap-outline`, `1280-rings-candidates-minimap-outline`.
- Loading: `1920-loading`, `1280-loading`.
- Before the player-run fixes: `before-fix-L02-half-rule-off`, `before-fix-L03-checks-overlap`, `before-fix-L03-rings-washed-out`.

## How to check it in Unity

1. Open a rack walk from the Woodland Map at the "walk Rack 1 in 3D" step.
2. Press `M`: the note opens and closes and the cursor stays locked. Esc closes an open note before pausing.
3. The minimap outlines the second half of Rack 1 in dashed gold, and the guide lists three stacked checks.
4. Walk into the second half:
   - amber dashed rings mark the map's Crop Candidates;
   - after marking a Crop Tree, its five ranked rivals ring red through orange to yellow.
5. Press T. Over the map:
   - the wheel zooms (1 to 8 times);
   - a drag or WASD pans;
   - pointing at a crown shows its details;
   - Tab lets WASD walk.
6. Finish the half rule. The guide then shows A, T shows B, and after 2.5 s or any map use C. Return to the Woodland Map; it moves on to the draft review.

## Not met or not verified

- No Windows build or Windows run (not authorised).
- Frame times come from a nested virtual display, not the owner's desktop.
- A drag pan was not driven in the Player (the driver has no drag). Wheel zoom, key pan, hover and the Tab walk toggle were driven; the drag is covered by code review only.
