# Sunny-Day Lighting & Three-Species Daylight Balance, Closer Warm Summer Haze, Session-Only `?unlock=builder`, and `module-graph.mjs` Heap Fix — Build Handoff

**Task:** `view25d-sunny-lighting-unlock-heap-20261214`
**Status:** READY FOR INDEPENDENT REVIEW — all four scoped items implemented cleanly inside the file fence and all required offline verification gates PASS (incl. `dotnet build -c Release` 0W/0E, `module-graph.mjs` under default Linux Node heap, `pack-trees.py --check` 13/13 + 8/8 generated blocks byte-identical, `unlock-parity` 21/21, `demo1-builder` 47/47, `hedgerow-hawthorn-oak-beech` 35/35, `tree-manifest` 22/22, `hedgerow-deblob` 44/44, and native Linux `SKIP_DRIVE=1 run-view25d-slice-linux.sh` 30/30 PASS). Live Edge/WebGL rendering, `Core.Tests`, and Unity checks NOT TESTED.
**Branch:** `feat/multi-2d-sunny-lighting-unlock-heap-20261214` (pushed to `origin`; **STOPPED BEFORE MERGE**)
**Base:** `4bc0fddd88b6d1eff085f60077e44749754d6087` (`origin/integration/2d-sim`, untouched; `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360`, untouched)
**Executed by:** `antigravity/gemini-4-neon/high` (authorised primary-builder backup; see `routing-ledger.jsonl`)
**Deferred scope:** **Pass 2 Hedgerow Banks** is explicitly deferred and untouched by this task (`HEDGEBANK` packed asset block remains byte-identical to base).

All paths below are repository-relative.

