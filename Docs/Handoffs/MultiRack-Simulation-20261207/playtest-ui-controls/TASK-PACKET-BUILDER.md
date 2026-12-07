# Task Packet — Playtest Fixes Lane 2: Controls, Undo Fell, Work Plan, Growth & Response, Scenario 1 Planting

Status: PACKET PREPARED — NOT DISPATCHED (requested builder route unavailable in this session; see §9)
Owner packet date: 2026-12-07
Coordinator: DeepSeek V4.1 Flash (coordination only; read-only on source)

## 1. Repository, exact base and lane

- Repository: `https://github.com/jermur788/CCF`
- Base ref fetched: `origin/integration/2d-sim`
- **Exact base SHA: `132502461a7335a695f4e9de118347adb20bd85b`** ("Combine 2.5D Sitka Spruce Crown Separation …")
- Protected `origin/main` (must not be touched): `bdeb6a324acaf4129c10fb0846faac8b64974360`
- Feature branch: `feat/multi-2d-playtest-ui-controls-v1`
- Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-PlaytestUIControls-20261207` (WSL path). Windows UNC view: `\\wsl.localhost\Ubuntu\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-PlaytestUIControls-20261207`
- Lane state: clean at the base SHA. `.p0ref/` and `bin/`/`obj/` are git-ignored lane build artefacts.
- Project root for all work below: `Tools/MultiRackSitkaP1Lab/` inside that worktree.
- Review branch `review/multi-2d-playtest-ui-controls-v1` is created by the independent reviewer, not by the builder. Do not create it.

## 2. Fence — writable paths ONLY

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/**`
- `Tools/MultiRackSitkaP1Lab/tests/theme/**` (only if an existing fast test must be updated)
- `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/**`

Strictly forbidden: `src/Core/**`, `src/Ui/multi/map/view25d/**`, `src/Ui/multi/tutorial/**`, `src/Ui/multi/encyclopedia/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `origin/main`, `.p0ref`, the nine frozen anchors. Do not merge, force-push, rewrite history, or touch protected listeners `:33767`, `:43649`, `:46593`.

Hard constraints: strict CSP (0 inline `style=` attributes; exactly **1** `<script>` tag in `multi.html`); acyclic ES module graph; no new dependencies; preserve generated-file and `.meta` rules (no Unity work here).

## 3. Requirements (from the owner packet) with located causes

### R1 — Restore on-screen N / S / E / W pan buttons
- HTML already has `#pan-west`, `#pan-south`, `#pan-north`, `#pan-east` (`multi.html` ~727–731). Wiring exists in `main.js` ~2882–2885 through `MAP_CAMERA_COMMANDS.PAN`.
- **Cause:** `multi.css` line ~1718 `.ov-foot .nav-pad { display: none; }` hides the whole pad. The 2.5D adapter already handles `PAN` (`map/view25d/adapter.js` ~816) and reports `canPan*` true.
- Required: make the pad visible and usable in both 2D and 2.5D at 1280×720 and 1920×1080 without overlapping the mini-map, zoom pill or lens dock. Keep disabled-state rendering (`panels/work-plan.js` ~1094–1097). Labels/aria must remain accurate for the rotated 2D map (W up, N right, E down, S left).
- Acceptance: a click on each enabled pad button changes the camera in 2D and in 2.5D; buttons are on screen (not clipped) at 1280×720.

### R2 — Safe `1`–`5` + Space competitor queueing and truthful `?` reference
- Existing `1`–`5` handling: `main.js` `onKeyDown` ~2380–2398 (uses `activeCropCompetitors()` and `toggleCompetitorRank`). Numpad digits produce the same `event.key`; keep both.
- Add **Space** (only when a Crop Tree is selected **and** at least one competitor is ticked): call `event.preventDefault()` and queue the ticked competitors into the draft Fell Plan exactly as the existing Add/middle-click path does (`onAdd`; see `commands.js` and `panels/fell-draft.js`). Guard with `event.repeat`, and ignore entirely (no preventDefault) when: focus is in `<input>`, `<textarea>`, `<select>`, `contentEditable`, when a modal `<dialog>` is open, or when `state.busy`/locked. Space must never scroll the page or re-activate a focused button.
- Update the `?` shortcuts reference (`store.js` `SHORTCUTS` ~165–175; dialog `multi.html` ~1583–1593). It must list, truthfully and in the player's words:
  - `Left-drag` — pan the map
  - `Right-drag` — rotate the 2.5D stand view
  - `WASD` / `Arrows` / `N-S-E-W` — pan
  - `1`–`5` — tick/untick competitors when a Crop Tree is selected
  - `Spacebar` — add the ticked competitors to the Fell Plan
