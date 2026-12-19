# Independent review: 2.5D stand view, eight Sitka spruce display forms

- Reviewed: `origin/feat/multi-2d-25d-sitka-variations-20261219` @ `73849d62618bd5e664e0b9a20e2f9cf4ba668e9c` (detached checkout, SHA confirmed).
- Base: `cfbb8279b7fe5c06a49f9843a3f281de670a550f`. Integration tip used for the merge check: `887a8de19af0042ca31b4327290ed704ed9b1232`.
- Reviewer: Claude Opus 5.5 (`claude-opus-5-5`, the model ID this session reports). The session does not expose its effort level or fast-mode state. The dispatch asked for effort high and fast mode on. A same-family review: the builder was also Opus 5.5, which the owner allowed.
- Mode: read-only on the work under review. The only write is this file, on `review/multi-2d-25d-sitka-variations-20261219`, cut from the reviewed commit.
- Machine note: the host rebooted part-way through the review. Every check whose evidence was lost was re-run after the reboot. The results below are the final runs.

## Verdict

There are no blocking findings. The work meets the owner packet:

- The selection port is bit-exact.
- The packed forms are the pinned Unity sources and can be rebuilt byte-identically from them.
- Nothing leaks across rebuilds, designation, year advance or teardown.
- Picking works on all 8 forms.
- The page shows zero console, CSP or HTTP errors.
- Everything that is not Sitka is byte-identical to base, even while the forms draw.
- The kept-fence failures are exactly the Pass 7 class.
- The merge with `887a8de1` is clean.

There are 8 notes (no blocking findings). The most useful for integration is **F-01**: an out-of-fence MG driver, `drive-selection.mjs`, now stops before its first assertion. It is not in the owner's Pass 7 class, and the builder did not report it. Its cause is test fragility, not a picking defect (evidence below). F-02 records a failure that already exists on the integration tip.

## Findings

### F-01 (note): `drive-selection.mjs` stops before its first check on this branch (test fragility, not in the Pass 7 class)

- **What happens.**
  - `tests/view25d-management-graphics/drive-selection.mjs` at 1920×1080 throws `no tree / ground point (tree {...}, ground null)` at `drive-selection.mjs:205` and runs 0 of its 27 checks.
  - It fails the same way on the branch alone and on the merge with `887a8de1`.
  - On `887a8de1` alone it passes 27/0.
  - Its SwiftShader default fails the same way. With an ANGLE gl launcher, the tree point is found and only the ground point is missing.
- **Why.**
  - `groundPoint()` searches a coarse 17 × 16 grid for a canvas point whose hit is `ground` and whose four ±8 px neighbours are also `ground`, in a dense 3-rack Forest Maker stand. My probe (below) classifies every grid point with the forms and with `packs/sitkaforms.bin` answered 404 (Pass 7 fallback). The scene, build and camera were the same in both runs.
  - The two runs differ in exactly one sample. Under Pass 7, one ground point at (1037, 486) has four ground neighbours. With the forms, its +8 px neighbour (1045, 486) hits `asset-sitka-spruce-sitkaforms-bark` of MA-A-0045.
  - Every other grid hit is identical: 160 tree hits from the same meshes, 8 ground hits and 96 empty.
  - In the screenshot crop, that pixel is the drawn foot of MA-A-0045's stem. So the pick is correct, and the driver simply lost its only clean ground point.
- **Evidence that the driver's own checks still hold.**
  - A scratch-only copy of the driver with a finer ground grid (step 0.0125 × 0.01 instead of 0.05 × 0.04; no other change) passes on the merge: **27/0 at 1920×1080 and 26/0 at 1280×720**.
  - Those are the same counts the weekend lane recorded for this driver.
- **Gate status.** The driver is not listed in `build/2d-gate/*`.
- **Recommendation.** Record it next to the Pass 7 class in the integration notes. In a later tests lane, widen or refine that driver's ground-point search. No change is needed in this branch.

### F-02 (note, pre-existing on the integration tip): slice U24 `test-camera-controls.mjs` fails on `887a8de1` itself

- On the merge, the slice units give 22 PASS / 9 FAIL: the 8 Pass 7 units plus U24.
- U24 fails identically on a clean `887a8de1` checkout: `TypeError: document.elementFromPoint is not a function` at `reapplyHoverSoon` (`adapter.js`), raised from the orbit-controls change handler. The new hover code calls `document.elementFromPoint`, which the unit's fake DOM lacks.
- This branch does not cause it. It passes U24 on its own: 48 assertions.
- It needs a fix in the weekend lane's area (a guard in `reapplyHoverSoon` or the test's fake document). The coordinator should know the merged tip will carry it.

