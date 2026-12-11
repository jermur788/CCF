# IMPLEMENTATION HANDOFF — Local Survey & Drone-LiDAR Uploads, Part 1 (engine readers)

```text
IMPLEMENTATION HANDOFF
Task: Local Survey & Drone-LiDAR Uploads — Part 1: Isolated Pure-.NET Engine Readers
Worker: anthropic/claude-opus-5-5 (effort high)
Role: Primary builder
Branch: feat/multi-2d-local-survey-drone-lidar-readers-p1-20261211-v1
Base: f40a51020baaa2e97ea0e99495bbdc86815edec7 (origin/integration/2d-sim at task start)
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360 (origin/main)
HEAD: implementation commit d91cc93f450fe11c39663c5d9cb3882cca7c5f02; this handoff is the following commit
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261211/local-survey-drone-lidar-p1/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: the commit that adds this file (child of d91cc93f)
EXTERNAL EVIDENCE ARCHIVE: none (gate outputs quoted below)
```

## WHAT CHANGED

- New namespace `SitkaP1.Core.WoodlandImport.Uploads` (pure BCL: System.Text.Json, System.IO.Compression via the existing reader, IncrementalHash SHA-256, InvariantCulture; zero NuGet packages):
  - `GenericTreeListCsvReader : IWoodlandImportReader` — UTF-8 CSV/TSV field-survey tree lists.
  - `DroneLidarItdReader : IWoodlandImportReader` — external ITD exports (GeoJSON FeatureCollection of Points, or CSV); refuses `.las`/`.laz`/`LASF`.
  - `LocalWoodlandUploadService` — stream + file name + optional options/choices → `LocalWoodlandUploadResult` (format, stream SHA-256, plot list, import result, Year-0 inspection). Never throws.
  - Internal helpers: RFC 4180 parser (`DelimitedTextTable.cs`) and shared parsing/stand assembly (`UploadReaderSupport.cs`).
- New standalone offline test exe `tests/Core/WoodlandImportUploads` (38 tests in 3 suites, deterministic digest).
- New spec `specs/multi-2d-local-survey-drone-lidar-uploads-v1/` (spec, plan, tasks, requirements checklist).

## FILES CHANGED

All additions; no existing file modified.

- `Tools/MultiRackSitkaP1Lab/src/Core/WoodlandImport/Uploads/{UploadContracts,DelimitedTextTable,UploadReaderSupport,GenericTreeListCsvReader,DroneLidarItdReader,LocalWoodlandUploadService}.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core/WoodlandImportUploads/{SitkaP1.WoodlandImportUploads.Tests.csproj,Program.cs,TestRunner.cs,UploadFixtures.cs,GenericTreeListCsvReaderTests.cs,DroneLidarItdReaderTests.cs,LocalWoodlandUploadServiceTests.cs}`
- `specs/multi-2d-local-survey-drone-lidar-uploads-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}`
- `Docs/Handoffs/MultiRack-Simulation-20261211/local-survey-drone-lidar-p1/{IMPLEMENTATION-HANDOFF.md,routing-ledger.jsonl}`

## SERIALIZED UNITY FILES TOUCHED

- None.

## PLAYER-FACING RESULT

- None yet. Part 1 is engine-only and is not wired into `/multi`, UI or saves.

## SIMULATION / SAVE IMPACT

- None. No simulation, save, `MultiAreaContinuation` or `AnnualPipeline` code touched.

## ASSETS ADDED OR MODIFIED

- None. All test fixtures are built in code (no binary fixture files).

## DESIGN NOTES

