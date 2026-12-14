# Sunny-Day Lighting & Three-Species Daylight Balance, Closer Warm Summer Haze, Session-Only `?unlock=builder`, and `module-graph.mjs` Heap Fix — Build Handoff

**Task:** `view25d-sunny-lighting-unlock-heap-20261214`
**Status:** READY FOR ROUND 2 INDEPENDENT REVIEW (Repair 1 completed) — Round 1 blocking finding (`e2be0952acdc9ff22a8f7f5a296d6945f902a364`: selected open-grown sessile oak p99 highlight clipping under `[3.40, 3.85, 2.95]`) resolved by re-calibrating `sessile-oak-foliage` to `[2.55, 2.95, 2.25]`, confirmed by offline Three.js r180 Lambert probe (`p99 <= 0.3792` at `1x`, `p99 <= 0.7584` at `2x` focal tint across all 4 yaws on woodland and open-grown oak). All required offline verification gates re-run and PASS (`dotnet build -c Release` 0W/0E, `module-graph.mjs` under default Linux Node heap, `pack-trees.py --check` 13/13 + 8/8 generated blocks byte-identical, `unlock-parity` 21/21, `demo1-builder` 47/47, `hedgerow-hawthorn-oak-beech` 35/35, `hedgerow-deblob` 44/44, `tree-manifest` 22/22, and native Linux `SKIP_DRIVE=1 run-view25d-slice-linux.sh` 30/30 PASS). Live Edge/WebGL rendering, `Core.Tests`, and Unity checks NOT TESTED.
**Branch:** `feat/multi-2d-sunny-lighting-unlock-heap-20261214` (pushed to `origin`; **STOPPED BEFORE MERGE**)
**Base:** `4bc0fddd88b6d1eff085f60077e44749754d6087` (`origin/integration/2d-sim`, untouched; `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched)
**Executed by:** `antigravity/gemini-4-neon/high` (authorised primary-builder backup; Round 1 review `e2be0952acdc9ff22a8f7f5a296d6945f902a364` by `codex/gpt-6.2-sol/high`; Repair 1 by `antigravity/gemini-4-neon/high`; see `routing-ledger.jsonl`)
**Deferred scope:** **Pass 2 Hedgerow Banks** is explicitly deferred and untouched by this task (`HEDGEBANK` packed asset block remains byte-identical to base).

All paths below are repository-relative.

## What Changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | Replaced dim overcast rig with exported `SUNNY_DAY_LIGHTING` (bright sky-blue / warm-meadow hemisphere, warm-white direct sun with crisp shadows, lifted sky-bounce fill); `renderer.setClearColor` and `scene.background` follow `SURROUND_PALETTE.mist` (`#e9eef0`) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` | Non-asset runtime code only: added exported `TREES_DAYLIGHT_BALANCE` display-layer linear RGB multipliers for realistic `TREES` materials (and carried into cloned hedgerow oak/beech materials) while preserving `MeshLambertMaterial` matte shading and `vertexColors: true`; **Repair 1** lowered `sessile-oak-foliage` from `[3.40, 3.85, 2.95]` to `[2.55, 2.95, 2.25]` for `p99 < 1.0` highlight headroom at both `1x` and `2x` focal tint; updated & exported `HEDGEROW_MIST` (`#e9eef0`, `nearShare: 0.35`, `hazeStartM: 28`, `hazeEndM: 95`, `fullM: 185`) to match `SURROUND_PALETTE.mist` and `SURROUND_MIST`. **Zero edits to any packed binary/base64 asset block (8/8 blocks byte-identical).** |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js` | Shifted `SURROUND_SOURCE_PALETTE.mist` / `SURROUND_PALETTE.mist` from `#d6d8cb` to luminous pale sunny-day horizon haze `#e9eef0`; pulled `SURROUND_MIST` closer (`28..95..185 m`) so the stand stays crisp and outer fields fade gently after ~1–2 surrounding fields; trimmed far-outer rings (`SURROUND_DIMENSIONS.reachM` `380 -> 248 m` preserving 12 m outer grid phase, `SURROUND_HEDGEBANK.reachM` `170 -> 135 m`, field lattice `fieldReach` `320 -> 183.5 m`, lane hedges `<= 195 m`, solitary field trees `20 @ 45..300 m -> 14 @ 45..175 m`, valley-side copses `7x14 @ 190..360 m -> 4x10 @ 115..175 m`) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | Added pure exported helper `hasSessionBuilderUnlockParam(search)` recognising `?unlock=builder` and `?unlock=1` without touching browser storage; kept `DEMO1_BUILDER_TESTING_UNLOCK = false` and `builderUnlockState(storage, testingUnlock = DEMO1_BUILDER_TESTING_UNLOCK)` untouched |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | Wired `hasSessionBuilderUnlockParam(window.location.search)` into `currentBuilderUnlock()` (`DEMO1_BUILDER_TESTING_UNLOCK \|\| sessionBuilderUnlock()`); never mutates `localStorage` |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | Replaced quadratic character-by-character `out += ' '` string accumulation in `stripCommentsAndStrings` and `stripCommentsKeepStrings` with O(n) chunk-slice + `' '.repeat(...)` array join preserving exact UTF-16 index and newline semantics on all well-formed JS inputs (see qualification note below) |
| `Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` | Added `R1-01b` verifying default locked state, `?unlock=builder` / `?unlock=1` session-only unlock without mutating `localStorage`, locked behaviour for `?unlock=0` / `?unlock=false` / unrelated params, immediate lock restoration when param is removed, and preserved permanent Scenario 1 unlock |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-surround-layout.mjs` | Updated mist hex pin (`#e9eef0`) and added closer summer haze bounds check |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-surround-disposal.mjs` | Added assertions for `SUNNY_DAY_LIGHTING` mounted light rig and `HEDGEROW_MIST` <-> `SURROUND_MIST` / `SURROUND_PALETTE.mist` seamless parity |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-realistic-trees.mjs` | Added assertion verifying `TREES_DAYLIGHT_BALANCE` on Sitka Pass 6, Sessile Oak Pass 4 (pinned to `[2.55, 2.95, 2.25]` in Repair 1), and European Beech Pass 4 R6 while keeping matte `MeshLambertMaterial` and `vertexColors: true` |

Not changed: `pack-*.py`, `*-provenance.json`, `.p0ref`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `src/Core/**`, `tests/Core.Tests/**`, `src/Ui/wwwroot/**`, `multi.css`, `encyclopedia/**`, `panels/**`, `lenses/**`, `turntable.js`, `tutorial/runner.js`, `dialogs/woodland.js`, or any offline workshop directory.

## Item 1: Sunny-Day Lighting & Three-Species Daylight Balance

### Lighting Rig (`adapter.js`, `SUNNY_DAY_LIGHTING`)

| Light | Before (Overcast) | After (Sunny Irish Day) | Purpose |
|---|---|---|---|
| `HemisphereLight` | sky `#dfeaf2`, ground `#3b3424`, intensity `1.10` | sky `#cfe8ff`, ground `#6b7248`, intensity `1.35` | Bright summer sky fill + warm sunlit meadow bounce under crowns instead of dark mud bounce |
| Sun `DirectionalLight` | colour `#fff0d6`, intensity `2.45`, shadow radius `2.5` | colour `#fff6e0`, intensity `3.15`, shadow radius `2.0` | Clear warm-white late-morning direct sun with crisp, readable PCF shadows (same WSW direction `(-0.62, 1.0, 0.38)`) |
| Fill `DirectionalLight` | colour `#9db8d8`, intensity `0.22`, pos `(55, 40, -45)` | colour `#bfd8f5`, intensity `0.42`, pos `(55, 40, -45)` | Lifted sky-bounce opposite fill so shaded crown interiors stay rich sunlit shadow rather than near-black |

### Three-Species Daylight Balance (`geometry.js`, `TREES_DAYLIGHT_BALANCE`)

Measured effective linear luminance (`texture_linear * COLOR_0_mean`) in the packed `TREES` block showed Beech Pass 4 R6 foliage at `0.2075`, Sitka Spruce Pass 6 foliage at `0.0542` (3.8x darker), and Sessile Oak Pass 4 foliage at `0.0165` (12.6x darker, with `COLOR_0` mean `~0.075` authored for overcast skies, though a small upper tail of oak foliage vertices reaches `0.75–0.80` green). Display-layer linear RGB material multipliers lift Sitka and sessile oak into sunlit daylight beside European beech while keeping `MeshLambertMaterial` matte shading, `vertexColors: true`, and clear species colour separation:

| Runtime Material Key | Multiplier `[R, G, B]` | Visual Role |
|---|---|---|
| `sitka-spruce-foliage` | `[1.30, 1.46, 1.56]` | Lifts dark Sitka needles while preserving cool blue-green conifer hue |
| `sitka-spruce-bark` | `[1.18, 1.18, 1.16]` | Balanced scaly trunk bark in warm sunlight |
| `sessile-oak-foliage` | `[2.55, 2.95, 2.25]` *(Repair 1; was `[3.40, 3.85, 2.95]`)* | Lifts overcast-tinted oak leaves ~3.7–3.8x in linear luminance (~1.75x sRGB brightness) into warm mid-green broadleaf foliage while keeping `p99 < 1.0` at both `1x` unit tint and `2x` focal selection tint |
| `sessile-oak-branch` | `[2.10, 2.10, 2.00]` | Lifts near-black interior crown boughs to shaded weathered oak timber (`0` over-1.0 samples at both `1x` and `2x`) |
| `sessile-oak-bark` | `[1.10, 1.10, 1.08]` | Balanced fissured trunk bark |
| `beech-foliage` | `[0.88, 0.90, 0.92]` | Keeps fresh sunlit beech green controlled at `1x` (`p99 = 0.770–0.813`) under `3.15` sun; note selected `2x` focal tint exceeds `1.0` at `p99` as in the untouched base rig (exact probe numbers below) |

Cloned countryside hedgerow oak and beech materials in `createHedgerowPrimitives` inherit `bMat.color.clone()` and `fMat.color.clone()` so hedgerow and stand trees share identical daylight balance.

### Repair 1 — Offline Three.js r180 Lambert Probe (`SUNNY_DAY_LIGHTING`, 100% Brightness)

**Round 1 blocking finding (`e2be0952acdc9ff22a8f7f5a296d6945f902a364`):** Under `[3.40, 3.85, 2.95]` with the `2x` focal selection tint (`SELECTION_FOCAL_SHADE = 2.0`), open-grown sessile oak reached `p99 > 1.0` (`1.009` at `90 deg` and `1.013` at `180 deg` in the reviewer's probe; `1.004` / `1.0345` reproduced in our probes), contradicting the original handoff's blanket `p99` no-clipping claim.

**Probe methodology:** Exact Three.js r180 `MeshLambertMaterial` linear lighting (`(hemi + sun + fill) * (balance * sRGBToLinear(map) * COLOR_0 * tint) / PI`, `NoToneMapping`, `SRGBColorSpace` output where linear `> 1.0` iff sRGB `> 1.0`), shipped colour & normal atlases with WebGL2 sRGB-decoded base-level bilinear sampling, double-sided tangent-space normal perturbation (`normalScale = 1.0` for oak/beech, `0.84` for Sitka), alpha cutout (`0.50` oak, `0.45` Sitka/beech), default orthographic viewing direction (`40 deg` polar, `22 deg` azimuth), four yaws (`0 deg`, `90 deg`, `180 deg`, `270 deg`), 36 uniform-area barycentric samples per triangle (unweighted across triangles, no occlusion/mip selection).

#### Sessile Oak Foliage — Repaired `[2.55, 2.95, 2.25]` (All 4 Yaws, `1x` Unit Tint & `2x` Focal Tint)

| Mesh (`n` after 0.50 cutout) | Tint | Yaw | Mean max-RGB | Mean Lum (lin) | `p99` max-RGB | Max max-RGB | Samples `> 1.0` |
|---|---|---:|---:|---:|---:|---:|---:|
| Woodland (`sessile-oak:mature:0`, `n = 125,714`) | `1x` | `0 deg` | `0.0459` | `0.0401` | `0.3594` | `1.1383` | `3` (`0.002%`) |
| Woodland (`n = 125,714`) | `1x` | `90 deg` | `0.0462` | `0.0404` | `0.3595` | `1.0095` | `1` (`0.001%`) |
| Woodland (`n = 125,714`) | `1x` | `180 deg` | `0.0448` | `0.0391` | `0.3618` | `1.0598` | `2` (`0.002%`) |
| Woodland (`n = 125,714`) | `1x` | `270 deg` | `0.0449` | `0.0392` | `0.3541` | `1.1492` | `4` (`0.003%`) |
| Woodland (`n = 125,714`) | `2x` | `0 deg` | `0.0918` | `0.0801` | `0.7187` | `2.2766` | `365` (`0.290%`) |
| Woodland (`n = 125,714`) | `2x` | `90 deg` | `0.0925` | `0.0808` | `0.7190` | `2.0191` | `381` (`0.303%`) |
| Woodland (`n = 125,714`) | `2x` | `180 deg` | `0.0896` | `0.0782` | `0.7236` | `2.1197` | `353` (`0.281%`) |
| Woodland (`n = 125,714`) | `2x` | `270 deg` | `0.0898` | `0.0783` | `0.7081` | `2.2984` | `342` (`0.272%`) |
| Open-grown (`sessile-oak:open:0`, `n = 159,780`) | `1x` | `0 deg` | `0.0458` | `0.0399` | `0.3676` | `1.0716` | `3` (`0.002%`) |
| Open-grown (`n = 159,780`) | `1x` | `90 deg` | `0.0478` | `0.0417` | `0.3792` | `0.9928` | `0` (`0.000%`) |
| Open-grown (`n = 159,780`) | `1x` | `180 deg` | `0.0502` | `0.0438` | `0.3777` | `1.0949` | `2` (`0.001%`) |
| Open-grown (`n = 159,780`) | `1x` | `270 deg` | `0.0481` | `0.0419` | `0.3666` | `1.2092` | `4` (`0.003%`) |
| Open-grown (`n = 159,780`) | `2x` | `0 deg` | `0.0915` | `0.0797` | `0.7352` | `2.1431` | `523` (`0.327%`) |
| Open-grown (`n = 159,780`) | `2x` | `90 deg` | `0.0957` | `0.0835` | `0.7584` | `1.9857` | `567` (`0.355%`) |
| Open-grown (`n = 159,780`) | `2x` | `180 deg` | `0.1004` | `0.0877` | `0.7554` | `2.1898` | `545` (`0.341%`) |
| Open-grown (`n = 159,780`) | `2x` | `270 deg` | `0.0962` | `0.0839` | `0.7332` | `2.4184` | `475` (`0.297%`) |

- **Vertex-inclusive barycentric cross-check** (`k = 7`, 36 pts/tri including corners/edges; `n = 83,444` woodland / `106,250` open-grown): at `[3.40, 3.85, 2.95]` open-grown `2x` hit `p99 = 0.9936–1.0345`; at repaired `[2.55, 2.95, 2.25]`, woodland `p99 = 0.3688–0.3787` (`1x`) / `0.7376–0.7574` (`2x`, `over1 = 290–303`), and open-grown `p99 = 0.3807–0.3963` (`1x`, `over1 = 0–2`) / `0.7614–0.7927` (`2x`, `over1 = 423–459`).
- **Tail note (no overstated claims):** Because a small subset of packed oak foliage vertices carries high green `COLOR_0` (`0.75–0.80`), rare extreme samples still exceed `1.0` (`0–4` samples or `<= 0.003%` at `1x`, and `342–567` samples or `<= 0.355%` at `2x`), but `p99` is strictly `< 1.0` across all 4 yaws on both woodland (`<= 0.7236`) and open-grown (`<= 0.7584`, `<= 0.7927` vertex-inclusive) oak at both `1x` and `2x` focal tint.

#### Companion Species & Oak Branch Completeness Probe (Same Dense 36-Sample/Tri r180 Probe, Range Across 4 Yaws)

| Mesh (`n`) | Multiplier `[R, G, B]` | Tint | Mean max-RGB | Mean Lum (lin) | `p99` max-RGB | Max max-RGB | Samples `> 1.0` |
|---|---|---|---:|---:|---:|---:|---:|
| Oak woodland branch (`181,152`) | `[2.10, 2.10, 2.00]` | `1x` / `2x` | `0.0044–0.0054` / `0.0088–0.0107` | `0.0038–0.0046` / `0.0076–0.0092` | `0.0264–0.0374` / `0.0527–0.0747` | `0.1220–0.1488` / `0.2440–0.2976` | `0` / `0` |
| Oak open branch (`221,580`) | `[2.10, 2.10, 2.00]` | `1x` / `2x` | `0.0068–0.0081` / `0.0136–0.0163` | `0.0059–0.0070` / `0.0118–0.0139` | `0.0420–0.0618` / `0.0840–0.1236` | `0.1442–0.1901` / `0.2885–0.3802` | `0` / `0` |
| Sitka Pass 6 dominant (`279,549`) | `[1.30, 1.46, 1.56]` | `1x` / `2x` | `0.0729–0.0775` / `0.1459–0.1550` | `0.0630–0.0670` / `0.1260–0.1340` | `0.3626–0.3702` / `0.7251–0.7404` | `0.5848–0.6005` / `1.1695–1.2009` | `0` / `204–252` (`<=0.090%`) |
| Sitka Pass 6 mature (`244,979`) | `[1.30, 1.46, 1.56]` | `1x` / `2x` | `0.0735–0.0746` / `0.1469–0.1492` | `0.0635–0.0645` / `0.1270–0.1289` | `0.3555–0.3590` / `0.7110–0.7180` | `0.5752–0.6237` / `1.1505–1.2475` | `0` / `155–190` (`<=0.078%`) |
| Sitka Pass 6 suppressed (`341,864`) | `[1.30, 1.46, 1.56]` | `1x` / `2x` | `0.0710–0.0716` / `0.1420–0.1432` | `0.0614–0.0619` / `0.1227–0.1237` | `0.3492–0.3526` / `0.6984–0.7051` | `0.5994–0.6122` / `1.1989–1.2243` | `0` / `230–264` (`<=0.077%`) |
| Beech Pass 4 R6 woodland (`97,973`) | `[0.88, 0.90, 0.92]` | `1x` / `2x` | `0.1469–0.1494` / `0.2938–0.2987` | `0.1298–0.1319` / `0.2596–0.2639` | `0.7701–0.7869` / `1.5402–1.5738` | `1.1178–1.1231` / `2.2355–2.2463` | `104–130` (`<=0.133%`) / `5,078–5,117` (`<=5.223%`) |
| Beech Pass 4 R6 open (`170,107`) | `[0.88, 0.90, 0.92]` | `1x` / `2x` | `0.1569–0.1601` / `0.3138–0.3202` | `0.1386–0.1415` / `0.2773–0.2831` | `0.8038–0.8129` / `1.6077–1.6257` | `1.1206–1.1232` / `2.2413–2.2465` | `249–259` (`<=0.152%`) / `10,556–11,340` (`<=6.666%`) |

*(Note: in untouched base `4bc0fddd` overcast lighting with `[1, 1, 1]`, bright European beech foliage already had `p99 = 1.319–1.363` at `2x` focal tint because `SELECTION_FOCAL_SHADE = 2.0` doubles its near-1.0 `COLOR_0`; `[0.88, 0.90, 0.92]` keeps `1x` beech `p99 <= 0.8129` under the `3.15` sun.)*

### Settings Brightness Slider Preservation

The existing **Stand view brightness** slider (`store.js` `BRIGHTNESS` `0.75..1.45`, default `1.0`, applied via `:root[data-view-brightness="NN"] .view25d-canvas { filter: brightness(...) }` in `multi.css`) is untouched and scales cleanly on top of the new sunny-day `100%` baseline.

## Item 2: Closer Warm Summer Aerial Haze & Far-Outer Ring Trimming

| Parameter | Before (`4bc0fddd`) | After | Notes |
|---|---|---|---|
| Haze colour (`SURROUND_PALETTE.mist`, `adapter.js` clear/bg, `geometry.js` `HEDGEROW_MIST.colorHex`) | `#d6d8cb` (dreary overcast olive-grey) | `#e9eef0` (luminous pale sunny-day sky-horizon haze) | Matched across surround ground/props, scene clear/background, hedgerow trees, and hedgerow banks |
| `SURROUND_MIST` / `HEDGEROW_MIST` | `nearShare: 0.3`, `hazeStartM: 25`, `hazeEndM: 150`, `fullM: 330` | `nearShare: 0.35`, `hazeStartM: 28`, `hazeEndM: 95`, `fullM: 185` | Stand stays 100% crisp (`< 28 m`); gentle summer haze across 1st–2nd surrounding fields (`28..185 m`) |
| `SURROUND_DIMENSIONS.reachM` | `380 m` | `248 m` | Preserves 12 m outer terrain grid phase (`380 - 248 = 132 = 11 * 12`) while extending past `fullM` (`185 m`) and sharpening ground texture texel density by ~53% |
| `SURROUND_HEDGEBANK.reachM` | `170 m` | `135 m` | Cuts far-outer banks already deep in haze |
| Field lattice `fieldReach` | `320 m` | `183.5 m` | Trims outer field hedges past `fullM` while keeping ~1–2 surrounding fields intact |
| Solitary field trees / valley copses | `20` (`45..300 m`) / `7 x 14` (`190..360 m`) | `14` (`45..175 m`) / `4 x 10` (`115..175 m`) | Removes invisible far-ring trees buried past the horizon |

### Measured Countryside GPU Savings (Two 40 x 40 m Racks with Entrance)

| Layer / Metric | Before (`4bc0fddd`) | After | Delta |
|---|---:|---:|---:|
| `surround` ground vertices | `14,098` | `9,324` | `-4,774` (`-33.9%`) |
| `surround` triangles | `69,492` | `43,008` | `-26,484` (`-38.1%`) |
| Planned hedge plants | `3,471` | `1,359` | `-2,112` (`-60.8%`) |
| Layout countryside trees (incl. willows) | `347` | `161` | `-186` (`-53.6%`) |
| `surround-hedgerow-trees` drawn trees | `278` | `121` | `-157` (`-56.5%`) |
| `surround-hedgerow-trees` triangles | `3,544,512` | `1,564,100` | `-1,980,412` (`-55.9%`) |
| `surround-hedgerow-banks` drawn modules | `779` | `584` | `-195` (`-25.0%`) |
| `surround-hedgerow-banks` triangles | `645,736` | `545,646` | `-100,090` (`-15.5%`) |
| **Total countryside GPU triangles** | **`4,259,740`** | **`2,152,754`** | **`-2,106,986` (`-49.5%`)** |

All surrounding countryside elements remain strictly visual (`simulatedTrees: 0`, zero forestry/money maths, idempotent WebGL disposal verified by U16/U17/U26 and `test-hedgerow-deblob`).

## Item 3: Session-Only Tester Woodland Builder Unlock (`?unlock=builder` / `?unlock=1`)

- `store.js` keeps `export const DEMO1_BUILDER_TESTING_UNLOCK = false;` and `export function builderUnlockState(storage, testingUnlock = DEMO1_BUILDER_TESTING_UNLOCK)` untouched.
- Added pure helper `export function hasSessionBuilderUnlockParam(search)` parsing `URLSearchParams` and returning `true` only when an `unlock` parameter equals `builder` (case-insensitive, trimmed) or `1`.
- Wired into `main.js` `currentBuilderUnlock()`: `builderUnlockState(browserStorage(), DEMO1_BUILDER_TESTING_UNLOCK || sessionBuilderUnlock())`.
- **Zero `localStorage` mutation:** `hasSessionBuilderUnlockParam` and `sessionBuilderUnlock` never call `setItem` or `recordBuilderUnlock`. When unlocked via query param on a fresh profile, `builderUnlockState` returns `{ unlocked: true, earned: false, testing: true }` (showing the existing `"Unlocked for owner testing"` chip in `dialogs/woodland.js`), and removing the query parameter immediately restores `{ unlocked: false, earned: false, testing: false }`.
- Normal Scenario 1 completion continues to persist permanent unlock (`earned: true, testing: false`) via `tutorial/runner.js` -> `recordBuilderUnlock`.

## Item 4: O(n) Heap Fix in `build/2d-gate/module-graph.mjs`

- Replaced the character-by-character `out += ' '` / `out += c` ConsString-building loops in `stripCommentsAndStrings(src)` and `stripCommentsKeepStrings(src)` with O(n) `charCodeAt` range scanning into a `chunks` array (`src.slice(start, i)` for intact code runs and `' '.repeat(count)` for stripped comments/strings) joined once via `chunks.join('')`.
- **Semantic preservation qualification (Round 1 review `e2be0952`):** Preserves exact output, UTF-16 code-unit indices, and newline semantics on all well-formed JS inputs (ordinary LF preserved; escaped LF inside a string replaced with spaces as in base). On malformed EOF edge cases (trailing backslash escape or unterminated block comment at EOF), the O(n) scanner stops cleanly at EOF rather than emitting extra trailing spaces beyond `src.length` as the base loop did.
- Verified under **default Linux Node (`v26.15.0`) heap** (NO `--max-old-space-size`) across all 46 modules including the ~72 MB `geometry.js`: **PASS in `1.35 s`, peak RSS `449,792 KB` (~439 MB)**.

## Verification Summary (Observed Results — Repair 1)

Protected ports `:33767`, `:43649`, `:46593` untouched; no servers, live browsers, or Unity launched.

| Gate | Command / Scope | Observed Result |
|---|---|---|
| Build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (SDK `8.0.133`) | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| Module graph (default heap) | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` (Linux Node `v26.15.0`, NO `--max-old-space-size`) | **PASS** — `46` modules, acyclic, all reachable from `main.js`, `1` module `<script>` tag (`1.35 s`, peak RSS `449,792 KB`) |
| Packer `--check` (carry) | `python3 src/Ui/multi/map/view25d/assets/pack-trees.py --check` | **PASS** — `13/13` CHECK PASS (`TREES` block `44,381,999` B, SHA-256 `f608761f7c8884e13e0926a7d1c698e3a77be72e25b646e91f29cdabc94a2cf2`) |
| Generated-block byte identity | Base (`4bc0fddd`) vs worktree across all 8 generated blocks in `geometry.js` | **PASS** — `8/8` byte-identical (`ASSET`, `GROUND`, `PINE`, `TREES`, `HEDGEROW`, `HEDGEBANK`, `DEADWOOD`, `REGEN`) |
| Offline Three.js r180 Lambert probe | Both oak meshes (woodland + open-grown), oak branch, Sitka Pass 6 (3 forms), Beech Pass 4 R6 (2 forms); 4 yaws, `1x` & `2x` focal tint | **PASS** — repaired oak `[2.55, 2.95, 2.25]` keeps `p99 <= 0.3792` (`1x`) and `p99 <= 0.7584` (`2x`; `<= 0.7927` vertex-inclusive) across all 4 yaws on both woodland and open-grown oak |
| Unlock parity | `NODE_OPTIONS=--no-warnings node tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` | **PASS** — `21 passed, 0 failed` |
| Demo 1 builder | `NODE_OPTIONS=--no-warnings node tests/demo1-builder/demo1-builder.test.mjs` | **PASS** — `47 passed, 0 failed` |
| Hedgerow trees | `NODE_OPTIONS=--no-warnings node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** — `35 assertions` |
| Hedgerow deblob | `NODE_OPTIONS=--no-warnings node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS** — `44 assertions` |
| Tree manifest | `NODE_OPTIONS=--no-warnings node tests/view25d-tidy/test-tree-manifest.mjs` | **PASS** — `22 assertions` |
| Native Linux 2.5D slice runner (`SKIP_DRIVE=1`) | `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp-dir>` | **PASS — `30/30` PASS** (`0 failed`; U01 `31`, U02 `8+5`, U03 `33`, U04 `13`, U05 `17`, U06 `27`, U07 `9`, U08 `35`, U09 `35`, U10 `27`, U11 `15`, U12 `9`, U13 `27`, U14 `136`, U15 `151`, U16 `41`, U17 `30`, U18 `29`, U19 `19`, U20 `26`, U21 `25`, U22 `18`, U23 `15`, U24 `48`, U25 `88`, U26 `205`, U27 `19`, U28 `24`, U29 `29`, U30 `17`) |
| `.p0ref` integrity | `sha256sum .p0ref/SitkaLab.Core.dll` | **PASS** — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged (`build-p0-core-ref.sh` never run) |
| Diff / fence / privacy | `git diff --check`, file-fence audit, privacy & host-path scan | **PASS** — clean, zero forbidden edits, zero personal names or host paths |

**Explicitly skipped / unverified (per task packet):** Live Edge / Chromium WebGL visual verification of the sunny-day lighting calibration, three-species visual balance, player-visible highlight clipping severity, and closer summer haze look; `Core.Tests`; `Phase1Save.Tests`; full `2d-gate.sh`; and Unity.
