# First-Player-Build Woodland Builder Parity & Permanent Tutorial Unlock: build handoff

```text
BUILD HANDOFF
Task:     woodland-builder-parity-unlock-20261212 (Roadmap v1.57-v1.58 first external player build)
Decision: dec-builder-woodland-builder-parity-unlock-20261212-01
Attempt:  att-builder-woodland-builder-parity-unlock-20261212-01
Worker:   claudeAgent / claude-opus-5-5 / effort high (primary builder, no subagents)
Branch:   feat/multi-2d-demo1-parity-permanent-unlock-20261212-v1
Base:     9986ea83a3b533ef6ac510b558f3c28fafe5506d (origin/integration/2d-sim tip at start; origin/main bdeb6a32 untouched)
Lane:     <worktrees>/<t3 worktree for this task> (no other checkout edited)
Unity:    NOT RUN (2D simulator lane). Blender: NOT RUN.
Merge:    nothing merged; no PR opened; origin/main and origin/integration/2d-sim not pushed.
Commits:  6c5163e1a2f81f1db4961a75b8020f3c94100bda (code, tests, Roadmap F-01 cell)
          49c108d1becb17e42ec9fe5bf347fe4f04f99cce (readable locked builder card; browser-check reload handling)
          + the handoff commit that adds this folder (its SHA is the pushed HEAD reported to the coordinator)
.p0ref:   SitkaLab.Core.dll sha256 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 (copied read-only; unchanged at end)
```

## 1. What changed, per requirement

### R1: first-launch gate and permanent unlock
- `store.js`: `DEMO1_BUILDER_TESTING_UNLOCK = false` with a comment recording why (first player build) and that the earned
  unlock lives in its own key (`ccf.multi.demo1.builder-unlock.v1`), never in a woodland save or the tutorial progress.
- The unlock plumbing already existed and was audited, not rewritten: the runner writes the record after every tutorial
  render once Stage 5 is complete; nothing anywhere removes the key; `persistence.reset()` (Reset Tutorial Progress) removes
  only `ccf.multi.tutorial.v1`; Replay clears only the five stage records; saves are server files and never touch it.
- Locked-state copy (calm, plain English): menu tile sub-line "Finish Scenario 1 once to unlock for good"; the lock card
  keeps its sentence and adds "Your Scenario 1 progress is kept. Choose Start or Continue on the Starting Menu to carry on;
  replaying Scenario 1 or resetting tutorial progress later never locks the Woodland Builder again."
