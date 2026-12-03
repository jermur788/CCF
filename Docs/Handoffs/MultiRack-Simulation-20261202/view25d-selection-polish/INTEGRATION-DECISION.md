# Independent Integration Review — Angled 2.5D Selection Polish (`CCF-2D-25D-SELECTION-20261202`)

## Integration Decision

- **Status:** `APPROVED`
- **Task:** `CCF-2D-25D-SELECTION-20261202` (claim https://github.com/jermur788/CCF/issues/903)
- **Reviewed HEAD:** `a9e9ec763f7e10bf93a03b8a8ca983e583d5d357` (branch `feat/multi-2d-view25d-selection-polish-20261202-v1`)
- **Code commit:** `31e6ac8dc1143db7988557095c89af753f58ef45`
- **Base commit:** `9169983f7b98ae9a254c6824abb1c3fcb0d790bd` (APPROVED at `7303c1fbfb1d5e9c33b9fe28bccd7ae7c462f6dd`)
- **Protected refs verified untouched:**
  - `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360`
  - `origin/integration/2d-sim`: `4aa74016c134e4527628982646f6cdea01eb7f5d`
- **Reviewer:** Independent review/test sub-agent (Google / Gemini 4 Neon, fresh read-only review session; no production source edits, no repairs, no merge, no rebase, no force-push)
- **Findings:** `0 BLOCKER`, `0 MAJOR`, `1 MINOR` (non-blocking chorded-button cursor edge case), `0 NIT`
- **Reasons:**
  1. **Scope & integrity clean:** `git diff --name-only 9169983f..a9e9ec76` matches the exact 7 expected files (`geometry.js`, `adapter.js`, `main.js`, `tests/view25d-management-graphics/{drive-selection.mjs,run-mg-linux.sh,test-mg-units.mjs}`, and `OPUS-IMPLEMENTATION-RESULT.md`). Embedded tree asset payload suffix SHA-256 is byte-identical (`7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017`). `main.js` changes are narrow wiring only (`onQuickMark: handleQuickMark` on the 2.5D mount + `handleQuickMark` routing exclusively to existing `onCrop`, `onAddReference`, `removePending`, and `recoveryFor`). The 9-method `MapRenderer` contract is unchanged; zero new modules, routes, dependencies, or JS simulation math.
  2. **Highlight tiers pass visually in colour and greyscale at both viewports:** Direct visual inspection of independently captured pre-Crop Sitka (`R1-31`) at `1920×1080` and `1280×720`, pre-Crop European beech (`R1-35`, naturally lighter broadleaf) at `1920×1080`, Pending Fell focal (`R1-31`) at `1920×1080`, and Crop Tree + 10 m ring + canopy marks at `1920×1080` confirms the `2.0×` focal lift is unmistakable and tasteful (**0.0% white clipping** on both Sitka `maxCh=135` and Beech `maxCh=173`), competitors (`0.78×`, warm-muted `[1.0, 0.9, 0.7]`) read cleanly as secondary rather than a second focal, ordering survives CSS greyscale (`+40–41` grey levels on Sitka; `+20.0` mean luminance on Beech), non-competitor trees keep existing behaviour, and canopy-height marks / 10 m ring / depth testing are undegraded.
  3. **Hover cursor passes across normal and stress interactions:** Pointer cursor shows over selectable crowns and lower trunks (`f=0.4`) in Select Tree mode, and cleanly returns to `grab`/stylesheet over bare ground, during orbit/pan/dolly drag, when dragging off-canvas and releasing outside, on canvas exit, on mid-hover mode switch to Inspect Cell (with stationary pointer) and back, and after executing/felling the hovered tree. One non-blocking `MINOR` edge case was reproduced on chorded multi-button press-and-reversed-release (`adapter.js:798`), where `pointerDown` stays non-null until the next click (conservatively showing `grab`, never a stuck `pointer` or false quick-mark).
  4. **Quick marks pass all gates — including both paths untested by the writer:** Stationary right-click toggles Crop Tree via `onCrop()`, stationary middle-click toggles Pending Fell via `onAddReference()` / `removePending()` (Work Plan only, never Approve or Execute), drags > 5 px (12 px excursion-and-return, 40–44 px pan/dolly) never toggle, unselected trees / bare ground / Inspect Cell mode do nothing, mutual-exclusion refusals surface honestly, and browser `contextmenu` + middle-button `mousedown`/`auxclick` defaults are prevented on the 2.5D canvas only (verified untouched on `#side`). Both previously untested paths passed live: **middle-click on Approved Fell** (and Living tree under an Approved plan, plus right-click refusal on Approved Fell) and **live Survey Inspection mode** (`IPlus_Donadea_MHF_2`, map hidden, quick-marks blocked, woodland state unchanged on exit).
  5. **Full regression & 1,440-tree structural parity PASS:** Clean Debug and Release builds (`0 W / 0 E` under `.NET 8.0.133`), `module-graph` (`31` modules, acyclic), `test-mg-units` (`72/72 PASS`; guarded mutant check fails `12/72` on base `9169983f`), `run-mg-linux.sh` (`OVERALL: PASS — 143 passed, 0 failed`: MG `47/0` + `46/0`, Selection `20/0` + `19/0`, baseline vs candidate 1,440-tree structural counts identical across all 3 scenes).
- **Required fixes:** None (0 blocking findings). Optional follow-up for Finding 1 (`MINOR`, non-blocking): clear `pointerDown = null` and call `refreshCursorSoon()` in `adapter.js:798` when `pointerup` fires with `event.buttons === 0` even if `event.button !== pointerDown.button`.
- **Remaining gates before merge / owner acceptance:**
  - Owner visual sign-off on `2.0×` focal brightness and `0.78×` warm-muted competitor tier on a physical display / real GPU.
  - Owner physical-mouse check of real desktop context-menu and middle-click autoscroll suppression (Linux headless Chromium has autoscroll disabled by default).
  - 2D Manager G4 merge/integration gate (this review branch is docs-only and does not merge into `integration/2d-sim` or `main`).

---

## 1. Environment & Provenance

- **Review worktree:** `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dSelectionPolish-Review-20261202` (clean checkout at `a9e9ec763f7e10bf93a03b8a8ca983e583d5d357`; branched to `review/multi-2d-view25d-selection-polish-20261202-v1` solely to commit this report).
- **Toolchain verified:** `.NET SDK 8.0.133` (via `global.json`; SDK 10 not used), `Node v26.14.0` (`run-mg-linux.sh` invokes `v26.13.1`), Playwright `Google Chrome for Testing 148.0.7778.96` headless with `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` (software WebGL2, no physical GPU).
- **Evidence root (outside repo):** `/media/jer/Files/CCF/Verification/View25dSelectionPolish-20261202/review/` (complete SHA-256 manifest in `SHA256SUMS.txt`).

---

## 2. Check 1 — Scope and Integrity

| Check | Command / Inspection | Result |
| --- | --- | --- |
| Changed file list | `git diff --name-only 9169983f..a9e9ec76` | Exact 7 files: `OPUS-IMPLEMENTATION-RESULT.md`, `main.js`, `adapter.js`, `geometry.js`, `drive-selection.mjs`, `run-mg-linux.sh`, `test-mg-units.mjs` (**PASS**) |
| Payload suffix SHA-256 | `sha256` from `const ASSET_PAYLOAD_META` (offset `197202`) to EOF in `geometry.js` | `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017` — byte-identical (**PASS**) |
| `main.js` wiring | Diff inspection (`+33/-1` lines) | Adds `recoveryFor` to existing `./api.js` import, passes `onQuickMark: handleQuickMark` on 2.5D mount only, adds `handleQuickMark` routing exclusively to `onCrop()`, `onAddReference()`, `removePending()`, and `recoveryFor()`. Zero direct `call()`/`api/multi`, Approve, or Execute calls (**PASS**) |
| 9-method `MapRenderer` contract | `contract.js:137-147` vs `adapter.js:1191-1202` + `MG12-02` | Exact 9 required methods (`mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, `setLegendExpanded`) unchanged; `onQuickMark` is an optional mount option (**PASS**) |
| Protected branches | `git ls-remote origin` | `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, `origin/integration/2d-sim` = `4aa74016c134e4527628982646f6cdea01eb7f5d` — untouched (**PASS**) |

---

## 3. Check 2 — Highlight Tiers (Visual & Quantitative Judgement)

### Direct visual inspection of all cited PNGs

Every image cited below was opened and directly inspected:

1. **Writer's 2 PNGs** (verified SHA-256 match with `OPUS-IMPLEMENTATION-RESULT.md`, and reproduced bit-for-bit in reviewer's `review/selection-shots/`):
   - `/media/jer/Files/CCF/Verification/View25dSelectionPolish-20261202/selection-pre-crop-focal-vs-competitors-opaque-1920x1080.png` (`sha256=1806e49bb62123fea0415be5bc1930a35455c834a00d9489f9925f38f2408bce`)
   - `/media/jer/Files/CCF/Verification/View25dSelectionPolish-20261202/selection-pre-crop-focal-vs-competitors-greyscale-1920x1080.png` (`sha256=7e63e677bbb79f2625cfd0d33088ca191570eb9ed6fe3e8c8ca3ed54a84dc8bc`)
   - Also compared against writer's pre-tuning `dev1` (`1.55×`) capture (`dev1/selection/selection-pre-crop-focal-vs-competitors-opaque-1920x1080.png`): at `1.55×`, the bright green Beech competitor behind/beside the reticle visually competed with or out-shone the focal Sitka (`R1-31`). Raising focal to `2.0×` and stepping competitors down to `0.78×` warm-muted cleanly solved that ambiguity.
2. **Independent `1280×720` pre-Crop Sitka captures** (`review/probes/`):
   - `rev-sitka-pre-crop-opaque-1280x720.png` (`sha256=69236a53a3891de3eb802aad905e6620914305d6abbe344c73c1388aae6e29d3`)
   - `rev-sitka-pre-crop-greyscale-1280x720.png` (`sha256=62a0dc8bffe0928d4e331c1e378ee51144479393aa294c7283b9de9c3674ff31`)
3. **Independent `1920×1080` pre-Crop European Beech captures** (naturally lighter broadleaf stress check, `review/probes/`):
   - `rev-beech-pre-crop-opaque-1920x1080.png` (`sha256=1b9d9fa13d751628d25c172e15840db5f13fc88a5fe82c23462c9156e5696367`)
   - `rev-beech-pre-crop-greyscale-1920x1080.png` (`sha256=b5c1c120838884886534859ce67be9bf11679d21448d7d415cbb7e11b9a98d9e`)
4. **Independent `1920×1080` Pending Fell focal & Crop Tree + 10 m ring captures** (`review/probes/` + `full-31e6ac8d/canopy/`):
   - `rev-pending-fell-focal-opaque-1920x1080.png` (`sha256=97d1155bdb1f09cc772e4fc7b73b230533c334f12e292db4e3cc927a57fa1978`) and greyscale (`sha256=132bae72b3dee04730a06b0ef79ad24549b89c5664a9c6209470742522cbdaa6`)
   - `rev-crop-with-ring-and-marks-opaque-1920x1080.png` (`sha256=46cee357b9074b636fc977cb88615ecbdbb68582505ab9e50fd4445f864d6cde`) and greyscale (`sha256=7db62efc5644dfd84839a4c52ee8bac1ce8533d7a33190347e489356f726109b`)
   - `canopy-crop-selected-10m-ring-opaque-1920x1080.png` (`sha256=2bcf7fe0df292385d6c51163a2013dce964e35df5052558fd10f3b21682d236a`) and `canopy-competitors-pending-approved-opaque-1920x1080.png` (`sha256=eb4f608cc82a26d1d405fde62ac5676383cbfd27e50035a05c714c7946745f06`)

### Judgement

- **Unmistakable & tasteful (not blown out):** At `2.0×`, focal Sitka `R1-31` measures `meanLum = 105.9` (`1920×1080`) / `106.8` (`1280×720`), `p90 = 120.0 / 117.4`, `maxChannel = 135`, **`0.0%` white clipping**. Crucially, even on the naturally lighter European beech (`R1-35`), `2.0×` measures `meanLum = 86.4`, `p90 = 141.6`, `maxChannel = 173`, **`0.0%` white clipping and `0.0%` channel saturation** (`REV-VIS-02`). Foliage clusters, needle texture, and internal crown shading remain fully visible; nothing clips or glows flat white.
- **Competitor step-down clearly secondary:** Engine competitors (`0.78×` with warm-muted `[1.0, 0.9, 0.7]`) sit cleanly below the focal crown (`SP-16`: focal `106.8` vs brightest competitor `65.5`, `+41.3` grey levels at `1280×720` and `+40.4` at `1920×1080`; Beech focal `86.4` vs brightest competitor `66.4`, `+20.0` mean luminance) while remaining brighter and warmer than the `0.52×` dimmed background stems in the active rack.
- **Greyscale survival:** Ordering `focal > competitor > dimmed active-rack other` survives CSS `grayscale(1)` unambiguously at both `1920×1080` and `1280×720` on both Sitka and Beech.
- **Unchanged non-competitor trees & canopy marks:** Non-selected, non-competitor trees keep the exact existing `0.52×` active-rack competition dim (and `1.0×` outside a competition reading or in other racks). Canopy-height marks, the 10 m dashed gold ring, white reticle brackets, Pending/Approved rings & badges, and depth-tested rendering are completely unaffected (`MGC-01..08`, `MG02-01`, `MG06-02` PASS).

---

## 4. Check 3 — Cursor Behaviour & Findings

All standard cursor tests passed (`SP-01..SP-04` at both viewports) plus independent probes (`REV-CUR-01..02, 04..05`):
- Crown hover (`SP-01`) and lower trunk/stem hover (`REV-CUR-01`, `f=0.4`) in Select Tree mode show `pointer`.
- Bare ground (`SP-01`), left-drag orbit (`SP-02`), right-drag pan / middle-drag dolly, drag starting on a crown and releasing **outside the canvas** (`REV-CUR-02`), canvas leave (`SP-04`), and Inspect Cell mode (`SP-03`) clear the inline cursor back to stylesheet `grab` / `grabbing`.
- Mid-hover mode switch with a **stationary pointer** (`REV-CUR-04`: Select Tree `pointer` → Inspect Cell `grab` → Select Tree `pointer`) updates immediately without needing mouse movement.
- Executing/felling a hovered tree (`REV-CUR-05`): opening the Execute confirmation modal fires `pointerleave` and clears the cursor cleanly to `grab` (no stuck `pointer`), and `rebuildSceneIfNeeded` (`adapter.js:340`) schedules `refreshCursorSoon()` whenever the pointer remains on canvas.

### Finding 1 — `[MINOR, non-blocking]` Chorded multi-button reversed release leaves `pointerDown` non-null until next click

- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:797-804`
- **Code:**
  ```js
  onPointerUp = (event) => {
    if (!pointerDown || event.button !== pointerDown.button) return;
    const down = pointerDown;
    ...
    pointerDown = null;
  ```
- **Mechanism:** Per the W3C Pointer Events model, pressing a second mouse button while holding a first emits `pointermove` (not `pointerdown`), and releasing them in reversed order (e.g. left down → right down → left up → right up) emits a single `pointerup` whose `event.button` (`2`) differs from `pointerDown.button` (`0`) while `event.buttons === 0`. Because line 798 returns before setting `pointerDown = null`, `pointerDown` stays non-null; `treeCursorAllowed()` (`!pointerDown`, line 511) and `runHover()` (`setTreeCursor(Boolean(pick) && !pointerDown)`, line 532) then suppress `cursor: pointer` back to `grab` until the user clicks the canvas again.
- **Live reproduction evidence:** `REV-CUR-03` in `review/probes/review-probes-1920x1080.log` (`review-probes-full-1920x1080.json`): after left-down → right-down → left-up → right-up on `R1-31` and hovering `R1-31`, `d.cursor` reported `{ onTree: false, inline: "", computed: "grab" }`.
- **Impact & why non-blocking:** Requires an intentional/accidental two-button chord with reversed release order; never leaves a stuck `pointer` cursor (fails safe to `grab`), never fires an accidental quick-mark or selection, and self-heals on the next single click.
- **Suggested follow-up (not required to integrate):** In `onPointerUp`, if `event.button !== pointerDown.button`, still clear `pointerDown = null; lastPointer = { x: event.clientX, y: event.clientY }; refreshCursorSoon();` when `event.buttons === 0` before returning.

---

## 5. Check 4 — Quick Marks (Including Previously Untested Paths)

| Case | Verification | Result |
| --- | --- | --- |
| Unselected tree (right & middle) | `SP-05`, `SP-10` (both viewports) | `no-selection`, `dispatched=0`, `planRev` unchanged, no selection/Crop/Fell (**PASS**) |
| Different unselected tree or bare ground while a tree IS selected (right & middle) | `SP-06`, `REV-QM-02` | `not-selected-tree` / `no-tree`, selection kept, `planRev` unchanged (**PASS**) |
| Stationary right-click on selected tree | `SP-07` (both viewports) | Toggles Crop Tree on and off via `onCrop()`, Work Plan pending count unchanged, never approves/executes (**PASS**) |
| Stationary middle-click on selected tree | `SP-11` (both viewports) | Adds 1 Pending Fell via `onAddReference()` and removes it via `removePending()`, never approves/executes (**PASS**) |
| Mutual exclusion (Crop + middle; Pending Fell + right) | `SP-13`, `SP-14` (both viewports) | Crop + middle sends nothing and shows `recoveryFor('CropTreeRetained')`; Pending Fell + right surfaces engine `CropAlreadyPlannedForFell` refusal honestly (**PASS**) |
| Drag > 5 px (right pan, right excursion-and-return, middle dolly) | `SP-08` (43.9 px), `SP-09` (12 px return), `SP-12` (40.2 px) | Camera moves, `outcome="drag"`, zero toggle (**PASS**) |
| Inspect Cell mode | `SP-14b` (both viewports) | `outcome="mode"`, nothing changes (**PASS**) |
| Canvas-only default suppression (`contextmenu`, middle `mousedown`/`auxclick`) | `SP-05`, `SP-10`, `SP-18`, `REV-QM-01` | `defaultPrevented=true` on 2.5D canvas; `defaultPrevented=false` on `#side` for both right-click (`SP-18`) and middle-click (`REV-QM-01`) (**PASS**) |
| **Untested by writer #1: Approved Fell (middle & right) + Living tree under Approved plan** | `REV-QM-03`, `REV-QM-04`, `REV-QM-05` (`review-probes-part2.log`) | Middle-click on Approved Fell `R1-31`: no change (`planRev 2 -> 2`, `workRev 0`), shows `"Not sent: Fell R1-31 — Cancel the approved plan before editing the Work Plan."`; right-click on Approved Fell `R1-31`: engine refusal `CropAlreadyPlannedForFell` surfaced honestly; middle-click on Living `R1-26` under Approved plan: no change, shows `onAddReference` alert `"The plan is approved — Cancel the approved plan before editing the Work Plan."` (**PASS**) |
| **Untested by writer #2: Live Survey Inspection (read-only woodland)** | `REV-QM-07` (`review-probes-part2.log`) | Loaded built-in read-only plot `IPlus_Donadea_MHF_2` (`Inventory only — the survey can be inspected but not simulated`): stand map genuinely hidden (`mapHidden=true`, `canvasRect=0×0`), quick-marks blocked (`state.inspection` guard also verified at `main.js:1358`), woodland state untouched on exit (`planRev 3 -> 3`, `workRev 1 -> 1`), and normal quick-marks work after exit (**PASS**) |

---

## 6. Check 5 — Regression, Unit Test Audit, and 1,440-Tree Structural Parity

### Build & suite results (all re-run independently on `a9e9ec76`)

| Gate | Result | Evidence |
| --- | --- | --- |
| P0 Core ref (`build-p0-core-ref.sh`) | `sha256=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | Task log |
| Clean Debug build (`--no-incremental`) | **0 Warning(s), 0 Error(s)** (`.NET 8.0.133`) | Task log |
| Clean Release build (`--no-incremental`) | **0 Warning(s), 0 Error(s)** (`.NET 8.0.133`) | Task log |
| `module-graph.mjs` | **PASS: 31 modules, acyclic**, all reachable from `main.js`, 1 module script tag | Task log |
| `test-mg-units.mjs` | **MG-UNITS PASS: 72 assertions** (58 existing + 14 new `SP-U01..SP-U14`) | `review/mg-suite/view25d-management-graphics.log` |
| Mutant check on base `9169983f` | Unmodified fails at `SP-U02` (`TypeError`); optional-chaining guarded run fails **12 / 72** (`SP-U03` ratios `1.00, 1.00, 1.01`, reproducing the owner's bug) | `review/mutant-9169983f.log`, `review/mutant-9169983f-guarded.log` |
| Full `run-mg-linux.sh` | **OVERALL: PASS (143 passed, 0 failed)** — U01 `72/72`, MG `1920×1080` `47/0`, MG `1280×720` `46/0`, Selection `1920×1080` `20/0`, Selection `1280×720` `19/0`, Perf baseline + candidate PASS, all server-stop / stderr gates PASS | `review/mg-suite/view25d-management-graphics.log`, `review/run-mg-linux-stdout.log` |
| Independent review probes | `review-probes` (`1920×1080` + `1280×720` + part2 + snag): **14 PASS** across visual/clipping/cursor/quick-mark/survey-inspection checks; **1 real MINOR failure** (`REV-CUR-03` chorded buttons, Finding 1 above); zero production console/WebGL/CSP/HTTP errors | `review/probes/review-probes-*.{log,json}` |

### Audit of the 14 new unit assertions (`test-mg-units.mjs:367-433`)

- **`SP-U01..SP-U11` (meaningful, non-tautological):** Build real scenes through `buildStandScene()` and read actual Three.js `InstancedMesh` colours via `mesh.getColorAt(i, c)`, checking focal vs competitor luminance ratios (`≥ 1.6×`), focal vs base (`≥ 1.5×`), competitor vs dimmed others (`≥ 1.3×`), linear greyscale separation (`≥ 0.35`), competitor warmth (`R/B > 1.3×`), pre-competition single-click focal lift, Pending Fell hue preservation, and Crop Tree canopy-mark coexistence. (Note: in Node these read the pick-proxy procedural instanced mesh; live Chromium `SP-16` and reviewer `REV-VIS-01/02` verify the rendered asset foliage path via WebGL read-back.)
- **`SP-U12..SP-U14` (static source guards):** Regex checks on `adapter.js` and `main.js`. Live Chromium checks in `drive-selection.mjs` (`SP-05..SP-18`) and reviewer probes (`REV-QM-01..07`) supply the real runtime coverage behind all three static guards.

### 1,440-tree structural parity (`MG-13`, `1920×1080`, SwiftShader)

Baseline DLL built cleanly from `git archive 9169983f` (`review/baseline-build.log`) vs candidate `31e6ac8d`:

| Scene | Build | Trees | Draw calls | Triangles | Geom/Tex | Meshes | Instances | DOM | Frame median / p90 (ms) |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | --- | --- |
| no selection | baseline `9169983f` | 1440 | 33 | 606,434 | 42/13 | 90 | 15,962 | 19120/2 | 6367.00 / 7571.10 |
| no selection | candidate `31e6ac8d` | 1440 | 33 | 606,434 | 42/13 | 90 | 15,962 | 19120/2 | 3504.30 / 4981.00 |
| Crop Tree selected | baseline `9169983f` | 1440 | 43 | 607,386 | 47/13 | 96 | 16,092 | 19227/2 | 5884.10 / 9324.40 |
| Crop Tree selected | candidate `31e6ac8d` | 1440 | 43 | 607,386 | 47/13 | 96 | 16,092 | 19227/2 | 3321.60 / 6712.00 |
| Crop Tree selected, crowns reduced | baseline `9169983f` | 1440 | 52 | 902,682 | 47/13 | 96 | 16,092 | 19227/2 | 4875.00 / 10348.10 |
| Crop Tree selected, crowns reduced | candidate `31e6ac8d` | 1440 | 52 | 902,682 | 47/13 | 96 | 16,092 | 19227/2 | 6014.90 / 10571.50 |

Exact structural parity across every metric (`draw calls`, `triangles`, `geometries`, `textures`, `meshes`, `instances`, `DOM`). Frame-time variance is SwiftShader software-rasteriser host noise.

---

## 7. NOT TESTED & Residual Risk

- **Unity Editor / PlayMode:** NOT TESTED (out of scope — browser lab only).
- **Physical mouse, real desktop browser autoscroll/context menu, and hardware GPU:** NOT TESTED (all input is CDP-synthesised in headless Chromium with SwiftShader; Linux Chromium disables middle-button autoscroll by default, so suppression is proven via `defaultPrevented === true` on canvas events and `false` outside the canvas).
- **Live right/middle click on a selected `NaturalDead` snag or `Felled` stump:** NOT TESTED live (the Year-0 recipe had no `NaturalDead` tree in `a.trees`, and the executed stump at `f <= 0.02` was occluded by neighbouring crowns in the probe view); the non-living guard `!livingIn(areaId, treeId)` was verified by code inspection at `main.js:1363`.
- **Touch / pen input:** NOT TESTED (quick marks are mouse right/middle-button gestures).
- **Out-of-scope legacy suites** (`view25d-slice`, `view25d-assets`, `selftest.sh`, Core/Save sweeps): NOT TESTED.
- **Residual risk:** Low. The only reproduced defect is Finding 1 (`MINOR`, `adapter.js:798`: reversed-order chorded multi-button release temporarily suppresses `cursor: pointer` to `grab` until the next click). No data-loss, Work Plan mutation, Approve/Execute bypass, or visual clipping risk was found.
