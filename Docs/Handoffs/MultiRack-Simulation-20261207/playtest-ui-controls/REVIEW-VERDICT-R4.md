# R4 independent review verdict

**NEEDS CHANGES**

Candidate `dbc42dd296e984db939928b0ad43cd58804ef694` on `feat/multi-2d-playtest-ui-controls-v1`. Required base `13d4d5d785333b215d87569abac34c6f8998b677`. The base correction and change fence pass. The R2 input handlers pass source review, but the shortcut card still contains inaccurate claims.

Review head is the docs-only commit adding this file on `review/multi-2d-playtest-ui-controls-v1-r4`. Resolve its SHA with `git log -1 --format=%H origin/review/multi-2d-playtest-ui-controls-v1-r4 -- Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/REVIEW-VERDICT-R4.md`. A Git commit cannot contain its own literal SHA. The delivery message records the literal SHA after commit creation.

## Base, fence and camera

Commands ran from the review worktree unless noted.

| Command | Observed result |
| --- | --- |
| `git rev-parse HEAD` | `dbc42dd296e984db939928b0ad43cd58804ef694` at review start |
| `git merge-base --is-ancestor 13d4d5d7 HEAD` | Exit 0 |
| `git rev-list --parents -n 1 281b48a4` | Merge `281b48a4782dd4bda9fef9c12718ff8f62765457`, parents `b4ec9113975f2156b1452f6265590049d55d9b3a` and `13d4d5d785333b215d87569abac34c6f8998b677` in order |
| `git diff --quiet 13d4d5d7 HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | Exit 0 |
| `git diff --quiet 13d4d5d7 HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` | Exit 0 |
| `git diff --name-status edc57d92..HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi` | Only `map/view25d/adapter.js`, `map/view25d/geometry.js` and `store.js` differ from R3. The first two match the required base. |
| `git diff 281b48a4..HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | Only shortcut copy and its associated comment changed after the combine. |
| `git ls-remote origin refs/heads/main refs/heads/feat/multi-2d-playtest-ui-controls-v1` | Protected main at `bdeb6a324acaf4129c10fb0846faac8b64974360`, feature at candidate SHA. |
| `git fetch --no-tags origin refs/heads/main` followed by `git show FETCH_HEAD:Docs/Project/coordination/active-tasks.md` | Read live main at the protected SHA. Review scope and fence follow the R4 brief and packet. |

`git diff --name-only 13d4d5d7..HEAD` returned these 19 paths. All fit the packet fence, the four owner extensions or the lane handoff directory. The diff excludes Core, the entire view25d subtree, encyclopedia, other tutorials, Assets, Packages, ProjectSettings, Docs/Project and .p0ref.

```text
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/CLOSEOUT-HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/HANDOFF-IMPLEMENTATION.md
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/TASK-PACKET-BUILDER.md
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/routing-ledger.jsonl
Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/saves.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
```

