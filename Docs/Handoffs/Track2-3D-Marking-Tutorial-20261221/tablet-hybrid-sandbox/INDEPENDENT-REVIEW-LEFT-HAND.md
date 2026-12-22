# Independent Delta Review — Left-Hand Field Tablet

## Metadata

- **Review branch:** `review/unity-track2-field-tablet-hybrid-sandbox-20261221` (branched from `b1b1badb0c33a75563da7015c7bbb420fa58bbae`)
- **Feature branch reviewed:** `feat/unity-track2-field-tablet-hybrid-sandbox-20261221`
- **Reviewed delta:** `172b41f407e80e8b0e79de7b4a20d608c0c3e415..25c07d5652b60aafb583afa45c8f4cd0624fb875`
- **Tested source commit:** `8a23f2d6c174b3541058d25fafcd5ff4a92b3392` (`Dock all four field tablet holds on the left and remember per-hold size`)
- **Docs-only tip commit:** `25c07d5652b60aafb583afa45c8f4cd0624fb875` (`Record left-hand tablet qualification and offline asset feedback` — adds `LEFT-HAND.md` only)
- **Review date:** 2026-12-21
- **Reviewer route:** Fresh independent read-only delta review (`antigravity/gemini-4-neon/medium`, no delegation, no Unity rerun)
- **External evidence directory examined:** `$HOME/CCF-qualification/tablet-hybrid-sandbox-left-hand/`

## Scope, Custody & Protected Ref Audit

- **Delta inventory (`git diff --stat 172b41f407e80e8b0e79de7b4a20d608c0c3e415..25c07d5652b60aafb583afa45c8f4cd0624fb875`):** 8 files changed (`+192 / -33` lines), strictly confined to authorized seams:
  - `Assets/ForestPrototype/Bridge/RackHudState.cs`
  - `Assets/ForestPrototype/Bridge/RackTablet.cs`
  - `Assets/ForestPrototype/Bridge/RackTabletBody.cs`
  - `Assets/ForestPrototype/Bridge/RackWalkHud.cs`
  - `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss`
  - `Assets/ForestPrototype/Bridge/StandaloneSessionMenu.Bridge.cs`
  - `Assets/ForestPrototype/Editor/RackHudTests.cs`
  - `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/tablet-hybrid-sandbox/LEFT-HAND.md`
- **Docs-only tip verification (`8a23f2d6..25c07d56`):** Touches only `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261221/tablet-hybrid-sandbox/LEFT-HAND.md` (+59 lines).
- **Forbidden paths & architecture boundary:** Zero changes to `ProjectSettings`, `Packages`, scenes, prefabs, ScriptableObjects, tree generation, species, simulation rules, marking rules, or save schemas. All input remains on `UnityEngine.InputSystem` (`Keyboard.current`, `Mouse.current`); URP shader and read-only tablet seam are preserved.
- **Hygiene & terminology:** `git diff --check` passed; zero personal names, emails, or home paths in the feature delta; rack terminology is used consistently.
- **Protected `origin` refs verified untouched:**
  - `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360`
  - `origin/integration/2d-sim`: `54c7d64a190d16f518463dbb5be48223ada89237`
  - `origin/stage/ccf-unified-windows-preview-20261216`: `b9b740f8a1e107434710ffdeba28b8c25e207734`
  - `origin/docs/track2-3d-marking-tutorial-spec-20261219`: `074ee59f70b71f2c74ba09d54309762ad56c6a00`
  - `origin/feat/unity-species-stumps-moss-20261220`: `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`

## Requirement Verification Matrix

