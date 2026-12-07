# IMPLEMENTATION HANDOFF — Playtest Fixes: Tutorial Copy, Guidance & Highlight Polish

```text
IMPLEMENTATION HANDOFF
Task: Playtest Fixes — Tutorial Copy, Guidance & Highlight Polish (TASK-PACKET-BUILDER.md in this folder)
Worker: Claude Opus 5.5 (Claude Code, T3 Code harness)
Role: Primary (implementation), sole writer on the branch
Branch: feat/multi-2d-playtest-tutorial-polish-v1
Base: 215fe6400d42f4e13b96e33c1a60df2cf33620e8 (origin/integration/2d-sim)
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360 (origin/main, docs only)
HEAD: code commit e64cb0b5994aaa7e2dc95891e79a7916c3dafe8f; this handoff is the commit directly on top of it
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-polish/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: the commit adding this file (child of e64cb0b5), pushed to origin/feat/multi-2d-playtest-tutorial-polish-v1
EXTERNAL EVIDENCE ARCHIVE: none (all evidence is quoted below)
```

Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Playtest-Tutorial-Polish-20261207`

## WHAT CHANGED

- Chapter 1 lesson copy (`observe`, `camera`, `trees`, `crop` spotlight, `habitat`, `wave1`).
- `runner.js` seam 1: `stepHeadline(step)` — an optional non-empty `step.title` is the Learn-card headline; otherwise `step.prompt` as before. The `<h3 id="tutorial-step-prompt" class="tutorial-step-prompt">` element is unchanged; the top-bar `#tutorial-prompt` still renders `step.prompt`.
- `runner.js` seam 2: `applySpotlight()` case `spot === 'overlays'` → `#overlays-toggle` gets `tutorial-spotlight` (same class, same clear-on-render, same Escape-hide path via `ui.spotlightHiddenFor`).
- Tests: six new assertion groups in `tests/tutorial-planting/chapter2.test.mjs` §4b; one assertion in `tests/encyclopedia/encyclopedia.test.mjs` §6b updated from the old inverted camera wording to the corrected one (it was locking the bug requirement 3 fixes).

## FILES CHANGED

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs`
- `Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs`
- `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-polish/IMPLEMENTATION-HANDOFF.md` (this file)
- `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-polish/TASK-PACKET-BUILDER.md` and `routing-ledger.jsonl` — coordinator's files, committed unchanged.

`curriculum.js` was not touched. No forbidden file was written. No new module (graph still 39).

## SERIALIZED UNITY FILES TOUCHED / ASSETS / SIMULATION-SAVE IMPACT

None / none / none. Tutorial step ids, order, `kind`, `check`, `progress`, `baselineFrom`, `capturesThen`, `ringWhileSelecting`, `explainId`, `howTopic`, `lenses`, `starter`, `simplify`, `completion` unchanged. Only `crop.spotlight` changed (`'lens:woodland'` → `'overlays'`, as instructed).

## REQUIREMENTS

| # | Requirement | Status | Where |
|---|---|---|---|
| 1 | Eradicate "walk the plot"; Step 1 title/prompt/note/how; optional `title` seam | PASS | `lessons/01-reading-releasing.js:67-70`; `runner.js:683`, `runner.js:802-806` (`stepHeadline`). `grep -rin "walk the plot" src/Ui/multi/tutorial` → zero hits |
| 2 | Zoom-first instruction + "cannot pan while fitted" | PASS | `01-reading-releasing.js:69` (note), `:70` (how). Clause verified — see below |
| 3 | Correct 2.5D drag directions | PASS | `01-reading-releasing.js:57` |
| 4 | Overlays spotlight on Step 4 (`crop`) | PASS | `runner.js:843-845`; `01-reading-releasing.js:94` |
| 5 | Habitat Tree context for disabled competitor selection | PASS | `01-reading-releasing.js:131` (note), `:133` (why); mechanical facts in `how` kept verbatim |
| 6 | wave1 right-click tip + Show Crop Candidates reminder | PARTIAL | `01-reading-releasing.js:140` (reminder in note), `:141` (tip in how). PARTIAL only because the packet's "keep the working middle-click path" could not be honoured — middle-click queueing does not exist at this base (see Conflicts). `Add to Fell plan` is taught as the primary route |
| 7 | Woodland vs Trees lens purposes | PASS | `01-reading-releasing.js:69` (Woodland = stand overview), `:78` (Trees = stem-by-stem view) |

### Requirement 2 — fitted-view pan claim: VERIFIED (taught)

`map/renderer-svg.js:2089-2092` — `canPanNorth/South/West/East: !fit && …`; `:2162` — the PAN command returns unchanged when `activeCamera.zoom === steps[0]` (fit); `panels/work-plan.js:1094-1097` disables the `#pan-*` buttons from that state. So on the 2D map the W/N/S/E pad is disabled at fit zoom. The 2D map has **no wheel zoom** (no `wheel` handler in `renderer-svg.js`; `main.js:2796` only stops propagation), so the copy says "the + button (or the scroll wheel in the 2.5D Stand view)" rather than presenting the wheel as a 2D control.

