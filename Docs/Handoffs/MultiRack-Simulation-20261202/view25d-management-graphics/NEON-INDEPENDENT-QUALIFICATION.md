# NEON INDEPENDENT QUALIFICATION — Angled 2.5D management graphics (CCF-2D-25D-MARKERS-20261202)

## Verdict

**VERDICT: NEEDS CHANGES**

- **Blockers:** 0
- **Major findings:** 1 (**MG-10 expired shelter visual readability at Year 9** — grown opaque sapling cone buries 69% of the ground `X` radial span including its centre and swallows the `0.72 m` broken tube, rendering as 4 disconnected dark stubs rather than a readable broken/weathered tube + `X` in colour and greyscale at both 1920×1080 and 1280×720).
- **Minor findings:** 3 (stale pre-MG-01 unit test assertion in `tests/view25d-slice/test-species-geometry.mjs:134`; hover pill remains active in `Inspect Cell` / non-tree modes; 5-row vertical stack in `.ov-top-left` overlaps upper-left stand framing and `40 m` ruler label at 1280×720 Fit).
- **Nits / Observations:** 1 (test-only CSS `filter: grayscale(1)` compositor quirk hiding fixed overlay pills in `04`/`06` captures).

Candidate integrity, allowlist compliance, byte-identical asset payload, zero JS forestry/money/competition/expiry math, trunk sync fidelity, clean Debug/Release builds, module-graph integrity, MG-01..MG-09, MG-11..MG-13, and dense-stand performance parity are **all verified PASS**. Routing back to the sole implementation writer (Opus 5.5) for a targeted MG-10 visual repair (and optional minor cleanups if authorised), followed by independent Neon re-verification on the exact new candidate commit.

---

## Reviewer identity & route

- **Role:** Independent Tier 2 reviewer and tester (read-only on production source; no repair, merge, rebase, or force-push).
- **Provider / Model / Thought level:** Google / **Gemini 4 Neon (High)**, executed via Antigravity harness in T3 Code (`gemini-4-neon`). Independent provider and thread from implementer (Claude Opus 5.5).
- **Review worktree:** `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-Review-20261202` (detached at exact candidate; branched to `docs/multi-2d-view25d-management-graphics-review-20261202-v1` only to publish this report).
- **Host / Toolchain:** Linux `7.0.0-42-generic` (Ubuntu 24.04 x86_64), Intel Core i5-6300HQ (4 CPUs @ 2.30 GHz), 15 GiB RAM; `.NET SDK 8.0.133` (via `global.json`, SDK 10 not used); `Node v26.14.0`; Playwright `Google Chrome for Testing 148.0.7778.96` headless; WebGL2 renderer = `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` (**software rendering, no real GPU**).
- **Evidence root (outside repo):** `/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/review/`

---

## Candidate & authority SHAs

