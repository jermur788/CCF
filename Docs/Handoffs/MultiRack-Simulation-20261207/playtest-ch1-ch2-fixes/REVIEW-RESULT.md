# Independent review result — Chapter 1–2 playtest fixes

- Reviewer route: `antigravity` / `gemini-4-neon`, `thought_level: medium`, fresh delegated thread
  `pc12-review-1` (author route was `codex` / `gpt-6.2-sol`; different provider, so author/reviewer separation holds).
- Reviewer execution identity: the host reports the thread bound to `antigravity` / `gemini-4-neon`, but its completion
  receipt carries `executedModel: null`. The executed model is therefore `UNKNOWN` as an independent observation; the
  verdict below is reported exactly as the reviewer returned it.
- Review target: `cdac7380cb328d3460f372c4c03da482cf842a44` (`feat/multi-2d-playtest-ch1-ch2-fixes-v1`), code/test
  candidate `b4e982bf7d60f8fe39ce1f3983ea8193f400c03f`, base `accd5013a9843360e8aaf92f67d95966102d856b`.
- Mode: read-only. The reviewer was told not to edit, commit, push or merge; the worktree was clean after the review.

## Verdict

**APPROVE**

## Requirements summary (2.1–2.6), as returned

| Req | Status | Notes |
|---|---|---|
| **2.1** Work Plan layout & summary positioning | **PASS** (static/code) | `#plan-metrics` (fells, volume, contractor, income, net, basal area before → after) is at the top of `#plan-sheet-body`. `#pending-box` sits inside collapsed `<details class="work-plan-orders-collapse">` whose `#pending-orders-summary` tracks all 5 pending kinds (`view.pending`, prune, clear, plant, salvage). Salvage orders reparent to `#approved-box` when approved; `#approved-box` and footer `#approve`/`#execute` remain outside `<details>`, and user open/closed state is preserved across re-renders. |
| **2.2** History drawer & tutorial card stacking | **PASS** (static/code; visual hit-test **NOT TESTED**) | Scoped to `body:has(#history-drawer:not([hidden]))` + `#tutorial-dock[data-tutorial-active="true"]`. `.ov-left` drops to `z-index: auto` (no ancestor creates a stacking context or `fixed` containing block), keeping `#tools-rail` and other map chrome below `#history-backdrop` (`z-index: 39`). `#tutorial-dock` is `position: fixed; z-index: 41` at `left: .75rem; width: 19rem`, while `#history-drawer` (`z-index: 40`) shifts to `left: max(calc(19rem + 1.5rem), ...)`. At `<= 68rem`, tutorial docks at top (`height: min(14rem, 34dvh)`, `53px` collapsed) and drawer shifts below (`top: calc(var(--history-tutorial-height) + 1.5rem)`). Non-overlapping; both minimise and close controls remain unblocked. |
| **2.3** Step highlights & UI guidance cues | **PASS** (static/code) | Ch1 `habitat` adds `spotlight: 'overlays'`, skips inline `!important` spotlight in `runner.js` so `body:has([data-next-action]) .tutorial-spotlight:not([data-next-action])` suppresses `#overlays-toggle` when `#overlays-panel` opens and `NEXT_ACTION_BY_STEP.habitat` moves the single cue to `#cand-habitat-toggle` (`setPopup` calls `refreshNextAction()`). Ch2 `inspect-gap` stages `[data-lens-btn="regeneration"]` → `#overlays-toggle` → `#mode-cell`. Crop-halo tip matches requirement verbatim. |
| **2.4** Canopy-gap guidance & light-threshold clarity | **PASS** (static/code) | `inspect-gap` states 2–4 adjacent crowns for a true canopy gap vs isolated fell. `choose-planting` states beech (`Low to Moderate`, `0.20–0.40`) and oak (`Moderate to Bright`, `0.40–0.60 or higher`) as planting guides with explicit disclaimer (`The simulator does not enforce these ranges as species thresholds`). Cell inspector maps `< 0.10 Very shaded · 0.10–< 0.35 Low · 0.35–< 0.65 Moderate · ≥ 0.65 Bright`, matching `store.js` `LIGHT_WORDS` boundaries exactly. |
| **2.5** Planted young sapling selection & inspection | **PASS** (static/code; live WebGL/SVG click **NOT TESTED**) | 2.5D builds `plantedPickStems` from `area.planted` using the exact rendered base Y (`displayHeightAt` for workshop saplings, `groundY` for fallback) and `topY` covering stem + active shelter tube. `hitTestClientPoint()` keeps `pickableTreeMeshes` first, runs 14 CSS px screen-space segment pick only when `!result && mapMode === 'tree'` (cell/plant/spot bypass it), tie-breaks by camera depth, and emits `JUVENILE_PICK`. 2D sets `hitRadius = Math.max(0.45, sSize * 0.6, 14 * mpp)` where `mpp = 1 / box.scale`, guaranteeing `>= 14 CSS px` at all zoom levels while keeping symbol size unchanged. Promoted/dead juveniles remain reachable via `[data-pj-select]` list path. |
| **2.6** Chapter 2 whole-woodland review check | **PASS** (static/code) | `inspect-young-trees` `note` includes the forester's field note verbatim; `how` keeps sapling inspection first and adds the Trees-lens Crop Tree crown check as a second beat; `showMe` remains `{ lens: 'regeneration', focusId: 'mode-tree' }`. |

