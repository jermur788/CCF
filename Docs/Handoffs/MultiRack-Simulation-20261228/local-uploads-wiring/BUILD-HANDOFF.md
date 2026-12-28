# Local survey upload wiring · 28 December 2026

**One repair round complete on the local branch, ready for independent re-review.** No push or merge was authorised. Publication, integration and owner acceptance remain with the coordinator.

- Branch `feat/multi-2d-local-uploads-wiring-20261228`, base and context `aed74120cb2d133e0fcd34a9919999e80631ce61` from `origin/integration/2d-sim`. The checkout was clean. Implementation by OpenAI GPT-6.3 Astra, high effort.
- Initial code and tests through `ad9a306c0694f4a3ad07297f65c8a65c2e03fb4f`. The reviewed commit contains the original handoff and three Chromium screenshots. Raw logs and other screenshots are in the external evidence folder `overnight-2d-20261228-evidence/t2`.
- The [24 December import](../../MultiRack-Simulation-20261224/local-survey-lidar-upload-ui/BUILD-HANDOFF.md) already handled reading, discovery, inspection and locking. This change reuses those routes, the picker and the map. No simulation, save format, Core, Unity, package, CSS, overlay or build changes. The frozen DLL stayed at SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Repair after independent review

Reviewed commit `7efcd6585e761afeb36a4c51ec05d6efc7a17165`. Review `6e1fac71e43c63a10b5bfe8f4f2efa698f856243`. Product repair `ee1e88756`, test repair `00d8548b8dd3c22e674af7dc03d0ae578cce2344`. All work is additive to the reviewed history. The three original screenshots show the same views.

| Review item | Reproduction on reviewed code | Repair and evidence |
|---|---|---|
| B-1, hidden estimates | Appending `#inspection-tree-list .survey-badge { display: none; }` to the served stylesheet still yielded 113 passes and no failures. | The import journey now checks the rendered pixels of the new labels, measurements, source information, refusal text, checklist, disabled Advance and map marker. It waits for the opening screen to disappear before checking the first survey. The fault table below covers three independent checks. |
| 1, two Escape presses during open | With the open reply held, both entry paths closed the picker, lost the file and raised an error reading `check` from null. Inspect reopened over the survey. | While opening, the picker sets native `closedby` to `none`. Both presses leave the pending message visible. After release the banner has focus with no open dialog. Normal Escape still returns to the selected plot. |
| 2, two clicks | At 1280×720 the second click reached Start Controls at zero delay and again at 100 ms while the page stalled for 300 ms. The test intercepted those clicks before they started a game. | The picker opens in the same click handler that closes Inspect. Both timings leave the menu untouched at both sizes. Together with note 1 the handover run changed from 4 passes and 7 failures to 11 passes and no failures. |
| 5, species mapping | The new check failed on the unlabelled species name in the mapping table, giving 113 passes and 1 failure. | The row uses the engine's per-tree species provenance. L2's species now shows “Estimated” in both tables. A name shared with an observed record gets “Estimated for some trees”. The mixed case was inspected in code only. |

### Visibility evidence

`tests/local-survey-upload/painted.mjs` scrolls the relevant panels, checks the text range against its box and the viewport, and compares clipped Chromium screenshots before and after suppressing the text's paint without changing layout. Every word must change pixels with visible contrast. The helper restores scrolling and removes its temporary test rule. No product style, external dependency or CSP exception was added.

The short `--parts paint --sizes 1280x720` journey repeats the import suite's drone checks. Unmodified it passed 11/11. Each `SURVEY_PAINT_FAULT` below was served by the test through `multi.css`. Every run exited 1 with eight passes and exactly three failures. The list check probes the species and diameter badges separately.

| Fault | L1 missing age | L2 list estimates | Species mapping estimate |
|---|---|---|---|
| `hidden` · display none | Caught | Caught | Caught |
| `invisible` · visibility hidden | Caught | Caught | Caught |
| `opacity` · opacity zero | Caught | Caught | Caught |
| `transparent` · transparent text | Caught | Caught | Caught |
| `contrast` · text matches background | Caught | Caught | Caught |
| `displaced` · text indented out of its box | Caught | Caught | Caught |
| `offscreen` · translated outside the window | Caught | Caught | Caught |
| `covered` · opaque overlay with pointer events disabled | Caught | Caught | Caught |