### F-03 (note): D01 draw budget has no headroom

- D01 passes at exactly **77 full-scene calls** (limit ≤ 77) and 34 stand batches (< 40), reproduced in my full slice run.
- The branch + deadwood merge is real and faithful:
  - Both packed materials share map, normal map, normal scale, alpha and side. Only the colour factor differs, and it moves into the vertex colours.
  - The Node check compares the packed `wood × factor × COLOR_0` against `material colour × merged vertex colour` for every vertex: max |Δ| 3.5e-8.
  - It is not a check that passes while broken.
- Any further draw added to an all-Sitka large stand will trip D01. This is already stated in the handoff (gap 7).

### F-04 (note): picking accuracy is comparable to base; the trunk pick is slightly generous

- My probe measured the share of each tree's *drawn* pixels that resolve to that tree through the page's own `hitTestClientPoint`, at 1920×1080, zoom 2.6, polar 62°, in a spaced probe stand.
- The tree was isolated by zeroing its instances, re-rendering without updating the shadow map and diffing `readPixels`.
- Per form, after (base Pass 7, same IDs and dims): CropInterior 81.3 (91.9), CropReleased 85.7 (77.2), Forked 87.7 (82.7), Wolf 85.3 (90.9), BrokenTop 89.6 (81.9), CropInteriorB 86.0 (81.4), ForkedB 77.9 (81.6), Habitat 80.9 (90.3).
  - Mean: 84.3% after, 84.7% base.
  - No pixel resolved to another tree. The misses are needle-card fringes that hit nothing.
- One local dip: Wolf pixels below the engine crown base resolve 55% (base 78%). The form's low boughs sit below the engine crown-base proxy, and needles are not pick targets by design.
- `InstancedMesh.raycast` ignores the FitStem morph, so the trunk pick volume is the unmorphed stem (handoff gap 6). F-01 shows one such pick at a stem foot.
- The builder's trunk (1.3 m) and crown (0.62 H) clicks pass for all 8 forms in my runs: Node 15/15, and browser 16/16 on the branch and on the merge.

### F-05 (note, latent): in the Inspect Stand turntable, forms are "single-stem"

- `formsDrawGeometry` gives the merged batch the node of its first part.
- Deadwood (Trunk) precedes branch (Crown) in pack order, so every form wood batch is `Trunk`: bark, branch+deadwood and fracture. The scene fingerprint shows `…:p1:Trunk/sitkaforms-bark | …branch+deadwood`.
- `turntable.js` therefore treats Sitka forms like beech (`singleStem`):
  - the stem goes into the crown samples and crown mesh;
  - no `stemMesh` is set, so the stem shape falls back to the recorded-size frustum.
- Stand Inspection is disabled in this build:
  - `inspect-stand-clarity/drive-branches.mjs` reports "inspection disabled" in all 4 cases.
  - `wave2-stand-inspection/drive-wave2.mjs` passes 32/0.
  - The three inspection Node tests pass.
- So nothing player-visible changes today. Revisit the crown rim and stem picking when inspection is enabled.

### F-06 (note): stale or zeroed Pass 7 diagnostics while the forms draw

- `build.sitka.forms` (the Pass 7 interior / edge / open counter) reports `{0, 0, 0}` while the forms draw. The live counts are in `displayForms`.
- The existing slice driver check `P01 realistic Sitka spruce drawn from the workshop model…` still passes. It lists the Pass 7 materials, which stay loaded as the fallback, while the 22 Sitka batches are forms.
- Neither is wrong for the player. A later tests or diagnostics pass should reword P01.

### F-07 (note, documentation)

- HANDOFF.md says "Four 1024² JPEG textures". Two of the four are PNG: the needle cut-out and the needle normal. The provenance JSON and the block metadata are correct.

### F-08 (note, reviewer harness, not product)

- My post-reboot full slice run showed `FAIL Z01-flat/slope did not stop on SIGINT`.
- Cause: I relaunched the runner as `( … & )` from a non-interactive shell, so its servers inherited an ignored SIGINT (`SigIgn` mask `…1006`).
- Re-test: the same server binary started normally exits 0 on SIGINT with empty stderr (`SigIgn …1000`). The ignored-SIGINT launch reproduces the kill.
- Z02 (stderr empty) passed for both servers. Not a defect of this branch.

## Checks run (exact results)

Toolchain:
- .NET SDK 8.0.133 (`-nodeReuse:false --disable-build-servers`).
- Node 26.15.1 with `NODE_OPTIONS=--no-warnings`.
- Chromium 156 headless, ANGLE gl, GPU `ANGLE (NVIDIA … GTX 980M … OpenGL 4.5.0)`.
- Playwright 1.65.2.
- `python3 -I -B`.
- `.p0ref` copied read-only. `SitkaLab.Core.dll` sha256 `9a99f781…34b3` was verified in every worktree and never committed.