### DEPENDENCY (requirement 6)

DEPENDENCY: The wave1 right-click Crop Tree tip is truthful only where a stationary right-click on the selected tree toggles its Crop Tree mark. **Correction to the packet's premise:** that handler already exists at base `215fe640` in the **2.5D Stand view only** — `map/view25d/adapter.js:28` `QUICK_MARK_ACTIONS = { 2: 'crop' }`, `:32` `QUICK_MARK_TRAVEL_PX = 10`, `:797` `tryQuickMark` (Select Tree mode, a selected tree, travel ≤ 10 px) → `main.js:1957` `onCrop()` → `commands.js:227-235`, which calls `crop/unmark` if the tree is a Crop Tree and `crop/mark` otherwise. There is **no** right-click handler on the 2D SVG map. The tip therefore says "right-click a selected tree without dragging **in the 2.5D Stand view**" (a scope, not a hedge). If Lane 2 (`feat/multi-2d-playtest-ui-controls-v1`) adds a 2D-map right-click, the "in the 2.5D Stand view" words can be dropped; if Lane 2 removes or changes the 2.5D right-click, this tip becomes false and the combine must not ship it.

## FINAL PLAYER-FACING STRINGS (changed only)

**camera.note**
> The woodland is wider than the screen, and you will move around it constantly. On the 2D map, use the pad below the map (W, N, S and E) to slide the view, and +, − and ⤢ to zoom in, out or fit both racks. Choose 2.5D Stand in the lens bar to see the trees standing up: drag with the left mouse button to pan, sliding the view across the woodland floor; drag with the right button to rotate, orbiting the camera around the point you are looking at; and roll the scroll wheel to zoom in and out.

(camera.how unchanged: `[`, `]`, `M`, `T`, `?` re-verified at `main.js:2399, 2404, 2421, 2427, 2434`.)

**observe.title** (Learn-card headline)
> Observe Your Woodland & Read Stand Numbers

**observe.prompt** (top-bar prompt)
> Check the stand numbers and select a tree.

**observe.note**
> Look across the woodland from above to get a feel for how crowded the canopy is and check the top bar for your baseline Average DBH and Basal Area. Zoom in first with the + button (or the scroll wheel in the 2.5D Stand view) before you pan: on the 2D map the W, N, S and E pad cannot pan while the view is fitted to the whole stand. The Woodland lens is the stand overview: canopy cover, how crowded each rack is and the stand-level numbers. In the status bar at the top left, Avg diameter (cm) is the average trunk width at chest height (about 1.3 m up), and Basal area (m²/ha) is how tightly packed the stand is: the trunk cross-sections in one hectare added together. Use the 5 m / 10 m border ruler to judge distances across both racks.

**observe.how**
> Make sure the Woodland lens is active, check the baseline numbers in the top bar, then click any tree on the map. To look around both racks, zoom in first with + (or the scroll wheel in the 2.5D Stand view), then pan with the W, N, S and E pad: it stays disabled while the view is fitted to the whole stand.

(observe.why unchanged.)

**trees.note**
> Lenses only change what you see—they never alter the woodland. Woodland gave you the stand overview; Trees is the stem-by-stem view: each tree's diameter (DBH), height and stem form, with the selected tree and prune markers in its map key.

Lens claims checked against `store.js:21-47` (`LENSES.woodland.shortDesc` "Overview · canopy, living stems & rack orientation"; `LENSES.trees.shortDesc` "Dimensions, competition, crop-tree marking, pruning & timber quality"; Trees `legendKeys` add `selected`, `reference`, `prune`). I did **not** claim candidate/competitor rings are Trees-only: I found no lens gating for them at this base.

**crop** — copy unchanged; `spotlight: 'overlays'` (lights the Overlays button).

**habitat.note**
> Continuous-cover forestry balances commercial timber with living ecology. Stems with forks, heavy branches or trunk scars will not make prime sawlogs, but they provide essential shelter for wildlife, nesting birds, bats and lichens. Unlike a commercial Crop Tree, a Habitat Tree is left untouched inside the surrounding woodland to provide structure, microclimate shelter and, in time, deadwood, so foresters do not thin competitors around it. That is why competitor selection stays locked while a Habitat Tree is selected: the ticks and Add to Fell plan only open for a Crop Tree.

**habitat.why**
> Habitat trees are permanently exempt from commercial felling and timber pruning. Keeping them maintains structural diversity in the stand and provides future standing deadwood. It is a deliberate trade: you give up that stem's timber value in exchange for structure, shelter and deadwood.

Behaviour checked: `panels/fell-draft.js:43-49, 103, 170-171` (competitor ticks and `#add-button` locked, caption "Locked until this tree is a Crop Tree." while the inspected tree is not a Crop Tree); `panels/inspector.js:269-273` + `commands.js:238-246` (Habitat and Crop mutually exclusive; planned trees must leave the Work Plan first).

**wave1.note**
> One tree is only a start. Your first thinning should take the whole woodland's basal area down by at least 15%, and 15–25% is a sound first pass: enough to release your Crop Trees without destabilising the stand. Work across both racks, marking well-spaced Crop Trees about 10–12 m apart and choosing the 1–2 rivals pressing into each crown. If you switched off Show Crop Candidates, turn it back on in Overlays to find promising stems as you work toward the 15% basal-area reduction.

