# OPUS IMPLEMENTATION RESULT — Angled 2.5D management graphics (CCF-2D-25D-MARKERS-20261202)

- **Role:** sole implementation writer (Claude Opus 5.5). Not a review, not a merge, not an acceptance claim.
- **Authority:** owner release 2026-12-02; spec quartet `05f04be6a00bd0839290a06aa3b3d0a54c422d6e` (owner approved as written). Claim: issue #901.
- **Worktree / branch:** `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-20261202`, `feat/multi-2d-view25d-management-graphics-20261202-v1`.
- **Status:** implementation complete; Tier 1 + feature checks run and **passing** on the implementation commit (local Linux, SwiftShader WebGL2). Independent Tier 2 (Neon), owner visual test and G4 are still to do. Nothing merged anywhere.

## SHAs

| Item | SHA |
| --- | --- |
| Base (branch HEAD before work) | `cdedf5a284269c65cda4f9e6a0b7983dd2671578` |
| Trunk pulled one-way (`origin/integration/2d-sim`) | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` |
| **Sync merge commit** (parents cdedf5a + 19a35db0) | `cadeff6aa18e81812a6c1619d46a73af1a6b306c` |
| **Implementation commit — tested candidate** | `05c4356a37ae71c0554a6b482d50457741b4a71e` |
| Final HEAD | the commit adding this file (child of `05c4356a`, changes only this file). The 40-char value is in the return message and `git log -1`. |

All gates below ran with HEAD = `05c4356a…` and a clean working tree.

## Step 1 — one-way full-screen sync (owner Option B)

`git merge --no-ff --no-commit origin/integration/2d-sim` → conflicts in `multi.html` (topbar vs `sr-only` title) and `multi.css` (2.5D topbar switcher rules vs full-screen layout); `main.js` auto-merged. Resolution keeps the trunk full-screen layout verbatim, re-homes `[ 2D Map | 2.5D Stand ]` as its own `.ov-pill` in `.ov-top-left`, keeps `#view25d-host` in `#map-pane`, moves `#view25d-notice` into `.ov-top-centre`, restates the 2.5D CSS for floating pills. The resolved tree is **byte-identical (tree `77dd5835`) to the independently built and gated sync merge `01cd0fc3`** on `origin/feat/multi-2d-view25d-fullscreen-sync-20261202-v1`; I adopted that resolution after checking it matched mine. History not rewritten.

Proof the merged state works: Debug/Release 0/0, module graph PASS, unit tests U01–U04 of the existing 2.5D suites PASS (`/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/sync/legacy-suites-on-sync-commit.log`), and the MG driver's renderer gates (MG12-01/02/03/06: lazy load, 9-method contract, 2D↔2.5D switching ×3 with no leak, WebGL-off fallback) pass on top of it.
**Finding (pre-existing, not caused by this work):** the legacy browser drivers `tests/view25d-slice/drive-view25d-slice.mjs` and `tests/view25d-assets/drive-view25d-assets.mjs` cannot run on the trunk layout: they wait for crowns on a fresh load, but trunk now opens on the blank start screen (4 FAIL "timed out waiting for fresh 2D load" on the sync commit). The same applies to `01cd0fc3`. They need a "create woodland first" step; not in my allowlist.

## Step 2 — what changed (`git diff --numstat cadeff6a 05c4356a`)

| File | +/- | Purpose |
| --- | --- | --- |
| `src/Ui/multi/map/view25d/geometry.js` | +1228 / −98 | Handwritten sections only (all hunks above line 3857; generated block untouched, sha256 `a6cc013c…` base = head). Management-graphics toolkit, shared primitives, `buildStandScene` marks, symbol placement, sampler fallback. |
| `src/Ui/multi/map/view25d/adapter.js` | +188 | Per-frame symbol placement, hover pill, crown-opacity control binding, cache-key inputs, read-only diagnostics. |
| `src/Ui/multi/main.js` | +3 | `speciesLabel: speciesLabel(sp)` on each tree item (shared store helper) for the hover pill. |
| `src/Ui/multi/multi.html` | +4 | `#view25d-tools` pill with `#view25d-crown-opacity` (hidden; shown only by the mounted 2.5D renderer). |
| `src/Ui/multi/multi.css` | +7 / −1 | `.view25d-hover` (styled like the 2D hover tag) and `.view25d-tools`; still no trailing LF. |
| `tests/view25d-management-graphics/*` | new | `test-mg-units.mjs`, `drive-mg.mjs`, `perf-mg.mjs`, `mg-cdp.mjs`, `run-mg-linux.sh`. |