| Requirement | Status | Verification Evidence |
|---|---|---|
| Every hold genuinely docked on the left, keeping aimed trunk and right woodland clear | PASS | `TabletDock` pins `Left = 0.02f` and caps `Right <= 0.45f` (landscape expanded) / `0.29f` (portrait expanded); `RackWalkHud` hides the right-hand Field Frame minimap while raised (`Visible(map, frame && !s.Raised)`); `woodland.txt` reports right-woodland deltas `0.130–0.134` across all 12 hold×HUD pairs at 720p and 1080p; visually verified across all matrices and native captures. |
| Upright Portrait 90°, expanded Straight on with dense notes, crisp Angled towards and compact Angled away with readable edges | PASS | `RackDisplay.expanded` defaults to `{ true, true, true, false }` (Portrait, Straight, Towards expanded; Away compact). `RackTablet.Inspect` appends `state.Form` (`Minor sweep · Class B · Subdominant`) on expanded non-Portrait holds. `RackTabletBody` uses `560×840` / `760×600` textures with enlarged `27–28px` USS typography and opposing `±0.11` viewport depth offsets. Visually confirmed legible on far edges at both 1280×720 and 1920×1080. |
| Quick `B` / button size toggle remembers per-hold size and stays left | PASS | `RackCommand.ToggleSize` wired to `B` (`keyboard.bKey.wasPressedThisFrame`) and `size` button (`B Compact` / `B Expand`) in left-aligned `.tablet-bar` (`left: 22px`). `ToggleSize()` is gated by `if (Raised)` and stores state per hold in `expanded[(int)Hold]`. Unit-tested in `SizeBelongsToTheRaisedHoldAndSurvivesHudChanges` and visually confirmed in `hybrid720-size.jpg`, `hybrid1080-size.jpg`, `compact.png`, and `expandedAway.png`. |
| `T` raise/lower with walking active, paint and clear suppressed while raised | PASS | `StandaloneSessionMenu.Bridge.cs` and `RackGestures.CanSpray` block paint/clear when `display.Raised` is true (`RaisedTabletBlocksBothPaintAndClearEvenWithStaleCursorLock`). `hybrid720` and `hybrid1080` `bridge.jsonl` confirm zero proposals while raised; `woodland.txt` trunk delta `22.151` (720p) / `22.954` (1080p) and `hybrid1080/walked.png` confirm walking while raised. |
| `G` holds, `R` Field Frame / Minimal Sight / Hidden, `E` inspect, `Tab` pointer unlock and aim restoration | PASS | Verified in code (`StandaloneSessionMenu.Bridge.cs`, `RackWalkHud.cs`), `hybrid720-controls.jpg`, `hybrid1080-controls.jpg`, `cursor.txt` (four active toggles + `after exit free True`), and `woodland.txt` (`ready` vs `lowered` trunk delta `0.160` at 720p and `0.171` at 1080p vs `28.76` / `29.194` after looking). Minimal Sight `Rack 1 · Read only` chip docks left (`.tablet-keys { left: 22px; }`) when raised. |
| Blue Crop ring, white Habitat triangle, orange diagonal Fell slashes; left spray, right clear, protected Habitat refusal, draft-only Work Plan | PASS | `bridge.jsonl` for both `hybrid720` and `hybrid1080` shows 9 on-foot proposals on `MA-A-0068`: 8 accepted and 1 expected `HabitatTreeRetained` rejection when attempting `PendingFell` over a Habitat Tree. `initial-draft.json` and `final-draft.json` are byte-identical in both runs. Visually verified in `marks.png`, `hybrid720/refused.png`, and `hybrid720-controls.jpg` / `hybrid1080-controls.jpg`. Tablet footer reads `Draft Work Plan · Rack 1` with no approval action. |
| Parked branch realism and species parity feedback | PASS | `LEFT-HAND.md` records an `Offline 3D asset workshop queue` section covering eye-level/skyline branch attachment, taper, spacing, silhouette, and side-by-side Sitka spruce, oak, and beech branch-detail/form/LOD parity, explicitly scoped as visual feedback without biological or species calibration claims. |

## Independent Evidence & Image Audit

1. **Checksum & source identity:**
   - `sha256sum -c --quiet evidence.sha256` in `$HOME/CCF-qualification/tablet-hybrid-sandbox-left-hand/` — **PASS**.
   - All 7 entries in `sources.sha256` independently hashed against `git show 8a23f2d6c174b3541058d25fafcd5ff4a92b3392:<path>` — **7/7 OK**.
