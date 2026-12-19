# 04 — Phased Implementation and Verification Plan

- **Spec ID:** SPEC-interactive-3d-marking-tutorial-V1 (part 4 of 4)
- **Status:** DRAFT — plan only. No lane is released by this document; the Overall Manager releases lanes through
  `Docs/Project/coordination/active-tasks.md` (not edited here).
- **Created / updated:** 2026-12-19
- **Context commit:** `300d6796ea990a0dd991292db33662d88b618711` (`integration/2d-sim`); Unity base `2e156ee5` (bark-paint branch,
  not yet integrated into `integration/2d-sim`)
- **Evidence:** Audit (`Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/00-LIVE-CODEBASE-AUDIT.md`)

Paths below are real at the cited commits. `Lab/` = `Tools/MultiRackSitkaP1Lab/`.

## 0. Order and dependencies

```
Phase 0  Contract freeze: spec 02 §3.3 accepted by Manager ──────────────────────────────┐
Phase 1  Lane A (server) ─────────┐            Lane B (launcher) ── independent ─────────┤
         Lane C (Unity) starts against a mock server built from spec 02 examples         │
         Lane D (page + tutorial) starts against the same mock                           │
Phase 2  A merged to a candidate → C and D switch from mock to real server               │
Phase 3  Integrated candidate (A+B+C+D) → native Windows playthrough → independent review ┘
```

- **A → C, D:** C and D consume contract 2 (`liveMarking`, `walkKind`/`mode`, `objective`, `progress`, `form`, `rivalsOf`,
  `requestId`/`walkId`). Both may build against spec 02's JSON examples before A lands; neither may change the contract.
- **B** has no contract dependency (the launcher already forwards `observeOnly:false`, Audit §2.1).
- **C ↔ D** share no files. D decides when to ask for mark mode; C obeys the snapshot.
- Readability precondition (spec 01 §1.1): **A's `form` field + C's form selection must both land before mark mode is enabled
  for players.** D keeps `observeOnly: true` until the Manager confirms that pairing.

Lanes are file-disjoint (§5 matrix). Each lane works in its own worktree/branch and commits only inside its fence.

---

## Lane A — Engine/Bridge delta

**Goal:** contract 2 on the server; zero Core rule changes; zero save change.

**Writable fence**
- `Lab/src/Ui/MultiApi.UnityBridge.cs`
- `Lab/src/Ui/MultiApi.Walk.cs`
- `Lab/src/Ui/MultiApi.UnityBridge.Live.cs` (new partial, optional; SDK-style project compiles `*.cs` without registration —
  INFERRED, confirm in the lane)
- `Lab/tests/UnityBridge.Tests/**`
- `Lab/tests/walk-rack/drive-walk.mjs` (API-level assertions only)

**Forbidden:** `Lab/src/Core/**` (read-only consumer of `ReadMarteloscope` and the competition report), `Lab/src/Ui/multi/**`,
`Lab/src/Ui/MultiRoutes.cs`, `Lab/src/Ui/SitkaP1.Ui.csproj`, `Lab/src/Core/TrustTables.cs`, `Tools/CcfUnifiedLauncher/**`,
`Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`.

**Work items:** M-2, M-3, M-4 (spec 02 §2); `status.liveMarking`/`contract`; registration `walkKind`/`mode`/`objective`;
snapshot `observeOnly`, `walk`, `objective`, `progress`, `trees[].form`, `trees[].candidate`, `rivalsOf`; proposals
`requestId`/`walkId`/`rivalOf`, per-result `tree`, reply `progress`; idempotency cache (64 entries per walk); `GET walk`
live `changes`/`progress`; new refusal codes `WalkIntroObserveOnly`, `WalkObserveOnly`, `RequestIdReused`.

