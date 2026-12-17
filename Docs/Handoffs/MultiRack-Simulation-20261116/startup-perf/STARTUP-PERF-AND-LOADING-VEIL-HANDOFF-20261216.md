# Woodland startup and loading veil · 16 December 2026

**17 December 2026.** The veil now covers only the first load of each mount. Later requests keep the map interactive. The 20 migrated tests pass. No PR, merge or integrated qualification.

- Branch `feat/multi-2d-startup-perf-and-loading-veil-20261216` from `origin/integration/2d-sim`
- Context and measured base `93706cd53c87ca92263ccd4f9dbea2d29a33f069`
- First repair from `605ba255d8b44b60f5cc690ffeff54007c8b474b`. This round starts from `7568fb8129ed4f343bbeb23b87dc254b83573e64`. Renderer commit `1873789b03b3654d9b76cfd8abf9966c3872271c`, measured with tests at `c994a549be51eae9d90b457f7d04629ad2dc446b`. Integration has advanced separately.
- Initial checkout clean. Scope limited to renderer and converters, binary resource registration and routes, veil CSS, startup tests, the 20 approved Node tests, one shared fixture and this folder. The routes stay separate from the bridge route call. No Core, simulation, save, Unity, package or policy changes.
- The supplied P0 DLL was copied once. SHA-256 before and after was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Player result

The map displays a CSS Mist & Ink veil while required assets arrive. The renderer compiles materials, draws one complete frame behind it, and polls a WebGL2 fence until the GPU finishes. The 200 ms fade immediately releases pointer input and hides the status from assistive technology. Reduced motion removes it immediately. The 30 second deadline counts visible time. The asset timer stops before building and drawing. The separate fence timer can uncover the submitted frame, never discard it. Destroy clears timers, visibility listener, pending camera commands and fence. Fatal startup failures log the cause and use the page’s existing context-loss callback to close inspection, disable controls and restore focus. The notice distinguishes an asset failure from a lost context. Synchronous WebGL failure still reaches the page’s original handler.

The renderer reads visible MapFrame records, including new plantings, recruits, deadwood and the undergrowth overlay. The surround needs oak and beech even on a pure Sitka stand. The common V2 group contains the forest floor and legacy fallback assets. Scots pine, Sitka, deadwood and regeneration are requested as needed. The page retains loaded bytes and decoded images for reuse. MapFrame carries no reliable woodland identity. A scene revision, year or rack ID can change within a game or recur in another. Every later frame on this mount, even a change to another woodland, therefore uses the live map. A new mount gets the opening veil.

While a group loads the map consumes the latest frame. Selection, hover, marking, overlays, camera commands and an open Crop Tree inspection keep working. New items wait with their existing pick proxies where available. Cover cells draw before their supplied patches. Once all images are decoded, the renderer uploads the new textures in separate tasks and publishes the group together. It reuses existing shared geometry, materials and textures. It still rebuilds scene-local instances from the latest frame to keep picking and overlays consistent. Only workshop groups added after the initial build need an explicit opaque draw order. Applying it to every workshop group also changed the original scene fingerprints. Restricting it to late arrivals preserved both the fingerprints and the settled pixels.

On first load a missing ground, common V2 or required realistic tree pack is fatal. Pine, deadwood, regeneration, hawthorn, bank and path failures degrade independently. Pine keeps proxies. Deadwood and regeneration use their existing fallback paths, the hedgerow can use stylised trees, and banks or paths can remain absent. A later failure logs its cause and leaves the view and camera alone. The failed group retries quietly after 2, 4 and 8 seconds if still needed. Persistent failure leaves the fallback until fresh demand or remount. A 30 second timeout releases the waiter even if image decoding hangs. Only complete packs enter the page cache.

The same converters now pass through a reversible offline binary step. Historical block digests cover the canonical expanded form, and two new pack provenance files cover the shipped bytes. Browser requests use same-origin binary routes with lazy server reads. Images decode in parallel with mesh unpacking, with straight alpha, original orientation and explicit Three.js colour spaces. The fallback uses data URLs. Offline Node geometry callers can read binary views from disk. No tier, lighting, texture encoding, mesh precision or source licence changes.

