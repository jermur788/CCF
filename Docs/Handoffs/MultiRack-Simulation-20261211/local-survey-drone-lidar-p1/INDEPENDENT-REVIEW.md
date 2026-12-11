# Independent Review — Local Survey & Drone-LiDAR Uploads, Part 1 (isolated pure-.NET engine readers)

Reviewer: Claude Sonnet 5.5, effort high (`anthropic/claude-sonnet-5-5/high`), read-only on code, specs and tests.
Review date (UTC): 2026-12-11.

## Reviewer-substitution deviation (recorded as required)

The packet asked for a **cross-family** reviewer (Gemini or GPT). None is available on this machine. The owner explicitly approved a **same-family Claude Sonnet 5.5** reviewer instead. The builder was Claude Opus 5.5. This review therefore carries the correlated-blind-spot risk of a same-vendor review. To reduce it, I formed my own view from the code, reproduced every gate myself, and ran a throwaway probe harness (outside the repository) against the behaviours the suite does not assert. I did not rely on the builder's handoff for any verdict.

## Reviewed SHAs

| Ref | SHA |
|---|---|
| Feature branch `origin/feat/multi-2d-local-survey-drone-lidar-readers-p1-20261211-v1` | `4cd0985535e3b371cc648698529ed09da8e05d0e` (builder implementation `d91cc93f…` + handoff commit) |
| Base `origin/integration/2d-sim` | `f40a51020baaa2e97ea0e99495bbdc86815edec7` (unchanged at review time) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (unchanged at review time; checked with `git ls-remote origin` after all work) |

Toolchain: `dotnet --version` = `8.0.134` (user-local SDK, env guardrails applied on every command, `-m:1 --disable-build-servers` on every restore and build, one build at a time, no `dotnet test`).

## Reproduced gates

### 1. Uploads test project — build

`tests/Core/WoodlandImportUploads/SitkaP1.WoodlandImportUploads.Tests.csproj`, Release, restore then build with `--no-restore`:

- **0 Warning(s), 0 Error(s)** (`TreatWarningsAsErrors` is on through the P1 `Directory.Build.props`).

### 2. Uploads test project — run twice (`--no-build --no-restore`)

| Run | Suites | Total | Digest | Exit |
|---|---|---|---|---|
| 1 | csv-reader 16/16, itd-reader 12/12, upload-service 10/10 | **38/38**, 0 failed | `f6c71128735415d2278bc52deae7060a181b5e6fc241a57e7504f677300f70f3` | 0 |
| 2 | csv-reader 16/16, itd-reader 12/12, upload-service 10/10 | **38/38**, 0 failed | `f6c71128735415d2278bc52deae7060a181b5e6fc241a57e7504f677300f70f3` | 0 |

Both full outputs are identical, line for line, and the digest matches the builder's recorded value.

### 3. Unchanged baseline projects (these compile `Uploads/**` through their existing `src/Core/WoodlandImport/**/*.cs` glob)

| Project | Build | Result | Exit |
|---|---|---|---|
| `tests/Core/WoodlandImport/SitkaP1.WoodlandImport.Tests.csproj` | 0 warnings, 0 errors | **29/29** (qualified 4/4, synthetic 25/25); canonical hashes `72cec3ba…601a63` (Donadea) and `7fd8b96…d2425bf` (Mersch) unchanged | 0 |
| `tests/Core/WoodlandInspection/SitkaP1.WoodlandInspection.Tests.csproj` | 0 warnings, 0 errors | **20/20** (catalogue 4, determinism 2, hygiene 1, projection 5, synthetic 8) | 0 |

Both match the V1 baselines (29/29 and 20/20). The V1 hygiene test, which scans every file under `src/Core/WoodlandImport` including `Uploads/`, passes, so the new code uses none of the banned file-writing APIs.

### 4. Fence audit — PASS

- `git diff --name-only f40a5102…4cd09855` lists **19 files, all `A` (added), none modified or deleted**. Every path falls under one of the four allowed prefixes:
  - `specs/multi-2d-local-survey-drone-lidar-uploads-v1/**` (4 files)
  - `Tools/MultiRackSitkaP1Lab/src/Core/WoodlandImport/Uploads/**` (6 files)
  - `Tools/MultiRackSitkaP1Lab/tests/Core/WoodlandImportUploads/**` (7 files)
  - `Docs/Handoffs/MultiRack-Simulation-20261211/local-survey-drone-lidar-p1/**` (2 files)
