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
| 2 | Zoom-first instruction + "cannot pan while fitted" | PASS (after REPAIR 2; review B2) | `01-reading-releasing.js:70` (note), `:71` (how). The how now scopes the lockout to the 2D map ("pad on the 2D map: it stays disabled there…"); the 2.5D pad works at fit. See KNOWN COPY/LAYOUT MISMATCH in REPAIR 2: the 2D pad is hidden by `multi.css:1718` |
| 3 | Correct 2.5D drag directions | PASS | `01-reading-releasing.js:57` |
| 4 | Overlays spotlight on Step 4 (`crop`) | PASS by source/unit (after REPAIR 2; review B1); visible cue NOT browser-verified | `runner.js:830-870` (inline `!important` paint + shared `clearSpotlights()`), `runner.js:1211` (Escape); `01-reading-releasing.js:95` |
| 5 | Habitat Tree context for disabled competitor selection | PASS | `01-reading-releasing.js:131` (note), `:133` (why); mechanical facts in `how` kept verbatim |
| 6 | wave1 right-click tip + Show Crop Candidates reminder | PASS (after REPAIR 1) | `01-reading-releasing.js:140` (reminder in note), `:141` (tip in how). Was PARTIAL only because middle-click queueing does not exist at this base; REPAIR 1 removed the middle-click instruction from `mark.how`, so `Add to Fell plan` (with 1 to 5 / Tree-tab boxes) is the only taught route |
| 7 | Woodland vs Trees lens purposes | PASS (after REPAIR 2; review B3) | `01-reading-releasing.js:70` (Woodland = stand overview), `:79` (Trees = stem-by-stem view, plus candidate halos and numbered competitor marks, stated as lens-independent) |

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
   **Update (REPAIR 1): the in-fence half is fixed** — `mark.how` no longer teaches middle-click and the `encyclopedia.test.mjs` assertion now locks the working route plus "no middle-click in Chapter 1 copy". **Still open for Lane 2 (forbidden here):** `store.js:167` shortcut card (`'1–5 / middle-click'` … `'Middle-click the Crop Tree to queue those you ticked.'`) and the `main.js:1943-1944` comment.
