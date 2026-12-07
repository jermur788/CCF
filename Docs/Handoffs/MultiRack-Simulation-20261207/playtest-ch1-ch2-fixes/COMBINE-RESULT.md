# Combine result — Chapter 1 & 2 playtest fixes

Single-integrator combine, 2026-12-07. Coordinator verification follows the integrator's report.

## Merge

| Ref | SHA |
|---|---|
| Merge commit / new `integration/2d-sim` | `1260a798008998fe7b6309b0f446e905d0850f62` |
| First parent (previous integration tip) | `accd5013a9843360e8aaf92f67d95966102d856b` |
| Second parent (feature, already on origin) | `cdac7380cb328d3460f372c4c03da482cf842a44` |
| Merge tree | `001b0785280769ece0f6eaec515b0d0037d59eb3` |

- Subject: `Combine Chapter 1 & 2 Playtest Fixes (Approved UI Layout, Guidance & Sapling Picking)` — exact.
- `--no-ff` merge; the first parent is the previous integration tip, so the remote ref advanced fast-forward.
- Because `accd5013…` is an ancestor of the feature head, the merge tree is byte-identical to `cdac7380…`:
  `git diff cdac7380… 1260a798… -- Tools/` is empty and the full tree diff is empty. The merge commit adds history, not
  content — the reviewed candidate is exactly what integration now contains.
- Push was `git push origin HEAD:refs/heads/integration/2d-sim` (fast-forward only). No PR, no tag, no force, no rebase.

## Scope

`git diff --name-only accd5013… 1260a798…` — 15 paths, **all inside the approved fence**:

```text
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/BUILDER-RESULT.md
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/TASK-PACKET-BUILDER.md
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/routing-ledger.jsonl
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js
Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs
```

Zero changes to `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, any `*.csproj`, `MultiRoutes.cs`, `specs/**`
or `Docs/Project/**`.

## Gates

The integrator ran the packet matrix on the merge commit; the coordinator re-ran everything on a **fresh detached
checkout of the merge commit** (`1260a798…`), including the new contract suite the integrator left out.

| Gate | Integrator | Coordinator (fresh checkout) |
|---|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 W / 0 E | **0 W / 0 E** |
| module-graph | 39 modules, acyclic, 1 script tag | **39 modules, acyclic, 1 script tag** |
| intro contract | 128/0 | **128/0** |
| chapter2 planting | 52 assertions | **52 assertions** |
| encyclopedia | 29/0 | **29/0** |
| theme | 27 | **27** |
| `tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | not run | **PASS** |
| `git diff --check` | clean | **clean** |
| `.p0ref` SHA-256 | matched | **`9a99f781…` matched** |
| ports `33767/43649/46593` | clear | **clear** |

## Protected refs

| Ref | SHA | Status |
|---|---|---|
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` | unchanged |
| `origin/feat/multi-2d-playtest-ch1-ch2-fixes-v1` | `cdac7380cb328d3460f372c4c03da482cf842a44` | preserved |
| `origin/review/multi-2d-playtest-ch1-ch2-fixes-v1` | `4a603672a761c70385292cde2c077461b7291319` | preserved |

## Worktrees

- Temporary merge worktree `/media/jer/Files/CCF-2d-worktrees/integration-combine-ch1-ch2-20261207` and local branch
  `integration/2d-sim-combine-20261207`: **pruned and verified absent** after the push.
- Coordinator verification checkout `/media/jer/Files/CCF-2d-worktrees/verify-integration-1260a798`: **removed** after the
  gate run.
- Playtest worktree fast-forward: **BLOCKED — owner decision (path absent)**. The packet named
  `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-Recovered-20261205`, which does not exist on this
  machine and was not found anywhere reachable. The owner chose merge-and-push only; no worktree was created or repointed.
- The stale local branch `integration/2d-sim` still checked out in `/media/jer/Files/CCF-Integration-2d-sim` at
  `2b2dc841` was **not** touched. It is an ancestor of the new tip and can be refreshed separately when that worktree is
  used again.

## Not tested

Live browser playthrough: Work Plan layout at panel widths, History drawer + tutorial card geometry, 2D/2.5D sapling
selection against a running server, engine-driven shelter expiry/promotion, approve/execute with the pending list
collapsed, Unity runtime, and dashboard synchronization. Integration is complete at the git level; these remain player-
session checks.

## Next authorized action

Player-session verification on `integration/2d-sim` @ `1260a798…`, then the usual integrator decision about promoting it.
`origin/main` was not touched and no merge to it is authorized here.
