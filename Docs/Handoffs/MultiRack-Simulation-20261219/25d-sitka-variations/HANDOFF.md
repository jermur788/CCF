# 2.5D stand view: eight Sitka spruce display forms (Builder handoff)

- Branch: `feat/multi-2d-25d-sitka-variations-20261219`, cut from live `origin/integration/2d-sim`.
- Base: `cfbb8279b7fe5c06a49f9843a3f281de670a550f`.
- Final: see the RETURN of this lane. It is the commit that adds this file; the runtime code is unchanged since `0e06c3d9c`.
- Not merged, no PR. Only the feature branch is pushed.
- Builder: Claude Opus 5.5 (`claude-opus-5-5`), effort high, fast mode on, as dispatched. The session does not expose these settings, so this follows the dispatch.

## What changed

Living Sitka spruce in the angled 2.5D stand view now draws the eight approved display forms of the Unity rack walk: CropInterior, CropReleased, Forked, Wolf, BrokenTop, CropInteriorB, ForkedB and Habitat.

- Forms are chosen exactly like `RackSitkaForms.Pick`, and yawed and fitted exactly like `WoodlandSpruce.Fit` / FitStem.
- They come from one new optional pack, `packs/sitkaforms.bin`.
- Pass 7 (`sitka-spruce.bin`, TREES block) is unchanged and remains the fallback when that pack cannot load.
- Everything else is byte-identical: oak, beech, pine, saplings, stumps, deadwood, hedgerow, ground and paths.
- The Inspect Stand turntable keeps its own behaviour. Its one-line change only lets it copy a form's stem-fit influences when it is shown a form record.
- Display only: no `panels/**`, no server contract or Core change.

### Commits (base..final)