2. ~~`01-reading-releasing.js:13-14` header comment says "there is no keyboard pan"~~ — fixed in REPAIR 1 (comment rewritten; see below).
3. Shortcut card vs lesson on drag directions: I found no mouse-drag line in `store.js` SHORTCUTS that contradicts the corrected camera copy (only the middle-click line above).
4. `buttonHighlight: true` on `competitors` left untouched (packet's preferred outcome).
5. The `crop` step lost its `lens:woodland` spotlight in exchange for `overlays` (only one spotlight per step).

## UNRELATED WORK PRESERVED

Worktree was clean at base apart from the coordinator's untracked handoff folder; both of its files are committed unchanged. No other worktree, the primary checkout, or `origin/main` was touched.

## REPAIR 1 (middle-click)

Bounded follow-up requested by the manager: stop teaching the middle-click queue that `map/view25d/adapter.js` removed in the 2026-12-07 playtest. Three edits, all inside the fence:

1. `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` — `mark` step `how`. First sentence unchanged; second sentence replaced. New full string:
   > Read each neighbour's crowding share as a clue, not an order to cut number 1: it combines how big a neighbour is and how close it stands. Press 1 to 5 to tick or untick the numbered competitors (or tick their boxes in the Tree tab), then click Add to Fell plan at the foot of the Tree tab to queue the ones you ticked (the button shows how many you have ticked).

   Verified against source before writing: Tree-tab competitor checkboxes (`panels/fell-draft.js:104`, `type: 'checkbox', data-draft`), the button label `'Add ' + count + ' to Fell plan'` / `'Add to Fell plan'` on `#add-button` in `#add-form` (`panels/fell-draft.js:167-169`), and 1–5 ticking (`main.js` rank handler, `competitors[rank - 1]`).
2. Same file, header comment (lines 12-15, comment only): now says ticking is 1–5 (or the Tree-tab boxes) queued with Add to Fell plan, no spacebar tick; a stationary right-click on the selected tree in the 2.5D Stand view toggles its Crop Tree mark; the middle-button queue was removed in the 2026-12-07 playtest; 2.5D camera panning is available from the keyboard (WASD / arrow keys, `adapter.js:7, 1257`); the 2D map uses the on-screen pad.
3. `tests/encyclopedia/encyclopedia.test.mjs` — the old `/middle-click your Crop Tree in the 2\.5D Stand view/` assertion replaced by one `assert.ok` that `mark.how` matches `/Add to Fell plan/` and `/1 to 5/`, and that no Chapter 1 step's `prompt + note + how + why` matches `/middle-click/i`. One `ok()` call; check count stays 29; no other check changed.

Gates (from `Tools/MultiRackSitkaP1Lab`, `export PATH=$HOME/.local/node/bin:/usr/bin:/bin`, on the working tree committed as REPAIR 1):

| Gate | Result line |
|---|---|
| 1 dotnet build Release | `0 Warning(s)` / `0 Error(s)` |
| 2 module-graph | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag; …` |
| 3 intro contract | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| 4 chapter2 | `50 tutorial-planting assertions PASS` (exit 0, 0 failures) |
| 5 encyclopedia | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| 6 15.0% warning | `ok - thinningTotalReduction measures the draft/approved plan against the step baseline, or reports nothing` and `ok - the warning copy names the 15.0% target and the second minimum-fee visit` |

LF-only / no-BOM on both edited files: clean (0 CR, first bytes `//`). `grep -i middle` over `tutorial/lessons/*.js` now hits only the header comment's removal note. Requirement 6 is now **PASS**. Not verified: no browser/runtime check (forbidden by packet).

## REPAIR 2 (review findings)

Bounded repair of the independent review at `4f01f444` (`review/multi-2d-playtest-tutorial-polish-v1`, verdict NEEDS CHANGES on 1483fee5: B1, B2, B3), plus the owner's ruling on the 2D pad. Started from `1483fee5` (clean, equal to origin). Edits only in `tutorial/runner.js`, `tutorial/lessons/01-reading-releasing.js`, `tests/tutorial-planting/chapter2.test.mjs` and this handoff. `multi.css`, `main.js` and `data-next-action` were not touched. The Overlays button is not marked as the next action.

### B1: Overlays spotlight hidden during Step 4

Cause (confirmed): during the crop step `main.js` puts `data-next-action` on `#inspector-empty` / `#crop-button`, and `multi.css:1320` `body:has([data-next-action]) .tutorial-spotlight:not([data-next-action]) { outline: none !important; box-shadow: none !important; }` removes the Overlays outline for the whole step.

Fix (`runner.js:830-870, 1211`):
- `paintInlineSpotlight(node)` sets `outline: 3px solid var(--gold-edge)`, `outline-offset: 2px` and `box-shadow: 0 0 0 5px rgba(241, 213, 142, .25)`. Each uses `style.setProperty(…, 'important')`, and the node is marked with `data-tutorial-spotlight-inline`. The values are copied from `multi.css:1085` `.tutorial-spotlight`. An inline `!important` declaration outranks a stylesheet `!important`.
- `clearSpotlights()` removes the `tutorial-spotlight` class, then finds every `[data-tutorial-spotlight-inline]` node, even one that has already lost the class, and removes the three inline properties and the marker.
- `applySpotlight()` starts with `clearSpotlights()`. The `overlays` case adds the class (as before) and calls `paintInlineSpotlight(btn)`.
- `tutorialEscape()` now calls `clearSpotlights()` instead of its own class-only loop, so Escape also removes the inline paint. `ui.spotlightHiddenFor` is unchanged, so the step does not move and the spotlight stays hidden for that step.
- A code comment gives the reason and marks this as a bridge until the `multi.css` owner changes the rule.

### B2: observe.how lockout scoped to 2D

**observe.how**
> Make sure the Woodland lens is active, check the baseline numbers in the top bar, then click any tree on the map. To look around both racks, zoom in first with + (or the scroll wheel in the 2.5D Stand view), then pan with the W, N, S and E pad on the 2D map: it stays disabled there while the view is fitted to the whole stand.

Only "on the 2D map" and "there" were added. The pad mention is kept as ruled, and no new pad guidance was added.

### B3: Trees lens note

**trees.note**
> Lenses only change what you see—they never alter the woodland. Woodland gave you the stand overview; Trees is the stem-by-stem view: each tree's diameter (DBH), height and stem form, with the selected tree and prune markers in its map key. Two other stem marks can appear in any lens, in both the 2D and 2.5D views: candidate halos when you switch on Show Crop Candidates or Show Habitat Candidates in Overlays, and numbered competitor marks around a Crop Tree while it is selected.

Facts used come from the repair packet, which was itself verified against the review's citations (`main.js:642-647`, `map/renderer-svg.js:625-635, 795-806, 1645-1648, 1760-1776`). Neither mark is described as Trees-only.

### KNOWN COPY/LAYOUT MISMATCH (report only; owner ruling, tutorial copy stays as ruled)

`multi.css:1718` has `.ov-foot .nav-pad { display: none; }` with no condition, and the 2D SVG map has no drag-pan (`map/renderer-svg.js` has no pointerdown, pointermove or mousedown handler). The pad still exists in `multi.html:726`. As a result, players do not currently see the W, N, S and E pad that `camera.note`, `observe.note` and `observe.how` name for the 2D map. The durable fix belongs to the parallel lane that owns `multi.css`, which should un-hide the pad or decide otherwise. **It must land before playtest.** This lane does not change the tutorial copy for it.

### Tests

`tests/tutorial-planting/chapter2.test.mjs` §4b gains two reporting groups (50 → 52). No existing assertion was changed or removed.
- `ok - Overlays spotlight survives the next-action suppression inline and Escape clears it`: the overlays case calls `paintInlineSpotlight(btn)`; the paint function sets the three properties with `'important'` and the exact multi.css values and marks the node; `clearSpotlights()` removes all three inline properties, the class and the marker; `applySpotlight` begins with `clearSpotlights()`; `tutorialEscape` calls `clearSpotlights()`.
- `ok - Observe lockout is 2D-scoped; Trees note names candidate halos and numbered competitor marks`: covers the exact new observe.how clause, the Trees note naming candidate halos with both Overlays filters, numbered competitor marks with their condition, and "in any lens" / "both the 2D and 2.5D views".

These are source-level checks because `runner.js` needs a DOM. They prove the wiring, not the computed style.

### Gates

From `Tools/MultiRackSitkaP1Lab` in WSL, `export PATH=$HOME/.local/node/bin:/usr/bin:/bin`, on the working tree committed as REPAIR 2:

| Gate | Result line |
|---|---|
| 1 dotnet build Release | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| 2 module-graph | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag; …` |
| 3 intro contract | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| 4 chapter2 | `52 tutorial-planting assertions PASS` |
| 5 encyclopedia | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |

LF-only on all three edited source/test files and on this handoff (0 CR).

### Not verified

- There was no browser run. That the Overlays outline is actually visible during Step 4, that it beats `multi.css:1320` in a real cascade, and that Escape clears it on screen were all checked from source and unit assertions only. A rendered check is still required at the combine.
- If the `multi.css` lane changes `:1320`, the inline bridge becomes redundant but harmless, and it can be removed then.
