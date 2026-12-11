# CCF Multi 2D — Local Survey & Drone-LiDAR Uploads V1 — Plan (Part 1)

- **Spec ID:** `SPEC-multi-2d-local-survey-drone-lidar-uploads-V1`
- **Base Commit:** `f40a51020baaa2e97ea0e99495bbdc86815edec7` (`origin/integration/2d-sim`)

## Approach

Add small, focused files under `src/Core/WoodlandImport/Uploads/` that produce the existing `WoodlandImportStand` and hand it to the existing `WoodlandImportValidator`, so readiness, caps, duplicate ids, boundary containment and Simulated refusal follow exactly the Importer V1 rules. Nothing in Importer V1 or Inspection is edited.

| File | Responsibility |
|---|---|
| `UploadContracts.cs` | `WoodlandUploadFormat`, `LocalWoodlandUploadChoices`, `UploadGeoOrigin`, `LocalWoodlandUploadResult`, `UploadIssueCodes`. |
| `DelimitedTextTable.cs` | Internal RFC 4180 CSV/TSV parser with a row cap; refuses malformed quoting and field-count mismatches. |
| `UploadReaderSupport.cs` | Internal shared rules: strict UTF-8, header map, unknown-unit refusal, finite numbers, status/provenance tokens; stand assembly (request boundary, declared-hash verification, attribution, ordinal sort, translation-only normalisation, validator). |
| `GenericTreeListCsvReader.cs` | Field-survey tree list reader. |
| `DroneLidarItdReader.cs` | ITD GeoJSON/CSV reader with remote-sensing provenance and caveats. |
| `LocalWoodlandUploadService.cs` | Bounded stream read, SHA-256, format detection, zip plot discovery, reader dispatch, inspection projection, never-throw guard. |

## Reuse (read-only)

`IWoodlandImportReader`, `WoodlandImportRequest/Result/Options`, `ImportField<T>`, `FieldEvidence`, `ImportValidationIssue`, `WoodlandBoundary`, `LocalCoordinateNormalizer`, `WoodlandSpeciesMapper`, `WoodlandImportValidator` (incl. `CompareIssues`), `WoodlandImportSerializer.ComputeSha256Hex`, `DarwinCoreArchiveReader`, `IntegrateMarteloscopeReader` (+ internal `TryExtractPlotSurveyId`, same compilation unit), `WoodlandInspectionProjector`.

## Key trade-offs

- **Second horizontal axis.** Upload columns use the game's ground-plane naming (`x_m`, `z_m`); the importer type stores it in `LocalPoint2D.YM`. `y_m` is accepted as the same axis; both together are refused.
- **Remote-sensed values are Observed with a note**, derived values Inferred. The validator admits Inferred DBH/species as present (it only blocks Missing); a Warning makes this visible and the admission question is raised for the owner.
- **GeoJSON units must be declared** because plain GeoJSON is longitude/latitude degrees and small local plots can look like valid degrees.
- **Caps cannot be loosened** by callers so a local upload is never larger than a built-in import.

## Verification

Standalone `tests/Core/WoodlandImportUploads` console exe (compiles only `src/Core/WoodlandImport/**/*.cs` plus its own files), run twice for identical counts and digest; Importer V1 and Inspection suites re-run unchanged; file-fence audit.