No new runtime module, no csproj/route change, no edits to `renderer-svg.js`, `contract.js`, `store.js`, `api.js`, `commands.js`, `panels/**`, `assets/**`, `vendor/**`, Core, Unity or Docs/Project (audit: `candidate/file-fence-audit.txt`).

### How each MG row is met

- **MG-01** gold `#f5d57a` ground halo + thin ring at 1.02 × authoritative crown radius, opacity 0.46 / 1.0 selected (two materials, one draw each); screen-facing **C** beside the projected footprint. Trunk collars and canopy-top halos/rings removed. Keys are `areaId + treeId` everywhere.
- **MG-02** 10 m **radius** dashed ribbon; every vertex is the horizontal 10 m circle point projected onto the rack ground. Shown only for a selected Crop Tree (or the tutorial Crop Tree step, same rule as 2D) in Select Tree mode; clears on deselect / mode change.
- **MG-03** links only when the selected tree is a Crop Tree, in the active rack, and is `frame.competition.targetTreeId`; list = `topFive` as given. Neutral = dotted ring + thin line; draft/pending = dashed amber; approved = solid blue.
- **MG-04** white ground corner brackets (tree or selected planted sapling). One `.view25d-hover` node per mount: "Species · R1-42", placed beside the crown (right, left, above tip, below base), clamped, never over the tip; hidden on drag, pointer-down, exit, camera change, rebuild and destroy. Picking and the 5 px drag threshold untouched.
- **MG-05** from `status` (`PendingFell`/`ApprovedFell`) and `prunePlanState` (`PendingPrune`/`ApprovedPrune`) only: dashed amber + clock pill vs solid pale blue + check pill; words "Fell"/"Prune"; local draft = "+ Fell". Unknown states draw nothing. Executed work has no status → marks vanish; stumps / pruned tree come from authoritative state.
- **MG-06** "Reduce crown opacity" toggles only drawn crown materials (procedural crowns + asset foliage of every LOD): opacity 0.36, transparent, no depth write, cut-out scaled; off restores exactly. Opaque on every mount.
- **MG-07** rack borders = engine polygons (subtle, brighter for the active rack); 5 m ticks / 10 m upright labels along the active rack's engine west edge (same convention as the 2D ruler).
- **MG-08** moisture: `customMoistureCells` and `moistureSite.zones` with the 2D palette; unknown classes not drawn; decorative floor tone reduced. Undergrowth (Undergrowth overlay only): each supplied 2.5 m cell polygon, alpha = supplied cover, distinct bramble (thorny cross-stems) and bracken (fronds) patterns.
- **MG-09** patches: soil disk at supplied centre and **supplied** radius; orders: preview radius from the frame, pending dashed / approved solid; Spot Clear draft dotted. ClearUndergrowth stays a cell outline. A juvenile inside a patch is drawn **and** listed in `management.spot.seedlingConflicts` (never hidden).
- **MG-10** shelters from `isEffective` only: active pale see-through tube + stake; expired torn, slumped dark tube + leaning stake + dark ground X. `expiryYear` is passed through, never compared. Tube is sized to clear the existing sapling cone (presentation).
- **MG-11** no colour-only state (C, brackets, dotted/dashed/solid, clock/check/plus, X, words). Symbols are constant CSS-pixel billboards (one instanced draw, one canvas atlas) with placement that rejects overlaps, off-view, and positions nearer another marked tree; **whole-symbol crown occlusion** on the CPU against authoritative crown envelopes (no half-cut badges; occluded badges stay hidden while crowns are opaque).
- **MG-12** no new deps/CDN; zero forestry/money/competition/expiry maths (static guards in `test-mg-units.mjs`); 9-method contract, lazy loading, fallback, disposal unchanged.
- **MG-13** existing instanced primitives plus a few shared unit meshes; one hover DOM node; asset block, LODs and pick proxies untouched.

