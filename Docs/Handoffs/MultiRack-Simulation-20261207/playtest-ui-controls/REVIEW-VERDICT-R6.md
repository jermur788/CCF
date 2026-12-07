# R6 independent final delta review verdict

**NEEDS CHANGES**

Reviewed `61ed200f14ac0c4620dd8d5a2078f37f026ad832` on `feat/multi-2d-playtest-ui-controls-v1` against R5 candidate `ac2f136a3c28b02fa5db074f519ae052a173912c` and required base `13d4d5d785333b215d87569abac34c6f8998b677`. The R5 finding about an unconditional pad step is resolved. The new clause promising that widget arrows always stay with the widget overstates the page's focus guard.

The review head is the commit adding this verdict to `review/multi-2d-playtest-ui-controls-v1-r6`. Resolve its SHA with `git log -1 --format=%H origin/review/multi-2d-playtest-ui-controls-v1-r6 -- Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/REVIEW-VERDICT-R6.md`. The literal SHA is recorded in the delivery report.

## Shortcut claims

Source paths in the table are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

| Claim | Result | Evidence |
| --- | --- | --- |
| Page-handled WASD or arrow key steps the matching enabled pad button once along fixed map directions | **PASS** | `main.js:2450` returns for an already prevented key. `PAN_KEYS` at `main.js:2531` maps up, left, down and right to west, south, east and north. The pan branch at `main.js:2493` calls `button.click()` once per eligible keydown if the button exists and is enabled. The four click listeners at `main.js:3005` each issue one cardinal PAN command. This describes the step command, with the renderer applying its existing pan limits. |
| WASD or arrows glide the camera while the 2.5D view owns them | **PASS** | `map/view25d/adapter.js:114` and `:819` require a mounted, visible canvas with focus or pointer-over, no modal, no typing target and no blocked modifier or composition. The window capture listener at `:1260` and `:1281` prevents default and stops propagation before starting the glide. The frame loop at `:847` moves camera and target in the camera-relative direction and rechecks scope. The page listener at `main.js:2911` therefore cannot also dispatch a pad step for that captured keydown. |
| Arrows in the right-hand panel, menus and other arrow-key controls stay with the widget | **FAIL** | `arrowKeyBelongsToFocus` at `main.js:2540` makes the **page** yield for those targets at `main.js:2495`. The adapter's window capture runs earlier and has no corresponding widget-role guard. Its typing guard at `map/view25d/adapter.js:94` leaves text and native input controls alone, but a button in the right-hand More menu (`multi.html:745`, `:750`) is eligible for capture. Source-derived reproducer: in 2.5D, focus a More menu item, move the pointer over the canvas without clicking, then press or hold ArrowDown. The pointer move sets `pointerOverCanvas` at `adapter.js:1217`. With no modal or typing target, window capture consumes ArrowDown before the menu or page can handle it. |
| Right-drag and stationary right-click | **PASS carried forward** | The row at `store.js:172` and the R5-approved adapter and Crop command paths are byte-identical to R5. Prior evidence is in `REVIEW-VERDICT-R5.md` at `39be2f92`. |
| 1–5 | **PASS carried forward** | The row at `store.js:176`, Crop competitor routing at `main.js:2054` and digit/lens branch at `main.js:2456` are byte-identical to R5. |
| ? | **PASS carried forward** | The row at `store.js:182` and modal open/dismiss paths at `main.js:2344`, `:2386` and `:2400` are byte-identical to R5. |

Required wording fix: make the widget clause conditional on the 2.5D view leaving the arrow key to the page. For example, “When the 2.5D view isn't using the keys, arrow keys in the right-hand panel, menus and other arrow-key controls stay with the focused control.”

## Delta, base and fence

`git diff --name-only ac2f136a..61ed200f` returned exactly:

```text
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/HANDOFF-IMPLEMENTATION.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
```

The `store.js` patch replaces one line and changes just the row description string. The other 12 rows, row label, order, tuple and export shape, adjacent comment, and all other source are byte-identical to R5. The handoff adds one paragraph and a separator. The R6 delta changes displayed text and documentation only.

`git merge-base --is-ancestor 13d4d5d7 61ed200f` exited 0. A path-scoped `git diff --quiet 13d4d5d7 61ed200f` for `map/view25d/adapter.js` and `geometry.js` exited 0. The base-to-candidate diff has the same 19 paths as R5 and the R4 verdict at `41ca2dcd`; both comparisons produced no differences. GitHub reported the expected candidate and protected main `bdeb6a324acaf4129c10fb0846faac8b64974360`. The live coordination copy was read from fetched main. The R6 packet defined review ownership and scope.

## Gates

Lab commands ran from `Tools/MultiRackSitkaP1Lab`. Both Node commands used Windows Node from the review worktree on `Z:`.

| Command or check | Observed result |
| --- | --- |
| `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Exit 1, 0 warnings, 1 error. This review worktree lacked its local `.p0ref/SitkaLab.Core.dll`. |
| Same build with `-p:P0CorePath="$p0_reference"` | Exit 0, build succeeded, 0 warnings and 0 errors. Used the existing pinned reference via the same read-only path as R5. |
| `sha256sum "$p0_reference"` before and after the retry | Both returned `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The local `.p0ref` stayed absent. |
| `node build/2d-gate/module-graph.mjs` | Exit 0, PASS, 39 reachable modules, acyclic, one module script tag. |
| `node --test tests/theme/theme.test.mjs` | Exit 0, PASS 27 checks. One test file passed. |
| CSP attribute counts in `src/Ui/multi/multi.html` using Python `html.parser.HTMLParser` | Exit 0, one script element, zero inline `style` attributes and zero inline `on*` attributes. |
| `git diff --check 13d4d5d7..61ed200f` | Exit 0, no output. |

The full reference path used for `p0_reference` was `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-25D-SitkaCrownSeparation-20261207/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`.

## Non-blocking observations and residual risk

- The pre-existing comment at `store.js:168` still describes the page fallback unconditionally. The handoff addendum's “no other row or file changed” applies to UI source. The handoff itself is the second modified path.
- Rendered copy, viewport fit and browser input remain unverified. The overlap finding follows from source routing and was not exercised in a browser. Browser, Edge, selftest, Core.Tests, Unity and port operations were outside R6.
- The initial untracked `REVIEW-BRIEF-R6.md` was preserved. This verdict is the only tracked review change.
