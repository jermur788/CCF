# BUILD HANDOFF: Hedgerow Foundation 2.5D surround wiring (multi-2d-hedgerow-foundation-v1)

**Status:** built, independently reviewed (GPT-6.2 Sol, review `11451525`: NEEDS CHANGES, 2 MAJOR + 1 MINOR) and
**repaired in Repair 1** (section 8). Delta re-review `d2d47361`: F1 and F3 resolved, one new MAJOR (R1-1) + one MINOR;
the owner authorised **Repair 2** (section 9) beyond the packet's single round. Delta re-review 2 `a7230b61`: R1-1 and
R1-2 resolved, two new MAJORs (R2-1, R2-2); the owner authorised **Repair 3** (section 10). Delta re-review 3 `999b792c`:
R2-2 resolved, no regressions, one remaining MAJOR (R3-1, partly exposed earth at some angled field-hedge joins), which
the **owner ruled non-blocking** on 2026-12-09 (section 11). **Not merged**; stopped for the single-integrator combine. Unity was not used and is not relevant (2.5D web view only).

| | |
|---|---|
| Feature branch | `feat/multi-2d-hedgerow-foundation-v1` (code commit: see `git log`; this file is in the same commit) |
| Base | `origin/integration/2d-sim` @ `707fbd1a1a52e3c2a5056c147fdf5d801bd692d2` (includes Sitka Pass 3), fetched 2026-12-09 |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| `.p0ref` | copied from an existing lab worktree; `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged; `build-p0-core-ref.sh` not run) |
| Workshop source (read only) | `<CCF-Asset-Workshop>/Hedgerow-Foundation-20261209` (OWNER APPROVED + LOCKED 2026-12-09). 458 files hashed before and after the build: byte-identical |
| Builder | Claude Opus 5.5 (one session; no subagents used for the build) |

## 1. What changed (9 files, all inside the allowed fence)

| File | Change |
|---|---|
| `src/Ui/multi/map/view25d/assets/pack-hedgebank.py` | **New** offline packer (stdlib). Pins the 15 interactive GLBs, 3 shared textures, the foliage normal map (checked, not embedded) and `exports/asset-manifest.json` by SHA-256; strict glTF parse (2 root nodes `Bank` + `Shrub`, identity transforms, `M_HedgeBank` / `M_HedgeFoliage` only, COLOR_0 required, skirt at -0.10 m, module spans); writes the generated `HEDGEBANK` block and its provenance. `--workshop` is required; no machine path is recorded. `--check` proves reproducibility |
| `src/Ui/multi/map/view25d/assets/hedgebank-provenance.json` | **New** provenance (sources, hashes, triangle counts, envelopes, texture de-duplication, material mapping, what is not embedded) |
| `src/Ui/multi/map/view25d/assets/README.md` | New "Hedgerow Foundation banks" section |
| `src/Ui/multi/map/view25d/geometry.js` | (a) generated `HEDGEBANK` block inserted right after `HEDGEROW`, before `DEADWOOD` (REGEN stays last); (b) `decodeHedgebankPayload`, `createHedgebankPrimitives` (shared geometries, **2 shared materials**, 3 shared textures, deferred image decode after CORE settles), `buildHedgerowBankLayer` (instanced, LOD, ground contact), `HEDGEBANK_LOD_DISTANCES_M`, `HEDGEBANK_MAX_DISTANCE_M`, `HEDGEBANK_MODULES`; (c) `createSharedPrimitives` creates / disposes `hedgebank`; (d) `embeddedTextureEntry` resolves the 3 new texture keys |
| `src/Ui/multi/map/view25d/surround.js` | `SURROUND_HEDGEBANK` constants, `hedgebankPlanCorners`, pure `deriveHedgerowBanks` and `layout.hedgerowBanks` (runs, modules, summary). Lane / field hedge plants get a plan-metadata side table (a `Map`, not layout data); the random-number order is unchanged, so every existing hedge plant and tree record is byte-for-byte what it was |
| `src/Ui/multi/map/view25d/adapter.js` | Minimal pass-through: build / mount / dispose the sibling group `surround-hedgerow-banks` (with the surround, on stand switch and destroy, and when the bank textures become ready) and diagnostics `hedgerowBanks`, `hedgebank`, `antialias` |
| `tests/view25d-slice/test-hedgerow-foundation.mjs` | **New** U26, 109 assertions (section 4) |
| `tests/view25d-slice/run-view25d-slice-linux.sh` | Registers U26 |
| `tests/view25d-slice/capture-hedgerow-foundation.mjs` | **New** real-browser capture (adapted from the hedgerow capture): waits for the banks, records bank summary, shared materials and the WebGL `antialias` flag, 6 screenshots, frame times; exits 1 if the banks are not drawn, the context is not antialiased, foliage lacks alphaToCoverage or any browser error occurs |

Untouched: `src/Core/**`, `src/Ui/multi/intro/**`, `turntable.js`, `multi.html`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`
(geometry.js is already an embedded resource), `build/2d-gate/module-graph.mjs` (no new JS module), `Assets/**`,
`Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, `origin/main`. No forestry, ecology or money maths was added in JS.

## 2. Packed assets (interactive LODs only; masters not embedded)

Generated block: **4,161,028 bytes**, SHA-256 `02188226990a842a1777272ecb08c7790224c237b2a1ded7cb4f2562ee43fce8`
(binary geometry 865,348 B, 1,153,800 B base64; textures 2,220,558 B, 2,960,820 B base64). `geometry.js` grows from
37,874,803 to 42,054,157 bytes (+4,179,354: the block plus ~18 KB of runtime code). Texture de-duplication: 45 GLB image
references, 3 files embedded once (31,087,812 B saved compared with one copy per GLB).

| GLB (`exports/`) | Triangles (Bank / Shrub / **Total**) | Bytes | SHA-256 |
|---|---|---|---|
| `glb/hedge_base_full_a_lod0.glb` | 720 / 3054 / **3774** | 3,295,004 | `788ebad8addfbdada8cdd407f51e7b09c7bea43842a6867f0bfb0c2c1ecbf372` |
| `glb/hedge_base_full_a_lod1.glb` | 200 / 1222 / **1422** | 3,114,796 | `5dd94e4508867cbdaeb249bc2013c852df9346fb7f52404295a84f9a5033705a` |
| `glb/hedge_base_full_a_lod2.glb` | 84 / 392 / **476** | 3,041,820 | `f3268aaaa7c961e9ef8db8453f31eaf9e0b74869501dc7ea0f993b73df9feef7` |
| `glb/hedge_base_full_b_lod0.glb` | 720 / 2868 / **3588** | 3,304,624 | `e838ff4f9cdb1539d5cbe2b8a3b29de4e6a837dcabc0742bfce5147925f27c3a` |
| `glb/hedge_base_full_b_lod1.glb` | 200 / 1218 / **1418** | 3,120,592 | `e7171433a50f1b953da2d515bc5182c391fa4ff0eabb7f0944ceabbcc889ed68` |
| `glb/hedge_base_full_b_lod2.glb` | 84 / 426 / **510** | 3,045,684 | `bc3d88b8992a2c183da771ac089f71902467089b85d5be848eac0248c69aa3a2` |
| `glb/hedge_base_field_low_lod0.glb` | 720 / 3098 / **3818** | 3,327,424 | `fbbc97eed43c32852850ff8eaa0ce435aaa2098d3162745b59f042cd1651f198` |
| `glb/hedge_base_field_low_lod1.glb` | 200 / 1020 / **1220** | 3,113,288 | `52924822446f8ab6f6cb18e3c9420816731e8a24260919f6279f875ebbfd4427` |
| `glb/hedge_base_field_low_lod2.glb` | 84 / 446 / **530** | 3,048,448 | `fc809271e8296b1bc2fb8bf066887d89a12d369277ffc24036750a0c9e0ed386` |
| `glb/hedge_base_gappy_lod0.glb` | 720 / 2896 / **3616** | 3,349,184 | `8a52103a8ef779cde174287b5c75f8f78e69534c8eb8c7724c64685b899c7b0f` |
| `glb/hedge_base_gappy_lod1.glb` | 200 / 1256 / **1456** | 3,142,596 | `a7bbc3f6339ca911a7c813ad7553a2c248bf60270e8561739f7342d6d3b98f59` |
| `glb/hedge_base_gappy_lod2.glb` | 84 / 562 / **646** | 3,061,276 | `0d05e9dd7cf0512bbdc3acad73f1245a303f22b9cd094ee4b010fe9430c52fab` |
| `glb/hedge_base_endcap_lod0.glb` | 324 / 1594 / **1918** | 3,183,284 | `f9419081d381127a1eeba4e96df91916b3f8b23d67a2f96587d60f0b6227abd3` |
| `glb/hedge_base_endcap_lod1.glb` | 100 / 620 / **720** | 3,066,104 | `8157b68e1de390d8a632f4679ed11e2c401a008080588cd82a6f7e2ef945a2f1` |
| `glb/hedge_base_endcap_lod2.glb` | 48 / 218 / **266** | 3,017,924 | `df0fa1f78cdacad2e6c4a05464c41bfdcb1db6a1de786288a4fb9753831c2d58` |

| Texture (`exports/`) | Key | Size | Bytes | SHA-256 | Embedded |
|---|---|---|---|---|---|
| `textures/hedgerow_bank_albedo.jpg` | `hedgebank-bank` | 1024² | 413,470 | `3af0665d0568d4efeffecb3d303619ff6aec690a2fa61f6dfa5b541540e6b189` | once (byte-identical in 15 GLBs) |
| `textures/hedgerow_bank_normal.jpg` | `hedgebank-bank-normal` | 1024² | 856,798 | `8066028047a06ecad93fee632adee07863d2eeb74a886e4be5a324a89b1afd2f` | once (15 GLBs) |
| `textures/hedgerow_foliage_albedo.png` | `hedgebank-foliage` | 1024² | 950,290 | `845a65fb286d73714ae0e28f86f34e4c66aea2024b81d1dee18a0db99df6908e` | once (15 GLBs) |
| `textures/hedgerow_foliage_normal.png` | — | 1024² | 763,435 | `4e109cc056efbadd2336d52320a877b16eec1fafb085c9e32fda6ffab570f831` | **not embedded** (checked byte-identical in 15 GLBs; TREES / HEDGEROW convention) |

Manifest pin: `exports/asset-manifest.json` SHA-256 `761bc94526197d306137e7676b8ceefa22edf6c81dfb61701d69af7eaba949ba`
(status "owner approved, locked"). The 8 existing blocks (ASSET, GROUND, PINE, TREES, SITKA3, HEDGEROW, DEADWOOD, REGEN)
and `paths-road.js` are byte-identical to base (per-block SHA-256 compared with base, and each still matches its own
provenance pin inside U26).

## 3. How it works

**Materials (owner engine requirement).** One shared `MeshLambertMaterial` for the bank and the shrub stems / stakes (bank
atlas + bank normal map, scale 1, `COLOR_0`, opaque, `FrontSide`) and one for every card (foliage atlas, `alphaTest: 0.45`,
**`alphaToCoverage: true`**, `DoubleSide`, `COLOR_0` rim-to-core tint, opaque pass). Both use the surround mist fade. The
2.5D view already creates its WebGL2 context and `WebGLRenderer` with `antialias: true`; the real-browser capture on the
GTX 980M reports `getContextAttributes().antialias === true` (new diagnostic `antialias`).

**Layout (`surround.js`, pure and deterministic).**
- *Woodland perimeter:* one bank per outer loop. Its centre line starts from the planned perimeter hedge line (2.8 m outside
  the stand) and is moved outward so that it passes **exactly through every hedgerow standard** (hawthorn, sessile oak,
  beech; 0.0 m trunk offset in every fixture). The trees are not moved and every existing hedge-plant and tree record is
  unchanged. Between standards the offset blends smoothly; points that would cross at a concave stand corner are dropped.
- *Camera-facing south side:* keeps the planned 2.8 m line and uses `field_low` (about 1.36 m tall), keeping the existing
  rule that the south side never hides the stand at the default view (the standards are never there either). North / east /
  west use `full_a` / `full_b` alternation with occasional `gappy` (about 12 %).
- *Farm lane and field boundaries:* `field_low` with occasional `gappy` (about 10 %), along the planned lane hedge lines and
  along the field boundaries (lattice hedge points grouped per pair of neighbouring fields, ordered, split at gaps,
  smoothed). Each lane / field run is bent locally through its own hedgerow trees, so their trunks also sit on a centre line.
- *Modules:* straight chords along the centre line, 6 m nominal, shortened on curves so a chord never strays more than 0.2 m
  from the line (length scale 0.55–1.25; down to ~0.34 only for tight corner chords and very short spans). Joints are
  seamless (chord ends coincide). Joints turning more than 30° get one short filler module along the bisector. Every
  module gets a deterministic 180° flip.
- *Ends:* the access road cuts any bank it crosses. At the woodland entrance the perimeter bank stops 2.8 m either side of
  the road centre line and is closed by two `hedge_base_endcap` modules (noses exactly at the cut), never blocking the rack
  entrance or the road. Field gateways and other plan gaps also end in end-caps. A run end within 4 m of another bank
  joins it instead (hedge junction, no cap). Very short runs get end-caps only (scale 0.6–1.4).
- *Clearance:* no module's conservative plan rectangle (1.28 m half width + 0.3 m card overhang) comes within the 1.0 m
  stand clearance or onto the road.

**Drawing (`geometry.js`).** One `InstancedMesh` per (module, LOD, primitive): **31 draw calls** on the test stands.
Static LOD by distance from the stand union, like the hedgerow trees: **LOD0 ≤ 10 m** (the whole perimeter bank), **LOD1 ≤ 40 m**,
**LOD2** to the plan's **170 m reach** (Repair 1: the planner stops and caps runs there; every planned module is drawn).
Each module is a vertical shear of the kit mesh (stems stay upright): its centre line runs straight between its two end
heights and its across slope follows the drawn ground. Two modules sharing a joint use the same joint height (Repair 1),
and each joint is lowered just enough that no sampled bank-foot point of either neighbour floats; the 10 cm skirt hides
the rest. A small per-instance tint (0.94–1.04) breaks repetition.
The group is non-pickable, `presentationOnly` / `displayOnly`, casts no shadows and has zero simulated trees.

**Lifecycle.** Images decode only after CORE settles (cold-mount CORE readiness unchanged). Until ready, no bank group is
drawn (no placeholder). A payload failure → `hedgebank.state = 'unavailable'`; an image failure → `'failed'`; in both cases
the stand, the surround and the realistic hedgerow trees are unaffected. Stand switch disposes only the per-footprint
instanced meshes; destroy releases the shared geometries / materials / textures exactly once.

## 4. Verification (Linux; `/usr/bin/dotnet` SDK 8.0.133; node v26.15.0 with `NODE_OPTIONS=--no-warnings`)

| # | Gate | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (in `Tools/MultiRackSitkaP1Lab`) | **0 warnings, 0 errors** |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 41 modules, acyclic, 1 module script tag (no new module, no relaxed check) |
| 3 | `python3 -I -B assets/pack-hedgebank.py --workshop <…>/Hedgerow-Foundation-20261209 --check` | **PASS** (block and provenance reproducible); 8 existing blocks byte-identical to base |
| 4a | U26 `tests/view25d-slice/test-hedgerow-foundation.mjs` | **PASS, 205 assertions** (Repair 3; 178 at Repair 2, 144 at Repair 1, 109 at first build) |
| 4b | Slice units `SKIP_DRIVE=1 run-view25d-slice-linux.sh` | **26/26 PASS** (base: 25/25) |
| 4c | `tests/view25d-hedgerows/test-hedgerow-deblob.mjs`, `test-hedgerow-hawthorn-oak-beech.mjs` (outside the write fence, run unchanged) | **PASS 44 / 34** (same as base) |
| 4d | `tests/view25d-assets/test-asset-geometry.mjs`, `test-asset-log-orientation.mjs`, `tests/view25d-management-graphics/test-mg-units.mjs` | **FAIL on base too**, with identical messages (pre-existing: asset render-path / crown-height assertions, MG-UNITS 4/119: GR-U01 block order, crown height, SP-U14, UC-U10). Not caused by this change |
| 4e | Real browser (Chromium, ANGLE GL, GTX 980M, 1920×1080), `capture-hedgerow-foundation.mjs` | **PASS**: banks drawn, `antialias` true, foliage `alphaToCoverage` true, 0 console / network / CSP errors |
| 5 | `git diff --check`; `.p0ref`; ports `:33767`, `:43649`, `:46593`; workshop | clean; `9a99f781…34b3` unchanged; free (not used); 458 files byte-identical |
| 6 | Skipped on purpose (packet) | full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, Unity |

U26 covers: payload / provenance / block order / 8 pins; 15 models, triangle counts, COLOR_0, Bank + Shrub, skirt, spans;
textures embedded once and SHA-256-exact; the 2 shared materials; MSAA source guard; per fixture (two racks + entrance,
16×80 m lanes + entrance, three lanes, pentagon, irregular): determinism, all standards on the centre line, ≥ 95 % of
boundary trees on a bank (149–157 per fixture; worst trunk offset 0.275 m < 0.28 m), clearance (closest 1.018 m),
road (closest 2.238 m from the centre line, road half width 2.0 m), module kinds per group / side, gappy share and flips,
scale bounds, seamless joints (0 unmatched), exactly one end-cap per open end (nose ≤ 0.001 m off), the entrance cut
(noses 2.80 / 2.80 m from the road); drawing on flat and sloped (0.15 / 0.05) ground: 31 draw calls, LOD counts and
cut-off, shared resources only, **no sampled bank foot floats** (max 1.7e-6 m), burial ≤ 0.231 m, flags, raycast;
disposal; adapter lifecycle (pending → ready → stand switch → double destroy → remount) and atob / texture failures.

**Cost (real browser, synthetic MA-1 two-rack stand, 244 Sitka).** Frame time median / p95: base 3.5 / 12.2 ms →
feature 5.3 / 8.0 ms (two runs of the same capture: 4.9–5.3 ms median). Rendered triangles per frame 407,327 → 1,083,441
(the banks add ~640–680k; draw calls 62 → 93). On the Node fixture the banks are 639,110 triangles (budget assertion ≤ 700k).

Evidence (outside the repository): `<Files>/CCF/Verification/MultiRack2D-HedgerowFoundation-Build-20261209/`:
`capture-hedgebank-final2/` (6 screenshots + telemetry), `capture-base-707fbd1a/` (base frame times),
`regress-feature/` and `regress-base/` (unit logs), `blocks-base.txt`, `workshop-before.sha256` / `workshop-after.sha256`.

Re-run:
```
cd Tools/MultiRackSitkaP1Lab
/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs
python3 -I -B src/Ui/multi/map/view25d/assets/pack-hedgebank.py --workshop <CCF-Asset-Workshop>/Hedgerow-Foundation-20261209 --check
NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-hedgerow-foundation.mjs
NODE_OPTIONS=--no-warnings SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence dir outside the repo>
# real browser: start bin/Release/net8.0/sitkap1-ui.dll on a scratch copy of fixtures/derived, then
NODE_OPTIONS=--no-warnings node tests/view25d-slice/capture-hedgerow-foundation.mjs --url <server url>multi --out <dir> --angle gl
```

## 5. Interpretations to confirm (reviewer / owner)

1. **Bank aligned to the trees, not trees to the bank.** On the north / east / west sides the perimeter bank now runs
   through the standards, 5.0–7.3 m out from the woodland edge (a grass headland between), instead of on the planned 2.8 m
   line. The trees could not move onto the 2.8 m line without their crowns entering the 1 m stand clearance.
2. **South side low.** The camera-facing south perimeter uses `field_low`, not `full_a` / `full_b`, keeping the existing
   "south side never hides the stand" rule.
3. **Static, distance-based LOD** (same approach as the hedgerow trees), not camera-driven switching: with the orthographic
   camera the screen size does not depend on distance, and static buckets keep the instanced batches stable.
4. **Far reach of 170 m** to keep the triangle cost near the stand's own (Repair 1: applied by the planner, with end-caps
   at the cut). The owner may prefer banks further out (`SURROUND_HEDGEBANK.reachM`).
5. **Foliage normal map not embedded** (TREES / HEDGEROW convention); the bank normal map is embedded.

## 6. Known limitations (honest list)

- Corners are approximated by straight chords (≤ 0.2 m off the line) plus a short filler module on sharp joints; at tight
  corners the shrub cards overlap and the bank tops intersect slightly. The kit has no corner piece.
- On sloped ground a module is a single sheared plane: a few bank-foot points sink up to ~0.23 m (never float). Centre
  lines meet exactly at every joint; the bank feet can still differ by up to ~6 cm at a straight joint because each module
  has one across slope (an affine instance cannot twist).
- 2–5 boundary trees per fixture are not on a bank (at road cuts or in very short runs); they stand free beside it.
- The cost is real: about +640k triangles and +1.4–1.8 ms median frame time on the GTX 980M for the synthetic stand. Weaker
  GPUs were not measured.
- Visual review is limited to the screenshots above; no owner sign-off of the in-game look yet.

## 7. Next step

Independent review on `review/multi-2d-hedgerow-foundation-v1` (`INDEPENDENT-REVIEW.md` in this folder), then the
single-integrator combine. Do not merge from this branch directly.

## 8. Repair 1 (2026-12-09): review `11451525` findings

| Finding | Fix | Proof |
|---|---|---|
| **F1 MAJOR**: on the east–west rack fixture (U20 MA-1, L-shaped road alongside the west bank) one entrance end-cap and its neighbour were silently dropped by the final clearance filter, leaving a flat cut | `surround.js`: the cut test now also stops a bank where **either side** (1.28 m out) comes within the road half width + 0.2 m (a bank running alongside the road), not only where its centre line is within 2.8 m. A run whose end-cap or end module would still touch the stand clearance or the road is **shortened from that end and re-laid** (0.5 m steps, at most 8 m) instead of losing modules. Runs shorter than 3 m are omitted entirely (no stub) | U26 gains the MA-1 east–west fixture: both entrance caps present (noses 3.47 / 2.80 m from the road centre line, on opposite sides); every fixture asserts `droppedModules === 0` and exactly one end-cap per open run end |
| **F2 MAJOR**: the 170 m draw-time cut-off removed single modules, leaving 21 exposed flat ends | The reach moved into the planner (`SURROUND_HEDGEBANK.reachM = 170`): runs are cut at the reach like any other gap and end in end-caps; `buildHedgerowBankLayer` draws every planned module (`HEDGEBANK_MAX_DISTANCE_M` removed; `options.maxDistanceM` only for tests) | U26 checks the **rendered** subset: instance → record mapping rebuilt, 0 exposed module ends (only end-cap noses and hedge-junction ends are open) on 3 fixtures × flat / sloped |
| **F3 MINOR**: 0.231 m height step at a straight joint on the sloped fixture (modules lowered independently) | Plan modules carry `joints` ids ('run:cut'); the renderer gives both modules at a shared joint the same end height (one ground reading, one drop = the larger need of the two), so centre lines are continuous | U26 compares the two drawn modules at every shared joint in **scene coordinates**: centre-line gap ≤ 1.6e-5 m (float32) at 594–646 joints per fixture, bank-foot step at straight joints ≤ 0.057 m; no sampled foot floats (≤ 1.7e-6 m) |

Planner effect (two-rack fixture): 769 planned modules (was ~1,820 planned / ~760 drawn), all drawn; 73 end-caps;
0 dropped; 0 trimmed; boundary trees counted within the reach (80/81 on a bank, worst trunk offset 0.098 m). Layer: 769 modules, 31 draw
calls, 638,658 triangles. Real browser (rebuilt Release dll): banks drawn, antialias true, foliage alphaToCoverage true,
0 browser errors, 798 of 798 planned modules drawn, 1,085,267 rendered triangles (was 1,083,441), floatMax 0. The frame
times of that capture are **not valid**: another session's Blender render held the GPU at 100 % during it (median 22 ms);
the pre-repair clean-GPU numbers in section 4 still describe the cost (same triangle count).

Re-verified after Repair 1: Release build 0/0; module graph PASS; packer `--check` PASS (HEDGEBANK block unchanged);
slice units 26/26; hedgerow deblob 44 and hawthorn/oak/beech 34 PASS; the same three pre-existing base failures;
`git diff --check` clean; `.p0ref` unchanged; workshop untouched. Evidence: `<Files>/CCF/Verification/MultiRack2D-HedgerowFoundation-Build-20261209/repair1/`.

## 9. Repair 2 (2026-12-09, owner-authorised): delta review `d2d47361`

| Finding | Fix | Proof |
|---|---|---|
| **R1-1 MAJOR**: a field run near the 170 m reach was labelled a junction with a run that was then skipped as a stub under 3 m, so its drawn end stayed flat with no bank to run into; U26 exempted it on the label alone | `surround.js`: runs are laid first (`layOne`), then every junction end is checked to land within `planHalfWidthM` of a laid non-filler module of **another** run; if not (target skipped or shortened away), that end becomes an end-cap and the run is re-laid, repeated until stable (new summary field `junctionsCapped`) | U26 gains the reviewer's fixture (two 40 × 32 m plots, rack x = -40): `junctionsCapped` 1; on every fixture all junction ends land in another drawn bank (83–95 per fixture); the rendered-subset check now exempts a junction end only when it is actually buried in another drawn bank (0 exposed ends, 640 joints continuous on the new fixture flat and sloped). Control: the new U26 run against Repair 1's `surround.js` fails on exactly this fixture |
| **R1-2 MINOR**: boundary trees beyond reach - 2.5 m were excluded even when standing on a drawn bank | Such trees are now counted (in both numerator and denominator) when their trunk sits on a drawn bank | Reviewer's fixture reports 78/81 (was 77/80) |

Re-verified after Repair 2: Release build 0/0; module graph PASS; packer `--check` PASS (HEDGEBANK block unchanged); U26
178/178; slice units 26/26; hedgerow deblob 44 and hawthorn/oak/beech 34 PASS; the same three pre-existing base failures;
`git diff --check` clean; `.p0ref` unchanged; workshop 458 files unchanged; protected ports free. Evidence:
`<Files>/CCF/Verification/MultiRack2D-HedgerowFoundation-Build-20261209/repair2/`. No browser re-capture (geometry-only
planner change; the GPU was shared with another session's render).

## 10. Repair 3 (2026-12-09, owner-authorised): delta review 2 `a7230b61`

| Finding | Fix | Proof |
|---|---|---|
| **R2-1 MAJOR**: a junction counted as buried when it landed within the 1.28 m all-parts half width, but the earth Bank mesh is only ~0.97 m wide, so some junction ends showed a flat earth profile | `surround.js`: a junction end now has to land on the neighbour's **earth bank band**: within `bankBuryM` 0.3 m of a laid 6 m module's centre line, or of an end-cap's full-width first `capFullWidthM` 1.5 m (never the tapered nose); the planner accepts only within 0.28 m (`buryMarginM`). An end that lands off that band but within 4 m is **snapped** onto the nearest such centre line (a short extra segment, or the end vertex moved when the landing point lies back along the run) and re-laid (`junctionsSnapped`); otherwise it becomes an end-cap. A final pass repeats until stable. A single-cap stub now starts exactly at its junction end (cap scale up to 1.75). Pinned trees become breakpoints down to 1.8 m from a span end, so the snapped ends do not pull chords off trunks | U26: every junction end on every fixture lands within 0.3 m of another drawn earth bank (not a nose); the rendered exposed-end check uses the same 0.3 m band (was 1.33 m). Control: the new U26 run against Repair 2's `surround.js` (given the new constants) fails on the junction-landing assertion. A 60-layout rotated-rectangle sweep (`repair3/sweep.mjs`, the previous reviewer's style): 0 problem layouts (0 dropped modules, every junction landed, 2 entrance caps each, deterministic); 1,840 snaps, 25 junction caps; slowest layout 277–291 ms |
| **R2-2 MAJOR**: the final clearance guard could drop an interior perimeter module (rotated stand), leaving a ~3 m gap with flat ends (also in Repair 1) | `surround.js` `layOne`: a module in the middle of a run that cannot keep the stand clearance / road guard **splits** the run there (its chord + card overhang removed) into two runs, each ending in an end-cap at the gap (closed loops re-open at the gap); parts shorter than 3 m are omitted. End modules keep the trim-and-re-lay rule. Nothing is dropped silently (`splitRuns`) | U26 gains the reviewer's rotated fixture: `splitRuns` ≥ 1, 0 dropped, the two entrance caps beside the road still present, 0 exposed rendered ends |

Diagnostics (U26): boundary trees on a bank per fixture are listed in `repair3/u26.log`; e.g. two-rack 80/81 and the R1-1
fixture 81/81; every fixture ≥ 95 %.

Re-verified after Repair 3: Release build 0/0; module graph PASS; packer `--check` PASS (HEDGEBANK block unchanged); U26
205/205; slice units 26/26; hedgerow deblob 44 and hawthorn/oak/beech 34 PASS; the same three pre-existing base failures;
`git diff --check` clean; `.p0ref` unchanged; workshop 458 files unchanged; protected ports free. Evidence:
`<Files>/CCF/Verification/MultiRack2D-HedgerowFoundation-Build-20261209/repair3/`. No browser re-capture (planner-only change).

## 11. Owner ruling (2026-12-09): R3-1 accepted as non-blocking

Delta re-review 3 (`999b792c`, GPT-6.2 Sol) resolved R2-2 and found no regressions across 214 layouts (determinism, zero
dropped modules, both entrance caps, F1 / F3 / R1-1 / R1-2 still fixed, clearance and road guarantees), but kept one
MAJOR: **R3-1**, where a field hedge meets another at an angle its earth end can stay partly visible. The worst measured case
(45° rotated two-plot fixture) lands on the low, tapering part of another hedge's end-cap and leaves about 0.27 m of crest
open; on MA-1 one run meets the very tip of another at an angle. The reviewer's other layouts show only sub-millimetre
centre flags. Foliage occlusion and in-browser appearance were not part of that measurement.

The owner was offered a Repair 4 (join only onto the full-height middle of another hedge and only when the whole end profile
is covered, otherwise cap) and chose instead to **accept R3-1 as non-blocking** for this branch. The review branch verdict
therefore still reads `INTEGRATION DECISION: NEEDS CHANGES`; the owner's ruling authorises the combine on `54dce67b` with
R3-1 recorded as a known limitation and a candidate follow-up (stricter junction rule + whole-profile test).

Known limitation added to section 6: at some angled field-hedge junctions part of the earth bank end can show (worst
measured ~0.27 m of crest), mostly far from the stand and partly hidden by the shrub cards.