**Gates (from `Lab/`, existing commands, `Lab/tests/UnityBridge.Tests/README.md:80-91`)**
```sh
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release
dotnet run --no-build -c Release --project tests/UnityBridge.Tests
node tests/quick-mark/quick-mark-api.mjs
node --test tests/walk-rack/walk.test.mjs
```
Plus the fail-closed trunk gate: `Tools/MultiRackSitkaP1Lab/build/2d-gate.sh --browser <external-evidence-dir>` (Linux/WSL host
requirements per its header). New bridge checks MUST cover: legacy request still accepted; intro+mark refused; observe walk
refuses proposals; approved plan downgrades; idempotent replay returns the identical reply and applies once; reused requestId
with a different body → 409; `walkId` mismatch → `WalkChanged`; `HabitatTreeRetained` surfaced unchanged; `progress` counts net
changes; `form` equals the Tree tab's values for every living stem; save bytes for an identical woodland are byte-identical
before/after a walk that made and cleared the same marks.

**Rollback:** revert the lane's merge commit; contract 1 clients keep working because every addition is optional.

---

## Lane B — Launcher flag and return polish (+ account-link scrub)

**Goal:** confirm mark-mode launches end to end, improve crash/return copy for live marking, scrub the two account links.

**Writable fence**
- `Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs` (return/crash copy only)
- `Tools/CcfUnifiedLauncher/Tests/**`
- `Tools/CcfUnifiedLauncher/smoke.ps1`
- `Tools/CcfUnifiedLauncher/README.txt`
- `Lab/src/Core/TrustTables.cs` — **only** the `ReviewRef` / `ManagerAcceptanceRef` string values on lines 59-60, 65-66,
  71-72, 105-106
- `Lab/tests/Core.Tests/Program.cs` — **only** constants `Review661` / `Verdict641` (lines 192-193)

**Forbidden:** `Tools/CcfUnifiedLauncher/Core/RackWalk.cs` (no protocol change needed), everything in Lanes A/C/D, all other Core
files, `Assets/**`, `Docs/Project/**`.

**Work items**
1. `WalkResult.UnexpectedExit` copy → "The 3D woodland closed unexpectedly. Marks confirmed before it closed are in your draft
   Work Plan. Check the map before continuing." (`Home.xaml.cs:98`).
2. Smoke/tests: add the five-field `observeOnly:false, walkKind:"rack"` launch to `smoke.ps1` (today only the three-field
   observe-only message is smoked, `smoke.ps1:143-148`); existing `Tests/WalkChecks.cs:117-118` already cover parsing.
3. Account-link scrub: replace the two account-bearing URLs with repository-relative references (e.g.
   `Docs/Handoffs/MultiRack-Simulation-20261116/<file>.md` at the cited commit) — exact text is an owner decision (OD-2). Update
   the two test constants identically. Record old → new `OriginalTrustTable.Digest()` / `DerivedCatalog.Digest()` values in the
   lane handoff (digests change; no save reads them, Audit §2.4).

**Gates**
```sh
# from repo root, Linux/WSL (existing)
Tools/CcfUnifiedLauncher/test.sh
# Windows (existing)
powershell -ExecutionPolicy Bypass -File Tools/CcfUnifiedLauncher/smoke.ps1
# from Lab/
dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj
dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll   # as build/2d-gate.sh G2 runs it (lines 599-602)
```
Privacy check: `git grep -n "github[.]com/" -- Tools/MultiRackSitkaP1Lab/src Tools/CcfUnifiedLauncher` lists only third-party
credit files (`OFL-*.txt`, three.js `provenance.json`).

**Rollback:** revert; launcher protocol is unchanged, so no cross-lane effect.

---

## Lane C — Unity live marking + in-stand HUD

**Base:** the bark-paint branch head (`2e156ee5` or its integrated successor). This lane cannot start on `integration/2d-sim`
alone because the `Assets/ForestPrototype/Bridge/**` files do not exist there (Audit; `git ls-tree 300d6796` is empty for that
folder). Unity work needs an exclusive Unity lease per `Docs/Project/AgentWorkflow.md`.

