# Silviculture Calibration Workbench — Phase 1 hand-off

Branch `feat/multi-2d-calibration-workbench-p1-20261223`, base `53f2fb5e238ef94b7656f586c4f6b4f72a8ee091`.
Builder: Claude Opus 5.5 (high). Headless Chromium only; Unity not opened.

## Status: one owner decision open

Core.Tests is **559/560**. The failing test is `644 B-01: P1 production source contains no file-writing or path-based file
API outside the reviewed 2D save stores`. The brief asks for casebook files in `~/CCF-Calibration-Casebook/`, and the
local claude CLI route needs an empty temporary work folder. Both are file writes, and `tests/Core.Tests/**` is outside
the files I may change. Every such write now sits in **one file**, `src/Ui/Calibration/CalibrationFileSeam.cs`, so the fix
is a single reviewed exemption: add `"/src/Ui/Calibration/CalibrationFileSeam.cs"` to `saveStores` in
`tests/Core.Tests/Program.cs` and change the asserted count from 2 to 3. I have not made that edit; it needs approval.
Renaming APIs to slip past the text scan was rejected (it would defeat the fence).

## What it does

`/s/<token>/calibration` is a read-only-to-the-game workbench for the Crop Tree, Habitat Tree and Extend Treatment rules:

- It runs its own in-memory copy of a catalog stand. Phase 1 registers only `scenario1-two-rack`, "Scenario 1 — Two-Rack
  Sitka Plantation (246 living stems)". Marks go through the production commands, and every verdict is the production
  verdict. The explainers re-run the real selection code and throw "calibration drift" if they ever disagree.
- The overhead SVG map shows Rack 1, the cleared extraction rack and Rack 2, with crowns at their real radius. It has six
  toggleable ring types with a key, zoom (wheel and buttons), pan (drag) and Fit.
- Click a tree to inspect it. Shift+Click, or Compare with…, compares two trees. The inline buttons are Mark Crop, Mark
  Habitat, Pending Fell and Clear; each change opens a "What just changed" banner. Owner tags (Should be Crop, Should not
  be Crop, Should be Habitat) take a one-line note.
- The inspector has five tabs: the gate checklist, A vs B, the Extend recipe card, the change log and the tags.
- The chat pane has an allow-listed model picker with a CLI/API badge, a live-context indicator, Copy Context Bundle and
  Clear Chat. Every turn sends a server-built context covering the stand, the rule constants, the selected tree, the
  compare pair, the latest change, the Extend recipe, and the tags and notes (marked as data). The instructions tell the
  model to explain honestly, propose concrete rule changes and never invent numbers.
- Save to Casebook writes a new JSON file and a new Markdown file. The server chooses the names (UTC time plus random hex),
  uses CreateNew (so nothing is ever overwritten), sets owner-only permissions and refuses a symbolic-link folder.

## How to start it

```
cd Tools/MultiRackSitkaP1Lab
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet src/Ui/bin/Release/net8.0/sitkap1-ui.dll fixtures/derived
# open the printed http://127.0.0.1:<port>/s/<token>/ URL with "calibration" appended
```

Optional server environment: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `CCF_CALIBRATION_CASEBOOK_DIR` (a full path; the
default is `~/CCF-Calibration-Casebook`).

## Files changed

- New Core layer: `src/Core/MultiArea/Calibration/` (catalog, evaluation, explainer, Extend explainer, workbench, models).
- New server code: `src/Ui/Calibration/` (service, context, chat providers, secrets scrubber, casebook, file seam, path
  rewrite, `PlayerApi.Calibration.cs` routes).
- New page: `src/Ui/calibration/` (html, css, api, dom, map, inspector, chat and main modules).
- Registration: `MultiRoutes.cs` gains one line, `AddCalibrationRoutes()`, placed after the Unity lease wrapper.
  `Program.cs` gains the explain-path rewrite middleware and a header comment. `SitkaP1.Ui.csproj` gains the embedded
  page files.
- Tests: `tests/Core/Calibration/` (a separate project, not in the .sln) and `tests/calibration-ui/` (the API test and
  the Chromium driver).

## Accessors in existing Core files (zero behaviour change)

1. `CropCandidateSpacing.cs`: `CropCandidateSelection.StrongerNeighbourIds` (internal, read-only). It copies the private
   `stronger` map, so the stronger-neighbour gate can name the neighbour.