## Commands and results (from `Tools/MultiRackSitkaP1Lab`)

| Command | Result |
| --- | --- |
| `dotnet --version` | `8.0.133` (global.json; SDK 10 not used) |
| `TMPDIR=/tmp bash build/build-p0-core-ref.sh` | P0 reference rebuilt into git-ignored `.p0ref/`, sha256 `9a99f781…34b3` (needed for the build) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` / `-c Release` | **0 Warning(s), 0 Error(s)** each (`candidate/build/`) |
| `node build/2d-gate/module-graph.mjs` (node v26.13.1) | **PASS** — 31 modules, acyclic, all reachable, 1 module script tag |
| File-fence audit (`git diff --name-only cadeff6a HEAD` vs allowlist) | **exact**, 0 outside (`candidate/file-fence-audit.txt`) |
| `BASELINE_DLL=/tmp/ccf-mg-baseline-bin/sitkap1-ui.dll PERF_LABEL_BASELINE=baseline-sync-cadeff6a PERF_LABEL_CANDIDATE=candidate-05c4356a TMPDIR=/tmp bash tests/view25d-management-graphics/run-mg-linux.sh /media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/candidate` | **OVERALL: PASS (85 passed, 0 failed)** |

Run breakdown: U01 units **30/30**; MG driver **37/37 at 1920×1080** and **37/37 at 1280×720**; server stop/stderr checks 8/8; perf 2/2.
Driver gates (each viewport): MG12-01 lazy 2D load · MG12-02 contract + switcher + full-screen pane · MG08-00 no moisture invented · MG04-01 non-crop selection · MG01-01 halo/ring/stroke · MG02-01 10 m radius (error 4.6e-5 m) · MG03-01 links = engine list · MG03-02 draft · MG05-01/02 pending, no mutation · MG04-02/03/04 hover pill, drag, click picking, exit · MG05-03/04 approve, no mutation · MG11-01 0 overlaps / 0 misattribution · MG06-02 whole-symbol occlusion · MG05-05/06/07 execute, history, advance + reload · MG02-02 clear on mode change/deselect · MG06-01 opacity on/off/LOD, pick grid identical · MG07-01 ruler · MG12-03 3 switch cycles, no leak · MG08-01/02/03 moisture + undergrowth (312/312 cells = store) · MG09-01/02/03 Spot Clear pending/approved/patch r = 0.5642 m, 0 seedlings inside · MG10-01/02 shelters, store = drawn every year, last active Year 8, first expired Year 9 · MG01-02 same ID in two racks · MG12-04 slope · MG11-02 wording · MG12-05 console/network/GL clean · MG12-06 WebGL-off fallback.

## Screenshots (outside the repo)

`/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/candidate/` — 30 PNGs (15 views × 1920×1080 and 1280×720), full SHA-256 in `SHA256SUMS-screenshots.txt`. Prefixes (sha256, first 16 hex):

| View | 1920×1080 | 1280×720 |
| --- | --- | --- |
| 01 crop selected, opaque | `1797ad76a94255b8` | `5a9797faf7a950a0` |
| 02 crop selected, reduced crowns | `0e3cf302142eb646` | `8e08197097e17cdd` |
| 03 approved Fell/Prune, reduced | `21b69f2d1025d83f` | `c15d8cf064e0fa6a` |
| 04 same, greyscale | `46ed8a0f56d475b0` | `6ab262b0306af4d5` |
| 05 approved, opaque | `312c1c4a5488a3e6` | `904ce59459b52ab9` |
| 06 same, greyscale | `005ec6dd993cab9f` | `9ffc00b89970e5be` |
| 07 overview (fit) | `4e1be8bda4aeb39d` | `33b8ca19ef4fe441` |
| 08 undergrowth + moisture | `afa68922696a20fd` | `b78858578ef954bc` |
| 09 shelter active | `2472d875fdb4e3d6` | `8c1b469a8fa7372b` |
| 10 Spot Clear patch | `74ec54a855df2841` | `1e932315d2ab551a` |
| 11 shelter expired | `f67ea1145aba8796` | `e648a7fe6a791ecc` |
| 12 same, greyscale | `61e4bd3ffa998936` | `8ec28d81906fe5b9` |
| 13 slope 10 m ring | `2bc18c612f5e3a07` | `22d04c5075d510bd` |
| 14 hover pill | `56cc288d28445d44` | `67937d0e75c5ac93` |
| 15 after Execute (stumps) | `1a07367f2d64df6c` | `27cb2f51835c570d` |

Also there: `mg-telemetry-*.json` (every gate with data), `perf-mg-*.json`, `view25d-management-graphics.log`, `build/`.

## MG-13 performance (same fixture, state, camera, viewport)

Hardware/browser: Intel Core i5-6300HQ (4 CPUs), 15 GB RAM, Linux 7.0.0-42; Playwright Chrome for Testing 148.0.7778.96 headless, WebGL2 = ANGLE / SwiftShader (software, **no GPU**). Fixture: forest maker 120 × 120 m, 2 racks, age 40, 1,000 stems/ha, seed 20261202; 12 Crop Trees + 24 Pending Fells via the API on both builds; camera fit then zoom 1.0 at 1920×1080; 24 GPU-synced frames (`benchmarkFrames`).

| Build / state | trees drawn | draw calls | triangles | geo/tex | meshes | instances | DOM all/host | frame median / p90 / p99 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline `cadeff6a`, no selection | 1,440 | 30 | 610,320 | 41/12 | 89 | 15,960 | 19,116 / 1 | 2195.7 / 2472.0 / 2532.0 |
| candidate `05c4356a`, no selection | 1,440 | 33 | 606,434 | 42/13 | 90 | 15,962 | 19,119 / 2 | 2167.7 / 2414.5 / 2576.6 |
| baseline, Crop Tree selected | 1,440 | 31 | 610,516 | 42/12 | 90 | 15,964 | 19,223 / 1 | 2158.6 / 2412.2 / 2444.7 |
| candidate, Crop Tree selected | 1,440 | 42 | 607,386 | 46/13 | 95 | 15,974 | 19,226 / 2 | 2182.8 / 2405.6 / 2462.9 |
| candidate, selected + reduced crowns | 1,440 | 51 | 902,682 | 46/13 | 95 | 15,974 | 19,226 / 2 | 2331.8 / 2597.0 / 2664.3 |

Reading: with the same state, frame time is within run-to-run noise of the baseline (−1.3 % / +1.1 %); +3 / +11 draw calls (billboards, rings, links, ruler, spacing ring); host DOM +1 node (the single hover pill); +1 texture (badge atlas). Reduced crowns cost ~+7 % (transparent foliage pass; optional, off by default). Absolute times are SwiftShader software rendering; **no real-GPU number exists**, no target is claimed.

## Judgment calls the reviewer should check

1. **Slope ground source.** On the multi-rack read path the page's `stage4.ground` cells carry no `elevationM` under `CCF_TEST_SYNTHETIC_SLOPE` (trees do). Before my change the floor was drawn flat at 0 m with trees standing at 10–20 m. `createAreaElevationSampler` now fits the plane through authoritative **tree-base** elevations when all cell elevations read 0 and tree bases do not. Production (flat, all zeros) is unchanged. This also aligns existing floor/contact shadows/logs on that fixture. The data-path gap itself (lane reads omitting cell elevation) is outside my scope → for the manager.
2. **Reduced crowns expose symbols.** With crowns opaque, symbols behind crowns are hidden (whole-symbol test). With the optional see-through crowns on, crowns no longer hide symbols (still collision-limited). I read "do not expose all occluded badges" as forbidding a forced/default X-ray, not the user's explicit inspection toggle.
3. **Shelter tube size** scales to clear the existing sapling cone (otherwise the tube is invisible inside it); presentation only.
4. **Existing focus dimming and pending/approved crown tints** from the functional 2.5D slice were kept (not in MG scope).

## Known gaps / NOT TESTED

- No real GPU, Edge, Windows or HiDPI (devicePixelRatio 1) run; SwiftShader only.
- Owner visual review not done; the prototype HTML was not available to me.
- Legacy `view25d-slice` / `view25d-assets` drivers not runnable on trunk (blank start) — see Step 1; not repaired (out of allowlist).
- Not run by instruction: `selftest.sh`, Unity, Core/Save sweeps, other 2D UI smoke suites, 2d-gate asset-identity pins (multi.html/multi.css hashes will differ by design).
- In a closed 40-year stand at the default 40° view most ground marks are hidden by crowns while opaque (by design: MG-06 aid + inspector fallback).
- Natural seedling *cohort* cells (Seedlings overlay) and planting-order markers are not drawn in 2.5D (not MG rows; unchanged from base).
- Tutorial focal-tree halo is not drawn in 2.5D (2D-only aid, unchanged).

## Live playtest

```bash
cd /media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-20261202/Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug && dotnet src/Ui/bin/Debug/net8.0/sitkap1-ui.dll fixtures/derived
```
Open the printed `http://127.0.0.1:<port>/s/<capability>/` URL + `multi`, create a woodland, press **2.5D Stand**, select a tree, mark it Crop, tick competitors, try **Reduce crown opacity**.

