# CCF Multi 2D — Local Survey & Drone-LiDAR Uploads V1 — Requirements Checklist (Part 1)

Test names refer to `Tools/MultiRackSitkaP1Lab/tests/Core/WoodlandImportUploads` suites `csv-reader`, `itd-reader`, `upload-service`.

| ID | Requirement | Verification |
|---|---|---|
| **LU-REQ-01** | Valid Irish Sitka/oak/beech tree list with a surveyed boundary is a simulation candidate; all trees kept; species mapped exactly. | csv-reader "valid Irish…" |
| **LU-REQ-02** | `dbh_mm` → cm with conversion evidence; unknown-unit columns and dbh_cm+dbh_mm refused; descriptive columns such as `crown_class` kept. | csv-reader "dbh_mm…", "unknown diameter unit…" |
| **LU-REQ-03** | Duplicate tree id refused; out-of-bounds tree refused without clamping. | csv-reader "duplicate…", "tree outside…" |
| **LU-REQ-04** | Unmodelled living species → InventoryOnly, tree and raw name retained, no substitution. | csv-reader "unmodelled…" |
| **LU-REQ-05** | Missing measurements stay `FieldProvenance.Missing`; no estimation; age always Missing. | csv-reader "missing measurements…"; itd-reader "missing DBH…" |
| **LU-REQ-06** | `Simulated` at Year 0 refused (tree list and ITD). | csv-reader "simulated…"; itd-reader "simulated…" |
| **LU-REQ-07** | No surveyed boundary → honest InventoryOnly. | csv-reader "no surveyed boundary…"; itd-reader "GeoJSON without a boundary…" |
| **LU-REQ-08** | `y_m` maps to local Z; `z_m`+`y_m` ambiguous refusal; case-insensitive headers; duplicate header refusal; RFC 4180/TSV/BOM/CRLF; malformed/non-finite/negative refused. | csv-reader tests 11–15 |
| **LU-REQ-09** | Valid ITD GeoJSON and CSV exports read; geo origin kept as metadata; local distances unchanged. | itd-reader "valid GeoJSON…", "valid ITD CSV…" |
| **LU-REQ-10** | `crown_area_m2` → √(area/π) radius, Inferred, conversion recorded. | itd-reader "crown_area_m2…" |
| **LU-REQ-11** | Externally inferred DBH/species kept Inferred (Observed only when declared field-verified), with a Warning. | itd-reader "externally inferred…", "valid ITD CSV…" |
| **LU-REQ-12** | GeoJSON boundary feature extracted; absent → InventoryOnly; file + request boundary refused. | itd-reader "valid GeoJSON…", "GeoJSON without a boundary…" |
| **LU-REQ-13** | Understorey-omission and remote-sensed provenance caveats on every ITD result, visible in inspection notes. | itd-reader "remote-sensing…"; upload-service "clean Year-0…" |
| **LU-REQ-14** | `.las`/`.laz` refused by name and by `LASF` magic. | itd-reader "LAS/LAZ…"; upload-service "empty, missing…" |
| **LU-REQ-15** | Geographic or undeclared GeoJSON coordinates refused; malformed GeoJSON, polygon trees, duplicate properties, two boundaries refused. | itd-reader tests 9–10 |
| **LU-REQ-16** | Upload format auto-detection for all four formats; declared format must agree with content. | upload-service tests 1–2 |
| **LU-REQ-17** | Stream SHA-256 equals an independent hash and is what the stand carries; a forged declared hash is refused; a true one is only verified. | upload-service tests 3–4 |
| **LU-REQ-18** | >64 MiB refused using a synthetic non-allocating stream (seekable: nothing read; endless: exactly cap + 1 bytes read). | upload-service ">64 MiB…" |
| **LU-REQ-19** | >3,000 living stems refused (unknown status counts as living); 3,000 accepted; caller cannot loosen caps. | upload-service ">3000…" |
| **LU-REQ-20** | Multi-plot Darwin Core zip: plots listed, selection required, no merging; chosen plot imports alone; unknown plot refused. | upload-service "multi-plot…" |
| **LU-REQ-21** | Year-0 inspection handoff equals the existing projector output; candidate can advance, InventoryOnly cannot, refused has no stand. | upload-service "clean Year-0…" |
| **LU-REQ-22** | Never throws; empty/null/binary/non-UTF-8/unsupported/mismatched/failing inputs are typed refusals; no folder path in results. | upload-service tests 9–10 |
| **LU-REQ-23** | Pure BCL, 0 warnings / 0 errors, deterministic two-run digest; Importer V1 29/29 and Inspection 20/20 unchanged (their hygiene scans include `Uploads/**`); diff inside the four prefixes. | build output; two runs; regression runs; fence audit |
