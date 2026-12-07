# R7 independent final copy review

**APPROVED**

Reviewed candidate `454232db37caec71fad4eb4b869f5852c5fc165c` on `feat/multi-2d-playtest-ui-controls-v1` against R6 candidate `61ed200f14ac0c4620dd8d5a2078f37f026ad832` and required base `13d4d5d785333b215d87569abac34c6f8998b677`. The R6 finding is resolved.

The review head is the commit adding this verdict to `review/multi-2d-playtest-ui-controls-v1-r7`. Resolve its full SHA with `git log -1 --format=%H origin/review/multi-2d-playtest-ui-controls-v1-r7 -- Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/REVIEW-VERDICT-R7.md`. The delivery report records the full SHA.

## Shortcut claims

Source paths in the table are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`. The revised row is at `store.js:174`.

| Claim or prior finding | Result | Evidence |
| --- | --- | --- |
| A page-handled press with a matching enabled pad button steps once along the fixed map directions | **PASS** | `main.js:2450` yields for a default-prevented key. At `main.js:2493`, the pan branch yields for arrows handled by `arrowKeyBelongsToFocus`, then calls the matching enabled button's `click()` once per eligible keydown. `PAN_KEYS` at `main.js:2531` maps W/up, A/left, S/down and D/right to west, south, east and north. Each listener at `main.js:3005` issues one cardinal pan command. The 2D and 2.5D renderers apply their existing camera bounds. |
| When the 2.5D view owns the keys, they glide the camera forward, left, back and right | **PASS** | `map/view25d/adapter.js:81` and `:127` map the keys to camera-relative directions. `cameraKeyAllowed` at `:114` checks mount, visibility, canvas focus or pointer-over, modal state, typing and modifier/composition guards. Canvas pointer tracking and focus setup are at `:1210` and `:1255`. The window capture listener at `:1260` and `:1281` prevents default and stops propagation before adding the held key, so the page handler at `main.js:2911` does not also invoke a pad step. The frame loop at `:847` rechecks scope and moves the camera and target together. |
| R6's widget-precedence claim | **RESOLVED** | R7 removes the entire clause. The adapter can still capture arrows before page handling when the pointer is over the canvas and a non-typing widget has focus. The revised row makes no promise about that widget. |

## Delta, base and fence

`git diff --name-only 61ed200f..454232db` returned exactly:

```text
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/HANDOFF-IMPLEMENTATION.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
```

The `store.js` patch is one removed line and one added line. Only the displayed string changes. The row label, tuple, order, other rows and executable logic are identical. The handoff adds one paragraph and a blank line. The delta is text-only.

`git merge-base --is-ancestor 13d4d5d7 454232db` exited 0. A path-scoped diff against the base for `map/view25d/adapter.js` and `map/view25d/geometry.js` exited 0 with no changes. The 19-path base-to-candidate list matches both R6 and the R4 candidate `dbc42dd2`. GitHub advertised the expected feature head and protected main `bdeb6a324acaf4129c10fb0846faac8b64974360`. The live coordination copy was checked from fetched main. The R7 packet defines the review scope.

## Gates

Lab commands ran from `Tools/MultiRackSitkaP1Lab`. Both Node commands used Windows Node v26.13.1 on the review worktree on `Z:`.

| Command or check | Observed result |
| --- | --- |
| `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Exit 1, 0 warnings, 1 error. This review worktree lacked its local `.p0ref/SitkaLab.Core.dll`. |
| Same build with `-p:P0CorePath="$p0_reference"` | Exit 0, build succeeded, 0 warnings, 0 errors. Used the existing pinned reference read-only. |
| `node build/2d-gate/module-graph.mjs` | Exit 0, PASS, 39 reachable modules, acyclic, one module script tag. |
| `node --test tests/theme/theme.test.mjs` | Exit 0, PASS 27 checks. One test file passed. |
| CSP counts for `src/Ui/multi/multi.html` using Python `html.parser.HTMLParser` | Exit 0, one script element, zero inline `style` attributes, zero inline `on*` attributes. |
| `git diff --check 13d4d5d7..454232db` | Exit 0, no output. |
| `sha256sum "$p0_reference"` before and after the build | Both returned `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |

The `p0_reference` path was `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-25D-SitkaCrownSeparation-20261207/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`. The review worktree's local reference stayed absent.

## Non-blocking observations and residual risk

- The page steps once per eligible keydown. Holding a key can generate repeated keydowns, and camera bounds can limit actual displacement. The row describes a press and a step command.
- The existing comment at `store.js:168` summarizes the page fallback without its event guards. The handoff's "no other row or file changed" describes UI source. The handoff itself is the second modified path.
- Rendered copy, viewport fit and physical input remain unverified. Browser, Edge, selftest, Core.Tests, Unity and port operations were outside R7.
- The initial untracked `REVIEW-BRIEF-R7.md` was preserved. This verdict is the only tracked review change.
