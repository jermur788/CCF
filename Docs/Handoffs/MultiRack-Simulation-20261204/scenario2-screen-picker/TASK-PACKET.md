# TASK PACKET — Scenario 2, Part 2: Screen Picker & Defaults

| Field | Value |
|---|---|
| Manager / coordinator | DeepSeek V4.1 Flash (read-only coordination, worktree setup) |
| Primary builder | Claude Sonnet 5.5, effort `medium` (T3 provider `claudeAgent`) |
| Fallback builder | Claude Opus 5.5, effort `medium` |
| Independent reviewer | separate fresh read-only thread, different model family (Codex GPT-6.2 Sol `medium`) |
| Repository | `https://github.com/jermur788/CCF` |
| Worktree (sole writer) | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Scenario2-ScreenPicker-20261204` |
| Branch | `feat/multi-2d-scenario2-screen-picker-v1` |
| Base (`origin/integration/2d-sim`) | `610d9296f3b1d4fa39750d4bd8776a3fe650557d` |
| Verification tier | UI picker module test + server end-to-end of the create call + Release build + module-graph |
| Task class | Approved bounded implementation packet; design defaults pre-settled by the owner |

You are the ONLY writer of this worktree. Do not touch any other checkout or branch. Do not merge, do not
push to `integration/2d-sim`, do not create the review branch.

## Objective

Expose the already-integrated `.NET` preset `working-mixed-forest-v1` ("Scenario 2 — Working Mixed Forest") on the
New Woodland dialog so a player can select the card and start that woodland from the UI, with the scenario's feature
defaults pre-set and no new forestry maths anywhere in JavaScript.

## The one thing to understand before you code

`ForestMakerPresets.All` deliberately excludes Scenario 2: *"All feeds the New Woodland dialog, which gains the
scenario in a later UI task."* `GET api/multi/woodland/options` therefore never lists it, and `src/Core/**` is
**forbidden** in this packet. There is also no `presetId` preview route: preview takes a full recipe or a builder.

**Coordinator decision (recorded, not yours to redesign):** the Scenario 2 card is a *client-side* card in
`dialogs/woodland.js`, described by the pre-settled title/description below, with a static preview box. Creation
still goes through `POST api/multi/woodland/new` as `choice: "preset"` + `presetId: "working-mixed-forest-v1"`,
which already resolves the preset, applies browse 0.25 and generates the stand deterministically on the server.
This keeps D-020 ("the dialog invents zero forestry constants") intact: the UI computes no widths, stems, seeds,
shares, cell counts or geometry, and never posts a recipe for this card.

**Verified before dispatch** (real process, base `610d9296`, `src/Ui/SitkaP1.Ui.csproj -c Release`):

```
POST /s/<cap>/api/multi/woodland/new
{"choice":"preset","presetId":"working-mixed-forest-v1","economyEnabled":true,
 "jayAcornDispersal":true,"nearbyOakWoodland":false,"stormModel":0,
 "standingDeadwood":true,"confirmDiscardUnsaved":true,"fence":{...}}
-> 200, view.areas = ["MA-A","MA-B","MA-C"], experimentId "mad-fm-working-mixed-forest-v1"
```

So no Core change is needed. If you think you need one, stop and report.

## Authorised write fence (exact)

Allowed:

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` — only if selection state genuinely requires it
- `Tools/MultiRackSitkaP1Lab/tests/woodland-picker/**`
- `Docs/Handoffs/MultiRack-Simulation-20261204/scenario2-screen-picker/**`

Forbidden: `src/Core/**`, `src/Ui/multi/map/view25d/**`, any other `src/Ui/multi/**` file, `Assets/**`, `Packages/**`,
`ProjectSettings/**`, `Docs/Project/**`, `origin/main`, `integration/2d-sim`, all other branches/worktrees, and the
9 frozen simulation anchors.

**Do not add a new module under `src/Ui/multi/`.** The module-graph gate requires each module to be routed in
`MultiRoutes.cs` and referenced in `SitkaP1.Ui.csproj`, both outside the fence. Stay inside `woodland.js`.

## Pre-settled UI copy (verbatim; do not reword)

- Preset id: `working-mixed-forest-v1`
- Card title: `Scenario 2 — Working Mixed Forest`
- Card description / preview text:
  `A 60×80 m (0.48 ha) 3-rack developing mixed stand: 50% Sitka spruce, 20% Scots pine, 15% Sessile oak, and 15% European beech arranged in realistic spatial pockets.`
- Defaults applied when the card is selected: `economyEnabled: true`, `standingDeadwood: true`,
  `backgroundBrowsePressure: 0.25` (engine-side, nothing for you to send), `jayAcornDispersal: true`,
  `stormModel: 0`. Site is fixed by the preset (Dry Ridge 25 % / Moist Slope 75 %).

## Required behaviour

1. **Picker row.** Append one radio, value `preset:working-mixed-forest-v1`, to `woodland-choices`, built the same
   way as the server presets (`addRadio`, same `name="woodland-choice"`). Show the exact title and the description.
   Do not remove or reorder the four server presets, the two built-ins, or Custom.
2. **Selection.** When this card is selected: set `woodland-economy`, `woodland-standing-deadwood` and `woodland-jay`
   checked; `woodland-nearby-oak` unchecked (and disabled by the existing jay logic); `woodland-storm` unchecked;
   lock the site select with a truthful "site fixed by this preset" note; disable Create only if something is
   genuinely refused. Defaults must be applied only when the *selection changes* to this card, so the player can
   still turn a switch off afterwards.
3. **Preview.** Selecting the card must not leave "Requesting server preview…" on screen and must not POST a recipe.
   Render a static preview box in the same shape as the built-in stands (`renderPreviewBox(..., builtIn)` precedent):
   title, description, a one-line note that the engine generates the stand deterministically from the preset, and the
   existing `FOREST_MAKER_DISCLOSURE` constant (already in the file, reused). Reuse existing helpers; add no numbers.
4. **Create.** `onWoodlandCreate()`/`submitNewWoodland` must post `choice: "preset"`, `presetId:
   "working-mixed-forest-v1"`, the five switch values, `fence: currentFence()`, `confirmDiscardUnsaved` as today, and
   `recipe: null` / `builder: null`. No `siteMoisture` member (the select is locked). No client-side defaults that
   survive a re-open (the existing reset in `populateOptionsUi` stays authoritative).
5. **After create.** With 3 areas returned, the existing `useLaneReads` path (`refreshMultiStandFrame`) must run
   unchanged. Show the usual "Started new woodland" announcement.
6. **Reopen.** Opening the dialog again shows the card, defaults reset to today's behaviour (the dialog's own reset
   lines), and no stale Scenario 2 state leaks into another choice.

Keep the file's existing comment style. Explain the one non-obvious reason (why this card has no server preview)
in a short comment; do not narrate every line.

## Required tests (`tests/woodland-picker/`)

**T1 — `scenario2-picker.test.mjs`** (plain node, no packages; run directly). Follow the precedent of
`tests/custom-woodland-ui/compact-frame.test.mjs`: import the real `src/Ui/multi/dialogs/woodland.js` with a minimal
fake DOM, stub `window.fetch`, drive the real dialog functions. Assert:
- the picker contains `input[name="woodland-choice"][value="preset:working-mixed-forest-v1"]` with the exact title and
  description text;
- selecting it sets the five switch values as specified and locks the site;
- `onWoodlandCreate()` issues exactly one `POST api/multi/woodland/new` whose JSON body deep-equals the expected body
  (preset choice, preset id, five switches, fence, confirm flag; no `recipe`, no `builder`, no `siteMoisture`);
- a stubbed 3-area success response is applied as a 3-rack frame (assert the frame path runs and 3 areas are visible
  in the resulting state), i.e. the Scenario 2 card takes the same 3+-area route as the built-ins;
- a refusal response for this card shows the notice and does not announce a new woodland.
Print one line per assertion and a final `SCENARIO2-PICKER-SUMMARY checks=<n> failed=<n>`; exit non-zero on failure.

**T2 — `run-scenario2-picker-edge.sh`** (bash + curl + python3, Linux; model it on the server-start pattern in
`tests/ui-smoke-multiarea.sh`). It must:
1. require `src/Ui/bin/Release/net8.0/sitkap1-ui.dll` (build first; do not build inside the test);
2. start that DLL on an OS-assigned loopback port, with a scratch working directory outside the repo holding
   `fixtures/derived/p1d-30m-sitka-adult-v1.sitkap1fx.json`, `XDG_DATA_HOME` in the scratch dir, and
   `--multi-experiment=ma-1`; kill it with SIGINT and clean the scratch dir in a `trap`;
3. read the capability URL from its stdout; GET `api/multi/view` for the fence (`sessionId`, `source`,
   `planStateRevision`) — the same shape the page's `currentFence()` sends;
4. GET the served `multi/dialogs/woodland.js` and assert it contains `working-mixed-forest-v1`, the exact title and
   the exact description (this is the "card appears in the picker" evidence served by the real process);
5. POST `api/multi/woodland/new` with **the exact body T1 asserts**, with `Origin` set to the origin and
   `Content-Type: application/json`; require `200`, `view.areas` ids exactly `["MA-A","MA-B","MA-C"]`, experiment
   `mad-fm-working-mixed-forest-v1`, and non-empty tree counts per rack; print the observed keys/values used;
6. assert the repo's tracked tree is unchanged by the run (`git status --porcelain` for
   `Tools/MultiRackSitkaP1Lab`) and that no process or scratch file is left behind;
7. exit 0 only if every check passes; print `PASS`/`FAIL` per check.

Assert only fields you have actually observed in the response; if a field you wanted is absent, assert what exists
and record it in the result. Do not assert unverified biology or badge strings.

## Verification commands (all must be run and reported)

```bash
export DOTNET_ROOT=/home/jer/.dotnet; export PATH=/home/jer/.dotnet:$PATH
cd /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Scenario2-ScreenPicker-20261204/Tools/MultiRackSitkaP1Lab

# 1. Pinned .NET 8 Release build: must be 0 warnings / 0 errors
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers

# 2. Module graph: must PASS, acyclic
node build/2d-gate/module-graph.mjs

# 3. Picker module test
node tests/woodland-picker/scenario2-picker.test.mjs

# 4. Server end-to-end of the create call
bash tests/woodland-picker/run-scenario2-picker-edge.sh
```

Environment note: `.p0ref/` is **already seeded** in this worktree with `SitkaLab.Core.dll` SHA-256
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, which is the hash `SitkaP1.Core.csproj`
enforces. **Do not run `build/build-p0-core-ref.sh`** — on this machine it produces `bcbdbf05…` and the build
refuses. If `.p0ref` is ever missing, copy `SitkaLab.Core.dll`, `SitkaLab.Core.dll.sha256` and `provenance.txt`
from `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Floor-20261204/Tools/MultiRackSitkaP1Lab/.p0ref/`
and verify the hash before building.

**Do not** run the Core/Corridors suites, the 2.5D suites, `selftest.sh`, the full `build/2d-gate.sh`, or Unity.
They are excluded by this packet; report them `NOT TESTED — excluded by packet`.

## Commits and documents

- One implementation commit for the UI + tests, then one docs commit, both on
  `feat/multi-2d-scenario2-screen-picker-v1`.
- Every commit needs the trailer line `Executed-By: claudeAgent/claude-sonnet-5-5/medium` (or the true executed
  model if you were dispatched on the fallback).
- Write `Docs/Handoffs/MultiRack-Simulation-20261204/scenario2-screen-picker/BUILDER-RESULT.md`, using the Part 1
  result (`../scenario2-working-mixed-forest/BUILDER-RESULT.md`) as the format: HEAD, base, files changed, exact
  commands, PASS/FAIL/NOT TESTED per gate, the observed payload/response evidence, what was deliberately not done
  (no Core change), known limitations, remaining gates for independent review.
- Leave `TASK-PACKET.md` and `routing-ledger.jsonl` in that folder **unchanged**; the coordinator owns the ledger
  and appends to it after your run.
- Do not create `INDEPENDENT-REVIEW.md` — the reviewer writes it on the review branch.

## Acceptance criteria

| # | Criterion | Evidence |
|---|---|---|
| A1 | Scenario 2 card appears in the picker with the exact title and description | T1 assertion + T2 served-module assertion |
| A2 | Selecting it applies the five defaults and locks the site | T1 assertion |
| A3 | Create posts the exact preset payload; no recipe, builder or siteMoisture; no JS forestry maths | T1 deep-equal assertion |
| A4 | The woodland really loads with 3 racks from the real server | T2: `200`, `MA-A..MA-C`, non-empty racks |
| A5 | Release build 0/0 and module graph PASS, acyclic | commands 1 and 2 |
| A6 | No path outside the fence changed; no stray .meta, no new UI module, no temp files | `git diff --name-status 610d9296...HEAD` |

## Stop and report if

- the card cannot be added without editing `src/Core/**`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `multi.html` or any
  other out-of-fence file;
- the create call for the preset changes any existing preset's behaviour or needs a shared code change;
- `.p0ref` is missing or its hash is not the pinned value;
- a gate fails after one bounded repair attempt;
- you would have to invent a forestry number, recipe field, or a server response field to make the test pass.

Report the failure with the exact command and output rather than widening scope.