## Cold starts

Milliseconds at 1920×1080, median (minimum–maximum), three fresh Chromium launches per cell. The scenario is the Scenario 1 Replica with the guided starter's exact stand. The builder is the 60/20/20 three-rack Mixed Showcase. The server created each woodland before navigation. The probe closed the intro dialog so screenshots show the stand. All timed runs used real Intel UHD 630 through ANGLE GL, device scale 1, fresh isolated server and browser per run, HTTP cache disabled. Only browser cold start was timed. Server boot, menu use and the fade are excluded.

| Stand | Build | JS graph | Fetch span | Decode span | Build | First draw | All draws | Complete draw | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Scenario 1 | Base | 1224 (1191–1398) | 1138 (1105–1275) | 3449 (3427–4030) | 1252 (1244–1495) | 270 (267–304) | 1616 (1602–2828) | 590 (563–2003) | 5812.5 (5696–8310) |
| Scenario 1 | Live | 58.3 (47–63) | 717.7 (663–721) | 428.3 (416–433) | 434.6 (431–443) | 874.8 (869–930) | 874.8 (869–930) | 894.8 (889–949) | 2306.6 (2290–2356) |
| Mixed | Base | 1103 (1082–1178) | 1017 (996–1081) | 4145 (4092–4192) | 1327 (1251–1364) | 279 (278–299) | 1855 (1785–2013) | 491 (479–495) | 6361.8 (6274–6445) |
| Mixed | Live | 46.0 (46–48) | 751.0 (746–752) | 413.6 (398–424) | 455.2 (454–457) | 847.8 (847–849) | 847.8 (847–849) | 911.0 (910–911) | 2389.0 (2386–2407) |

**Median total fell 60.3% and 62.4%.** Every measured base launch built the stand ten times and rendered fourteen times. Every feature launch built and rendered once. The first draw now does all the work of a full frame, including uploading the assets that previously arrived across draws.

- Total starts at navigation and ends after the first render containing both hedgerow groups, ready core and settled required texture states, followed by a one-pixel WebGL readback to force queued work to finish. The probe instruments only the small adapter response. It uses the same completion check on both builds.
- JS graph measures first asset module request to adapter evaluation, including dependency fetch, JS parsing and evaluation. Fetch spans first asset request through final response including on-demand binaries. Decode spans first woodland PNG/JPEG request to last image decode completion. Build sums shared primitive, stand and surround calls and explicit material compilation. First and all draws measure renderer call time. Complete draw includes GPU completion. These overlapping measurements include scheduling and driver work. They cannot isolate parser CPU or GPU upload alone.
- [Raw measurements](timings.json) include 1280×720 checks. The table uses the original `old` baseline and the `live` runs. The latter repeat the previous `repair` series with negligible host memory pressure. The first repaired Scenario 1 launch overlapped substantial host memory pressure. Its 20.5 s sample is included. The original paired feature samples are retained under `new`. `before` is the untouched initial baseline with broader image timing. `base-final` is an intermediate repeat during heavy host memory pressure with the earlier image filter. One additional overloaded attempt timed out without a complete sample. Shared-host load varied, so the ranges matter.

## First use in a live stand

Longest observed gap in milliseconds between 4 ms main-thread timer callbacks, one fresh Scenario 1 per action at 1280×720. The observation starts just before the action and runs to 600 ms after the real batches appear. This includes scheduling and any renderer or driver stalls. It measures responsiveness, not total time to load a pack. The raw `stalls` records also include Long Tasks entries. Those entries alone missed two base actions. All three builds used the same browser, GPU mode and probe. Browser jobs ran one at a time.

| First use | Base | 7568fb81 | Live |
|---|---:|---:|---:|
| Undergrowth overlay | 400.8 | 740.7 | 264.9 |
| Planted pine sapling | 232.7 | 715.2 | 160.5 |
| Standing pine | 134.3 | 649.2 | 127.6 |