## Hard limits confirmed

No merge/push to `main` or `integration/2d-sim`, no PR, no force-push, no history rewrite, no forbidden-path edits, generated payload unchanged, no new packages/CDNs, no JS forestry/money/expiry maths.

---

## Repair 1 (T5 bounded repair after Neon NEEDS CHANGES on `8f89f7f3`)

Review: `fc045158:Docs/Handoffs/MultiRack-Simulation-20261202/view25d-management-graphics/NEON-INDEPENDENT-QUALIFICATION.md` (0 blocker / 1 major / 3 minor). Same sole writer (Claude Opus 5.5). Only findings **1, 3 and 4** touched; finding 2 (`tests/view25d-slice/test-species-geometry.mjs:134`, out of allowlist) left untouched and still fails the same way (`cropHalos=1`).

| Item | SHA |
| --- | --- |
| Repair code commit | `b553fb2e85aab4b21df8c5f734c4596ca79cad43` |
| Previous HEAD under review | `8f89f7f33ed1756930725f107cc5a2b189cab22e` |
| Sync merge (unchanged) | `cadeff6aa18e81812a6c1619d46a73af1a6b306c` |
| Final HEAD | the commit adding this section (reported in the reply) |

### Diff (`git diff --numstat 8f89f7f3 b553fb2e`)

