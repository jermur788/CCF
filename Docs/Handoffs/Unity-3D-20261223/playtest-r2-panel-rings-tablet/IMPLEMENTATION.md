# Playtest Round 2, Phase 1 (Unity 3D): guide panel, softer rings, tablet on the second walk

Base: `c92d4619cc5d70769de49220ea6c6c08a1960049`. Branch: `feat/unity-3d-playtest-r2-panel-rings-tablet-20261223`. Pushed to `origin` with an explicit refspec only. Not merged to `main` or `integration/2d-sim`, no pull request, no Windows package.

Executed by Claude Opus 5.5 (high) as Primary Builder. Unity stays a display and marking client: candidates, rivals and their ranks, progress and approval still come from the engine through bridge contract 2. No scene, prefab, package, project setting, `Tools/` file or bridge route changed. Only `Assets/ForestPrototype/**` and this folder were written.

Commits:

- `a4b20c11c` Tall guide panel, step copy, softer halos, tablet job on the second-half walk.
- `7d6a2a321` Redraw the guide diagram per step; quieter halo; no bullseye on the tablet. These are fixes found while driving the Player on `a4b20c11c`.
- `5f40a7d21` Draw the ring key swatches as plain unbroken rings. Found while driving the Player on `7d6a2a321`. This is the final code commit; every check below ran on it.

## What changed

### 1. A tall illustrated guide panel (replaces the top-left box and its nested pages)

- `RackWalkHud` builds one left-hand panel ("walk-guide"), 372 px wide (440 in the compact 1280-wide layout). Its rows, top to bottom:
  - heading and the `[M] Hide guide` button;
  - title and a drawing;
  - a caption row, plus the ring key on the competitor steps;
  - the full explanation;
  - a "how" box with the keys for this step;
  - feedback when a mark landed with the wrong colour;
  - the checklist and the hint line.
- The "Show me more", "Show me how" and "Why does this matter?" buttons and their pages are gone (`RackCommand.TreeTips`, `RackDisplay.TreeTips`, `RackKeys.ToggleNote` were removed). The notes card now only shows the Tree Inspector.
- Open by default on every new step: `RackDisplay.FollowStep(step)` clears `Collapsed` whenever the step differs from the last one shown. A count or text change inside the same step leaves it folded.
- `[M]` is the only toggle (`RackKeys.TogglePanel`). Folded, the panel is a slim top-left pill: `[M] Show guide`.
- Esc never stops at the panel: `RackKeys.Escape(inspecting)` closes an open Tree Inspector first, otherwise it pauses at once, so Return to Woodland Map is one Esc away.
- Drawings (`RackInk.Diagram`, one 320×140 design grid, drawn with Painter2D):
  - Crop steps: a straight stem with a balanced crown (tick) beside a forked, poor stem (cross);
  - competitor steps: a Crop Tree's crown crowded by neighbours, ringed deep to light red;
  - Habitat steps: an older tree with a hole, a crack, dead limbs and a heavy side branch;
  - second-half tablet steps: a top-down rack, the first half marked and the second half dashed gold.
- The ring key's five swatches use `RackRings.RivalColour(1..5)`, the same constants as the floor rings (`RackWalkHud.KeyColours`). Each is a plain unbroken colour ring with a soft rim (`RackInk.Swatch`). The first try used the floor ring's four arcs, but at panel size the gaps read as a crosshair.
- While the tablet is raised the drawing steps aside and the words stay; the panel moves right of the tablet as before.

### 2. Step-aware copy (`RackCoach`)

- Fixed: the guide always showed the Crop drawing. `RackGuide` now carries a `Diagram` and a `How` line chosen per step.
- A second bug of the same kind, found in the Player: the drawing compared its diagram against `state` after `state` had already been replaced, so the first diagram stayed on screen. It now remembers the diagram it last drew (`drawnDiagram`).
- Competitor steps explain the ground rings in so many words: "Coloured rings on the ground mark its ranked competitors. The deeper the red, the stronger the competitor crowding its crown; a lighter, softer red marks a weaker rival."
- The "check the blue mark on the bark" and "find the ring on the rack map" sentences are gone.
- Player-facing words stay "Woodland Map", "Crop Tree", "competitor", "rack". No new ecological claims: the copy reuses the established "takes its light / lets more light reach the crown" wording and the Habitat signs already in the game (holes, cracks, dead branches, heavy side limbs).

### 3. Subtler floor rings (`RackRings`, `RackStand`)

