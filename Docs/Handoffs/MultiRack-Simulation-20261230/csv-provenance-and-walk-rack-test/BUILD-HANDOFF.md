# CSV provenance and walk-rack tests

Built from `1cf947268932c295a79ccb07ac8000fd2890a037` for independent review. Evidence is in the Files CCF verification folder `Verification/csv-walk-20261230-YFluii`.

## Tree lists

For CSV and TSV, an empty or whitespace-only cell in a present `provenance` column now gives supplied species, position, DBH, height, crown radius and status `Inferred`. Each field records “Provenance is Unknown because the provenance cell was blank.” Existing axis, conversion and deadwood notes survive. Blank measurements remain `Missing`. An absent column still defaults to `Observed`. Explicit tokens and refusals are unchanged.

The enum has no `Unknown`, and `WithProvenance(Missing)` discards values. The drone reader already defaults blank declarations to `Inferred`. No other reader in Uploads had this defect. Outside scope, `IntegrateMarteloscopeReader.ParseDeclaredProvenance` still defaults blanks to `Observed`.

Readiness treats supplied inferred and observed values alike. Inspection retains the notes. The upload UI counts these fields as estimates and labels them “Estimated, not measured” even though their origin is unknown. UI, simulation and saves are unchanged.

## Walk-rack

Both original widths failed at `crop`. The December 21 assertion in `e1c8f8ccd` assumed the engine and display forms matched. On December 30, `6a21484dc` introduced [deterministic Stand Map variants](../25d-sitka-subtle-variations/BUILD-HANDOFF.md). The tutorial still suggests R1-99. Its engine form is `CropInterior` and its `/subtle` roll of 26 selects `HighFork` in the 16–47 range. The driver now checks both forms exactly for all four examples. R1-93 and R1-122 remain `Wolf`, and R2-13 remains `Forked`. The shared `play()` interface and timeouts are unchanged.

## Verification

- The two new tests failed on the original reader (41/43) and passed with the fix (43/43). The survey API passed 160/160. A mixed-row HTTP check confirmed six inferred counts and notes, retained values and read-only inspection.
- An in-memory mutation reporting `CropInterior` on the Stand Map failed at the R1-99 display assertion. The selection suite passed 16 checks. All four headless browser and simulated bridge journeys passed at 1920 and 1280 with zero console, page, HTTP, WebGL or overflow errors.
- Release build on SDK 8.0.133 had zero warnings and errors. The module graph passed for 63 modules. Frozen DLL SHA-256 remained `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- No Unity or desktop player run. The separate 50-year driver was syntax-checked only.
