# Builder handoff — UI colour scheme switcher (Step 1)

Status: **BLOCKED on two required gates (build, compact-frame regression); code complete, gates 1 and 3 pass.**

## Objective
Two-theme selector (`dark-graphite` default, `spruce-forest`) for the MultiRack 2D Stand Map: CSS custom properties,
`localStorage['ccf-theme']`, accents untouched, AA body contrast.

## Commits
- Base: `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (origin/integration/2d-sim)
- Candidate: see final message / `git log` (the commit containing this file).

## Files changed
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` — spruce block, `.ov-status .theme-select` rule
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` — sr-only label + `#theme-select` inside the status pill
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` — theme helpers + one guarded bootstrap
- `Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs` — new
- this folder: `BUILDER-HANDOFF.md`, `evidence/`; `routing-ledger.jsonl` committed byte-unchanged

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

## Commands and results (raw output in `evidence/`)
1. `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` (exit 0)
2. `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → **FAILED**, exit 1:
   `SitkaP1.Core.csproj(32,5): error : P0 Core reference missing. Run Tools/MultiRackSitkaP1Lab/build/build-p0-core-ref.sh first.`
   (0 Warning(s), 1 Error(s)). The fresh worktree has no gitignored `.p0ref/`. Fixing it means copying/building a binary into a
   path outside my writable set (or running the build script that stages one), so I stopped per §9 rather than improvise.
3. `node tests/theme/theme.test.mjs` → PASS 13 checks (exit 0).
4. `node tests/custom-woodland-ui/compact-frame.test.mjs` → **FAIL: 11 passed, 241 failed**. This is NOT caused by this change:
   with my `src` and `tests/theme` changes stashed (clean base) the result was the same `11 passed, 241 failed`. First failure:
   `CWB-R2-C1 ... detail explains the failure` (`outcome.detail` assertion). Cause not investigated (environment: node v26.14.0,
   fresh worktree). I could not demonstrate "unchanged PASS"; I did show store.js's new code does not alter the result.

## Measured contrast (WCAG 2.1; need ≥ 4.5)
```
dark-graphite  --text  #e2ecf7  page=15.34  top=14.21  panel=13.10  panel-2=11.83  panel-3=10.44
dark-graphite  --muted #b6c6d8  page=10.52  top=9.75  panel=8.99  panel-2=8.12  panel-3=7.16
dark-graphite  --faint #8fa4ba  page=7.15  top=6.62  panel=6.10  panel-2=5.51  panel-3=4.86
spruce-forest  --text  #e0eee5  page=15.22  top=14.17  panel=13.15  panel-2=11.95  panel-3=10.40
spruce-forest  --muted #b3c8ba  page=10.32  top=9.61  panel=8.92  panel-2=8.10  panel-3=7.05
spruce-forest  --faint #8ba495  page=6.81  top=6.34  panel=5.88  panel-2=5.34  panel-3=4.65
minimum 4.65
```

## Not tested
- Rendered 1280x720 / 1920x1080 layout, status-pill fit with the new select: **NOT TESTED** (structural CSS assertions only).
- First-paint ordering / no-flash on reload: **NOT TESTED** (design reasoning only; module scripts are deferred, so a one-frame
  default-dark paint before the module runs on spruce reloads is possible but never white).
- Contrast of hard-coded literal colours and accent-on-spruce pairings: not measured.
- `dotnet build`: not run to success (blocked). `compact-frame` regression: fails identically at base.

## Residual risk
- Spruce users may see a brief graphite frame on reload before `store.js` evaluates.
- Hard-coded blue-tinted literals (`--ov-edge`, `.ov-status` hairlines, `--exterior-*`) remain under spruce.
- The two blocked gates must be re-run in an environment with `.p0ref/` seeded and a working compact-frame baseline.