The overlay uses the real menu. Planting supplies one new planted Scots pine in a renderer frame. This requests regeneration models. A separate frame changes one living tree to pine to exercise the pine pack itself. These are renderer timings and exclude simulation or plan execution. All three settled PNGs matched the base byte for byte. Input can still pause during synchronous scene construction and drawing. The largest observed gap was 265 ms. A trial compiling temporary instanced samples ahead of time increased the planting gap, so only texture uploads are spread out before the swap. One trial per action gives an indication of magnitude, not a distribution. The raw data also include a repeat at `6e7648e9` before narrowing the ordering rule to late arrivals. The size table includes that final 65-byte change.

## File sizes

| Resource | Base bytes | Feature bytes |
|---|---:|---:|
| geometry.js | 90,564,072 | 649,013 |
| paths-road.js | 7,461,507 | 65,835 |
| packs.js | 0 | 5,475 |
| Sitka spruce | embedded | 19,378,413 |
| Sessile oak | embedded | 15,543,621 |
| Beech | embedded | 8,582,306 |
| Hawthorn | embedded | 4,869,827 |
| Hedgebank | embedded | 3,721,844 |
| Ground | embedded | 2,814,589 |
| Common V2 | embedded | 2,475,304 |
| Paths and road | embedded | 5,535,290 |
| Scots pine | embedded | 4,271,089 |
| Deadwood | embedded | 3,092,799 |
| Regeneration | embedded | 2,564,472 |
| All packs | embedded | 72,849,554 |
| Payload modules plus packs fetched in either stand | 98,025,579 | 63,641,517 |

Both stands skipped pine, deadwood and regeneration at startup. This reduced the measured payload by 35.1% and the image count from 58 to 40. The largest changed file is the Sitka pack. The largest tracked file overall is an unchanged 26,529,708-byte FBX.

## Verification

- Clean Release UI build with SDK 8.0.133 passed with zero warnings and errors. The module gate passed with 47 reachable modules, no cycle and one module script.
- Identity test compared each decoded typed array and each texture against a Git archive of the base. All 923 mesh and relief arrays matched, aggregate SHA-256 `390f4b61cbfbda9589d624897655fea8455c7b7b2fc427a42b47c56f14e0e5e3`. All 58 textures matched, aggregate `6e6baf4458628204de22f2384215ae025b979b7ed822162936e02043330756bb`. The two scene fingerprints, material list and diagnostics from the existing fingerprint tool were identical. Binary round-trip and tree converter carry checks passed, including Spring Hawthorn and Pass 2 bank pins. No external workshop source rebuild.
- Personally inspected matching camera screenshots of both stands at both sizes. All four full PNG pairs had identical SHA-256 and zero differing pixels. Fallback Image rendering at 1280×720 also matched. Compressed evidence shows the base on the left and the feature on the right in [Scenario 1](scenario-pair.jpg) and [Mixed Showcase](mixed-pair.jpg). See also the [held veil](veil.jpg).
- Browser checks passed at both sizes with no console, network or CSP errors. The canvas was covered on insertion, the GPU signalled before fade, and the node was removed. First pan moved the camera with programs stable at 24 and textures stable at 35. The switch probe fed synthetic MapFrames through the mounted adapter for delayed Scots pine, then a felled tree and planted sapling, then returned to the original stand without a repeated request. Separate selection checks covered native and pine recruits and logs. These are renderer checks, not full simulation journeys.
- WebGL-disabled and forced loss checks removed the veil and showed the expected notice. All enabled runs used Intel UHD 630. The disabled case used no WebGL. Normal loads had zero console, network and CSP errors.
- Git whitespace and context-relative path fence checks passed. No unrelated work changed.

## Repair checks

The new browser checks failed against the reviewed build before the fixes. Each recovery case runs in a fresh browser context with the real page, a controlled pack or fence failure and a test-only handle to the mounted renderer. The tests use synthetic MapFrames for changing species and planting.

