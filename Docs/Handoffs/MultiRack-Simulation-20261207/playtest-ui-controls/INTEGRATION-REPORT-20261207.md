# Integration Report — Playtest Fixes Lane 2 (Screen Controls, Undo Fell, Work Plan, Growth & Response)

**Status: INTEGRATED on `integration/2d-sim` (merge commit), fast gates PASS, NOT MERGED to `main`, NOT OWNER-PLAYTESTED.**

## Exact revisions

- Repository: `https://github.com/jermur788/CCF`
- Integration base (`origin/integration/2d-sim`): `215fe6400d42f4e13b96e33c1a60df2cf33620e8` (post-Lane 3 combine)
- Feature merged: `3cce2be3af63486ddeca85d75a635cd1663bc0b9` (`feat/multi-2d-playtest-ui-controls-v1`; reviewed code head `454232db37caec71fad4eb4b869f5852c5fc165c`)
- **Merge commit:** `6d77abf5004a4c2bfaa4a76094c6e6958b1f5df3`
- Merge parents, in order:
  1. `215fe6400d42f4e13b96e33c1a60df2cf33620e8`
  2. `3cce2be3af63486ddeca85d75a635cd1663bc0b9`
- Merge subject: `Combine Screen Controls, Undo Fell, Work Plan & Growth/Response (Approved Playtest Fixes Lane 2)`
- Protected `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360` — confirmed unchanged after push.
- No PR, no tag, no force-push. Feature and review branches preserved on origin.

## Scope and conflict resolution

The combine packet's original scope list omitted four files that the exact feature SHA contains. The owner explicitly authorized the full exact-SHA merge including `api.js`, `commands.js`, `map/renderer-svg.js` and `tutorial/lessons/01-reading-releasing.js`.

The only conflict was `tutorial/lessons/01-reading-releasing.js`. Lane 3 had already replaced the old `compare1` step with a `growthResponse` step pointing at History (`focusId: 'history-open'`), which satisfies the Lane 2 Step 11 intent. The integrator resolved the conflict with `git checkout --ours`; the merged file is byte-identical to the integration first parent, contains `id: 'growthResponse'` and `focusId: 'history-open'`, and contains no conflict markers, `compare1` or `learn-then-now`. No new tutorial text entered the integration line.

## Merged change scope (first-parent diff, 19 paths)

Docs: `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/{CLOSEOUT-HANDOFF.md, FINAL-CLOSEOUT-HANDOFF.md, HANDOFF-IMPLEMENTATION.md, TASK-PACKET-BUILDER.md, routing-ledger.jsonl}`.

UI: `api.js`, `commands.js`, `dialogs/saves.js`, `dialogs/woodland.js`, `main.js`, `map/renderer-svg.js`, `modes/interactive.js`, `multi.css`, `multi.html`, `panels/fell-draft.js`, `panels/inspector.js`, `panels/time-history.js`, `panels/work-plan.js`, `store.js`.

No `src/Core/**`, no `map/view25d/**` edit, no `encyclopedia/**`, no additional `tutorial/**` change, no `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or `.p0ref` change.

## Gates (integrator and independent coordinator run at `6d77abf5`)

| Gate | Result |
|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, 0 warnings, 0 errors (SDK 8.0.133/134) |
| `node build/2d-gate/module-graph.mjs` | PASS, 39 modules, acyclic, 1 script tag |
| `node --test tests/theme/theme.test.mjs` | PASS, 27 checks |
| `node tests/intro-three-page/check-intro-contract.mjs` | PASS, 128 checks, 0 failed |
| `node tests/tutorial-planting/chapter2.test.mjs` | PASS, 45 assertions |
| `node tests/encyclopedia/encyclopedia.test.mjs` | PASS, 29 checks, 0 failed |
| `git diff --check 215fe640..HEAD` | clean |
| Static `multi.html` CSP | 1 `<script>`, 0 inline `style=`, 0 inline `on*=` |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after |

Node commands used Windows Node 26.13.1 via the `Z:` mapping because no real Linux Node is installed (the WSL `node` is a symlink to `node.exe` and cannot read the UNC path). This is an environment deviation, not a product failure.

## Playtest worktree

`/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-Recovered-20261205` was clean at `215fe640` on `recovery/integration-2d-sim-20261205`; it was fast-forwarded to the integration tip and remains clean. The temporary merge worktree was removed and pruned. TCP ports `33767`, `43649`, `46593` were clear on Windows and WSL.

## Not verified / residual risks

1. **No browser, rendered or live-input verification**, and **no owner playtest** — the gate that actually closes player acceptance.
2. Older suites that still assume the Learn comparison or middle-click quick-mark may disagree; they were not run.
3. The playtest worktree branch `recovery/integration-2d-sim-20261205` has no upstream; it is a local fast-forward only.
4. Dashboard synchronization remains a Manager action.

## Next action

Owner playtest of the integrated `/multi` at the integration tip. No merge to `main` is authorized by this report, and no tag or PR was created.
