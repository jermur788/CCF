# Orchestration handoff — Chapter 1–2 playtest fixes (v1)

Self-contained handoff for the single integrator. Base context: CCF `https://github.com/jermur788/CCF`.

## 1. Task and result

- Task: six Chapter 1/Chapter 2 playtest fixes requested by the product owner on 2026-12-07 — Work Plan layout, History
  drawer/tutorial-card stacking, step highlight cues, canopy-gap and species light-tier guidance, planted-sapling
  selection, and the whole-woodland review field note.
- Result: implemented, gate-verified and independently reviewed. **Not merged.** Both branches are pushed; integration is
  the next authorized action and belongs to the single integrator.

## 2. Branch, base and candidate

| Item | Value |
|---|---|
| Repository | `https://github.com/jermur788/CCF.git` |
| Base | `origin/integration/2d-sim` @ `accd5013a9843360e8aaf92f67d95966102d856b` |
| Protected | `origin/main` @ `bdeb6a324acaf4129c10fb0846faac8b64974360` — untouched |
| Feature branch | `feat/multi-2d-playtest-ch1-ch2-fixes-v1` |
| Feature head (reviewed) | `cdac7380cb328d3460f372c4c03da482cf842a44` |
| Code/test candidate | `b4e982bf7d60f8fe39ce1f3983ea8193f400c03f` |
| Review branch | `review/multi-2d-playtest-ch1-ch2-fixes-v1` (docs-only, branched from the feature head) |
| Feature worktree | `/media/jer/Files/CCF-2d-worktrees/playtest-ch1-ch2-fixes-20261207` |
| Review worktree | `/media/jer/Files/CCF-2d-worktrees/review-ch1-ch2-fixes-20261207` |

Feature commits (base..head):

```text
cdac7380 docs(coordination): record builder packet, route decision and ledger
2fb3d8c0 docs: record chapter playtest builder verification
b4e982bf test(ui): cover chapter playtest fixes
ce66976a fix(ui): make planted saplings easier to inspect
3e869c2b fix(ui): improve work plan layout and tutorial guidance
```

## 3. Authorization and ownership

- Product owner authorised implementation of requirements 2.1–2.6, both branch pushes, and a stop before merge.
- Builder: **Codex GPT-6.2 Sol** (`reasoningEffort: medium`), owner-approved after the originally assigned Claude Opus 5.5
  route failed twice with `Claude API unknown.` and produced no work. Builder `executedModel` observed as `gpt-6.2-sol`.
- Reviewer: **Gemini 4 Neon** (`antigravity`, `thought_level: medium`), fresh thread, read-only, different provider from the
  author. Its receipt reports the bound model but `executedModel: null`, so the executed reviewer identity is `UNKNOWN` as
  an independent observation — recorded, not smoothed over.
- Coordinator: DeepSeek V4.1 Flash, read-only coordination, worktree prep, gate re-runs and the ledger.

## 4. File scope actually touched (fence PASS)

`Tools/MultiRackSitkaP1Lab/src/Ui/multi/` — `main.js`, `multi.css`, `multi.html`, `panels/work-plan.js`,
`map/renderer-svg.js`, `map/view25d/adapter.js`, `map/view25d/geometry.js`, `modes/interactive.js`,
`tutorial/runner.js`, `tutorial/lessons/01-reading-releasing.js`, `tutorial/lessons/02-next-generation.js`;
`Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs`; this handoff folder.

No change to `src/Core`, any `*.csproj`, `MultiRoutes.cs`, `Assets`, `Packages`, `ProjectSettings`, `specs` or
`Docs/Project`. Module count stayed 39 with one module script tag, so no embedded-resource wiring changed.

## 5. What each requirement now does

