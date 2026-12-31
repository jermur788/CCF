# Independent review: survey elevation and the terrain grid

- Commit reviewed: `5b898373f96eaef1e84e47f8d1814bbeacec3c7f`
- Base: `adcad863742826ff692996126781e52c96be26cd`

The wiring is additive, tidy and accurate on full surveys. One defect blocks it: when the readings come from a single tree row that is a few centimetres out of line, the importer returns a confident ground surface that is wrong by metres.

## Findings

### F1. BLOCKING: a nearly straight row of readings produces an invented slope

`src/Core/Terrain/TerrainSurveyGrid.cs`, `TryFit` (the `determinant <= 1e-6 * ...` test).

The code comment and the handoff say that a line or very narrow strip cannot support a surface. The test only rejects a line that is almost mathematically perfect. A real planted row wanders by 5 to 30 cm. The fit then divides ordinary reading noise by that tiny sideways spread and carries the result up to 20 m sideways. The 2 m per metre check does not catch it, because its allowance also grows with distance.

**To reproduce.** Upload this as a CSV. The ground is level to within 10 cm.

```
tree_id,x_m,z_m,elevation_m
w1,0,0,
w2,0,28,
e1,30,0,
e2,30,28,
r1,15.0,0,100.0
r2,15.1,4,100.1
r3,15.0,8,100.0
r4,15.1,12,100.1
r5,14.9,16,100.0
r6,15.1,20,100.1
r7,15.0,24,100.0
r8,15.0,28,100.1
```

- Result: a successful grid with heights from 88.21 m to 111.89 m. At mid-length it reads 91.53 m on the west edge and 108.65 m on the east edge, a 31 degree hillside on level ground.
- The same row with every `x_m` at exactly 15 is correctly declined ("spread in two directions").

**How common it is.** Repeated random surveys, with noise as standard deviations:

| Survey | Line jitter / reading noise | Accepted | Typical (median) worst error | Largest |
|---|---|---|---|---|
| 30 x 30 m plantation, readings on one middle row | 0.05 / 0.02 m | 40 of 40 | 3.1 m | 7.6 m |
| Same | 0.1 / 0.1 m | 25 of 40 | 7.5 m | 13.5 m |
| Same | 0.3 / 0.1 m | 39 of 40 | 2.7 m | 6.2 m |
| Five trees of one row | 0.05 / 0.02 m | 25 of 40 | 4.1 m | 29.1 m |
| 8-tree shelterbelt in a surveyed 20 m wide boundary, level ground, **every tree read** | 0.1 / 0.05 m | 56 of 60 | 2.6 m | 7.2 m |
| 30-tree shelterbelt, same boundary, every tree read | 0.3 / 0.1 m | 59 of 60 | 2.2 m | 6.8 m |

This is realistic input (one row read, or a hedgerow or shelterbelt) and the result is marked as a success with no warning.

A small clump read inside a larger plot is a milder form of the same problem. A 2 x 2 group of trees 2 m apart with 0.3 m noise was accepted in 12 of 40 runs, with a median worst error of 2.7 m and a largest of 6.8 m.

**What a fix needs.** Judge the sideways spread against how far the fit is carried to the node, or limit how much the fit can multiply reading noise. Fix the whole class (row, short row, clump). Add tests with an uneven row and with a shelterbelt inside a boundary, and keep the good results listed below. The existing test uses only a perfect diagonal line, so it passes while this is broken.

### Notes (not blocking)

- **N1. A column made up entirely of a gap code is accepted.** With `-9999` (also `-999`, `-99` or `9999`) in every row, the result is a successful level surface at that height. Mixed with real heights, the same codes are declined. The handoff asks users to clear gap codes first. Declining a survey whose readings are all one well-known gap code would be a cheap addition to the F1 repair.
- **N2. Zero used as a gap code on low ground cannot be told from a height.** With half the plot at 0 and the rest near 5 to 7 m, a surface from -0.03 m to 7.01 m is accepted. Worth one line in the handoff.
- **N3. The row-order test does not prove what its name suggests.** Trees are already sorted by ID, and the test keeps the same IDs, so removing the sort in `SurveyTerrainReader` still gives 52/52. The code itself is right: 24 shuffles with new IDs gave one hash. Shuffle the IDs in the test too.
- **N4. `NaN`, `nan`, `NULL`, `null` as text, `-` and `#N/A` decline the whole surface.** That is safe and the message is clear, but common survey tools write these words for a blank.
- **N5. A diagonal or L-shaped plot is often declined**, because every corner of the bounding rectangle needs a reading within 20 m. This is documented and safe.
- **N6. Very rough readings can be declined.** At 0.5 m noise with trees 1 to 2 m apart, a minority of plots were declined on most ground, and 3 of 4 for 2 m rows on a 45 degree slope. At 0.3 m noise the only refusals were 3 of 10 dense plots crossing a sudden 2 m step.