**Writable fence**
- `Assets/ForestPrototype/Bridge/RackSession.cs`
- `Assets/ForestPrototype/Bridge/RackStand.cs`
- `Assets/ForestPrototype/Bridge/RackWalkHud.cs`
- `Assets/ForestPrototype/Bridge/RackPaintMarks.cs`
- `Assets/ForestPrototype/Bridge/RackSitkaForms.cs`
- `Assets/ForestPrototype/Bridge/StandaloneSessionMenu.Bridge.cs`
- `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss` (+ its `.meta` untouched)
- `Assets/ForestPrototype/UI/StandaloneSessionMenu.Welcome.cs` (welcome copy only)
- `Assets/ForestPrototype/UI/StandaloneSessionMenu.Walk.cs` (`PauseCard` only: the pause card and AX-3 text scale in spec 03 §5
  and §6; path VERIFIED at `2e156ee5`)
- `Assets/InputSystem_Actions.inputactions` **or** one new `Assets/ForestPrototype/Bridge/RackMarking.inputactions` (+ new
  `.meta`) — single-writer
- Disposable probes under `Tools/Verification/` per the copy/run/remove rule (`Tools/Verification/WoodlandWalkProbe.cs` exists
  at `2e156ee5`)

**Forbidden:** scenes, prefabs and models unless a separately approved art brief exists (OD-3 for a "Minor sweep" form);
`ProjectSettings/**`, `Packages/**`, `Assets/ForestPrototype/ForestPlayer.cs` (no change needed), Lanes A/B/D files, frozen
Scenario One Reference Future v1 assets.

`ForestPlayer.cs` stays forbidden after the mouse-marking decision (spec 03 §2.1), because the spray needs no change there
(VERIFIED at `2e156ee5`, SP-9 and SP-17):
- in a bridge walk, `ForestPlayer.Update` returns before its click-to-inspect path (`ForestPlayer.cs:374`, `RackSession.Requested`);
- the left press there only captures the mouse (`:240-255`), which SP-15 relies on;
- `RackTool` and the rack-entrance spray are inactive in walk-the-stand mode (`Racks/RackTool.cs:67`,
  `ForestTreeMarkingManager.RackEntrances.cs:85`).

Mouse marking is read in `RackStand.UpdateHud` (`RackStand.cs:246-264`), inside this fence. If Lane C finds that a click
in the walk does reach `ForestPlayer`'s inspect path after a rebase, it stops and reports (§7); it does not widen the fence on
its own.

**Work items:** live per-press proposals with requestId/walkId (spec 02 §3); staged vs confirmed paint; refusal toast mapping
(spec 03 §4); remove `Accepted` rule mirror in live mode; always-on key chips; U as Clear; objective card; form-driven
`RackSitkaForms.Pick` (spec 02 RD-2); bark-cache pre-warm; Input System action map (including `SprayMark` and
`ClearAimedMark`, spec 03 AX-6); welcome copy (spec 01 §4.0). Mouse marking, all in spec 03 §2.1:
- the spray colour and its chip, and the hint line HB-3;
- left-click spray, which never removes a mark;
- right-click clear;
- the capture-click rule SP-15, with a `lockedLastFrame` flag as in `RackEntrances.cs:90-93`;
- pause, card and notice ownership of the pointer (SP-16);
- no spray in observe-only or approved walks (SP-18);
- the toast placed above a wrapped bar;
- the pause-card spray line and the new controls rows (spec 03 §5).

**Gates**
- Compile + Editor run with no new console errors; existing Unity verification harnesses relevant to the walk
  (`Tools/Verification/WoodlandWalkProbe.cs`, env `CCF_WALK_HD=1` for 1920×1080 else 1280×720, `CCF_WALK_OUTPUT=<external dir>`)
  copied, run and removed per `AGENTS.md`.
- Frame-time capture while pressing C/H/X/Backspace on 20 different trees: no frame above 2× the median after pre-warm
  (GAMEPLAY CALIBRATION threshold, to be confirmed by the lane).