```
3   0   Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
57  14  Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
5   1   Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
3   1   Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
38  7   Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs
```

All five files were already in the released allowlist. `geometry.js` hunks are all in handwritten code above `ASSET_PAYLOAD_META`; payload suffix SHA-256 still `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017`. `unitSapling`, the sapling records, tree/trunk/crown meshes, LODs, pick proxies, `renderer-svg.js`, `contract.js`, `store.js`, `panels/**`, `assets/**`, `vendor/**`, `MultiRoutes.cs`, the csproj and `Docs/Project/**` are untouched.

### Per-finding fix

**F-1 (MAJOR, MG-10 expired shelter at Year 9)**: `geometry.js`, expired branch of the shelter loop, the badge tile recipe/drawer and the `shelterExpired` material.
- Nothing of the expired shelter is drawn inside the sapling cone any more. The torn tube (still `0.72 m`, radius `0.105 m`) has fallen outward. It lies just outside the cone base (`coneBase + 0.06 m + r` from the stem), toward scene +Z (the near side in the default view, so a tall cone cannot hide it; ±0.2 rad display jitter from the shelter ID hash), and sits between two arms of the X. The stake leans out sideways (+X), outside the cone base.
- The ground X radius is now `max(0.6, 2.2 × coneBase)`, up from `1.45 ×`, so all four arms reach well past the cone at any sapling height.
- New `shelter:expired` tile in the existing `badgeAtlas` billboard pipeline: a square-cornered dark tag with a bold white X and the word "Expired". Work-plan pills are rounded, so the shape differs. It is placed by the existing `placeBillboards` pass beside the footprint (`footprintM` = X radius). Its anchor key is `areaId + shelter:<shelterId>`, so the MG-11 rules apply: no overlap, never nearer another marked tree or shelter, whole-symbol occlusion while crowns are opaque. No new DOM overlay, mesh family or module.
- The expired tube material changed from dark `0x5f5b55` to a weathered `0xbdb5a6`, and it no longer receives shadows. A live probe showed the dark tube merging with the ground under see-through crowns and canopy shadow. State is now told by shape: upright pale see-through tube with no symbol (active) versus fallen torn tube, ground X and the "X Expired" tag (expired). That reads in greyscale without relying on colour.
- State still comes only from `sh.isEffective === true`. There is no JS expiry or age maths. `management.shelters[].symbol` (`'shelter:expired'` or `null`) and overlay items' `shelterId` were added for diagnostics only.

