# Builder handoff — UI colour scheme switcher (Step 1)

Status: **Source complete at `0fe9eafa` (plus coordinator docs commit `f9205171`). Gates 1, 2, 3 PASS. Gate 4 fails identically at base (pre-existing environment failure, not a regression). Rendered header check was run by the coordinator (not by me). Some items remain NOT TESTED (below).**

## Objective
Two-theme selector (`dark-graphite` default, `spruce-forest`) for the MultiRack 2D Stand Map: CSS custom properties,
`localStorage['ccf-theme']`, accents untouched, AA body contrast.

## Commits
- Base: `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (origin/integration/2d-sim)
- Source candidate: `0fe9eafa1a4647c8fc2cc3df411093281dcc22f4`
- `f9205171`: coordinator docs/evidence commit (rendered check, build-prerequisite evidence). No source change.
- A later docs-only commit by me repairs this handoff and `evidence/` (see `git log`).

## Files changed (source, all in 0fe9eafa)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` — spruce block, `.ov-status .theme-select` rule
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` — sr-only label + `#theme-select` inside the status pill
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` — theme helpers + one guarded bootstrap
- `Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs` — new
- this folder: `BUILDER-HANDOFF.md`, `evidence/`; `routing-ledger.jsonl` untouched by me

## Design decisions
- Theme code is in `store.js` (L0, import-free) because the module-graph gate forbids a new module (needs routes/csproj, both
  forbidden) and forbids inline scripts. Bootstrap runs at module evaluation and always sets `data-theme` explicitly.
- `:root` stays the dark-graphite default, so a missing/unknown attribute can only ever render dark chrome, never white.
- Spruce derived values: top `#0e2016`, panel-2 `#172f23`, edge `#2f4d3c`, line `#3b5d48`, muted `#b3c8ba`, faint `#8ba495`
  (same ordering as graphite: top between page/panel, panel-2 between panel/panel-3). Also overrode `--ov-bg` (the map
  overlay pill background, chrome) to `rgba(10,24,17,.80)`, otherwise the pills stay blue-tinted on the green theme.
  Not overridden: `--exterior-*`, `--interior`, `--ov-edge`, hard-coded literals (map surfaces/pills with fixed hexes stay
  as they are; a rendered review may want a follow-up).
- Accent hex discrepancy: the owner brief quotes `#e1c47b`/`#81b4d7`/`#df827a`; shipped tokens are `--gold #d9b866`,
  `--approved #88c5e8`, `--danger-edge #e0a097`. Per packet, accents are constant across themes and were not changed.
- `.theme-select` rule is scoped as `.ov-status .theme-select` (width auto, min-width 0, min-height 32px, font .78rem).
  Status pill rules (`display:flex`, `.st-item {white-space:nowrap}`) are untouched.

## Gate table (raw output in `evidence/`; run from `Tools/MultiRackSitkaP1Lab` in this worktree, HEAD f9205171)
| # | Command | Result | Log |
|---|---|---|---|
| 1 | `node build/2d-gate/module-graph.mjs` | **PASS** — `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` (exit 0) | `1-module-graph.txt` |
| 2 | `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — `Build succeeded. 0 Warning(s) 0 Error(s)` (exit 0), after `.p0ref/` was staged | `2-dotnet-build-PASS-with-p0ref.txt` |
| 3 | `node tests/theme/theme.test.mjs` | **PASS** — `PASS 13 checks` (exit 0) | `3-theme-test.txt` |
| 4 | `node tests/custom-woodland-ui/compact-frame.test.mjs` | **FAIL, pre-existing** — `compact-frame: 11 passed, 241 failed` (exit 1) | `4-compact-frame.txt` |

Gate 2 history: my original run failed with `SitkaP1.Core.csproj(32,5): error : P0 Core reference missing` (fresh worktree had no
gitignored `.p0ref/`). That log is kept as `2-dotnet-build-FAILED-before-p0ref.txt`. The coordinator then staged the pinned
artifact; see `evidence/NOTES-p0ref-and-compact-frame.md` (pinned DLL sha256 `9a99f781...` re-verified; a local .NET 8 rebuild gave
`bcbdbf05...`, so it was not used).

Gate 4: not a regression. A clean detached worktree at base `610d9296` (coordinator-run) gives the same `11 passed, 241 failed`,
as did my own stashed-changes run, and the candidate gives the same counts. Environment failure at base (cause not investigated; node v26.x).
So gate 4 shows "unchanged failure", not "unchanged PASS".

## Rendered check — COORDINATOR-RUN, not mine
`coordinator-evidence/RENDERED-CHECK.md` and `rendered-check.json`: headless Chromium, real multi.html/multi.css/store.js with a stub
main.js and ready-state header, at 1280x720 and 1920x1080. Per the coordinator: the status pill stays inside the map panel with no
horizontal overflow in both themes; theme switch and reload persistence measured. I did not run or independently verify this; see that file for the numbers.

## Measured contrast (WCAG 2.1; need >= 4.5)
```
dark-graphite  --text  #e2ecf7  page=15.34  top=14.21  panel=13.10  panel-2=11.83  panel-3=10.44
dark-graphite  --muted #b6c6d8  page=10.52  top=9.75  panel=8.99  panel-2=8.12  panel-3=7.16
dark-graphite  --faint #8fa4ba  page=7.15  top=6.62  panel=6.10  panel-2=5.51  panel-3=4.86
spruce-forest  --text  #e0eee5  page=15.22  top=14.17  panel=13.15  panel-2=11.95  panel-3=10.40
spruce-forest  --muted #b3c8ba  page=10.32  top=9.61  panel=8.92  panel-2=8.10  panel-3=7.05
spruce-forest  --faint #8ba495  page=6.81  top=6.34  panel=5.88  panel-2=5.34  panel-3=4.65
minimum 4.65
```

## NOT TESTED
- First-paint ordering / no-flash on reload: design reasoning only; module scripts are deferred, so a one-frame
  default-dark paint before the module runs on spruce reloads is possible but never white.
- Browser zoom and forced-colours / high-contrast modes.
- Full-app interactions (real main.js, panels, dialogs, tutorial) under spruce; the coordinator render used a stub main.js.
- Contrast of hard-coded literal colours and accent-on-spruce pairings: not measured.
- compact-frame behaviour: cannot be assessed while the base environment failure persists.

## Residual risk
- Spruce users may see a brief graphite frame on reload before `store.js` evaluates.
- Hard-coded blue-tinted literals (`--ov-edge`, `.ov-status` hairlines, `--exterior-*`) remain under spruce.
- Gate 4 needs an environment where the compact-frame baseline passes before it can confirm "unchanged".