| # | Check | Result |
|---|---|---|
| 1 | Scope: `git diff --name-only cfbb8279..73849d62` against the fence | 24 files, all inside the fence; none of the forbidden paths |
| 1 | `git diff --check` | clean |
| 1 | Commit authors and committers | 8/8 `CCF Agent <agent@ccf.local>` |
| 1 | Privacy text scan of the diff and commit messages (host / volume / account paths, personal names, emails) | 0 hits (the only line matched is the handoff's own scan description) |
| 1 | Privacy: `strings` of `sitkaforms.bin` | random bytes inside compressed data only |
| 1 | Privacy: embedded texture metadata | JPEGs: JFIF / DQT / SOF / DHT only. PNGs: IHDR / IDAT / IEND only |
| 1 | Privacy: the 9 handoff screenshots | IHDR / PLTE / IDAT / IEND only (no text chunks) |
| 1 | Terminology: "corridor" / "ride" / "extraction" in added lines | 0 |
| 1 | Builds at `73849d62` | `MultiRackSitkaP1Lab.sln` Release 0 warnings / 0 errors; `SitkaP1.Ui.csproj` Release 0 / 0 and Debug 0 / 0 |
| 1 | `build/2d-gate/module-graph.mjs` | PASS, 48 modules, acyclic |
| 2 | Selection, independent of the builder's generator: `WoodlandSpruce.Variation` and `RackSitkaForms.Pick` extracted verbatim with `git show 81f36cf9:` and compiled myself (net8.0, SDK 8.0.133) | 7,196 IDs: MA-A..MA-H 0001–0399 (covering all 252 Scenario 1 IDs), 4,000 random IDs incl. non-BMP / surrogate pairs, empty, and 300-char strings, with mixed Habitat / Crop flags. Form, `Variation` and float32 yaw bits all equal the JS: **0 mismatches**. Scene yaw = π − Unity yaw within 1e-6 |
| 2 | Scenario 1 distribution (no flags) | CropReleased 90, Wolf 80, CropInterior 40, CropInteriorB 19, Forked 13, ForkedB 8, BrokenTop 2 (matches the handoff) |
| 2 | Builder `test-selection-golden.mjs` | 8 PASS |
| 3 | SHA-256 of the 8 FBX and 4 textures at `81f36cf9` (`git show`) against `sitka-forms-provenance.json` | 12/12 equal. Basal sweep is not packed (listed under `notEmbedded`) |
| 3 | `pack-sitka-forms.py --check --workshop <files-volume>/CCF/Workshops/Sitka-Variations-20261218` | the SITKAFORMS block + `sitkaforms.bin` are reproducible: PASS. Provenance matches: PASS. Workshop cross-check: PASS (4 unchanged forms, sweep present and not packed). It wrote nothing (git status clean) |
| 3 | Habitat | packed unchanged from the pinned `sitka-habitat.fbx`. Its fit equals CropInterior's. The bracket slot uses Unity's `Linear(.48, .326, .191)` fracture colour × vertex colours, with the bark normal at 0.53 (as `ImportSitkaVariations.cs`). Brackets render as tan shelves on the lower bole in my close-up |
| 4 | Builder browser driver at `73849d62`, 1920×1080 + 1280×720 | 16/16 PASS. Opening: 70 calls, 3,864,244 tris, 65 geometries, 58 textures, 23 programs; frame median 10.3 / 8.8 ms. 5 rebuilds stable. Crop / Habitat designation → 71 / 63 / 26, stable on unmark / re-mark and across year 0 → 1 + 5 rebuilds. Teardown 0 / 0 |
| 4/8 | My forms-active non-Sitka fingerprint: the unmodified tidy fingerprint scene, skipping only objects with a Sitka material or species, run on base and HEAD | `preview` `13d78c5b…` and `plain` `b415488f…` are **identical** on both. The 120 per-object lines are byte-identical (oak, beech, pine, birch, alder, snags, stumps, marks, rings, halos, Extend preview, ground, lines) |
| 4 | Builder `test-forms-node.mjs` / `test-fallback-fingerprint.mjs` | 15 PASS / 3 PASS |
| 5 | Picking: builder driver, both viewports | trunk + crown resolve for all 8 forms (`TC` ×8) |
| 5 | My pick-coverage probe | see F-04 |
| 6 | Console / CSP / HTTP | 0 / 0 / 0 in the builder driver (both viewports, branch and merge), in my screenshot run and in my probes |
| 7 | My screenshots: Scenario 1 at year 0 on the synthetic slope (`slopeX=0.15, slopeZ=0.05`); eye-level trunk bases for Habitat, Wolf, Forked, CropReleased, BrokenTop; whole-tree views; probe close-ups of the Habitat brackets and the BrokenTop snag | Lighting balanced, darker blue-green than Pass 7, no neon. Needle alpha clipping clean, no z-fighting seen. Trunk feet sit in the ground on the slope, none floating or sunk. Handoff screenshots agree |
| 9 | Branch + deadwood merge | see F-03 |
| 10 | Full slice `run-view25d-slice-linux.sh` at `73849d62` (units + driver 1920×1080) | Units: 23 PASS / 8 FAIL = U03, U04, U06, U18, U27, U28, U29, U31. Driver checks all PASS, incl. D01 (77 calls, 34 stand batches) and Z01 (zero 404 / CSP / console errors). The Z01 server-stop lines: see F-08 |
| 10 | Failure messages | U03 :211 variant rule (Sitka now `form:*`); U04 pick-batch count; U06 parked-image buckets and the remount request; U18 TypeError `crownRadiusM` in the Pass 7 transform table; U27 `draws=pass7`; U28 OA-CTRL-SITKA Pass 7 transform; U29 `sitka pass7` in the diagnostics text; U31 TypeError `variant` (no Pass 7 records). All match the handoff table |
| 10 | Scratch copy of `73849d62` plus the handoff's proposed tests patch (`git apply --check` clean; the patch pins the Pass 7 tests to the Pass 7 fallback) | slice units **31/31 PASS**. So every one of the 8 fails only because living Sitka now draws the forms |
| 10 | Other out-of-fence suites on the branch | Wave 2 Stand Inspection driver 32/0 (ANGLE gl, both viewports); inspect-stand-clarity driver PASS ×4 (inspection disabled); inspection Node tests 3 × 1/1; MG units 127 PASS; `drive-selection.mjs`: F-01 |

## Integration risk: merge of `887a8de1` with `73849d62` (scratch, not pushed)

- Merge: `git merge --no-ff 887a8de1` onto `73849d62` was textually clean, with no conflicts. The scratch merge commit has tree `baf0e06b…`; it was rebuilt after the reboot and never pushed. The only overlap is `adapter.js`, in different hunks: hover `reapplyHoverSoon` / `followCameraMoveWithHover` against this branch's pack-install, optional-failure and veil lines.
- Builds: `MultiRackSitkaP1Lab.sln` Release 0 / 0; `SitkaP1.Ui.csproj` Release 0 / 0 and Debug 0 / 0. Module graph PASS, 48 modules.
- New Node tests: selection 8 PASS, forms 15 PASS, fallback fingerprint 3 PASS.
- New browser driver `drive-sitka-forms-browser.mjs`: **16/16 PASS** at both viewports. The telemetry matches the branch (70 calls, 65 / 58 / 23), teardown 0 / 0, and errors 0.
- Hover and picking:
  - `view25d-management-graphics/drive-ui-controls.mjs` (ANGLE gl launcher): **39/0 at 1920×1080 and 39/0 at 1280×720**. That includes UC-11c: the pointer held at a fixed spot, the tree hovered before T, the pill held overhead, released after movement, and R reset.
  - `drive-selection.mjs`: stops before its checks, as on the branch alone (F-01). The finer-grid scratch copy passes 27/0 and 26/0.
  - `test-mg-units.mjs`: 127 PASS.
- Slice units: 22 PASS / 9 FAIL = the same 8 Pass 7 units plus U24, which fails on `887a8de1` alone (F-02).
- No semantic conflict between the hover changes and the forms was found.

## Reproduction notes

- Scratch worktrees and probe scripts lived under the session scratch directory and were removed or lost with the reboot. The probe logic is described above:
  - pick coverage: zero the tree's instances, re-render with the shadow map frozen, diff `readPixels`, then call `hitTestClientPoint` on every third masked pixel;
  - ground-grid probe: the selection driver's scene and camera, every grid point classified, run once with forms and once with `sitkaforms.bin` → 404;
  - non-Sitka fingerprint: the tidy fingerprint traversal, skipping objects with a `sitka` material or species.
- The SwiftShader → ANGLE gl launcher is a 6-line shell wrapper. It swaps only `--use-angle=swiftshader` and is the same approach the weekend lane used for long SwiftShader drivers.
- Stray processes: none of this review's processes remain (Chromium, servers, MSBuild and VBCSCompiler checked). Only processes this review started were ever stopped.

INTEGRATION DECISION: APPROVE
