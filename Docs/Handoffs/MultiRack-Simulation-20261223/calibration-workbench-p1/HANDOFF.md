# Silviculture Calibration Workbench — Phase 1 hand-off

Branch `feat/multi-2d-calibration-workbench-p1-20261223`, base `53f2fb5e238ef94b7656f586c4f6b4f72a8ee091`.
Builder: Claude Opus 5.5 (high). Headless Chromium only; Unity not opened. Repair 1 is described at the end.

## Status: B-01 decided by the owner (2026-12-23)

Core.Tests is **560/560**. The test `644 B-01` bans file-writing APIs in P1 production source except in reviewed seams.
The brief asks for casebook files in `~/CCF-Calibration-Casebook/`, and the local claude CLI route needs an empty
temporary work folder. Both are file writes, and all of them sit in **one file**, `src/Ui/Calibration/CalibrationFileSeam.cs`.
The owner approved option A: that file is the third entry in the test's `saveStores` allowlist, and the asserted count is
3 instead of 2. The test is now named "…outside the three reviewed file-writing seams", and its comment describes the
third seam. The banned list, the scan and every other test are unchanged. A negative check showed that the ban still
applies: a temporary `File.WriteAllText` in `CalibrationPathRewrite.cs` made B-01 fail with "CalibrationPathRewrite.cs uses
File.Write". The probe was then reverted byte for byte. Renaming APIs to slip past the text scan was rejected, because it
would defeat the fence.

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
3. Repair 1, `CropCandidateSpacing.cs`: read-only records on the selection: `PocketDropReasons`, `Promotions` (each Stage B
   promotion with its step and the stem that triggered it), `RackGapRuns` (every run the rack-gap step examined, with its
   pick), `RackGapChoiceIds` and `RackGapClearanceBlockers`. Today every promotion went into one list, so the workbench
   could not tell the radial step from the rack-gap step (finding F1). The selection logic is unchanged; the records are
   written beside it.
4. Repair 1, `HabitatCandidateSelection.cs`: `Decide()` returns each eligible stem's turn (accepted, rack full, too close)
   with the rack members and near trees it saw, and `Select()` now returns exactly the accepted IDs of `Decide()`. Without
   it the workbench had to guess the cap and spacing story by counterfactual runs (finding F4).
5. Repair 1, `Marteloscope.cs`: the four `ReleaseRivals` literals (8 m, 5% advantage, 3 strongest, 1 m shorter) are named
   constants with the same types and values, so the rival text reads them instead of retyping them (note N4).

Proof of zero behaviour change: Core.Tests stayed 559/560 with only B-01 failing before the owner's B-01 decision, and is 560/560 after it. The 9 frozen anchors are unchanged.

## R1-78 vs R1-85: the engine's true behaviour (the premise is wrong)

On the fresh Scenario 1 stand, **neither tree is a Crop candidate**, and they are 2.33 m apart.

- **R1-78** (MA-A-0078) has DBH 20.1 cm, ranked 128 of 246. It is Co-dominant with a straight bole (Class A). It **fails
  the base DBH rule**: the top 20% of stems by DBH sets the cut at 22.8 cm. The radial fallback passed it over because
  candidate R1-92, 5.3 m away, kept by its pocket before the fallback began, already covered it. The rack-gap step split
  its run at R1-79, leaving a stretch of only 6 unrepresented stems.
- **R1-85** (MA-A-0085) has DBH 23.2 cm, ranked 42. It is Co-dominant and Class A. It passes the base rule but is
  **dropped from the 5 m pocket** led by R1-92 (24.1 cm, Dominant, 3.6 m away), because Co-dominant is weaker than the
  leader's Dominant crown. The pocket keeps R1-92 and R1-110.
