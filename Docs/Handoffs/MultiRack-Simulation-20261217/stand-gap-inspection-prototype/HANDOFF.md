# Stand Inspection and Gap Inspection prototype: manager handoff

**Status (2026-12-17): working prototype, pushed, not merged and not independently reviewed.**
It is ready for the manager to turn into a build packet once the owner settles the decisions below.
Do not merge this branch. Port the chosen parts onto a new branch from current `integration/2d-sim`.

| Item | Value |
|---|---|
| Repository | `jermur788/CCF`, under `Tools/MultiRackSitkaP1Lab` |
| Prototype branch | `proto/multi-2d-stand-inspection-mixed-age-20261214` |
| Prototype code | `946b153c21e1342b4e3feaaeedfdaf5b77a9c4f7` (this handoff is the only later addition) |
| Base | `7c8ec57b0fe03e0c56a337804090c56b55d088b6` |
| `integration/2d-sim` when checked | `c9b6d7640afd1052908ff89c214de389397db038` |
| Worktree | `/media/jer/Files/CCF/Worktrees/StandInspection-Mixed-20261214` |
| Built by | GPT-6.3 Astra, from 14 to 15 December. This handoff was written by Claude Opus 5.5 |

## The problem it solves

Stand Inspection was designed for narrow, even-aged Sitka. In mixed-age woodland a broad oak hides the rivals
beneath it, and neighbouring crowns clutter the view. The player cannot easily judge which tree to fell, or where to plant.

## What exists now

### 1. Stand Inspection: three views of the same tree

Press **V** or use the buttons to switch.

| View | What the player sees | Best for |
|---|---|---|
| **Current** | The original inspection, kept for comparison. Full crowns, with bases spread apart by up to 1.6× | Baseline |
| **Branches** | Foliage removed. The inspected tree and its five ranked rivals keep their trunks and branches. Other neighbours are solid stumps | Thinning |
| **Under canopy** | A perspective camera inside the stand, starting at 6 m and adjustable from 0.5 to 15 m. Neighbours are stumps, and the inspected tree and rivals keep their foliage | Planting |

The "best for" column is the owner's own conclusion after testing.

Both new views share these controls:

- **Neighbour radius:** 8 m by default, 5 to 10 m. The same for every tree. Set by the owner.
- **Stumps:** on or off, 0 to 3 m high, with Ground and 1 m presets.
- **Crop and Habitat candidates:** yellow Crop rings always show the tree's recorded crown radius, even with Crown rings off.
  Turning Crop on hides the ordinary white rings by default. Stem dots, ring on hover and all rings are alternatives.

Branches also has a **Spread** slider, 1× to 3×. It moves the drawing only. The default, 1×, is the true position.

![Branches with Crown space](evidence/1-branches-crown-space.jpg)

### 2. Crown & light: what one crown occupies and shades

This was the last feature added. The owner asked to see how a crown takes up space and how it affects light on the forest floor.
It works in both new views. The player picks any tree in the inspected area, then one of four displays:

| Display | Shows |
|---|---|
| **Crown space** | The selected crown in 3D, its ground footprint, and the neighbouring footprints |
| **Light now** | Modelled light in each 2.5 m ground cell |
| **Without tree** | The same cells with that one tree left out |
| **Light gain** | The difference between the two |

The player can pin a ground cell, then click different trees to see which one matters most to that spot. Example at cell 15, 5 in Rack 2,
where the light index is 0.0151 now:

| Tree left out | Light gain at that cell |
|---|---:|
| Rival 1, beech R2-47 | +0.0619 |
| Inspected oak R2-55 | +0.0543 |
| Rival 2, beech R2-65 | +0.0028 |

It changes nothing in the felling draft or Work Plan.

![Under canopy with Light gain](evidence/2-under-canopy-light-gain.jpg)

### 3. Gap Inspection: choose and test planting positions

Found under **Regeneration → Inspect gap**. It is centred on a point on the ground, not on a tree.

1. Click the forest floor to choose a gap.
2. **Inspect ground** reads light, canopy cover, bramble, bracken and natural regeneration for a cell.
3. **Place saplings** adds numbered drafts. Each has its own species, shelter and spot-clear choice.
4. Switch between Branches and Under Canopy. The drafts stay in place, and can be moved or removed.
5. **Queue to Work Plan** sends them one at a time. The server checks each one, and a refused position stays editable.

Spacing is always 1×, so players plant at true positions. Unqueued drafts are lost on reload or when the woodland changes.

![Gap Inspection in Branches](evidence/3-gap-branches.jpg)
![Gap Inspection in Under Canopy](evidence/4-gap-under-canopy.jpg)

The two gap pictures predate the radius change, so they show 14 m. It is now 8 m.

## Owner decisions so far

**Settled during testing**

- Keep Branches and Under canopy. Keep Current for comparison.
- Removed: Sightlines, Slice, crown-scaled Spread, Crown solo, Stems, Line-up, Scan and Sky lens.
- Removed: ghosted neighbour trunks and the ice-blue tint. Neighbours are solid stumps.
- Under canopy starts at 6 m. Neighbour radius is 8 m, with a 10 m maximum.
- Crop candidate rings show true crown spread at all times.
- Build Gap Inspection with both views.

**Still needed from the owner**