- Rival colours, strongest to weakest:
  - (170,28,44) muted crimson;
  - (200,62,68);
  - (220,104,104);
  - (232,146,142);
  - (240,186,184) light warm tint.

  The alpha also falls with rank, to 0.7× for the weakest (`WeakestRival`).
- Softer alphas:
  - suggestion 0.74, while marking 0.64, marked 0.5 (they were 0.92 and up);
  - the Crop halo is quieter still (`CropGlow` 0.72, so a marked Crop Tree's halo is 0.36, the 2.5D halo's 0.85 × 0.42).
- Narrower geometry: competitor arcs have a 3.5 cm core and a 5 cm fade either side (the old band was 6 cm).
- The Crop ring is no longer a double ring: it is one luminous band with a 6 cm core and a 9 cm fade to clear on both sides. It follows the 2.5D `HALO_RINGS` profile: fade in, full, full, fade out.
- No ring of any kind has crosshair ticks or an inner ring.
- Kinds differ by more than hue:
  - Crop: soft solid halo band;
  - competitor: four soft arcs;
  - planned removal: sixteen short dashes;
  - Crop Candidate: ten amber dashes;
  - Habitat Tree: a ring plus eighteen dots;
  - Habitat Candidate: dots only.
- The tablet map and minimap:
  - the tablet draws a Crop Tree as the same soft halo ring, with no dark outline and no dark chip inside it (`RackTablet.Chipped`);
  - the minimap and the legends use a small glowing blue ring (`RackInk.Symbol`);
  - other marks keep their symbol on a dark chip.

### 4. Field Tablet moves to Walk 2 (`RackTutorial`, `RackHalf`, `RackTablet`)

- Walk 1: Crop, then competitors, then Habitat, then "Return to the Woodland Map" (Esc → Return to Woodland Map). There is no tablet step; `T` still works for anyone who wants it.
- Walk 2 opens with a real job: "Raise your Field Tablet [T]", then "Find the half still to mark: click a tree inside the dashed outline".
  - Only a click pick on a mapped tree inside the second-half section counts (`RackTablet.Picked` → `RackCommand.TabletPickInSection` → `RackTutorial.ObserveTabletPick`). Hovering, zooming or a timer do not.
  - A pick outside the section shows a short notice.
- It never locks anyone out:
  - the job only leads while nothing in the half has changed (`RackHalfReport.Changed == 0`);
  - marking is allowed before it;
  - a player who finishes the half without it is asked for it ("Check the half on your Field Tablet") before the return is offered.
- Previous guarantees kept:
  - the guide and the Woodland Map agree on when the half is done (`RackHalf` unchanged apart from `Changed`);
  - the return is offered only when the half is done and the tablet check is in;
  - returning walks keep their baseline;
  - later walks are free marking.

### 5. First-person hand

Laptop hand not yet approved; sockets remain ready. Reason: the read-only check could not be made. A batch-mode SSH to the laptop host named in the brief (`ssh -o BatchMode=yes -o ConnectTimeout=10 <laptop>`) returned "port 22: No route to host" three times: early in the session, at 19:32, and at 20:04 shortly before finishing. No settings were changed on either machine and no other route was tried. Nothing was imported and no placeholder was made; `SprayHandAnchor` and `TabletHandAnchor` are untouched.

## Deliberate changes to base tests

| Test | Change | Why |
|---|---|---|
| `RackHudTests.LiveGuideRewindsWithTheNetConfirmedProgress` | After the three marks the step is Review, not Tablet | Walk 1 has no tablet step |
| `RackHudTests.TheTopBarOffersTheReturnOnlyAfterTheTabletCheck` | Adds the ready / not-ready cases | The Tablet step now has two wordings |
| `RackHalfTests.FourNewReleasedCropTreesInTheSecondHalfPass` | Orients first (`Oriented()` helper) | The half cannot complete before the tablet job |
| `RackHalfTests.TheSecondHalfHabitatTreeIsAskedForButNeverTrapsThePlayer` | Rewritten: orient, raise → Review; a finisher is asked for the tablet | Order changed |
| `RackHalfTests.TabletOrderIsOpenThenInspectThenReturn` | Replaced by `TheSecondHalfWalkOpensWithTheTabletJob` and `TheTabletJobNeverLocksMarkingAndComesBeforeTheReturn` | No timer; the job is at the start |
| `RackHalfTests.FreeMarkingWithoutAnObjectiveHasNoTargets` | Last assertion is Review | No tablet step on walk 1 |
| `RackHalfTests.MTogglesTheNoteAndEscClosesItBeforePausing` | Replaced by `MTogglesThePanelAndEscNeverStopsAtIt` | The note is gone; Esc never stops at the panel |
| `RackRingTests.RivalRingsRunFromDeepRedToLightCoralByRank` | Rank-1 saturation 0.75–0.9 with value < 0.75; rank-5 saturation < 0.3 (was S > 0.85) | Muted crimson |
| `RackRingTests.RingsLieFlatOnTheFloorAtTheirRadius` | Radius range uses `RackRings.Reach(Crop)` | The halo fades past the band |
| `RackRingTests.EachRingKindHasItsOwnColourAndPattern` | The pattern tuple includes `Halo` | New shape field |

