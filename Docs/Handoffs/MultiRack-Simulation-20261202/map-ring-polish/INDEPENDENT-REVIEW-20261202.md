# Lane C — Independent Review: Softer Crop-Tree Gold Ring on the 2D SVG Map

## 1. Review Identity and Scope

| Field | Value |
|---|---|
| Reviewer | Gemini 4 Neon (independent review session; read-only on product code) |
| Review date (UTC) | `2026-12-02` |
| Review worktree | `/media/jer/Files/CCF-Multi-2D-CropRing-Review-20261202` |
| Review branch | `review/multi-2d-softer-crop-ring-20261202-v1` |
| Reviewed feature branch | `feat/multi-2d-softer-crop-ring-20261202-v1` (`origin/feat/multi-2d-softer-crop-ring-20261202-v1` confirmed equal) |
| Reviewed HEAD | `1e11ebc8437ca46bc4abe0739e82513fb4e9ab34` |
| Pinned base | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (`origin/integration/2d-sim` at dispatch) |
| Canonical context commit | `fc18190b976f1363f1b5d1b0881810db2f8c6e39` (latest commit touching `AGENTS.md` / `Docs/Project/` reachable from base `e2fcc768`) |
| Gates exercised | **G2 (rendered visual acceptance)** and **G3 (measurement / harness integrity)**; G4 integration not performed |
| Evidence directory | `/home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202/review/` (outside repo; capability URL withheld) |

### Reviewer Environment (Verified Live)
- **Node.js:** `v26.14.0` (dispatch note listed `v26.13.1`; observed `v26.14.0`)
- **.NET SDK:** `8.0.133` resolved inside `Tools/MultiRackSitkaP1Lab/` via `global.json` (`10.0.114` at repo root)
- **Headless Browser:** `/usr/bin/chromium` — `Chromium 156.0.8078.79 for Linux Mint` (`Chrome/156.0.8078.79`)
- **`.p0ref/SitkaLab.Core.dll` sha256:** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches pin)
- **Worktree initial state:** clean (`git status -sb` showed zero dirty/untracked files)

---

## 2. Scope, Fence, Commit Hygiene, and Contract Audit

