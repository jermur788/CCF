# BUILDER RESULT — Scenario 2, Part 2: Screen Picker & Defaults

| Field | Value |
|---|---|
| Builder | claudeAgent/claude-sonnet-5-5/medium |
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Scenario2-ScreenPicker-20261204` |
| Branch | `feat/multi-2d-scenario2-screen-picker-v1` |
| Base | `610d9296f3b1d4fa39750d4bd8776a3fe650557d` |
| Implementation commit | `18a425f338253d99220cb7950683514d239c191d` |
| Docs commit | this file's commit (child of the implementation commit) |

## Files changed vs base (implementation commit)

```
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js
A  Tools/MultiRackSitkaP1Lab/tests/woodland-picker/run-scenario2-picker-edge.sh   (mode 100755)
A  Tools/MultiRackSitkaP1Lab/tests/woodland-picker/scenario2-picker.test.mjs
```
The docs commit adds only this file. `TASK-PACKET.md` and `routing-ledger.jsonl` are untouched.

## What changed in `woodland.js`

- `SCENARIO2` constant (preset id, picker value, verbatim title/description, site note, preview note) with a comment
  explaining why the card is client-side: `ForestMakerPresets.All` omits the preset and there is no preview route by preset id.
- One radio (`preset:working-mixed-forest-v1`) added via `addRadio`, same `name="woodland-choice"`, placed directly after the
  four server presets (before the built-ins and Custom). Relative order of every existing choice is unchanged.
- `onWoodlandFieldChanged`: switch defaults (`economy`, `standing deadwood`, `jay` on; `nearby oak`, `storm` off) are applied
  only when the selection *changes to* this card (`scenario2Applied` flag), so later switch edits survive.
- `siteLock`: returns "Site fixed by this preset: Dry Ridge 25 % / Moist Slope 75 %." for the card, so the existing
  `renderSiteControls` disables the select and `selectedSiteMoisture()` returns null (no `siteMoisture` member).
- `requestWoodlandPreview`: this card renders a static box (title, description, engine note, existing
  `FOREST_MAKER_DISCLOSURE`), enables Create, bumps `previewSeq`, and sends no preview request.
- `populateOptionsUi` resets `scenario2Applied`, so a re-open starts from the dialog's own defaults.
- `submitNewWoodland` is unchanged: the existing code already yields `choice:"preset"`, `presetId`, `recipe:null`,
  `builder:null` for this card.

No forestry value, width, stem count, seed, share or geometry is computed in JavaScript.

## Verification (run from `Tools/MultiRackSitkaP1Lab`, `DOTNET_ROOT=/home/jer/.dotnet`)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS** — `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 3 | `node tests/woodland-picker/scenario2-picker.test.mjs` | **PASS** — `SCENARIO2-PICKER-SUMMARY checks=9 failed=0` |
| 4 | `bash tests/woodland-picker/run-scenario2-picker-edge.sh` | **PASS** — all S/F/W/C/Z checks PASS, `SCENARIO2-PICKER-EDGE PASS` |
| — | Core / Corridors suites, 2.5D suites, `selftest.sh`, full `build/2d-gate.sh`, Unity | **NOT TESTED — excluded by packet** |

## Observed payload / response evidence

POST body built by the dialog (T1) and sent to the real server (T2; only the `fence` value differs, taken from the live
`GET api/multi/view`):

```json
{"fence":{"sessionId":"…","source":{…},"planStateRevision":…},"choice":"preset","presetId":"working-mixed-forest-v1",
 "recipe":null,"builder":null,"economyEnabled":true,"confirmDiscardUnsaved":false,"jayAcornDispersal":true,
 "nearbyOakWoodland":false,"stormModel":0,"standingDeadwood":true}
```

Real server (Release DLL, loopback ephemeral port, `--multi-experiment=ma-1`):
- served `multi/dialogs/woodland.js` → 200, contains the preset id, exact title, exact description;
- `POST api/multi/woodland/new` → **200**; top-level keys: `ecology, economy, economyEnabled, experimentBadge,
  hasUnsavedProgress, historyTruncated, labels, payloadBudgetExceeded, projectionCompacted, recipe, refusal, reviewPreview,
  scenes, stage4, stage4Compacted, totalRecordedYears, view`;
- `view.areas` ids `["MA-A","MA-B","MA-C"]`; `view.experiment.experimentId` = `mad-fm-working-mixed-forest-v1`;
  `len(view.areas[].trees)` = `[240, 240, 240]`;
- SIGINT → exit 0; `git status` of the lab unchanged; scratch dir removed; no server process left.

