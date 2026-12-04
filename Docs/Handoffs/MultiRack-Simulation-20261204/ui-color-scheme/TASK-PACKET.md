# Task packet — UI colour scheme switcher (Step 1, code-only)

Status: READY TO IMPLEMENT — dispatched to one implementation writer.
Owner authorization: the one-shot orchestrator packet supplied by the product owner on 2026-12-04 (this file restates it
in full; the child agent receives no other history).

## 1. Objective

Add a lightweight, accessible UI colour theme selector to the MultiRack 2D Stand Map page. Two themes:

| id | label | page | top | panel | panel-2 | panel-3 | text |
|---|---|---|---|---|---|---|---|
| `dark-graphite` (default) | Charcoal | `#0b1523` | derived | `#152438` | derived | `#20354f` | `#e2ecf7` |
| `spruce-forest` | Spruce | `#0a1811` | derived | `#12271c` | derived | `#1b3a2a` | `#e0eee5` |

`dark-graphite` must reproduce the **current** chrome exactly — this table is the already-shipped default, not a change.

Status accents stay **identical in both themes** (status semantics must not shift with chrome):
attention gold, approved blue, removal rose — i.e. the existing `--gold*`, `--approved`, `--blue*`, `--pending`,
`--exec*`, `--danger*`, `--alert*`, `--notice*`, `--crop`, `--reference`, `--draft`, `--dead`, `--stump*` tokens are
**not** redefined per theme. The owner brief quotes reference hexes `#e1c47b`, `#81b4d7`, `#df827a`; these do **not**
exactly equal the shipped token values (`--gold #d9b866`, `--approved #88c5e8`, `--danger-edge #e0a097`). The binding
requirement is "constant across themes", so **do not restyle them**: leave every accent token at its current value and
note the hex discrepancy in your handoff.

Persistence: `localStorage` key `ccf-theme`; fallback `dark-graphite` when unset, unreadable, or an unknown id.
No white/unstyled flash on reload. Both themes must meet WCAG 2.1 AA for body copy (≥ 4.5:1).

## 2. Base, branch, workspace

- Repository: `/home/jer/Development/CCF-HP` (GitHub `jermur788/CCF`), remote `origin`.
- Base commit: `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`).
- Working worktree (yours, clean, already created): `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIColorScheme-20261204`
  (Windows: `\\wsl.localhost\Ubuntu\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-UIColorScheme-20261204`).
- Branch: `feat/multi-2d-ui-color-scheme-v1` (already checked out at the base commit).
- You are the **only** writer in this worktree. Do not touch any other worktree.

## 3. Authorization envelope

Authorized: edit only the paths in §4, run builds/tests, create commits with the required trailer, push
`feat/multi-2d-ui-color-scheme-v1` to `origin`, and write the handoff documents.

Not authorized: merging, rebasing or force-pushing anything; editing any other branch; touching `origin/main`; Unity;
`Assets/`, `Packages/`, `ProjectSettings/`; any Core simulation source; the nine frozen simulation anchors; any file
outside §4. Stop and report instead of expanding scope.

## 4. Writable paths (ONLY these)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js`
- `Tools/MultiRackSitkaP1Lab/tests/theme/**` (new directory)
- `Docs/Handoffs/MultiRack-Simulation-20261204/ui-color-scheme/**` (handoff docs; `routing-ledger.jsonl` here is
  owned by the coordinator — commit it unchanged, never edit or reorder it)

Forbidden: `src/Core/**`, `src/Ui/multi/map/view25d/**`, `src/Ui/multi/tutorial/**`, `Assets/**`, `Packages/**`,
`ProjectSettings/**`, `Docs/Project/**`, `Tools/MultiRackSitkaLab/**`, `src/Ui/wwwroot/**`, `fixtures/**`,
`Tools/MultiRackSitkaP1Lab/src/Core/Phase1/**`, and anything under `build/2d-gate/**`, `MultiRoutes.cs`,
`SitkaP1.Ui.csproj`, `main.js`.

## 5. Hard, already-verified gate constraints (do not fight these)

`Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` (run by the required gate) asserts, at the base commit:

1. `multi.html` must contain **exactly one** `<script>` element, byte-equal to
   `<script type="module" src="multi/main.js"></script>`, and **zero inline scripts**.
2. Every module under `src/Ui/multi/` must be statically imported and **reachable from `main.js`**; each needs a route in
   `MultiRoutes.cs` and an `EmbeddedResource` entry in `SitkaP1.Ui.csproj` (both files are outside your writable set).
3. Modules are LF-only, no BOM, no CR; imports are static, single-line, top-of-file; no dynamic `import()`.
4. Layer order: `store.js` is L0 and imports nothing.

Consequences (settled, not a preference):

- **Do not add `theme.js`.** A new module cannot be routed, embedded, layered or reached without editing forbidden files,
  and the gate would fail.
- **Do not add an inline bootstrap `<script>`** in `multi.html`; the gate fails.
- Theme code therefore lives in **`store.js`** (allowed file, L0, already imported by `main.js`). Keep it import-free.
- Avoid the flash of the wrong theme by applying the stored theme from `store.js` module-evaluation time (module scripts
  run after parse but before user interaction) and by keeping `:root` = `dark-graphite` so an absent/unknown attribute can
  only ever render the default dark chrome — never white. State honestly in the handoff that a first-paint ordering check
  was not renderer-verified.

## 6. Design contract

### CSS (`multi.css`)