**Separate Core follow-up for note 3.** The reviewer measured 51–53 seconds per request and about 6.9 GB peak server memory for 15 MB of commas. This case was refused but the Core reader needs a separate column-count limit review. I did not repeat that high-memory run or change Core. The existing narrow-screen table scroll and handling of header-only surveys remain unchanged.

## Who can open Inspect

**No current player mode exposes the built-in catalogue.** The app sets the body scope once from `ACTIVE_SCENARIO_SCOPE = 'demo1'` in `multi/store.js` and `multi/main.js`. The rule in `multi/multi.css` hides both launchers, `#start-inspect` and `#inspect-open`. Scenario 2 and custom woodlands change selected money and lens controls, leaving those launchers hidden. No other player action calls `openInspectionDialog`. The owner retains the visibility decision. The separate **Import Local Survey / Drone-LiDAR Woodland** entries on the Starting Menu and in Woodland details still work.

The browser test checks both computed styles, then invokes the hidden Start control's click handler programmatically. From there it uses real mouse and keyboard input. This tests the new button inside Inspect without changing the app scope or the Demo 1 test.

## Requirements and running evidence

Paths below are relative to `Tools/MultiRackSitkaP1Lab`. The first four files in the change are `src/Ui/multi/multi.html`, `src/Ui/multi/dialogs/survey-upload.js`, `src/Ui/multi/dialogs/woodland-inspection.js` and `src/Ui/SurveyUploadWords.cs`. Tests changed in `tests/local-survey-upload/{api,e2e,fixtures,painted}.mjs`.

| Requirement | Where it is met | Evidence |
|---|---|---|
| Bounded loopback intake, check and open | `Program.cs`, `PlayerApi.cs`, `MultiApi.SurveyUpload.cs` under `src/Ui`. POST `api/multi/woodland/inspection/load` with `step=check` or `step=open`, file name, optional plot and a binary body. Calls `LocalWoodlandUploadService.Upload` directly. | Live API on 127.0.0.1. Wrong session, Origin and content type refused. Both declared and streamed requests over 16 MiB returned 413. Malformed CSV, GeoJSON and ZIP returned 409 on both steps. No 500 observed. |
| CSV, drone GeoJSON/JSON and Darwin Core ZIP | Existing picker and service | API checked and opened each format, including the Donadea archive. Browser exercised field CSV, drone GeoJSON, a multi-plot archive and malformed files. |
| 3,000 living trees, 20,000 records, 64 MiB uncompressed | Existing Core limits. New words use the engine constants. | Both steps accepted 3,000 living, 20,000 total (2,900 living), and exactly 67,108,864 expanded bytes. Both steps returned typed 409s at 3,001 living, 20,001 total and 67,108,865 bytes, including an archive claiming exactly 64 MiB in both headers. All eight refusals named the limit and an export remedy. The prior survey stayed unchanged. |
| Explicit choice of one plot | Existing discovery and radio list. Added a specific message for `PlotSelectionRequired`. | Two IDs returned. Open stayed disabled until selection. Birchfield showed its two trees and Alderwood its three. Missing or unknown selection returned 409. |
| Upload beside Donadea and Mersch | New button, synchronous handover and one-use return handler | Mouse and Enter opened a single picker focused on the file. Cancel and Escape restored focus and retained Mersch. Closing Inspect returned to the menu control. A successful CSV open focused the survey banner. |
| Read-only Year 0 and reasons | Existing inspection projection and `MultiWoodlandInspection.cs` | `InventoryOnly` returned false for both time flags. The browser showed a Year-0 map, disabled Advance and a checklist including missing diameters. Direct advance returned `WoodlandInspectionReadOnly`. All 37 tested write routes were blocked even for a complete survey. Woodland, saves and scratch files stayed unchanged. |
| Observed, inferred and missing measurements | The table and selected tree now share the same estimate badge and missing-value handling. | Drone L1 has recorded height, inferred radius from area and no DBH or age. CSV S3 has neither height nor radius. L2's species and diameter are flagged in the list, its recorded height is unflagged. |
| Attribution and drone caveats | Existing source panel | Browser checked file name, fingerprint, warning about missed trees below the canopy and the archive credit. Integrate+ / TreMs metadata is the engine's default attribution. The panel directs the player to verify it against the original source. |