- A regex scan of the file list for anything outside those prefixes returned nothing. No existing `src/Core/WoodlandImport/*.cs`, `Inspection/**`, existing test project, Core csproj, sln, `Directory.Build.props`, `global.json`, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project` or `.p0ref` file is touched.
- `git diff --check` over the same range: exit 0, no whitespace errors.
- `git ls-files` shows no tracked `bin/` or `obj/` path.
- Grep of the full diff for `C:\Users`, `/Users/`, `/home/`, `AppData`, the account name and the email domain: no matches. Commit authors are `CCF Agent <agent@ccf.local>`.
- Pure BCL: the new test csproj has no `PackageReference`, `ProjectReference` or P0 binary; sources use only `System.Text.Json`, `System.IO.Compression` (through the existing reader), `System.Globalization` and `System.Security.Cryptography`. No NuGet.
- `origin/main` = `bdeb6a32…` and `origin/integration/2d-sim` = `f40a5102…` after all of my work; this review only pushes a new review branch.

## Throwaway probe (not part of the repository)

To check behaviours the suite does not assert, I compiled the unchanged sources into a scratch console project under my session scratchpad (nothing added to the repository, nothing in the worktree) and ran these cases through `LocalWoodlandUploadService.Upload`:

| Probe | Result |
|---|---|
| 20,001 CSV rows | `Refused`, `CapTotalRecordsExceeded` |
| 20,001 GeoJSON features | `Refused`, `CapTotalRecordsExceeded` |
| 20,000 dead-tree rows | accepted, all 20,000 trees kept, `InventoryOnly` |
| 200 MiB-of-text zip bomb that compresses to 203,969 bytes | `Refused`, `CapUncompressedBytesExceeded`; no exception; managed heap about 35 MB afterwards |
| `Infinity`, `1e999`, `NaN`, `1,5`, `0x10` as DBH | each `Refused` with `InvalidNumericValue`; `-0` → `InvalidDbhValue` refusal; `1e2` → 100 accepted |
| Row of only commas | `Refused` with `MissingSourceTreeId` (no invented ID) |
| GeoJSON nested 100 deep | `Refused`, `MalformedGeoJson` (depth cap 64 honoured, no exception) |
| ITD GeoJSON with boundary, one tree whose DBH, species and status are all supplied (Inferred by default) | **`CandidateForSimulationIntegration`, `CanAdvanceTime = true`** (see finding F-1) |
| Zip with patterned plot `PlotA` plus unpatterned tree ids | `AvailablePlotIds = [<unpatterned>, PlotA]`; choosing `<unpatterned>` → `Refused`, `TargetPlotNotFound` (see finding F-2) |

## Review of the required behaviours against the code

- **Caps.** `MaxUncompressedBytes` is enforced in `TryReadBounded` (`LocalWoodlandUploadService.cs:216-303`): a seekable stream is refused from its length before any read, a non-seekable or lying stream is read for at most cap + 1 bytes, and the suite proves exactly 64 MiB + 1 bytes are pulled from an endless stream. `ClampOptions` (`:204-210`) lets callers only tighten the three numeric caps. Living-stem and total-record caps come from the shared validator and the CSV parser (`DelimitedTextTable.cs:111`) and GeoJSON feature count (`DroneLidarItdReader.cs:247-252`). Zip uncompressed and zip-bomb handling is the existing, unchanged `DarwinCoreArchiveReader` (declared size, then streamed bounded reads); confirmed through the service by my probe.
- **Hash authority.** The service hashes exactly the bytes it kept, incrementally (`:244-294`). Readers recompute the hash themselves, stamp their own computed hash into `Attribution.ArchiveSha256`, and treat any caller-supplied value only as a *declared* hash to be verified (`UploadReaderSupport.cs:359-373, 397-433`); a mismatch is a refusal. The service passes an attribution that has no hash and finally checks that the stand hash equals the stream hash (`:181-187`). A caller cannot override it; tests cover forged and true declared hashes.
- **Honesty.** Missing values stay `Missing` (`ParseMeasurement`, `UploadReaderSupport.cs:107-145`); no allometric estimation exists anywhere; `Simulated` is carried through so the shared validator refuses it with `SimulatedFieldAtYearZero`; unknown measurement-unit columns and `dbh_cm`+`dbh_mm` together are refused; mm→cm is recorded in evidence; trees are never deleted or species substituted (species goes through the existing `WoodlandSpeciesMapper`); out-of-boundary trees are refused, not clamped; no boundary gives `InventoryOnly`; a tangent-plane boundary against local tree metres is demoted to `InventoryOnly` as in V1.
- **Determinism.** Trees are ordinal-sorted by ID; extras go through `SortedDictionary`; issues are sorted by the shared comparer; the digest is stable across two runs. The Inspection projection is the existing projector over the same result (test asserts byte equality).
- **Exception safety.** `Upload` wraps `UploadCore` in a catch-all and returns a typed `UploadInternalError`; I/O failures from the stream become `UploadReadFailed`; `FailingStream`, null stream, empty, binary, non-UTF-8, `.las/.laz` (by extension and by `LASF` magic), bad options and corrupt zips are all typed refusals in tests.
- **Test quality.** The tests assert the behaviours, not just existence: exact species ids, evidence columns and notes, provenance values, specific issue codes and severities, exact byte counts pulled from synthetic streams, independent SHA-256 comparison, and plot lists. I found no vacuous test. Gaps are listed under F-5.

## Findings

No blockers. Severity key: **BLOCKER** (must fix before integration), **NON-BLOCKER** (should address; does not stop integration), **NIT**.

### F-1 — NON-BLOCKER, owner decision required before Part 2: Inferred DBH, species and status can reach `CandidateForSimulationIntegration`

Where: `DroneLidarItdReader.cs:644-694` (Inferred defaults for DBH, species, status), `GenericTreeListCsvReader.cs:165-182` (row-level `provenance=inferred`), shared validator `WoodlandImportValidator.cs:231-259` (blocks only `Missing`, not `Inferred`).

Failure scenario (reproduced): a drone ITD GeoJSON with a boundary polygon and trees that carry `dbh_cm`, `species: "Picea sitchensis"` and `status: "alive"` (all defaulting to Inferred) yields `CandidateForSimulationIntegration` and `CanAdvanceTime = true`, with only an `InferredMeasurementsPresent` *Warning* and the understorey *Warning*. An externally allometry-derived DBH and a classifier-derived species are then handled in the simulation like surveyed values, and a canopy-only inventory that under-counts the understorey is admitted.

Why it is not a blocker: the locked rules list three InventoryOnly triggers (unsupported living species, *missing* required measurements, missing surveyed boundary); Inferred values are present, not missing. The packet spec (LU-REQ-11) and `plan.md:26` deliberately keep Inferred values with a Warning, and the builder disclosed the question in the handoff (line 143) and in `spec.md:86`. No existing file may change, so this is a policy choice for the owner, not a defect against the stated rules.

Recommendation: decide before Part 2 wires `/multi`. The most conservative option, which stays inside the fence, is a reader-side `InventoryOnlyBlocker` (for example `InferredRequiredFieldNotFieldVerified`) added in the upload readers for any *living* tree whose DBH or species is Inferred (and for status Inferred), so Inferred values are kept and visible but cannot start a simulation until field-verified. Whichever way the owner decides, add a test that pins the chosen readiness for this exact input; today nothing asserts it (the ITD CSV test does not check readiness).

### F-2 — NON-BLOCKER: `<unpatterned>` is advertised as a selectable plot but cannot be selected

Where: `LocalWoodlandUploadService.cs:17, 57-72, 160-170`.

Scenario (reproduced): a Darwin Core zip with some unpatterned tree ids and one patterned plot returns `AvailablePlotIds = [<unpatterned>, PlotA]` and a message "Choose one plot to import". Passing `TargetPlotId = "<unpatterned>"` is refused with the existing reader's `TargetPlotNotFound`, because that reader matches only real plot ids. The failure is safe (refusal, nothing merged) but the plot list offers a choice that always fails. Fix: either exclude the label from the selectable list and say in the message that unpatterned trees cannot be imported alongside named plots, or map the label to the existing reader's behaviour once an owner decides what it should be. Add a test.

### F-3 — NON-BLOCKER: geographic-CRS detection is a deny-list

Where: `DroneLidarItdReader.cs:60, 421-430`.

Only nine named geographic CRS strings are refused. A GeoJSON that names any other geographic CRS (for example `EPSG:4283`) and has no `coordinate_units` is accepted as metres, so degree values could be treated as metres. Recommendation: require `"coordinate_units": "metres"` (or an explicit projected-CRS allow-list) and, as a cheap backstop, refuse files whose every tree and boundary ordinate satisfies |x| ≤ 180 and |y| ≤ 90 while only a `crs` name vouches for metres.

### F-4 — NON-BLOCKER: callers can loosen two admission options through the service

Where: `LocalWoodlandUploadService.cs:204-210` and the class remarks (`:11-14`).

`ClampOptions` only clamps the three numeric caps (and measurement rows). A caller can still pass `RequireHeightForSimulation = false` or `AllowPendingModelSupportForSimulation = true`, which relaxes the "missing required measurement" and "unsupported species" InventoryOnly rules. These are existing V1 options, and the default values are the strict ones, so this is not a defect in Part 1, but the remarks say "A caller may tighten them but never loosen them", which is true only for the caps. Recommendation: either force these two flags to their strict defaults in the service, or state the exception in the remarks and make sure Part 2 does not expose them to players.

### F-5 — NON-BLOCKER: test gaps against the required matrix

The new suite does not directly assert: the `MaxTotalRecords = 20,000` cap (the "loosened caps" test hits the 3,000 living-stem cap first), the zip uncompressed cap or a zip bomb through `LocalWoodlandUploadService`, or the readiness of an all-Inferred ITD stand (F-1). I confirmed all three behaviours by probe (table above), and the existing V1 suite already covers the reader-level zip caps (`WoodlandImportCoreTests.cs:454, 648-658`), so the behaviour is right, but regression protection is missing. Add three small tests: 20,001 CSV rows, a compressed-bomb zip through the service, and the F-1 readiness pin.

### F-6 — NON-BLOCKER (minor): `DiscoverPlotIds` is public and not covered by the catch-all

Where: `LocalWoodlandUploadService.cs:57-72`. `Upload` never throws, but this public static helper calls `DarwinCoreArchiveReader.Read` without a guard. It relies on that reader returning `Success = false` for bad input, which my probes and the corrupt-zip test support. Wrapping it in the same try/catch (returning an empty list) would make the "never throws" claim hold for the whole service surface.

### F-7 — NIT: nested GeoJSON geometry members are not checked for duplicates

`ReadMembers` guards top-level, feature and property objects against repeated names, but `geometry` and `crs` objects are read with `TryGetProperty`, which does not detect a repeated `coordinates` member. Low risk (the file is the user's own); worth a one-line mention in the spec if left as is.

### F-8 — ACCEPTABLE, no action: existing test projects compile `Uploads/**` through their globs

The V1 and Inspection test csprojs use `src/Core/WoodlandImport/**/*.cs`, so they now also compile and (for V1) hygiene-scan the new files, and the Core project's default SDK globbing includes `src/Core/WoodlandImport/Uploads/**` as well. No closed file was edited: the inclusion is a by-product of the packet-mandated location, and it is evidence in favour rather than against, because both baselines still build with 0 warnings and pass 29/29 and 20/20 with the extra sources compiled in. The only consequence is coupling: a future defect in `Uploads/` will break those two suites' builds, which is the right early warning. Not verified here (and not asked): compilation of `Uploads/**` inside `SitkaP1.Core` and the heavier Core consumers, because `Core.Tests` and the P0 reference build were out of scope and `.p0ref` is absent from this worktree. The same sources compile warnings-as-errors clean under the identical `Directory.Build.props` in three other projects and define 12 new type names that appear nowhere else under `src/` (searched; the P0 binary was not inspected), so the risk is low; the integrator should still let the normal Core gate confirm it.

Peak memory observation (no action required): an upload at the 64 MiB cap holds the chunk list and the joined array at once, then a UTF-16 string copy for text formats; allow roughly 300 MB of transient memory for a worst-case file. That is bounded and consistent with the caps.

## Not verified by me

- `Core.Tests`, `Demo1Rectangular`, `Phase1Save`, module graph, selftest, 2d-gate, `build-p0-core-ref.sh`, Node/browser and Unity were not run, per instructions.
- Linux (`/usr/bin/dotnet`) gate host: digest comparability is only claimed for the same SDK and configuration (Windows, SDK 8.0.134).

## Integration recommendation

All required gates reproduce exactly, the fence is clean, the honesty rules hold on every path I could construct except the one the owner has already been told about (F-1), and no correctness blocker exists. F-1 is a policy decision that should be made before Part 2 exposes uploads to players; F-2 to F-7 are small hardening items that can be folded into Part 2 or a follow-up.

INTEGRATION DECISION: APPROVE