| Reproduction on reviewed head | Repair result |
|---|---|
| A second Chromium tab kept the woodland document hidden for 32 seconds. On return the canvas was gone. | The full production deadline was used. Nine Sitka batches were present after return, with no veil or notice. |
| A regeneration 503 on first load, a later 503, a hanging later request and a pine 503 after switching back all removed the canvas. | The fallback frame survives. Repeated renders do not refetch. A second request succeeds and draws supplied beech saplings. Switching back retains Sitka. The hanging request uses a 500 ms test deadline. |
| A ground 503, a hung first request, rejected bitmap decode and failed fence left Fit enabled and hid the cause. | The page disables Fit and shows a notice. Focus moves from canvas to notice on the ground failure. Each forced error is asserted in the console. |
| Delivering the deadline between first draw and fence poll removed the view. | The drawn canvas survives. |
| E then zoom during loading showed the whole stand at zoom 1. | The camera matches a settled rack B focus and zoom 1.25, including position and target. |
| A new pack during inspection with reduced crown opacity changed solid foliage from 1 to 0.36. | The crown aid stays paused and inspected foliage remains fully opaque. |
| Rejecting Image.decode after load lost the view. Holding the Sitka atlas and remounting with beech exposed partially published bytes. | Successful image load is sufficient in the fallback. The second mount renders while Sitka is still pending. |

The veil probe checks the logged cause of forced fetch, decode and timeout failures and rejects extra errors. During delayed pine loading it checks real pointer hover, selection, zoom, render progress and a new crop mark. During delayed regeneration it checks immediate cover cells and subsequent supplied patches. The recovery probe also checks inspection and camera operation during loading, no new veil or notice during retries, and late Sitka on a remounted beech stand. All eight veil cases and 13 recovery cases passed, plus the separate real hidden-tab test.

## Existing tests and assertion changes

All 45 Node tests in the expanded inventory pass. The scene fingerprint is separate. The original search for geometry and paths missed five tests referencing the adapter, including the camera controls test. Exactly 20 failed at the previous head. The owner authorised those 20 files and one shared fixture. No assertions were skipped. Counts are the totals printed by each test on the original base and after migration, including the 11 isolated pine cases. Uncounted direct assertions such as source pin comparisons still run. No file lost assertions.

The shared fixture reads the shipped packs. It uses the converter's canonical expansion for historical JS block pins, a fresh byte cache for injected read failures, and browser-style fetch and GPU fence mocks for mounted tests. Node 22.22.1 and Python 3 were used. The production loader never reconstructs inline JS. The following table records changes in meaning as well as setup changes.

| Test file | Before | Now | Change |
|---|---:|---:|---|
| `inspect-stand-clarity.test.mjs` | 45 | 45 | Mount with binary fetch and await readiness. Same picking assertions. |
| `test-asset-geometry.mjs` | 44 | 44 | Canonical block input for the same provenance pin. |
| `test-hedgerow-hawthorn-oak-beech.mjs` | 34 | 36 | Previously saw stylised trees while pending. Now no first scene until ready, one complete draw, broadleaf fallback on a 503 or texture failure, then supplied trees on retry. |
| `test-mg-units.mjs` | 127 | 127 | Canonical block input. |
| `test-beech-pass5.mjs` | 30 | 33 | Replaced mounted hidden beech with visible deadwood during loading by no partial scene, then one Pass 5 draw with all V2 deadwood on workshop failure. Direct geometry still tests pending trees. |
| `test-camera-controls.mjs` | 48 | 48 | Supply browser pack fetch for the existing async wait and control assertions. |
| `test-hedgerow-foundation.mjs` | 257 | 259 | Previously saw surround without banks while pending. Now no scene until ready, one complete draw, isolated bank absence on failure and restoration on retry. |
| `test-instand-inspection.mjs` | 93 | 93 | Mount with browser pack fetch. |
| `test-oak-pass5.mjs` | 25 | 28 | Added zero draws with held images, zero with trees pending, then one complete draw. Same tier, form and V2 checks. |
| `test-paths-road-assets.mjs` | 27 | 27 | Canonical pin input. The exact import allowlist changes from Three alone to Three and the dependency-free pack reader. Still rejects cycles and extra dependencies. |
| `test-paths-road-layout.mjs` | 136 | 136 | Throw on the path pack read in place of base64 decode. |
| `test-realistic-trees.mjs` | 29 | 29 | Canonical pin input and failed Sitka read in place of TREES base64 failure. |
| `test-scots-pine-adapter-readiness.mjs` | 27 | 33 | Three release orders now require no intermediate scene and one fully textured draw. Former counts of CORE, pine, workshop and path rebuilds became draw and resource checks. Request all 12 workshop images only with planting and felling records. Pine read, pine image and path image failures isolate and retry. Fatal CORE failure ends the mount instead of presenting a procedural frame. Destroy and remount guard stale completions. |
| `test-scots-pine-assets.mjs` | 33 | 33 | Inject the TREES failure at the Sitka pack read. |
| `test-scots-pine-readiness.mjs` | 17 | 17 | Inject the pine read failure at its binary file. |
| `test-sitka-pass7.mjs` | 20 | 26 | Replaced staged mounted V2 and living draws with no partial scene while trees or ground are held and one Pass 7 draw. Test ground pending and failed independently of V2 stumps, snags and logs directly in geometry. |
| `test-surround-disposal.mjs` | 30 | 31 | The old fixture never decoded textures. Track the three shared gravel textures through a stand change to exactly one disposal at teardown, separate from layer-local textures. |
| `test-tree-readiness-no-flash.mjs` | 15 | 16 | Static guard changed from staged CORE rebuilds to waiting, error handling and draw before reveal. Added direct proof that pine still becomes drawable with failed CORE. |
| `test-workshop-payload.mjs` | 35 | 35 | Canonical block input. |
| `test-workshop-readiness.mjs` | 15 | 15 | Inject a deadwood binary read failure in place of base64 failure. |