## Screenshots

![Inspect with Mersch selected and the new upload action](catalogue.png)

![A small ZIP that expands beyond the limit](archive-limit.png)

![Year 0 with time locked, missing stem diameter, recorded height and estimated crown radius](drone.png)

## Verification

Run from the lab with SDK 8.0.133 and Node 22.22.1. Chromium runs used `CCF_ANGLE=gl`, `timeout 180s`, isolated servers and at most two runs together. The upload driver used the Playwright module's `index.js`. All temporary data was outside the repository.

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors. Debug also built for the shell witnesses. |
| `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | 55 modules, reachable and acyclic, one module script |
| `node tests/local-survey-upload/api.mjs` | 160/160. The original 143 checks were extended, including stricter plot selection. |
| `node tests/local-survey-upload/e2e.mjs --parts PART --sizes SIZE` | At each of 1920×1080 and 1280×720, import 114/114, return 42/42 and handover 11/11. Zero unexpected console, page, CSP or HTTP errors, zero 404s and zero outside page requests. The driver deliberately exercises refusals and a dropped response. |
| `dotnet run --project tests/Core/WoodlandImportUploads -c Release` | 38/38, comprising CSV 16, drone 12 and service 10 |
| `node tests/demo1-builder/demo1-builder.test.mjs` and `node tests/demo1-builder/demo1-api-contract.mjs` | 47/47 and 72/72 on both base and branch, including the unchanged scope pin |
| `bash tests/woodland-inspection-part2-api.sh` | 139/139 on base and branch |
| `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 56/56 before and after the tree list change |
| `git merge-tree --write-tree HEAD 1af95e4e19e09695faeca25d214df27799267353` | Clean dry merge with the satellite branch, no conflicts. No branches merged. |

**Tests that caught faults**

- Before the new refusal words the extended API run passed 151 and failed nine. Both steps lacked usable numbers in each of four cases. Opening an unselected multi-plot file gave a generic problem message.
- The API test was piped through a test-only edit making the 3,001-living-tree check response appear to be HTTP 200. It exited 1 with 159 passes and just that failure. No product file or engine limit changed.
- `SURVEY_MUTATE=inspect-upload-disconnected` replaced the click listener with a double-click listener only in the browser response. The 1280×720 import run exited 1 with ten passes and one failure at the mouse transition.
- Before the list fix the 1280×720 test saw plain “25 cm” for L2, passed 112 and failed the new list check. The same row now carries both expected badges.

**Pre-existing failures in related scripts from the initial build**

- `bash tests/ui-smoke-multiarea.sh` passed 308 and failed J99 on both builds. Its page stand-in lacks the `prefetchBasePacks` export.
- `tests/tutorial-part1-ui/drive-tutorial-part1.mjs --mode group3 --width 1280 --height 720` passed zero and failed once on each build before testing visibility. It waits for the old `camera` tutorial step, absent from the current first lesson. The branch also reproduced this alone.
- `tests/s1-continue-20261224/drive.mjs` cannot import `STAGE_5` from the old lesson module on either build. Running its existing survey announcement case via stdin, omitting the unavailable fifth stage and unrelated cases, passed 2/2 on both builds. No changes were made to these drivers.

**Limits and outstanding decisions**

The compressed upload cap remains 16 MiB and the picker lists up to 200 plots. The ZIP fixtures use a fixed-size blank-line padding buffer in the final, deflated measurement table. The false-size file carries the real CRC and understates the expanded size by one byte. The reader caps declared totals and counts actual decompressed bytes. The endpoint still serialises expensive survey reads. This is a per-file bound. The 64 MiB input allowance does not cap total process memory, which also includes parsed data and responses.

Evidence covers Linux Chromium, synthetic files and the existing qualified archive. It does not cover every malformed file, simultaneous worst-case uploads, raw laser point processing, an external drone export, screen readers, Windows, the launcher or Unity. A decision to expose Inspect remains outside this patch.
