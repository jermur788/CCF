# Third independent review: survey elevation, second repair

- Commit reviewed: `24b67a308c53f73e418c3d6f873ff591e3251d22`
- Base: `adcad863742826ff692996126781e52c96be26cd`
- Previously reviewed: `5b898373f96eaef1e84e47f8d1814bbeacec3c7f`, `717597c3358fab211306584cb0b76171ea71b646`

F7 is fixed, F1 is still closed, and I found nothing that this repair broke. There are no blocking findings.

## Findings

No BLOCKING findings.

- **F7: closed.** The equal-weight fallback is gone. If the local fit fails at any node, the survey is declined. Uploaded as CSV, the short hill-foot example stops at (0, 37.5) and the 60-tree survey stops at (0, 40). The trees are kept in both cases.
- **F1: still closed.** The first review's uneven-row CSV is declined at (0, 0). See the row and clump results below.

### Notes (not blocking)

- **N8 (carried over, now disclosed): sparse surveys on rolling ground can be metres out at unmeasured corners.** The README's worst case reproduces exactly: 5.539 m at node (40, 40), seed 30013, where the nearest reading is 12.9 m away. I judge this acceptable for a grid that no player can see:
  - The ground in that test rises and falls by 6 m, and nothing was measured near that corner.
  - The error builds up smoothly. In my sweep, nodes within 5 m of a reading were at most 2.01 m out, on ground with slopes up to about 20 degrees.
  - The README states the limit in bold, gives the figures and does not call the grid certified.
- **N9: the accuracy limit is only in the README.** The comment on `ImportResult.SurveyTerrain` does not mention it. Whoever connects the grid to a playable session should add it there. They should also consider showing which nodes are far from a reading.
- **N10: many sparse surveys are now declined.** The README's fall from 283 to 165 of 360 adds up from its own table. My sparse layouts show the same trend, from 2,389 to 1,646 of 2,880. Even level ground is declined, because the test depends only on where the readings are. Declining is safe, the trees stay usable, and the README says so plainly.
- **N11: the refusal message can puzzle a user.** A survey with 60 readings is told it needs "three or more ground positions spread in two directions". The node and the reason are correct. Wording such as "readings near this point are too bunched or one-sided" would be clearer.

## My accuracy sweep

I wrote a new generator with its own seeds: 18 layouts, 6 kinds of ground and 30 surveys each, with exact readings and again with errors up to 0.1 m. That is 6,480 surveys, run through all three versions. The ground was flat, a 15 degree slope, a hill foot, rolling (3 m up and down over 50 m), a 4 m dome or a 2.5 m bank. A "false step" is a height change between neighbouring nodes that is wrong by more than 2 m.

| Version | Accepted | Surveys with a false step | Largest step error | Largest height error |
|---|---:|---:|---:|---:|
| `5b898373` | 6,042 | 94 | 5.04 m | 7.75 m |
| `717597c3` | 4,785 | 138 | 5.28 m | 6.20 m |
| Reviewed commit | 3,506 | **0** | 1.53 m | 4.34 m |

**Well-covered plots** (2, 4 and 8 m plantations, 200 random trees in 40 x 40 m): all 1,440 were accepted.

| Layout | Worst height error, all six grounds |
|---|---:|
| 2 m plantation | 0.47 m |
| 4 m plantation | 1.01 m |
| 200 random trees | 2.08 m, on rolling ground |

On flat and evenly sloping ground, exact readings gave no measurable error. Errors of 0.1 m gave at most 0.16 m for the 2 m, 4 m and 200-tree layouts.

**Rows, belts and clumps** (360 surveys each)

| Layout | Accepted | Worst height error |
|---|---:|---:|
| Row wandering 0.6 m | 0 | none |
| Curved row | 0 | none |
| 4 m clump in a 20 m plot | 0 | none |
| Row wandering 2 m | 6 | 0.32 m |
| 4 m wide belt | 54 | 0.61 m |
| Two rows 2 m apart | 360 | 0.76 m |

The last three were judged only over their own narrow strip, where the readings do support a surface.

**README figures.** I rebuilt the two 125-tree clump rows of its table from the seeds given. All six entries matched to the last digit. The other rows were not rebuilt.

## Tests

Run in scratch copies of the upload suite. The unchanged copy passes 61/61.

| Break | Tests failed |
|---|---:|
| Grid code from `717597c3` | 3: both new tests and the changed close-pair test |
| Error bound removed | 7 |
| Absolute values removed from the error sum | 3 |
| Coordinate sort removed | 1 |

On `717597c3` the new tests report step errors of 2.367 m and 4.212 m, as the README says.

**The close-pair test is not weakened.** The survey it uses is unchanged. The required result went from "accepted and accurate" to "declined for amplifying error", which matches the new rule, and it fails if the bound is removed. The new tests check height and step against known ground, and each also requires a supported survey to be accepted, so declining everything would not pass.

## Scope and simulation

- Since `717597c3`, only `TerrainSurveyGrid.cs`, `SurveyTerrainTests.cs` and the README changed.
- The review branch differs from the reviewed commit only by `REVIEW.md` and `REVIEW-2.md`.
- In the source tree, only `SurveyTerrainReader.cs` calls the grid builder, and only the upload assembler calls that reader. Nothing reads `SurveyTerrain`. The simulation does not reach this code.
- The README does not describe the fallback as current behaviour.

## Commands rerun

From a scratch checkout of the reviewed commit, with SDK 8.0.133:

- UI Release build: 0 warnings, 0 errors.
- Core.Tests: 656/656.
- Frozen baselines, using the gate's own G3 check on that run: 9/9 exact.
- WoodlandImportUploads: 61/61.

## Not verified

- Not rerun: Terrain, WoodlandImport and WoodlandInspection (coordinator results), and ElevationGridRoutes, Phase1.Save.Tests and UnityBridge.Tests (builder results).
- The README's claim that canonical bytes match the base for absent, blank and partial columns was not rechecked. That code did not change in this repair.
- No browser, Unity, Windows or full 2D gate run.
- All survey data is synthetic. No real field survey was available.

INTEGRATION DECISION: APPROVED