- Truthfulness rule: every listed control must actually work. `W` currently opens the Work Plan (`main.js` ~2415); `A/S/D` and arrow keys do not pan. Resolve the conflict in the least surprising way (e.g. pan takes `W`, and the Work Plan keeps its on-screen tab/Shift-free alternative; remove the stale `W` row or remap it). Do not document behaviour that does not exist. Record the decision in the handoff. 2D left-drag pan may need a small `map/renderer-svg.js` change (allowed path).
- Acceptance: Space adds ticked competitors only under the stated conditions; no page scroll; `?` table matches implemented behaviour; 1–5 still tick/untick and still fall back to lenses when no crop competitors exist.

### R3 — Undo pending Fell and plain-English conflict handling
- `panels/inspector.js` ~224–225 already toggles `#insp-remove-wrap` for `PendingFell`; the button is `#insp-remove` in `multi.html` ~940 (inside a low `ref-extra` row) and is wired in `main.js` ~2824.
- Required: when the selected tree is `PendingFell`, show a clear **Remove from Fell Plan** button immediately beside the tree actions (crop/fell row, near `#crop-button` / `#add-reference-wrap`), not buried below. It must call the existing `removePending(areaId, treeId)` path.
- Crop conflict: clicking Crop on a `PendingFell` tree currently sends a command that returns `CropAlreadyPlannedForFell`; the refusal UI prints the raw internal code (`api.js` `showRefusal` ~1339–1346 renders `<code>refusal.code</code>`). Required: handle this case client-side and show plain English (e.g. *"This tree is already in your Fell Plan."*) with a **one-click "Remove Fell Mark & Set as Crop Tree"** action that removes the pending Fell and then applies the Crop mark. Never show raw internal codes in user-facing alerts (remove or hide the `<code>` code text; `data-code`/`title` is acceptable for support). Keep the message truthful if the remove succeeds but the Crop is then refused.
- Acceptance: PendingFell tree card shows the undo button beside the actions; clicking Crop shows plain English plus the one-click fix; the fix results in `Living + Crop`, zero raw codes visible.

### R4 — Work Plan basal-area truncation and rounding
- `panels/work-plan.js` ~158–164: `basalAreaChange()` formats with `fixed(Math.abs(reduction), 0)` → rounds 14.7 % to 15 %.
- `multi.css` ~1358: `.plan-metric-value { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }` → the before→after string truncates (`15...`).
- Required: display the reduction to **1 decimal place** (e.g. `14.7 % reduction`), never round a sub-15 % cut up to 15 %; keep using `basalAreaReduction()` from `store.js` (~776–780) — the same function Chapter 1's 15 % check uses (`tutorial/checks.js` ~342–347, ~412–416; do not edit it). Allow the basal metric value to wrap (or use a wider single-column layout) so the full `before → after · x.x % reduction` is visible at 1280×720 and 1920×1080, with no ellipsis. Use tabular numerals for stability.
- Acceptance: an actual projection whose reduction is 14.7 % renders exactly `14.7 % reduction` and is fully visible; no `…`/`...`; stored/tested reduction equals `basalAreaReduction(before, after)`.

### R5 — Move "Then vs. Now" to History as "Growth & Response"
- Current mount: `multi.html` ~1199 `<div id="learn-then-now" class="learn-then-now" hidden>` inside `#pane-learn`; the box is filled by `tutorial/runner.js` (`byId('learn-then-now')`, ~504–557) using the heading "Then vs. Now".
- Required: relocate the comparison view out of Learn into the History pane (`#pane-history`, ~1161) alongside the year/stand charts, under a section titled **Growth & Response**. Learn keeps only lessons.
- Do **not** edit `tutorial/**`. Preserve `id="learn-then-now"` on the relocated element so the existing runner keeps populating it. Add a stable hook: `data-tour="history-growth-response"` (and a stable section id, e.g. `#growth-response`) on the new History section.
- Tutorial Step 11 (`01-reading-releasing` step `compare1`, `showMe: { pane: 'learn', focusId: 'learn-then-now' }`) cannot be edited here. Recommended compatibility: track the active tutorial step read-only in `state` from `tutorialDiscoveryState()` (already imported in `main.js`) and, in `showPane` (`panels/work-plan.js` ~1070), route the `compare1` request to `history` so "Show me how" reveals Growth & Response. If that is not clean, leave it working-but-unhighlighted and disclose the tutorial follow-up in the handoff (the lesson file is owned by another lane).
- Acceptance: Learn contains no Then vs. Now comparison; History shows a "Growth & Response" section with the populated comparison, hook present, one `<h2>`-level title, CSP unchanged.

