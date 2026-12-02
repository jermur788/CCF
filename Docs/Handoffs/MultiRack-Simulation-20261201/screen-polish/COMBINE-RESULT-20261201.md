# Multi-2D Screen & Layout Polish — Single-Integrator Combine Result (BLOCKED, NOT PUSHED)

> **Addendum 2026-12-02 — OWNER ACCEPTED AND PROMOTED.** The owner ruled the two cross-feature driver failures below to be
> test-driver assumptions from parallel lanes (not product regressions) and authorised promotion without re-runs. The merge was
> fast-forward pushed unchanged: `origin/integration/2d-sim` = **`e2fcc76812f2f82737c10a3c2844a719eaa9ec64`**
> (`e247a22a..e2fcc768`), `origin/main` untouched at `bdeb6a32`. The canonical integration worktree
> `CCF-Multi-2D-Integration-20261125` was fast-forwarded from `91ea2a66` to `e2fcc768` (clean). The driver-compat notes in §4
> are retained as follow-up backlog only; no test, source or spec text was changed by the promotion.

| Field | Value |
|---|---|
| Task | CCF-2D-SCREENPOLISH-20261201 single-integrator combine (owner GO-AHEAD 2026-12-01) |
| Integrator | deepseek-v4.1-flash (OpenCode / T3 Code, WSL Ubuntu 26.04 on the Desktop Linux filesystem) |
| Role | Integrator only — no source, test or spec text authored |
| Source commit | `f43f2d953c317d3f9f7c77c2d081397590f802d7` (independent delta re-review **APPROVE** at `25ccb0663b71192fa2e097479fc642bfb4842c73`) |
| Integration base | `e247a22a2b5958b71659a865e618cbcdfdb19e53` (`origin/integration/2d-sim`, Tutorial Flow Fix merge) |
| Merge commit (local only) | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (parents `e247a22a`, `f43f2d95`) |
| Context commit | `62e39ec621e38a84030c08b35a171e297056c9ed` |
| Merge worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-ScreenPolish-Merge-20261201` (0 changed paths) |
| Evidence | `/home/jer/Development/CCF-Multi-2D-ScreenPolish-Combine-Evidence-20261201` (mode 700) |
| Result | **BLOCKED — not pushed.** Owner condition was "fast-forward push once green"; the required suite counts are not met |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` — **untouched** |
| `origin/integration/2d-sim` | `e247a22a2b5958b71659a865e618cbcdfdb19e53` — **unchanged** |
| Canonical integration worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-20261125` at `91ea2a66`, 0 changed paths |

## 1. What was done

1. Live readback: `git ls-remote origin` confirmed main `bdeb6a32`, integration `e247a22a`, feature `f43f2d95`, review `25ccb066` — exactly the owner's SHAs.
2. Diff fence: `91ea2a66..f43f2d95` = 10 files, all inside `src/Ui/multi/**` (UI), `tests/screen-polish-ui/**` and `Docs/Handoffs/.../screen-polish/**`; **0** changes under `Assets/`, `Packages/`, `ProjectSettings/`, `src/Core/`, `src/Ui/wwwroot/`. Zero textual overlap with the Tutorial Flow Fix files (`tutorial/**`, `tests/tutorial-flow-fix/**`).
3. Created a detached merge worktree at `e247a22a`, seeded the frozen `.p0ref` from the authorised pinned copy (4-way SHA-256 match `9a99f781…1934b3`), and merged by SHA with `--no-ff`:
   `Merge feat/multi-2d-screen-polish-blankstart-20261201-v1 (f43f2d95) into integration/2d-sim …`
   Zero conflicts. 10 files changed, 1263 insertions, 17 deletions. Worktree clean.
4. Post-integration gates (below). No source, test, spec, asset, package or project-settings edit was made.

## 2. Gate matrix (exact counts)

| # | Gate | Command | Result |
|---|---|---|---|
| 1 | UI build Debug | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` (SDK 8.0.134; `global.json` 8.0.133 + latestPatch) | **PASS — 0 warnings, 0 errors** |
| 1b | UI build Release | `-c Release` | **PASS — 0 warnings, 0 errors** |
| 2 | Module graph | `node build/2d-gate/module-graph.mjs` | **PASS — 26 modules, acyclic, all reachable, 1 module script tag** |
| 3 | File boundary | `git diff --name-only e247a22a HEAD` | **10 files, 0 forbidden** |
| 4 | Fullscreen layout (unmodified driver) | `drive-fullscreen-layout.mjs` at 1920×1080 + 1280×720, WSL server + Windows node + Windows Edge, with the documented single `woodland/new` pre-seed | **17/17 PASS, 0 FAIL** |
| 5 | Tutorial Flow Fix — `single` + `multi` | `drive-tutorial-flow.mjs` both viewports | **63/63 PASS, 0 FAIL** (3-page intro choice → starter, 4–6 Crop Tree release, single and two-batch advance, zero console/CSP/404 errors) |
| 6 | Tutorial Flow Fix — `intro` | same driver, intro mode | **28/30** — 2 FAIL, see §3.2 |
| 7 | Screen & Layout Polish | `drive-screen-polish.mjs` at 1920×1080 + 1280×720, `main` + `learn` flows | **2/10 PASS** (G1 only) — see §3.1 |

Environment note (disclosed): this integrator runs on WSL with no native Linux Chromium (the implementer and reviewer ran native Chromium 156). Browser suites therefore ran as WSL server + Windows node 26.13.1 + Windows Edge 158.0.4370.45, the same pattern the previous fullscreen combine used on this host. The tutorial driver's committed harness was copied outside the repo with a **WSL server process-launch adapter only** (launch/stop through `wsl.exe`, real SIGINT to the real server PID, real exit code and stderr checked); every assertion and every driver call is unchanged. No repository test file was modified.

## 3. Findings — why this is not green

Both failures are caused by the already-merged, already-approved Tutorial Flow Fix (and the new blank-start chrome), which the Screen Polish drivers were written before. The **product path itself works**.

### 3.1 Screen-polish suite: 2/10 (G1 only)

- **G1 Blank start — PASS 2/2.** First paint, settle (204/184 frames) and reload show `crowns=0 rackParts=0 metrics=0`, no tree mutations, exact quiet prompt, New/Saves/Learn usable.
- **G2 Always-visible tutorial — FATAL 0/2.** `cannot click [data-tutorial-opening="guided"] (not rendered)`. On the combined tree the opening dialog is the merged **three-page introduction**: page 1 renders `#tutorial-intro-next` ("Next"), and the `guided` / `explore` / `none` choices only exist on page 3. Direct CDP probe: page 1 → Next → page 2 → Next → page 3 → `guided` works, and yields `crowns=288`, dialog closed, `step=observe`, dock visible, stand-metrics chip visible.
- **G3 — not reached** (main flow aborts inside G2).
- **G5 Learn folds away — FAIL 0/2.** `#inspector-toggle covered at its centre`. On blank start, clicking Learn now **reopens the three-page introduction dialog** (the merged "revisitable from Learn" behaviour); the modal covers the toggle and the lesson list. Probe: `introOpen=true` immediately after `#learn-open`, top element at the toggle is `dialog#tutorial-opening`.
- **G4 Learn → Lesson 1 — FATAL 0/2.** `cannot click [data-tutorial-start="01-reading-releasing"] (covered at its centre)` — same reopened introduction dialog.

### 3.2 Tutorial-flow `intro` mode: 28/30

- Pages 1/2/3, Back, "no lesson before page 3", rack terminology, viewport fit, Escape-without-choice and the two clean-SIGINT server stops all **PASS** at both viewports.
- **FAIL (both viewports):** `Timeout waiting for [data-pane-button="learn"] visible and usable`. After Escape on blank start the driver clicks the inspector's Learn **tab**, which the reviewed screen-polish blank-start rules intentionally hide (only New / Saves / Learn remain top-left). The top-bar `#learn-open` is the surviving control and does open the introduction; `single`/`multi` modes (which use the tab only after a woodland exists) pass 63/63.

### 3.3 Not a product regression

- The merge itself is textually disjoint from `tutorial/**` and `tests/tutorial-flow-fix/**`; the tutorial flow's own suite passes 63/63 for the full Crop Tree path.
- The screen-polish product path (blank start → 3-page intro → guided starter → dock → Crop Tree) was independently driven and works.
- Every page error channel was empty in the passing runs (`*-events.json` = `[]`).

## 4. Decision and next step (owner)

The combine is **PREPARED but NOT AUTHORISED to integrate** under the owner's "push once green" condition. Two bounded, test-only compatibility repairs are required, and they touch reviewed measurement code, so they sit behind **G3 (measurement integrity)** and the respective feature owners:

1. `tests/screen-polish-ui/drive-screen-polish.mjs`
   - Before choosing, page through the introduction when `#tutorial-intro-next` is present (Next ×2, then `[data-tutorial-opening="guided"]`).
   - In G5, close the introduction that `Learn` reopens before testing `#inspector-toggle` (and open the lesson list afterwards).
   - Assertions themselves unchanged.
2. `tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
   - In intro mode on blank start, use the top-bar `#learn-open` instead of `[data-pane-button="learn"]` (or accept either control).
   - Assertions unchanged.

No Core, save, determinism, Reference Future, asset, package or project-settings change is implied. The merge commit `e2fcc768` can be pushed fast-forward unchanged once such a test-only repair lands on the candidate and the suites are re-run — or the owner may re-scope the minimum check and accept the documented behaviour.

## 5. Playtest now (combined tree, local only, not pushed)

```bash
cd /home/jer/Development/CCF-HP-Worktrees/CCF-ScreenPolish-Merge-20261201/Tools/MultiRackSitkaP1Lab && ~/.dotnet/dotnet src/Ui/bin/Debug/net8.0/sitkap1-ui.dll fixtures/derived
```

Open the printed `http://127.0.0.1:<port>/s/<capability>/multi` address. Expected: blank canvas with the quiet prompt; the three-page introduction on first open; "Guide me…" on page 3 creates the 2-rack starter with the dock pinned above the inspector.

## 6. Evidence index

- `routing-ledger.jsonl` — decision, readiness, write-ahead and blocked outcome
- `build-ui-debug.log`, `build-ui-release.log`, `dotnet-version.txt`, `module-graph.log`, `changed-files.txt`
- `fullscreen-layout/run.log`, `fullscreen-layout-summary.json`, 4 screenshots (`17/17`)
- `tutorial-flow/console-intro.log` (28/30), `console-single multi.log` (63/63), `drive-tutorial-flow.log`, `*-events.json`, screenshots
- `screen-polish/run.log`, `screen-polish-summary-*.json`, `blank-start-*.png` (2/10)

## 7. Verdict

**INTEGRATION DECISION: BLOCKED (NEEDS CHANGES) — G4 not satisfied.**
Merged locally at `e2fcc768`; not pushed; `origin/main` and `origin/integration/2d-sim` untouched; canonical integration worktree unchanged.