## What I checked and found sound

**Accuracy on full surveys** (5 to 60 m plots, a circular plot, 2 m rows; 4 to 30 random surveys each)

- Planes, including 45 degrees: worst error 0.01 m with no noise. This includes the space between trees, edges and corners.
- Rolling ground: typical (RMS) error 0.02 to 0.14 m, worst 1.29 m inside a plot.
- With 0.3 m noise on a plane: typical error 0.16 to 0.25 m, so noise is not amplified when readings are well spread.
- A 3 m bank and a sudden 2 m step are smoothed but accepted without noise. A step can be about 2 m out right beside it, which a 2.5 m grid cannot avoid.

**Input handling**

- Decimal commas, thousands separators, units in the cell, infinity, `1e999`, hexadecimal and true/false or list values never become heights.
- Conflicting readings at one spot are declined, including `-0` against `0`.
- A treetop `Z`, a third GeoJSON ordinate and a drone `elevation_m` are never read as ground. `z_m` stays horizontal.
- No exception escaped, including with no positions, one tree, spans of `1e300`, a 1 mm span, or an origin of 100,000,000 m. Trees outside the boundary are refused by the existing inventory rule.
- 600 trees in 24 random orders with new IDs, under three number cultures, gave one identical grid hash.

**No drift**

- 400 random uploads (with and without elevation columns, junk and gap codes) gave identical canonical hashes and identical general JSON on base and head. This also shows positions, order, IDs and counts are unchanged.
- The new property is left out of JSON. It does take part in record equality, so a result with terrain differs from one without. A plain copy stays equal. No consumer in `src/Ui` compares these records or sends one out directly.

**Speed at the import limits.** 20,000 trees took 0.4 to 2.1 s in total, against about 0.2 s without elevation. 3,000 trees took 0.12 s.

**Scope**

- Only permitted paths changed. There is no UI, save, growth, thinning or cost change.
- Stopping at `ImportResult.SurveyTerrain` meets "engine/import layer only", and the handoff says plainly that players cannot see it yet.
- The three test projects that link the importer sources were updated. The UI project gets them through Core.

**Hygiene allow-list.** The two added files are the only new users of the terrain module. The rule still requires an exact match: adding a stray terrain reference elsewhere made H-03 fail.

**Do the new tests catch breakage?** Eight deliberate breaks in scratch copies, starting from 52/52:

| Break | Failed |
|---|---|
| Result wiring removed | 9 |
| X and Z swapped | 3 |
| 20 m gap limit loosened | 1 |
| 2 m per metre check removed | 1 |
| Spread check removed | 1 |
| Drone `elevation_m` accepted | 1 |
| Exact reading at a node not kept | 1 |
| Point sort removed | **0** (N3) |

## Commands rerun on this commit

All ran from a scratch export of the commit with SDK 8.0.133.

- UI Release build: 0 warnings, 0 errors.
- Core.Tests: 656/656. A first run gave 649/656 because my cut-down export lacked the P0 lab fixtures and Git history. All seven failures were those missing files. With them supplied, everything passed.
- Terrain: 83/83. WoodlandImportUploads: 52/52.
- Frozen baselines, using the gate's own G3 check: 9/9 exact.
  1. Single-area Model 0
  2. Multi-area 0/0/0/0
  3. Multi-area 0/0/1/0 (Crown C2)
  4. Stage 4 1/1/1/0
  5. Stage 5 1/1/1/1
  6. Stage 5 5.0 m purity
  7. Phase 2 Q6 (1/1/1/1/1 against 1/1/1/1/0)
  8. P0 Core binary
  9. MA-1-MIXED 30-year fingerprint

## Not verified

- I did not rerun WoodlandImport, WoodlandInspection, ElevationGridRoutes, Phase1.Save.Tests or UnityBridge.Tests. Their results are the builder's.
- I did not run the full 2D gate, any browser test, Unity or Windows.
- All survey data here is synthetic. No real field survey was available.

INTEGRATION DECISION: NEEDS CHANGES
