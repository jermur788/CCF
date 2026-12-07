# R5 independent delta review verdict

**NEEDS CHANGES**

Reviewed candidate `ac2f136a3c28b02fa5db074f519ae052a173912c` on `feat/multi-2d-playtest-ui-controls-v1`, against R4 candidate `dbc42dd296e984db939928b0ad43cd58804ef694` and required base `13d4d5d785333b215d87569abac34c6f8998b677`. R5 resolves three of the four R4 copy findings. The WASD/arrows row still describes the pad step as unconditional.

Review head is the docs-only commit adding this file on `review/multi-2d-playtest-ui-controls-v1-r5`. Its literal SHA is recorded in the delivery message and can be resolved with `git log -1 --format=%H origin/review/multi-2d-playtest-ui-controls-v1-r5 -- Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/REVIEW-VERDICT-R5.md`.

## Shortcut claims

Source paths in this table are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

| Claim | Result | Source evidence |
| --- | --- | --- |
| WASD / arrows | **FAIL** | `store.js:174` says "Each press steps the on-screen pad once" and then describes 2.5D glide. The glide is correctly scoped by `map/view25d/adapter.js:114` and `:819` to the mounted, visible canvas with focus or hover and the modal, typing and modifier guards. Window capture takes the key and cancels default and propagation before starting the glide (`:1260`, `:1281`). The page is a separate path (`main.js:2911`, `:2450`). It can click one enabled pad button per eligible keydown (`:2493`, `:2531`, `:3005`). A focused widget can retain arrows (`:2495`, `:2540`) and a disabled pad cannot move the map (`:2498`, `panels/work-plan.js:1116`). Make the pad step explicitly conditional on the glide being inactive, the map handling the key and the corresponding pad button being enabled. The adjacent comment at `store.js:168` has the same unconditional fallback. |
| Right-drag and stationary right-click | **PASS** | `store.js:172` describes right-drag orbit and the selected tree's Crop toggle. The adapter maps right-drag to orbit and dispatches a short right press against the selected adult tree in Select Tree mode (`map/view25d/adapter.js:28`, `:37`, `:797`, `:1297`). The page checks eligibility and calls the usual Crop action (`main.js:1976`, `:2020`, `:2032`). `commands.js:227` chooses mark or unmark from the existing Crop designation. |
| 1-5 | **PASS** | `store.js:176` ties competitor mode to a selected Crop Tree and a populated, loaded report. `main.js:2054` checks the current tree mode, selection, Crop designation and report identity, then supplies `topFive` or an empty array. A nonempty list consumes the digit even when the requested rank is absent (`:2456`). Otherwise the digit takes the lens branch (`:2468`). |
| ? | **PASS** | `store.js:182` describes opening by `?` and dismissal by Esc or Close. `main.js:2386` opens the guide through `:2344` and `commands.js:877` calls `showModal()`. `main.js:2554` rejects `?` with an open dialog. `main.js:2400` leaves Esc to native dismissal. `multi.html:1593`, `:1603` and `main.js:2776` supply the modal and explicit Close action. |

## Base, fence and carry-forward checks

`git diff --name-only dbc42dd2..HEAD` at the candidate returned exactly:

```text
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/HANDOFF-IMPLEMENTATION.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
```

The `store.js` patch changes four description strings and the adjacent comment. All 13 row labels and their order, two-item tuples, frozen array, export shape and code outside the list and comment match R4. Only the displayed copy changes in the UI. The nine other row descriptions are identical. The middle-click row is correctly absent, since the base has no middle-button camera action and the press tracker rejects that button (`map/view25d/adapter.js:28`, `:37`, `:49`, `:795`).

`git merge-base --is-ancestor 13d4d5d7 HEAD` exited 0. Both `git diff --quiet 13d4d5d7 HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` and the same command for `geometry.js` exited 0. The base-to-candidate path list matches the 19 paths recorded by R4. This preserves the R4 fence and the source evidence for R1, R3, R4, R5, R6, and the absence of double pan. I checked the relevant routing directly for R5. The R4 verdict is at `41ca2dcd98f9277f3666b193e26d8391a72d10b2`.

`git fetch --no-tags origin refs/heads/main` and `git show FETCH_HEAD:Docs/Project/coordination/active-tasks.md` read the live coordination file at protected main `bdeb6a324acaf4129c10fb0846faac8b64974360`. The branch-specific handoff supplied R5 scope. `git ls-remote origin refs/heads/feat/multi-2d-playtest-ui-controls-v1` confirmed the candidate.

## Gates

Lab commands ran from `Tools/MultiRackSitkaP1Lab`. Both Node gates ran with Windows Node after `Set-Location 'Z:\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-PlaytestUI-Controls-Review-R5-20261207\Tools\MultiRackSitkaP1Lab'`. WSL had no `node` executable on PATH.

| Command | Observed result |
| --- | --- |
| `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Exit 1, 0 warnings, 1 error. This review worktree lacked `.p0ref/SitkaLab.Core.dll`. |
| `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath="$p0_reference"` | Exit 0, build succeeded, 0 warnings and 0 errors. Used the same prebuilt reference as R4. The project verified the pinned hash. |
| `sha256sum "$p0_reference"` before and after the retry | Both returned `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The local reference directory stayed absent. |
| `node build/2d-gate/module-graph.mjs` | Exit 0, MODULE-GRAPH PASS, 39 reachable modules, acyclic, one module script tag. |
| `node --test tests/theme/theme.test.mjs` | Exit 0, PASS 27 checks. One test file passed. |
| `git diff --check 13d4d5d7..HEAD` | Exit 0, no output. |
| Static HTML parser command below | Exit 0, `scripts=1, inline_style=0, inline_handlers=0`. |

```bash
p0_reference=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-25D-SitkaCrownSeparation-20261207/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
```

CSP command from `Tools/MultiRackSitkaP1Lab/src/Ui/multi`:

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

- The lens fallback respects chapter restrictions (`main.js:1713`, `:2470`). A digit for a hidden lens announces the restriction. Crop toggling likewise retains the existing command eligibility checks.
- Historical page comments still refer to middle-click queueing (`main.js:2018`, `:2474`). The live adapter omits that gesture.
- Review scope was static inspection and the listed gates. Rendered copy, real browser input and viewport fit remain unverified. Browser matrices, Edge, selftest, Core.Tests, Unity and the protected ports were outside this review.
- The initial untracked `REVIEW-BRIEF-R5.md` was preserved. The verdict is the only review change to tracked files.
