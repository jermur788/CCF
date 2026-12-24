# Regeneration data for the 3D walk (Step A, sender side)

**State:** built and tested on `feat/multi-2d-regen-step-a-bridge-sender-20261224`, from `ed600e95`. Not reviewed, not
pushed, not merged. Unity was not run.

## What changed, in plain English

When the 3D walk opens a rack, the 2D server sends it a snapshot of that rack. The snapshot now also says what is growing
on the floor:

- how much light, bramble and bracken each small square of ground has;
- every group of young Sitka spruce, Sessile oak and European beech, kept separate;
- every young wild Scots pine, Downy birch and Common alder.

Planted Scots pine, Downy birch and Common alder used to be silently left out. They are now sent.

**Nothing looks different in 3D yet.** The current 3D build ignores the new data. A later Unity task has to draw it.
No growth rule, ecology rule or save file changed.

## The new data

`rack-snapshot` has one new last member, `regeneration`. Real values from the built-in mixed woodland, year 12, rack 1
(three of this cell's five bands shown):

```json
"regeneration": {
  "gridCellM": 2.5,
  "cells": [
    { "column": 34, "row": 6, "centreXM": 86.25, "centreZM": 16.25,
      "light": 0.030928612, "bramble": 0.1018825, "bracken": 0.1018825,
      "bands": [
        { "speciesId": "sitka-spruce", "heightM": 0.18710557, "establishYear": 9, "originYear": 9,
          "abundance": 0.007246146, "represented": true, "expectedBrowsedFraction": 0.030000001, "browseAssessmentYear": 12 },
        { "speciesId": "sitka-spruce", "heightM": 0.15, "establishYear": 12, "originYear": 12,
          "abundance": 0.0023525376, "represented": false, "expectedBrowsedFraction": null, "browseAssessmentYear": null },
        { "speciesId": "sessile-oak", "heightM": 0.1875005, "establishYear": 10, "originYear": 10,
          "abundance": 0.0027745215, "represented": true, "expectedBrowsedFraction": 0.2, "browseAssessmentYear": 12 }
      ] }
  ],
  "naturalPlants": null
}
```

In a Forest Maker woodland `naturalPlants` is a list. Each entry has `id`, `speciesId`, `rackIndex`, `inBuffer`, `xM`,
`zM`, `heightM` and `establishYear`. Null means the engine has no value, never zero: `naturalPlants` is null on the
built-in stands, where the engine has no wild pine, birch or alder. Cells cover the walked rack only. Natural plants also
cover the 25 m edge, like trees. Full field notes are in
[the bridge README](../../../../Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/README.md).

Where the values come from:

- **Light** is the canopy readout of the trees standing now, the same source as the 2D map. The engine also stores the
  light of its last yearly step. That one is stale after felling, so it is not used.
- **`represented`** compares abundance with the engine's own threshold (`Stage5CellScale.Threshold`). No new number.
- **Values are exact.** The 2D map's compact table rounds to four decimals; this does not.

## Where planted young trees live

All planted species sit in one engine list, the Phase 2 juveniles (`Phase2Planting.cs`, `Apply`). Wild pine and wild
birch/alder sit in two other lists with their own IDs, so nothing is counted twice.

| Species | Can be planted? | Name in `plantedSaplings` |
|---|---|---|
| Sessile oak | Yes | `SessileOak` (unchanged) |
| European beech | Yes | `EuropeanBeech` (unchanged) |
| Scots pine | Forest Maker woodlands only | `ScotsPine` |
| Downy birch | Forest Maker woodlands only | `DownyBirch` |
| Common alder | Forest Maker woodlands only | `CommonAlder` |
| Sitka spruce | **No.** The engine refuses it (`Phase2SpeciesUnknown`) | `SitkaSpruce`, reserved |

Any other species is sent under its engine ID instead of being dropped.

## Will the current 3D build cope?

Yes, from reading its code on `origin/integration/unity-3d` at `5ad54f2b` (not from running it).

- An unknown planted species is skipped and counted in the log, not refused: `RackSaplings.cs:55-60`. The first version of
  that file (`732fcb13`) does the same.
- Unknown fields are ignored. The reply is read as a loose JSON object and only named fields are used:
  `RackSession.cs:195-196`. Only duplicate names are errors.
- Every sapling entry must have a height above zero and sound shelter flags, or the walk fails: `RackSaplings.cs:53`. The
  tests check that rule for every species.
- One harmless effect: the reader levels a small patch of floor (about 10 cm) under every planted entry before it skips
  unknown species (`RackSaplings.cs:23-30`, `RackStand.cs:111`). Nothing is drawn there.
- The reader accepts replies up to 8 MiB (`RackSession.cs:140`). The largest seen in the comparison below grew from about
  0.48 to 0.65 million characters.

**Old fields compared with the base.** The same scripted play ran on `ed600e95` and on the new code: three woodlands,
planting, felling, up to twelve years, 24 snapshots. With `regeneration` removed, 18 were byte-identical (session ID aside). The
other six differ only by the newly listed pine, birch and alder saplings. This was a one-off check; the script is not in
the repo.

## The test suite that stopped early

`UnityBridge.Tests` stopped at "registered POST inventory" because seven newer routes were not on its list, all under
`calibration/`: `session`, `mark`, `tag`, `tag/remove`, `casebook`, `chat`, `chat/clear`.

**All seven are writes, and the walk lock does not block them.** That is deliberate: `MultiRoutes.cs:323-324` registers them
after the lock because they change only the Calibration Workbench's own stand and casebook. The test lists them as their own
group and checks that using the workbench during a walk leaves the walked woodland and its lock unchanged. `casebook` and
`chat` were only sent a malformed body, so that no file is written and no outside service is called; for those two the
separation is from reading the code.

No later group was hiding a failure: with the list corrected, everything else passed on the base product code.

## Checks

Run from `Tools/MultiRackSitkaP1Lab` with SDK 8.0.133, on code/test commit `b38678967ae6ec4c292e8954bd22c2a47cbcab42`.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `dotnet run -c Release --project tests/UnityBridge.Tests` | exit 0, every group PASS, about 45 s |
| `dotnet run -c Release --project tests/UnityBridge.Tests -- --regeneration` | the new group alone, 61,787 checks |

The new group compares the snapshot with the engine's private state, not with another web reply. It must also meet a real
nonzero case of each kind, or it fails.

Nine deliberate faults were tried in a scratch copy: stale light, bramble and bracken swapped, bands dropped, rounding, a
wrong represented flag, unassessed browsing sent as a number, missing wild plants, the old silent omission, and unknown
species dropped. Eight were caught at once. The swap was not, because the engine always gives bramble and bracken the same
cover. A cell with different values was added to the test, and the swap is now caught.

## Known limits

- One snapshot has no recent growth, so it cannot say whether a group is growing or stalled.
- A group or plant that disappears between two visits **may have become a tree**. It must not be shown as dead.
- Abundance is an abstract amount, not a number of seedlings. Merged groups blur age and height.
- Bramble and bracken are always equal today, so 3D art cannot yet show one winning over the other.
- The optional "possibly stalled" label was left out. It needs a height-for-age cut-off that the engine does not have.

## Not tested

Unity or a real 3D walk, browser tests, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh` and Windows. Sitka spruce and an
unknown species as planted saplings were tested by placing them in the engine's memory, since no command can plant them.
Wild plants that died were not met in the test runs; ones that became trees, and planted ones that died, were.

## Files

- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.Regeneration.cs` (new)
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.cs`
- `Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/`: `RegenerationTests.cs` (new), `Harness.cs`, `LiveMarkingTests.cs`,
  `Program.cs`, `README.md`
- this folder
