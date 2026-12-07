# BUILDER RESULT — MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207

Builder: Claude Opus 5.5 (medium effort), primary builder. **Not reviewed, not merged, no PR. Stopped before merge.**

| Item | Value |
|---|---|
| Task | MULTI-2D-PLAYTEST-25D-NAV-REGEN-20261207 (packet `/media/jer/Files/CCF/Orchestration/Multi-2D-Playtest-25dNavRegen-20261207/BUILDER-PACKET.md`) |
| Branch | `feat/multi-2d-playtest-25d-nav-regen-v1` |
| Base | `origin/integration/2d-sim` = `132502461a7335a695f4e9de118347adb20bd85b` |
| Code commit | `2485c5a20dcb7dfaf712fe82156872d566da5d89` — feat(view25d): strategy camera, Regeneration light overlay, no procedural flash |
| Driver commit | `be062ac5463c366e4bfeab9b93589dd6cc0c57c6` — test(view25d): slice driver A04/A05 follow the right-orbit / left-pan mapping (not run) |
| Handoff commit | the commit that adds this file (feature HEAD; reported in the final message) |
| Pushed ref | `origin/feat/multi-2d-playtest-25d-nav-regen-v1` |
| P0 reference | `.p0ref/SitkaLab.Core.dll` copied from the verified worktree, SHA-256 `9a99f781…1934b3` (matches); git-ignored, not committed |

## What changed, per requirement

Paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/` (line numbers at the code commit).

### 2.1 Strategy-game camera controls — implemented, unit-verified, browser not run

- Button mapping: `CAMERA_MOUSE_BUTTONS` = left `MOUSE.PAN`, right `MOUSE.ROTATE`, middle `-1` (OrbitControls' "no action") — `adapter.js:37`, applied at `adapter.js:1091`. `screenSpacePanning` stays false, so left-drag pans along the ground plane.
- Click vs drag: `createPressTracker` (`adapter.js:44`) ignores the middle button; both left and right now use the *furthest* travel (`adapter.js:70`), so a left pan that wanders out and back never ends as a pick (left 5 px, right 10 px). A left press released within 5 px still emits `select-tree` / `propose-ground-point` (unchanged `onPointerUp` path).
- Context menu: the adapter's own `contextmenu` handler remains on the canvas (not relying on OrbitControls).
- Wheel: a capture-phase canvas listener (`adapter.js:1233`) always `preventDefault`s (OrbitControls skips that mid-drag, which let the page scroll) and, while the middle button is held, stops the event before OrbitControls can zoom. Zoom itself is OrbitControls' orthographic zoom toward the target.
- WASD / arrows: pure helpers `cameraPanKeyOf`, `isTypingTarget`, `isModalOpen` (`dialog[open]`, visible `[aria-modal="true"]`, open `#encyclopedia`), `cameraKeyAllowed` (`adapter.js:114`), `cameraRelativePanDirection` (`adapter.js:130`) and `keyPanStepM` (`adapter.js:149`, speed × elapsed time, capped at 0.1 s per frame). Window **capture-phase** keydown / keyup listeners (`adapter.js:1255`) claim the key (`preventDefault` + `stopPropagation`) only when the 2.5D view is mounted and visible, the canvas has focus or the pointer is over it, no modal is open, nobody is typing and no Ctrl / Meta / Alt is held; otherwise the event is untouched, so the page's `w` (Work Plan) and every other shortcut keep working. A `requestAnimationFrame` glide (`keyPanStep`, `adapter.js:833`) moves target and camera together and stops at once if a modal opens or focus moves into a field. No Spacebar binding; `1`–`5`, `T`, `H`, `M`, `[`, `]` are never taken. The canvas is now focusable (`tabIndex = 0`, `adapter.js:1239`).
- N / S / E / W: the existing `MAP_CAMERA_COMMANDS.PAN` path (`adapter.js:973`) is unchanged in shape; clamping is strengthened through `cameraPanLimits` / `clampToPanLimits` (`adapter.js:158`) used by `clampControlsTarget` (`adapter.js:364`): stand bounds + max(12 m, 45 % span, 40 m when the surround is drawn), cut to the surround's own extent (`adapter.js:600`). Outside the racks the target height follows the drawn countryside ground (`surroundBuild.groundAt`).
- Diagnostics: `getDiagnostics().controls` = `{ mouseButtons, keyPan: { active, frames, held, consumed, ignored, pointerOver, canvasFocused, … }, panLimits }` (`adapter.js:1573`).

### 2.2 Regeneration lens light overlay in 2.5D — implemented, unit-verified, browser not run