- Rendered review per spec 03 §7 at both resolutions, colour and grayscale.
- Against a real Lane A server: Habitat → X refused with toast; Crop → X refused; clear works; crash (kill CCF.exe) loses at most
  the in-flight press.
- Mouse marking in the Editor and the Player, at 1920×1080 and 1280×720, against a real Lane A server, with a **physical
  mouse**:
  1. Spray each colour by left-click.
  2. Left-click with the colour a tree already has: nothing is sent (check the server log or the request count), and the
     hint shows.
  3. Right-click clears a mark.
  4. Right-click on an unmarked tree, or on empty ground, sends nothing.
  5. Fell by left-click on a Habitat Tree is refused with the same toast.
  6. The capture click after Start Walking, after Resume and after alt-tab never sprays. Record the request count before
     and after each.
  7. While the pause card, the controls overlay or the welcome card is up, a click sprays nothing.
  8. An observe-only intro walk shows no spray chip; there C, H and X choose nothing and clicks never mark.
  9. The keyboard-only route (C, H, X, Backspace and U) still completes `walk-mark`.

  Also check that a mouse-button rebind (`SprayMark`, `ClearAimedMark`) shows on the chips.

**Rollback:** revert Unity commits; the server still serves contract 1 clients; page stays observe-only unless D enables mark mode.

---

## Lane D — Scenario 1 tutorial and Management sync

