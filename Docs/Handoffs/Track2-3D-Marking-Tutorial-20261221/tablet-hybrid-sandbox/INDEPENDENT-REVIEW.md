# Independent Delta Review — Field Tablet & Hybrid HUD Sandbox

## Metadata

- **Review branch:** `review/unity-track2-field-tablet-hybrid-sandbox-20261221`
- **Tested / reviewed HEAD:** `172b41f407e80e8b0e79de7b4a20d608c0c3e415`
- **Code tip (prior to handoff doc):** `776bad3ae2309ac6c48a09d1e7c6846d48be78a0`
- **Base (approved Design 1 R3):** `4cd74a077e0d85ac28f7acc62dbb826274dcf191`
- **Prior Design 1 review reference:** `158166db72b8e172af7a5a03baeccd7b4fbc7e1f`
- **Review date:** 2026-12-21
- **Reviewer route:** Fresh independent read-only delta review (`antigravity/gemini-4-neon/medium`, standard speed, no delegation)
- **External evidence checked:** `$HOME/CCF-qualification/tablet-hybrid-sandbox/` (checksummed builder evidence, intact) and `$HOME/CCF-qualification/tablet-hybrid-sandbox-review/reviewer720/` (independent reviewer Linux player replay)

## Scope & Custody Audit

- **Delta inventory (`git diff --name-status 4cd74a077e0d85ac28f7acc62dbb826274dcf191..172b41f407e80e8b0e79de7b4a20d608c0c3e415`):** 15 files changed (`+647 / -27` lines), strictly confined to:
  - `Assets/ForestPrototype/Bridge/` (`RackHudState.cs`, `RackInk.cs`, `RackMaps.cs`, `RackStand.cs`, `RackTablet.cs` + `.meta`, `RackTabletBody.cs` + `.meta`, `RackWalkHud.cs`, `StandaloneSessionMenu.Bridge.cs`, `Resources/RackTablet.shader` + `.meta`, `Resources/WalkOverlays.uss`)
  - `Assets/ForestPrototype/Editor/RackHudTests.cs`
  - `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/tablet-hybrid-sandbox/IMPLEMENTATION.md`
- **Forbidden paths:** Zero edits to `ProjectSettings`, `Packages`, `Tools/MultiRackSitkaP1Lab`, `Tools/CcfUnifiedLauncher`, `Docs/Project`, `ccf-scratch`, or `CCF-Assets`.
- **Architecture boundary:** Display & HUD seam only; zero engine/ecology math, zero save-schema changes, zero scene/prefab edits. `RackTablet` receives read-only `RackHudState` summaries only and holds no writable session reference.
- **URP & Input System:** `RackTablet.shader` targets `"RenderPipeline"="UniversalPipeline"`, uses `Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl` with `Queue=Overlay` and `ZTest Always` so the held tablet stays in front of nearby bark. All input uses `UnityEngine.InputSystem` (`Keyboard.current`, `Mouse.current`); no legacy `UnityEngine.Input`.
- **Hygiene & terminology:** `git diff --check` clean; zero personal names, emails, or home paths in the tracked diff; rack terminology is used consistently throughout.

## Requirement Verification Matrix