## What Changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` | Replaced dim overcast rig with exported `SUNNY_DAY_LIGHTING` (bright sky-blue / warm-meadow hemisphere, warm-white direct sun with crisp shadows, lifted sky-bounce fill); `renderer.setClearColor` and `scene.background` follow `SURROUND_PALETTE.mist` (`#e9eef0`) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` | Non-asset runtime code only: added exported `TREES_DAYLIGHT_BALANCE` display-layer linear RGB multipliers for realistic `TREES` materials (and carried into cloned hedgerow oak/beech materials) while preserving `MeshLambertMaterial` matte shading and `vertexColors: true`; updated & exported `HEDGEROW_MIST` (`#e9eef0`, `nearShare: 0.35`, `hazeStartM: 28`, `hazeEndM: 95`, `fullM: 185`) to match `SURROUND_PALETTE.mist` and `SURROUND_MIST`. **Zero edits to any packed binary/base64 asset block (8/8 blocks byte-identical).** |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js` | Shifted `SURROUND_SOURCE_PALETTE.mist` / `SURROUND_PALETTE.mist` from `#d6d8cb` to luminous pale sunny-day horizon haze `#e9eef0`; pulled `SURROUND_MIST` closer (`28..95..185 m`) so the stand stays crisp and outer fields fade gently after ~1–2 surrounding fields; trimmed far-outer rings (`SURROUND_DIMENSIONS.reachM` `380 -> 248 m` preserving 12 m outer grid phase, `SURROUND_HEDGEBANK.reachM` `170 -> 135 m`, field lattice `fieldReach` `320 -> 183.5 m`, lane hedges `<= 195 m`, solitary field trees `20 @ 45..300 m -> 14 @ 45..175 m`, valley-side copses `7x14 @ 190..360 m -> 4x10 @ 115..175 m`) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | Added pure exported helper `hasSessionBuilderUnlockParam(search)` recognising `?unlock=builder` and `?unlock=1` without touching browser storage; kept `DEMO1_BUILDER_TESTING_UNLOCK = false` and `builderUnlockState(storage, testingUnlock = DEMO1_BUILDER_TESTING_UNLOCK)` untouched |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | Wired `hasSessionBuilderUnlockParam(window.location.search)` into `currentBuilderUnlock()` (`DEMO1_BUILDER_TESTING_UNLOCK \|\| sessionBuilderUnlock()`); never mutates `localStorage` |
| `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | Replaced quadratic character-by-character `out += ' '` string accumulation in `stripCommentsAndStrings` and `stripCommentsKeepStrings` with O(n) chunk-slice + `' '.repeat(...)` array join preserving exact UTF-16 index and newline semantics |
| `Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` | Added `R1-01b` verifying default locked state, `?unlock=builder` / `?unlock=1` session-only unlock without mutating `localStorage`, locked behaviour for `?unlock=0` / `?unlock=false` / unrelated params, immediate lock restoration when param is removed, and preserved permanent Scenario 1 unlock |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-surround-layout.mjs` | Updated mist hex pin (`#e9eef0`) and added closer summer haze bounds check |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-surround-disposal.mjs` | Added assertions for `SUNNY_DAY_LIGHTING` mounted light rig and `HEDGEROW_MIST` <-> `SURROUND_MIST` / `SURROUND_PALETTE.mist` seamless parity |
| `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-realistic-trees.mjs` | Added assertion verifying `TREES_DAYLIGHT_BALANCE` on Sitka Pass 6, Sessile Oak Pass 4, and European Beech Pass 4 R6 while keeping matte `MeshLambertMaterial` and `vertexColors: true` |

Not changed: `pack-*.py`, `*-provenance.json`, `.p0ref`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `src/Core/**`, `tests/Core.Tests/**`, `src/Ui/wwwroot/**`, `multi.css`, `encyclopedia/**`, `panels/**`, `lenses/**`, `turntable.js`, `tutorial/runner.js`, `dialogs/woodland.js`, or any offline workshop directory.

## Item 1: Sunny-Day Lighting & Three-Species Daylight Balance

### Lighting Rig (`adapter.js`, `SUNNY_DAY_LIGHTING`)

| Light | Before (Overcast) | After (Sunny Irish Day) | Purpose |
|---|---|---|---|
| `HemisphereLight` | sky `#dfeaf2`, ground `#3b3424`, intensity `1.10` | sky `#cfe8ff`, ground `#6b7248`, intensity `1.35` | Bright summer sky fill + warm sunlit meadow bounce under crowns instead of dark mud bounce |
| Sun `DirectionalLight` | colour `#fff0d6`, intensity `2.45`, shadow radius `2.5` | colour `#fff6e0`, intensity `3.15`, shadow radius `2.0` | Clear warm-white late-morning direct sun with crisp, readable PCF shadows (same WSW direction `(-0.62, 1.0, 0.38)`) |
| Fill `DirectionalLight` | colour `#9db8d8`, intensity `0.22`, pos `(55, 40, -45)` | colour `#bfd8f5`, intensity `0.42`, pos `(55, 40, -45)` | Lifted sky-bounce opposite fill so shaded crown interiors stay rich sunlit shadow rather than near-black |

### Three-Species Daylight Balance (`geometry.js`, `TREES_DAYLIGHT_BALANCE`)

Measured effective linear luminance (`texture_linear * COLOR_0_mean`) in the packed `TREES` block showed Beech Pass 4 R6 foliage at `0.2075`, Sitka Spruce Pass 6 foliage at `0.0542` (3.8x darker), and Sessile Oak Pass 4 foliage at `0.0165` (12.6x darker, with `COLOR_0` mean `~0.075` authored for overcast skies). Display-layer linear RGB material multipliers calibrate all three species into the same sunlit daylight while keeping `MeshLambertMaterial` matte shading, `vertexColors: true`, zero highlight clipping up to `p99`, and clear species colour separation:

| Runtime Material Key | Multiplier `[R, G, B]` | Visual Role |
|---|---|---|
| `sitka-spruce-foliage` | `[1.30, 1.46, 1.56]` | Lifts dark Sitka needles while preserving cool blue-green conifer hue |
| `sitka-spruce-bark` | `[1.18, 1.18, 1.16]` | Balanced scaly trunk bark in warm sunlight |
| `sessile-oak-foliage` | `[3.40, 3.85, 2.95]` | Lifts overcast-tinted oak leaves into warm mid-green broadleaf foliage between Sitka and beech (zero clipping at `p99`) |
| `sessile-oak-branch` | `[2.10, 2.10, 2.00]` | Lifts near-black interior crown boughs to shaded weathered oak timber |
| `sessile-oak-bark` | `[1.10, 1.10, 1.08]` | Balanced fissured trunk bark |
| `beech-foliage` | `[0.88, 0.90, 0.92]` | Keeps fresh sunlit beech green crisp without clipping sunlit top tips under `3.15` sun |

Cloned countryside hedgerow oak and beech materials in `createHedgerowPrimitives` inherit `bMat.color.clone()` and `fMat.color.clone()` so hedgerow and stand trees share identical daylight balance.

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

- Replaced the character-by-character `out += ' '` / `out += c` ConsString-building loops in `stripCommentsAndStrings(src)` and `stripCommentsKeepStrings(src)` with O(n) `charCodeAt` range scanning into a `chunks` array (`src.slice(start, i)` for intact code runs and `' '.repeat(count)` for stripped comments/strings, preserving every `\n` and exact UTF-16 code-unit index so `dynMatch.index` slicing stays exact) joined once via `chunks.join('')`.
- Verified under **default Linux Node (`v26.15.0`) heap** (NO `--max-old-space-size`) across all 46 modules including the ~72 MB `geometry.js`: **PASS in `1.39 s`, peak RSS `449,988 KB` (~440 MB)**.

## Verification Summary (Observed Results)

Protected ports `:33767`, `:43649`, `:46593` untouched; no servers, live browsers, or Unity launched.

| Gate | Command / Scope | Observed Result |
|---|---|---|
| Build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (SDK `8.0.133`) | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| Module graph (default heap) | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` (Linux Node `v26.15.0`, NO `--max-old-space-size`) | **PASS** — `46` modules, acyclic, all reachable from `main.js`, `1` module `<script>` tag (`1.39 s`, peak RSS `449,988 KB`) |
| Packer `--check` (carry) | `python3 src/Ui/multi/map/view25d/assets/pack-trees.py --check` | **PASS** — `13/13` CHECK PASS (`TREES` block `44,381,999` B, SHA-256 `f608761f7c8884e13e0926a7d1c698e3a77be72e25b646e91f29cdabc94a2cf2`) |
| Generated-block byte identity | Base (`4bc0fddd`) vs worktree across all 8 generated blocks in `geometry.js` | **PASS** — `8/8` byte-identical (`ASSET`, `GROUND`, `PINE`, `TREES`, `HEDGEROW`, `HEDGEBANK`, `DEADWOOD`, `REGEN`) |
| Unlock parity | `NODE_OPTIONS=--no-warnings node tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` | **PASS** — `21 passed, 0 failed` |
| Demo 1 builder | `NODE_OPTIONS=--no-warnings node tests/demo1-builder/demo1-builder.test.mjs` | **PASS** — `47 passed, 0 failed` |
| Hedgerow trees | `NODE_OPTIONS=--no-warnings node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS** — `35 assertions` |
| Hedgerow deblob | `NODE_OPTIONS=--no-warnings node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS** — `44 assertions` |
| Tree manifest | `NODE_OPTIONS=--no-warnings node tests/view25d-tidy/test-tree-manifest.mjs` | **PASS** — `22 assertions` |
| Native Linux 2.5D slice runner (`SKIP_DRIVE=1`) | `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <tmp-dir>` | **PASS — `30/30` PASS** (`0 failed`; U01 `31`, U02 `8+5`, U03 `33`, U04 `13`, U05 `17`, U06 `27`, U07 `9`, U08 `35`, U09 `35`, U10 `27`, U11 `15`, U12 `9`, U13 `27`, U14 `136`, U15 `151`, U16 `41`, U17 `30`, U18 `29`, U19 `19`, U20 `26`, U21 `25`, U22 `18`, U23 `15`, U24 `48`, U25 `88`, U26 `205`, U27 `19`, U28 `24`, U29 `29`, U30 `17`) |
| `.p0ref` integrity | `sha256sum .p0ref/SitkaLab.Core.dll` | **PASS** — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged (`build-p0-core-ref.sh` never run) |
| Diff / fence / privacy | `git diff --check`, file-fence audit, privacy & host-path scan | **PASS** — clean, zero forbidden edits, zero personal names or host paths |

**Explicitly skipped / unverified (per task packet):** Live Edge / Chromium WebGL visual verification of the sunny-day lighting calibration, three-species visual balance, and closer summer haze look; `Core.Tests`; `Phase1Save.Tests`; full `2d-gate.sh`; and Unity.
