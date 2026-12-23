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
- **Returning walks.** A returning walk in the same step keeps the first walk's starting marks: one PlayerPrefs record of tree IDs, keyed by session, area and objective. This matches the map's baseline only when nothing was marked on the Woodland Map between the start of the step and the first 3D walk (see N-1 under known limits).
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
  | Competitor | red scale by `rivalsOf` rank (round 2, below): `#c81028` (rank 1), `#e23a46`, `#f0626a`, `#f88a90`, `#ffb4ba` (rank 5) | solid ring with four ticks |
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

### Round 2: tablet map, rival colours, drag (`011ce3091` to `3300365a2`)

After the coordinator's check of `c3f2762db`:

- **Rival colours (`011ce3091`, `54f291d01`).** Weak rivals rang yellow, too close to the amber Crop Candidates. Rank still means strength, now on one red hue, on the floor and on the tablet map:

  | Rank | RGB | Hue, saturation |
  |---|---|---|
  | 1 (strongest) | 200, 16, 40 | 352°, 0.92 |
  | 2 | 226, 58, 70 | 356°, 0.74 |
  | 3 | 240, 98, 106 | 357°, 0.59 |
  | 4 | 248, 138, 144 | 357°, 0.44 |
  | 5 (weakest) | 255, 180, 186 | 355°, 0.29 |

  Neighbouring steps are 55 to 60 apart in RGB, and saturation falls with rank. The nearest hue to the amber candidates (41°) is 49° away, and to the orange Fell paint (25°) 33° away. **This intentionally differs in hue from the 2D map**, whose `COMPETITOR_COLOURS` run red through orange to yellow. An unranked pending fell stays orange (255, 122, 26). The guide now says "deep red for the strongest through to light coral for the weakest" and "the deepest red is the strongest".
- **The stand map is the tablet's main content (`60214d397`, `1ea90d25a`, `3c209816d`, `e0e9f911b`, `3300365a2`).**
  - Larger in every hold, and never past the guide card. `TabletDock` (viewport fractions):

    | Hold | Compact right / height | Expanded right / height |
    |---|---|---|
    | Upright (portrait) | 0.36 / 0.78 | 0.42 / 0.86 |
    | Straight, Towards, Away | 0.47 / 0.78 | 0.74 / 0.86 |

    The right edge is also capped at the guide card's left edge minus 0.015 of the window: `RackWalkHud` passes the card's position each frame. Compact still keeps the aim in the middle of the view clear. Expanded sideways may cover it; the reticle is hidden while the tablet is up, as before.
  - Page layout:
    - header: tabs and READ ONLY;
    - one slim row of small controls above the map: coverage and zoom, Wider view or This rack, −, +, N↑;
    - the map;
    - a tree strip beneath (name, species, mark, DBH, rival rank, Return to aim);
    - the draft counts on one line, which moves into the header when the tablet is held sideways.

    Nothing floats over the crowns. The help text that used to sit on the page is already on the tablet bar, which moved to the bottom left of the window.
  - Map share of the page, from the player's own `CCF_TABLET_LAYOUT` log, in all eight hold and size pairs at both resolutions: **0.66 to 0.67 upright, 0.61 to 0.63 sideways**. The base share was not logged.
  - **First raise.** The map opens on the rack the player is in (`TabletScope.Rack`), filling the map across the rack's narrow side and centred on the player, up to four times the whole-rack zoom (×1.8 upright, ×4 sideways). "Wider view" is one click to all racks, or to the neighbouring rack when not every rack is known, and the same button returns. − at the widest rack zoom also steps out. Turning between upright and sideways reframes for the new shape.
  - **Drawing.** Crowns are drawn after the 2.5D overhead: three tiers of darker olive greens lit from the upper left, a dark rim so touching crowns stay separate, a little tone and turn per tree from its id, small crowns first and earth-coloured ground between. Markers are larger (rings 11 to 26 panel units, paint symbols on a dark chip 6.5 to 12). The player is a gold arrow on a dark disc with a soft view cone. The ranked rivals of the focus Crop Tree carry numbered badges in their rank colour. The focus tree is the one pointed at or picked, otherwise the nearest Crop Tree in this rack. The map redraws only when something on it changes.
  - **Drag.** `MapGesture`: a press that moves more than 6 panel units becomes a drag. The drag carries the map by the full pointer movement, including the first 6 units, so the point pressed stays under the pointer, and it never picks a tree. A press released without a drag picks. The hovered tree is held while dragging.