- `geometry.js:6157`: when `frame.overlay === 'light'`, every `area.overlayCells` entry is draped with `pushDrapedPolygon` on its supplied polygon using the supplied `colour` / `opacity` (`lightCellRgba`, `geometry.js:4420`: accepts only `#rrggbb` and an opacity in (0, 1]; anything else is skipped and counted, never guessed).
- Lift `LIGHT_OVERLAY_LIFT_M = 0.031` m (`geometry.js:4415`) above the vertex elevation / sampled ground — above the moisture tints (0.018 / 0.020 m) and below the clear-cell outlines (0.04 m); material `mg-light` (`geometry.js:1865`, vertex RGBA, transparent, no depth write); drawn with renderOrder 2 after `mg-moisture` (1) (`geometry.js:6602`).
- No light mesh for any other overlay (`off`, `undergrowth`, `seedlings`, none). The scene key already includes `frame.sceneRevision`, which changes on a lens / overlay switch, so the old build is disposed and rebuilt.
- Diagnostics: `management.light = { overlay, cells, skipped, liftM, sample }` (`geometry.js:5357`).

### 2.3 No fallback-model flash — implemented, unit-verified, browser not run

- `geometry.js:5252` computes `coreState` (`none` | `pending` | `ready` | `failed`); `hiddenUntilAssets` (`geometry.js:5257`) now hides Sitka spruce, sessile oak and European beech while CORE is genuinely pending (asset API present, `ready` false, `failed` false) exactly as Scots pine already was: invisible pick proxies only, no contact shadow, renderPath `hidden`. On a genuine CORE failure they return to the procedural path; Scots pine keeps its own hidden-until-its-group-is-ready policy; non-asset species are untouched. Build diagnostics now carry `coreState` (`geometry.js:7006`).
- `adapter.js:506`: the scene key distinguishes `assets` / `core-failed` / `core-pending`; `adapter.js:1148`: the CORE readiness callback now rebuilds on failure too (previously it skipped), so each transition rebuilds exactly once (proven by U06 `v2-fail`: `rebuilds === 1`).
- Not added: a visible loading cue (optional in the packet; it would need page CSS outside the fence).

### 2.4 Middle-click fell quick mark removed — implemented, unit-verified, browser not run

- `QUICK_MARK_ACTIONS = { 2: 'crop' }` (`adapter.js:28`); no `'fell'` string remains in adapter code. The press tracker ignores button 1; `onPointerDown` returns early for it (`adapter.js:1197`); middle mousedown / auxclick defaults stay prevented (no autoscroll); a wheel notch during a middle press is swallowed before OrbitControls (no zoom). The stationary right-click Crop quick mark (≤ 10 px) is unchanged; right drag > 10 px only orbits. Header and `tryQuickMark` comments (`adapter.js:800`) state the removal; diagnostics add `quickMark.actions` and `quickMark.middleButton: 'none (fell quick mark removed)'`.

## Tests (all under `Tools/MultiRackSitkaP1Lab/tests/`)

New, wired into `view25d-slice/run-view25d-slice-linux.sh` as U22–U24:

- `view25d-slice/test-light-overlay.mjs` (U22, **18 assertions**) — one draped polygon per cell at the exact colour / opacity / position, 0.031 m lift, 0.011 m above the moisture tint over the same ground, hidden for every other overlay, no fabricated cells, unreadable cells skipped, diagnostics, no stale polygons after a lens switch.
- `view25d-slice/test-tree-readiness-no-flash.mjs` (U23, **15 assertions**) — the same frame built in pending / ready / failed CORE states through the real `createAssetPrimitives` with mock images.
- `view25d-slice/test-camera-controls.mjs` (U24, **41 assertions**) — pure helpers plus the real adapter mounted with a fake renderer and recording DOM listeners, so OrbitControls itself handles the events: left drag pans without picking, short left click selects a tree, right drag orbits, stationary right click = Crop, middle press / drag / wheel notch changes nothing and emits nothing, wheel zooms and never scrolls, WASD / arrows glide camera-relative with equal travel at 100 fps and 50 fps, key guards (typing, modal, Ctrl, pointer outside, unrelated keys), N / S / E / W clamp, destroy cleans up.

Updated (they encoded behaviour this task changes on purpose):

- `view25d-slice/test-scots-pine-readiness.mjs` (U05, 17) — case A: V2 now `hidden` while pending (was `procedural`).
- `view25d-slice/test-scots-pine-adapter-readiness.mjs` (U06, 27) — V2 `hidden` while pending; `v2-fail` now rebuilds once to procedural V2 (was "no rebuild"); new assertions that no procedural crown is visible while pending.
- `view25d-management-graphics/test-mg-units.mjs` — SP-U12, QM-U01..U05, QM-U08 now expect right = Crop only, middle ignored, left furthest-travel rule, capture-phase wheel listener.
- `view25d-slice/drive-view25d-slice.mjs` A04 / A05 — right-drag orbit / left-drag pan (driver commit; **not run**, `node --check` only).

## Checks (run from `Tools/MultiRackSitkaP1Lab`; logs in `/media/jer/Files/CCF/Verification/playtest-25d-nav-regen-20261207/logs/`)

