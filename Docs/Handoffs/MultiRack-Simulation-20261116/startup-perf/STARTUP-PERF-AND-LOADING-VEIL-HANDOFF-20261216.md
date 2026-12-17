# Woodland startup and loading veil · 16 December 2026

**Repair round, 17 December 2026.** The 20 legacy Node failures are listed below. The unchanged startup veil probe also expects silence on intentional failures. Implementation only. No PR, merge or integrated qualification.

- Branch `feat/multi-2d-startup-perf-and-loading-veil-20261216` from `origin/integration/2d-sim`
- Context and measured base `93706cd53c87ca92263ccd4f9dbea2d29a33f069`
- Repair starts from reviewed head `605ba255d8b44b60f5cc690ffeff54007c8b474b`. Measured renderer and recovery probes at `1619803b0a704c8d75f8c92cddad5d13d9195c32`. Integration has since advanced. No rebase or merge.
- Initial checkout clean. Scope limited to the lab renderer and its converters, binary resource registration and routes, veil CSS, new startup tests and this folder. The route edits are separate from the bridge route call. No Core, simulation, save, Unity, package or policy changes.
- The supplied P0 DLL was copied once. SHA-256 before and after was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Player result

The map displays a CSS Mist & Ink veil while required assets arrive. The renderer compiles materials, draws one complete frame behind it, and polls a WebGL2 fence until the GPU finishes. The 200 ms fade immediately releases pointer input and hides the status from assistive technology. Reduced motion removes it immediately. The 30 second deadline counts visible time. The asset timer stops before building and drawing. The separate fence timer can uncover the submitted frame, never discard it. Destroy clears timers, visibility listener, pending camera commands and fence. Fatal startup failures log the cause and use the page’s existing context-loss callback to close inspection, disable controls and restore focus. The notice distinguishes an asset failure from a lost context. Synchronous WebGL failure still reaches the page’s original handler.

The renderer reads visible MapFrame records, including new plantings, recruits, deadwood and the undergrowth overlay. The surround needs oak and beech even on a pure Sitka stand. The common V2 group contains the forest floor and legacy fallback assets. Scots pine, Sitka, deadwood and regeneration are requested as needed. The page retains loaded bytes and decoded images for reuse. Acquiring a new group recreates the mounted primitives and builds from the latest frame under the veil. This trades an occasional switch-time GPU upload for a simple resource lifetime. Ordinary frame changes reuse primitives.

On first load and later, an unavailable pine, deadwood or regeneration pack degrades only that group. Pine retains pick proxies until the supplied model arrives. Deadwood and regeneration use their existing fallback paths. Other first-load requirements remain fatal on failure. After a successful mount all later pack errors leave the renderer alive. A timed-out request releases its waiter even if image decoding hangs. Only complete packs enter the page cache. The renderer draws the latest frame and makes up to three automatic retries after 2, 4 and 8 seconds, each under the full veil. Leaving the group cancels its retry and resets the budget. A persistent failure leaves the fallback until fresh demand or remount. A delayed old stand can still keep the veil up until its request settles or reaches the visible deadline.

The same converters now pass through a reversible offline binary step. Historical block digests cover the canonical expanded form, and two new pack provenance files cover the shipped bytes. Browser requests use same-origin binary routes with lazy server reads. Images decode in parallel with mesh unpacking, with straight alpha, original orientation and explicit Three.js colour spaces. The fallback uses data URLs. Offline Node geometry callers can read binary views from disk. No tier, lighting, texture encoding, mesh precision or source licence changes.

## Cold starts

Milliseconds at 1920×1080, median (minimum–maximum), three fresh Chromium launches per cell. The scenario is the Scenario 1 Replica with the guided starter's exact stand. The builder is the 60/20/20 three-rack Mixed Showcase. The server created each woodland before navigation. The probe closed the intro dialog so screenshots show the stand. All timed runs used real Intel UHD 630 through ANGLE GL, device scale 1, fresh isolated server and browser per run, HTTP cache disabled. Only browser cold start was timed. Server boot, menu use and the fade are excluded.

| Stand | Build | JS graph | Fetch span | Decode span | Build | First draw | All draws | Complete draw | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Scenario 1 | Base | 1224 (1191–1398) | 1138 (1105–1275) | 3449 (3427–4030) | 1252 (1244–1495) | 270 (267–304) | 1616 (1602–2828) | 590 (563–2003) | 5812.5 (5696–8310) |
| Scenario 1 | Repair | 69 (49–80) | 937 (704–9705) | 485 (457–9278) | 617 (476–6145) | 959 (932–2216) | 959 (932–2216) | 979 (953–2954) | 2830.6 (2435–20471) |
| Mixed | Base | 1103 (1082–1178) | 1017 (996–1081) | 4145 (4092–4192) | 1327 (1251–1364) | 279 (278–299) | 1855 (1785–2013) | 491 (479–495) | 6361.8 (6274–6445) |
| Mixed | Repair | 64 (46–98) | 818 (793–954) | 458 (396–496) | 479 (470–492) | 990 (924–999) | 990 (924–999) | 1024 (980–1036) | 2586.0 (2552–2781) |