## Decisions recorded

1. "Show me more" is the existing Crop tree tips note. No new panel.
2. The habitat rule is `MA-A-0122` only, exactly as 2D. An earlier draft also followed first-half Habitat Trees from the start marks; 2D does not, so that was removed.
3. Rivals are re-read through the existing rack-snapshot route. No new bridge route.
4. Rings show the engine's rank only, now on the round-2 red scale (deep red to light coral), deliberately not the 2D hue scale. The snapshot carries ranks, not crowding figures, so no crowding value is shown. An unranked pending fell is orange (255, 122, 26).
5. The tablet map opens with the cursor free. Tab switches to walking.
6. The tablet opens on the occupied rack, cover-fitted around the player, rather than on two racks. The two-rack and plantation views are one click away.
7. Tablet map details go in a strip beneath the map, not a side card, and controls sit in a row above it, so nothing covers crowns.
8. Ring alpha:
   - 0.92 for suggestions before any mark;
   - 0.8 once marking has begun;
   - 0.6 for existing marks, so a mark reads quieter than a suggestion.

## Assumptions and known limits

- **N-1 (independent review), not fixed.** Marks made on the Woodland Map between the start of the walk-mark step and the first 3D walk are not counted as new in 3D. The 3D start is recorded at the step's first walk, and the map's start when the step begins.
  - The review reproduced it: one Crop Tree and its rival marked on the 2D page showed "1 of 4" there and "0/4" in 3D.
  - The player is over-asked, never trapped: the map accepts the work and advances on return.
  - A full fix needs the step's starting marks from the 2D side, which is a bridge change.
- The 2D page's own text still says "Return to Management" (2D was out of scope).
- The tablet map shows marks and ranked rivals, but not the Woodland Map's Crop or Habitat Candidates: `RackMapSummary` carries no candidate field, and adding one would change the bridge contract. The floor rings still show the candidates.
- Pan is clamped by the rack bounds at the current zoom, as at base. When the map is wider than the rack (for example sideways at ×4), up to a few metres of dark margin can show beside the rack.
- **N-2 (independent review), fixed in the repair round.** A 3D walk opened after the second-half step has passed gets `tutorialStage=replicate` but no objective. It used to fall back to one Crop, one Habitat and two Competitors under "FINISH RACK 1 · Choose another Crop Tree". It now shows the free-marking guide, with no targets and no section outline (`RackStand.GuideTargets`).
- **N-3 (independent review), not fixed.** If a rival re-read misses because the fence moved, it is retried only after the next mark (`RackSession.cs`). Until then the guide says the Woodland Map is still ranking. Found by reading, not seen in play.
- **N-4 (independent review), not fixed.** `M` always opens the Crop Tree note, even when the guide is about rivals or Habitat Trees. Pressed while the tablet is raised, it changes the note unseen, and the note is open when the tablet is lowered.

## Repair round (independent review of `94f74aed7`)