Five faults in an isolated scratch copy each exited 1 for the intended reason. Flipping one bit in asset.bin failed the asset geometry pin. Propagating the injected pine read error failed pine isolation. Mapping left drag to rotate failed the mounted camera binding. Drawing twice failed the oak one-draw assertion. Removing the draw before reveal failed the no-flash static guard. The original code passed all five tests.

### Outside the edit scope

The historical `check-beech-r6-byte-identity.py`, `check-oak-pass3-byte-identity.py` and `check-sitka-p6-oak-p4-byte-identity.py` each exited 1 against the context commit. They hash literal inline blocks and their TREES parser rejects the new beech-bark descriptor. The current converter checks and decoded identity probe cover the binary representation.

The five browser drivers that name the modules were inspected only. No driver failure was confirmed. `drive-view25d-slice.mjs` waits just 300 ms after canvas creation in wait25DReady, so callers may read diagnostics before the first scene exists. Its workshop telemetry still prints the removed packRebuilds field. Its workshop phase actually plants and fells before checking the two groups. `drive-mg.mjs`, `drive-ui-controls.mjs`, `drive-wave2.mjs` and `drive-wave4.mjs` use geometry helpers without directly parsing payloads. Wider gates, complete simulation journeys, other browsers and GPUs, and independent re-review remain unverified.

## Reproduction

From `Tools/MultiRackSitkaP1Lab`, with SDK 8.0.133 selected and the verified reference DLL present, run the following.

```sh
dotnet clean src/Ui -c Release
dotnet build src/Ui -c Release
node build/2d-gate/module-graph.mjs
python3 -I -B src/Ui/multi/map/view25d/assets/binary_packs.py
python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --check
node tests/startup-perf/identity.mjs
node tests/view25d-tidy/fingerprint-stand-scene.mjs
dotnet src/Ui/bin/Release/net8.0/sitkap1-ui.dll fixtures/derived
```

Open the printed URL ending in `/multi`. Choose Scenario 1 or the three-rack mixed preset. The map should reveal the sunlit floor, trees, hedge trees and banks together. Pan immediately and check the stand remains complete.

For browser probes set `CHROME` to Chromium, `PLAYWRIGHT` to an existing Playwright ESM entry file and `CCF_ANGLE=gl`. Run `node tests/startup-perf/measure.mjs <scratch-output>`, `node tests/startup-perf/stalls.mjs <scratch-output>`, `node tests/startup-perf/veil.mjs <scratch-output>`, `node tests/startup-perf/recovery.mjs` and `node tests/startup-perf/hidden.mjs`. To measure the base use the same timing probe with `UI_DLL` set to the base Release UI DLL. The optional count and first index arguments allow alternating individual trials. No package install is needed in the lab.