- **Validator reuse.** Both readers build an ordinary `WoodlandImportStand` and call the existing `WoodlandImportValidator.Validate`, so readiness precedence, caps, duplicate-id refusal, boundary containment (no clamping), non-positive DBH/height refusal and `SimulatedFieldAtYearZero` are exactly Importer V1's. A `provenance`/`dbh_provenance`/`species_provenance` value of `simulated` is carried into the field so that the validator refuses it with its standard code.
- **Axes.** Upload columns are `x_m` and `z_m` (game ground plane); `y_m` is accepted as the same second axis. Stored in `LocalPoint2D.YM` (the importer's "+Y north" axis). Both columns together are refused.
- **Units.** Only `dbh_cm`, `dbh_mm` (÷10, recorded), `height_m`, `crown_radius_m`, `crown_area_m2` (ITD) are read. A column named exactly `dbh`/`height`/`diameter`/`crown_radius`/`crown_diameter`/`crown_width`/`crown_area` or one of those followed by `_<unit>` that is not supported is refused; descriptive columns like `crown_class` are kept as `upload:<name>` attributes.
- **Remote-sensing provenance.** ITD position, height and supplied crown radius are `Observed` with the note "remote-sensed canopy detection (external ITD export)". Crown radius from area is `Inferred` (equivalent-circle assumption) with the formula in `FieldEvidence.Note`. DBH/species default `Inferred`; `Observed` only when declared field-verified. Status, if supplied, is `Inferred`. Age is always `Missing`.
- **GeoJSON units must be declared** (`crs` naming a projected CRS, or `"coordinate_units": "metres"`), because RFC 7946 GeoJSON is longitude/latitude degrees and a small plot's metre values can look like valid degrees. Geographic CRS names are refused.
- **Hash.** The service hashes exactly the bytes read; every reader recomputes from the same bytes; the service cross-checks the stand's `ArchiveSha256` equals the stream hash. A caller-declared hash (via `AttributionOverride`) is only verified, never stored as fact.
- **Caps.** Effective caps are `min(caller, Importer V1 default)`, so callers can tighten, not loosen. A seekable stream whose remaining length exceeds the cap is refused before reading; otherwise at most cap + 1 bytes are read. Zip uploads reuse `DarwinCoreArchiveReader`'s declared and streamed uncompressed-size caps (zip-bomb safety).
- **Plot selection.** For Darwin Core zips the service lists plot ids (existing `IntegrateMarteloscopeReader.TryExtractPlotSurveyId`, internal but in the same compilation unit) before import. More than one plot without `TargetPlotId` returns `PlotSelectionRequired` plus the list; nothing is merged.
- **Inspection.** `WoodlandInspectionProjector.Project(importResult)` is called unchanged; unknown upload issue codes fall back to the issue message in the blocker checklist and notes.

## MUST-NOT-CHANGE HASHES / ANCHORS

- Importer V1 suite 29/29 and Inspection suite 20/20 unchanged (verified below). No existing source edited.

## INTENTIONALLY CHANGED HASHES / ANCHORS

- None. New digest for the new suite: `f6c71128735415d2278bc52deae7060a181b5e6fc241a57e7504f677300f70f3` (Windows desktop SDK 8.0.134).

## VERIFICATION RUN

Environment: Windows desktop, Git Bash, user-local .NET SDK `8.0.134` (`dotnet --version` printed `8.0.134`; `global.json` pins 8.0.133 with `latestPatch` roll-forward). Not the Linux `/usr/bin/dotnet` gate host. All commands from `Tools/MultiRackSitkaP1Lab`, one build at a time, `-m:1 --disable-build-servers` on every restore and build; `dotnet test` not used.

1. `dotnet restore tests/Core/WoodlandImportUploads/SitkaP1.WoodlandImportUploads.Tests.csproj -m:1 --disable-build-servers`
2. `dotnet build tests/Core/WoodlandImportUploads/SitkaP1.WoodlandImportUploads.Tests.csproj -c Release --no-restore -m:1 --disable-build-servers`
3. `dotnet run --project tests/Core/WoodlandImportUploads/SitkaP1.WoodlandImportUploads.Tests.csproj -c Release --no-build --no-restore` — twice
4. Same restore/build/run for `tests/Core/WoodlandImport/SitkaP1.WoodlandImport.Tests.csproj` and `tests/Core/WoodlandInspection/SitkaP1.WoodlandInspection.Tests.csproj`
5. `git diff --name-only origin/integration/2d-sim...HEAD`, `git diff --check origin/integration/2d-sim...HEAD`

## VERIFICATION RESULTS

Uploads build: `build-exit=0`, `0 Warning(s)`, `0 Error(s)`.

Uploads run 1 (exit 0):

```text
SUITE csv-reader: 16/16 passed, 0 failed
SUITE itd-reader: 12/12 passed, 0 failed
SUITE upload-service: 10/10 passed, 0 failed
TOTAL: 38/38 passed, 0 failed
DIGEST: f6c71128735415d2278bc52deae7060a181b5e6fc241a57e7504f677300f70f3
```

Uploads run 2 (exit 0): identical lines; full stdout of run 1 and run 2 byte-identical (`diff` empty).

Importer V1 (unchanged; its glob now also compiles `Uploads/**` and its hygiene test scans it): build `0 Warning(s)`, `0 Error(s)`; run exit 0:

```text
SUITE qualified: 4/4 passed, 0 failed
SUITE synthetic: 25/25 passed, 0 failed
TOTAL: 29/29 passed, 0 failed
```

Woodland Inspection (unchanged; also compiles `Uploads/**`): build `0 Warning(s)`, `0 Error(s)`; run exit 0:

```text
SUITE catalogue: 4/4 passed, 0 failed
SUITE determinism: 2/2 passed, 0 failed
SUITE hygiene: 1/1 passed, 0 failed
SUITE projection: 5/5 passed, 0 failed
SUITE synthetic: 8/8 passed, 0 failed
TOTAL: 20/20 passed, 0 failed
```

Fence audit: `git diff --name-only origin/integration/2d-sim...HEAD` lists only the four allowed prefixes (17 files at the implementation commit plus the 2 handoff files). No `bin/`/`obj/` output tracked (covered by `Tools/MultiRackSitkaP1Lab/.gitignore`). `git diff --check` result and post-push ref SHAs are recorded in the builder's final report.

SPEC CONFORMANCE (SPEC REQUIRED only): PASS for LU-REQ-01..23 by the tests named in `checklists/requirements.md`; NOT independently reviewed.

## REMAINING VERIFICATION GATES

- Independent review of the feature branch.
- `SitkaP1.Core.csproj` default glob also compiles `Uploads/**`; that project needs the `.p0ref` P0 binary (`build-p0-core-ref.sh`), which this packet forbade running, so the `SitkaP1.Core` / Core.Tests / UI builds were **not** run here. Uploads uses only BCL types already used by Importer V1 and Inspection, so no conflict is expected, but it is unverified.
- Linux `/usr/bin/dotnet` gate host run (digest comparability is only claimed for the same SDK/configuration).
- No Unity, runtime, rendered or browser verification (none applies to this engine-only part).

## KNOWN LIMITATIONS

- Delimiter detection is tab or comma only; semicolon CSVs are refused (missing required column).
- An ITD CSV is auto-detected only when it has a marker column (`crown_area_m2`, `dbh_provenance`, `species_provenance`, `detection_source`); otherwise it reads as a field tree list unless `DeclaredFormat = DroneLidarItdCsv` is passed. A plain ITD CSV uploaded without that choice would get field-survey `Observed` provenance and no remote-sensing caveat.
- GeoJSON tree crowns as Polygons, MultiPoint, CRS reprojection and point clouds are not supported (refused, never guessed).
- The geographic-CRS deny list (CRS84, EPSG 4326/4258/4979/4269) is a simplification; another geographic CRS named in `crs` would be accepted as metres. Assumption flagged for review.
- Darwin Core zips go through the existing `IntegrateMarteloscopeReader`, which applies its Integrate+/INRAE default attribution to any zip; a non-Integrate+ Darwin Core zip would carry that attribution. Pre-existing behaviour, not changed (closed importer).
- The understorey-omission caveat is a general, widely reported property of canopy-based individual-tree detection; no specific detection-rate figure is claimed.

## UNRELATED WORK PRESERVED

- Worktree was clean at start; no unrelated files touched. `main` and `integration/2d-sim` not pushed, merged or rewritten.

## DECISIONS NEEDED

- **Inferred DBH/species admission.** The existing validator blocks only Missing values, so an ITD export with Inferred (allometric) DBH and Inferred species, a boundary and supplied status can reach `CandidateForSimulationIntegration`. Part 1 keeps validator semantics and adds an `InferredMeasurementsPresent` Warning. Owner to decide whether Inferred DBH/species should instead block admission (would need a validator option or a reader-side blocker).
- **ITD status.** ITD exports rarely carry status, so most ITD stands stay InventoryOnly via `MissingVitalStatus`. Confirm that this is the intended honest default.

## WORKER ASSESSMENT

Ready for review: Yes (engine-only; SitkaP1.Core/UI build not run per packet restrictions).

## RECOMMENDED NEXT STEP

- Independent review of `feat/multi-2d-local-survey-drone-lidar-readers-p1-20261211-v1`, then owner decision on Inferred-value admission before Part 2 (`/multi` wiring).
