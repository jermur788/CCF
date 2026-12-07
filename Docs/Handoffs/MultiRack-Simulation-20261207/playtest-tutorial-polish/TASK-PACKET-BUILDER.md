# TASK PACKET — Playtest Fixes: Tutorial Copy, Guidance & Highlight Polish

TASK PACKET
PROJECT: CCF
MANAGER: user (product owner, direct instruction 2026-12-07); coordinator DeepSeek V4.1 Flash (coordination only)
BASE: `215fe6400d42f4e13b96e33c1a60df2cf33620e8` (= `origin/integration/2d-sim` verified 2026-12-07)
CONTEXT COMMIT: `bdeb6a324acaf4129c10fb0846faac8b64974360` (`origin/main`, docs tip read for coordination only — the integration branch is the source of truth for code)
WORKTREE: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Playtest-Tutorial-Polish-20261207`
BRANCH: `feat/multi-2d-playtest-tutorial-polish-v1` (created at the exact base above; already checked out in the worktree)
ROLE: Primary (implementation). You are the only writer on this branch.
TASK CLASS: PACKET ONLY (bounded copy/guidance + two small runner/presentation seams inside the tutorial subsystem)
SPEC: none required — this packet is the implementation instruction. `specs/multi-2d-tutorial-part1-v1/` describes an older step sequence and is out of scope; do not edit it.

## GOAL

A playtest player reads accurate, self-consistent tutorial copy for Chapter 1: correct 2.5D camera instructions, a zoom-before-pan warning, an obvious Overlays highlight, a explained Habitat-Tree distinction, an efficient multi-tree workflow tip, and two lenses whose purposes are unmistakably different.

## ABSOLUTE FILE FENCE

Allowed to write (nothing else, no exceptions):

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/**`
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/**`
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/**`
- `Tools/MultiRackSitkaP1Lab/tests/encyclopedia/**`
- `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-polish/**`

FORBIDDEN — these belong to a parallel lane or the engine; do not create, edit, delete or reformat them:

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`, `multi.css`, `main.js`, `store.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/**`, `dialogs/**`, `modes/**`, `map/**`
- `Tools/MultiRackSitkaP1Lab/src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`
- `origin/main` (never commit, merge, rebase onto or push to it), `.p0ref/` (pinned binary reference — read only)
- any other worktree under `/home/jer/Development/CCF-HP-Worktrees/`, and the primary checkout `/home/jer/Development/CCF-HP`

Read-only inspection of forbidden files is expected and encouraged: verify every control you name actually exists at this base before you teach it.

You may read `main.js`, `multi.html`, `panels/**`, `modes/**`, `map/**` and `store.js` to confirm ids, labels and behaviour. You may not change them. If a requirement can only be met by changing one of them, STOP and report instead.

## WRITE SCOPE FOR THIS PACKET (concrete)

At the base, every tutorial string that is not lesson copy lives in `tutorial/curriculum.js` `CHROME`; Chapter 1 copy lives in `tutorial/lessons/01-reading-releasing.js`; the step card, spotlight and prompt rendering live in `tutorial/runner.js`. Expect to touch only:

- `tutorial/lessons/01-reading-releasing.js` (the bulk)
- `tutorial/curriculum.js` (only if a shared chrome string must change)
- `tutorial/runner.js` (two bounded seams described below)
- new/edited tests under `tests/tutorial-planting/**` and, only if genuinely needed, `tests/encyclopedia/**`
- your handoff + the coordinator's pre-created files in the handoff folder

Do not add a new tutorial module: the module graph must stay at exactly 39 modules with one `<script>` tag.

## AUTHORITATIVE SOURCES

- this packet (user's direct instruction is the highest product authority);
- `Docs/Project/AgentWorkflow.md` (roles, verification cost policy, handoff format);
- root `AGENTS.md` (repository/Unity/C# rules — mostly inert here, but the "inspect before editing", "smallest change", "no unrelated files" rules apply);
- the code at the base, which is the final authority on what exists.

## IMPLEMENTATION REQUIREMENTS

### 1. Eradicate "Walk the plot"

`git grep -in "walk the plot"` at the base returns exactly one hit: the step `observe` prompt in `tutorial/lessons/01-reading-releasing.js`. Remove it and leave zero occurrences of "walk the plot" (any case, any file in `tutorial/**`), including in `runner.js` help/dialogue copy. Do not introduce the phrase elsewhere.

Rewrite the `observe` step (Step 1) copy to exactly this intent, verbatim where quoted:

- Title: `Observe Your Woodland & Read Stand Numbers`
- Top-bar prompt: `Check the stand numbers and select a tree.`
- Forester's field note (`note`): `Look across the woodland from above to get a feel for how crowded the canopy is and check the top bar for your baseline Average DBH and Basal Area.`
- Show me how (`how`): `Make sure the Woodland lens is active, check the baseline numbers in the top bar, then click any tree on the map.`

The `note` and `how` may be extended (see requirements 2 and 7) but the quoted sentences must appear as written. Keep the existing `why` unless requirement 7 changes it. Keep the existing `showMe`/`spotlight` metadata unless a requirement below says otherwise.

**Title vs prompt (decided by the owner 2026-12-07):** a step currently has one copy field, `prompt`, rendered both as the Learn-card headline and as the floating top-bar prompt. Add an **optional** `title` field:

- `runner.js`: when `step.title` is a non-empty string, render it as the Learn-card headline; otherwise render `step.prompt` exactly as today. The top-bar prompt (`#tutorial-prompt`) keeps rendering `step.prompt`.
- Keep the headline element's `id="tutorial-step-prompt"` and the `tutorial-step-prompt` class so the existing aria wiring and `tests/intro-three-page/check-intro-contract.mjs` regexes still hold.
- No other step in any lesson gains a `title`, so their rendering is unchanged.

### 2. Step 1 zoom prompt

In Step 1's `note` and `how`, tell the player to **zoom in first** with the scroll wheel or the `+` button before panning across the woodland, and say plainly that the camera cannot pan while the view is fitted to the whole stand. Verify the claim against the real control before writing it.

At this base the 2D map has a W/N/S/E pad plus `+`, `−` and `⤢` (fit), and the 2.5D view has the wheel and the keyboard pad. The owner's claim is that a fitted view cannot pan. Confirm it in `map/view25d/adapter.js` / `map/renderer-svg.js` (pan limits, fit zoom, cam clamp). If you cannot confirm it, do **not** assert it; write the zoom-first instruction without the "cannot pan when fitted" clause and record the unverified clause in your handoff as `NOT TAUGHT — claim not verifiable at this base`.

### 3. Correct the 2.5D camera drag directions

The `camera` step's `note` is currently inverted: it says left-drag turns and right-drag slides. `map/view25d/adapter.js` states and implements the opposite ("left-drag pans, right-drag orbits, wheel zooms"). Fix the copy so it states clearly:

- **left-drag pans / slides** the view across the woodland floor;
- **right-drag rotates / turns / orbits** the camera around the target point;
- the **scroll wheel zooms** in and out.

Keep the 2D-map sentence (pad + `+`/`−`/`⤢`) truthful and intact. Do not invent keyboard bindings: keep only the keys that exist (the file already names `[`, `]`, `M`, `T`, `?` — re-verify each). `store.js` is forbidden, so the shortcut card text is not yours to change; if the card and the lesson disagree after your fix, report it, do not edit it.

### 4. Highlight the Overlays button in Step 4

Step 4 is `crop` ("Pick one strong, healthy tree in Rack 1 as your first Crop Tree."). It tells the player to open Overlays. Make the tutorial visibly point at the Overlays control the moment that step is active.

At this base the Overlays button is `#overlays-toggle` in the bottom lens dock (`multi.html`), and `runner.js` `applySpotlight()` highlights `.tutorial-spotlight` targets only for `lens:<id>`, `workplan` and `focal-crop`. Extend `applySpotlight()` with one new case, e.g. `spot === 'overlays'` → highlight `#overlays-toggle` (use the same `classList.add('tutorial-spotlight')` mechanism and the same Escape-hide behaviour). Set `spotlight: 'overlays'` on the `crop` step.

The packet's `highlightSelector` / `data-tour` wording is a suggestion of mechanism, not an attribute-name mandate: reuse the existing spotlight mechanism and stay inside `tutorial/**`. Do not add a new CSS class (that would need `multi.css`); `tutorial-spotlight` already styles what you need.

Also replace the now-stale `buttonHighlight: true` comment+field on the `competitors` step only if it is genuinely dead metadata; the preferred outcome is to leave `competitors` untouched and put the highlight on `crop` as instructed.

### 5. Step 7 Habitat Tree forestry context

Step 7 is `habitat` ("Designate one tree as a permanent Habitat Tree."). Explain why competitor selection is disabled there: unlike a commercial Crop Tree, a Habitat Tree is left untouched inside the surrounding woodland matrix to provide ecological structure, microclimate shelter and deadwood, so foresters do not thin competitors around it.

Confirm the disabled-competitor behaviour in `panels/fell-draft.js` / `panels/inspector.js` (read-only) so the explanation matches what the player actually sees, then state it in the step's `note` and/or `why`. Ecological framing rules: no invented facts, no claim that keeping a Habitat Tree is automatically "better"; it is a deliberate trade of timber value for structure, shelter and deadwood. Keep the existing mechanical facts (cannot also be a Crop Tree; must be removed from the Work Plan first).

### 6. Step 8 (multi-tree release) shortcuts and reminders

Step 8 is `wave1` ("Release Crop Trees until basal area falls by 15%."). Add:

- a **workflow tip** introducing the right-click Crop Tree shortcut as an efficient way to work once the panel flow is understood — the behaviour is: a right-click **without dragging** toggles the Crop Tree mark on the selected tree (marks an unmarked tree, unmarks a Crop Tree). Keep the working middle-click path (tick with `1`–`5`, then middle-click the Crop Tree to queue) and the "Add to Fell plan" button as the primary, verified route.
  - **Owner decision 2026-12-07:** write the tip as specified even though no right-click handler exists at this base or on the sibling lanes. Therefore your handoff MUST carry a clear `DEPENDENCY` line: this copy is only truthful once the right-click toggle handler lands (Lane 2 / `feat/multi-2d-playtest-ui-controls-v1`), and the combine must not ship it without that control. Do not weaken the tip with hedging copy; the disclosure lives in the handoff, not in the player-facing string.
- a prompt reminding the player they can **re-enable Show Crop Candidates** in the Overlays menu if it was switched off, to find promising stems while working toward the 15% basal-area reduction. The control is `#cand-crop-toggle` labelled "Show Crop Candidates" inside the Overlays card. Reuse the `overlays` spotlight only if it does not fight the step's existing `focal-crop` spotlight; `wave1` currently uses `spotlight: 'focal-crop'`, so prefer copy only and leave the halo alone.

Do not change the step's `check`, `progress` or `baselineFrom` metadata.

### 7. Differentiate the Woodland and Trees lenses

Tighten Step 2 (`observe`) and Step 3 (`trees`) so their distinct purposes are obvious:

- **Woodland lens**: broad canopy cover and the rack overview — the whole stand from above, crowding, and the stand-level baseline numbers.
- **Trees lens**: stem-level metrics — individual DBH/height readouts, stem form, and the candidate/competitor rings at stem level.

Check `main.js` / `map/renderer-svg.js` / `panels/inspector.js` (read-only) so each lens is described by what it really draws. Keep both lens explanation sentences short; Step 1 already carries the long baseline explanation.

## MUST-NOT-CHANGE

- Step ids, step order, `kind`, `check`, `progress`, `baselineFrom`, `capturesThen`, `ringWhileSelecting`, `explainId`, `howTopic`, `lenses`, `starter`, `simplify`, `completion` — the encyclopedia test asserts the exact Chapter 1 step order `['camera','observe','trees','crop','competitors','mark','habitat','wave1','execute1','advance1','historyOpen','growthResponse','historyFinale']` (13 steps) and many other contracts. Copy changes only, plus the two seams named above.
- `CHROME.thinningUnderTargetPlan[Executed]` wording around `under the 15.0% target` — `tests/tutorial-planting/chapter2.test.mjs` asserts `/under the 15\.0% target/` against `curriculum.js`. If you touch that string at all, the test must still pass unchanged.
- Chapter 2 copy is out of scope. `chapter2.test.mjs` also enforces `prompt.length <= 55` for Chapter 2; Chapter 1 has no such test, but keep each Chapter 1 prompt short and single-purpose anyway.
- No new import in a pure-data lesson module (`lessons/*.js` import nothing) and no new module file (module graph stays 39 modules, one script tag).
- Every file under `src/Ui/multi/` must stay **LF-only, no BOM, no CR** — `build/2d-gate/module-graph.mjs` fails otherwise.

## ENVIRONMENT (verified by the coordinator at this base)

- Worktree is clean at `215fe640…`, branch `feat/multi-2d-playtest-tutorial-polish-v1`.
- `dotnet` is NOT on the Windows/PowerShell PATH. The pinned SDK lives in WSL: `~/.dotnet/dotnet` → 8.0.134.
- `node` on the default PATH is the **Windows** `node.exe`, which cannot load ESM relative imports over the `\\wsl.localhost` UNC path (`ERR_INVALID_PACKAGE_CONFIG`). A Linux Node 22.22.1 was installed for this task at `~/.local/node/bin/node`. Use it:
  `export PATH=$HOME/.local/node/bin:/usr/bin:/bin`
- `Tools/MultiRackSitkaP1Lab/.p0ref/` (git-ignored) was seeded from the pinned reference and its `SitkaLab.Core.dll` hash is exactly `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Do not rebuild or modify it.
- Protected listeners `:33767`, `:43649`, `:46593` must be left untouched. Do not start the UI server, a browser, Unity, or any Edge suite.

## VERIFICATION — BARE-MINIMUM GATES ONLY (all must pass at your final head)

Run from `Tools/MultiRackSitkaP1Lab`, with `export PATH=$HOME/.local/node/bin:/usr/bin:/bin`:

1. `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → **0 Warning(s), 0 Error(s)**
2. `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 39 modules, acyclic, … 1 module script tag`
3. `node tests/intro-three-page/check-intro-contract.mjs` → `INTRO-CONTRACT-SUMMARY checks=128 failed=0` (count may rise if you add checks; failures must be 0 and every existing check must still exist)
4. `node tests/tutorial-planting/chapter2.test.mjs` → all assertions pass (45 at base)
5. `node tests/encyclopedia/encyclopedia.test.mjs` → `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0`
6. Confirm the 15.0% basal-area warning check still passes — it is §3c of `chapter2.test.mjs` (`evaluateCheck(...) === true` at exactly 15.0%, and `/under the 15\.0% target/` present in `curriculum.js`). Quote the passing lines in your handoff.

Skip: browser screenshot matrices, the legacy Edge suites, `Core.Tests`, `selftest.sh`, Unity, `ui-smoke*.sh`. Do not run anything that starts a server or a browser.

Add a focused test only where it genuinely locks new behaviour (e.g. the `title` fallback, the `overlays` spotlight case, the absence of "walk the plot"). Prefer adding assertions to an existing allowed test file over creating a new one.

## DELIVERABLES

1. The change on `feat/multi-2d-playtest-tutorial-polish-v1`, committed (Conventional Commit message, e.g. `fix(multi-tutorial): accurate 2.5D camera copy, Overlays highlight and forestry context`). One commit is fine; do not merge, rebase, force-push or push to `origin/main`.
2. **Push the branch** to `origin` (`git push -u origin feat/multi-2d-playtest-tutorial-polish-v1`). Do not open a PR. Do not merge.
3. A GitHub-tracked handoff at
   `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-polish/IMPLEMENTATION-HANDOFF.md`
   using the `Standard worker handoff` template from `Docs/Project/AgentWorkflow.md`, and including:
   - base, branch, final HEAD, worktree, files changed (exact list);
   - a requirement-by-requirement table 1–7 with PASS / PARTIAL / NOT DONE and the file+line that satisfies it;
   - the gate matrix (commands above, exact result lines, and the commit they ran at);
   - the `DEPENDENCY` line for the right-click tip (requirement 6) and whether the "cannot pan when fitted" clause was verifiable (requirement 2);
   - the final wording of every player-facing string you changed (so the reviewer can check it without a diff hunt);
   - anything you could not verify, and any conflict you noticed in forbidden files (report only, never fix).
4. Include the coordinator's pre-existing files in this folder (`routing-ledger.jsonl`, `TASK-PACKET-BUILDER.md`) in your commit as-is; do not edit them.

## STOP AND ASK IF

- A requirement can only be met by writing a forbidden file.
- A quoted control, id or behaviour does not exist at this base and the copy would therefore be false (the one pre-decided exception is the right-click Crop Tree tip in requirement 6).
- A gate fails for a reason that is not your change (e.g. environment), or a must-not-change contract cannot survive the copy change.
- You find evidence that another writer is active in this worktree.

Report exactly which requirement, which evidence, and the smallest set of options; do not invent a product decision.