- Keep the existing `:root` block's `dark-graphite` values as the default; only add what is needed.
- Add one scoped block `html[data-theme="spruce-forest"] { … }` that overrides **chrome only**: `--page`, `--top`,
  `--panel`, `--panel-2`, `--panel-3`, `--edge`, `--line`, `--text`, `--muted`, `--faint` (and `--exterior-1/2`,
  `--interior` if the map surfaces look inconsistent — your judgement, documented).
- Derive `--top`, `--panel-2`, `--edge`, `--line`, `--muted`, `--faint` so they keep the same perceptual relationships as
  the graphite set (panel-2 between panel and panel-3; edge/line hairline contrast; muted clearly secondary).
- Leave spacing/geometry tokens and every accent token untouched. No broad colour sweep of hard-coded literals.
- Add a small, bounded `.theme-select` rule (e.g. `width: auto; min-width: 0; min-height: 32px; padding: .1rem .35rem;
  font-size: .78rem;`) so the control does not inflate the status pill; keep the existing `:focus-visible` behaviour.

### Markup (`multi.html`)

- Add exactly one compact control inside the existing top-right header area
  (`<div class="map-overlay ov-top-right"><div class="ov-pill ov-status" role="group" aria-label="Woodland status">…`):
  a `<label class="sr-only" for="theme-select">Colour theme</label>` plus
  `<select id="theme-select" class="theme-select">` with the two options `dark-graphite` → "Charcoal" and
  `spruce-forest` → "Spruce". Do not restructure the header, do not add ids beyond `theme-select`, keep the
  `role="group"`/labels intact.

### Behaviour (`store.js`)

Export small named helpers (e.g. `THEME_STORAGE_KEY`, `THEMES`, `readStoredTheme`, `applyTheme`, `saveTheme`,
`initThemeControl`) and run one guarded bootstrap at module evaluation that:

1. reads `localStorage.getItem('ccf-theme')`, validates it against the two ids, falls back to `dark-graphite`;
2. sets `document.documentElement.dataset.theme` to the resolved id (always explicit, so both themes are testable);
3. when `#theme-select` exists, sets its value and wires a `change` handler that applies **and** persists the choice.

Guards are mandatory because `store.js` is imported by plain-node test harnesses with a partial fake DOM
(e.g. `tests/custom-woodland-ui/compact-frame.test.mjs`). Use `typeof document !== 'undefined'`, optional chaining, and
`try/catch` around `localStorage` (private-mode/quota throws must degrade to the default theme, never throw).
Do not re-run the bootstrap on every import in a way that breaks the fake-DOM harness; do not add listeners to
`window`/`document` beyond the single control.

## 7. Verification (minimum necessary — run all of these)

Run from `Tools/MultiRackSitkaP1Lab`. In this environment `dotnet` on PATH is .NET 10 without .NET 8 packs, so use the
pinned SDK explicitly; `node` is available on both sides.

1. `node build/2d-gate/module-graph.mjs` → must print `MODULE-GRAPH PASS` (acyclic, all reachable, 1 script tag).
2. `wsl.exe -e bash -lc 'cd <worktree>/Tools/MultiRackSitkaP1Lab && /home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release'`
   → `0 Warning(s)`, `0 Error(s)`.
3. `node tests/theme/theme.test.mjs` → your new targeted test, plain node, no packages. It must assert at least:
   - stored `spruce-forest` → `documentElement.dataset.theme === 'spruce-forest'` and the select reflects it;
   - a `change` event on the select applies the theme **and** writes `localStorage['ccf-theme']`;
   - unset / unknown / throwing `localStorage` → default `dark-graphite`, no exception;
   - `store.js` importing without `#theme-select` present → no exception;
   - CSS text: both theme blocks exist, the spruce block overrides the chrome tokens, the accent tokens are **not**
     overridden, and computed WCAG contrast for `--text`/`--muted` (and `--faint`) against every chrome background
     ≥ 4.5:1, with the measured ratios printed;
   - `multi.html` still has exactly one script element matching the gate string, and the `#theme-select` control with
     both option values;
   - structural layout guard: `.theme-select` has a bounded width rule and the status pill keeps its wrapping behaviour
     (assert the CSS declarations exist; state clearly that this is **not** a rendered-layout check).
4. `node tests/custom-woodland-ui/compact-frame.test.mjs` → unchanged PASS (regression: a real consumer of `store.js`).

Not in scope: Core/Corridors suites, 2.5D suites, `selftest.sh`, Unity, browser/CDP drivers. Report rendered layout and
first-paint ordering as **NOT TESTED** if you do not run them; never imply a renderer check you did not perform.

## 8. Deliverables

1. Source commit(s) on `feat/multi-2d-ui-color-scheme-v1` with trailer
   `Executed-By: claudeAgent/claude-sonnet-5-5/medium` (one trailer line in the final commit message body).
   Include `routing-ledger.jsonl` byte-unchanged in the commit.
2. `BUILDER-HANDOFF.md` in this folder: objective, base/candidate commits, files changed, design decisions (including
   the accent-hex discrepancy and the store.js placement reason), exact commands run with their real output, measured
   contrast ratios, what was not tested, and any residual risk.
3. `evidence/` in this folder: raw gate/build/test output text files (no secrets, no absolute user-home paths beyond
   the worktree path), and the theme test's printed contrast table.
4. Push the branch: `git push -u origin feat/multi-2d-ui-color-scheme-v1`. Report the pushed HEAD sha.

## 9. Stop conditions

Stop and report `BLOCKED` (do not improvise) if: a gate fails in a way that needs a forbidden file; the base commit or
branch does not match; the worktree is not clean at start; the build needs network or a different SDK; a test would
require a rendered browser; or any requested change would restyle status accents or Core behaviour.

Do **not** merge, do not open or modify PRs, and do not start any sub-agents.
