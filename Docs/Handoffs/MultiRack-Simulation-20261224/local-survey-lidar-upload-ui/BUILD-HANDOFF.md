# Import Local Survey / Drone-LiDAR Woodland: build handoff

Base `8efd819e0a4e6de43d538d29664739598506adef`. First build: `85140aa350614ed3b9bd44ca74037d6ac9270d2e`.
Repair 1: `7c8044312c69028f3d11ea346e51c6e43f4b72f6`. Last test commit: `52b3728278fd2a9c8fe0e8b2a7c5aa7447271c2d` (browser test only, no product change).
Built and tested locally. The first review asked for changes; Repair 1 below answers them and awaits a fresh review.
Not pushed, not merged. No Unity work.

## Repair 1

Review: `REVIEW.md` in commit `9696d0a3dae50fefe592bb760309c4e80c0d3010`. Each problem was reproduced on `a624cdf4` first.

| Problem | Cause | Fix | Before | After |
|---|---|---|---|---|
| **1. Damaged coordinate freezes the map** | The grid loop added a step of at most 10 km until it reached the far edge. At 1e24 the addition changes nothing, so it never ended | The server refuses a plot no map can show, both when checking and when opening, and names the two places to check. The map counts its grid lines before drawing them (at most 200 each way) and picks a step that suits any width | `1e24`, `-1e24` and `1e9` opened, and drawing was stopped by the test's 3,000-line cap | All three refused in plain words; nothing opens |
| **2. Reload loses the way back to the Starting Menu** | After a reload, an open survey counted as a chosen woodland, and the note saying otherwise lived only in the page | The page decides what the survey covers from the server's own signs (recipe, unsaved work, year). For a Year-0 woodland without those signs, the tab keeps the woodland's random session ID | Menu hidden, start-up woodland shown | Menu shown; a chosen woodland or game is returned to instead |
| **3. The page keeps the file after leaving** | The reference was cleared only when the import window closed with no survey open | It is dropped whenever no imported survey is on screen, and the file box is emptied when the window closes | 1 copy held after leaving | 0 copies held |

**Limits on positions.** These are limits of the drawing, not forestry rules:

- A plot may be up to 1,000 km across. Browsers place shapes with 32-bit numbers, which are still good to about 6 cm at that distance.
- Its recorded coordinates may be up to 1,000,000 km from zero. Large projected coordinates are fine, also with a zone number in front,
  because the engine first moves each plot to start at zero.
- No tree is ever dropped to make a plot fit. In an archive, only the damaged plot is closed.

**A survey that is already open.** If its positions cannot be drawn, the page says so, still lists every tree, and the way out works.

**Found while testing, and fixed:**

- A plot wider than 2 km could not be zoomed in far enough to tell trees apart. Now it can, and a line under the map says to zoom in.
- On a low map panel, opening a survey could centre on the first tree and push others off the map.
- Very small plots were shown as "0 ha". They now show square metres.
- Leaving to the Starting Menu waited for a server read, so a slow answer showed the start-up woodland meanwhile. The menu now opens at once.

**Do the tests notice?** Against the unfixed build the new API test fails 21 of 143 checks, and the browser test fails at its first damaged file.
Ten new deliberate page faults (`SURVEY_MUTATE=<name>`), covering all three problems, each made the browser test fail. So did the seven older ones.
The browser test sometimes read the keyboard focus before the closing window had returned it. It now waits for that, with a limit (`52b37282`: three runs in a row, 248 passed, 0 failed each).

**Not covered:** the position limits were tested with synthetic files only. In a second browser tab, a Year-0 woodland that the server shows no sign of
returns to the Starting Menu, as an ordinary reload already does. The menu then offers no way back to it.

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

## Checks, run on `7c804431` (the browser test on `52b37282`)

Run from `Tools/MultiRackSitkaP1Lab`. Set `DOTNET`, `CHROMIUM`, `PLAYWRIGHT_MODULE`, `CCF_ANGLE=gl` and a short `TMPDIR` outside the repository.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag |
| `node tests/local-survey-upload/api.mjs` | 143 passed, 0 failed (113 before Repair 1) |
| `timeout 180s node tests/local-survey-upload/e2e.mjs --shots <dir>` | 248 passed, 0 failed (124 at each of 1920x1080 and 1280x720; 164 before Repair 1) |
| `bash tests/woodland-inspection-part2-api.sh` (after a Debug build) | 139 passed, 0 failed |

- **The browser test** allows only the refusals it causes on purpose, and checks each one. Otherwise it needs 0 console, page and HTTP errors.
- **The browser test** runs both sizes side by side in one browser and took 66 to 94 seconds on a busy computer. `--sizes` and `--parts import,return` run less of it.
- **Do the tests notice breakage?** Yes, for what was tried; see Repair 1 for the page faults. A server copy that stayed unlocked for complete files and wrote the upload to disk failed 4 API checks (run on an earlier commit).
- **Not proven that way:** removing this screen's own folder-stripping of file names went unnoticed, because the engine strips folders too.
- **Older tests:** 26 scripts that read the changed page files were run on the base and on `0f792900`. Ten do not pass in this setup on either; none newly fails.
  After Repair 1, `tests/ui-smoke-multiarea.sh` gives 308 passed and 1 failed (J99), exactly as on `a624cdf4`.

## Screenshots (`screenshots/`, each at 1920x1080 and 1280x720)

`0-starting-menu`, `1-import-window`, `2-refused-file`, `3-plot-list`, `4-drone-file`, `5-survey-screen`, `6-built-in-plot`, `7-large-file`, `8-complete-file`,
`9-damaged-positions`, `10-wide-survey`, `11-map-not-drawn`

All were viewed at both sizes. `8-complete-file` had first been viewed only at 1280x720; the 1920x1080 one was viewed during Repair 1.
9 to 11 are new. The others were taken again after Repair 1 and compared with these: no visible difference, so they were kept.
In `11-map-not-drawn` the damaged position was put into the server's reply by the test, because the server no longer opens such a file.

## Not tested, and known limits

- Not tested: a real player's drone export (the test files are synthetic, plus the existing Donadea archive), Windows, the packaged launcher,
  Firefox, a screen reader, or importing while a 3D walk is open.
- A large archive is read again for each plot. 60 plots of 300 trees took 3 to 6 seconds to list. Only some plots are counted at first; the rest are counted when picked.
- At 1280x720 the "All surveyed trees" table is wider than its panel and scrolls sideways inside its own box, as it did before.
- Some notes under "Where it comes from" are the engine's own words, such as "external allometry". Plainer wording means changing Core.
