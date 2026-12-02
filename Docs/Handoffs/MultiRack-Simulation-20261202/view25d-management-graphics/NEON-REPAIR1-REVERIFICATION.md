# NEON INDEPENDENT RE-VERIFICATION — Repair 1 (CCF-2D-25D-MARKERS-20261202)

## Verdict

**VERDICT: APPROVED**

- **Blockers:** 0
- **Major findings:** 0 (**Round-1 Finding 1 [MAJOR — MG-10 expired shelter at Year 9] is FIXED**)
- **Minor findings (in allowlist):** 0 (**Round-1 Findings 3 & 4 [MINOR] are FIXED**)
- **Pre-existing / out-of-allowlist Minor findings:** 1 (**Round-1 Finding 2** — `tests/view25d-slice/test-species-geometry.mjs:134` legacy pre-MG-01 `cropHalos === 2` assertion; untouched by instruction, escalate to 2D Manager)
- **Nits / Observations:** 1 (**Round-1 Finding 5** — test-only CSS `filter: grayscale(1)` compositor quirk in `drive-mg.mjs:51`; non-blocking)

Exact candidate `3cdfea30fcab54da61c8566c62f16a97d53760f2` (code commit `b553fb2e85aab4b21df8c5f734c4596ca79cad43`) was independently rebuilt, tested, probed, and visually inspected from a clean read-only checkout. Repair scope is exact, embedded tree asset payload is byte-identical, all three repaired findings are verified **FIXED**, and all regression gates pass (`run-mg-linux.sh` **89/89**, `drive-floating-tutorial.mjs` **82/82**, `run-crop-ring.sh` **5/5** at both viewports, Debug/Release **0W/0E**, `module-graph.mjs` **PASS**). Ready for owner visual playtest and 2D Manager G4 integration decision (Tier 2 does not merge or claim owner acceptance).

---

## Reviewer identity & provenance

- **Role:** Independent Tier 2 reviewer and tester (read-only on production source; no repair, merge, rebase, or force-push).
- **Provider / Model:** Google / **Gemini 4 Neon (High)**, executed in an independent review thread separate from the sole implementation writer (Claude Opus 5.5).
- **Review worktree:** `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-Review-20261202` (clean checkout at exact candidate `3cdfea30fcab54da61c8566c62f16a97d53760f2`; branched to `docs/multi-2d-view25d-management-graphics-review-r2-20261202-v1` solely to publish this report).
- **Toolchain:** `.NET SDK 8.0.133` (via `global.json`; SDK 10 not used); `Node v26.14.0` (with runner using `v26.13.1`); Playwright `Google Chrome for Testing 148.0.7778.96` headless (and `/usr/bin/chromium` `156.0.8078.79` for `floating-tutorial`); WebGL2 renderer = `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` (**software rendering, no real GPU**).
- **Evidence root (outside repo):** `/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/review-r2/`
- **Provenance resolution:** The builder's `OPUS-IMPLEMENTATION-RESULT.md` disclosed that their 89/89 run ran on the working tree immediately before committing `b553fb2e` (printing `HEAD 8f89f7f3`). All independent Tier 2 builds, suites, performance runs, probes, and screenshots recorded here executed directly on a clean tree at exact candidate `HEAD = 3cdfea30fcab54da61c8566c62f16a97d53760f2` (0 dirty files; `ENV` line confirms `HEAD 3cdfea30fcab54da61c8566c62f16a97d53760f2`).

---

## Candidate & authority SHAs