**wave1.how**
> Repeat across both racks: select a Crop Tree, tick its strongest rivals with 1 to 5 (or their boxes in the Tree tab) and click Add to Fell plan. Then open the Work Plan tab (top right) to read the projected basal-area reduction for everything you have chosen so far, and keep releasing until it reaches the target. Workflow tip: once the panel flow feels familiar, right-click a selected tree without dragging in the 2.5D Stand view to toggle its Crop Tree mark: it marks an unmarked tree and unmarks a Crop Tree.

`#cand-crop-toggle` "Show Crop Candidates" confirmed at `multi.html:656`; `#overlays-toggle` at `multi.html:712`. wave1 keeps `spotlight: 'focal-crop'` (copy only, as preferred).

## VERIFICATION RUN / RESULTS

All run from `Tools/MultiRackSitkaP1Lab` in WSL with `export PATH=$HOME/.local/node/bin:/usr/bin:/bin`, on the working tree whose content is exactly commit `e64cb0b5` (gates re-run after the last edit; nothing changed between that run and the commit). LF-only / no-BOM check on all four edited files: clean.

| Gate | Command | Result line |
|---|---|---|
| 1 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `0 Warning(s)` / `0 Error(s)` |
| 2 | `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag; …` |
| 3 | `node tests/intro-three-page/check-intro-contract.mjs` | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| 4 | `node tests/tutorial-planting/chapter2.test.mjs` | `50 tutorial-planting assertions PASS` (45 at base + 5 new; exit 0) |
| 5 | `node tests/encyclopedia/encyclopedia.test.mjs` | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| 6 | 15.0% warning (§3c of chapter2) | `ok - thinningTotalReduction measures the draft/approved plan against the step baseline, or reports nothing` and `ok - the warning copy names the 15.0% target and the second minimum-fee visit` (both in the 50-pass run; `/under the 15\.0% target/` against unchanged `curriculum.js`) |

New `ok` lines in gate 4:
```
ok - Chapter 1 Step 1 copy: title, prompt, zoom-first note and how; no "walk the plot"
ok - Chapter 1 camera step names the real 2.5D drag directions
ok - Overlays spotlight case is wired and used by the crop step
ok - optional step title is the Learn-card headline, falling back to the prompt
ok - Chapter 1 Habitat Tree context, wave1 tip and reminder, and lens purposes are present
```

First gate-5 run failed (`AssertionError: camera step names the 2.5D drag directions and wheel zoom`) because `encyclopedia.test.mjs:193` asserted the old inverted text; updated to `/left mouse button to pan/` + `/right button to rotate/` (same message, same check count 29).

## REMAINING VERIFICATION GATES / NOT VERIFIED

- No browser/runtime check (forbidden by packet): the Overlays halo appearing on `#overlays-toggle` during Step 4, the headline/top-bar split on Step 1, and Escape hiding the new spotlight are verified by source and unit assertions only, not visually.
- `stepHeadline` is unit-checked by extracting its body from source (runner.js needs a DOM to import), plus a regex that the card `<h3>` calls it.

## KNOWN LIMITATIONS / CONFLICTS IN FORBIDDEN OR OUT-OF-SCOPE FILES (report only — nothing edited)

1. **Middle-click queueing no longer exists at this base.** `map/view25d/adapter.js:26-28, 795, 1211` — the middle-click Pending Fell / queue action "was removed on purpose (playtest 2026-12-07)"; the press tracker ignores button 1. Yet:
   - the `mark` step's `how` (`01-reading-releasing.js:119`) still says "middle-click your Crop Tree in the 2.5D Stand view to queue the ones you ticked", and `encyclopedia.test.mjs:207` locks that sentence;
   - `store.js:167` shortcut card still reads `'1–5 / middle-click' … 'Middle-click the Crop Tree to queue those you ticked.'`;
   - `main.js:1943-1944` comment still describes middle-click.
   I did not change the `mark` step (outside requirements 1–7) and did not teach middle-click in new copy. Needs an owner/manager decision: drop the middle-click clause from `mark.how` + the encyclopedia assertion (in this fence), and `store.js:167` (Lane 2 / forbidden here).
2. `01-reading-releasing.js:13-14` header comment says "there is no keyboard pan"; the 2.5D view has WASD/arrow glide (`adapter.js` keyboard camera panning). Comment only; not player-facing; left as is.
3. Shortcut card vs lesson on drag directions: I found no mouse-drag line in `store.js` SHORTCUTS that contradicts the corrected camera copy (only the middle-click line above).
4. `buttonHighlight: true` on `competitors` left untouched (packet's preferred outcome).
5. The `crop` step lost its `lens:woodland` spotlight in exchange for `overlays` (only one spotlight per step).

## UNRELATED WORK PRESERVED

Worktree was clean at base apart from the coordinator's untracked handoff folder; both of its files are committed unchanged. No other worktree, the primary checkout, or `origin/main` was touched.