- CompareTrees on the fresh stand gives no winner; the main difference is DBH (key `dbh`).
- Marking R1-85 as Crop moves Crop candidates **56 → 55**. R1-82 (a rack-gap pick) and R1-85 enter. R1-79, R1-88 and R1-92
  leave (inside R1-85's 5.5 m floor at 3.7, 4.5 and 3.6 m). **R1-78 never changes**: it was never a candidate. After the
  mark, R1-85 wins the comparison on the spacing floor.
- Adding a Pending Fell on R1-84 makes the Rack 1 → Rack 2 Extend preview Ready (Comparable), proposing Crop R2-38 and
  Removal R2-31.
- Fresh totals: 56 Crop candidates and 6 Habitat candidates.

## Checks (Repair 1, final commit)

| Check | Result |
|---|---|
| Solution build, Release | 0 warnings, 0 errors |
| UI build, Release | 0 warnings, 0 errors |
| Core.Tests | **560/560** (B-01 allowlist approved, see Status) |
| Frozen anchors | 9/9 verified, 0 drift; `.p0ref` sha256 unchanged |
| Calibration engine tests | 21/21 (after the D1 repair) |
| Calibration API test | 65/65 (57 before Repair 1) |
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

## Repair 1

Start `5a622e0dabf5180ff6d315a213105e17c2ebc97d`. The review's verdicts were right, but some reasons were false. Each
finding was reproduced, pinned by a test that failed on the old explainer, then fixed. The old-explainer run gave
`CALIBRATION-SUMMARY checks=18 passed=11 failed=7`: F1-F4 and the three sweeps failed, with the same false texts the review
quotes.

**F1, rack-gap reasons.** The Crop checklist now has separate `radial` (7 m coverage) and `rack-gap` (8-stem runs, 8 m
from retained Crop Trees) gates, read from production's new `Promotions`, `RackGapRuns` and `RackGapClearanceBlockers`. A
promotion names its step. After marking R1-2, R1-15's exit now reads "The rack-gap step may not pick it: retained Crop
Tree R1-2 (6.6 m away) is within the 8 m rack-gap clearance", ahead of the radial step's own line. It ends with
"Before the change it was a Crop candidate: Picked by the rack-gap step: it split a run of 10 unrepresented stems …".

**F2, comparisons.** With a winner, the summary gives "What admits <winner>" (its route) and "What stops <loser>". The
deciding key is either the first check that the loser fails and the winner does not, or a floor, stronger-neighbour or
pocket relation that works against the loser. R2-56 vs R1-111 now names R2-56's rack-gap pick and R1-111's pocket drop.
Without a winner, the summary says "Main difference". Fresh R1-78/R1-85 is still `dbh`, and after marking R1-85 it is `floor`.

**F3, stronger neighbours.** The text now says the stem "is never offered itself", then gives the neighbour's real status.
R1-3, for example: "R1-8 is not a Crop candidate either".

**F4, Habitat cap and spacing.** These now come from production's `Decide()`. A full rack fails the cap and lists the
members it held when the stem's turn came. Near trees are listed exactly, each with its distance, and "several" is gone.
R1-83, R1-101, R2-62 and R2-125 now fail the cap. R1-101's one near tree is shown as "R1-96 (2.0 m away)", for reference
only, because the cap is checked first.

**Truth sweeps.** These are in `tests/Core/Calibration/CalibrationReasonTests.cs`. Every claim is checked against
production's own records:
- every "X (d m away)" distance;
- the named stronger neighbour and its status;
- the floor tree;
- the pocket drop reason;
- the promotion step, its trigger and the run length;
- the clearance tree;
- short-run lengths;
- named radial cover within 7 m, which must already have existed when that stem's turn came;
- the Habitat decision, rank, rack members and near trees;
- competitor links against the inspector report;
- the comparison rules above;
- delta reasons (the reason now, plus the route before the change);
- Extend lines and exits.

Counts from the final run:

| Sweep | States | Reasons checked | Comparisons | Deltas |
|---|---|---|---|---|
| Fresh stand | 1 | 246 Crop, 246 Habitat, 246 competitor (1,430 links) | all 30,135 pairs (10,640 with a Crop winner, 1,440 with a Habitat winner) | n/a |
| All 246 single Crop marks, then Clear | 246 (0 refused) | 60,516 each of Crop, Habitat and competitor (342,099 links) | 60,270 (the marked tree against every other) | 492 changes, 3,358 Crop and 96 Habitat entries |
| Rack 2 Extend deltas (sample: Crop R1-85, its two strongest competitors felled, Habitat R1-96) | 123 | 316 Extend lines | n/a | 250 changes, 372 Extend entries (4 protected exits) |
| Mixed Habitat / Pending Fell / Crop / Clear | 18 (1 refused) | 4,428 each | 7,170 random pairs | 18 changes |

Cases reached:
- 19,045 stronger-neighbour stems;
- 4,423 rack-gap and 753 radial promotions;
- 1,090 rack-gap clearance exclusions;
- 15,182 short-run exclusions;
- 1,368 pocket drops;
- 1,447 rack-full and 253 too-close Habitat decisions;
- 246 designated trees in the single-mark sweep and 40 in the mixed sweep.

**Siblings also fixed:**
- Extend Habitat lines state their place ("Proposed Habitat Tree 2 of 3 … taken in order of closeness …") instead of
  calling every one "closest".
- An Extend exit names the engine's protection, or a retained Crop Tree that is now closer than the proposal's Crop
  spacing.
- Pocket drops use production's own reason.
- The competitor-role radius comes from the inspector report.
- The DBH text no longer restates the cut rank.
- The Habitat rank is production's order.
- The rival text reads the new constants.
- The chat context describes the two fallback steps and the cap-before-spacing order.
- The page's compare label says "main difference" when there is no winner.

**Notes:**
- **N1.** A casebook folder that is an existing file, or one that cannot be created, now gets a plain 409
  `CasebookFolderRefused`, with no path in the reply or on stderr.
- **N2.** The folder setting is used without its trailing separator, so `link/` is refused. A dangling link is refused too.
- **N3.** Keys are trimmed once, for both the providers and the scrubber.
- **N4.** Done, as listed above.
- **Driver.** The Chromium driver now finds `/usr/bin/chromium-browser` (or uses `CHROMIUM` when set) and passes with no
  variable set.
- **Tests.** API runs 3-5 failed on the old server with 7 failures (a 500 with the path printed to stderr, the trailing-slash
  link written through, the unshaped key echoed) and pass now.

**Screenshots.** All three were regenerated on the repair code, because their reason texts changed, and checked by eye.

**Known limits, left as instructed:**
- N5. Mark Habitat on a Crop Tree replaces the Crop mark (production behaviour), but the banner does not say so.
- N6. After a browser reload, the toolbar shows no selection while the live context still sends the old one.

**Still open:**
- Nothing for B-01: the owner approved the allowlist entry on 2026-12-23, and Core.Tests is 560/560.
- No new real CLI messages were sent in this round.

