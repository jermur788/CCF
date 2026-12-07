# Repair result: 2.5D navigation keyboard scope (B1, B2)

| Item | Value |
|---|---|
| Task | `MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207` |
| Repair packet | `/media/jer/Files/CCF/Orchestration/Multi-2D-Playtest-25dNavRegen-20261207/REPAIR-PACKET.md` |
| Review addressed | `review/multi-2d-playtest-25d-nav-regen-v1` at `8591e82772fb931ac916be01d8e9fb3f960115bb` (NEEDS CHANGES, B1 + B2) |
| Repaired from | `40c7e5df76ae2e18be143113a8ce995706d99a8d` (feature remote tip) |
| Repair commit (code + tests) | `39ee44c561b9bfba1bf1724d16f4f3a2f3a1ae16` |
| Builder | Claude Opus 5.5 (the original builder, so this needs a non-author review) |

Paths are relative to `Tools/MultiRackSitkaP1Lab`. Line numbers refer to the repair commit. The earlier `BUILDER-RESULT.md` is unchanged.

## Findings addressed

### B1: held keys kept panning outside the input scope (Medium), FIXED

- `src/Ui/multi/map/view25d/adapter.js:819` adds `keyScopeContext(event)`, one scope context at renderer scope. It replaces the mount-local `keyContext`. Keydown (`:1263`) and every glide frame (`:849`) now pass it to the same `cameraKeyAllowed` (`:114`). The live rule is mounted + visible (connected, laid out, host not `hidden`) + (canvas focused or pointer over) + no modal + not typing. A glide frame passes no event, so typing is checked on the current `document.activeElement`.
- When a frame fails the rule, `stopKeyPan()` cancels the frame and clears `heldPanKeys`. Nothing moves, no further frame is queued, and `onKeyUp` finds no held key, so the eventual keyup is not consumed.
- `pointerleave` (`:1237`) calls `stopKeyPan()` immediately when the canvas is not focused. With a focused canvas, the glide continues.
- The existing modal-mid-glide stop still holds through the shared rule (B24 still passes). The rest of the camera behaviour is unchanged.

### B2: arrow focus exclusion exceeded the packet (Medium), FIXED

- Removed the `neutralFocus` arrow-only refusal and its comment from `cameraKeyAllowed`. Also removed the `neutralFocus` field from the key context. Arrows and WASD now follow the one rule above, plus the existing Ctrl/Meta/Alt/`isComposing` refusal.
- Keydown and continued movement are consistent. An ArrowUp acquired with the pointer over the canvas keeps gliding after focus moves to a button, because the button is neither a typing target nor out of scope.

## Test changes (`tests/view25d-slice/test-camera-controls.mjs`)

| Assertion | Line | What it proves |
|---|---|---|
| A08 (updated) | `:79` | `neutralFocus` removed from the base context and the arrow-yield expectations deleted; adds an `isComposing` refusal. |
| A08b (new) | `:88` | An arrow with the pointer over the canvas and a focused button is **allowed**, and so is W. The arrow is refused out of scope, while typing, with a modal open or when not visible. No `neutralFocus` remains in adapter source. |
| B30 (new) | `:412` | W held with body focus and the pointer over the canvas, then pointer leave. Held keys are cleared at once, the next frame moves nothing and queues nothing, and the keyup reaches the page. |
| B31 (new) | `:415` | W held, then the mounted host is hidden. The next frame moves nothing, held keys are cleared and the keyup is not consumed. |
| B32 (new) | `:418` | ArrowUp held, then the canvas has no client rects (`display: none` ancestor). The glide stops and the keyup is not consumed. |
| B33 (new) | `:423` | Focused canvas: pointer leave keeps the glide (target `[30,0,-30]` to `[29.2,0,-31.99]`) and its keyup is consumed. |
| B34 (new) | `:427` | ArrowUp acquired over the canvas keeps gliding when focus moves to a button, using the same rule as keydown. |
| B35 (new) | `:438` | With a focused button and the pointer over the canvas, ArrowDown pans. After pointer leave it passes to the page. |

**Regression proof against pre-repair code.** The new tests were run against the `40c7e5df` adapter, with the repaired adapter restored afterwards:

- Full file: exit 1 at A08b. Log: `pre-repair-adapter-new-tests.log`.
- Temporary copy with A08b disabled: exit 1 at B30. Log: `pre-repair-adapter-B1-tests.log`.
- The temporary copy was removed. Nothing from it was committed.

## Gates

Commands were run from `Tools/MultiRackSitkaP1Lab` on the repair commit's tree. Node version is in `node-version.log`. Logs are under `/media/jer/Files/CCF/Verification/playtest-25d-nav-regen-20261207/repair/`.

| # | Command | Result | Log |
|---|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**, 0 warnings, 0 errors | `build.log` |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**, 39 modules, acyclic | `module-graph.log` |
| 3 | `node tests/view25d-slice/test-realistic-trees.mjs` | **PASS**, 23 | `realistic-trees.log` |
| 4 | `node tests/view25d-slice/test-scots-pine-assets.mjs` | **PASS**, 32 | `scots-pine-assets.log` |
| 5 | `node tests/view25d-slice/test-scots-pine-picking.mjs` | **PASS**, 13 | `scots-pine-picking.log` |
| 6 | `node tests/view25d-slice/test-light-overlay.mjs` | **PASS**, 18 | `light-overlay.log` |
| 7 | `node tests/view25d-slice/test-tree-readiness-no-flash.mjs` | **PASS**, 15 | `tree-readiness-no-flash.log` |
| 8 | `node tests/view25d-slice/test-camera-controls.mjs` | **PASS**, 48 (was 41) | `camera-controls.log` |
| + | The reviewer's `probe-camera-scope.mjs` rerun on the repair | pointer-leave and host-hidden: `moved:false`, `swallowedKeyUp:false`. arrow-focused-control: moves and its keyup is consumed, which is now the intended B2 behaviour. | `camera-scope-probe.log` |

Gates 5–7 print Node's `MODULE_TYPELESS_PACKAGE_JSON` warning on stderr, but they still exit 0. This is the same package-scope warning described in the review.

`.p0ref` was installed from the verified source (DLL SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`). It is git-ignored and not committed.

## Scope and limits

- Changed files: `src/Ui/multi/map/view25d/adapter.js` and `tests/view25d-slice/test-camera-controls.mjs` (repair commit), plus this file (docs commit). All are inside the fence.
- **NOT TESTED:**
  - No browser was run.
  - No heavy browser matrices, Edge suites, `selftest.sh`, Core.Tests or Unity were run.
  - The protected ports were not used.
  - Real-browser feel of focus and pointer-leave remains unobserved.
- Still open from the review: the stale integration drivers note (`drive-selection.mjs`, `real-input-xdotool.mjs`), which this packet does not cover.

**Not merged.** No PR opened, no rebase, no force push. The review branch and `origin/main` are untouched.
