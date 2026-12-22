# Independent terrain review, round six

VERDICT: APPROVED

Reviewed `ad582821d5a59bb450f47599060763d5dc576ee3` against base `85037cb5ee51a8d8baba12e17c27389ad06a5d62` and the terrain packet. Compared this round with `8d224e60b30b122ff97db89660d75a7de66a214f` and the review at `475a2c53da2f267afa7a52196919bbabadc7b099`.

## Earlier findings

| ID | Status | Evidence at reviewed revision |
|---|---|---|
| R14 | Resolved | TerrainAsciiGridReader.cs lines 191 and 213 warn against matching by hand and require checking the source before fill. Both policies refused the ambiguous file. Editing the header gave two fills and 126 m in the south-west. Re-exporting with −9999 marking only the actual gap gave one fill and preserved 123.456 m. |
| R15 | Resolved | HANDOFF.md lines 210–225 distinguish the two ranges. Both policies refused 16384.001 versus 16384.002 with zero gaps and fills. Both round to 16384.001953125 in single precision. See sweep below. |
| N6 | Resolved | TerrainImportResult.cs lines 46–98 distinguish unavailable zeros, valid zeros and partial counts. Header rejection uses zero defaults. Sample refusal retains the accepted origin and count so far. |
| N7 | Resolved | AsciiReaderTests.cs lines 217–230 now give the actual endpoints. Modulo 503000 minus 3000 spans −3000 through 499999 mm before repeating. Exact gaps are excluded. |
| N8 | Resolved | GeneratorTests.cs lines 202–211 label the sample correctly. Seven widths × three lengths × three seeds give 63 cases. |
| N9 | Resolved | TerrainGenerator.cs lines 66–69 describe trigonometry outside the node loop. Non-cardinal gullies and plane each calculate the direction. Cardinal branches use constants. |
| N10 | Resolved | TerrainGenerator.cs lines 25–30 and HANDOFF.md line 122 distinguish fitted and local aspect and qualify precision. At zero slope with 0.3 m bumps the fit was null and the corner was 263.44653727387475°. At 0.0000005° without bumps both were null. At 8° both fits were 180°. |
| N11 | Resolved | HANDOFF.md lines 257–265 and 286–294 distinguish targeted refusals from corruption checks. RegressionTests.cs checks result shape, mixed outcomes and JSON acceptance agreement without claiming a correct independent interpretation of each mutation. |

## New findings

No blocking findings. The revised recovery advice preserves source measurements. A sentinel outside the near-match rule but inside the elevation limits can still become terrain. The handoff explains this limitation and recommends comparing the source gaps as well as the extrema.

## Notes

- **N12** · HANDOFF.md lines 154–155 say the slope rises downhill. Say that elevation falls by tan(slope) per horizontal metre downhill. The example uses the correct absolute relief, about 21.95 km, and the aspect convention is clear elsewhere.
- **N13** · TerrainElevationGrid.cs lines 41–45 put “anything beyond this is refused” directly after the approximate 11 km real-ground range. Name the 20 km validation limit in that sentence. The constant immediately below and the handoff give the correct limit.

## Independent checks

- Inspected the production diff across nine files. Outside comments and whitespace, only nine diagnostic string sites changed. Conditions, interpolated values, issue codes, calculations and public signatures are unchanged. Reviewed messages for ASCII and JSON parsing, stream failures, bounds, options, generation and contours against their guards. Checked the handoff and API descriptions against the query, fit, generation, fill, contour and snapshot paths. No unsafe recovery instruction found.
- Cloud SDK 8.0.133, standalone Release build with four workers, node reuse and shared compilation disabled. Zero warnings and errors. **65/65** in 4.4 seconds across eight suites. Grid 9, generator 9, ASCII 12, DTO 3, contours 10, snapshot 3, hygiene 4, regression 15.
- Rebuilt current tests against previous production sources after forcing recompilation. **63/65**, only R11's ambiguity check and R14's warning failed. Inserting advice to make NODATA_VALUE match while retaining the current warning and re-export advice gave **64/65**, only R14 failed. Other test edits change descriptions and comments only.
- Separate Release probe built with zero warnings and errors. Seven ASCII cases under both policies gave 14 results. Six slope and bump combinations checked local and fitted aspects. Checked 20,000,000 adjacent millimetre pairs and 2,000,000 adjacent centimetre pairs from 0 to 20,000 m. Found 1,764,608 millimetre collisions, first at the R15 pair, and zero centimetre collisions. Negative values follow by sign symmetry. Half spacing at −9999 and 100 was 0.00048828125 and 0.000003814697265625 m respectively. Against zero, 7e−46 refused and 7.01e−46 passed under both policies. Removed the dedicated cloud directory.
- All 21 changed files across 12 feature commits stayed inside the three allowed directories. Base diff passed git diff --check. Found 12 Executed-By trailers and no personal identifiers, email addresses, home paths or conflicting rack terminology in the changes or messages. No grid type or namespace reference elsewhere in tracked lab source. This search supplements H-03, which has no outside sources in the standalone archive.

## Limits

Builder-reported only on the final code commit: Core Release zero warnings and errors, Core.Tests 538/538. Did not rerun those gates, independently compare saves or frozen baseline bytes, repeat earlier performance and mutation campaigns, or test a measured raster, other platforms, Unity, browser or integration. No push or merge. This review changes only this report.
