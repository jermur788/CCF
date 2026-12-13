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

## 8. Repair 1 (after the independent review: INTEGRATION DECISION: NEEDS CHANGES)

```text
REPAIR 1
Decision: dec-repair1-woodland-builder-parity-unlock-20261213-01
Attempt:  att-repair1-woodland-builder-parity-unlock-20261213-01
Worker:   claudeAgent / claude-opus-5-5 / effort high (primary builder, no subagents)
Start:    96e68cbfc97c36d5f539bbf3da9a247ee84430c2 (reviewed HEAD; not rebased onto the newer integration/2d-sim)
Commits:  7c8a751e2fc777573c23dbb5774d820d564ff0a6 (REV-01..04 code + tests)
          + the handoff commit that updates this file and the ledger (its SHA is the pushed HEAD)
Review:   review/multi-2d-demo1-parity-permanent-unlock-20261212-v1 INDEPENDENT-REVIEW.md (REV-01 MAJOR, REV-02..04 MINOR, REV-05 NIT)
Lane:     <worktrees>/<t3 worktree for this repair> (the feature branch is pushed from it as HEAD:<branch>, fast-forward only)
Unity:    NOT RUN. Merge: none. PR: none. origin/main and origin/integration/2d-sim not pushed.
.p0ref:   SitkaLab.Core.dll sha256 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 (copied read-only; unchanged)
```

### 8.1 Findings -> fix / deferred

| Finding | Severity | Result | What changed |
|---|---|---|---|
| REV-01 replica relabelled "Tutorial woodland" on the first command after reload or Save -> Load | MAJOR | **Fixed** | `store.js` new pure `badgeAfterReply(currentBadge, prevSessionId, payload)`; `api.js` `publishPayload` now uses it. The top-level `experimentBadge` (the host's own badge, sent by view / stand / create / load replies) is always taken. `ecology.experimentBadge` (Core's raw text, no replica prefix, sent by every command reply) may only fill the badge when the session changed or no badge is known yet; it never overwrites a known badge of the same session. A badge is still never carried over to a different session. |
| REV-02 loading a non-replica builder save while a Scenario 1 stage runs keeps the stage running | MINOR | **Fixed** (inside the fence) | `tutorial/runner.js` `tutorialAfterRender`: the existing "a different woodland arrived" pause now fires for any free-play builder stand: the replica, or a recipe the server marks `demo1Rectangular: true` (only Demo 1 rectangular builder stands carry it; the Scenario 1 starter never does). `dialogs/saves.js` (outside the fence) is untouched. Other legacy woodlands keep the existing dock behaviour (the "Create the starter woodland" retry). |
| REV-03 cancelling the discard dialog on Start / Continue leaves the stage running on the replica | MINOR | **Fixed** | `tutorial/runner.js` `chooseScenarioOne`: when a starter must be built over unsaved work, Start / Continue now waits exactly like Replay (`ui.pendingReplay` + `completePendingReplay`): nothing is persisted until the new Year-0 starter session exists; Cancel keeps the open woodland in free play. Without unsaved work the old immediate path is unchanged. |
| REV-04 non-replica saves are not defensively stripped of the replica marker | MINOR | **Fixed** | `MultiApi.Demo1Builder.cs` new `WithoutScenarioOneReplicaSaveMarker(label, slot)` removes any trailing ` [Scenario 1 Replica]` (falls back to the slot name if nothing is left); `MultiApi.Saves.cs` uses it for every non-replica save. No forestry math, no Core change, no save-schema change. |
| REV-05 Roadmap row 64 first column still stale | NIT | **Deferred** (as instructed) | The F-01 fence allows only the one notes cell; stays an owner follow-up (O-5). |

**Why a client-side fix for REV-01.** The prefix lives only in the page server's `MultiSessionState.Badge`; Core's
`MultiAreaWorkPlanAdapter.ExperimentBadge` (`src/Core/**`, forbidden) feeds `ecology.experimentBadge`, and the adapter is
also rebuilt by `MultiSessionHost.cs` (outside the fence) on several paths. Making every one of the ~13 command reply shapes
carry the host badge would touch many records in `MultiApi*.cs` for no gain. The page already has one place where every
reply is published (`publishPayload`), so the rule "a reply without the host badge never downgrades the known host badge of
the same session" fixes every route at once, including any future one, and is unit-testable as a pure function.