| Requirement | Status | Verification Evidence |
|---|---|---|
| Preserve Design 1 Field Frame, Field Notes, A · Original minimap, `Tab` unlock, `shortFar` height-rounding fix, `IRackHudView` boundary as default | PASS | `RackDisplay.Hud` defaults to `FootHud.FieldFrame`; `RackInk.Map`, `RackLesson`, `RackStand.FormatHeight`, `IRackHudView`, and `Tab` toggle in `StandaloneSessionMenu.Bridge.cs` preserved. Verified in `shortFar`, `intro`, `complete`, `hybrid720`, `hybrid1080`, and `reviewer720`. |
| `T` pull-up 3D Field Tablet toggle, walking stays active | PASS | `StandaloneSessionMenu.Bridge.cs` toggles `display.Toggle()`, disables `ForestPlayer` look/capture, and drives `tabletWalker.SimpleMove(walkYaw * ...)` at 4 / 7 m/s (Shift) using the same `CharacterController`. Verified in `reviewer720` (`preWalk` -> `walked` mean abs pixel diff `28.194`). |
| `G` and HUD selector live-switch all 4 Option 07 holds (Portrait 90°, Straight on, Angled towards, Angled away) | PASS | `RackDisplay.CycleHold()` triggered by `G` and `RackCommand.CycleHold` (`grip` button); `RackTabletBody.Present` switches 600×900 portrait and 900×600 straight/±19° angled holds. Inspected across all 12 hold×HUD combinations in `holds.jpg`, `holds1080.jpg`, and `reviewer720`. |
| Raising unlocks pointer/UI safely, disables bark-paint spraying/clearing, map & Work Plan read-only | PASS | `freePointer = true` when `display.Raised`; `RackGestures.CanSpray(..., display.Raised)` returns `false` even with stale cursor lock (unit-tested in `RaisedTabletBlocksBothPaintAndClearEvenWithStaleCursorLock`); non-display HUD commands gated by `!display.Raised`; `RackTablet` is strictly read-only. Verified `0` proposals while raised in `hybrid720`, `hybrid1080`, and `reviewer720`. |
| Lowering restores exact original camera aim and mouse-look without spraying or mutating drafts | PASS | `walkYaw`/`walkPitch` captured on raise and restored via `player.RestoreLook(walkYaw, walkPitch)` on lower with `rackStand.SuspendInput()` (`lockedLastFrame = false`). Verified in `reviewer720`: `ready` vs `lowered` centre diff `0.1667` (vs `26.99` after mouse look), `0` unintended proposals, initial and final drafts identical. |
| Click neighbour map updates inspector keeping aim anchored + one-click return; two-rack / whole-plantation toggle using all-racks summary seam | PASS | `RackTablet.Pick` sets local `picked` only; `Return to aim` clears `picked`; `RackMaps` consumes optional `rackSummaries` only when `complete == true`; `VisibleMaps` shows occupied+adjacent or all racks when complete. Verified in `hybrid720`, `hybrid1080`, `reviewer720` (`Rack 2 · Tree 68` picked while aim stayed on `Rack 1 · Tree 68`), `extended` (2 -> 4 -> 2 racks), and `clipped` (`Whole plantation unavailable`, diff `0.0511`). |
| Resolve E/R/T/G conflict cleanly preserving `E` inspection and `Tab` unlock | PASS | `E` (on-foot inspect/close), `R` (HUD cycle), `T` (tablet toggle), `G` (hold cycle), `Tab` (cursor unlock/recapture) are disjoint and documented in `RackControls()`. Verified in `reviewer720` (`inspect.png`, `inspectClosed.png`, `free.png`, `locked.png`). |
| Independent live on-foot HUD cycle (Field Frame / Minimal Sight / Hidden) in any combination | PASS | `RackDisplay` tracks `Hud` and `Hold` independently (unit-tested in `EveryHoldWorksWithEveryHudAndSurvivesLowering`); `E` inspection and `Esc` pause remain available when HUD is `Hidden`. Visually verified across all 12 hold×HUD combinations in `holds.jpg`, `holds1080.jpg`, and `reviewer720`. |
| Preserve Crop (blue ring), Habitat (white triangle), Fell (orange slashes), left spray, right/U/Backspace clear, C/H/X/Esc, protected Habitat refusal, draft-only staging, Flow A tutorial order | PASS | Verified in code (`RackStand.cs`, `RackWalkHud.cs`, `RackHudState.cs`), `marks.jpg`, `regressions.jpg`, and `reviewer720` (9 on-foot requests on `MA-A-0068`, including expected `HabitatTreeRetained` refusal, initial == final draft). |

## Checks Audited & Executed

1. **Builder evidence integrity:** `sha256sum -c --quiet evidence.sha256` in `$HOME/CCF-qualification/tablet-hybrid-sandbox/` — **PASS** before and after reviewer replay (original checksummed evidence 100% untouched).
2. **Builder automated & Editor gates (audited from logs/diffs, not re-run per review scope):**
   - Mono NUnit (`nunit.log`): **35/35 passed, 0 failed, 0 skipped** (4 new tests covering hold×HUD independence, raised-tablet spray/clear blocking with stale lock, `rackSummaries` completeness gating, and two-rack/whole-plantation `VisibleMaps`).
   - Unity 6000.6.0f1 import & Linux export (`source/` and root `import.log`/`export.log`, `check-stage.sh`): **rc=0**, zero C# errors, zero added warnings (`import-warnings.diff` and `export-warnings.diff` empty), zero warnings on changed scripts (`changed-scripts.txt`).
   - Seven builder Linux Player runs (`summary.txt`, `hybrid720`, `hybrid1080`, `extended`, `clipped`, `intro`, `complete`, `shortFar`): all exited `0`, unlocked cleanly, zero exceptions.