**Double-pan PASS by source inspection.** Paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`. The 2.5D adapter takes WASD/arrows at window capture and calls `preventDefault()` and `stopPropagation()` before starting the glide (`map/view25d/adapter.js:1260`, `:1281`). The page handler listens on `document.documentElement` and returns on `defaultPrevented` before the pan branch (`main.js:2911`, `:2450`, `:2493`). When the adapter declines a key, the page can handle it once. N/E are absent from the capture key set (`adapter.js:81`). They click the enabled N/E pad buttons (`main.js:2493`, `:2536`), whose handlers send `MAP_CAMERA_COMMANDS.PAN` to the active renderer (`main.js:3005`). The base adapter handles the command by moving the target and camera together along the ground axes (`adapter.js:987`). A single keydown cannot drive both paths.

## Requirement results

Results are from candidate source inspection. Browser interactions and rendered acceptance at 1280 × 720 and 1920 × 1080 were outside R4, including viewport clipping, actual scroll/focus behavior and the end-to-end effects of server commands.

| Requirement | Result | Evidence |
| --- | --- | --- |
| R1 — N/S/E/W pan pad | PASS | `multi.html:727` has the four buttons with rotated 2D labels. `multi.css:1720` and `:1739` show the pad in the zoom stack with standard and compact sizing. `main.js:3005` sends the four directions to the active renderer. 2D honors the fit view and bounds (`map/renderer-svg.js:2156`, `:2254`). 2.5D implements PAN (`map/view25d/adapter.js:987`). `panels/work-plan.js:1112` applies camera disabled flags. |
| R2 — 1–5, Space and help card | FAIL | Digit routing, including numpad by `event.key`, checks for the selected Crop Tree's report and falls back to available lenses when no competitors exist (`main.js:2054`, `:2450`). Space guards typing, dialogs, busy/locked/batch/queue states and requires a ticked competitor before canceling defaults and calling the Add path (`main.js:2244`, `:2476`, `commands.js:695`). The held-key and keyup handling suppresses a duplicate queue or native activation after a queueing press (`main.js:2477`, `:2545`, `:2912`). The help failures are detailed below. |
| R3 — Undo Fell and explain Crop conflict | PASS | The undo control sits beside the tree actions (`multi.html:895`, `:902`), appears on PendingFell (`panels/inspector.js:225`) and calls `removePending` (`main.js:2947`, `commands.js:723`). The conflict offers a plain-English action, waits for successful removal before marking Crop and names the completed removal if crop marking is refused (`main.js:1976`, `:1994`). Refusal codes are data attributes in the reviewed alert path (`api.js:1339`). |
| R4 — Basal-area metric | PASS | The Work Plan uses the same reduction helper as Chapter 1 (`panels/work-plan.js:158`, `store.js:787`, `tutorial/checks.js:342`). One decimal displays 14.7 as 14.7 and the guard prevents rounding a sub-15 result up to 15.0 (`panels/work-plan.js:169`). The full-width metric wraps with tabular numbers (`panels/work-plan.js:301`, `:313`, `multi.css:2353`). |
| R5 — Growth & Response | PASS | More → Results opens `pane-history` (`multi.html:753`). The section has one h2 and the tour hook beside the existing year results, and Learn keeps its lesson list (`multi.html:1164`, `:1174`, `:1207`). The runner still fills `learn-then-now` and Step 11 targets it in History (`tutorial/runner.js:503`, `tutorial/lessons/01-reading-releasing.js:170`). |
| R6 — Scenario 1 oak and beech | PASS | `main.js:1490` matches the tutorial starter recipe and `:1513` sets the flag before rendering Plant (`:1434`, `:1444`). `multi.html:807` defines the options and note. `modes/interactive.js:259` hides and disables pine, birch and alder for the starter, falls back to oak for a disallowed selection, and retains the prior ecology checks for other woodlands. |

## R2 help card corrections

- **WASD/arrows** (`store.js:172`) says the keys glide the camera in 2.5D. That applies with canvas focus or hover and the adapter's input guards. An unfocused canvas with the pointer outside it leaves the key to the page, where allowed keys use discrete pad steps along fixed map axes (`map/view25d/adapter.js:114`, `:819`, `:1260`, `main.js:2493`). Qualify the glide by its scope.
- **Right-drag** accurately describes the ordinary orbit. The same row says a stationary right click “marks” the selected tree. For an existing Crop Tree, the stationary click unmarks it (`store.js:170`, `map/view25d/adapter.js:28`, `:797`, `main.js:2032`, `commands.js:227`). Describe the action as toggling the Crop mark on the selected tree.
- **1–5** (`store.js:174`) implies that selecting a Crop Tree always puts the keys into competitor mode. The keys switch available lenses when the selected Crop Tree has no reported competitors, including when its report has yet to load (`main.js:2054`, `:2456`). Describe the fallback based on whether competitors are listed.
- **?** says “Open or close” (`store.js:180`). Once the guide is open, `isShortcutsKey` rejects the key because the guide is itself an open modal (`main.js:2344`, `:2386`, `:2554`, `commands.js:877`). Describe `?` as the opener and Esc or Close as the dismissal controls.

Unmodified left-drag pans the zoomed 2D map or the 2.5D ground plane, right-drag orbits the 2.5D camera, and the wheel zooms the 2.5D view when idle (`map/renderer-svg.js:1998`, `map/view25d/adapter.js:37`, `:1100`, `:1245`). N/E and Spacebar describe the intended pan and queue actions. The prior middle-click row was correctly removed because the base adapter ignores middle-button quick marks (`map/view25d/adapter.js:37`, `:795`).

## Gates

Lab commands ran from `Tools/MultiRackSitkaP1Lab`. PowerShell ran Windows Node from the mapped drive.

| Command | Observed result |
| --- | --- |
| `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Initial exit 1, 0 warnings and 1 error. The fresh R4 lane has no `.p0ref` directory. |
| `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath="$p0_reference"` | Exit 0, build succeeded with 0 warnings and 0 errors. The project's mandatory reference hash check passed with the read-only path below. |
| `sha256sum "$p0_reference"` before and after the build retry | Both returned `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |
| `node build/2d-gate/module-graph.mjs` | Exit 0, MODULE-GRAPH PASS, 39 reachable modules, acyclic, one module script tag. |
| `Set-Location 'Z:\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-PlaytestUI-Controls-Review-R4-20261207\Tools\MultiRackSitkaP1Lab'` then `node --test tests/theme/theme.test.mjs` | Windows Node exited 0, PASS 27 checks. |
| `git diff --check 13d4d5d7..HEAD` | Exit 0, no output. |

Reference variable used for the retry and hash commands:

```bash
p0_reference=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-25D-SitkaCrownSeparation-20261207/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
```

Static CSP check ran from `Tools/MultiRackSitkaP1Lab/src/Ui/multi` and exited 0 with `scripts=1, inline_style=0, inline_handlers=0`.

```bash
python3 - <<'PY'
from html.parser import HTMLParser
from pathlib import Path
class Audit(HTMLParser):
    scripts = inline_style = inline_handlers = 0
    def handle_starttag(self, tag, attrs):
        self.scripts += tag == 'script'
        self.inline_style += sum(name == 'style' for name, _ in attrs)
        self.inline_handlers += sum(name.startswith('on') for name, _ in attrs)
a = Audit()
a.feed(Path('multi.html').read_text(encoding='utf-8'))
print(f'scripts={a.scripts}, inline_style={a.inline_style}, inline_handlers={a.inline_handlers}')
assert (a.scripts, a.inline_style, a.inline_handlers) == (1, 0, 0)
PY
```

## Non-blocking observations

- The lane's earlier closeout still describes the reversed pre-combine mouse mapping. It is historical evidence from R3. Some code comments still refer to the former global W shortcut or middle-click queueing.
- The fresh review lane's only initial untracked file was `REVIEW-BRIEF-R4.md`. It was preserved. The reference DLL was read from the packet's named donor path and the local `.p0ref` remained absent.
- Review scope excluded browser matrices, Edge, selftest, Core.Tests, Unity and the protected ports. Dashboard synchronization remains with coordination and was unverified in R4.