- **B-1, fixed.** The top bar said "Draft ready · Esc → Return to Woodland Map" as soon as the marks were done. That offered "tablet or return" while the card said "Press [T] to open your Field Tablet", during prompt B, and in the second half while the card still asked for a Habitat Tree.
  - The bar now follows the guide's step (`RackWalkHud.ObjectiveLine`):

    | Step | Bar |
    |---|---|
    | HalfHabitat | "Draft ready · Keep a Habitat Tree in this half too" |
    | Tablet | "Draft ready · Press T to open your Field Tablet" |
    | TabletInspect | "Draft ready · Check your marks on the tablet" |
    | Review | "Draft ready · Esc → Return to Woodland Map" |
    | Free marking | "Mark trees · Draft only" |

    Unfinished steps keep "Finish the second half" or "Mark trees".
  - Other walk text was searched for any invitation to return before Review: the cards, hints, notices, the minimal-sight HUD, the raised-tablet text, the `R` HUD modes and the collapsed guide. Only the permanent key legends mention Esc ("Esc Return to Woodland Map" in the controls, the minimal-sight keys and the pause menu), and they stay, so the player can always leave. The look-only welcome card ("Press Esc and choose Return to Woodland Map when you're ready") only appears on look-only walks, which have no marking sequence.
- **N-2, fixed** (see known limits).
- **Reproduced first.** The new tests `TheTopBarOffersTheReturnOnlyAfterTheTabletCheck` (opening and second-half walks) and `AWalkAfterTheStepHasPassedIsFreeMarking` failed on the old behaviour (commit `6d77ba868`, 190/193):
  - the bar at HalfHabitat read "Draft ready · Esc → Return to Woodland Map";
  - a replicate walk without an objective got targets: "Expected null but was RackCounts".

  They pass after the fix (`ce2c56867`, 193/193, 0 new compiler warnings).
- **Each new rule has a failing mutant.** Each line was broken in the built code, the suite was run, and the file was restored. Runs F and G each carried two mutants in different files:
  - the bar test reads only `ObjectiveLine`;
  - the free-walk test reads `GuideTargets` and checks only the bar at the Free step.

  So each failure below belongs to one mutant. No other test failed.

  | Mutant | Rule broken | Failed |
  |---|---|---|
  | R1 (run F) | Tablet step offers "Esc → Return to Woodland Map" | `TheTopBarOffersTheReturnOnlyAfterTheTabletCheck` (both cases) |
  | R2 (run G) | Review loses the return offer | `TheTopBarOffersTheReturnOnlyAfterTheTabletCheck` (both cases) |
  | R3 (run H) | HalfHabitat offers the return | `TheTopBarOffersTheReturnOnlyAfterTheTabletCheck` (both cases) |
  | N1 (run F) | the old (1, 1, 2) fallback for every walk without an objective | `AWalkAfterTheStepHasPassedIsFreeMarking` |
  | N2 (run G) | no fallback, even for a pocket walk | `AWalkAfterTheStepHasPassedIsFreeMarking` |

- **Build L10** (`ce2c568`, clean detached checkout): exit 0, 0 C# errors, 52 warning files, none new against base L01.
- **Linux Player, L10, 0 exceptions and 0 fatal in all 9 runs.** For each sequence below, the step's first walk recorded the half baseline (`w1920r`, `w1280r`, `w1920s`). The next walk reused that configuration, and the controller left Tree 21 without a rival and no Habitat Tree in the second half.
  1. Prompt B "Give Rack 1 · Tree 21 room to grow", with the bar "Finish the second half · Draft only".
  2. X on Tree 26 (rank 1). The half passed. The card and bar both read "Keep a Habitat Tree in this half too", with no return offer.
  3. H on Tree 36 (the only free Habitat Candidate, reached via a waypoint). Each step's bar agreed with its card:
     - A: "Press T to open your Field Tablet";
     - T, then B: "Check your marks on the tablet";
     - C: "Esc → Return to Woodland Map", with the tablet raised and lowered.
  4. Esc → Return to Woodland Map. The real 2D page advanced to **draft-review**.
  5. **N-2.** One more walk with the same configuration. The guide showed FREE MARKING, "Mark as you choose", Crop 0 / Habitat 0 / Fell 0. There was no second-half outline on the minimap, and the bar read "Mark trees · Draft only". The 2D page stayed at draft-review.

  The first 1920 sequence (`c1920`, controller cJ) passed B but captured it too late: by the screenshot the tablet had been raised 4.5 s and showed C. The 1280 run (`c1280`) used a shorter wait and captured B. A second 1920 sequence (`c1920s`, fresh controller cL) then captured the full A, B and C set. The shots listed below come from `c1920s` and `c1280`.