3. **Rendered visual inspection:** Inspected `holds.jpg`, `holds1080.jpg`, `marks.jpg`, `regressions.jpg`, `extended/{pair,extent}.png`, `clipped/{pair,extent}.png`, `hybrid720/{neighbour,walked}.png`, `hybrid1080/{minimal,towards}.png`, and reviewer captures `reviewer720/{neighbour,lowered,hiddenPortrait}.png`.
4. **Independent reviewer live Linux Player replay:**
   - Executed in a clean sibling directory (`$HOME/CCF-qualification/tablet-hybrid-sandbox-review/`) symlinking the exact retained `build/` and `cache/` so `$HOME/CCF-qualification/tablet-hybrid-sandbox/` stayed byte-identical.
   - Command: `flock -n /tmp/ccf-unity.lock bash "$REV/big.sh" reviewer720 1280 mark tablet && python3 analyse.py reviewer720`.
   - Result: **PASS** — `reviewer720 (1280, 720) captures 42 proposals 9 clean exit, unlock and log`; `exit 0`, `cursor free True`, `ready` vs `lowered` diff `0.1667`, `preWalk` vs `walked` diff `28.194`, `lowerWalk` vs `look` diff `26.99`, `straight` vs `neighbour` diff `1.4327`, `straight` vs `aim` diff `0.1667`, `minimal` vs `hidden` diff `2.0579`.
   - Post-run cleanup verified: `/tmp/ccf-unity.lock` free, `/tmp/.X87-lock` and `/tmp/.X11-unix/X87` absent, zero stray player/virtual-compositor processes.

## Findings

No blocking defects were found. The following are **non-blocking polish / hygiene observations**:

1. **Low (Polish) — Far-edge text softness on angled holds**
   - **Commit:** `559aaf6f` (present at `172b41f407e80e8b0e79de7b4a20d608c0c3e415`)
   - **Reproduction:** Raise tablet (`T`), cycle to `Angled towards` or `Angled away` (`G`).
   - **Evidence:** `holds.jpg`, `holds1080.jpg`, `hybrid1080/towards.png`. Perspective foreshortening at ±19° makes small labels on the far edge softer than `Straight on` / `Portrait 90°`, though still legible at 1280×720 and 1920×1080 (already disclosed in `IMPLEMENTATION.md`).
2. **Low (Polish) — Top `tabletBar` click pass-through guard on narrow aspect ratios**
   - **Commit:** `559aaf6f` (present at `172b41f407e80e8b0e79de7b4a20d608c0c3e415`)
   - **Reproduction:** Inspection of `Assets/ForestPrototype/Bridge/RackTablet.cs` (`Render`) and `Assets/ForestPrototype/Bridge/RackWalkHud.cs`.
   - **Evidence:** `RackTablet.Render` raycasts left-clicks against the 3D display plane without checking whether the pointer is over `tabletBar`. At 16:9 (1280×720 and 1920×1080), `tabletBar` (`top: 62px`) sits cleanly above the tablet bezel with no overlap (`holds.jpg`, `holds1080.jpg`), so there is no user-facing defect in supported 16:9 layouts; a future polish pass could skip `body.Hit` when clicking `tabletBar`.
3. **Low (Harness hygiene) — In-place `big.sh` replay mutates checksummed log/progress files**
   - **Commit:** `172b41f407e80e8b0e79de7b4a20d608c0c3e415` (external qualification harness under `$HOME/CCF-qualification/tablet-hybrid-sandbox/`)
   - **Reproduction:** Inspecting `big.sh`, `player.sh`, `walk.py`, and `evidence.sha256` shows `kwin-big.log`, `xwayland-big.log`, `progress.txt`, and `disk.csv` are both checksummed in `evidence.sha256` and written/appended by `big.sh`/`player.sh`/`walk.py`.
   - **Evidence:** Reviewer ran `big.sh` from a clean sibling directory (`tablet-hybrid-sandbox-review/`) symlinking `build/` to keep `evidence.sha256` 100% intact (`SHA256_OK` before and after).

## Actual Limitations

- All runtime player runs used the synthetic loopback mock bridge (`walk.py`) and XTest input on a private virtual KWin/XWayland display; no live Management server session, physical human keyboard/mouse playtest, persistence/save-load playthrough, frame-time/performance comparison, or Windows build was verified.
- Mono NUnit (35/35) and Unity 6000.6.0f1 import/export stages were audited from builder logs and diff checks rather than re-executed, per review scope.
- Camera aim restoration was verified by code inspection (`ForestPlayer.RestoreLook`) and centre-region pixel-difference metrics (which include minor foliage sway), not a floating-point transform trace.

INTEGRATION DECISION: APPROVE
