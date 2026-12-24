# Import Local Survey / Drone-LiDAR Woodland: build handoff

Base `8efd819e0a4e6de43d538d29664739598506adef`. Last code and test commit `85140aa350614ed3b9bd44ca74037d6ac9270d2e`.
Built and tested locally. Not pushed, not merged, not independently reviewed. No Unity work.

## What the player can do

1. Choose **Import Local Survey / Drone-LiDAR Woodland** in the Starting Menu, or in Woodland details during a game.
2. Pick a file from their computer. The window says first which files work and that the limit is 16 MB.
3. See each plot in the file: size, number of trees, species, and which values are estimated. Missing facts say "Not recorded".
4. Look at a plot: move and zoom the map (mouse, keyboard or buttons), colour trees by species, stem size, height, or living or dead,
   and click a tree to see each value and where it came from.
5. Choose another plot, import another file, or return to where they were. Their own woodland and saves do not change.

A file CCF cannot use gets a short explanation, and any survey already open stays open. After a page reload the survey is still there,
but the page no longer has the file, so "Choose another plot" is hidden until the file is chosen again.
The built-in real woodlands use the same improved map.

## Decisions to confirm

- **The new entry is visible; the older "Inspect a real woodland" entry is still hidden.** The current game hides that older entry
  (`data-scope-hide="demo1"`, checked by `tests/demo1-builder`). Copying the rule would have made this feature unreachable. Unhiding
  the older entry is the owner's choice.
- **No new route.** While a survey is open, a fixed list in `MultiWoodlandInspection.cs` refuses every POST it does not name. That file
  was not to be edited, so the existing, already listed `inspection/load` route now also accepts a file. If separate routes are
  preferred, they need two new lines in `InspectionAllowedPosts`.
- **A complete file still opens read-only.** The engine can rate a file as ready for simulation, which would unlock the time and
  work buttons for the player's *own* woodland behind the survey. The server therefore always marks an uploaded plot as unable to advance.
- **No 2.5D view.** That view draws trees from a running game and needs a height, crown and state for each. Surveys often lack these,
  so it would need invented values and changes to Core.

## What the engine can read (audit)

| File | Needed | Optional |
|---|---|---|
| Tree list `.csv` `.tsv` `.txt` (UTF-8) | `tree_id`, `x_m`, and one of `z_m` or `y_m`, in metres | `species`, `dbh_cm` or `dbh_mm`, `height_m`, `crown_radius_m`, `status`, `microhabitat_notes`, `provenance` |
| Drone detection `.geojson` `.json` | One point per tree, plus a metre-based `crs` or `"coordinate_units": "metres"` | One polygon with `feature_role: "boundary"`; `geo_origin`; the tree-list fields; `crown_area_m2` |
| Drone detection `.csv` `.tsv` | As a tree list, with a drone column such as `crown_area_m2` or `detection_source` | `dbh_provenance`, `species_provenance` |
| Integrate+ / TreMs `.zip` (Darwin Core) | The archive's own tables | Several plots; the player must choose one |

- **Limits.** Upload 16 MB (this screen). Engine: 3,000 living trees (unknown status counts as living), 20,000 records, 250,000 measurement
  rows, 64 MiB unzipped. This screen lists up to 200 plots.
- **Plot details.** Plot names come from the archive. Size exists only when the file has a boundary. Tree lists and drone files never give age.
- **Estimated.** Marked only where the engine says `Inferred`: drone species and diameter (unless declared observed), drone status,
  crown radius worked out from area, and rows marked `inferred`.
- **Refused.** Raw point clouds (`.las`, `.laz`), degrees, undeclared units, unlabelled measurement units, broken tables, negative sizes,
  unknown status words. The full code list is `UploadIssueCodes` in `UploadContracts.cs`; the player's words are in `SurveyUploadWords.cs`.
- **Archive credit.** For any `.zip`, the engine fills in the publisher, licence and citation itself (INRAE) instead of reading them from the
  file. The source panel shows them with a note that they are the usual ones for this kind of archive.

## Routes

| Route | Change | Reads or writes |
|---|---|---|
| `POST api/multi/woodland/inspection/load` | Existing. Also accepts `application/octet-stream` with `?step=check\|open&fileName=…[&plot=…]` | `check` changes nothing. `open` sets which survey is on screen, as before. Neither touches the woodland, saves or disk |
| `GET api/multi/woodland/inspection/current` | Existing. Adds file details for an uploaded survey | Reads |
| `GET multi/dialogs/survey-map.js`, `GET multi/dialogs/survey-upload.js` | New page files | Reads |

**POST routes added: none**, so the "registered POST inventory" list in `tests/UnityBridge.Tests` needs no entry for this work.

## Checks, all run on `85140aa3`

Run from `Tools/MultiRackSitkaP1Lab`. Set `DOTNET`, `CHROMIUM`, `PLAYWRIGHT_MODULE`, `CCF_ANGLE=gl` and a short `TMPDIR` outside the repository.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag |
| `node tests/local-survey-upload/api.mjs` | 113 passed, 0 failed |
| `timeout 180s node tests/local-survey-upload/e2e.mjs --shots <dir>` | 164 passed, 0 failed (82 at each of 1920x1080 and 1280x720) |
| `bash tests/woodland-inspection-part2-api.sh` (after a Debug build) | 139 passed, 0 failed |

- **The browser test** allows only the refusals it causes on purpose, and checks each one. Otherwise it needs 0 console, page and HTTP errors.
- **Do the tests notice breakage?** Yes, for what was tried. Seven deliberate page faults (`SURVEY_MUTATE=<name>`) each made the browser test fail.
  A server copy that stayed unlocked for complete files and wrote the upload to disk failed 4 API checks. These ran on earlier commits of this branch.
- **Not proven that way:** removing this screen's own folder-stripping of file names went unnoticed, because the engine strips folders too.
- **Older tests:** 26 scripts that read the changed page files were run on the base and on `0f792900`. Ten do not pass in this setup on either; none newly fails.

## Screenshots (`screenshots/`, each at 1920x1080 and 1280x720, all viewed)

`0-starting-menu`, `1-import-window`, `2-refused-file`, `3-plot-list`, `4-drone-file`, `5-survey-screen`, `6-built-in-plot`, `7-large-file`, `8-complete-file`

## Not tested, and known limits

- Not tested: a real player's drone export (the test files are synthetic, plus the existing Donadea archive), Windows, the packaged launcher,
  Firefox, a screen reader, or importing while a 3D walk is open.
- A large archive is read again for each plot. 60 plots of 300 trees took 3 to 6 seconds to list. Only some plots are counted at first; the rest are counted when picked.
- At 1280x720 the "All surveyed trees" table is wider than its panel and scrolls sideways inside its own box, as it did before.
- Some notes under "Where it comes from" are the engine's own words, such as "external allometry". Plainer wording means changing Core.