- **Screenshots (repair round, inspected).** In `evidence/final/`, at 1920 and at 1280:
  - `{1920,1280}-repair-half-rival-bar`, `-half-habitat-bar`, `-half-habitat-target-in-reach`;
  - `-repair-prompt-A`, `-prompt-B-tablet`, `-prompt-C-tablet`, `-prompt-C`, `-return-menu`;
  - `-repair-later-walk-free-marking`, `-later-walk-free-marking-tablet`.

  Ten older shots showed the old bar or are replaced by these. They are kept, not deleted, in `evidence/final-repair1-superseded/` (and their JPEGs in `final-jpg-repair1-superseded/`):
  - `-prompt-A-after-mark` (Tablet step under the old "Esc → Return" bar);
  - `-tablet-prompt-B-straight` and `-upright` (B under the old "Finish the second half" bar);
  - `-tablet-prompt-C` and `-return-menu`.

  The round-2 tablet, drag and first-raise shots were taken during HalfCrop, whose bar did not change, so they stay current.

## Deliberate changes to base tests

1. `RackHudTests.LiveGuideRewindsWithTheNetConfirmedProgress` now expects the Tablet step after the marks, not Review (the new A/B/C sequence).
2. `RackHudTests.CandidateColoursRemainDistinctAsProgressDimsThem` now checks `RackStand.RingTint` (the 2D amber and green) instead of the removed `RingColour`.
3. Round 2: `RackHudTests.BothSizesLeaveTheAimAndWoodlandClearForEveryHold` became `CompactLeavesTheAimClearAndExpandedIsMuchLargerForEveryHold`. Its old limits (expanded right ≤ 0.45, height < 0.71) are what kept the map small. It now checks:
   - compact right ≤ 0.47 (the aim stays clear) and height ≥ 0.75;
   - expanded right ≤ 0.75 and height ≤ 0.9 (room for the tablet bar);
   - expanded is at least 1.1 times compact in both directions;
   - the same tilt in both sizes.

   The guide-card limit has its own new test.

## Verification

All of it ran locally: Unity 6000.6.0f1 on Fedora, Linux Player under a nested virtual display (Vulkan, Intel UHD 630).

### EditMode

| Run | Commit | Result | New compiler warnings |
|---|---|---|---|
| Baseline | `61cd39a28` | 150/150 | — (272 unique) |
| After slice 3 | `b8e367ad5` | 178/178 | 0 |
| After test strengthening | `246811b97` | 178/178 | 0 |
| After the planting fix | `40cb46188` | 180/180 | 0 |
| Round 1 final code | `c4cc63c5c` | 182/182 | 0 (same 272) |
| Round 2 palette and tablet | `60214d397` | 189/189 | 0 |
| Round 2 opening frame | `1ea90d25a` | 190/190 | 0 |
| Round 2 final code | `3300365a2` | **190/190** | **0** (266 unique, all in the base set) |
| Round 2 handoff commits (documents only, `0f17a876b` and after) | `0f17a876b` | 190/190 | — (nothing to recompile) |
| Repair: tests before the fix | `6d77ba868` | 190/193 (the 3 new cases fail, as intended) | 0 |
| **Repair final code** | `ce2c56867` | **193/193** | **0** |

Round 1 added 30 new test methods (32 cases) across `RackHalfTests` (15), `RackRingTests` (7), `RackTabletTests` (6) and `RackSessionTests` (2). Round 2 replaced the 2D-scale rival test with `RivalRingsRunFromDeepRedToLightCoralByRank`, and added seven methods (nine cases) to `RackHudTests`:
- `TheTabletStopsShortOfTheGuideCard`;
- `TheMapOpensOnTheOccupiedRackWithTheWiderViewOneStepAway`;
- `TheOpeningFrameFillsTheMapWithTheRackAroundThePlayer`;
- `ASmallMovePicksButADragOnlyPans`;
- `ADraggedMapFollowsThePointerUntilItReachesTheEdge`;
- `MarkersStayReadableButNeverSwampACrown` (3 cases);
- the rewritten dock test above.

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