New: `RackGuidePanelTests` (7 tests):

- `ANewStepOpensThePanelAndMIsItsOnlyToggle`
- `ThePanelHasOneToggleAndNoNestedPages`
- `EveryStepShowsItsOwnContent`
- `TheRingKeyUsesTheFloorRingColours`
- `TheOpeningWalkCompletesWithoutATabletStep`
- `TheSecondHalfWalkNeedsAnActiveTabletCheckBeforeItCompletes`
- `TheCropRingIsASoftHaloAndNoRingIsATarget`

## Verification

All checks ran on the final code commit `5f40a7d211a81b69bd4026b9ff11483859f9e916` unless a line says otherwise. Unity 6000.6.0f1, Linux, isolated config folder, one Unity process at a time.

### Import, compile and EditMode

- EditMode on `5f40a7d21` in this worktree:
  - 201 tests, 201 passed, 0 failed, 0 skipped;
  - 0 `error CS`;
  - 0 compiler warnings from any file this branch changes (each changed `.cs` file checked by name in the log).
- Test count: 193 base, minus 2 replaced, plus 3 replacements, plus 7 new = 201.
- Earlier runs:
  - the same suite passed 201/201 on `a4b20c11c` (uncommitted at the time, committed unchanged);
  - it passed 201/201 on the `7d6a2a321` changes before they were committed.
- Compiler warnings, compared as the sorted set of "File.cs: warning CSxxxx" from each clean-clone build log against base build L10 (`ce2c568`, previous round):
  - L11 (`a4b20c11c`) and L12 (`7d6a2a321`), full compiles: identical to L10, 52 entries.
  - L13 (`5f40a7d21`), incremental: 47 entries, a strict subset of L10. The five Editor setup scripts were not recompiled.
  - No new warnings.