### R6 — Scenario 1 planting restricted to Sessile oak and European beech
- `multi.html` ~807–813 has all five options; `modes/interactive.js` `renderPlantDrawer()` ~256–273 enables pine/birch/alder whenever the Phase 2 ecology carries them. The Scenario 1 starter is itself a Phase 2 Forest Maker woodland (PureSitka recipe), so all five appear.
- `main.js` `renderStatus()` ~1486–1490 already computes the exact tutorial-starter identity from `state.recipe` and `lessonById('01-reading-releasing').starter`. Reuse that predicate rather than inventing a new one: hoist it to a helper or set a presentation flag on `state` (e.g. `state.scenarioOneWoodland`) and consume it in `renderPlantDrawer`.
- Required: while the open woodland is the Scenario 1 starter, offer exactly **Sessile oak (sessile-oak)** and **European beech (beech)**; hide + disable the other three and force the selection to a valid species if it was pine/birch/alder. Add a short plain note (e.g. "Scenario 1 uses Sessile oak and European beech only."). Scenario 2 (`working-mixed-forest-v1`) and custom woodlands keep all five where the ecology allows them.
- Acceptance: in the Scenario 1 starter, the Plant select shows exactly two options; in Scenario 2/custom, the previous list is unchanged; no Core change.

## 4. Verification (bare minimum, exactly these)

Run from the lane. Toolchain facts already established in this lane:

- .NET SDK **8.0.134** at `~/.dotnet/dotnet` (WSL). `global.json` pin accepts it.
- Windows `node` v26.13.1 is reached through WSL interop; it **fails on `node --test` over the `\\wsl.localhost` UNC path** (package-scope walk). The working route is a mapped drive: `net use Z: \\wsl.localhost\Ubuntu` (already mapped), then run node with `Z:\...` paths.
- `.p0ref/` in this lane already contains the **qualified** pinned P0 reference (`SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`). Do **not** rebuild it: rebuilding on this host yields `bcbdbf05…` and the project correctly refuses it. If `.p0ref` is lost, copy the three files from `CCF-Multi-2D-25D-SitkaCrownSeparation-20261207/Tools/MultiRackSitkaP1Lab/.p0ref/` (lane artefact, git-ignored) and verify the sha.

1. `cd /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-PlaytestUIControls-20261207/Tools/MultiRackSitkaP1Lab && ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → **0 warnings / 0 errors**.
2. `node build/2d-gate/module-graph.mjs` (lab cwd) → `MODULE-GRAPH PASS`, acyclic, **1** module script tag.
3. Theme tests: from PowerShell/CMD with the mapped drive: `cd Z:\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-PlaytestUIControls-20261207\Tools\MultiRackSitkaP1Lab; node --test tests/theme/theme.test.mjs` → all pass.
4. CSP self-check on `multi.html`: exactly one `<script ...>` tag; zero `style="` attributes added; no `on*=` inline handlers.
5. Skip (do not run): browser screenshot matrices, legacy Edge suites, `selftest.sh`, `Core.Tests`, Unity. Leave the protected ports alone.

Also verify by inspection/observation: no `src/Core/**`, `tutorial/**`, `view25d/**`, `encyclopedia/**` diff; `git diff --stat` shows only fenced files.

## 5. Git and delivery

- Commit on `feat/multi-2d-playtest-ui-controls-v1` (small, descriptive commit(s); use WSL git, e.g. `wsl -d Ubuntu -- git -C <path> ...`; the Windows git cannot use the worktree's `.git` file).
- Push `origin feat/multi-2d-playtest-ui-controls-v1`.
- **Stop before merge.** Do not merge, do not create the review branch, do not push `main`, do not force-push.
- Write the implementation handoff Markdown under `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/` and commit it on the feature branch. It must state: exact base SHA, final feature head SHA, files changed, per-requirement result, exact commands + observed outputs, the W/shortcut decision, the tutorial-Step-11 follow-up (if any), and anything not verified.

## 6. Definition of done

All six requirements implemented within the fence; checks 1–3 green; CSP and module graph intact; handoff committed and pushed; feature branch pushed; review branch not created; merge not performed.

## 7. Coordinator constraints

The coordinator (DeepSeek V4.1 Flash) is read-only on source and never implements or reviews. The independent reviewer must be a fresh, separate read-only thread on a different model from the builder, and must publish a brief verdict on `review/multi-2d-playtest-ui-controls-v1`.

## 8. Lane evidence already observed by the coordinator (2026-12-07 11:20–11:28 UTC)

- `git status` clean at `13250246…`; worktree created from `origin/integration/2d-sim`.
- Build before edits: `Build succeeded. 0 Warning(s) 0 Error(s)` after installing the qualified pinned `.p0ref`.
- Module graph: `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag`.
- Theme tests: all listed checks `ok` via `Z:` mapped drive.

## 9. Dispatch blocker (recorded, not a task failure)

The owner packet names **Claude Opus 5.5 (medium)** as builder and **Codex GPT-6.2 Sol (medium)** as reviewer. At dispatch time this session exposes only `opencode-go/*` and `opencode/*` chat models (no Claude Opus 5.5, no Codex/GPT-6.2 Sol), and the T3 `delegate_task` transport that previously offered those provider pools is no longer available. Per project routing, the coordinator must not substitute itself or silently switch models. Work is therefore **BLOCKED, NOT DISPATCHED** pending the owner's route decision.
