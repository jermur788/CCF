# Second independent review: survey elevation repair

- Commit reviewed: `717597c3358fab211306584cb0b76171ea71b646`
- Base: `adcad863742826ff692996126781e52c96be26cd`
- Previously reviewed: `5b898373f96eaef1e84e47f8d1814bbeacec3c7f`

The original defect F1 is fixed. The error bound is correct, and rows, belts and clumps are now declined. However, the repair added a second method, the equal-weight fallback, and that creates a new false surface. It puts cliffs and pits of 2 to 6 m into accepted grids on ordinary uneven ground, even when every reading is perfect.

## Findings

### F7. BLOCKING: the equal-weight fallback invents cliffs and pits

`src/Core/Terrain/TerrainSurveyGrid.cs`, lines 66 to 68.

When the distance-weighted fit exceeds the error limit at a node, the code fits one flat plane through every reading within 40 m, all counted equally. That plane ignores the local ground. The next node, 2.5 m away, still uses the local fit, so the two do not meet.

The error limit cannot catch this. It bounds the effect of errors in the readings, not the error from laying one flat plane over curved ground. The 2 m per metre check does not catch it either. With the nearest reading 10 m away it allows a 20 m difference.

**Short reproduction.** Flat ground at 100 m meets a 20 degree hill. The readings have no noise beyond rounding to 0.1 m. Upload as CSV:

```
tree_id,x_m,z_m,elevation_m
c1,0,0,
c2,40,0,
c3,0,40,
c4,40,40,
a,1.4,17.3,100
b,2.9,5.9,100
c,11.1,27.7,100
d,14.4,7.1,101.1
e,27,8.9,104.4
f,27.8,0.2,106.4
g,31.2,35.9,100
```

The grid is accepted. True ground at both nodes below is 100.00 m, and no reading is below 100 m.

| Node | Result |
|---|---:|
| (0, 35) | 99.43 m |
| (0, 37.5), 2.5 m further on | **97.01 m** |

**A full survey does it too.** The 60-tree survey at the end of this report has the same kind of ground, with every tree read. Node (0, 40) comes out at 97.26 m beside neighbours at 99.52 and 99.53 m. The previous commit gave 99.57 m at that node, so the repair made it worse.

**How common it is.** There were 100 seeded surveys per line, with exact ground heights rounded to 0.01 m. A "false step" is a height change between neighbouring nodes that is wrong by more than 2 m. "Ordinary" means between two nodes that both use the normal fit. "Fallback" means between a fallback node and an ordinary one.

| Layout, ground | Accepted | Used fallback | Ordinary false steps | Fallback false steps | Largest |
|---|---:|---:|---:|---:|---:|
| 125 trees in 25 natural clumps, 40 m plot, rolling 3 m over 50 m | 76 | 41 | 0 | 29 | 5.91 m |
| Same, flat ground meeting a 20 degree hill | 81 | 46 | 0 | 9 | 3.11 m |
| 160 trees in 40 clumps, 60 m plot, rolling 3 m over 50 m | 54 | 44 | 1 | 34 | 5.38 m |
| Same, rolling 2 m over 60 m | 60 | 50 | 0 | 13 | 3.69 m |
| 480 trees in 60 clumps, 60 m plot, rolling 3 m over 50 m | 83 | 19 | 0 | 9 | 3.82 m |
| 30 random trees, 40 m plot, flat meeting hill | 92 | 39 | 0 | 4 | 2.87 m |
| 60 random trees, 40 m plot, flat meeting hill | 100 | 3 | 0 | 2 | 2.26 m |
| 4 m plantation with 30% of trees read, rolling 3 m over 50 m | 100 | 8 | 0 | 4 | 5.61 m |
| Same, flat meeting hill | 100 | 8 | 0 | 4 | 2.19 m |
| 2 m plantation with 15% read, all four grounds | 400 | 0 | 0 | 0 | none |

Most bad nodes are near the plot edge or a corner, outside the ring of readings. A few are inside it. The nearest reading is often 9 to 15 m away, well inside the allowed 20 m. Users would see a successful result with no warning.

**What a fix needs.** The simplest safe repair is to remove the fallback and decline those surveys. The error limit alone still closes F1: with the fallback removed, only the close-pair test fails. If close pairs must still be accepted, use a method that stays local and joins smoothly to its neighbours. Then add a test on curved ground, such as the short CSV above, that checks both the height and the step between neighbouring nodes. The present close-pair test uses level ground, where a flat plane is always right, so it cannot see this.

### Notes (not blocking)

- **N7. The handoff does not mention this effect.** It says the fallback applies "if close points dominate". It also runs at ordinary corners with no close pair, as in the 60-tree example. Its before and after table reports no curved-ground results.
- **N8. The limit covers reading errors only, as the handoff says.** On rolling ground, sparse surveys can still be several metres out at unmeasured corners with the ordinary fit. This was so before the repair, and those errors change smoothly. It is worth one plain line in the handoff.
- N2, N4, N5 and N6 from the first review are now documented as agreed.

## What I checked and found sound

**F1 is closed for its whole class**