**Writable fence**
- `Lab/src/Ui/multi/walk.js`
- `Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
- `Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js` (Stage 5 optional sentence only, OD-5)
- `Lab/src/Ui/multi/tutorial/checks.js`
- `Lab/src/Ui/multi/tutorial/runner.js` (progress line + fallback copy variant only)
- `Lab/src/Ui/multi/multi.html` (walk dialog/receipt text only), `Lab/src/Ui/multi/multi.css`
- `Lab/tests/walk-rack/walk.test.mjs`, `Lab/tests/tutorial-s1-50yr/**`

**Forbidden:** `Lab/src/Ui/MultiRoutes.cs` and `SitkaP1.Ui.csproj` (no new JS modules — keep changes in registered files);
all `*.cs`; `persistence.js` (no storage shape change; new step ids are ordinary ids); Lanes A/B/C files.

**Work items:** M-1 mark-mode request rules; send `walkKind`/`mode`/`objective` on registration; receipt wording "awaiting your
approval"; new steps `walk-mark`, `walk-review`; new check `rackMarksSinceBaseline`; widen `rack1ReleaseFigures` link source
with `rivalsOf` (spec 01 §4.1 step 10). The link data comes from the page's own `GET api/unity-bridge/rack-snapshot?rack=<index>`
read, which also works in browser-only play with no walk (spec 02 §3.3; Lane A exposes it; D does not compute competition);
habitat copy BR-5; intro welcome copy is Lane C, not D.

**Gates (from `Lab/`)**
```sh
node --test tests/walk-rack/walk.test.mjs
node tests/tutorial-s1-50yr/stages.test.mjs
PLAYWRIGHT_MODULE=<path-to-playwright> node tests/walk-rack/drive-walk.mjs <external-screenshot-dir>
Tools/MultiRackSitkaP1Lab/build/2d-gate.sh --browser <external-evidence-dir>   # from repo root
```
New assertions: browser-only playthrough of Stage 1 with `window.chrome.webview` absent reaches `thinning-execute` using 2D
marks only; `walk-mark` passes from engine state regardless of source, at 1 Crop Tree, 1 Habitat Tree and 2 pending Fells
(1 pending Fell does not pass); stored progress at every old Stage 1 step id loads and
lands on the right step; players with `FIRST_THINNING_DONE` skip both new steps.

**Rollback:** revert; with D reverted the page sends observe-only, so A and C are inert for players.

---

## 5. File-disjointness matrix

| Path | A | B | C | D |
|---|---|---|---|---|
| `Lab/src/Ui/MultiApi.UnityBridge*.cs`, `MultiApi.Walk.cs` | W | – | – | – |
| `Lab/tests/UnityBridge.Tests/**` | W | – | – | – |
| `Lab/tests/walk-rack/drive-walk.mjs` | W | – | – | – |
| `Lab/tests/walk-rack/walk.test.mjs` | – | – | – | W |
| `Tools/CcfUnifiedLauncher/**` (listed files) | – | W | – | – |
| `Lab/src/Core/TrustTables.cs`, `Lab/tests/Core.Tests/Program.cs` (listed lines) | – | W | – | – |
| `Assets/ForestPrototype/Bridge/**`, listed UI/input files | – | – | W | – |
| `Lab/src/Ui/multi/walk.js`, `multi.html`, `multi.css`, `tutorial/**` (listed) | – | – | – | W |

## 6. Native Windows playthrough checklist (integrated candidate, Phase 3)

Run on the packaged desktop app (`CCFSimulator.exe` + `UnityPlayer/CCF.exe`) at 1920×1080 and again at 1280×720 windowed.

1. Start Guided Tutorial → Begin Scenario 1 → intro walk opens, welcome says "Look Only", no reticle, X/C/H do nothing, no
   spray chip, left-click only takes the mouse, right-click does nothing; Esc → Continue to Management returns to the map
   focused.
2. Stage 1 steps 1-7 in 2D as today.
3. `walk-mark`: Walk This Rack in 3D on Rack 1 → mark mode, objective card shows `0/1 · 0/1 · 0/2`.
4. Aim a straight Class A Dominant stem (hover bar says so) → C → blue ring at ~2 m, badge "Crop Tree".
5. Aim a forked/coarse stem → H → white triangle at ~1.5 m.
6. Press X on that Habitat Tree → refusal toast "Habitat Trees are protected…", triangle intact.
7. Aim a rival beside the Crop Tree → X → orange slashes; card `Competitors marked: 1/2`; no `Esc → Return to Management`
   line yet (one competitor does not complete the step).
8. Backspace on the rival → slashes gone, count back to 0/2; X again → 1/2. Aim a second rival → X → `Competitors marked:
   2/2 ✓`; card shows `Esc → Return to Management`.
8a. Mouse marking (spec 03 §2.1), with a physical mouse:
    - Look at open ground and press C: the bar reads `○ Spray: Crop (blue)`. Left-click a second straight stem: blue ring.
    - Right-click it: the ring is gone.
    - Press X with nothing aimed, then left-click the Habitat Tree: the "Habitat Trees are protected…" toast shows and the
      triangle stays.
    - Left-click a stem already marked to fell: the hint reads "Already marked Fell." and nothing changes.
    - Right-click empty ground: nothing happens.
    - Esc: the pause card says the can is still in hand. Click over a tree while paused: nothing is marked.
    - Resume. The first click only takes the mouse. The next left-click sprays orange slashes.
    - Press X with nothing aimed: `Spray: none`. A left-click then marks nothing.
    - The objective card and the Work Plan counts match the marks on the bark.
    - The browser-only page and its 2D right-click are unchanged.
9. Esc → Return to Management → map refocused; receipt "… marks staged in your draft Work Plan, awaiting your approval".
10. `walk-review`: Work Plan lists both rivals "Competitor of Rack 1 · Tree N (marked in 3D)"; nothing approved.
11. Complete Stage 1 (Rack 1 framework counts the 3D rival, Extend, Approve, Execute) → Year 4.
12. Crash test: start another rack walk, mark one tree, kill `CCF.exe` in Task Manager → launcher message; the confirmed mark is
    in the draft Work Plan.
13. Save, load: Crop marks and pending Fells survive; Habitat marks do not (expected, BR-5) — note result.
14. Browser-only: open the page URL in Edge without the desktop app → `walk-mark` card shows the Overhead route and completes.

## 7. Stop conditions

Any lane stops and reports if: a contract change is needed (back to Phase 0); a save byte difference appears; a Core rule change
seems required; Unity requires scene/prefab/model edits outside the fence; or the readability precondition cannot be met.