| Item | Verified SHA |
| --- | --- |
| **Final HEAD under re-review** | `3cdfea30fcab54da61c8566c62f16a97d53760f2` |
| Repair 1 code commit | `b553fb2e85aab4b21df8c5f734c4596ca79cad43` |
| Previous candidate (Round 1) | `8f89f7f33ed1756930725f107cc5a2b189cab22e` |
| Round-1 review report commit | `fc045158` (`NEON-INDEPENDENT-QUALIFICATION.md`) |
| Sync merge commit (unchanged) | `cadeff6aa18e81812a6c1619d46a73af1a6b306c` |
| Feature base before work | `cdedf5a284269c65cda4f9e6a0b7983dd2671578` |
| Trunk (`origin/integration/2d-sim`, untouched) | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` |
| Protected `origin/main` (untouched) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Spec quartet authority | `05f04be6a00bd0839290a06aa3b3d0a54c422d6e` |

---

## 1. Repair scope & integrity audit (PASS)

1. **Exact Repair 1 diff (`git diff --name-status 8f89f7f3..b553fb2e`):** strictly 5 files, all inside the released allowlist:
   - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` (+3 / −0)
   - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` (+57 / −14)
   - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` (+5 / −1)
   - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` (+3 / −1)
   - `M Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs` (+38 / −7)
2. **Docs commit (`git diff --name-status b553fb2e..3cdfea30`):** strictly 1 file:
   - `M Docs/Handoffs/MultiRack-Simulation-20261202/view25d-management-graphics/OPUS-IMPLEMENTATION-RESULT.md`
3. **Cumulative diff (`cadeff6a..3cdfea30`):** unchanged 11-file allowlist; zero edits to `assets/**`, `vendor/**`, `SitkaP1.Ui.csproj`, `MultiRoutes.cs`, `renderer-svg.js`, `contract.js`, `store.js`, `panels/**`, Core, Unity, or `Docs/Project/**`.
4. **Embedded asset payload & tree/sapling geometry invariance:**
   - All `geometry.js` hunks in `8f89f7f3..b553fb2e` lie strictly in handwritten code above `const ASSET_PAYLOAD_META` (line 3903; highest diff hunk at line 3792).
   - Suffix from `const ASSET_PAYLOAD_META` (3,359,283 bytes): byte-identical SHA-256 `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017` across `cdedf5a`, `cadeff6a`, `8f89f7f3`, `b553fb2e`, and `3cdfea30`.
   - Generated block (`BEGIN GENERATED`..`END GENERATED`): byte-identical SHA-256 `ae17d57485e4ec1f20ebc3d1e210872b14aaaa00a8a48721aa21945395231bac` across all five commits (`test-asset-geometry.mjs` also confirms provenance match 3,359,718 bytes `a6cc013cd73d...`).
   - Tree meshes, LODs, pick proxies, and `unitSapling` geometry are untouched.
5. **Protected refs:** `origin/main` (`bdeb6a32`) and `origin/integration/2d-sim` (`19a35db0`) verified untouched.

---

## 2. Finding dispositions

### Finding 1 [MAJOR] — MG-10 expired shelter readability at Year 9 → **FIXED**

- **Code inspected:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:1355-1418` (`shelter:expired` tile in `badgeTileSpec`/`drawBadgeTile`), `geometry.js:1743-1747` (`shelterExpired` material `0xbdb5a6`), `geometry.js:2603` (`shelterId` overlay diagnostic), `geometry.js:3356-3394` (expired shelter placement, `xR = Math.max(0.6, coneBase * 2.2)`, `billboards.push`), `geometry.js:3792` (`receive: false` on `mg-shelter-expired`).
- **Independent visual & telemetry evidence (all PNGs inspected directly):**
  - `review-r2/mg-run/11-shelter-expired-reduced-1920x1080.png` & `12-shelter-expired-reduced-greyscale-1920x1080.png`
  - `review-r2/mg-run/11-shelter-expired-reduced-1280x720.png` & `12-shelter-expired-reduced-greyscale-1280x720.png`
  - `review-r2/mg-run/09-shelter-active-reduced-1920x1080.png` & `09-shelter-active-reduced-1280x720.png`
  - `review-r2/probes/probe-yr9-s1-opaque-az22-1920x1080.png` (opaque default crowns)
  - `review-r2/probes/probe-yr9-s1-reduced-az200-1920x1080.png` & `probe-yr9-s1-reduced-az200-greyscale-1920x1080.png` (azimuth 200°)
  - `review-r2/probes/probe-yr9-s2-reduced-az22-1920x1080.png` & `probe-yr9-s2-reduced-az22-greyscale-1920x1080.png` (second expired shelter `S-JPJ0002`, `2.61 m` sapling)
- **What was observed:**
  1. **Unambiguous readability without colour:** At Year 9 (`saplingHeightM = 2.98 m` and `2.61 m`), all four dark ground `X` arms extend clearly past the grown sapling cone in colour and greyscale at both 1920×1080 and 1280×720. Paired with the square-cornered `X Expired` billboard tag (83×20 CSS px, high-contrast white `X` + plain word `"Expired"`, distinct from rounded work-plan pills and circular `C` crop badges, no raw ID), a viewer immediately distinguishes expired shelter from both active Year 0 shelter (upright pale see-through tube + upright stake, no `X`, no tag in `09-*`) and bare ground / unsheltered saplings.
  2. **1:1 unique keying & MG-11 integrity:** Active Year 0 shelters emit zero symbols (`activeSymbols: { m: [null, null], ov: 0 }`). Year 9 expired shelters emit exactly one unique `shelter-expired` symbol per shelter (`uniqueShelterIds: ["S-JPJ0001", "S-JPJ0002"]`), placed beside each shelter's own footprint with `overlaps = 0` and `misattributed = 0`.
  3. **MG-06 whole-symbol occlusion preserved:** With crowns opaque (`probe-yr9-s1-opaque-az22-1920x1080.png`), overhead mature crowns occlude the ground and the `shelter:expired` tag stays hidden (`onScreen: true, visible: false, occluded: true`), consistent with all other ground symbols.
  4. **Authoritative state only:** `geometry.js:3356` reads `sh.isEffective === true` exclusively; `MG10-02` confirms exact agreement across Years 1–9 (last active Year 8, first expired Year 9) with zero JS age/expiry calculation (`test-mg-units.mjs` static guards also PASS).
  5. **Explicit decision on builder's disclosed residual (fallen tube contrast at azimuth 22°):** Independently verified that the torn weathered tube (`0xbdb5a6`, `receiveShadow: false`) and leaning stake are genuinely placed outside the sapling cone base — the fallen torn tube with its jagged rim reads vividly from azimuth `200°` in both colour and greyscale (`probe-yr9-s1-reduced-az200-*.png`), and the leaning stake is clearly visible at azimuth `22°` on Shelter 2 (`probe-yr9-s2-reduced-az22-*.png`). At the default qualification azimuth `22°`, overlapping semi-transparent neighbour crowns soften the contrast of the pale fallen tube on the ground. **Decision:** This residual does **not** reopen MG-10 or MG-11. The enlarged 4-arm ground `X` + square-cornered `X Expired` tag + leaning stake + fallen torn tube clearly satisfy MG-10 (*"broken/weathered plus X, clearly distinct in greyscale"*) and MG-11 without relying on colour, while honouring the scope rule not to modify sapling geometry. Flagged as a visual observation for owner playtest rather than a defect.

### Finding 2 [MINOR] — Stale pre-MG-01 assertion in `tests/view25d-slice/test-species-geometry.mjs:134` → **PERSISTS (out of allowlist, untouched by instruction)**

- **Evidence:** `review-r2/logs/test-species-geometry.log` fails identically at line 133/134 (`cropHalos=1`, legacy test expects pre-MG-01 `2`). Outside this task's allowlist; escalate to 2D Manager for follow-up maintenance alongside the blank-start legacy drivers.

### Finding 3 [MINOR] — 2.5D hover pill active in non-tree modes → **FIXED**

- **Code inspected:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:492` (`if (!lastFrame || lastFrame.mapMode !== 'tree') { hideHover('mode'); return; }`) and `adapter.js:770` (`if (frame.mapMode !== 'tree' && hoverInfo.visible) hideHover('mode');`), matching `hitTestClientPoint` (`adapter.js:369`).
- **Evidence:**
  - `MG04-05` PASS at 1920×1080 and 1280×720 (`review-r2/mg-run/14-hover-pill-*.png` shows species-first `Sessile oak · R1-1` in Select Tree; `review-r2/mg-run/16-hover-inspect-cell-*.png` shows zero pill in Inspect Cell).
  - Independent probe `P-HOVER-CLICK-AGREE` confirmed: (a) hovering a picked crown in Select Tree shows 1 visible `.view25d-hover` DOM pill and `hitTestClientPoint` returns `hitKind: 'tree'`; (b) switching to `Inspect Cell` clears the pill immediately before mouse motion (`visible: false`, `dom: 0`); (c) hovering the exact same crown coordinate in `Inspect Cell` keeps `dom: 0` with `lastHideReason: 'mode'`, while `hitTestClientPoint` at that same point returns a non-tree ground pick; (d) returning to `Select Tree` restores the species-first pill cleanly.

### Finding 4 [MINOR] — Top-left pill stack at 1280×720 overlapping `40 m` ruler label → **FIXED**

- **Code inspected:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:546-555` (`<div class="ov-view-row">`), `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1345-1346` (`.ov-view-row` flex row with `gap: 6px`, `pointer-events: none` on wrapper, `pointer-events: auto` on children).
- **Evidence:**
  - `review-r2/mg-run/07-overview-fit-1280x720.png` and `14-hover-pill-1280x720.png`: `#view-switch` and `#view25d-tools` share one horizontal row (`[8, 54, 172, 92]` and `[178, 54, 346.5, 92]`, identical top `54 px` and bottom `92 px`, 6 px gap), reducing `.ov-top-left` from 5 rows to 4 (`bottom = 182 px`).
  - `MG07-01` telemetry at 1280×720 Fit: `ruler:40 m` billboard sits at `[337.8, 190.6, 373.8, 205.6]` — **8.6 px below** `.ov-top-left` (`182 px`), completely uncovered and readable.
  - Blank start unchanged (`review-r2/probes/probe-blank-start-1280x720.png`): `data-blank-start` hides `.ov-view-row` (`display: none`, width `0`).
  - 2D-only view unchanged (`review-r2/probes/probe-2d-only-1280x720.png`): `#view25d-tools` hidden (`display: none`, width `0`), only `[2D Map | 2.5D Stand]` visible, `pointer-events: none` on `.ov-view-row` wrapper and `auto` on `#view-switch`.

### Finding 5 [NIT] — Test-only CSS `filter: grayscale(1)` compositor quirk in `drive-mg.mjs:51` → **PERSISTS (test-only nit, non-blocking)**

- Observed identically in `04`/`06` greyscale captures when inspector is collapsed; production UI has no greyscale switch and all 3D scene graphics render cleanly.

---

## 3. Evaluation of new assertions in `drive-mg.mjs`

1. **`MG04-05` (`drive-mg.mjs:308-325`):** **Meaningful, non-tautological.** Exercises real UI mode buttons (`#mode-cell`, `#mode-tree`) and real pointer motion over an actual raycast-picked crown (`pick2`). Asserts immediate clearing on mode switch before pointer motion (`!hCellOnSwitch.visible`), checks both diagnostics and real live DOM visibility (`dom === 0`, `lastHideReason === 'mode'`) while hovering the crown in `Inspect Cell`, and confirms restoration back in `Select Tree` (`dom === 1`).
2. **`MG10-03` (`drive-mg.mjs:558-570`) + tightened `overlayIntegrity` (`drive-mg.mjs:115-134`):** **Meaningful, non-tautological.** Captures active Year 0 shelter symbol state (`m: [null, null]`, `ov: 0`), advances through real Year 1–9 engine ticks, asserts every expired shelter carries `symbol === 'shelter:expired'` with corresponding on-screen visible `shelter-expired` overlay items, and runs the strengthened `overlayIntegrity` check which now verifies overlap and nearest-anchor attribution across both trees and shelters (`ownerOf`). *Minor non-blocking note:* adding a `new Set(expItems.map((i) => i.shelterId)).size === exp.m.length` check would guard against duplicate `shelterId` mappings; uniqueness (`["S-JPJ0001", "S-JPJ0002"]`) was verified independently in `probe-yr9.mjs`.

---

## 4. Independent regression & performance verification (exact candidate `3cdfea30`)

All commands ran from `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-Review-20261202/Tools/MultiRackSitkaP1Lab` at clean `HEAD = 3cdfea30fcab54da61c8566c62f16a97d53760f2`:

| Check / Command | Result | Counts / Details |
| --- | --- | --- |
| `TMPDIR=/tmp bash build/build-p0-core-ref.sh` | **PASS** | `SitkaLab.Core.dll` sha256 `9a99f781…34b3` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` | **PASS** | 0 Warning(s), 0 Error(s) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | **PASS** | 0 Warning(s), 0 Error(s) |
| `node build/2d-gate/module-graph.mjs` | **PASS** | 31 modules, acyclic, all reachable, 1 script tag |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | **PASS** | 30 / 30 assertions |
| `node tests/view25d-assets/test-asset-geometry.mjs` | **PASS** | 38 / 38 assertions |
| `node tests/view25d-assets/test-asset-log-orientation.mjs` | **PASS** | 7 / 7 assertions |
| `node tests/view25d-slice/test-log-orientation.mjs` | **PASS** | 8 bearings + 5 non-finite + slope |
| `node tests/view25d-slice/test-species-geometry.mjs` | **FAIL (Finding 2)** | Pre-existing out-of-allowlist failure at line 133/134 (`cropHalos=1`) |
| Independent `cadeff6a` baseline build (`git archive cadeff6a` → `dotnet build -c Debug --no-incremental`) | **PASS** | 0 Warning(s), 0 Error(s) |
| `BASELINE_DLL=/tmp/ccf-neon-r2-baseline-cadeff6a/bin/sitkap1-ui.dll bash tests/view25d-management-graphics/run-mg-linux.sh …/review-r2/mg-run` | **PASS** | **89 / 89** (U01 1 + 1920×1080 39/39 + 1280×720 39/39 + server Z01/Z02 8/8 + perf 2/2) |
| `CHROME=… node tests/floating-tutorial-ux/drive-floating-tutorial.mjs …/review-r2/floating-tutorial 1920x1080 1280x720` | **PASS** | **82 / 82** (41/41 per viewport) |
| `EDGE=$CHROME VIEWPORT=1920x1080 bash tests/map-ring-polish/run-crop-ring.sh …/review-r2/crop-ring-1920x1080 after` | **PASS** | **5 / 5** (R1–R5; note: initial attempt hit a pre-existing driver timing race in `drive-crop-ring.mjs:465-468` during `#woodland-preview` population; passed cleanly on re-run) |
| `EDGE=$CHROME VIEWPORT=1280x720 bash tests/map-ring-polish/run-crop-ring.sh …/review-r2/crop-ring-1280x720 after` | **PASS** | **5 / 5** (R1–R5) |
| Independent Repair 1 probes (`probe-r2.mjs` Phase 1 + `probe-yr9.mjs`) | **PASS** | Blank start, 2D-only layout, 1280×720 pill-row geometry, hover/click agreement, Year 9 opaque occlusion / azimuth 200° / Shelter 2 |

### Independent MG-13 dense-stand performance (`cadeff6a` vs `3cdfea30`, SwiftShader WebGL2)

Same fixture (120 × 120 m, 2 racks, age 40, 1,000 stems/ha, seed `20261202`), 12 Crop Trees + 24 Pending Fells, Fit camera (`zoom 1.0`, `polar 40°`, `azimuth 22°`), 1920×1080, 24 GPU-synced frames, **SwiftShader software WebGL2 (no real GPU)**:

| Build / State | Trees | Draw calls | Triangles | Geo / Tex | Meshes | Instances | DOM all / host | Frame median / p90 / p99 (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline `cadeff6a`, no selection | 1,440 | 30 | 610,320 | 41 / 12 | 89 | 15,960 | 19,116 / 1 | 2150.90 / 2232.10 / 2391.40 |
| Candidate `3cdfea30`, no selection | 1,440 | 33 | 606,434 | 42 / 13 | 90 | 15,962 | 19,120 / 2 | 2127.30 / 2195.30 / 2326.40 |
| Baseline `cadeff6a`, Crop Tree selected | 1,440 | 31 | 610,516 | 42 / 12 | 90 | 15,964 | 19,223 / 1 | 2133.40 / 2191.70 / 2219.10 |
| Candidate `3cdfea30`, Crop Tree selected | 1,440 | 42 | 607,386 | 46 / 13 | 95 | 15,974 | 19,227 / 2 | 2129.90 / 2216.30 / 2278.00 |
| Candidate `3cdfea30`, selected + reduced crowns | 1,440 | 51 | 902,682 | 46 / 13 | 95 | 15,974 | 19,227 / 2 | 2314.10 / 2365.80 / 2674.60 |

Frame timings are within noise of baseline (`-1.10%` unselected, `-0.16%` selected; optional reduced crowns `+8.6%` due to two-pass transparent foliage). Total DOM grew by `+1` node over Round 1 (`19,119 → 19,120`) from the single `.ov-view-row` wrapper; host DOM stays bounded at `2` (canvas + reusable hover pill). No real-GPU measurement exists.

---

## 5. Evidence & SHA-256 manifest

All 48 independent PNGs under `/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/review-r2/` are recorded in `SHA256SUMS-review-r2.txt`. Key visually inspected captures:

| Relative path under `…/review-r2/` | SHA-256 |
| --- | --- |
| `mg-run/03-approved-reduced-1920x1080.png` | `f4073da9048995d150ad69aa662277ff9848b8adf1c2fbf98028e3bee4084bc4` |
| `mg-run/04-approved-reduced-greyscale-1920x1080.png` | `46ed8a0f56d475b0027b332659699bd3c8d9d626797abd3cb4284877749c8966` |
| `mg-run/07-overview-fit-1280x720.png` | `90057f7b892f39ca004bf3256d2a2bb1370ba48aafb6a43f3ba2904b672db393` |
| `mg-run/07-overview-fit-1920x1080.png` | `4c7f78e105d45df610dc529153dd9a394a2125f4f2739fb4173ab419ca06fe5c` |
| `mg-run/09-shelter-active-reduced-1280x720.png` | `791f4351fb88ad3c07bd209a38475b0f8c9f84b3967ee9f6101a836b85ff6429` |
| `mg-run/09-shelter-active-reduced-1920x1080.png` | `06cbb185bc7187678f980177726570334b7bb22e604389f3de7653db3a1c52e1` |
| `mg-run/10-spot-clear-reduced-1280x720.png` | `53763ad2d48c025a2dd725fc7825c5ff3d966e85a6e812af3e5a2d7c57037bd6` |
| `mg-run/11-shelter-expired-reduced-1280x720.png` | `7d0f9b348761240964b8c5ab8b1cbfadb9de0cc2a0bd27d0b1cf26b2e0682ec2` |
| `mg-run/11-shelter-expired-reduced-1920x1080.png` | `9323ad167b2dc57e7da8d0eaac54de7dec69453cb4b3a8226ab33164a42ae524` |
| `mg-run/12-shelter-expired-reduced-greyscale-1280x720.png` | `fb9b95a73520fbb0cfaf37635c9396b7b5b88da220e6ee715ec1a4c5da1b4d18` |
| `mg-run/12-shelter-expired-reduced-greyscale-1920x1080.png` | `41d8a501964a84155919dde6b1c531db0e8ca999c49b03553e8b1f24e8809f76` |
| `mg-run/14-hover-pill-1280x720.png` | `2e449ea84a3b4f8b81b29839bd36f35b99688ebc7145be2519a5a3e27b994284` |
| `mg-run/14-hover-pill-1920x1080.png` | `045dff944f522cf61e73a6108b31230c0eec55d3f500d781bd3538c9c0d433bf` |
| `mg-run/15-executed-stumps-reduced-1280x720.png` | `e2c8fe91b1f5f70c7545f14190fc77874306dd4b90e44477c522b8d833841087` |
| `mg-run/16-hover-inspect-cell-1280x720.png` | `0ebcf2a971cdcddb950eab7c5a9d107e21749a4645f81f5ba08f615f58f45df5` |
| `mg-run/16-hover-inspect-cell-1920x1080.png` | `dadd32d15d2b6029b0d5c56c59681b87cc74a6206de04db3824830470b66e49b` |
| `probes/probe-blank-start-1280x720.png` | `fdd56f999e4cd8bf4c7ae1595df98e382f3981119861048e2e70ea72fc5a3c73` |
| `probes/probe-2d-only-1280x720.png` | `3defd8f3060a30336533169da1fc10ff756c48e8491aab944f4907e1945d8c96` |
| `probes/probe-yr9-s1-opaque-az22-1920x1080.png` | `eef33f842facc64a7625c484e43c59c3915d7c5387ce7987bb3292f53317afd7` |
| `probes/probe-yr9-s1-reduced-az200-1920x1080.png` | `97de8660696d892e83680c36a0b598fd6ffdc435864db3c08a4bd1bce89e5f0c` |
| `probes/probe-yr9-s1-reduced-az200-greyscale-1920x1080.png` | `6e0ca9b4fcdc3eaa4657765f69aa926678cdd29cce5d0f0a676ce00d5bc41764` |
| `probes/probe-yr9-s2-reduced-az22-1920x1080.png` | `14d771daa8a8dfeb2a98e07c08f8716edda8f3413cd759b6ef9ee293545a546f` |
| `probes/probe-yr9-s2-reduced-az22-greyscale-1920x1080.png` | `0287cfd18d5e67e8dbca94bccd6a86a659d3520cc0ff1e82c9afb9f0639ba3de` |

---

## 6. NOT TESTED

- Real hardware GPU rendering / real-GPU FPS (all runs used headless SwiftShader software WebGL2).
- Microsoft Edge, Windows host, HiDPI (`devicePixelRatio > 1`), touch/trackpad gestures.
- Owner visual playtest and side-by-side comparison against `CCF-angled-map-visual-review.html`.
- Legacy blank-start-incompatible browser drivers (`drive-fullscreen-layout.mjs`, `drive-view25d-slice.mjs`, `drive-view25d-assets.mjs`).
- Non-tree modes other than `Inspect Cell` (static code inspection confirms `adapter.js:492,770` guards `mapMode !== 'tree'`, covering all non-tree modes uniformly, though only `Select Tree` ↔ `Inspect Cell` was driven live).
- Core/Save C# test suites, `build/2d-gate/selftest.sh`, Unity Editor, and unrelated 2D UI suites.

---

## 7. Residual risks & escalations for orchestrator / 2D Manager

1. **Legacy test maintenance (out of allowlist):** Authorise updating `tests/view25d-slice/test-species-geometry.mjs:134` (Finding 2, `cropHalos === 1`) and the pre-existing blank-start-incompatible drivers (`drive-fullscreen-layout.mjs`, `drive-view25d-slice.mjs`, `drive-view25d-assets.mjs`), plus hardening the `#woodland-preview` timing race in `tests/map-ring-polish/drive-crop-ring.mjs:465-468`.
2. **Owner visual check on fallen expired shelter tube:** Note for owner playtest that the expired state is primarily carried by the enlarged ground `X`, square-cornered `X Expired` tag, and leaning stake; the fallen torn tube reads cleanly from orbiting angles (e.g. azimuth `200°`) but has softer contrast under overlapping translucent crowns at azimuth `22°`.
3. **Real-GPU performance:** Must be observed during owner visual playtest on actual GPU hardware before any real-GPU performance sign-off.
4. **Slope cell-elevation data-path gap:** Carried forward from Round 1 — multi-rack lane reads omit `stage4.ground` cell `elevationM` under `CCF_TEST_SYNTHETIC_SLOPE` (mitigated cleanly by tree-base plane fitting in `geometry.js`).