- The first review's CSV is declined at the first corner.
- 40 surveys per setting: single rows with 0 to 0.6 m of sideways wander, two rows 0.5 to 6 m apart, belts, clumps up to 8 m wide in a 20 m plot, L-shapes and curved rows. All were declined, apart from one of 40 surveys of a 5 m wide plot with 0.6 m of wander. Its error was 0.31 m from 0.1 m noise.
- On level and evenly sloping ground, no accepted grid had an error out of proportion to the noise. With 0.1 m noise the worst was 0.56 m, or 1.17 m with 0.3 m position noise added on a 22 degree slope.
- Plantations at 2, 2.5, 4 and 8 m spacing, and rows 8 m apart, were all accepted with the same errors as before.

**The algebra is right.** I wrote a separate solver using a different method (orthogonal projection) and compared 1,372,200 fitted nodes:

- largest height difference 0.0000000017 m
- coefficients sum to 1 within 0.000000000000005
- no accepted node exceeded the 10/3 limit, and no fallback was used where the normal fit was within it
- on level and sloping ground with exact positions, the error never exceeded the multiplier times the largest reading error

**Exact readings at a node** skip the limit safely. The node carries only its own reading error, and every other node must still pass. A belt lying exactly on grid nodes was declined.

**Gap code.** `-9999`, `-9999.0`, `-9999.00`, `-9.999e3` and a padded `-9999` gave the same grid as blanks in a partly filled column. `-9998.9999`, `-9999.0001` and `-999` were not treated as gaps.

**Order and culture.** 200 shuffles with new IDs under five number cultures gave one grid hash.

**The new tests catch breakage** (scratch copies, starting from 59/59)

| Break | Failed |
|---|---:|
| Error limit removed | 5 |
| Absolute values removed from the error sum | 5 |
| Fallback removed | 1 |
| Coordinate sort removed | 1 |
| -9999 rule removed | 1 |

**Scope.** Since the previous review only the two named source files, their tests and the handoff changed. The checked-out review branch differs from the reviewed commit only by `REVIEW.md`. In the source tree, only the upload assembler calls the terrain reader, only the reader calls the grid builder, and nothing reads `SurveyTerrain`. The simulation does not reach either file.

## Commands rerun

Run from a scratch export of the reviewed commit with SDK 8.0.133.

- UI Release build: 0 warnings, 0 errors. A first try in the review checkout failed because it has no `Assets` folder. The export supplied the two missing files.
- WoodlandImportUploads: 59/59.
- Core.Tests: 655/656 in the full run. The one failure was a pinned species asset missing from my cut-down export. With that file supplied, that test passed when rerun alone. I did not repeat the full run.
- Frozen baselines, using the gate's own G3 check on that run: 9/9 exact.

## Not verified

- I did not rerun Terrain, WoodlandImport or WoodlandInspection (coordinator results), or ElevationGridRoutes, Phase1.Save.Tests or UnityBridge.Tests (builder results).
- No browser, Unity, Windows or full 2D gate run.
- All survey data is synthetic. No real field survey was available.

## The 60-tree survey

Use the header `tree_id,x_m,z_m,elevation_m`, then one row per line:

```
c1,0,0,
c2,40,0,
c3,0,40,
c4,40,40,
t0,3.4,5.2,100
t1,28.8,12.7,104.1
t2,19.3,9.6,102
t3,8.9,0.8,100.8
t4,27,8.9,104.4
t5,13.1,19,100
t6,7,3.3,100
t7,21,6.8,103.1
t8,13,12.1,100
t9,29.3,7.7,105.3
t10,35.2,7.1,107.2
t11,7.6,10.4,100
t12,25.4,17.7,102.1
t13,38,31.6,102.8
t14,27.8,0.2,106.4
t15,25.6,33.2,100
t16,31.4,36.8,100
t17,18.7,4,103
t18,35.7,29.2,102.7
t19,22.3,17.1,101.3
t20,38.1,31.4,102.9
t21,33.4,14.5,105.1
t22,15.8,16.9,100
t23,27.1,14.1,103.3
t24,28.8,21.9,102.2
t25,23.8,25.7,100
t26,9.4,11,100
t27,21.1,36.3,100
t28,37.6,18.3,105.5
t29,27.3,1.6,106
t30,11.6,17.3,100
t31,13,26.8,100
t32,23.3,19.8,101
t33,27.6,10.2,104.3
t34,24.6,17,102
t35,11.1,23.8,100
t36,29.8,12.2,104.5
t37,9.6,3.8,100.4
t38,13.7,33.1,100
t39,34.7,8.4,106.7
t40,30.5,23.9,102.3
t41,2.9,5.9,100
t42,16.5,39.8,100
t43,23.8,20.4,101
t44,15.7,22.4,100
t45,6.4,17.4,100
t46,1.9,20.7,100
t47,5.5,20.8,100
t48,18.4,6.6,102.3
t49,31.2,35.9,100
t50,29.3,16.9,103.4
t51,29.6,11.8,104.5
t52,10.8,0,101.5
t53,36,37.2,101.1
t54,1.4,17.3,100
t55,22.6,4.5,104
t56,23.7,18.9,101.3
t57,11.1,27.7,100
t58,14.4,7.1,101.1
t59,10.3,23.5,100
```

INTEGRATION DECISION: NEEDS CHANGES