### A. Fence Check
Command:
```bash
git diff --name-only e2fcc76812f2f82737c10a3c2844a719eaa9ec64..HEAD
```
Output:
```text
Docs/Handoffs/MultiRack-Simulation-20261202/map-ring-polish/D091-LANE-ADMISSION-20261202.md
Docs/Handoffs/MultiRack-Simulation-20261202/map-ring-polish/IMPLEMENTATION-HANDOFF.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/drive-crop-ring.mjs
Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh
```
- **Fence verdict: PASS.** Strict subset of the three authorised writable roots.
- Confirmed **zero** changes to `multi.html`, `multi.css`, `main.js`, `tutorial/**`, `panels/**`, `map/view25d/**`, `Core/**`, `wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `fixtures/**`, `build/**`, `Docs/Project/**`, or any `.meta`/binary file.
- No new dependencies, no build-config edits, no package/manifest edits.

### B. Commit Hygiene
`git log --format="%H | %an <%ae> | %s" e2fcc76812f2f82737c10a3c2844a719eaa9ec64..HEAD`:
1. `3dbd7d28825af490479baf0561d5728568f766fd` | `Claude Opus 5.5 <noreply@anthropic.com>` | `feat(multi-2d): soften Crop-Tree gold ring on the 2D SVG map`
2. `079cdfbefa88785703f6586c40ad878680cd1027` | `Claude Opus 5.5 <noreply@anthropic.com>` | `test(multi-2d): add headless crop-ring softness harness (R1-R5)`
3. `1e11ebc8437ca46bc4abe0739e82513fb4e9ab34` | `Claude Opus 5.5 <noreply@anthropic.com>` | `docs(handoff): lane C softer crop-ring implementation handoff and D-091 admission`

- 3 commits, expected author, conventional messages.
- `renderer-svg.js` diff is tight (`+20 / -5` lines, no formatting or whitespace churn).
- **Defect found:** `Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh` was committed with git mode `100644` (missing executable bit). Direct execution (`Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh ...`) fails with `Permission denied` unless invoked via `bash`.

### C. Contract and Coupling
- **9-method `MapRenderer` export contract:** Diffed `svgRenderer` export tail between `e2fcc768` and `HEAD` — **byte-identical**. Exposes the exact 9 `MAP_RENDERER_METHODS` (`mount`, `render`, `setSelection`, `focusArea`, `destroy`, `hitTestClientPoint`, `setCamera`, `getCameraState`, `setLegendExpanded`) with identical arities, plus the pre-existing `camera()` alias.
- **Zero `store` coupling:** Imports in `renderer-svg.js` remain strictly `../dom.js` and `./contract.js`. No `store` import or `store.state` access; `selectedTreeKey(frame)` reads only `frame.mapMode`, `frame.locked`, and `frame.selection`.
- **Callsite map invariant:** `Tools/MultiRackSitkaP1Lab/build/` has zero diff vs base; `s0c-renderer-callsite-map.json` retains `"directHelperCount": 0`. No new exported helpers.
- **Presentation-only:** Zero forestry arithmetic, zero `MapFrame` shape changes, zero save/determinism impact.

---

## 3. Independently Reproduced Gates

| Gate | Command | Reviewer Result |
|---|---|---|
| Build (.NET `8.0.133`) | `cd Tools/MultiRackSitkaP1Lab && TMPDIR=/tmp/opencode dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** — `26 modules, acyclic, all reachable from main.js, 1 module script tag` |
| Harness (direct exec) | `EDGE=/usr/bin/chromium TMPDIR=/tmp/opencode Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh .../review` | **FAIL (exit 126)** — `Permission denied` (`run-crop-ring.sh` mode `100644`) |
| Harness (via `bash`) | `EDGE=/usr/bin/chromium TMPDIR=/tmp/opencode bash Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh .../review` | **PASS (exit 0)** — **5/5 gates passed** (`R1`, `R2`, `R3`, `R4`, `R5`) |

Exact harness gate output from `review/run.log` (on HEAD `1e11ebc8`, `worktree dirty files 0`, `renderer-svg.js` sha256 `54876238f252b108558c8bbc5bc234a69732e43b64c0917f55e7c30f3c04d341`):
```text
PASS [1920x1080/after] R2 Starter woodland on screen with 3-4 Crop Trees marked via the UI: woodland choice "preset:fm-064-sitka-edge-broadleaves-v1", crowns drawn, Crop Trees marked via #crop-button 4, view cropTreeIds 4 [R1-53@MA-A, R1-113@MA-A, R1-170@MA-A, R1-224@MA-A], multi-lane render path=true, dialog open=false
PASS [1920x1080/after] R3 Unselected Crop-Tree rings in the soft band and the symbol really inherits it: selected=none, rendered use.crop-ring 4 vs marked 4, matched 4; computed stroke-opacity R1-53=0.46, R1-113=0.46, R1-170=0.46, R1-224=0.46 (band [0.42, 0.55]); pixel probe ring ink plain 85.47 / soft 58.02 / crisp 85.56 (soft ratio 0.679 < 0.75, crisp ratio 1.001 > 0.97), badge disc fill plain 11,22,32 vs soft 11,22,32, C glyph peak luminance plain 255 vs soft 255 (unchanged=true)
PASS [1920x1080/after] R5 Screenshot at Fit zoom with the marked Crop Trees visible: softer-crop-ring-1920x1080.png written; rings in map 4/4, ring sizes 42px 51px 50px 57px, dialog open=false
PASS [1920x1080/after] R4 Selected Crop Tree crisp, others soft, no stale strength after Close inspection: selected R1-53@MA-A (store selection R1-53, mapMode tree) ring stroke-opacity 1; others R1-113=0.46, R1-170=0.46, R1-224=0.46; after Close inspection R1-53=0.46, R1-113=0.46, R1-170=0.46, R1-224=0.46; ring count 4/4 (crisp >= 0.85)
PASS [1920x1080/after] R1 Fresh session load and run: zero console errors / CSP / 404-5xx: at load: console errors 0, CSP 0, 404/5xx 0; whole run: console errors 0, CSP 0, 404/5xx 0
RESULT [1920x1080] phase after: 5/5 gates passed
```

### Harness Integrity Audit (G3)
- Thresholds are intact and not weakened: `SOFT_MIN = 0.42`, `SOFT_MAX = 0.55`, `CRISP_MIN = 0.85`, `MIN_CROPS = 3`, `WANT_CROPS = 4`.
- Marking uses real hit-tested clicks (`document.elementFromPoint`) on living crowns and `#crop-button`, verified against `view.areas[].cropTreeIds`.
- R1 audits runtime exceptions, console errors, CSP violations, HTTP 404/5xx, and non-canceled `Network.loadingFailed` at both load and end of run (deliberate 400/409 network refusals excluded).
- Minor non-blocking harness observations:
  1. `run-crop-ring.sh` lacks `+x` (`100644`), breaking the documented invocation command.
  2. `inheritanceProbe` renders `#ccf-crop-ring` on a white card without `class="deco crop-ring"` (mitigated by `getComputedStyle(use).strokeOpacity` on real `#marks use.crop-ring`, and verified directly on the live canopy below).
  3. `R5` records ring widths in DOM paint order (`42px 51px 50px 57px`) rather than `crops` order (`R1-53=57px, R1-113=42px, R1-170=51px, R1-224=50px`).
  4. The harness only checks `1920×1080` and does not capture the minimum supported `1280×720` viewport (`multi.html:15`).

---

## 4. Independent Live Measurements (`getComputedStyle` & Transitions)

Measured independently via `review/independent-check.mjs` against a fresh server instance built from HEAD `1e11ebc8` (woodland `preset:fm-064-sitka-edge-broadleaves-v1`, 4 Crop Trees marked on Rack 1 `MA-A` via `#crop-button`, plus 1 marked on Rack 2 `MA-B` during the rack-switch test). Every rendered `#marks use.crop-ring` element's `getComputedStyle(use).strokeOpacity` was read in each state:

| State / Transition | Active Area | Selected Tree | `mapMode` / `locked` | `#selection` children | `R1-53` (`MA-A`) | `R1-113` (`MA-A`) | `R1-170` (`MA-A`) | `R1-224` (`MA-A`) | `R2-134` (`MA-B`) |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| Unselected (after Close inspection, Fit zoom) | `MA-A` | none | `tree` / `false` | 0 | **0.46** | **0.46** | **0.46** | **0.46** | — |
| Select `R1-53` | `MA-A` | `R1-53` | `tree` / `false` | 1 | **1** | **0.46** | **0.46** | **0.46** | — |
| Direct switch to `R1-113` (no Close first) | `MA-A` | `R1-113` | `tree` / `false` | 1 | **0.46** | **1** | **0.46** | **0.46** | — |
| Switch to **Inspect Cell** mode (`#mode-cell`) | `MA-A` | `R1-113` | `cell` / `false` | 0 | **0.46** | **0.46** | **0.46** | **0.46** | — |
| Return to **Select Tree** mode (`#mode-tree`) | `MA-A` | `R1-113` | `tree` / `false` | 1 | **0.46** | **1** | **0.46** | **0.46** | — |
| Map **locked** (`api.lockCommands`) | `MA-A` | `R1-113` | `tree` / `true` | 0 | **0.46** | **0.46** | **0.46** | **0.46** | — |
| Unlocked (re-rendered) | `MA-A` | `R1-113` | `tree` / `false` | 1 | **0.46** | **1** | **0.46** | **0.46** | — |
| Area switch to Rack 2 (`MA-B`, click crown) | `MA-B` | `R2-134` | `tree` / `false` | 1 | **0.46** | **0.46** | **0.46** | **0.46** | — |
| Mark `R2-134` as Crop Tree on Rack 2 | `MA-B` | `R2-134` | `tree` / `false` | 1 | **0.46** | **0.46** | **0.46** | **0.46** | **1** |
| Switch back to Rack 1 (`MA-A`, click `R1-53`) | `MA-A` | `R1-53` | `tree` / `false` | 1 | **1** | **0.46** | **0.46** | **0.46** | **0.46** |
| Close inspection (`#inspect-close`) | `MA-A` | none | `tree` / `false` | 0 | **0.46** | **0.46** | **0.46** | **0.46** | **0.46** |
| 1280×720 Fit zoom (unselected) | `MA-A` | none | `tree` / `false` | 0 | **0.46** | **0.46** | **0.46** | **0.46** | **0.46** |

- **Deselect / direct switch / area switch result:** PASS — zero stale crisp strength in any transition.
- **Cross-rack same-ID isolation:** Real tree IDs include rack prefixes (`MA-A-0053`, `MA-B-0134`), and a direct synthetic `svgRenderer.render` test placing identical `treeId: "DUP-0001"` (`isCrop: true`) on both `MA-A` and `MA-B` with selection `{ kind: 'tree', areaId: 'MA-A', id: 'DUP-0001' }` rendered `MA-A` at **`1`** and `MA-B` at **`0.46`**. Confirmed.
- **Locked and non-Select modes judgement:** **Acceptable.** In both `mapMode !== 'tree'` (Inspect Cell, Plant, Spot Clear) and `frame.locked === true`, `renderer-svg.js` also clears `#selection` (`inspectMarks`/`referenceMarks`, `selectionLayerChildren === 0`) and the spacing ring. Keeping the Crop-Tree ring crisp **only** when the active selection brackets are rendered is consistent and does not contradict "crisp when actively selected".

---

## 5. Single-Area Coverage (Two Distinct Paths Checked)

1. **Legacy single-area page `/s/<cap>/` (one 30×30 m area):**
   - Navigated in live Chromium (`review/single-area-root-page.png`), clicked living crowns, and marked 2 Crop Trees via `#crop-button` (3 total `.crop-ring` elements including the legend swatch).
   - **Finding:** `/s/<cap>/` is served from `Tools/MultiRackSitkaP1Lab/src/Ui/wwwroot/` (`index.html`, `app.js`, `app.css`), which is explicitly **outside** this lane's writable fence (`wwwroot/**` must remain untouched). It does **not** load `renderer-svg.js` and has no `#ccf-crop-ring` symbol; it renders a plain blue `<circle class="crop-ring">` (`stroke: rgb(70, 130, 230)`, `stroke-opacity: 1`). Therefore the soft gold ring change does not apply to `/s/<cap>/`, which is expected given the lane scope ("on the `/multi` 2D SVG map") and fence.
2. **`renderer-svg.js` single-area render path (`renderMap`, line 484, `useMultiLaneLayout === false`):**
   - Custom Woodland Builder enforces `cwb-lanes` `min="2"` (`max="8"`), and every preset has ≥2 racks, so `renderMap` is not currently reachable via the `/multi` New Woodland UI.
   - Verified directly in Chromium by invoking `svgRenderer.render()` with `useMultiLaneLayout: false` and 2 marked Crop Trees (`SA-1-0001`, `SA-1-0002`, `multiLane === false`):
     - Unselected: `[0.46, 0.46]`
     - Select `SA-1-0001`: `[1, 0.46]`
     - Switch to `SA-1-0002`: `[0.46, 1]`
     - Inspect Cell mode: `[0.46, 0.46]`
     - Locked mode: `[0.46, 0.46]`
     - After deselect: `[0.46, 0.46]`
   - **Result:** PASS.

---

## 6. Inheritance Proof (Direct Real-Canopy Pixel Comparison)

**Method:** Beyond the harness's white-card probe, `review/pixel-audit.mjs` decoded the 1920×1080 PNGs directly and compared `baseline-crop-ring-1920x1080.png` (opacity `1.0`) against our freshly captured `review/softer-crop-ring-1920x1080.png` (`stroke-opacity="0.46"`):

- **Reviewer vs implementer screenshot diff:** `0` differing pixels across all `1920 × 1080 = 2,073,600` pixels (byte-identical render).
- **Spatial isolation (baseline vs after):** `2,619` changed pixels strictly inside the 4 Crop-Tree ring footprints; **`0` changed pixels outside them** across the entire 1920×1080 viewport.
- **Gold-stroke pixels (`lum(baseline) > lum(after) + 10`) on the real canopy:**

| Crop Tree | Ring Width (1920×1080) | Changed px | Gold-Stroke px | Baseline Mean Lum | After `0.46` Mean Lum | Lum Ratio | Max Pixel Lum Delta | Local Canopy Mean Lum | After Mean RGB (all changed px) | `C` Badge Peak Lum (Base → After) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| `R1-53` | 57 px | 797 | 513 | 134.3 | 83.7 | 0.623 | 104.8 | 60.3 | `(68.6, 76.2, 47.4)` | `255.0 → 255.0` |
| `R1-113` | 42 px | 489 | 311 | 109.3 | 72.3 | 0.661 | 88.8 | 65.4 | `(62.3, 72.4, 45.1)` | `211.8 → 211.8` |
| `R1-170` | 51 px | 680 | 416 | 126.1 | 82.5 | 0.654 | 102.9 | 67.2 | `(74.3, 81.3, 48.5)` | `230.7 → 230.7` |
| `R1-224` | 50 px | 653 | 444 | 121.8 | 75.2 | 0.617 | 102.2 | 48.9 | `(62.1, 67.8, 48.9)` | `224.4 → 224.4` |

**Result:** Inheritance is **genuinely proven on the real canopy**. The `#ccf-crop-ring` strokes visibly soften by ~34–38% luminance while the white `C` badge peak luminance and every pixel outside the 4 rings remain completely unchanged.

---

## 7. Zoomed-Out Distinguishability Judgement (Requirement 3 — Implementer's Open Condition)

**Answer: NO — at `CROP_RING_SOFT_OPACITY = '0.46'`, the rings are too faint at Fit zoom to reliably read as gold Crop markers.**

**Basis (visual inspection + pixel measurements):**
1. **1920×1080 Fit zoom (`softer-crop-ring-1920x1080.png`, `before-after-zoom-crop.png`, `review/ring-crops-3x.png`):**
   - Because `#ccf-crop-ring` uses `stroke-width="4.5"` (outer) and `3.2` (inner) in a `256`-unit viewBox, at Fit zoom (42–57 px ring width) both strokes are already sub-pixel (`0.53–1.00 px`), so browser anti-aliasing reduces effective coverage before `stroke-opacity="0.46"` is applied. Softening the dark `#06111d` backing halo to `0.46 × 0.88 = 0.405` simultaneously removes the dark edge contrast that separates gold from Sitka needles.
   - Across all 4 rings, the mean RGB of the ring pixels shifts from warm gold (`R > G`, e.g., `112, 105, 63` on `R1-53`) to desaturated olive-green (`G > R`, e.g., `69, 76, 47` on `R1-53` and `62, 72, 45` on `R1-113`).
   - On **`R1-113`** (42 px, over needles and a dark canopy gap), the gold stroke mean luminance is only `72.3` against a local canopy mean of `65.4` (+6.9 delta). By eye at Fit zoom, the circular ring around `R1-113` nearly disappears and the tree is mainly located only by spotting the tiny black/white `C` dot first.
2. **1280×720 Fit zoom (`review/softer-crop-ring-1280x720.png`, minimum supported desktop viewport per `multi.html:15`):**
   - At 1280×720, rings shrink to `28–36 px` (`R1-113 = 28 px`, `R2-134 = 31 px`). At `0.46`, all 5 rings practically dissolve into the canopy; without knowing coordinates in advance, `R1-113` and `R2-134` cannot be reliably distinguished as gold Crop markers.
3. **In-memory calibration at `0.54` (`review/inmemory-preview-054-1920x1080.png`, zero repo edits):**
   - Raising the single constant within the authorised `<= 0.55` band to **`0.54`** restores warm gold hue (`R > G` on `R1-53`, `R1-170`, `R1-224`: mean RGB `(95.2, 93.5, 57.5)`, `(92.6, 91.8, 57.6)`, `(86.6, 85.0, 57.1)`) and lifts `R1-113` gold-stroke luminance from `72.3` to `78.1`, making all 4 rings clearly readable as subtle gold Crop markers at Fit zoom while staying ~30–33% softer than the `1.0` baseline and keeping a strong jump to `1.0` when selected.

---

## 8. Evidence Integrity Audit (§3D)

- **Required deliverable screenshot:** `/home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202/softer-crop-ring-1920x1080.png` exists, is `1920 × 1080` 8-bit RGB non-interlaced PNG, non-blank/non-mocked (pixel-identical to reviewer's fresh capture), and shows Rack 1 & Rack 2 at Fit zoom with 4 marked Crop Trees (`R1-53`, `R1-113`, `R1-170`, `R1-224`) over the canopy, no selection, and no dialog covering the map.
- **Secret / capability URL redaction:** `grep -rnE '/s/[0-9a-f]{64}/|127\.0\.0\.1:[0-9]+'` returned **0 matches** across both `/home/jer/Development/CCF-Multi-2D-CropRing-Evidence-20261202/` and `review/`.
- **Before/after attribution:** Verified real in `run.log` and JSON summaries — baseline ran on `e2fcc768` (`renderer-svg.js` sha256 `ed620f3c...`, opacity `1` everywhere); final after ran on clean `079cdfbe` (`renderer-svg.js` sha256 `54876238...`, `worktree dirty files 0`, opacity `0.46` / `1`).
- **Disclosed flake and extra `after` run in `run.log`:** Adequately disclosed in `IMPLEMENTATION-HANDOFF.md` §7–§8 and does **not** undermine the evidence. The earlier uncommitted `after` run (`01:09:41Z`, `dirty files 2`) ran on the exact same `renderer-svg.js` sha256 (`54876238...`), produced identical 5/5 PASS results, was followed by a clean committed run (`01:11:30Z`, `dirty files 0`), and was reproduced identically by this review on `1e11ebc8`.

---

## 9. Defects, Gaps, and Deviations Found

1. **[Blocking — G2 Visual Acceptance] Soft ring opacity `'0.46'` is too faint at Fit zoom:** At 1920×1080 Fit zoom `R1-113` nearly vanishes and all 4 rings lose their warm gold hue (`G > R` olive bleed-through); at the minimum supported 1280×720 desktop viewport (`multi.html:15`, untested by implementer), all 5 rings practically disappear into the canopy. **Fix:** raise `CROP_RING_SOFT_OPACITY` in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js` (line 98) from `'0.46'` to `'0.54'` (inside `[0.42, 0.55]`).
2. **[Blocking — G3 Harness Usability] `run-crop-ring.sh` is not executable:** Committed as git mode `100644`, so the documented command (`Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh <evidence-dir>`) fails with `Permission denied` unless prefixed with `bash`. **Fix:** `chmod +x` (commit mode `100755`) on `Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh`.
3. **[Non-blocking observation] Single-area scope clarification:** The legacy single-area page `/s/<cap>/` (`wwwroot/`) is outside the lane fence and uses a blue `<circle class="crop-ring">`, not `renderer-svg.js`. Meanwhile, `renderer-svg.js`'s `renderMap` single-area path is unreachable via the `/multi` UI because Custom Woodland Builder requires `lanesMin = 2`, though direct `svgRenderer.render` verification confirmed line 484 behaves identically to the multi-lane path.
4. **[Non-blocking observation] Minor harness polish notes:** `drive-crop-ring.mjs` tests only 1920×1080 (not 1280×720), its `R5` width list prints in DOM paint order rather than `crops` order, and its white-card `inheritanceProbe` omits `class="deco crop-ring"` (mitigated by `getComputedStyle` on the live rings).

---

## 10. Integration Decision

```
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G2 (rendered zoomed-out visual acceptance) and G3 (harness script executability)
Reviewed branch: feat/multi-2d-softer-crop-ring-20261202-v1
Reviewed HEAD: 1e11ebc8437ca46bc4abe0739e82513fb4e9ab34
Context commit: fc18190b976f1363f1b5d1b0881810db2f8c6e39 (pinned base e2fcc76812f2f82737c10a3c2844a719eaa9ec64)
Reasons:
- Fence, 9-method MapRenderer contract, zero store coupling, build (0/0), module-graph (PASS), harness logic (5/5 PASS via bash), live selection/deselect/area-switch/lock/cross-rack isolation, and real-canopy stroke-opacity inheritance all verified clean.
- Requirement 3 (zoomed-out distinguishability at Fit zoom, the implementer's own open Condition) is NOT satisfied at CROP_RING_SOFT_OPACITY = '0.46': at 1920x1080 Fit zoom the gold hue washes into olive-green (G > R) and R1-113 (42 px, mean lum 72.3 vs 65.4 local canopy) nearly disappears into foliage/gaps; at the documented minimum 1280x720 viewport (untested by implementer), rings shrink to 28-36 px and become nearly invisible.
- Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh was committed with file mode 100644 (not executable), causing direct invocation as documented to fail with Permission denied (exit 126).
Required fixes / remaining gates:
- Tune the single constant CROP_RING_SOFT_OPACITY in Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js from '0.46' to '0.54' (still within the authorised [0.42, 0.55] band; visually verified in-memory to restore warm gold readability at Fit zoom while staying ~30-33% softer than 1.0).
- Set executable bit (git mode 100755) on Tools/MultiRackSitkaP1Lab/tests/map-ring-polish/run-crop-ring.sh.
- Re-run dotnet build, module-graph, and run-crop-ring.sh (direct invocation) after the bounded repair, regenerate softer-crop-ring-1920x1080.png (and optionally 1280x720), and pass a quick G2/G3 re-check before G4 integration.
Integration target: integration/2d-sim (NOT performed by reviewer)
Integrated HEAD: <none — reviewer does not integrate>
Post-integration verification:
- After bounded repair approval and G4 merge into integration/2d-sim, re-verify dotnet build (0/0), module-graph PASS, and direct execution of tests/map-ring-polish/run-crop-ring.sh on the integrated HEAD.
```