- Locked card look (`multi.css`, `multi.html`): the base design covered the whole card with an 82%-opaque "Locked until
  Scenario 1 is complete" overlay, which hid the card name and cut off the guidance line at 1280×720 (seen in this run's
  first screenshots). The locked card now keeps its name and the full guidance line readable, with a small lock icon in the
  corner and a dashed edge; the lock words stay for screen readers (`sr-only`, still the button's `aria-describedby`).
- Stage 5's completion card now tells the player the Woodland Builder is unlocked for good.
- Opening the builder while locked shows only the lock card, focused on Back, and sends no builder request (browser-verified).

### R2: Scenario 1 <-> Woodland Builder parity (Demo 1 scope)
The scope (`SCENARIO_SCOPES.demo1`: three species, Woodland + Regeneration lenses, no money, the 16 hidden Scenario 2+
systems) is one global scope; nothing picks a scope per mode (unit-tested). The engine has no notion of "tutorial" vs
"builder", and the live API matrix below confirms every ability on the replica and on 2/3/5/8-rack stands. The real gaps
were all in how the page treated the Scenario 1 Replica and a running tutorial stage:

| # | Gap found | Fix |
|---|---|---|
| G1 | The replica set `state.scenarioOneWoodland = true` (same recipe as the starter), so with a stored running lesson it was gated like the tutorial: Multi-Cycle Skip hidden before Year 24, the Plant drawer's "Scenario 1 uses…" note, and Extend Treatment needed its own special case. | `main.js`: the replica is never the tutorial starter (`isTutorialStarter = !replica && isScenarioOneStarter()`), so it is gated exactly like any builder stand. |
| G2 | Creating any Woodland Builder stand while a Scenario 1 stage was running left the stage running on the free-play stand (step card, lens limit, simplify mode, Extend Treatment hidden). | `dialogs/woodland.js` calls `hooks.exitGuidedTutorial()` after a successful create, before the stand is drawn; `runner.js exitScenarioOneStage()` pauses only a Scenario 1 stage (progress kept). |
| G3 | Starting or continuing Scenario 1 while the replica was open treated the replica as the starter (`CHECKS.woodlandIsStarter`), so the tutorial ran on the replica instead of building a fresh starter. | `runner.js snapshotOf` carries `scenarioOneReplica`; `checks.js woodlandIsStarter` returns false for it. |
| G4 | (F-02) Replica identity was only a page-memory session pin: lost on reload and on Save -> Load. | See R3. |

No gap was found in: Crop / Habitat marks, competitor read-out (1–5), candidate rings / `Tab` cycling, Stand Inspection,
Work Plan Approve / Execute / Undo, History, Woodland + Regeneration lenses, planting oak/beech with shelters and spot
clearing, or Extend Treatment on 2–8 rack free-play stands. Rack-count branches in the page (`isMultiLaneStand`) only choose
how the frame is read (lane reads at 3+ racks), not which tools exist.

### R3: F-02 and F-01
- **F-02 tutorial exit:** G2 above (unpaused Stage 1 -> Woodland Builder -> Scenario 1 Replica -> Create pauses the stage;
  browser-verified). A replica arriving as a different session (Load, reload) also pauses a running Scenario 1 stage, except
  while the runner itself is building the starter.
- **F-02 identity across reload:** `GET api/multi/view` now also sends the host's woodland badge (`experimentBadge`, only on
  that route; other routes' bytes unchanged). The host already kept "Scenario 1 Replica · …" for the live session.
  `store.js isScenarioOneReplica()` = pinned session OR badge prefix. `api.js` drops a badge when a new session arrives
  without one, so a badge never outlives its woodland.
- **F-02 identity across Save -> Load:** when the open woodland is a replica, `MultiApi.Saves.cs` appends
  ` [Scenario 1 Replica]` to the save label (shortened to Core's 64-character limit); on Load, the badge is put back only if
  the label carries the marker **and** Core says the restored recipe is the Scenario 1 starter with Money off.
  - Trade-off: no save-schema or Core change. The label is the page server's own free-text header field. A replica saved
    before this build reloads as the starter; nothing else changes for any other save (labels and bytes as before).
- **F-01:** the single stale status cell (row 64, last column) of `2D_Simulator_Strategic_Roadmap.md` now says Part 1 and
  Part 2 are both combined on `integration/2d-sim` (Part 2 combine = `aa71ca9b`). 141 -> 141 lines, 50 460 -> 50 535 bytes;
  every other line byte-identical (checked by `diff` with line 64 removed from both).

## 2. Files (`git diff --name-only 9986ea83..HEAD`)
All inside the brief's fence: `src/Ui/MultiApi.{Demo1Builder,Saves,View}.cs`, `src/Ui/multi/{store.js,api.js,main.js,
multi.html,multi.css}`, `src/Ui/multi/dialogs/woodland.js`, `src/Ui/multi/tutorial/{runner.js,checks.js,lessons/02-next-generation.js}`,
`tests/demo1-builder/demo1-builder.test.mjs`, `tests/extend-treatment/edge-extend-treatment.mjs`,
`tests/woodland-builder-parity-unlock/{unlock-parity.test.mjs,parity-api.mjs,browser-check.mjs}`, the Roadmap (F-01 cell),
and this folder. Nothing under `map/view25d/**`, `tests/view25d-**`, `assets/**`, `src/Core/**`, `wwwroot/**`, `Assets/`,
`Packages/`, `ProjectSettings/`, `Docs/Project/**`. No new page module, package or dependency.

## 3. Verification (all run by this worker on this host, from `Tools/MultiRackSitkaP1Lab`)
Toolchain: `/usr/bin/dotnet` (no `~/.dotnet` here) resolves SDK **8.0.133** via `global.json`; node v26 with
`NODE_OPTIONS=--no-warnings`; `/usr/bin/chromium` headless with `--disable-gpu` + ANGLE SwiftShader (WebGL2 available).
Logs: `<files>/CCF/Verification/woodland-builder-parity-unlock-20261212/logs/` (the durable Files drive) (base-* = same suite at the base).

| # | Command | Result (base 9986ea83 -> this branch) |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (SDK 8.0.133) | **PASS** 0 Warning(s), 0 Error(s) (final build) |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS** 44 modules, acyclic, all reachable from main.js, 1 module script tag |
| 3a | `node tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` (new) | **PASS 16/16** |
| 3b | `node tests/woodland-builder-parity-unlock/parity-api.mjs` (new, live Release server it starts and stops) | **PASS 101/101** (matrix in §4) |
| 3c | `node tests/demo1-builder/demo1-builder.test.mjs` | 47/47 -> **PASS 47/47** (U01/U02 updated, §5) |
| 3d | `node tests/demo1-builder/demo1-api-contract.mjs` (live) | 72/72 -> **PASS 72/72** |
| 3e | `node tests/extend-treatment/extend-treatment-api.mjs` (live) | 70/70 -> **PASS 70/70** |
| 3f | `node tests/extend-treatment/test-extend-preview-rings.mjs` | **PASS 17** assertions |
| 3g | `node tests/tutorial-s1-50yr/stages.test.mjs` (Stage 1 / Scenario 1) | 21 -> **PASS 21** assertion groups |
| 3h | `node tests/tutorial-planting/chapter2.test.mjs` (Chapter 2) | **PASS 52** assertions |
| 3i | `node tests/tutorial-ch3/chapter3.test.mjs` | **PASS 19** assertion groups |
| 3j | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 11/11 -> **PASS 11/11** |
| 3k | `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** (1 group) |
| 3l | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` (shortcuts) | 52/52 -> **PASS 52/52** |
| 3m | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` (Wave 2) | 18/18 -> **PASS 18/18** |
| 3n | `node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS 76/76** |
| 3o | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** 145 checks, 0 failed |
| 4a | `node tests/woodland-builder-parity-unlock/browser-check.mjs <shots> 1920x1080` (new; Chromium `--disable-gpu` + SwiftShader, fresh profile, own scratch server) | **PASS 47/47** |
| 4b | the same at `1280x720` | **PASS 47/47** |
| 4c | `BROWSER=/usr/bin/chromium node tests/extend-treatment/edge-extend-treatment.mjs <url>/multi <shots> 1920x1080` (scratch server) | **PASS 47/47**; scene materials 32 -> 34, programs 24 -> 24; page 1920/1920, panel 398/398 |
| 4d | the same at `1280x720` | **PASS 47/47**; scene materials 32 -> 34, programs 24 -> 24; page 1280/1280, panel 318/318 |
| 5 | `git diff --check`; `.p0ref` sha256; fence audit `git diff --name-only 9986ea83..HEAD`; Roadmap line/byte check | clean; unchanged; all paths inside the fence; 141 -> 141 lines, only line 64 differs |

Notes: 4c/4d ran on the build just before the last two CSS rules (`min-width: 0` and `white-space: normal` on the locked
builder card's text, Starting Menu only, so the guidance line wraps instead of being cut off at 1280×720); 4a/4b ran on the
final build. A first attempt at 4a-4d timed out (exit 124) while another lane's heavy
Chromium run shared this host (load average about 10); nothing of this lane was left running; the reruns above used longer
timeouts. Browser-check reloads always pass through the painted introduction and then close the Starting Menu ("Back to
the woodland"); its two-way flash watch saw no frame with the builder card in the wrong state on any load.

Browser checks, per viewport: fresh profile -> introduction -> Starting Menu with the builder locked ("Start Guided
Tutorial", no unlocked-card flash), lock card only, no builder request, Back clean; Scenario 1 complete -> the runner writes
the unlock -> unlocked ("Replay Scenario 1"); survives reload, Reset Tutorial Progress (Scenario 1 back to Start) and another
reload; running Stage 1 -> Woodland Builder -> Scenario 1 Replica -> stage paused, "Scenario 1 Replica", Extend Treatment
offered, Scenario 1 button follows the kept progress; reload keeps it; Save -> another woodland -> Load keeps it; reload
after Load keeps it; 5-Rack Sitka Plantation offers Extend Treatment; no horizontal scroll at any checkpoint; zero console /
CSP errors; zero HTTP 404 / 5xx. Screenshots (outside the repo, in the durable evidence folder): `unlock-l-menu-locked`,
`unlock-l-lock-card`, `unlock-u-menu-unlocked`, `replica-f-created`, `replica-f-reloaded`, `replica-f-loaded`,
`builder-m-sitka-5` at both viewports, plus the Extend Treatment set.

## 4. Parity audit (live API, `parity-api.mjs`)
Each stand is Age 25, Money off, within the dynamic rack cap at 14.0 m minimum management-rack width; species on screen are
only Sitka spruce / sessile oak / European beech, before and after 8 years.

| Ability | Replica (2) | 2 racks | 3 racks | 5 racks | 8 racks |
|---|---|---|---|---|---|
| Crop Tree + Habitat Tree marks | PASS | PASS | PASS | PASS | PASS |
| Competitor read-out (1–5 badges source) | PASS | PASS | PASS | PASS | PASS |
| Candidate rings read (`G` / `Tab` source) | PASS | PASS | PASS | PASS | PASS |
| Pending Fell add + Undo | PASS | PASS | PASS | PASS | PASS |
| Extend Treatment preview (N − 1 targets) | PASS | PASS | PASS | PASS | PASS |
| Plant oak + beech, shelters, spot clearing | PASS | PASS | PASS | PASS | PASS |
| Work Plan Approve -> Execute | PASS | PASS | PASS | PASS | PASS |
| Multi-Cycle Skip (2 cycles = 8 years) | PASS | PASS | PASS | PASS | PASS |
| History index | PASS | PASS | PASS | PASS | PASS |
| Regeneration readings (ecology) | PASS | PASS | PASS | PASS | PASS |

Page-only abilities (Stand Inspection `I` / middle-click, `Tab` cycling, `1`–`5` badges, lenses) have no mode or rack-count
gate in the page; they stay covered by the re-run wave2 (18/18), candidate-cycling (76/76) and shortcuts (52/52) suites, and
Extend Treatment visibility on the replica and the 5-rack preset was checked in the browser. Extend Treatment stays hidden
during the guided tutorial (existing Edge check G and `guidedTutorialActive`).

## 5. Test changes that assert new behaviour
- `demo1-builder.test.mjs` U01/U02: asserted the old shipped `true`; now assert `false` and that a fresh browser is locked
  (U02 still proves what `true` would do). Reason: the brief switches the flag off for the first player build.
- `edge-extend-treatment.mjs`: after it clears browser storage it now stores the earned unlock record (the builder is locked
  by default now); `BROWSER` env overrides the Windows Edge path and adds `--disable-gpu` on Linux.

## 6. Open items / risks
- O-1 Completion of Scenario 1 in the browser was simulated by storing "all five stages complete" tutorial progress (with
  every real step id); the page's own runner then wrote the unlock. Playing all five 50-year stages was not driven.
- O-2 A replica saved **before** this build has no label marker, so it still loads as the Scenario 1 starter.
- O-3 Starting Scenario 1 from an open replica with unsaved work shows the usual discard dialog; if the player cancels it,
  the chosen stage stays running on the replica until the next reload (then it pauses). Rare and harmless.
- O-4 Money On rebuild (`BuildFreshFromActive`) of a replica drops the replica badge; Money is hidden in Demo 1.
- O-5 The Roadmap row 64's first (status-title) column still reads "Part 2 (Extend Treatment) Built — Pending Review
  (v1.56)"; the brief allowed only the one notes cell, so it was left for the next Roadmap writer.
- O-6 Older browser drivers that click the builder on a fresh profile (custom-woodland-ui, birch-alder-part2-ui,
  phase2a-ui, …, Scenario 2 era) will now meet the lock card; they were not part of this run.
- Not run (per brief): Core.Tests, Phase1Save.Tests, Demo1Rectangular.Tests, selftest.sh, full 2d-gate.sh, view25d slice
  runner, Unity.

## 7. Owner manual test steps
1. Build and start the simulator as usual; open `/multi` in a **fresh** browser profile (or clear site data).
2. Click through the three-page introduction. The Starting Menu shows **Start Guided Tutorial** and a **locked** Woodland
   Builder card ("Finish Scenario 1 once to unlock for good"). Click it: only the lock card appears; **Back** returns.
3. Finish Scenario 1 (all five stages). The final card says the Woodland Builder is unlocked; open the Starting Menu: the
   card is unlocked and the Scenario 1 button says **Replay Scenario 1**.
4. Reload the page: still unlocked. Learn -> **Reset Tutorial Progress** -> confirm: still unlocked (Scenario 1 back to
   Start). Reload again: still unlocked. Replay Scenario 1: still unlocked.
5. Start Scenario 1 (step card running). Menu -> Woodland Builder -> **Scenario 1 Replica** -> Create (Replace if asked).
   The step card disappears, the status bar says **Scenario 1 Replica**, and Work Plan shows **Extend Treatment**.
6. Reload: still "Scenario 1 Replica" with Extend Treatment. Menu -> Load Saved Woodland -> save to a slot; create another
   woodland; load the slot: still "Scenario 1 Replica" with Extend Treatment; reload once more: unchanged.