**F-3 (MINOR, hover in non-tree modes)**: `adapter.js`. `runHover` returns `hideHover('mode')` unless `lastFrame.mapMode === 'tree'`, which matches `hitTestClientPoint`. `render(frame)` also clears a visible pill when the new frame's mode is not `tree`.

**F-4 (MINOR, top-left stack)**: `multi.html` wraps `#view-switch` and `#view25d-tools` in `<div class="ov-view-row">`. `multi.css` makes that a one-row flex (`gap 6px`, `flex-wrap: wrap`, wrapper `pointer-events: none`, children `auto`). In 2D only the switcher shows, so it looks the same as before. Blank start still hides the row through the existing `.ov-top-left > :not(.ov-actions):not(.tutorial-dock)` rule. The 1280×720 2.5D stack drops from 5 rows to 4, and the `40 m` ruler label is now clear (`07-overview-fit-1280x720.png`).

**Tests** (`drive-mg.mjs`, same driver):
- `MG04-05`: hover pill shown in Select Tree, cleared on switching to Inspect Cell, absent while hovering a crown there (`lastHideReason 'mode'`, 0 visible DOM pills), and back in Select Tree.
- `MG10-03`: at Year 9 each expired shelter has `symbol 'shelter:expired'` and one overlay item keyed to it. On-screen items are visible, with 0 overlaps and 0 misattributed. The active shelters at Year 0 had no symbol.
- `overlayIntegrity` now also attributes shelter symbols. This is stricter and applies to every existing call.

### Commands and results (from `Tools/MultiRackSitkaP1Lab`, .NET SDK 8.0.133, node 26.13.1, Chromium 148 / SwiftShader)