| Req | Delivered |
|---|---|
| 2.1 | Work Plan opens with "Quote and impact" + `#plan-metrics` (fells, volume, contractor, income, net, basal area before → after with the % reduction), then a collapsed `details.work-plan-orders-collapse` whose summary tracks all five pending kinds. Approve/Execute stay in the fixed footer; approved and salvage blocks keep their own sections. |
| 2.2 | While History is open and a lesson step is showing, the tutorial card is fixed above the backdrop (z-index 41) and the drawer is shifted/narrowed beside it; at `<= 68rem` the card docks on top and the drawer starts below it. Scoped so the rest of the map chrome stays under the backdrop. |
| 2.3 | Ch1 step 7 (`habitat`) highlights the Overlays button and moves the single cue to `#cand-habitat-toggle` when the popover opens. Ch2 step 2 (`inspect-gap`) stages the cue: Regeneration lens → Overlays → `#mode-cell`. The crop-halo coaching tip is in the step copy. |
| 2.4 | Canopy-gap guidance (thin 2–4 adjacent crowns; one isolated fell usually stays shaded), beech `Low to Moderate · 0.20–0.40` and oak `Moderate to Bright · 0.40–0.60+` as planting guides with an explicit "the simulator does not enforce these thresholds" line, and the cell inspector now maps the 0.0–1.0 Light Index to Very shaded/Low/Moderate/Bright at the engine's exact boundaries. |
| 2.5 | 2.5D selects planted saplings by projecting drawn stem + active shelter tube into screen space with a 14 CSS px radius, after tree picking and only in Select Tree mode; 2D `pj-hit` now guarantees the same 14 px minimum from the map scale. Both route to the existing juvenile inspector. |
| 2.6 | Step 6 carries the whole-woodland review field note verbatim and a second beat prompting a Trees-lens check of an original Crop Tree's crown, without losing the sapling-inspection purpose. |

## 6. Gate matrix (coordinator-observed; reviewer saw the same)

| Gate | Result |
|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | PASS — 0 warnings, 0 errors |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | PASS — 39 modules, acyclic, 1 script tag |
| `node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs` | PASS — 128 checks, 0 failed |
| `node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs` | PASS — 52 assertions |
| `node Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs` | PASS — 29 checks, 0 failed |
| `node Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs` | PASS — 27 checks |
| `node Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | PASS — new static contract for 2.1–2.6 |
| `git diff --check` | clean |
| `.p0ref` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged |

Skipped as instructed: browser screenshot matrices, legacy Edge suites, `Core.Tests`, `selftest.sh`, Unity. Protected ports
`:33767`, `:43649`, `:46593` were never used.

## 7. Independent review

`APPROVE` from Gemini 4 Neon on fresh thread `pc12-review-1`. Verdict, per-requirement table, findings and its own gate
outputs are recorded verbatim in `REVIEW-RESULT.md`. Three non-blocking findings, no repair cycle opened:

1. 2.5D sapling picking does not test terrain occlusion (acceptable on this stand), and the 2.5D hover cursor still only
   queries trees, so hovering a sapling does not show a pointer even though clicking selects it.
2. Between 821 px and 1088 px with the tutorial and History both open, the History body is single-column while the index
   pane keeps its right border until 820 px.
3. `renderer-svg.js` passes the raw `hitRadius` instead of the `n3()`-formatted value used for other radii.

## 8. Not tested (do not treat as verified)

- Live browser rendering, CSS hit-testing and the visual geometry of the Work Plan, the History drawer and the tutorial
  card at desktop and `<= 68rem` widths.
- Interactive 2D and 2.5D sapling clicks against a running page server.
- Engine-driven shelter expiry and juvenile promotion after real year advances; approval and execution of a plan with the
  pending list collapsed; History charts with real recorded years.

## 9. Next authorized action and stop conditions

1. Single integrator merges `feat/multi-2d-playtest-ch1-ch2-fixes-v1` (head `cdac7380…`) into
   `integration/2d-sim`, or asks for a bounded repair of the listed findings first.
2. Then run the integration branch's own gate matrix and a player session covering the `NOT TESTED` list above.
3. **Stop:** no merge of these branches into `origin/main`; no force push, rebase or history rewrite; no edits to
   `src/Core`, `Assets`, `Packages`, `ProjectSettings`, `origin/main` or `.p0ref` were authorized or made.

## 10. Evidence index

| File | Contents |
|---|---|
| `TASK-PACKET-BUILDER.md` | The authorizing packet: fence, requirements 2.1–2.6, tests, gates, stop conditions, route amendment |
| `BUILDER-RESULT.md` | Builder's own report: commits, gate tails, requirement→evidence table, root cause |
| `REVIEW-RESULT.md` | Independent verdict `APPROVE`, per-requirement table, findings, not-tested list |
| `VERIFICATION-LOG.md` | Coordinator's independently re-run fence, gates, integrity checks and their limits |
| `routing-ledger.jsonl` | Append-only portable ledger (`store: portable-fallback`, `runtime: unavailable`): decisions `pc12-20261207-d1` (Claude, blocked), `pc12-20261207-d2` (Codex, delivered), `pc12-20261207-r1` (review) |