2. **Mono NUnit (`nunit.log`):** **38/38 passed, 0 failed, 0 skipped** (including 3 new left-dock/size-contrast/tilt/memory tests in `RackHudTests.cs`).
3. **Unity 6000.6.0f1 import & Linux Player export:**
   - `import.log` and `export.log`: **zero `error CS`**, **zero warnings** on any of the 6 changed C# scripts (`changed-scripts.txt`).
   - `import-warnings.diff`, `export-warnings.diff`, `import.console`, `export.console`, and `final.status` are all **0 bytes** (no new warnings, clean final status).
4. **Four Linux Player runs (`probe`, `hybrid720`, `hybrid1080`, `angles`):**
   - **111 native PNGs total** (`probe`: 8, `hybrid720`: 46, `hybrid1080`: 46, `angles`: 11).
   - All four runs exited `0`, each performed 1 clean `unlock` in `bridge.jsonl`, and all four `Player.log` files contain **zero exceptions or readback errors** (only the expected FMOD software audio fallback messages on the private virtual display).
5. **Images directly inspected via `read_file` (under `$HOME/CCF-qualification/tablet-hybrid-sandbox-left-hand/`):**
   - Composite matrices & sheets: `hybrid720-matrix.jpg`, `hybrid1080-matrix.jpg`, `hybrid720-size.jpg`, `hybrid1080-size.jpg`, `hybrid720-controls.jpg`, `hybrid1080-controls.jpg`, `angles.jpg`, `marks.png`.
   - Native 1280×720 PNGs (`hybrid720/`): `portrait.png`, `straight.png`, `towards.png`, `away.png`, `compact.png`, `expandedAway.png`, `refused.png`.
   - Native 1920×1080 PNGs (`hybrid1080/`): `portrait.png`, `straight.png`, `fieldTowards.png`, `minimalAway.png`, `compact.png`, `hiddenPortrait.png`, `walked.png`.

## Findings

No blocking defects were found. Non-blocking polish observations:

1. **Low (Polish) — Non-uniform mesh scaling on non-16:9 aspect ratios**
   - **Location:** `Assets/ForestPrototype/Bridge/RackTabletBody.cs` (`Present`) at `8a23f2d6c174b3541058d25fafcd5ff4a92b3392`.
   - **Reproduction:** `Present` derives `localScale.x` from viewport width fractions (`across.magnitude / (screen.width + 2 * RimRadius)`) and `localScale.y` from viewport height fractions (`height * dock.Height / (screen.height + 2 * RimRadius)`). On 16:9 (1280×720 and 1920×1080) the proportions match the `560×840` / `760×600` textures cleanly with crisp typography; on ultrawide or 4:3 viewports, independent X/Y scaling would slightly stretch or compress the tablet face (non-16:9 aspect ratios are already listed as unqualified in `LEFT-HAND.md`).
2. **Low (Polish) — Dense map dots in Compact mode**
   - **Location:** `Assets/ForestPrototype/Bridge/RackTablet.cs` and `RackTabletBody.cs` at `8a23f2d6c174b3541058d25fafcd5ff4a92b3392`.
   - **Reproduction:** Switch to `Compact` (`B`) or `Angled away` default and attempt to pick individual tree dots on the two-rack map. As noted in `LEFT-HAND.md`, smaller dots are easier to pick when `Expanded`, though `angles.jpg` demonstrates that tilted map picking and `Return to aim` succeed accurately in the test harness.

## Review Limits

- No Unity Editor, Mono NUnit, or Linux Player runs were re-executed during this review; automated and runtime results were independently audited from checksummed builder evidence, logs, JSONL traces, and native screenshots.
- All builder runtime runs used the synthetic two-rack loopback fixture, XTest input, and software audio fallback on a private KWin/XWayland display at 16:9 (`1280×720` and `1920×1080`). Physical keyboard/mouse playtest, live Management integration, non-16:9 aspect ratios, long/translated labels, save/reload persistence, frame-time impact, and Windows packaging remain outside this review's scope.

INTEGRATION DECISION: APPROVE