| # | Question | Recommendation |
|---|---|---|
| 1 | Is Crown & light the right answer? There has been no feedback on it yet | Test this first |
| 2 | Is Gap Inspection accepted? There has been no explicit sign-off | Test placing and queueing several saplings |
| 3 | Does Current stay in the finished game? | Retire it once the new views are accepted |
| 4 | Keep Crown map, Width bars and Compare trees (the Crown display menu)? | Drop them. They answered a misread request |
| 5 | Keep all four white-ring choices under Crop? | Keep Hide, drop the rest |
| 6 | Which view opens first? | Branches for Stand Inspection, Under Canopy for Gap Inspection. The prototype currently does the reverse |

## Limits the manager should know

- **The light figures are a game index, not measured light.** The engine labels them "not calibrated PAR".
- **Species does not affect shade in the engine.** Shade depends on crown radius, distance and height, and height stops
  mattering above 8 m. An oak, beech and spruce of the same size cast the same shade. Leaf density and crown base are not modelled.
  Changing this would be Core work and needs ecological evidence.
- **One tree at a time.** Crown & light cannot show the combined effect of several fells, and it ignores the current felling draft.
- **Crown space is visual only.** It shows overlap from above. It gives no overlap figure, and cannot say whether two crowns meet at the same height.
- The prototype has been checked on one generated woodland: two racks, 300 trees, seed 4237.

## How it is built

No Core, save, Unity, tree-model or forestry-rule file changed. 16 files changed, +2,307 / −107.

| File | Role |
|---|---|
| `src/Ui/MultiApi.CrownLight.cs` | New read-only route, `POST api/multi/tree/crown-light`. Calls the existing `PlantingSpotLightAnalyzer` in Core |
| `src/Ui/multi/modes/crown-light.js` | Crown & light panel and selection |
| `src/Ui/multi/modes/gap.js` | Gap Inspection state, drafts and queueing |
| `src/Ui/multi/map/view25d/inspection-preview.js` | View switcher, controls, rings, badges and gap markers |
| `src/Ui/multi/map/view25d/turntable.js`, `adapter.js` | Stumps, bare branches, perspective camera, ground picking |
| `src/Ui/multi/commands.js` | Planting queue split out as `queuePlantPoint` so Gap Inspection can reuse it |
| `tests/inspect-stand-clarity/gap.test.mjs`, `inspection-preview.test.mjs` | 18 focused tests |
| `build/preview-inspection.py` | Launches the review woodland |

## Verification

| Check | Result | When |
|---|---|---|
| Release build of the prototype code | 0 warnings, 0 errors | Re-run 17 December, outside the worktree |
| Module graph | Pass, 49 modules | Re-run 17 December |
| Focused tests | 18 of 18 pass | Re-run 17 December |
| Launcher | Starts, seeds the woodland and serves the page | Re-run 17 December |
| Chromium, 1280×720 and 1920×1080 | Pass, no console or WebGL errors, for the final Crown & light run | Recorded 15 December |
| Gap Inspection in Chromium, both sizes | Pass, no console or WebGL errors | Recorded 15 December |
| Queueing with a deliberate duplicate | Two valid orders queued, duplicate refused and kept as a draft | Recorded 15 December |
| `inspect-stand-clarity.test.mjs` | **Fails** here. The same assertion fails on the untouched base, and the file passes on current integration | Run on all three, 17 December |

Not tested: the full 2D gate, all unit-test files, current integration combined with this work, frame rate or low-end graphics,
other woodlands, and save and reload during inspection. There has been no independent review.

Evidence: `/media/jer/Files/CCF/Verification/StandInspection-Mixed-20261214`. The final runs are in
`crown-light-1797341716623` and the three folders starting `gap-views-1797336514840`. The whole folder is about 1 GB.

## Porting to integration

A trial merge with `c9b6d764` conflicts in five files: `main.js` (2 places), `adapter.js` (5), `turntable.js` (1),
`multi.css` (1) and `multi.html` (1). Nothing was merged.

Points to handle in the build packet:

1. **`commands.js` merges without a conflict but still needs care.** Integration changed planting-queue recovery. It now re-reads
   competition after every queue call and locks the page after an oversized reply. Gap Inspection calls the queue once per sapling,
   so batch behaviour must be rechecked.
2. **Remove the review scaffolding:** the Edge oak and Lower beech buttons, the fixed tree IDs, rack and seed in `main.js`, the
   `inspect`, `mode` and `study` URL options, and `preview-inspection.py`.
3. **Split the work.** Suggested order: the two Stand Inspection views, then Crown & light, then Gap Inspection. Each can be reviewed and tested alone.
4. Check the new controls against the Wave 2 to Wave 4 changes to panels, shortcuts and the Stage 1 tutorial. **V** is the new shortcut.

## How to run it

The old preview links no longer work. The re-check on 17 December built a separate copy with a matching reference file, so step 2 below has not been run in this worktree. The worktree's git-ignored `.p0ref` folder is also missing, so create it before building:

```bash
cd /media/jer/Files/CCF/Worktrees/StandInspection-Mixed-20261214/Tools/MultiRackSitkaP1Lab
build/build-p0-core-ref.sh
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
python3 -I -B build/preview-inspection.py
```

Open the printed link. Add one of these to the end of it:

| Add | Opens |
|---|---|
| `&mode=E` | Branches |
| `&mode=D` | Under canopy |
| `&mode=E&study=1` or `&mode=D&study=1` | Crown & light |
| `&mode=gap` | Gap Inspection |

## Next step

The owner tests Crown & light and Gap Inspection and answers the six questions. The manager then writes the first build packet
from current `integration/2d-sim`. No further work is authorised on this branch by this handoff.