- Serialized drift: none from this branch. No scene, prefab, asset, `.meta` (other than the new test file's), package or project setting changed.
  - The build script's source-normalisation diff for L13 lists the same five Unity-reserialised settings files as L10's, with identical changed lines.
  - The script restored them, and the clone was clean after the build.

### Each new rule fails its tests when broken (mutation runs on `5f40a7d21`)

Each run patched the worktree, ran the whole EditMode suite, and restored every file (`git status` clean afterwards). 17 mutants in 6 runs. Every targeted test failed in every run (`every targeted test failed: True`).

| Mutant | What it breaks | Tests that failed |
|---|---|---|
| K1 | A new step no longer reopens the panel | `ANewStepOpensThePanelAndMIsItsOnlyToggle`, `ThePanelHasOneToggleAndNoNestedPages` |
| K2 | Adds a nested "[M] Show me more" button | `ThePanelHasOneToggleAndNoNestedPages` |
| K3 | Competitor copy without the ring-intensity sentence | `EveryStepShowsItsOwnContent` |
| K4 | Competitor steps show the Crop drawing (the reported bug) | `EveryStepShowsItsOwnContent` |
| K5 | Walk 1 ends on a tablet step | `TheOpeningWalkCompletesWithoutATabletStep`, `LiveGuideRewindsWithTheNetConfirmedProgress`, `FreeMarkingWithoutAnObjectiveHasNoTargets` |
| K6 | Any raise counts as the tablet job (no active pick in the half) | `TheSecondHalfWalkOpensWithTheTabletJob`, `TheSecondHalfWalkNeedsAnActiveTabletCheckBeforeItCompletes` |
| K7 | A finisher is not asked for the tablet before the return | `TheTabletJobNeverLocksMarkingAndComesBeforeTheReturn`, `TheSecondHalfWalkNeedsAnActiveTabletCheckBeforeItCompletes` |
| K8 | The tablet job no longer leads walk 2 | `TheSecondHalfWalkOpensWithTheTabletJob`, `TheSecondHalfWalkNeedsAnActiveTabletCheckBeforeItCompletes`, `TheTabletJobNeverLocksMarkingAndComesBeforeTheReturn` |
| K9 | Crop ring gets a bullseye inner ring | `TheCropRingIsASoftHaloAndNoRingIsATarget` |
| K10 | Competitor ring gets crosshair ticks | `TheCropRingIsASoftHaloAndNoRingIsATarget` |
| K11 | Suggestion alpha back to 0.92 | `TheCropRingIsASoftHaloAndNoRingIsATarget` |
| K12 | Halo loses its fade strips | `TheCropRingIsASoftHaloAndNoRingIsATarget` |
| K13 | Ring key colours out of order | `TheRingKeyUsesTheFloorRingColours` |
| K14 | Esc stops at the panel instead of pausing | `MTogglesThePanelAndEscNeverStopsAtIt`, `ANewStepOpensThePanelAndMIsItsOnlyToggle` |
| K15 | "Rings crossed by four ticks" copy back | `EveryStepShowsItsOwnContent` |
| K16 | Crop halo at full marked alpha (0.5) | `TheCropRingIsASoftHaloAndNoRingIsATarget` |
| K17 | Tablet draws a dark chip inside the Crop halo | `TheCropRingIsASoftHaloAndNoRingIsATarget` |

Not covered by an EditMode test: the drawing actually repainting when the step changes (the `drawnDiagram` fix). It needs a live UI Toolkit panel, so it was checked in the Player instead (screenshots `w1-05`, `w1-07`, `w2-04`, `w2b-01`, `w2b-03` each show their own diagram).

### Build and Player

- Clean-clone Linux build of `5f40a7d21`, sequence L13, through `Tools/Build/S1B/build_linux.py`:
  - Unity: "Build Finished, Result: Success", 0 errors (`build-result.txt`: 209 Unity build warnings);
  - package validation PASS, 187 files.
- Player: `~/ccf-scratch/playtest-r2-20261223/builds/r2c/CCF-S1-20261223-L13-5f40a7d-Linux-x64/CCF.x86_64`. Its `build-identity.json` records `gitSha` `5f40a7d211a81b69bd4026b9ff11483859f9e916`.
- Earlier builds, kept for reference: L11 (`a4b20c11c`) and L12 (`7d6a2a321`), in `builds/r2a` and `builds/r2b`.
- Driven on a private nested KWin/Xwayland display with XTest input. A real 2D Woodland Map server and page (integration/2d-sim tooling, own port) ran under a CDP controller. At each resolution, on L13:
  - Walk 1 (stage pocket):
    1. the panel opens; `M` folds it to the pill; `M` reopens it;
    2. walk to Tree 99 (amber candidate ring), C and spray: the competitor panel shows the ring key;
    3. look at the floor;
    4. X on Tree 93 gives the Habitat panel;
    5. H on Tree 122 gives "Return to the Woodland Map", with no tablet step;
    6. one Esc pauses, then Return to Woodland Map. The Woodland Map moved on to `stand-metrics`.
  - Walk 2 (stage replicate, fresh config):
    1. it opens on "Raise your Field Tablet [T]";
    2. T gives "Find the half still to mark";
    3. clicking Tree 42 inside the dashed outline moves the guide to "Crop Trees with room to grow 0/4";
    4. lower the tablet, Esc, Return.
  - Walk 2b (the controller's `almost` leaves Tree 21 unpaired; a returning walk, same config):
    1. it opens on "Give Rack 1 · Tree 21 room to grow" with the ring key;
    2. the floor shows Tree 21's halo and its five ranked rings;
    3. X on Tree 26 (rank 1) gives "Check the half on your Field Tablet";
    4. T, a click in the half, then lower: "Return to the Woodland Map";
    5. Esc, Return. The Woodland Map moved on to `draft-review`.
- Player.log: 0 exceptions in all 6 final runs (3 per resolution), and 0 in the 4 frame-time runs. Every Player closed by itself after Return; none had to be killed.
- The same flows also passed on L11 (1920 only) and L12 (both sizes) before the last fixes.
- The GPUResidentDrawer crash at the opening screen did not occur in any run this round.

### Frame times (20 s per state, presented frames counted with XDamage, base L10 `ce2c568` against final L13, back to back on the same virtual display)

| Run | Lowered fps (median ms) | Tablet raised fps (median ms) |
|---|---|---|
| base 1920×1080 | 5.70 (176.9) | 6.00 (167.5) |
| final 1920×1080 | 5.85 (172.0) | 6.10 (164.1) |
| base 1280×720 | 8.00 (125.6) | 8.35 (119.9) |
| final 1280×720 | 7.85 (127.3) | 8.25 (121.5) |

The differences are within run-to-run noise (about ±2 %). About 6 fps is this machine's nested Xwayland/Vulkan setup, not a target.

### Screenshots (inspected)

Full-size PNGs are in `~/ccf-scratch/playtest-r2-20261223/evidence/final/`. Full-resolution JPEG copies are in `/tmp/ccf-3d-playtest-r2-verify/`. `/tmp` hit its per-user quota, which other sessions' temporary files fill; only screenshots were put there.

Each file is prefixed `1920-` or `1280-`:

- `w1-01-panel-open`, `w1-02-panel-collapsed`, `w1-03-panel-reopened`: walk 1 panel open, folded to the `[M] Show guide` pill, and open again.
- `w1-04-crop-candidate`, `w1-05-competitor-panel`: the amber candidate ring, then the competitor panel with the crowding drawing and ring key.
- `w1-06-floor-halo-rings`: soft competitor arcs on the floor.
- `w1-07-habitat-panel`, `w1-08-return-panel`, `w1-09-esc-pause`.
- `w2-01-tablet-step`, `w2-02-tablet-raised`, `w2-03-picked-in-half`, `w2-04-halfcrop-panel`, `w2-05-esc-pause`: the walk 2 tablet job.
- `w2b-01-rival-panel`, `w2b-02-floor-halo-rings`: the Crop halo and its five ranked rings on the floor.
- `w2b-03-tablet-ready-panel`, `w2b-04-tablet-raised`, `w2b-05-picked`, `w2b-06-return-panel`.

What the shots show:

- At both sizes the panel stays clear of the aim point, the minimap, the top bar and the raised tablet. It moves right of the tablet when the tablet is up.
- At 1280×720 the panel text is about 13 to 14 px and readable.
- On the tablet, a Crop Tree is one soft blue halo with no bullseye. Competitor arcs run from deep red to pale, with rank badges.

## How to check it in Unity

1. Open the Woodland Map and start the guided rack walk (walk 1, "pocket").
2. The left panel is open, with a drawing of a straight stem and a forked one, and the keys for this step.
   - Press `M`: it folds to `[M] Show guide` at the top left.
   - Press `M` again: it opens.
   - It reopens by itself when the step changes.
3. Mark Tree 99 with C (blue can) and left-click. The panel turns to "Give it room to grow": a crowding-crowns drawing, a five-swatch key (Stronger competitor, deep red to pale, Weaker), and copy explaining that deeper red means a stronger competitor.
   - On the floor, Tree 99 has a soft blue glow.
   - Its rivals have soft red arcs that fade with rank.
4. Mark Tree 93 with X, then Tree 122 with H. The panel says "Return to the Woodland Map". There is no tablet step.
   - Press Esc once: the pause menu opens.
   - Choose Return to Woodland Map.
5. Continue the 2D tutorial to "Walk Rack 1 in 3D" and open the walk.
   - The panel says "Raise your Field Tablet [T]".
   - Press T, then click a tree inside the dashed gold outline: the guide moves on to the Crop step.
   - Marking first is allowed too.
6. Finish the half (four new Crop Trees with a rival each, and a Habitat Tree).
   - If the tablet job was skipped, the guide asks for it ("Check the half on your Field Tablet") before "Return to the Woodland Map".
   - Esc, then Return: the Woodland Map moves on to the draft review.

## Assumptions and known limits

- "Crosshair" was read as the competitor ring's four ticks, and "bullseye" as the Crop ring's double ring. Both are gone from every ring kind, from the tablet's Crop marker, and from the ring key.
- The tablet job is remembered per walk (`RackTutorial.Oriented`). A returning walk that changes the half is asked for the tablet again near the end. This is quick, and it never blocks marking.
- `RackLesson` is kept; only its Inspect and Correct pages are still used.
- The floor rings stay visible while the panel is folded. Previously, folding hid them.
- The Crop halo is drawn flat at the ring's centre height. Where the ground mounds up around a trunk, part of the halo can sit under the mound (visible in `w1-05`). This was already true of every ring kind before this round.
- The 2D page's own tutorial card still has its "Show me how" / "Why does this matter?" buttons. That is the 2D Woodland Map, outside this task.
- Independent-review notes N-1 and N-3 from the previous round are unchanged.

## Not met or not verified

- First-person hand: not imported. Laptop hand not yet approved; sockets remain ready. It could not be checked ("No route to host" on port 22, three attempts, the last at 20:04).
- No Windows build or Windows run (not authorised).
- Frame times come from a nested virtual display, not the owner's desktop.
- The diagram repaint fix is verified in the Player only, not by an EditMode test (see above).
- Screenshots in `/tmp` are JPEG copies because of the `/tmp` quota. The PNG originals are in scratch.
- No independent review of this round yet.
