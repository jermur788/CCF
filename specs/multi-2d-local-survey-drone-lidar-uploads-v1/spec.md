# CCF Multi 2D — Local Survey & Drone-LiDAR Uploads V1 — Specification

- **Spec ID:** `SPEC-multi-2d-local-survey-drone-lidar-uploads-V1`
- **Feature ID:** `multi-2d-local-survey-drone-lidar-uploads-v1`
- **Status:** `IMPLEMENTING — Part 1 (isolated pure-.NET engine readers) implemented on feat/multi-2d-local-survey-drone-lidar-readers-p1-20261211-v1; awaiting independent review`
- **Authority:** the coordinator task packet "Local Survey & Drone-LiDAR Uploads — Part 1: Isolated Pure-.NET Engine Readers" (2026-12-11). This spec records that packet; it does not add product requirements.
- **Base Commit:** `f40a51020baaa2e97ea0e99495bbdc86815edec7` (`origin/integration/2d-sim`)
- **Canonical Context Commit:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (`origin/main`)
- **Part 1 Branch:** `feat/multi-2d-local-survey-drone-lidar-readers-p1-20261211-v1`
- **Scope boundary:** Part 1 is pure BCL engine code plus a standalone offline test executable. It is **not** wired into `/multi`, the UI, saves, `MultiAreaContinuation` or `AnnualPipeline`.

---

## 1. Purpose

Let a player bring their own woodland into the 2D simulator from a local file: a field-survey tree list, an individual-tree-detection (ITD) export made from drone LiDAR or photogrammetry by another tool, or an Integrate+ Darwin Core zip. Part 1 builds only the readers and the upload service; it reuses the closed Woodland Importer V1 contracts, validator and the Woodland Inspection projector read-only.

## 2. Locked honesty rules (Woodland Importer V1 Option A)