2. `Marteloscope.cs`: `ReleaseRivals` went from `private static` to `internal static`, so the Habitat checklist calls the
   exact production rival rule instead of copying it.

## R1-78 vs R1-85: the engine's true behaviour (the premise is wrong)

On the fresh Scenario 1 stand, **neither tree is a Crop candidate**, and they are 2.33 m apart.

- **R1-78** (MA-A-0078) has DBH 20.1 cm, ranked 128 of 246. It is Co-dominant with a straight bole (Class A). It **fails
  the base DBH rule**: the cut is 22.8 cm, the top 20% (rank 50 and above). It is covered by candidate R1-79, 3.0 m away.
- **R1-85** (MA-A-0085) has DBH 23.2 cm, ranked 42. It is Co-dominant and Class A. It passes the base rule but is
  **dropped from the 5 m pocket** led by R1-92 (24.1 cm, Dominant, 3.6 m away), because Co-dominant is weaker than the
  leader's Dominant crown. The pocket keeps R1-92 and R1-110.
- CompareTrees on the fresh stand gives no winner; the deciding gate is DBH.
- Marking R1-85 as Crop moves Crop candidates **56 → 55**. R1-82 (fallback) and R1-85 enter. R1-79, R1-88 and R1-92
  leave (inside R1-85's 5.5 m floor at 3.7, 4.5 and 3.6 m). **R1-78 never changes**: it was never a candidate. After the
  mark, R1-85 wins the comparison on the spacing floor.
- Adding a Pending Fell on R1-84 makes the Rack 1 → Rack 2 Extend preview Ready (Comparable), proposing Crop R2-38 and
  Removal R2-31.
- Fresh totals: 56 Crop candidates and 6 Habitat candidates.

## Checks (last full run; reported again on the final commit)

| Check | Result |
|---|---|
| Solution build, Release | 0 warnings, 0 errors |
| UI build, Release | 0 warnings, 0 errors |
| Core.Tests | **559/560** (644 B-01, see Status) |
| Frozen anchors | 9/9 verified, 0 drift; `.p0ref` sha256 unchanged |
| Calibration engine tests | 11/11 |
| Calibration API test | 57/57 |
| module-graph | PASS |
| Headless Chromium, 1920x1080 and 1280x720 | 62/62, zero console/CSP/404/5xx errors |
| CLI by hand | 4 real messages: Sonnet 5.6, Opus 5.6, Haiku 5.5, plus one tool probe |

The API test proves a planted key and a planted secret never appear in any response, casebook file or reply. It also
proves a provider error passes through by status only, models outside the allow-list are refused, and the guards (Origin,
content type, unknown member, method) still apply. The player's `/multi` view is byte-identical and the saves are
unchanged. The workbench equals the `/multi` Scenario 1 Replica tree for tree, including both candidate flags. With no
keys and no CLI, the fallback message appears and the mock is unreachable.

## Detected providers on this host

- **Local claude CLI: offered.** Signed in with a claude.ai subscription. The route uses `--tools ""`,
  `--strict-mcp-config`, `--setting-sources ""`, `--permission-mode dontAsk`, `--disable-slash-commands`,
  `--no-session-persistence` and `--system-prompt`. It runs in an empty temp folder, takes the prompt on stdin, removes
  API keys from the environment, enforces a timeout and an output cap, and kills the whole process tree. All three models
  answered correctly in 1–2 s. Asked to run `pwd`, the model replied that it has no tools.
- **Anthropic API and OpenAI API: not offered.** No keys are set on this host. Both were tested only against a loopback
  fake.
- **codex CLI: detected but unavailable.** `codex exec` cannot switch off its shell and file tools.

## Assumptions and limits

- The calibration POST routes are refused (409) while `/multi` is inspecting a Year-0 survey. The inspection guard in
  `MultiWoodlandInspection.cs` was left unchanged.
- The workbench is a single shared session per server process. A Reset or a stand reload clears marks; tags survive a
  reload of the same stand.
- The chat keeps the last 12 exchanges. Replies are capped at 8000 characters, and calls time out after 120 s.
- The OpenAI model IDs (`gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`) and the Anthropic API route are untested
  against the real services.
- The Extend proposal rings do not show the proposal kind on the map; the recipe card lists it.
- Screenshots: `screenshots/1920x1080-crop-mark-delta.png`, `screenshots/1920x1080-extend-chat.png` and
  `screenshots/1280x720-compare.png`.