**Median total fell 51.3% and 59.4%.** Every measured base launch built the stand ten times and rendered fourteen times. Every feature launch built and rendered once. The first draw now does all the work of a full frame, including uploading the assets that previously arrived across draws.

- Total starts at navigation and ends after the first render containing both hedgerow groups, ready core and settled required texture states, followed by a one-pixel WebGL readback to force queued work to finish. The probe instruments only the small adapter response. It uses the same completion check on both builds.
- JS graph measures first asset module request to adapter evaluation, including dependency fetch, JS parsing and evaluation. Fetch spans first asset request through final response including on-demand binaries. Decode spans first woodland PNG/JPEG request to last image decode completion. Build sums shared primitive, stand and surround calls and explicit material compilation. First and all draws measure renderer call time. Complete draw includes GPU completion. These overlapping measurements include scheduling and driver work. They cannot isolate parser CPU or GPU upload alone.
- [Raw measurements](timings.json) include 1280×720 checks. The table uses the original `old` baseline and the `repair` runs. The first repaired Scenario 1 launch overlapped substantial host memory pressure. Its 20.5 s sample is included. The original paired feature samples are retained under `new`. `before` is the untouched initial baseline with broader image timing. `base-final` is an intermediate repeat during heavy host memory pressure with the earlier image filter. One additional overloaded attempt timed out without a complete sample. Shared-host load varied, so the ranges matter.

## File sizes

| Resource | Base bytes | Feature bytes |
|---|---:|---:|
| geometry.js | 90,564,072 | 645,968 |
| paths-road.js | 7,461,507 | 65,774 |
| packs.js | 0 | 5,031 |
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
| Payload modules plus packs fetched in either stand | 98,025,579 | 63,637,967 |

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

The unchanged `veil.mjs` passes both switch sizes, reduced-motion fallback, context loss and disabled WebGL. It then exits at line 144 because its forced 503 expects an empty console and the requested error reporting now logs the cause. No pre-existing test was edited. The new `recovery.mjs` checks the intentional 503, decode and timeout logs explicitly and rejects unexpected errors.

## Existing Node checks

All 45 matching Node tests passed on the base. **25 passed and 20 failed on the feature.** The separate scene fingerprint also passed on both. The initial search matched geometry.js and paths-road.js only. Expanding it to adapter.js and packs.js added five tests including `test-camera-controls.mjs`, which imports the adapter directly. This accounts for the earlier count of 19. Browser drivers, helpers and Python checks outside the narrow verification scope were excluded.

| Cause | Files |
|---|---|
| Hashes the former inline JS blocks for V2, ground, hawthorn, bank, paths, trees or workshop assets | `test-asset-geometry.mjs`, `test-mg-units.mjs`, `test-hedgerow-hawthorn-oak-beech.mjs`, `test-hedgerow-foundation.mjs`, `test-paths-road-assets.mjs`, `test-realistic-trees.mjs`, `test-workshop-payload.mjs` |
| Injects a mesh failure through `atob`. Binary buffers no longer invoke it | `test-paths-road-layout.mjs`, `test-scots-pine-assets.mjs`, `test-scots-pine-readiness.mjs`, `test-workshop-readiness.mjs` |
| Expects the mounted renderer or its scene synchronously in a fake browser without working binary fetch | `test-camera-controls.mjs`, `inspect-stand-clarity.test.mjs`, `test-instand-inspection.mjs`, `test-surround-disposal.mjs` |
| Requires independently staged mock-image readiness and intermediate draws during mount | `test-beech-pass5.mjs`, `test-oak-pass5.mjs`, `test-scots-pine-adapter-readiness.mjs`, `test-sitka-pass7.mjs` |
| Static assertion requires the old CORE failure rebuild comment and procedural fallback path | `test-tree-readiness-no-flash.mjs` |

The former incremental draws and synchronous fake mount are incompatible with atomic presentation. No additional gameplay or visual regression was identified. Assertions after the first failure in a failing test remain unverified. Owner decision pending on test migration. Independent re-review, wider qualification, other GPUs and other browsers remain open.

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

For browser probes set `CHROME` to Chromium, `PLAYWRIGHT` to an existing Playwright ESM entry file and `CCF_ANGLE=gl`. Run `node tests/startup-perf/measure.mjs <scratch-output>`, `node tests/startup-perf/veil.mjs <scratch-output>`, `node tests/startup-perf/recovery.mjs` and `node tests/startup-perf/hidden.mjs`. To measure the base use the same timing probe with `UI_DLL` set to the base Release UI DLL. The optional count and first index arguments allow alternating individual trials. No package install is needed in the lab.