Round 2 mutants (`mutate2.py`, two runs, D and E; every targeted test failed, and no other test did):

| Mutant | Rule broken | Test that failed |
|---|---|---|
| P1 | rank 5 turned yellow (255, 214, 90) | RivalRingsRunFromDeepRedToLightCoralByRank |
| P2 | ranks 4 and 5 swapped | RivalRingsRunFromDeepRedToLightCoralByRank |
| L1 | no linear conversion (now checked on rank 3) | RingColoursAreConvertedForALinearColourSpace |
| F1 | opening scope is the two-rack view | TheMapOpensOnTheOccupiedRackWithTheWiderViewOneStepAway |
| F2 | the wider view never returns to the rack | TheMapOpensOnTheOccupiedRackWithTheWiderViewOneStepAway |
| G1 | a drag also picks | ASmallMovePicksButADragOnlyPans |
| G2 | the drag drops its first 6 units | ASmallMovePicksButADragOnlyPans |
| D1 | the drag moves the map against the pointer | ADraggedMapFollowsThePointerUntilItReachesTheEdge |
| K1 | the guide-card limit ignored | TheTabletStopsShortOfTheGuideCard |
| K2 | compact sideways covers the aim (0.55) | CompactLeavesTheAimClearAndExpandedIsMuchLargerForEveryHold |
| O1 | opening frame is the whole rack | TheOpeningFrameFillsTheMapWithTheRackAroundThePlayer |
| O2 | opening frame not clamped to the rack | TheOpeningFrameFillsTheMapWithTheRackAroundThePlayer |
| S1 | rings may shrink to 4 units | MarkersStayReadableButNeverSwampACrown(2.0f) |

Two round-1 tests passed their first mutant and were strengthened (`246811b97`):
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

Round 2 in the Linux Player (L09 `3300365a2`), at 1920x1080 and 1280x720:

1. The step's first walk recorded the baseline in the player's PlayerPrefs, then closed.
2. The controller's bridge walk left Tree 21 without a rival. The Woodland Map said "3 of 4 Add a rival for R1-21".
3. In the next walk, which used the same player configuration, the guide showed prompt B: "Give Rack 1 · Tree 21 room to grow", with the new red-to-coral wording. It was readable beside the raised tablet, both upright and straight on.
4. The player lowered the tablet, walked via a clear waypoint, aimed at Tree 26 (rank 1), pressed X and clicked.
5. A, then T for B and C. Esc → Return to Woodland Map. The 2D page advanced to **draft-review** at both resolutions.

### Drag-pan in the Player (round 2)

Driven with real XTest button press, pointer moves and release (`play/x.py` `down`/`up`, through ctypes libXtst on the nested Xwayland) on the upright tablet at ×3.5:

- **Follows the pointer.** The pointer moved (+60, +70) px at 1920 and (+40, +47) px at 1280. A pixel search between the before and held screenshots finds the map moved by exactly (+60, +70) and (+40, +47).
- **Clamp.** A long drag stops with the rack's west edge in view and goes no further.
- **No pick.** After each release the strip still says "ON THE MAP" (hover) with no "Return to aim", so nothing was picked. A plain click afterwards gives "MAP PICK".
- **Tabs and views.** Work Plan and Inspect were clicked and both pages showed. Wider view showed all racks, and This rack came back.

### Build and Player