| # | Command | Result | Log |
|---|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**, 0 warnings, 0 errors | `01-dotnet-build-release.log` |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 39 modules, acyclic, all reachable from main.js, 1 module script tag | `02-module-graph.log` |
| 3 | `node tests/view25d-slice/test-realistic-trees.mjs` | **PASS** 23 | `03-test-realistic-trees.log` |
| 4 | `node tests/view25d-slice/test-scots-pine-assets.mjs` | **PASS** 32 | `04-test-scots-pine-assets.log` |
| 5 | `node tests/view25d-slice/test-scots-pine-picking.mjs` | **PASS** 13 | `05-test-scots-pine-picking.log` |
| 6 | `node tests/view25d-slice/test-light-overlay.mjs` | **PASS** 18 | `06-test-light-overlay.log` |
| 7 | `node tests/view25d-slice/test-tree-readiness-no-flash.mjs` | **PASS** 15 | `07-test-tree-readiness-no-flash.log` |
| 8 | `node tests/view25d-slice/test-camera-controls.mjs` | **PASS** 41 | `08-test-camera-controls.log` |
| 9 | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <logs>/09-unit-runner` (extra) | 23 / 24 PASS; U11 `test-workshop-readiness.mjs` FAIL — **pre-existing**, identical on the base (`baseline/view25d-slice-linux.log`: "no console errors in any case (1)") | `09-unit-runner/view25d-slice-linux.log` |
| 10 | `node tests/view25d-management-graphics/test-mg-units.mjs` (extra) | 116 / 119; the 3 failures (GR-U01 ground-block provenance, asset crowns above H, UC-U10 T-shortcut guard) are **pre-existing**, identical on the base export | `10-test-mg-units.log`, `baseline/test-mg-units-base.log` |
| 11 | `node tests/view25d-assets/test-asset-geometry.mjs` (extra) | FAIL at the same assertion as the base (18 passes each; "Sitka/oak/beech report the asset render path…") — **pre-existing** | `11-test-asset-geometry.log`, `baseline/test-asset-geometry-base.log` |

Skipped per packet: browser screenshot matrices, Edge suites, `selftest.sh`, Core.Tests, Unity. No server was started; protected ports untouched.

## Fence proof

`git diff --stat 132502461a7335a695f4e9de118347adb20bd85b..HEAD` (before this handoff commit): 10 files, all inside the fence:

```
src/Ui/multi/map/view25d/adapter.js
src/Ui/multi/map/view25d/geometry.js
tests/view25d-management-graphics/test-mg-units.mjs
tests/view25d-slice/drive-view25d-slice.mjs
tests/view25d-slice/run-view25d-slice-linux.sh
tests/view25d-slice/test-camera-controls.mjs        (new)
tests/view25d-slice/test-light-overlay.mjs          (new)
tests/view25d-slice/test-scots-pine-adapter-readiness.mjs
tests/view25d-slice/test-scots-pine-readiness.mjs
tests/view25d-slice/test-tree-readiness-no-flash.mjs (new)
```

plus this file under `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-25d-nav-regen/`. Untouched: `main.js`, `store.js`, `multi.html`, `multi.css`, `contract.js`, panels, tutorial, `src/Core`, `Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, `.p0ref` contents, `origin/main`, the review branch. `git status --short` after commits: clean (only git-ignored `.p0ref/`, `src/*/bin`, `src/*/obj`).

## Deviations and judgement calls

1. **Left click rule** now uses the furthest travel (was end offset): needed so a left pan that returns near its start never selects ("a drag beyond 5 px never selects").
2. **Arrow keys yield** when only the pointer is over the canvas and another control (radio group, menu, mini-map) holds keyboard focus; WASD still pans then, and clicking the canvas focuses it. Avoids stealing arrows from focused page controls.
3. **Pan limit** with the surround drawn: up to 40 m outside the stand (enough to look at hedges and nearby fields), never past the surround extent; without the surround the old 45 % pad applies.
4. **Wheel listener** moved to the capture phase and now always prevents the default (the old one only did so during a middle press).
5. Existing tests U05, U06 and MG-units quick-mark assertions were updated because they asserted the old behaviour this task removes.
6. No loading cue added (optional; would need CSS outside the fence).

## Not verified / open risks

- **No browser run at all**: the visual feel of left-drag pan, right-drag orbit, wheel zoom, the WASD glide speed (≈ 1.1 visible half-heights per second), N / S / E / W, light-overlay readability over the real ground textures and moisture, and the absence of a flash on a real 2D → 2.5D switch were not observed. Manual check: open the multi page, switch to 2.5D, try each control; select Regeneration then Woodland; reload with a cold cache and switch 2D → 2.5D.
- **Stale browser drivers (not run, not updated)**: `tests/view25d-management-graphics/drive-selection.mjs` (SP-10..SP-14, SP-20..SP-24) and `real-input-xdotool.mjs` (RI-xx) still exercise the removed middle-click Pending Fell and the old right-pan / middle-dolly mapping; they will fail until rewritten. Rewriting them without running a browser was judged out of scope.
- The 2D view's camera-state flags `canPanNorth/South/East/West` stay `true` (contract unchanged); the clamp simply stops movement at the limit.
- Pre-existing failures listed in the checks table are not caused or fixed by this slice.

**Not reviewed. Not merged. No PR. No rebase or force push. Review branch untouched. `origin/main` untouched. Stopped before merge.**