1. Every measured or detected tree is retained. Unsupported living species, missing required measurements or a missing surveyed boundary give `WoodlandReadiness.InventoryOnly`. Trees are never deleted and species never substituted.
2. Missing measurements stay `FieldProvenance.Missing`. Readers do no allometric DBH, height or age estimation.
3. `FieldProvenance.Simulated` at Year 0 is refused (by the existing validator's `SimulatedFieldAtYearZero`).
4. Caps: 3,000 living stems (unknown status counted as living), 20,000 records, 64 MiB. Callers may tighten them, never loosen them. Finite numbers only. Canonical ordinal tree order. The stream SHA-256 is computed by the code; a caller-declared hash is only verified.

## 3. Strict file fence (Part 1)

- `specs/multi-2d-local-survey-drone-lidar-uploads-v1/**`
- `Tools/MultiRackSitkaP1Lab/src/Core/WoodlandImport/Uploads/**` (namespace `SitkaP1.Core.WoodlandImport.Uploads`)
- `Tools/MultiRackSitkaP1Lab/tests/Core/WoodlandImportUploads/**`
- `Docs/Handoffs/MultiRack-Simulation-20261211/local-survey-drone-lidar-p1/**`

No existing file under `src/Core/WoodlandImport/*.cs`, `src/Core/WoodlandImport/Inspection/**` or their test projects changes. Because `Uploads/**` sits under `src/Core/WoodlandImport/**`, the existing Importer V1 and Inspection test projects (and the `SitkaP1.Core` default glob) also compile it, and the Importer V1 source-hygiene test scans it.

## 4. Components

### 4.1 `GenericTreeListCsvReader : IWoodlandImportReader`

UTF-8 CSV or TSV (tab when the header line holds an unquoted tab, otherwise comma), RFC 4180 quoting, invariant-culture decimals, header names compared without case or surrounding spaces.

| Column | Rule |
|---|---|
| `tree_id` | Required. Blank or duplicate ids are refused by the validator. |
| `x_m` | Required. Local metres. |
| `z_m` **or** `y_m` | Exactly one required. Both mean the second horizontal axis (local Z), stored as `LocalPoint2D.YM`. Both present → `AmbiguousCoordinateColumns`. |
| `species` | Optional; exact mapping through `WoodlandSpeciesMapper`; raw name kept. |
| `dbh_cm` **or** `dbh_mm` | Optional; mm ÷ 10 with the conversion in `FieldEvidence.Note`. Both → `AmbiguousDbhColumns`. Unknown-unit measurement columns (`dbh`, `dbh_in`, `height_ft`, `crown_diameter_m`, …) → `UnknownMeasurementUnitColumn`. |
| `height_m`, `crown_radius_m` | Optional; non-negative finite. |
| `status` | alive/living/live, dead, snag, stump (dead + `deadwoodForm`), unknown/blank (Missing). Other words refused. |
| `microhabitat_notes` | Kept as attribute `microhabitatNotes`. |
| `provenance` | observed (default) / inferred; simulated is carried so the validator refuses it. Other words refused. |
| any other column | Kept verbatim as `upload:<column>` with an Info note. |

Boundary: from `WoodlandImportRequest` (surveyed, raw local or raw geographic, same rules as Importer V1). Containment is checked by the validator (out-of-bounds → Refused, no clamping). No boundary → `InventoryOnly`.

### 4.2 `DroneLidarItdReader : IWoodlandImportReader`

External ITD exports only (GeoJSON FeatureCollection of Point features, or ITD CSV). No point-cloud parsing: `LASF` content and `.las`/`.laz` names are refused with `PointCloudNotSupported`.

- Coordinates are flat local metres. A GeoJSON must declare metres (legacy `crs` naming a projected CRS, or `"coordinate_units": "metres"`); geographic CRS names (CRS84, EPSG 4326/4258/4979/4269) are refused; undeclared units are refused.
- Optional `geo_origin` `{latitude_deg, longitude_deg, crs}` is returned as `UploadGeoOrigin` metadata and an Info issue; it never moves local distances.
- Position, `height_m` and `crown_radius_m`: `Observed` with a remote-sensing note. Without a radius, `crown_area_m2` gives radius = √(area/π), stored `Inferred` with the conversion recorded.
- `dbh_cm`/`dbh_mm`, `species`, `status`: kept only if present. DBH and species default to `Inferred`; `dbh_provenance`/`species_provenance` = `observed` declares field verification; `simulated` is refused. Absent values stay `Missing`. Age is always `Missing`.
- One optional Polygon feature with `feature_role: "boundary"` becomes the stand boundary (outer ring only; holes → `InventoryOnly`). A second boundary feature, non-Point trees, duplicate property names, or a boundary both in the file and in the request are refused.
- Plain-English advisories on every ITD result: `RemoteSensingUnderstoreyOmission` (Warning), `RemoteSensedCanopyProvenance` (Info), and `InferredMeasurementsPresent` (Warning) when any value is Inferred.

### 4.3 `LocalWoodlandUploadService`

`Upload(Stream, fileName, WoodlandImportOptions?, LocalWoodlandUploadChoices?)` never throws.

- Reads at most cap + 1 bytes (a seekable stream whose remaining length exceeds the cap is refused before reading); SHA-256 is computed incrementally over the bytes kept.
- Refuses null/empty/oversized/unreadable streams, binary content (NUL in the first 8 KiB), invalid UTF-8, JSON arrays/XML, unsupported extensions and extension/content mismatches, all with typed issues.
- Detects `GenericTreeListCsv`, `DroneLidarItdGeoJson`, `DroneLidarItdCsv` (CSV with an ITD marker column: `crown_area_m2`, `dbh_provenance`, `species_provenance`, `detection_source`) or `IntegrateMarteloscopeZip`. `DeclaredFormat` may force the reader if it agrees with the content kind.
- Darwin Core zips: plot ids are listed first (existing `DarwinCoreArchiveReader` + plot-id rule); more than one plot without `TargetPlotId` is refused with `PlotSelectionRequired` and the list. The import itself is the existing `IntegrateMarteloscopeReader`.
- Returns `LocalWoodlandUploadResult` with the importer result and the existing `WoodlandInspectionProjector` Year-0 view.

## 5. Acceptance criteria

See `checklists/requirements.md`. All gates are offline: the standalone test exe builds with 0 warnings / 0 errors and prints identical counts and digest on two runs; Importer V1 (29/29) and Inspection (20/20) still pass unchanged.

## 6. Stop conditions

Stop and report instead of editing if an existing contract (`WoodlandImportContracts.cs`, the validator, inspection) blocks the work, or if `Uploads/**` would break an existing test project.

## 7. Out of scope (Part 1)

UI, `/multi` wiring, saves, network, point-cloud processing, CRS reprojection, crown-polygon trees, owner decisions on whether Inferred DBH/species should block simulation admission (see handoff).