- **Builds.** Linux Players from `Tools/Build/S1B/build_linux.py` on a clean detached checkout:

  | Build | Commit | Exit | C# errors | Warning files |
  |---|---|---|---|---|
  | L01 (base) | `61cd39a` | 0 | 0 | 52 |
  | L02 | `246811b` | 0 | 0 | 52 |
  | L03 | `40cb461` | 0 | 0 | 52 |
  | L04 | `c4cc63c` | 0 | 0 | 52 |
  | L05 to L08 (round 2 iterations) | `60214d3` to `e0e9f91` | 0 | 0 | — |
  | L09 (round 2 final code) | `3300365` | 0 | 0 | 47 |
  | **L10 (repair final code)** | `ce2c568` | **0** | **0** | 52 (none new) |

  The warning files are the same set as base in every round-1 build. L09's 47 warning files are all in the base list, and none are new. The five fewer are editor-only setup scripts whose warnings did not appear in this build log.
- **Player.log.** 0 exceptions in all 15 runs (base, L02, L03, L04).
- **Base crash.** One early base rig check crashed (SIGSEGV in GPUResidentDrawer on the loading screen) while a Unity build was running at the same time. A later base run with nothing else running did not crash.
- **Round 2 Player.log.** 0 exceptions in all 10 L09 and base runs that completed (the first walks, the tablet runs, the second-half runs and the frame-time runs at both sizes) and in the 3 iteration runs on L05 to L07. Two other 1280 attempts are kept and explained in `evidence/final/player-logs.txt`:
  - one L09 launch crashed at the opening screen with the same GPUResidentDrawer SIGSEGV stack as the base crash above, before the walk or any tablet code ran;
  - the next launch got no walk, because that crash had left the 2D page in its 2.5D fallback. The player logged a handled `CCF_BRIDGE_STOP FormatException` and a notice.

  A fresh controller then ran cleanly.
- **Discarded 1920 attempt.** It used a fresh player configuration, so the guide rightly treated the controller's marks as already there at the walk's start, as a new install would. The aim also walked in behind Tree 33 and marked it instead of Tree 26. That stand was discarded, and the run above used a fresh controller, the step's first-walk configuration and a clear waypoint. Its log reported 0 exceptions before the folder was replaced.

### Frame times

The same start position in each build, 20 s each, counted from the window's presented frames. The nested virtual display is slow, so the absolute figures say nothing about a real desktop; only base against head counts.

| Resolution | Tablet | Base L01 mean / p95 ms | Head L04 mean / p95 ms |
|---|---|---|---|
| 1920x1080 | lowered | 174.8 / 177.5 | 172.9 / 176.1 |
| 1920x1080 | raised | 163.9 / 167.4 | 163.5 / 167.5 |
| 1280x720 | lowered | 127.8 / 130.6 | 128.1 / 131.5 |
| 1280x720 | raised | 120.8 / 124.4 | 122.5 / 126.3 |

The player's own `CCF_WALK_FRAME` log (lowered only) agrees within 0.3 ms.

Round 2, measured again back to back on the same display (base L01 against head L09):

| Resolution | Tablet | Base L01 mean / p95 ms | Head L09 mean / p95 ms |
|---|---|---|---|
| 1920x1080 | lowered | 173.9 / 178.9 | 175.4 / 180.2 |
| 1920x1080 | raised | 164.2 / 168.6 | 167.2 / 172.4 |
| 1280x720 | lowered | 127.8 / 131.0 | 125.8 / 129.2 |
| 1280x720 | raised | 121.7 / 124.8 | 120.3 / 123.7 |

The raised tablet costs about 3 ms more at 1920. In the default hold its glass is now about 1.5 times the area, with a render texture to match. At 1280 there is no measurable cost.

### Screenshots (inspected)

Full size: `~/ccf-scratch/playtest-fixes-20261223/evidence/final/`. Small JPEG copies: `/tmp/ccf-3d-playtest-fixes-verify/final-jpg/`. Round-1 tablet, prompt and rival-ring shots that no longer show the current build are kept, not deleted, in `evidence/final-round1-superseded/`.