| Item | Verified SHA |
| --- | --- |
| **Final HEAD under review** | `8f89f7f33ed1756930725f107cc5a2b189cab22e` |
| Implementation commit | `05c4356a37ae71c0554a6b482d50457741b4a71e` |
| Sync merge commit (parents `cdedf5a` + `19a35db0`) | `cadeff6aa18e81812a6c1619d46a73af1a6b306c` |
| Feature base before work | `cdedf5a284269c65cda4f9e6a0b7983dd2671578` |
| Trunk pulled one-way (`origin/integration/2d-sim`) | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` |
| Protected `origin/main` (untouched) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Spec quartet & packet authority | `05f04be6a00bd0839290a06aa3b3d0a54c422d6e` |
| Claim | https://github.com/jermur788/CCF/issues/901 |

---

## A. Candidate integrity (PASS)

1. **History & merge parents:** `8f89f7f3` → parent `05c4356a` → parent `cadeff6a` → parents `cdedf5a2` + `19a35db0`. One-way merge verified (`git merge-base --is-ancestor` confirmed for both parents). `8f89f7f3` adds only `OPUS-IMPLEMENTATION-RESULT.md` on top of `05c4356a`.
2. **Allowlist (`git diff --name-status cadeff6a..8f89f7f3`):** 11 files, all strictly inside the released allowlist:
   - `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-management-graphics/OPUS-IMPLEMENTATION-RESULT.md` (A)
   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` (M, +3 lines: `speciesLabel: speciesLabel(sp)`)
   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (M)
   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` (M, handwritten sections only, all edits above line 3857)
   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` (M)
   - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` (M)
   - `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/{drive-mg.mjs,mg-cdp.mjs,perf-mg.mjs,run-mg-linux.sh,test-mg-units.mjs}` (A)
3. **Protected files & embedded asset payload:**
   - `geometry.js` suffix from `const ASSET_PAYLOAD_META` (3,359,283 bytes): byte-identical SHA-256 `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017` across `cdedf5a`, `cadeff6a`, `05c4356a`, and `8f89f7f3`.
   - Generated block (`BEGIN..END GENERATED ASSET PAYLOAD`, 3,359,718 bytes): verified byte-identical (`a6cc013cd73d…`) by both `test-mg-units.mjs` and `test-asset-geometry.mjs`.
   - `src/Ui/multi/map/view25d/assets/**`, `src/Ui/multi/map/view25d/vendor/**`, `src/Ui/MultiRoutes.cs`, `src/Ui/SitkaP1.Ui.csproj`: zero diff from `cdedf5a`.
   - `src/Ui/multi/map/renderer-svg.js`, `src/Ui/multi/store.js`: zero diff from `19a35db0`.
4. **No new runtime modules / deps / JS simulation math:**
   - `node build/2d-gate/module-graph.mjs`: PASS — 31 modules, acyclic, all reachable from `main.js`, 1 module script tag.
   - Manual line-by-line audit of `git diff cadeff6a 05c4356a` across `geometry.js`, `adapter.js`, `main.js`: zero external URLs/CDNs, zero imports from `store.js`/`api.js`/`commands.js`, zero forestry/money/competition/eligibility/expiry arithmetic (`expiryYear` is only copied into read-only diagnostics, shelter state reads `sh.isEffective === true` exclusively).
5. **Protected remote branches:** `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, `origin/integration/2d-sim` = `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` — untouched.

---

## B. Sync fidelity vs trunk `19a35db0` (PASS)

Inspected `git diff 19a35db0 8f89f7f3` across `main.js`, `multi.html`, and `multi.css`:
- `main.js`: strictly additive 2.5D switcher, lazy `import('./map/view25d/adapter.js')`, 3D item fields (`speciesLabel`, `xM`, `zM`, `elevationM`, `dbhCm`, `heightM`, `crownBaseM`, `lifeState`), `FOCUS_AREA` / `SELECT_TREE` / `PROPOSE_GROUND_POINT` intents, and switcher click wiring. Zero trunk functionality dropped.
- `multi.html`: strictly additive `#view25d-host`, `#view-switch` (`[ 2D Map | 2.5D Stand ]` pill in `.ov-top-left`), `#view25d-tools` (`Reduce crown opacity`, hidden until 2.5D mounts), `#view25d-notice` in `.ov-top-centre`.
- `multi.css`: strictly additive rules appended at end of file.

Live browser verification on candidate `8f89f7f3`:
- **Floating tutorial + gold next-action highlight + competitor gate** (`tests/floating-tutorial-ux/drive-floating-tutorial.mjs` at 1920×1080 and 1280×720): **PASS (82/82)** — G1 (9/9), G2 (17/17), G3 (13/13), G4 (2/2) at each viewport. Visually verified (`sync-tutorial/competitor-gate-locked-vs-unlocked-1280x720.png`).
- **Softer 46% 2D gold crop ring** (`tests/map-ring-polish/run-crop-ring.sh` at 1920×1080 and 1280×720): **PASS (10/10, exit 0 both viewports)** — unselected `stroke-opacity: 0.46`, selected `1.0`, crisp `C` badge intact. Visually verified (`sync-crop-ring/softer-crop-ring-1920x1080.png`).
- **Legacy full-screen layout driver** (`tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs`): **NOT RUNNABLE on trunk (pre-existing)** — failed with `FAIL FATAL timed out waiting for first load: map drawn` because the script predates trunk's blank start screen (`b2ea9789`) and waits for `#crowns` without creating a woodland first (same pre-existing cause affecting `drive-view25d-slice.mjs` and `drive-view25d-assets.mjs`). Full-screen map-first layout, floating controls, right-panel collapse/expand, and viewport resize were independently verified on live 2D and 2.5D stands in `drive-mg.mjs` (MG12-02) and our edge probe `P-04` (PASS).

---

## C. Commands run & check counts

All builds and suites ran from `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-Review-20261202/Tools/MultiRackSitkaP1Lab` with `.NET SDK 8.0.133` and `Node v26.14.0`:

| Check / Command | Result | Counts |
| --- | --- | --- |
| `TMPDIR=/tmp bash build/build-p0-core-ref.sh` | **PASS** | `SitkaLab.Core.dll` sha256 `9a99f781…34b3` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` | **PASS** | 0 Warning(s), 0 Error(s) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | **PASS** | 0 Warning(s), 0 Error(s) |
| `node build/2d-gate/module-graph.mjs` | **PASS** | 31 modules, acyclic, all reachable, 1 script tag |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | **PASS** | 30 / 30 assertions |
| `node tests/view25d-slice/test-log-orientation.mjs` | **PASS** | 8 bearings + 5 non-finite + slope |
| `node tests/view25d-assets/test-asset-geometry.mjs` | **PASS** | 38 / 38 assertions |
| `node tests/view25d-assets/test-asset-log-orientation.mjs` | **PASS** | 7 / 7 assertions |
| `node tests/view25d-slice/test-species-geometry.mjs` | **FAIL (Finding 2, MINOR)** | Fails at line 134 (`cropHalos=1`, legacy test expects pre-MG-01 `2`) |
| `EDGE=$CHROME VIEWPORT=1920x1080 bash tests/map-ring-polish/run-crop-ring.sh … after` | **PASS** | 5 / 5 gates (R1–R5) |
| `EDGE=$CHROME VIEWPORT=1280x720 bash tests/map-ring-polish/run-crop-ring.sh … after` | **PASS** | 5 / 5 gates (R1–R5) |
| `CHROME=$CHROME node tests/floating-tutorial-ux/drive-floating-tutorial.mjs … 1920x1080 1280x720` | **PASS** | 82 / 82 checks |
| `EDGE=$CHROME node tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs …` | **NOT RUNNABLE (pre-existing)** | Timed out on trunk blank-start screen |
| Independent `cadeff6a` baseline build (`git archive cadeff6a` → `dotnet build -c Debug --no-incremental`) | **PASS** | 0 Warning(s), 0 Error(s) |
| `BASELINE_DLL=/tmp/ccf-neon-baseline-cadeff6a/bin/sitkap1-ui.dll bash tests/view25d-management-graphics/run-mg-linux.sh …/review/mg-run` | **PASS (automated)** | 85 / 85 checks (U01 1, 1920×1080 37, 1280×720 37, server Z01/Z02 8, perf 2) |
| Independent edge-case & visual-gap probe (`…/review/probe-edge-cases.mjs`) | **9/10 PASS** *(1 test-selector mismatch in P-02; all real behaviours verified)* | P-01, P-03..P-10 PASS; P-02 core assertions PASS (`use.crop-ring` parent selector mismatch only) |

---

## D. Tier 2 MG-01..MG-13 matrix assessment

| Row | Automated | Visual / Probe | Verdict | Notes |
| --- | --- | --- | --- | --- |
| **MG-01** | PASS (`MG01-01/02`) | PASS (`01`, `02`, `03`, `15`, `probe-01`) | **PASS** | Soft gold `#f5d57a` halo, ring stroke `0.46` unselected / `1.0` selected, crisp `C` beside footprint, composite `areaId + treeId` key isolates same-ID trees across racks. |
| **MG-02** | PASS (`MG02-01/02`, `MG12-04`) | PASS (`02`, `03`, `13`, `probe-01`) | **PASS** | True 10 m **radius** ground circle on flat (max err `4.55e-5 m`) and slope (max rad err `4.55e-5 m`, plane height err `0.0000 m`), clears on deselect/mode change, zero JS eligibility. |
| **MG-03** | PASS (`MG03-01/02`) | PASS (`02`, `03`, `probe-01`, `P-06`) | **PASS** | Exact engine `topFive` list; neutral dotted ring + thin straight line vs draft/pending dashed vs approved solid; clears on selection/mode change; 0-competitor Crop Tree (`P-06`) handled cleanly. |
| **MG-04** | PASS (`MG04-01..04`) | PASS (`02`, `14`, `P-05`) | **PASS** *(see Minor Finding 3)* | Crisp white corner brackets; single reusable `.view25d-hover` species-first pill (`Sessile oak · R1-1`), clamped, clear of tip, no raw IDs; 60 px drag orbits cleanly; bare-ground click announces without dropping selection. Minor: hover still fires in `Inspect Cell` mode. |
| **MG-05** | PASS (`MG05-01..07`) | PASS (`03`, `04`, `15`, `probe-01/02`) | **PASS** | Real Pending → Approved → Execute → Advance + reload for Fell and Prune; zero state mutation at Pending/Approve; Pending dashed amber + clock vs Approved solid pale-blue + check both visually verified in colour & greyscale at both sizes; Execute removes marks immediately, truthful stumps/pruned Crop Tree & History persist across Advance + reload. |
| **MG-06** | PASS (`MG06-01/02`) | PASS (`01` vs `02`, `05` vs `03`) | **PASS** | Starts opaque on every mount; reversible; applies to procedural crowns + asset foliage across LOD0/1/2 with scaled `alphaTest`; 48-point pick grid & GPU memory unchanged; whole-symbol occlusion active while opaque (`4` hidden in 3-rack stand, `33` hidden in 1,440-tree stand). |
| **MG-07** | PASS (`MG07-01`) | PASS (`07`, `13`, `probe-03`) | **PASS** *(see Minor Finding 4)* | True engine rack borders, upright 5 m ticks / 10 m labels anchored to active rack west edge (follows rack switch to Rack 2 in `P-08`). Minor: 5-row `.ov-top-left` stack overlaps upper-left framing at 1280×720. |
| **MG-08** | PASS (`MG08-00..03`) | PASS (`08` both sizes) | **PASS** | Zero moisture drawn when none supplied; 312/312 custom moisture cells + bramble/bracken 2.5 m polygons match store exactly, clipped to real polygons, supplied cover drives alpha only, distinct patterns. |
| **MG-09** | PASS (`MG09-01..03`) | PASS (`10`, `P-07`) | **PASS** | Supplied centre and radius (`0.5642 m`), 0 seedlings inside executed fixture; full-cell `ClearUndergrowth` stays a separate 2.5 m cell outline sparing juveniles; contradicting payload (`P-07`) draws both genuine seedlings AND surfaces both in `management.spot.seedlingConflicts`. |
| **MG-10** | PASS (`MG10-01/02`) | **FAIL (`11`, `12`, `P-09`)** | **FAIL (MAJOR — Finding 1)** | Active Year 0 shelter (`09`) reads cleanly, and engine `isEffective` governs Years 0–9 with zero JS expiry math (last active Year 8, first expired Year 9). **However**, visually in Year 9 (`11`/`12` both sizes, colour & greyscale), the grown opaque sapling cone (`1.73 m` tall, base radius `0.454 m`) buries 69% of the `X` radius (including its entire crossing centre) and swallows the `0.72 m` broken tube, leaving 4 disconnected dark stubs — unreadable as a broken tube + `X`. |
| **MG-11** | PASS (`MG11-01/02`) | **PARTIAL (due to Finding 1)** | **NEEDS CHANGES (MG-10 X)** | Crop `C`, white brackets, dotted/dashed/solid rings, clock/check/Fell/Prune pills, and natural wording all pass with 0 overlaps / 0 misattributions at both sizes in colour and greyscale (`04`, `06`, `probe-02`). Expired `X` fails greyscale readability due to Finding 1. |
| **MG-12** | PASS (`MG12-01..06`) | PASS (`P-02..P-05`, `P-10`) | **PASS** | 9-method contract, lazy 2D load (0 view25d/Three.js requests), state preserved across 2.5D↔2D switches (including with active selection/badges/hover and 5 rapid double-clicked cycles), GPU memory identical across mounts, WebGL-off graceful fallback, offline local-only, 0 console/CSP/network/GL errors. |
| **MG-13** | PASS (`perf-mg.mjs`, independent baseline) | PASS | **PASS (SwiftShader only)** | 1,440 drawn trees (≥1,300); baseline vs candidate timings within noise (`-0.8%` / `+0.15%`); `+1` host DOM node; embedded asset payload untouched. No real-GPU measurement exists. |

---

## E. Independent MG-13 dense-stand performance (`cadeff6a` vs `8f89f7f3`)

Independently rebuilt `cadeff6a` from `git archive` (did not rely on `/tmp/ccf-mg-baseline-bin/`). Same fixture (120 × 120 m, 2 racks, age 40, 1,000 stems/ha, 20% oak / 20% beech, seed `20261202`), same management state (12 Crop Trees + 24 Pending Fells), same Fit camera (`zoom 1.0`, `polar 40°`, `azimuth 22°`), 1920×1080, 24 GPU-synced frames, SwiftShader WebGL2 (**software rasterisation, no real GPU**):

| Build / State | Trees | Draw calls | Triangles | Geo / Tex | Meshes | Instances | DOM all / host | Frame median / p90 / p99 (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline `cadeff6a`, no selection | 1,440 | 30 | 610,320 | 41 / 12 | 89 | 15,960 | 19,116 / 1 | 2149.40 / 2230.10 / 2584.70 |
| Candidate `8f89f7f3`, no selection | 1,440 | 33 | 606,434 | 42 / 13 | 90 | 15,962 | 19,119 / 2 | 2131.40 / 2201.20 / 2217.90 |
| Baseline `cadeff6a`, Crop Tree selected | 1,440 | 31 | 610,516 | 42 / 12 | 90 | 15,964 | 19,223 / 1 | 2134.50 / 2231.70 / 2331.20 |
| Candidate `8f89f7f3`, Crop Tree selected | 1,440 | 42 | 607,386 | 46 / 13 | 95 | 15,974 | 19,226 / 2 | 2137.60 / 2193.40 / 2558.30 |
| Candidate `8f89f7f3`, selected + reduced crowns | 1,440 | 51 | 902,682 | 46 / 13 | 95 | 15,974 | 19,226 / 2 | 2304.50 / 2350.00 / 2380.80 |

Notes:
- Opaque default performance is statistically indistinguishable from baseline (`-0.84%` unselected, `+0.15%` selected), with `+3` / `+11` draw calls, `+1` texture (badge atlas), and `+1` host DOM node (reusable hover pill).
- Optional `Reduce crown opacity` adds `+9` draw calls and `+295,296` triangles (`+7.8%` median frame time in SwiftShader) because Three.js renders double-sided transparent foliage batches in two passes (back faces then front faces); acceptable for an optional inspection toggle, off by default.
- **Software-renderer limit:** SwiftShader runs ~2.1–2.3 s/frame at 1,440 trees; **no real-GPU number exists** and no real-GPU FPS claim is made.

---

## F. Findings (with severity, locations, and evidence)

### 1. [MAJOR] MG-10 expired shelter (`X` and broken tube) is obscured by the grown sapling cone and unreadable at Year 9
- **Files:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:1641-1642, 1702` (`unitSapling` cone flush with ground, opaque `materials.sapling`)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3288-3348` (`saplings`, `brokenTubes`, `xMarks`)
- **Evidence:**
  - Independent captures: `mg-run/11-shelter-expired-reduced-1920x1080.png`, `mg-run/12-shelter-expired-reduced-greyscale-1920x1080.png`, `mg-run/11-shelter-expired-reduced-1280x720.png`, `mg-run/12-shelter-expired-reduced-greyscale-1280x720.png` (and matching builder captures `candidate/11-*`, `candidate/12-*`).
  - Quantitative probe `P-09` (`review/probe/probe-results.json`): at Year 9 (first expired year, `expiryYear = 9`), the sessile oak sapling has `saplingHeightM = 1.73 m`, giving an opaque ground-flush cone base radius of `0.454 m`. The flat ground `X` (`y = groundY + 0.05`, radius `0.658 m`) has **69% of its radial span — including its entire central intersection — buried inside the opaque sapling cone**, leaving only 4 disconnected dark stubs around the cone edge. The broken tube (`h = 0.72 m`, `tilt = 0.42 rad`, `tubeR = coneRadiusAt(0.72) * 1.1`) is less than half the sapling height and narrower than the lower cone, so it is swallowed and unreadable.
- **Why Major:** Shelter expiry only occurs at 8+ years when planted saplings have grown well above initial height. As implemented, MG-10's observable requirement (*"expired (8+ yr) broken/weathered plus X, clearly distinct in greyscale; X and geometry readable"*) fails visually on real gameplay fixtures in both colour and greyscale at both desktop viewports.
- **Suggested fix direction (for sole writer Opus 5.5):** Make both the broken weathered shelter and the `X` clearly readable alongside/around a grown Year 8+ sapling (e.g., render an expired-shelter `X` billboard via the existing `badgeAtlas` beside the footprint and/or offset/size the broken slumped tube + leaning stake outside the sapling cone base, or give saplings a short stem clearance beneath the foliage cone).

### 2. [MINOR] Stale pre-MG-01 assertion in `tests/view25d-slice/test-species-geometry.mjs:134`
- **File:** `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs:134`
- **Evidence:** Running `node tests/view25d-slice/test-species-geometry.mjs` on candidate `8f89f7f3` fails with `AssertionError: deadwood + crop markers built (stumps=1, snags=1, logs=1, branches=3, cropHalos=1)` (expects pre-MG-01 `cropHalos === 2`, which included the now-retired canopy-top halo).
- **Note:** Out of allowlist for this task; escalate to 2D Manager to authorise updating `test-species-geometry.mjs:134` (and legacy blank-start drivers).

### 3. [MINOR] 2.5D tree hover pill remains active in non-tree map modes (`Inspect Cell`, etc.)
- **File:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:426-439, 486-495`
- **Evidence:** Probe `P-05` (`review/probe/probe-results.json`): in `Inspect Cell` mode (`#mode-cell`), hovering a crown still displays `.view25d-hover` (`Sessile oak · R1-9`), even though `hitTestClientPoint` (`adapter.js:369`) ignores tree hits when `mapMode !== 'tree'`. Guarding `runHover` on `lastFrame.mapMode === 'tree'` would keep hover and click targeting consistent.

### 4. [MINOR] Top-left floating pill stack reaches 5 rows in 2.5D, overlapping upper-left stand framing at 1280×720
- **Files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:545-553`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1338-1340`
- **Evidence:** Visually observed in `mg-run/07-overview-fit-1280x720.png` and `mg-run/14-hover-pill-1280x720.png`: `#view-switch` and `#view25d-tools` occupy two separate vertical rows inside `.ov-top-left`, overlapping the `40 m` ruler label and upper-left crowns at 1280×720 Fit. Placing them side-by-side in one flex row would reclaim ~40 px vertically.

### 5. [NIT] Test-only CSS `filter: grayscale(1)` compositor quirk in `drive-mg.mjs:51`
- **File:** `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs:51`
- **Evidence:** Applying `filter: grayscale(1)` to `#map-pane` (or `html`) when the inspector is collapsed causes headless SwiftShader Chromium not to composite fixed/floating overlay pills in `04`/`06`/`probe-02` greyscale captures. Test harness only (production has no greyscale switch); all 3D scene graphics, rings, badges, and minimap render cleanly in greyscale.

---

## G. Review of builder's 4 judgment calls

1. **Slope ground fallback (`geometry.js:135-157`):** Approved. Fitting the plane through authoritative `item.elevationM` tree bases only when all ground cells report `0` and tree bases are non-zero leaves flat stands unaffected and fixes the `CCF_TEST_SYNTHETIC_SLOPE` mismatch. Escalate the underlying multi-rack lane-read omission of cell elevations to the manager.
2. **Reduced crowns exposing symbols (`geometry.js:2485`):** Approved. Opaque default enforces whole-symbol occlusion; the explicit user-toggled `Reduce crown opacity` inspection aid lifts crown occlusion while keeping collision/misattribution rules active.
3. **Shelter tube sizing (`geometry.js:3332-3347`):** Works for active Year 0 shelters; **insufficient for expired Year 9 shelters** (Finding 1, MAJOR).
4. **Retaining existing focus dimming and pending/approved crown tints:** Acceptable; does not interfere with MG-01..MG-05 or greyscale state distinction.

---

## H. Reviewed screenshots & SHA-256 hashes

All 44 review screenshots under `/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/review/` (full list also in `SHA256SUMS-review-screenshots.txt`) plus the builder's captures in `…/candidate/` were visually inspected (25 of 30 `mg-run/` PNGs matched Opus's captures byte-for-byte; the 5 differing `1920x1080` captures `08`–`12`, all 5 `probe/` captures, and key `sync-*` captures were each inspected directly):

| Relative path under `…/review/` | SHA-256 |
| --- | --- |
| `mg-run/01-crop-selected-opaque-1280x720.png` | `5a9797faf7a950a0d99384c66b0dd46aadbc4fe547f5e03a6748adf2ff63f865` |
| `mg-run/01-crop-selected-opaque-1920x1080.png` | `1797ad76a94255b86777fef0f3480abb3570ec9afe0fdf0c3f6df68f33ae1989` |
| `mg-run/02-crop-selected-reduced-1280x720.png` | `8e08197097e17cdd7ce03118419c6a0acc8c166998087221754545c6e5ff446b` |
| `mg-run/02-crop-selected-reduced-1920x1080.png` | `0e3cf302142eb6464fd1d5655c77724823bd9b76f8bdd0f5d291869c545bd2fd` |
| `mg-run/03-approved-reduced-1280x720.png` | `c15d8cf064e0fa6a22c422bfb162f94a464462735a1343492cfc95b6e799a79a` |
| `mg-run/03-approved-reduced-1920x1080.png` | `21b69f2d1025d83f25b08ea197a269eeba5b172440a205453e6e0573a987f534` |
| `mg-run/04-approved-reduced-greyscale-1280x720.png` | `6ab262b0306af4d5192a423dbc41f2eff8e152d579bce3a2e87f5ad61b885107` |
| `mg-run/04-approved-reduced-greyscale-1920x1080.png` | `46ed8a0f56d475b0027b332659699bd3c8d9d626797abd3cb4284877749c8966` |
| `mg-run/05-approved-opaque-1280x720.png` | `904ce59459b52ab98ec1ad19c254eb0bfe1e1566cc26af288dec7c6b8ac356dc` |
| `mg-run/05-approved-opaque-1920x1080.png` | `312c1c4a5488a3e60bc1fdb4e03456679b4f52ac225deb94111ac0274a4efc2c` |
| `mg-run/06-approved-opaque-greyscale-1280x720.png` | `9ffc00b89970e5be48ec993d7cad7dc0129918c94cacfec4933ff72aa8458915` |
| `mg-run/06-approved-opaque-greyscale-1920x1080.png` | `005ec6dd993cab9ff07f7bf75ef2187913f960ad81e72de35260b088b66d675d` |
| `mg-run/07-overview-fit-1280x720.png` | `33b8ca19ef4fe4418ac568237200dccf7d2c6b2ba8a741cb3be9432015f808d5` |
| `mg-run/07-overview-fit-1920x1080.png` | `4e1be8bda4aeb39d6b520f0ee7042e78849f97af3860ed9c0897257fd5872481` |
| `mg-run/08-undergrowth-moisture-reduced-1280x720.png` | `b78858578ef954bc8bbe77995726ca180b10ce0f8be073809c881cf5e36bdd95` |
| `mg-run/08-undergrowth-moisture-reduced-1920x1080.png` | `b175f30a5d0363eaa81a5904ad7e9a4ae137778b4305a3d9267815bac700b800` |
| `mg-run/09-shelter-active-reduced-1280x720.png` | `8c1b469a8fa7372b398befe15ec6b93e95e0b655df819f71ed19892bdd3c38a3` |
| `mg-run/09-shelter-active-reduced-1920x1080.png` | `f98e79f02f7152469ebc55c0e06744c8fce07806cb1ecfbb12cd5313a840754a` |
| `mg-run/10-spot-clear-reduced-1280x720.png` | `1e932315d2ab551a7a9809b73f00de13b8d95c8cbe286b38413fac9bacc87491` |
| `mg-run/10-spot-clear-reduced-1920x1080.png` | `52b253ddee873b4e72c4927032da48ae18cce18353b3e00668b2fe68ebf74179` |
| `mg-run/11-shelter-expired-reduced-1280x720.png` | `e648a7fe6a791ecc1573797af5f3e55e1c03f98723ed3e4e34de2df29e6f79ad` |
| `mg-run/11-shelter-expired-reduced-1920x1080.png` | `57ecd674e6d00d7be9259f176afbf079b0205c24a368d663e4889506b8ede7f5` |
| `mg-run/12-shelter-expired-reduced-greyscale-1280x720.png` | `8ec28d81906fe5b97280e9d6267ae59b23ae754c1afe795282b29c10822b4521` |
| `mg-run/12-shelter-expired-reduced-greyscale-1920x1080.png` | `279d3281d6a586d80543ed5467da491c52002d7d4b258c20eeff1190f288d4c3` |
| `mg-run/13-slope-spacing-ring-reduced-1280x720.png` | `22d04c5075d510bd13ceee7502379c52f3e9aba118f3204d3ab5c6d862acb021` |
| `mg-run/13-slope-spacing-ring-reduced-1920x1080.png` | `2bc18c612f5e3a07fb419c1bc5710291a486730ae91b3ed7c8ba06a002c57e7b` |
| `mg-run/14-hover-pill-1280x720.png` | `67937d0e75c5ac93d0f81bb34c00e7e85c7868f1624c11d054ac21684c2bbef6` |
| `mg-run/14-hover-pill-1920x1080.png` | `56cc288d28445d4467a16e434c7d24cd25cd6fb59c654cce359262b31fcc938b` |
| `mg-run/15-executed-stumps-reduced-1280x720.png` | `27cb2f51835c570d98dd0f023684391ceb540c9ce8ef37f87c7565d1d9819c92` |
| `mg-run/15-executed-stumps-reduced-1920x1080.png` | `1a07367f2d64df6cee6fb4aa37b149fb6a792e7dada1a701d26bf5a0864e2ce6` |
| `probe/probe-01-pending-reduced-1280x720.png` | `a86d4a05d7728333d99b488cdff7ef9382adb524e689f016d4950a6c0ca9ad0f` |
| `probe/probe-01-pending-reduced-1920x1080.png` | `f8facbb4e6e8fac7f1070116d2c98f7bb0daa993be7bca7bbc2847585a2c176a` |
| `probe/probe-02-pending-reduced-greyscale-1280x720.png` | `ebfc6490f1000414a493f4a1ca346254e434c5cf93d21c7b9cbefd9a8f07becf` |
| `probe/probe-02-pending-reduced-greyscale-1920x1080.png` | `461d01506701fb73697957add4cf7abb68d15d7e69adf1d46ec089cd1e230ef8` |
| `probe/probe-03-rack2-ruler-1920x1080.png` | `1f1b7832628e6d1b6749847f538cab4d12bf8a204ae0c8bbe0fbfe1ae721e30f` |
| `sync-crop-ring/crop-ring-calibration-crops-1280x720.png` | `3a0a42237ae2a402e0d017ca78842509286276b33e44d8bc82bc5c880f7148e8` |
| `sync-crop-ring/crop-ring-calibration-crops-1920x1080.png` | `8805087faa49232f3aa711bb0ec1995881e123e40ebc9c5e0bac02c065fc7d6f` |
| `sync-crop-ring/softer-crop-ring-1280x720.png` | `07b8da5c8940e5688e7e497bc7759355821e79c880f9725071abbc960adc707a` |
| `sync-crop-ring/softer-crop-ring-1920x1080.png` | `5333f55b242a6da552bb82645037ba9252f5b84704b15287f5819de98ad347b0` |
| `sync-crop-ring/softer-crop-ring-selected-1280x720.png` | `9705bc7bf50335d973108a9db1e3adca43fea4603b78f8d74497c2290f0898aa` |
| `sync-crop-ring/softer-crop-ring-selected-1920x1080.png` | `e7642c25ad3bf48ea472ce9e48844d653f6455516a4384be6070b12f9b3100c6` |
| `sync-tutorial/competitor-gate-locked-vs-unlocked-1280x720.png` | `d6e210105d90d8bf9d0f69048bd3688b7fa3b3d5fee077c08f187f1108591037` |
| `sync-tutorial/crop-tree-button-highlight-1920x1080.png` | `3db71cc76b7f665de8155e1c5ac3f6a420f1ba257ca8c570043e98f67f9fb25c` |
| `sync-tutorial/floating-tutorial-full-inspector-1920x1080.png` | `967607f93e1825e85b6863d360dc86faf7672ba9e0cd23dad43e0b6e482ca756` |

---

## I. NOT TESTED

- Real hardware GPU rendering / frame-rate qualification (all runs used headless SwiftShader software WebGL2).
- Microsoft Edge, Windows host, HiDPI (`devicePixelRatio > 1`), touch/trackpad gestures.
- Owner side-by-side visual review against standalone HTML prototype `CCF-angled-map-visual-review.html` (not present in workspace).
- Legacy browser drivers `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs`, `tests/view25d-slice/drive-view25d-slice.mjs`, and `tests/view25d-assets/drive-view25d-assets.mjs` (pre-existing incompatibility with trunk's blank-start screen).
- Core/Save C# test suites, `build/2d-gate/selftest.sh`, Unity Editor, and unrelated 2D panel suites (outside Tier 2 feature scope).
- Real live WebGL context-loss recovery (`WEBGL_lose_context` end-to-end; fallback on WebGL-disabled was tested and passed).
- Live UI drag-resizing of `#side-resizer` (collapse/expand toggle and viewport resize during active selection were tested and passed).

---

## J. Residual risks & escalations for orchestrator / 2D Manager

1. **Repair routing (T5):** Route **Finding 1 (MAJOR — MG-10 expired shelter visual readability at Year 9)** back to sole implementation writer (Opus 5.5) on `feat/multi-2d-view25d-management-graphics-20261202-v1`, with independent Neon re-verification on the exact new commit. Optionally include Minor Findings 3 & 4 in the same repair pass.
2. **Legacy test maintenance (out of allowlist):** Authorise follow-up update to `tests/view25d-slice/test-species-geometry.mjs:134` (`cropHalos === 1`) and the blank-start-screen drivers (`drive-fullscreen-layout.mjs`, `drive-view25d-slice.mjs`, `drive-view25d-assets.mjs`).
3. **Slope cell-elevation data-path gap:** Multi-rack lane reads omit `stage4.ground` cell `elevationM` under `CCF_TEST_SYNTHETIC_SLOPE`; currently mitigated cleanly by `createAreaElevationSampler` fitting through authoritative tree-base elevations, but the backend omission remains for the manager's backlog.
4. **Real-GPU performance:** Must be observed during owner visual playtest on actual GPU hardware before any performance sign-off.