### 8.2 New and changed tests
- `unlock-parity.test.mjs` (16 -> 20): REV01-01 (pure `badgeAfterReply`: replica kept through 11 command replies, a host
  badge always wins, a new session clears or takes Core's text, the guided starter is unaffected); REV02-01; REV03-01
  (the unsaved-work branch persists nothing; a Start / Continue plan is applied only to a new Year-0 starter); REV04-01.
  F02-02 / F02-04 / F02-07 updated to the new code shape (same behaviour asserted).
- `parity-api.mjs` (101 -> 141, live server): section 3 replays the page's own `badgeAfterReply` over every listed route
  (crop/mark, habitat/mark, competition, hit, cell, pending/add, pending/remove, extend-treatment/accept, plant/add,
  plan/approve, plan/execute, year/advance, year/skip) **after a reload** and **after Save -> Load**; each step also checks
  the host's own view read still names the replica in the same session; it proves the replies carried only Core's unprefixed
  badge (the REV-01 case). It also checks the `demo1Rectangular` recipe mark REV-02 relies on (builder stand yes, replica no).
- `browser-check.mjs` (47 -> 53 per viewport): after the reload and after Save -> Load, a Crop Tree mark and an Advance Year
  are played through the page's own `commands.js`; each asserts the status bar still says "Scenario 1 Replica", Extend
  Treatment is offered, the tutorial dock is not active, `isScenarioOneReplica()` is true and `scenarioOneWoodland` is false.

### 8.3 Gates (Repair 1 HEAD, SDK 8.0.133, `NODE_OPTIONS=--no-warnings`, Chromium `--disable-gpu`)

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS: 44 modules, acyclic, 1 module script tag |
| `unlock-parity.test.mjs` | 20 passed, 0 failed |
| `parity-api.mjs` (live) | 141 passed, 0 failed |
| `demo1-builder.test.mjs` | 47 passed, 0 failed |
| `demo1-api-contract.mjs` (live) | 72 passed, 0 failed |
| `extend-treatment-api.mjs` (live) | 70 passed, 0 failed |
| `test-extend-preview-rings.mjs` | PASS, 17 assertions |
| `tutorial-s1-50yr/stages.test.mjs` | PASS, 21 assertion groups |
| `tutorial-planting/chapter2.test.mjs` | 52 ok, 0 failed |
| `tutorial-ch3/chapter3.test.mjs` | PASS, 19 assertion groups |
| `stage1-polish.test.mjs` | 11 passed, 0 failed |
| `playtest-ch1-ch2-fixes/fixes.test.mjs` | PASS (static contracts 2.1-2.6) |
| `time-safety-shortcuts.test.mjs` | 52 passed, 0 failed |
| `wave2-stand-inspection.test.mjs` | 18 passed, 0 failed |
| `candidate-cycling.test.mjs` | 76 passed, 0 failed |
| `intro-three-page/check-intro-contract.mjs` | 145 checks, 0 failed |
| `browser-check.mjs` 1920×1080 | 53 passed, 0 failed (0 menu flashes, 0 console / CSP errors, 0 HTTP 404 / 5xx, no horizontal scroll; 4 new REV-01 command steps PASS) |
| `browser-check.mjs` 1280×720 | 53 passed, 0 failed (same; 4 new REV-01 command steps PASS) |
| `git diff --check` | clean |
| Fence audit `git diff --name-only 9986ea83..HEAD` | no forbidden paths; Repair 1 touched only `src/Ui/MultiApi.{Demo1Builder,Saves}.cs`, `multi/{api,store}.js`, `multi/tutorial/runner.js`, the three `tests/woodland-builder-parity-unlock/*` files and this handoff folder |
| `.p0ref` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged) |

Not re-run (same skip list as the build, plus the long Edge-style `edge-extend-treatment.mjs` pair, which needs more than
10 minutes per viewport and covers nothing Repair 1 changed): Core.Tests, Phase1Save.Tests, Demo1Rectangular.Tests,
selftest.sh, full 2d-gate.sh, view25d slice runner, Unity. Durable logs and screenshots are in the durable evidence folder
(`.../Verification/woodland-builder-parity-unlock-20261212/repair1/`), not in the repo.

### 8.4 Open items after Repair 1
- O-1, O-2, O-4, O-6: unchanged (see section 6).
- O-3: **closed** by REV-03.
- O-5 / REV-05: unchanged (owner follow-up: align the Roadmap row 64 first column on the next Roadmap edit).
- R1-1 (new, note): REV-02 pauses Scenario 1 for loaded or reloaded builder stands and the replica only. A loaded legacy
  (non-Demo-1) Forest Maker save keeps the earlier behaviour: the stage stays active and its dock offers the starter
  woodland. Such saves cannot be made in the Demo 1 build.
- R1-2 (new, note): the browser check now takes about 8-10 minutes per viewport on this desktop (software WebGL; one run
  passed the 10-minute mark under load); use a timeout of about 25 minutes.

### 8.5 Extra owner manual steps (REV-01)
After step 6 of section 7, on the reloaded replica and again on the loaded replica: mark a Crop Tree and press Advance Year.
The status bar still says **Scenario 1 Replica**, Work Plan still shows **Extend Treatment**, and no tutorial step card
appears. Open the Starting Menu and choose Start / Continue Scenario 1: you are asked before your unsaved replica is
replaced; **Cancel** leaves you on the replica in free play (no step card), **Replace** opens the guided starter woodland.