## Deliberate non-actions / decisions

- No `src/Core/**`, `MultiRoutes.cs`, csproj, `multi.html` or `store.js` change; no new UI module.
- `recipe: null` / `builder: null` are sent explicitly (as the existing preset path does); T1 asserts both are `null` rather
  than absent. The packet's "no recipe, no builder" is read as "no recipe/builder object".
- The radio sits after the server presets rather than after Custom, keeping the preset group together; no existing order changed.
- "Nearby oak woodland unchecked (and disabled by the jay logic)": jay is on for this card, so the existing logic leaves the
  nearby-oak switch enabled but unchecked.
- T2 passes the scratch `fixtures/derived` directory as the fixture argument (as `ui-smoke-multiarea.sh` does for its fixture
  directory) while the process cwd is the scratch work directory.
- The static preview note and the site note use only the packet's pre-settled wording and numbers.

## Known limitations

- The DOM stand-in is not a browser: no layout, CSS or real focus; the card was not viewed in a rendered browser.
- The static preview shows no stem/cell counts (the server has no preview route for the preset id).
- `confirmDiscardUnsaved` is tested for the no-unsaved-progress path only; the discard-confirm flow is existing, unchanged code.

## Remaining gates for independent review

Rendered-browser look of the card and preview box; the excluded suites above; confirmation of `git diff --name-status
610d9296...HEAD` fence; reviewer's own run of commands 1–4.

## Repair round 2

Files: `src/Ui/multi/dialogs/woodland.js`, `tests/woodland-picker/scenario2-picker.test.mjs`, `tests/woodland-picker/run-scenario2-picker-edge.sh` (all under `Tools/MultiRackSitkaP1Lab`). Fence unchanged.

- **F1** Cause: entering Scenario 2 overwrote the shared switches and leaving only cleared `scenario2Applied`. Fix: snapshot the five switches on entry, restore them on leaving (re-entry snapshots again; a fresh open still resets via `populateOptionsUi`). Tests: `F1 switching away…` (Scenario 2 then Pure Sitka, no edits, create body) and `F1 re-entering…`.
- **F2** Cause: nearby oak followed only the jay rule. Fix: `renderCustomVisibility` locks it (checked=false, disabled=true) while Scenario 2 is selected; other choices keep the jay rule. Test: `F2 nearby oak…` (locked with jay on, unlocked after switching away with jay restored on, jay-off rule still applies).
- **F3** Cause: Scenario 2 static preview ran only after the 150 ms debounce, so an earlier refusal could disable Create. Fix: `onWoodlandFieldChanged` clears the timer and, for Scenario 2, calls `showScenario2Preview()` synchronously (bumps `previewSeq`, renders the static box, enables Create) with no debounce; older replies are dropped by the existing `seq` check. Test: `F3 a stale preview refusal…` (deferred preview fetch, manual timers, refusal resolved after selecting Scenario 2; box, Create state, no refusal text, create body omits `siteMoisture`).
- **F4** Cause: after Z01 timed out the script called an unbounded `wait`. Fix: initial SIGINT guarded with `|| true`; if still alive after the loop, record Z01 FAIL and SIGKILL, so Z02–Z05 and scratch removal always run and the script exits nonzero. Not exercised against a hung server (no safe way to force one); verified by reading and by the passing normal path.

Create bodies asserted:
- Scenario 2: `{fence, choice:"preset", presetId:"working-mixed-forest-v1", recipe:null, builder:null, economyEnabled:true, confirmDiscardUnsaved:false, jayAcornDispersal:true, nearbyOakWoodland:false, stormModel:0, standingDeadwood:true}` (no `siteMoisture`).
- Switched-away Pure Sitka: `{fence, choice:"preset", presetId:"fm-064-pure-sitka-v1", recipe:null, builder:null, economyEnabled:false, confirmDiscardUnsaved:false, jayAcornDispersal:false, nearbyOakWoodland:false, stormModel:0, standingDeadwood:false, siteMoisture:"Neutral"}`.

Gates (re-run): build 0 warnings / 0 errors; `MODULE-GRAPH PASS: 31 modules, acyclic`; picker test `SCENARIO2-PICKER-SUMMARY checks=13 failed=0`; edge script `SCENARIO2-PICKER-EDGE PASS` (Z01–Z05 PASS). Against the previous woodland.js the new F1/F1/F2/F3 checks fail (`failed=4`).

Remaining limitation: still no rendered-browser check; the F4 kill path was not run against a genuinely hung server.