| Command | Result |
| --- | --- |
| `TMPDIR=/tmp bash build/build-p0-core-ref.sh` | PASS (`SitkaLab.Core.dll` `9a99f781…34b3`) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` / `-c Debug --no-incremental` | 0 Warning(s), 0 Error(s) each |
| `node build/2d-gate/module-graph.mjs` | PASS: 31 modules, acyclic, 1 script tag |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | PASS 30 |
| `node tests/view25d-assets/test-asset-geometry.mjs` / `test-asset-log-orientation.mjs` | PASS 38 / PASS 7 |
| `node tests/view25d-slice/test-log-orientation.mjs` | PASS |
| `node tests/view25d-slice/test-species-geometry.mjs` | FAIL, pre-existing finding 2 (`cropHalos=1`), untouched by instruction |
| `BASELINE_DLL=/tmp/ccf-mg-baseline-bin/sitkap1-ui.dll TMPDIR=/tmp bash tests/view25d-management-graphics/run-mg-linux.sh <evidence>/repair1/mg-run` | **OVERALL PASS 89/0**: U01 1 + driver 39/39 at 1920×1080 + 39/39 at 1280×720 + server Z01/Z02 8 + perf 2. This is the previous 85 plus MG04-05 and MG10-03 at each viewport |
| `CHROME=… node tests/floating-tutorial-ux/drive-floating-tutorial.mjs <evidence>/repair1/floating-tutorial 1920x1080 1280x720` | PASS 82/0 |
| `EDGE=… VIEWPORT=1920x1080 / 1280x720 bash tests/map-ring-polish/run-crop-ring.sh <evidence>/repair1/crop-ring-<vp> after` | PASS 5/5 each |

The MG run was executed on the working tree whose five files are byte-identical to `b553fb2e`. The runner's ENV line prints `HEAD 8f89f7f3` because the commit was made after the run. No source changed between the run and the commit.

MG-13 (same fixture, state and camera as before, SwiftShader): candidate unselected 33 calls / 606,434 tris / median 2148.1 ms versus baseline 30 / 610,320 / 2135.2 ms. Selected: 42 / 607,386 / 2138.4 ms versus 31 / 610,516 / 2133.7 ms. Host DOM is 19,120 / 2: +1 versus `8f89f7f3`, from the `.ov-view-row` wrapper. Still within noise; no real-GPU number exists.

### Screenshots

Evidence root: `/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/repair1/`. All 32 `mg-run/*.png` are hashed in `SHA256SUMS-repair1-screenshots.txt`. Key captures:

| Path (under `repair1/`) | SHA-256 |
| --- | --- |
| `mg-run/11-shelter-expired-reduced-1920x1080.png` | `684c2aa6095265787ca87ae2a66ec045acd1c3ff72cf64ef1c45d999a2c7f503` |
| `mg-run/11-shelter-expired-reduced-1280x720.png` | `7d0f9b348761240964b8c5ab8b1cbfadb9de0cc2a0bd27d0b1cf26b2e0682ec2` |
| `mg-run/12-shelter-expired-reduced-greyscale-1920x1080.png` | `caf2f01cd08d7c2f7d04b3698084b79ae3d79dada24f13d7e2abd72f70c22ee1` |
| `mg-run/12-shelter-expired-reduced-greyscale-1280x720.png` | `fb9b95a73520fbb0cfaf37635c9396b7b5b88da220e6ee715ec1a4c5da1b4d18` |
| `mg-run/09-shelter-active-reduced-1920x1080.png` (no regression) | `a9d295f55139ecd2f0c90e6024848c2f8ecc1a542bb2525f31635c3c54bdaa12` |
| `mg-run/09-shelter-active-reduced-1280x720.png` (no regression) | `791f4351fb88ad3c07bd209a38475b0f8c9f84b3967ee9f6101a836b85ff6429` |
| `mg-run/07-overview-fit-1280x720.png` (one-row top-left stack) | `90057f7b892f39ca004bf3256d2a2bb1370ba48aafb6a43f3ba2904b672db393` |
| `mg-run/07-overview-fit-1920x1080.png` | `4c7f78e105d45df610dc529153dd9a394a2125f4f2739fb4173ab419ca06fe5c` |
| `mg-run/16-hover-inspect-cell-1920x1080.png` (no pill in Inspect Cell) | `dadd32d15d2b6029b0d5c56c59681b87cc74a6206de04db3824830470b66e49b` |
| `mg-run/16-hover-inspect-cell-1280x720.png` (no pill in Inspect Cell) | `0ebcf2a971cdcddb950eab7c5a9d107e21749a4645f81f5ba08f615f58f45df5` |
| `mg-run/14-hover-pill-1280x720.png` (pill still in Select Tree) | `2e449ea84a3b4f8b81b29839bd36f35b99688ebc7145be2519a5a3e27b994284` |

`repair1/mg-run-superseded-1/` is an intermediate run before the tube colour change, stopped during perf. It is kept for traceability and is not evidence for `b553fb2e`.

What I saw in the captures: at Year 9 the four X arms stand clearly past the grown cone (sapling 2.98 m / 2.61 m in this fixture), and the "X Expired" tag sits beside the footprint in colour and greyscale at both viewports. The active Year 0 tube is unchanged and has no tag.

### Residuals / NOT TESTED (Repair 1)

- **Fallen tube contrast under see-through crowns.** In the qualification camera (zoom 7, polar 30°, azimuth 22°, reduced crowns) the pale fallen tube is drawn outside the cone. Its contrast is still low where several see-through neighbour crowns overlap the ground in front of the sapling. A live probe at azimuth 200° showed it clearly. Readability of the expired state rests on the X arms and the tag. The tube is supporting detail.
- The X centre remains under the opaque sapling cone. The sapling geometry is out of scope by instruction.
- With crowns opaque, the tag follows the MG-06 whole-symbol occlusion rule and is hidden under overhead crowns, the same as every other symbol.
- Real GPU, Edge, Windows, HiDPI and owner visual review: not run. SwiftShader only.
- `test-species-geometry.mjs:134` (finding 2) and the legacy blank-start drivers: not touched by instruction.