## Fence and gates, as observed by the reviewer

- Candidate `cdac7380…` vs base `accd5013…`; working tree clean.
- Fence **PASS**: 15 files, all inside allowed paths; zero changes to `src/Core`, `*.csproj`, `MultiRoutes.cs`, `Assets`,
  `Packages`, `ProjectSettings`, `specs`, `Docs/Project`.
- `dotnet build … SitkaP1.Ui.csproj -c Release`: **Build succeeded. 0 Warning(s) 0 Error(s)**.
- module-graph: **39 modules, acyclic, all reachable from main.js, 1 module script tag**.
- intro contract: **checks=128 failed=0**.
- chapter2: **52 tutorial-planting assertions PASS**.
- encyclopedia: **checks=29 failed=0**.
- theme: **PASS 27 checks**.
- new fixes contract: **PASS — Chapter 1–2 playtest static contracts (2.1–2.6)**.
- `git diff --check`: clean. `.p0ref` SHA-256: `9a99f781…` exact match.

## Findings (as returned)

1. **Non-blocking** — `map/view25d/adapter.js:610-638` and `:808-817`: `pickPlantedSapling()` projects stems in screen space
   without testing terrain occlusion against `pickableGroundMeshes`, so a sapling hidden behind a steep terrain ridge
   within 14 CSS px could be picked over foreground ground (acceptable trade-off on a gently sloped stand without adding
   pick meshes). Separately, `runHover()` only queries `treePickAt()`, so hovering a sapling in 2.5D does not switch the
   cursor to pointer even though clicking selects it.
2. **Nit** — `multi.css:1438-1441` vs `:694-696`: between `821px` and `68rem` (1088 px) with tutorial active and History
   open, `.history-drawer-body` switches to a single column while `.history-index-pane` keeps its `border-right` until
   `<= 820px`.
3. **Nit** — `map/renderer-svg.js:1107`: `r: hitRadius` omits the `n3(...)` 3-decimal formatter used for `cx`/`cy` and
   other SVG radii in `buildPlantedNodes`.

## Not tested by the reviewer

Live browser rendering, real CSS hit-testing, visual layout of the Work Plan, History drawer + tutorial card at desktop
and `<= 68rem` viewports, and interactive 2D/2.5D sapling click picking against a running server.

## Disposition

Approved as-is. The three findings are non-blocking and are listed for the single integrator as optional follow-ups; no
bounded repair cycle was opened. Requirements 2.1–2.6 are accepted at `cdac7380…` on static/code evidence plus the gate
matrix; the live-rendering checks above remain `NOT TESTED` and are named in the orchestration handoff.