| Commit | What |
|---|---|
| `f804f1f7d` | Pack the eight approved Sitka display forms: `assets/pack-sitka-forms.py`, `assets/fbx_binary.py`, `assets/sitka-forms-provenance.json`, the generated SITKAFORMS block in `geometry.js`, `packs/sitkaforms.bin`, and one added entry in `assets/geometry-packs-provenance.json`. |
| `a3a8c6046` | Draw living Sitka with the forms: runtime in `geometry.js`; `adapter.js` (pack install / optional failure / veil / scene key); `turntable.js` (stem-fit influences). |
| `bb9a88379` | Golden-vector selection test (C# generator + 283 vectors) and the Node fit / pick / lifecycle test. |
| `98f5338cc` | One shared instance morph texture per form (instead of one per primitive), plus the browser driver. |
| `5bf4d1848` | Fallback fingerprint test: with the forms pack failed, the tidy fingerprint equals base exactly. |
| `0e06c3d9c` | Branch + deadwood drawn as one batch per form. This fixed a real failure, slice driver D01 (5-rack large-stand draw budget), found by the full slice run: 84 calls / 41 stand batches against the limits ≤ 77 / < 40. |
| final | This handoff and its screenshots. |

### Files changed (all inside the fence)

```
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/fbx_binary.py              (new)
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/geometry-packs-provenance.json (+4 lines: sitkaforms.bin entry)
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-sitka-forms.py        (new)
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/sitka-forms-provenance.json (new)
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/packs/sitkaforms.bin             (new, 5,715,274 B)
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js
Tools/MultiRackSitkaP1Lab/tests/view25d-sitka-variations/*                          (new: 7 files)
Docs/Handoffs/MultiRack-Simulation-20261219/25d-sitka-variations/**                  (this file + screenshots)
```

No route or csproj change was needed: the `packs/*.bin` wildcard already serves the new pack.

## Design and trade-offs

**Separate pack (coordinator Q2 = A).**
- The 8 forms live in their own generated block (SITKAFORMS, after TREES END; REGEN stays last) and their own pack. TREES data stays byte-identical.
- Cost: a Sitka stand downloads both `sitka-spruce.bin` (19.4 MB, Pass 7 still feeds the fallback) and `sitkaforms.bin` (5.7 MB). The first frame waits for the forms: Sitka stays `hidden` while the pack is pending, so it never draws Pass 7 first and then pops.
- If the pack fails (404, decode error, `failPack`), Sitka draws Pass 7 as before.

**One high-detail tier, textures stored once.**
- Each form is one LOD0 model, 10,559–11,820 triangles, 4 primitives (5 for BrokenTop and Habitat, which have a fracture / bracket slot).
- Four 1024² JPEG textures are shared by all 8 forms: bark colour, bark normal, foliage cut-out and foliage normal. That is 2,568,358 B embedded, against 20,546,864 B if each form carried its own copies.
- Six identical geometry chunks are de-duplicated (28,516 B saved). The Habitat crown is the CropInterior crown.

**Duplicate bark normal (documented choice).**
- The forms' bark normal JPEG (sha256 `7172a451…`, 469,004 B) is byte-identical to the `scots-pine-bark-normal` in `pine.bin`.
- It is stored again in `sitkaforms.bin` so that a Sitka-only stand never has to fetch the 4.27 MB pine pack just for one texture.

**Unity Fit, exactly (coordinator Q3 = i).**
- Trunk and crown share one matrix: position `(xM, groundY, −zM)`, yaw, and scale `(R / sourceRadius, H / sourceHeight, R / sourceRadius)` about the ground pivot.
- FitStem narrows object-space xz by `lerp(fit, 1, smoothstep(0.35, 1.15, |xz|))`. Here `fit = stem / crown` and `stem = DBH / profile(1.3 / heightScale)`, where the profile is the form's measured stem diameter by height (piecewise-linear, clamped).
- In three.js, FitStem is a relative morph target, offset `(−x(1−b), 0, −z(1−b))`, with the per-tree influence `1 − fit` written into the instance morph texture.
- **The engine crown base is ignored, as in Unity.** Forms have no lean and no stretch.
- Node test, all 8 forms × several engine sizes:
  - matrix error ≤ 1.9e-7;
  - top height error ≤ 1.3e-6 m;
  - fitted DBH / engine DBH = 0.997–1.013.

**Yaw.**
- Unity yaw = `((Variation(id) >> 8) & 255) / 255 × 360°`.
- Unity places the stand at world `(xM, yM, zM)` (`RackStand.cs` line 144) and its FBX import mirrors X, while this scene uses `z = −zM`. The three.js yaw is therefore `π − yawUnity`.
- The golden test checks the float32 Unity yaw bit-exactly, and the double yaw used by the scene within 1e-4°.

**Draw calls (InstancedMesh, one draw per form per draw material).**
- A form contributes one InstancedMesh per draw material, with all trees of that form instanced in it.
- The packed materials are bark, branch, deadwood, fracture and foliage. Branch and deadwood have identical map, normal map, normal scale and sidedness and differ only in colour factor, so they share one draw material. The colour factor is moved into the vertex colours, so material colour × vertex colour is unchanged: max |Δ| 3.5e-8 in Node, and in the browser the overview and close-ups differ by at most 1 LSB from the unmerged build.
- So a form draws **3 batches** (bark, branch+deadwood, foliage), or 4 for BrokenTop / Habitat (+ fracture).
- Scenario 1 at year 0 shows 7 forms (no Habitat), so Sitka = 6 × 3 + 1 × 4 = **22 draws**, against Pass 7's 9 (3 forms × 3). The page total goes from 57 to **70**.
- Worst case, with all 8 forms present: 6 × 3 + 2 × 4 = 26 Sitka draws (+17 over Pass 7).
- Slice driver D01 (5-rack, 1,344 Sitka, 7 forms): before the merge it failed at 84 full-scene calls and 41 stand batches (limits ≤ 77, < 40). After the merge D01 passes at 77 calls and 34 stand batches, exactly at the call limit (base: 64 calls, 21 batches).
- Triangles fall from 10.49 M to 3.86 M: the forms are about 10.6 k triangles each, against Pass 7's far denser LOD0 models.
- Shaders: the forms reuse the Lambert program variants, so the program count falls from 24 to 23.
- Shared resources: 26 form geometries (8 forms, with the Habitat crown pieces shared), 4 draw materials, 4 textures.

**Morph texture sharing.**
- Every primitive of a form carries the same single FitStem target with the same per-tree influence.
- Only the first primitive of each form bucket owns the instance morph texture (`setMorphAt`). The others point at it, so there is one per form instead of one per primitive.
- `InstancedMesh.dispose` disposes the shared texture once per mesh. In three r180 that repeat dispose is a harmless no-op, and teardown is verified to leave 0 geometries and 0 textures.

**Picking.**
- Form bark-role primitives (trunk, branches, deadwood, fracture / brackets) are pick targets alongside the existing proxies. Needle cards never are.
- Trunk clicks at 1.3 m and crown clicks at 0.62 H resolve the right tree for all 8 forms in the browser.
- `InstancedMesh.raycast` ignores morph targets, so the trunk pick volume is the unmorphed (slightly wider) stem. This is a small generosity, not a miss.

**Colour.**
- Materials are MeshLambert with map + normalMap. The colour is the packed glTF factor × `SITKA_FORMS_DAYLIGHT_BALANCE`: foliage `[1.30, 1.46, 1.56]`, wood `[1.18, 1.18, 1.16]`, the same daylight multipliers as Pass 7.
- The cut-out uses alphaTest + DoubleSide, and joins the existing crown cut-out list (crown opacity lens) like Pass 7.
- No neon: see the overviews. The forms read darker than Pass 7. Over the stand area of the 1920 overview, the mean RGB is `51.5 / 60.1 / 38.5` after against `58.1 / 78.9 / 50.8` before. This is closer to the dark blue-green of real Sitka, but the balance was not separately calibrated (see Gaps).

## Selection mapping (bit-exact port of `RackSitkaForms.Pick`)

```
Variation(s) = FNV-1a 32-bit over UTF-16 code units of s, then
               v = imul(v ^ (v >>> 16), 0x7feb352d) >>> 0;  v = (v ^ (v >>> 15)) >>> 0
Pick(id, habitat, crop):
  habitat tree                        -> Habitat           (wins over Crop)
  crop tree                           -> CropInterior
  visualHash(id) % 3 == 1             -> CropReleased      (the stand's existing 'edge' art slot)
  visualHash(id) % 3 == 2             -> Wolf              (the existing 'open' art slot)
  else bucket = Variation(id + '/form') % 100 over shares
       CropInterior 35 | CropInteriorB 29 | Forked 12 | ForkedB 9 | BrokenTop 6 | CropInterior 9
yaw = ((Variation(id) >> 8) & 255) / 255 * 360 deg (Unity), three.js yaw = pi - that
```

- Flags come only from existing frame props: `item.isHabitat` (`tr.isLiving && tr.isHabitatTree`, main.js) and `item.isCrop`. The server contract is unchanged.
- The golden vectors (`tests/view25d-sitka-variations/golden-vectors.json`, 283 rows) come from the C# source (generator `golden-vectors-generator.cs.txt`, .NET SDK 8.0.133). They include all 252 Scenario 1 tree IDs, crop rows, habitat rows, crop + habitat rows and 9 edge-case IDs.
- Scenario 1 at year 0 (racks MA-A and MA-B, 126 living Sitka each, no crop or habitat trees):

| Form | Trees |
|---|---|
| CropReleased | 90 |
| Wolf | 80 |
| CropInterior | 40 |
| CropInteriorB | 19 |
| Forked | 13 |
| ForkedB | 8 |
| BrokenTop | 2 |
| Habitat | 0 (appears when a tree is marked as a Habitat Tree) |

## Habitat derivation

`sitka-habitat.fbx`, at the pinned Unity commit `81f36cf9`, is the approved Habitat mesh.
- The B13 `derive.py` built it from `sitka-crop-interior.fbx`: it recentred the lower bole and added nine bracket-fungus shelves (1,260 triangles) in a third Trunk slot, which Unity draws with `SitkaB11Fracture`.
- Its crown is the CropInterior crown, which the packer stores once.
- It is packed from that FBX unchanged. Its fit data equals CropInterior's (source height 22.55 m, radius 3.2347 m).
- The fracture / bracket slot has no colour map. It uses the flat Unity fracture colour `[0.48, 0.326, 0.191]` with the shared bark normal map (scale 0.53), like `M_SitkaFracture`.

## Bytes

| Item | Before (cfbb8279) | After | Change |
|---|---:|---:|---:|
| `packs/sitkaforms.bin` | none | 5,715,274 | +5,715,274 |
| of which geometry | | 3,146,916 | |
| of which textures (4 JPEG, stored once) | | 2,568,358 | |
| `packs/sitka-spruce.bin` (Pass 7, fallback) | 19,378,413 | 19,378,413 | 0 (identical sha) |
| all other packs (11) | | | 0 (identical sha) |
| Packs fetched by the Scenario 1 page | 62,921,194 | 68,636,468 | +5,715,274 (+9.1%) |
| `geometry.js` (source, embedded in the UI dll) | 650,574 | 704,437 | +53,863 |
| `adapter.js` | 166,366 | 166,656 | +290 |
| `turntable.js` | 163,168 | 163,301 | +133 |

The fetched-bytes row comes from Content-Length in the browser driver. The per-pack sha256 pins are in `test-forms-node.mjs`.

## Telemetry

Chromium headless, `--use-angle=gl`, GPU `ANGLE (NVIDIA Corporation, NVIDIA GeForce GTX 980M/PCIe/SSE2, OpenGL 4.5.0)`, Scenario 1 replica, year 0.

| Viewport | Build | Draw calls | Triangles | Geometries | Textures | Programs | Frame median (ms) | Sitka draws |
|---|---|---:|---:|---:|---:|---:|---:|---|
| 1920×1080 | before | 57 | 10,488,062 | 52 | 35 | 24 | 19.6 | pass7 (9 batches) |
| 1920×1080 | after | 70 | 3,864,244 | 65 | 58 | 23 | 10.3 | sitka-forms (22 batches) |
| 1280×720 | before | 57 | 10,488,062 | 52 | 35 | 24 | 18.6 | pass7 |
| 1280×720 | after | 70 | 3,864,244 | 65 | 58 | 23 | 8.7 | sitka-forms (22 batches) |

`renderer.info` lifecycle, after build (both viewports identical):

| Step | Geometries | Textures | Programs | Calls |
|---|---:|---:|---:|---:|
| opening + 5 rebuilds | 65 | 58 | 23 | 70 (all six equal) |
| Crop mark (CropReleased → CropInterior) + Habitat mark (Wolf → Habitat) | 71 | 63 | 26 | |
| unmark / re-mark cycle | 71 | 63 | 26 (returns to the same resources) | |
| year 0 → 1, then 5 rebuilds | 71 | 63 | 26 (stable, forms kept) | |
| teardown | 0 | 0 | | |

- Before build: 5 rebuilds stay at 52 / 35 / 24 / 57; after designation 54 / 35 / 27; teardown 0 / 0.
- Textures 58 vs 35: an upload trace (texImage / texStorage) accounts for all of them. The trace was taken before the merge, at 65 textures; with 7 fewer geometries the count is now 58.
  - The scene textures: map / normal / cut-out, plus one instance morph texture per drawn form.
  - The rest are three.js internals: one morph-target array texture per morph geometry (every form draw geometry carries the FitStem target), plus the default 1×1 / cube placeholders.
  - All are created once, stay constant across rebuilds and are freed at teardown.
- Frame time falls because the forms have far fewer triangles than Pass 7.

## Screenshots

In `screenshots/`. These are 256-colour PNGs, downscaled where noted; the originals are kept in the scratch evidence.

| File | What |
|---|---|
| `after-scenario1-overview-1920x1080.png` | Scenario 1 overview at 1920×1080 (saved at 2/3 size, 1280×720) |
| `after-scenario1-overview-1280x720.png` | Scenario 1 overview at 1280×720 |
| `before-scenario1-overview-1920x1080.png`, `before-scenario1-overview-1280x720.png` | Same views on base (Pass 7) for comparison |
| `after-closeup-crop-CropInterior-1920x1080.png` | Crop Tree MA-A-0001 (marked) drawn as CropInterior |
| `after-closeup-forked-Forked-1920x1080.png` | MA-A-0032, Forked |
| `after-closeup-wolf-Wolf-1920x1080.png` | MA-A-0005, Wolf |
| `after-closeup-habitat-Habitat-1920x1080.png` | Habitat Tree MA-A-0003 (marked) drawn as Habitat, with the habitat ring |
| `after-probe-eight-forms-1920x1080.png` | Probe stand with one tree of each of the 8 forms, used for the trunk / crown pick checks |

The close-ups are 960×900 clips saved at 3/4 size.

## Checks

Results on the runtime-final code `0e06c3d9c`. The final commit adds only this handoff and its screenshots. After that commit every check was re-run, and the re-run is reported in the lane RETURN.

- Toolchain: .NET SDK 8.0.133 (run from `Tools/MultiRackSitkaP1Lab`, `-nodeReuse:false --disable-build-servers`); Node 26.15.1 with `NODE_OPTIONS=--no-warnings`; Chromium 156 headless, ANGLE gl.
- `.p0ref/SitkaLab.Core.dll` sha256 `9a99f781…34b3` was verified and is untouched.

| Check | Before (cfbb8279) | After |
|---|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 / 0 | 0 / 0 |
| `build/2d-gate/module-graph.mjs` | PASS, 48 modules, acyclic | PASS, 48 modules, acyclic |
| inline `style=` | 0 | 0 (none added in the diff; none in `multi/**`) |
| Full slice `run-view25d-slice-linux.sh` (units U01–U31 + driver 1920×1080) | **90 PASS / 0 FAIL** | **82 PASS / 8 FAIL**. The 8 are exactly U03, U04, U06, U18, U27, U28, U29 and U31, all in the known class (below). Every driver check passes, including D01 (77 calls, 34 stand batches) and Z01 (zero 404 / 5xx / CSP / console errors). |
| Slice units with the proposed tests patch (scratch copy of the final code) | n/a | 31 / 31 PASS, unit lines identical to base |
| `tests/startup-perf/recovery.mjs` | 13 / 13 PASS | 12 / 13: `remount` fails at `recovery.mjs:145` (known class); with the proposed one-line change, `remount` PASSes |
| `tests/view25d-tidy/test-overlay-seam.mjs` | 17 PASS | 17 PASS |
| `tests/view25d-tidy/test-scene-material-guard.mjs` | 7 PASS | 7 PASS |
| `tests/view25d-tidy/test-tree-manifest.mjs` | 22 PASS | 22 PASS |
| `tests/view25d-tidy/fingerprint-stand-scene.mjs` | preview `873108aa…`, plain `9c4f7c4f…`, assets `3fd35bad…` | Differs (Sitka draws forms). With the forms pack failed, it equals base exactly (`test-fallback-fingerprint.mjs`). |
| `check-payload-byte-identity.py cfbb8279 HEAD` | n/a | 9 / 9 existing blocks PASS. FAIL lines are additive only: new SITKAFORMS block and new asset files. |
| `test-selection-golden.mjs` (new) | n/a | 8 PASS (283 C# vectors incl. all 252 Scenario 1 IDs; float32 yaw bit-exact) |
| `test-forms-node.mjs` (new) | n/a | 15 PASS (pack / block pins, fit, picking all 8 forms, designation / year, shared resources, exact branch + deadwood merge, Pass 7 fallback) |
| `test-fallback-fingerprint.mjs` (new) | n/a | 3 PASS (fallback scene and asset diagnostics equal base) |
| `drive-sitka-forms-browser.mjs` (new), 1920×1080 + 1280×720 | 10 PASS (base build, label before) | 16 PASS (label after): 5 rebuilds stable; designation; unmark / re-mark; year; all 8 forms; trunk + crown picks; teardown 0 / 0; 0 console / CSP / HTTP errors |
| `git diff --check cfbb8279..HEAD` | n/a | clean (see RETURN for the final commit) |
| Fence | n/a | every changed path is under `src/Ui/multi/map/view25d/**`, `tests/view25d-sitka-variations/**` or this handoff folder |
| Privacy scan (diff, commit messages / authors, pack strings, PNG text chunks) | n/a | clean: no names, logins, emails, `/home/` or `/media/` paths. Authors are all `CCF Agent <agent@ccf.local>`. The only hits in `strings sitkaforms.bin` are random bytes inside compressed data. |
| Stray processes | none | none (only processes this lane started were ever stopped) |

## Known out-of-fence test failures (owner chose keep fence)

The owner chose to keep the fence. `tests/view25d-slice/**`, `tests/startup-perf/**` and `tests/view25d-tidy/**` are **not edited**. The failures below are all in the expected class: each test asserts that living Sitka draws Pass 7, or relies on a Pass 7 Sitka record or diagnostic. On the final commit they fail because Sitka now draws the display forms. No other unit or check fails.

The coordinator expected 4 files. It is actually **8 slice unit files plus `startup-perf/recovery.mjs`** (deviation, reported).

| # | File:line (failing assertion) | Assertion | Actual | Why (expected class) |
|---|---|---|---|---|
| U03 | `tests/view25d-slice/test-scots-pine-assets.mjs:211` | `ok(...)` "V2 species variant selection unchanged (procedural crown variant, 3 shapes; edge oaks and edge beeches draw their open-grown form key; other beeches the woodland form on their art-variant key)" | `false` (expected `true`) | Sitka asset records now carry `form:<Form>` variants, not the art-variant key. |
| U04 | `tests/view25d-slice/test-scots-pine-picking.mjs:137` | `ok(...)` "pick list gains 15 pine bark batches (lower/upper trunk + branch, 3 variants, LOD0 only); no foliage, no V2 asset batch" (base prints 9) | `false`: 15 asset pick batches (9 pine + 6 Sitka form wood) against the expected 3 × 3 = 9 | Sitka form wood batches are now pick targets too, so the pine-only pick batch count no longer holds. |
| U06 | `tests/view25d-slice/test-scots-pine-adapter-readiness.mjs:207` (`order` → `ok` at :78), reported by the parent at `:67` | "staggered: all required images parked, no unused pack or partial draw"; parent `assert.equal(res.status, 0, 'case staggered failed …')` | `false` (parked core 37, pine 7 against the expected 34, 6; trees 12, paths 6, packs 0 as expected); parent `1 !== 0` | The forms pack's 4 images join the parked buckets (core 37 / pine 7 instead of 34 / 6), and the new mount requests the optional pack again. |
| U18 | `tests/view25d-slice/test-realistic-trees.mjs:213` → `tests/view25d-assets/assert-tree-transform.mjs:15` | `assertTreeTransform(...)` for a living Sitka | `TypeError: Cannot read properties of undefined (reading 'crownRadiusM')` | The Pass 7 reference table has no entry for a `form:` model (forms use the Unity Fit, not `assetTreeTransforms`). |
| U27 | `tests/view25d-slice/test-sitka-pass7.mjs:228` | `ok(...)` "all three Pass 7 growth forms drawn (draws=pass7; tiers CropReleased:lod0x16, ForkedB:lod0x2, CropInterior:lod0x3, Forked:lod0x3, Wolf:lod0x8)" | `false` | Sitka draws `sitka-forms`; the tiers listed are the display forms. |
| U28 | `tests/view25d-slice/test-oak-pass5.mjs:334` → `assert-tree-transform.mjs:33` | "OA-CTRL-SITKA local dimensions, shared orientation and crown attachment: 1.1360806965827939" | `false` (error 1.136 against the Pass 7 transform) | The control Sitka is drawn as a form with the Unity Fit. |
| U29 | `tests/view25d-slice/test-beech-pass5.mjs:421` | `ok(...)` "every beech of both forms shares ONE bark and ONE leaf material …; asset diagnostics report draws=pass5, both forms (… next to oak pass5 / Sitka pass7)" | `false` | Only the Sitka side differs: `sitka.draws` is `sitka-forms`, not `pass7`. |
| U31 | `tests/view25d-slice/test-oak-sitka-joints.mjs:64` | `shared.assets.modelFor(speciesId, records[0].variant).stemJointM` | `TypeError: Cannot read properties of undefined (reading 'variant')` | No Pass 7 Sitka records exist (the forms have no stem joint: one matrix for trunk and crown). |
| SP | `tests/startup-perf/recovery.mjs:145` (mode `remount`) | `page.waitForFunction(() => testView.getDiagnostics().sitka.draws === 'pass7')` | `TimeoutError: Timeout 15000ms exceeded` (draws is `sitka-forms`) | Same class. The other 12 recovery modes PASS. |

**Tidy suite (`tests/view25d-tidy/**`).**
- `test-overlay-seam` (17), `test-scene-material-guard` (7) and `test-tree-manifest` (22) PASS on base and final.
- `fingerprint-stand-scene.mjs` prints digests to compare, with no assertion of its own. Base vs final differ, as expected, because the Sitka objects differ.
- The in-fence `tests/view25d-sitka-variations/test-fallback-fingerprint.mjs` runs that unmodified fingerprint with the forms pack failed. Stripping only the three new diagnostics keys, it gets **exactly the base digests**: preview `873108aa…`, plain `9c4f7c4f…`, assets `3fd35bad…`. So every non-Sitka scene object, instance byte, material and asset diagnostic is unchanged.
- `check-payload-byte-identity.py cfbb8279 HEAD` (a manual base-compare tool) reports all 9 existing payload blocks PASS (byte-identical). Its two FAIL lines are additive only:
  - the new SITKAFORMS block;
  - the new `fbx_binary.py`, `pack-sitka-forms.py` and `sitka-forms-provenance.json`, plus the 4-line `sitkaforms.bin` entry added to `geometry-packs-provenance.json` (insertions only).
  - No patch is proposed for it.

**Proposed patch for a later tests lane (NOT applied, NOT committed).**
- It pins the Pass 7 tests to the Pass 7 fallback: a 2-line `pass7-fallback.mjs` calls the existing `failPack('sitkaforms', …)` helper and is imported first in the 7 Pass 7 unit files.
- In U06, `sitkaforms` is added to the failed packs, and the optional pack is excluded from the single-request remount check.
- `recovery.mjs:145` waits for `sitka-forms`.
- The display forms themselves are covered by `tests/view25d-sitka-variations/**`.
- Validation:
  - In a scratch copy of the final code, the patched slice units give 31/31 PASS, with per-unit result lines identical to the base log.
  - The patched `recovery.mjs remount` PASSes against the final build.
  - `git apply --check` against the final tree is clean.

To apply it later, save the block below to a file and run `git apply <file>` from the repository root. Blank context lines are stored without their leading space (to keep `git diff --check` clean); `git apply --check` accepts the block as written.

```diff
diff --git a/Tools/MultiRackSitkaP1Lab/tests/startup-perf/recovery.mjs b/Tools/MultiRackSitkaP1Lab/tests/startup-perf/recovery.mjs
index 7ee1f44..0ae4d2e 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/startup-perf/recovery.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/startup-perf/recovery.mjs
@@ -142,7 +142,8 @@ async function check(page, url, mode) {
       assert.equal(await page.locator('.view25d-veil').count(), 1, 'cover missing Sitka foliage');
       await page.evaluate(() => release());
       await settle();
-      await page.waitForFunction(() => testView.getDiagnostics().sitka.draws === 'pass7');
+      // Living Sitka draws the eight display forms once the SITKAFORMS pack is ready (Pass 7 stays the fallback).
+      await page.waitForFunction(() => testView.getDiagnostics().sitka.draws === 'sitka-forms');
       assert.ok(await page.evaluate(() => testView.getDiagnostics().assets.treeLayer.bySpecies['sitka-spruce'].drawnBatches > 0));
     }
     if (mode === 'draw') assert.equal(await page.evaluate(() => window.drawn), true);
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/pass7-fallback.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/pass7-fallback.mjs
new file mode 100644
index 0000000..5027a74
--- /dev/null
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/pass7-fallback.mjs
@@ -0,0 +1,6 @@
+// Living Sitka draws the eight display forms (SITKAFORMS pack) once that pack is ready, with Pass 7 as the fallback. The tests
+// that cover Pass 7 (and fixtures built around it) import this module FIRST, before geometry.js / adapter.js, so the disk read
+// of packs/sitkaforms.bin fails and Sitka takes its Pass 7 fallback. The display forms are covered by tests/view25d-sitka-variations.
+import { failPack } from '../shared/woodland-packs.mjs';
+
+failPack('sitkaforms', 'Pass 7 fallback under test');
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass5.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass5.mjs
index 6eaef8d..fcbce70 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass5.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-beech-pass5.mjs
@@ -21,6 +21,7 @@
 //      shared beech leaves; the countryside hedgerow beeches draw the woodland form with its crown inside their clearance envelope;
 //   E2. mounted adapter: diagnostics.beech follows the cold mount (no draw -> pass5) and assetTierOf reports each drawn form;
 //   F. a TREES texture failure falls back cleanly to the V2 living beech; diagnostics say 'v2-fallback'.
+import './pass7-fallback.mjs';
 import assert from 'node:assert/strict';
 import { createHash } from 'node:crypto';
 import { readFileSync } from 'node:fs';
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-pass5.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-pass5.mjs
index 90ee845..2b18fa3 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-pass5.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-pass5.mjs
@@ -13,6 +13,7 @@
 //   E. picking and diagnostics report pass5, tier 0, source GLB, openCrownMaxStretch; Crown Transparency scales 0.50 cutoff and
 //      restores 0.50 exactly;
 //   F. TREES texture failure falls back cleanly to V2 living oak.
+import './pass7-fallback.mjs';
 import assert from 'node:assert/strict';
 import { createHash } from 'node:crypto';
 import { readFileSync } from 'node:fs';
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-sitka-joints.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-sitka-joints.mjs
index 27ab78c..e7cc2f0 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-sitka-joints.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-oak-sitka-joints.mjs
@@ -1,5 +1,6 @@
 // The two opaque meshes meet at a ring, not necessarily at the lowest foliage.
 // Exercise the instanced morph weights and matrices actually handed to Three.js, including inspection copies.
+import './pass7-fallback.mjs';
 import assert from 'node:assert/strict';
 import { Matrix4, Mesh, Vector3 } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
 import { buildStandScene, createSharedPrimitives, visualHash } from '../../src/Ui/multi/map/view25d/geometry.js';
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-realistic-trees.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-realistic-trees.mjs
index 4eb4569..c84b0de 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-realistic-trees.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-realistic-trees.mjs
@@ -15,6 +15,7 @@
 //   DBH, crown base and crown radius exactly (per-form references for Sitka), the trunk foot sits on the drawn ground;
 // - draw calls: aliased art variants (the oak interior form) share one bucket group; each Sitka form is its own group;
 // - disposal: every realistic geometry, material and texture is released exactly once.
+import './pass7-fallback.mjs';
 import { generatedSource, failPack } from '../shared/woodland-packs.mjs';
 import assert from 'node:assert/strict';
 import { createHash } from 'node:crypto';
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs
index c2df172..e527a48 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-adapter-readiness.mjs
@@ -128,7 +128,8 @@ const frame = { areaId: 'MA-R', sceneRevision: 1, mapMode: 'tree', selection: nu
 async function mountCase(mode) {
   // coreLens: data: URI length of every image parked in the 'core' bucket (tells the CORE and TREES images apart).
   const parked = { pine: [], core: [], packs: [], paths: [], coreLens: [] };
-  const failed = mode === 'binary-fail' ? ['pine'] : [];
+  // Sitka keeps its Pass 7 fallback here (the display forms pack is unavailable), so the image buckets stay as before.
+  const failed = mode === 'binary-fail' ? ['pine', 'sitkaforms'] : ['sitkaforms'];
   const io = browserPacks(FakeRenderer, { images: true, fail: failed });
   let recovered = false;
   const fails = (src, group) => !recovered && ((mode === 'jpeg-fail' && group === 'pine' && src.startsWith('data:image/jpeg')) || (mode === 'v2-fail' && group === 'core') ||
@@ -268,7 +269,9 @@ const CASES = {
     await c.release('paths');
     ok(c.covered(), 'remount also waits for all required images');
     await c.release('pine');
-    ok(renderCalls === 1 && complete(c) && c.requests.length === new Set(c.requests).size, 'one shared request, only the new mount draws');
+    // The unavailable Sitka display forms pack is asked for again by the new mount; every other pack is requested once.
+    const shared = c.requests.filter(name => name !== 'sitkaforms');
+    ok(renderCalls === 1 && complete(c) && shared.length === new Set(shared).size, 'one shared request, only the new mount draws');
     c.a.destroy();
   },

diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs
index f271725..106e974 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs
@@ -12,6 +12,7 @@
 // - pick proxies still cover every pine tree; pine deadwood stays procedural; rebuild is deterministic and the shared
 //   pine GPU resources are released exactly once.
 // In Node there is no Image decoder, so assets are geometry-only (untextured) and ready synchronously.
+import './pass7-fallback.mjs';
 import { failPack } from '../shared/woodland-packs.mjs';
 import assert from 'node:assert/strict';
 import { assertTreeTransform } from '../view25d-assets/assert-tree-transform.mjs';
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-picking.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-picking.mjs
index b6dc713..463cdf8 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-picking.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-picking.mjs
@@ -10,6 +10,7 @@
 //   empty-space ray misses;
 // - lookup alignment holds after setHidden rewrites the instances; V2 species and foliage are never pick batches;
 // - hover and click both raycast the same list with the same lookup contract (adapter source).
+import './pass7-fallback.mjs';
 import assert from 'node:assert/strict';
 import { readFileSync } from 'node:fs';
 import { dirname, join } from 'node:path';
diff --git a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass7.mjs b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass7.mjs
index 426cc77..97897d7 100644
--- a/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass7.mjs
+++ b/Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass7.mjs
@@ -14,6 +14,7 @@
 //      transparency scales Sitka 0.45 cutoff and restores 0.45 exactly;
 //   F. TREES texture failure falls back cleanly to V2 living Sitka; CORE + TREES failing restores procedural safety net;
 //   G. (Repair 1, B1) Sitka V2 deadwood gates on its own V2 textures only (unaffected by held/failing ground images).
+import './pass7-fallback.mjs';
 import assert from 'node:assert/strict';
 import { createHash } from 'node:crypto';
 import { browserPacks } from '../shared/woodland-packs.mjs';
```

## Gaps and deviations

1. **Deviation: draw material merge.** The full slice run found a real failure, driver D01 (draw budget). It was fixed in-fence: branch and deadwood, whose materials differ only in colour factor, now draw as one batch per form. So "one draw group per variation per material part" counts branch + deadwood as one part. Pixel output is unchanged (≤ 1 LSB).
2. **Out-of-fence tests fail (owner chose keep fence).** There are 8 slice unit files and `startup-perf/recovery.mjs` (remount), not the 4 the coordinator expected. All are in the "Sitka draws Pass 7" class (see above). The proposed patch is above and is not applied.
3. **Both Sitka packs download.**
   - A Sitka stand fetches `sitka-spruce.bin` (19.4 MB, Pass 7 = fallback) as well as `sitkaforms.bin` (5.7 MB): +5.7 MB, +9.1% fetched bytes for Scenario 1.
   - Dropping Pass 7 from the normal path would need a lazy fallback load. That was not done (Q2 = A keeps Pass 7 as the fallback).
4. **Colour balance not separately calibrated.**
   - The forms reuse Pass 7's daylight multipliers. They read darker and bluer than Pass 7 (stand-area mean RGB 51.5/60.1/38.5 against 58.1/78.9/50.8).
   - No neon and no z-fighting were seen in the overviews or close-ups, but the owner should sign off the look.
5. **Engine crown base is ignored,** as in Unity (Q3 = i). The live crown lift of the engine does not change a form's shape.
6. **Picking is slightly generous on trunks.** `InstancedMesh.raycast` ignores the FitStem morph, so the pick volume is the unmorphed stem. In both browsers, every form resolves trunk and crown clicks to the right tree.
7. **Draw calls rise:** +13 on Scenario 1 (57 → 70), +17 worst case with all 8 forms. The 5-rack D01 stand sits exactly at its 77-call limit, so any later addition to an all-Sitka large stand will trip D01. Triangles fall by 63% and the frame median roughly halves on the GTX 980M.
8. **Extra internal GPU textures** (58 against 35): one three.js morph-target array texture per morph geometry, plus one instance morph texture per drawn form. These are constant across rebuilds and freed at teardown (not a leak).
9. **Inspect Stand turntable is unchanged** apart from copying stem-fit influences when shown a form record. Whether the turntable should present forms differently was not explored (out of scope per Q2).
10. **Large-stand picking is slower.** In D01 (1,344 Sitka) the pick median rises from 1.3 ms to 6.1 ms (max 2.2 → 14.4 ms), because form wood is pickable. Synced frame time falls from 78.3 ms to 37.1 ms (median), and triangles fall from 52.3 M to 16.8 M.
11. **Frame-time numbers come from one machine** (GTX 980M through ANGLE/GL, headless Chromium). No Intel / low-end run.
12. **The `.p0ref` Core dll was used read-only** (sha256 verified). Unity was not run in this lane; the Unity selection and fit were ported from source and checked against C# golden vectors produced with .NET SDK 8.0.133.
13. **The slice runner needs the default `TMPDIR`.** With `TMPDIR` set to a long scratch path, the driver's Chromium exposed no CDP target (likely the Unix socket path limit). Run it without overriding `TMPDIR`.