- **2D against tablet (round 2):** `compare-1920-first-raise`, `compare-1920-zoomed`, `compare-1280-first-raise`, `compare-1280-zoomed`. The same stand state, the 2D overhead (Overhead T, then + three times) beside the tablet at first raise, upright and straight on, and zoomed.
- **Every hold at first raise (round 2):** `{1920,1280}-tablet-first-raise-{portrait,straight,towards,away}-{expanded,compact}`.
- **Tablet use (round 2):** `-tablet-zoom-in`, `-tablet-drag-0-before`, `-1-held`, `-2-released-no-pick`, `-3-clamped`, `-4-released`, `-tablet-click-picks`, `-tablet-work-plan-tab`, `-tablet-inspect-tab`, `-tablet-wider-view`, `-tablet-this-rack-again`.
- **Second half (round 2):** `-prompt-B-walk`, `-rings-rival-red-to-coral`. The round-2 prompt A, B and C and return-menu shots were replaced in the repair round by the `-repair-*` shots (see the repair section).
- **Frame-time frames:** `-tablet-raised-fps-base-L01`, `-tablet-raised-fps-head-L09`.
- **Round 1, still current:** the M note (`1920-M-note-open/closed`, `1280-M-note-open/closed`), `1920-rings-crop-and-fell`, `1920-rings-candidates`, the minimap outline (`1920-first-minimap-outline`, `1280-rings-candidates-minimap-outline`), loading (`1920-loading`, `1280-loading`), and the three `before-fix-*`.

**Honest comparison with the 2D overhead.**
- The 2D view is photographic: textured crowns and a rotated rack. The tablet stays a north-up vector map, as the Field Frame map is. Its crowns are now in the same dark olive range with visible separation, not flat stamps.
- At first raise the tablet shows the player's rack larger than the 2D overhead does at the same window size, and every mark reads without zooming. Blue Crop rings, the white Habitat triangle, orange Fell slashes on dark chips, and red-to-coral rival rings with number badges are all distinct. The player arrow is the brightest thing on the map.
- Zoomed, both stay sharp. The tablet's texture is two texels per screen pixel.
- Still behind the 2D: the tablet has no candidate rings (see limits), and at 1280 upright its smallest text (the strip's labels and the rank badges) is about 12 screen pixels. That is legible, but at the low end.

## How to check it in Unity

1. Open a rack walk from the Woodland Map at the "walk Rack 1 in 3D" step.
2. Press `M`: the note opens and closes and the cursor stays locked. Esc closes an open note before pausing.
3. The minimap outlines the second half of Rack 1 in dashed gold, and the guide lists three stacked checks.
4. Walk into the second half:
   - amber dashed rings mark the map's Crop Candidates;
   - after marking a Crop Tree, its five ranked rivals ring from deep red (strongest) to light coral (weakest).
5. Press T. The map takes most of the tablet and opens on your rack around you. G and B change the hold and size, and the tablet never covers the guide card. Over the map:
   - the wheel zooms (1 to 8 times);
   - a drag carries the map with the pointer without picking a tree, and WASD pans;
   - "Wider view" shows all the racks, and "This rack" comes back;
   - pointing at a crown shows its details;
   - Tab lets WASD walk.
6. Finish the half rule. The guide then shows A, T shows B, and after 2.5 s or any map use C. The top bar follows each step and offers "Esc → Return to Woodland Map" only at C. Return to the Woodland Map; it moves on to the draft review.
7. Open the 3D walk once more from the Woodland Map. The guide says "Mark as you choose" (free marking), with no targets and no second-half outline.

## Not met or not verified

- No Windows build or Windows run (not authorised).
- Frame times come from a nested virtual display, not the owner's desktop.
- Round 1 did not drive a drag pan in the Player. Round 2 did, with a real XTest press, moves and release (above).
- The tablet map does not show Crop or Habitat Candidates (no field in `RackMapSummary`; a bridge change was out of scope).
- Turning the tablet between upright and sideways reframes the map. That was checked in the player, not by an EditMode test: it depends on the laid-out map size.
- Independent-review notes N-1, N-3 and N-4 are known limits and were not fixed in the repair round, as instructed (see known limits).
- No new frame-time run in the repair round (not required; the repair changes only text and the fallback targets).
