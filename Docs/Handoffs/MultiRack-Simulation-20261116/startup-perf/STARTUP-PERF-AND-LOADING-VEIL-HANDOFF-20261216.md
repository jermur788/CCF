# Woodland startup and loading veil · 16 December 2026

**Ready for independent review, with 19 existing Node test failures for owner disposition.** Implementation only. No PR, merge or integrated qualification.

- Branch `feat/multi-2d-startup-perf-and-loading-veil-20261216` from `origin/integration/2d-sim`
- Context and measured base `93706cd53c87ca92263ccd4f9dbea2d29a33f069`
- Published implementation `dff11da347d93e4d3ea65ffc149c495a05ae1735` has the exact measured Git tree `85f700ecd3f9b809211ce8d9937e62985a2bf250`. GitHub connector publication preserved file trees and changed commit IDs after local HTTPS authentication failed. Later changes cover the browser probe and this evidence.
- Initial checkout clean. Scope limited to the lab renderer and its converters, binary resource registration and routes, veil CSS, new startup tests and this folder. The route edits are separate from the bridge route call. No Core, simulation, save, Unity, package or policy changes.
- The supplied P0 DLL was copied once. SHA-256 before and after was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Player result

The map displays a CSS Mist & Ink veil while required assets arrive. The renderer compiles materials, draws one complete frame behind it, and polls a WebGL2 fence until the GPU finishes. The 200 ms fade immediately releases pointer input and hides the status from assistive technology. Reduced motion removes it immediately. A 30 second timeout, rejected pack or decode, and context loss clear the veil and leave a reload notice. A synchronous WebGL failure still reaches the page's original notice.

The renderer reads visible MapFrame records, including new plantings, recruits, deadwood and the undergrowth overlay. The surround needs oak and beech even on a pure Sitka stand. The common V2 group contains the forest floor and legacy fallback assets. Scots pine, Sitka, deadwood and regeneration are requested as needed. The page retains loaded bytes and decoded images for reuse. Acquiring a new group recreates the mounted primitives and builds from the latest frame under the veil. This trades an occasional switch-time GPU upload for a simple resource lifetime. Ordinary frame changes reuse primitives.

The same converters now pass through a reversible offline binary step. Historical block digests cover the canonical expanded form, and two new pack provenance files cover the shipped bytes. Browser requests use same-origin binary routes with lazy server reads. Images decode in parallel with mesh unpacking, with straight alpha, original orientation and explicit Three.js colour spaces. The fallback uses data URLs. Offline Node geometry callers can read binary views from disk. No tier, lighting, texture encoding, mesh precision or source licence changes.

## Cold starts

Milliseconds at 1920×1080, median (minimum–maximum), three fresh Chromium launches per cell. The scenario is the Scenario 1 Replica with the guided starter's exact stand. The builder is the 60/20/20 three-rack Mixed Showcase. The server created each woodland before navigation. The probe closed the intro dialog so screenshots show the stand. All timed runs used real Intel UHD 630 through ANGLE GL, device scale 1, fresh isolated server and browser per run, HTTP cache disabled. Only browser cold start was timed. Server boot, menu use and the fade are excluded.

| Stand | Build | JS graph | Fetch span | Decode span | Build | First draw | All draws | Complete draw | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Scenario 1 | Base | 1224 (1191–1398) | 1138 (1105–1275) | 3449 (3427–4030) | 1252 (1244–1495) | 270 (267–304) | 1616 (1602–2828) | 590 (563–2003) | 5812.5 (5696–8310) |
| Scenario 1 | Feature | 70 (62–74) | 797 (780–1300) | 514 (474–780) | 458 (439–490) | 941 (926–1109) | 941 (926–1109) | 961 (945–1134) | 2582.1 (2558–3232) |
| Mixed | Base | 1103 (1082–1178) | 1017 (996–1081) | 4145 (4092–4192) | 1327 (1251–1364) | 279 (278–299) | 1855 (1785–2013) | 491 (479–495) | 6361.8 (6274–6445) |
| Mixed | Feature | 55 (45–64) | 891 (860–1358) | 584 (514–651) | 478 (471–629) | 922 (898–967) | 922 (898–967) | 982 (957–1088) | 2862.8 (2698–3453) |

**Total fell 55.6% and 55.0%.** Every measured base launch built the stand ten times and rendered fourteen times. Every feature launch built and rendered once. The first draw now does all the work of a full frame, including uploading the assets that previously arrived across draws.

- Total starts at navigation and ends after the first render containing both hedgerow groups, ready core and settled required texture states, followed by a one-pixel WebGL readback to force queued work to finish. The probe instruments only the small adapter response. It uses the same completion check on both builds.
- JS graph measures first asset module request to adapter evaluation, including dependency fetch, JS parsing and evaluation. Fetch spans first asset request through final response including on-demand binaries. Decode spans first woodland PNG/JPEG request to last image decode completion. Build sums shared primitive, stand and surround calls and explicit material compilation. First and all draws measure renderer call time. Complete draw includes GPU completion. These overlapping measurements include scheduling and driver work. They cannot isolate parser CPU or GPU upload alone.
- [Raw measurements](timings.json) include 1280×720 checks. The table uses `old` and `new`, alternating Release builds by trial after refining the texture probe to exclude intro WebPs. `before` is the untouched initial baseline with broader image timing. `base-final` is an intermediate repeat during heavy host memory pressure with the earlier image filter. One additional overloaded attempt timed out without a complete sample. Shared-host load varied, so the ranges matter.

## File sizes

| Resource | Base bytes | Feature bytes |
|---|---:|---:|
| geometry.js | 90,564,072 | 646,255 |
| paths-road.js | 7,461,507 | 65,774 |
| packs.js | 0 | 4,221 |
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
| Payload modules plus packs fetched in either stand | 98,025,579 | 63,637,444 |

Both stands skipped pine, deadwood and regeneration at startup. This reduced the measured payload by 35.1% and the image count from 58 to 40. The largest changed file is the Sitka pack. The largest tracked file overall is an unchanged 26,529,708-byte FBX.

## Verification

- Clean Release UI build with SDK 8.0.133 passed with zero warnings and errors. The module gate passed with 47 reachable modules, no cycle and one module script.
- Identity test compared each decoded typed array and each texture against a Git archive of the base. All 923 mesh and relief arrays matched, aggregate SHA-256 `390f4b61cbfbda9589d624897655fea8455c7b7b2fc427a42b47c56f14e0e5e3`. All 58 textures matched, aggregate `6e6baf4458628204de22f2384215ae025b979b7ed822162936e02043330756bb`. The two scene fingerprints, material list and diagnostics from the existing fingerprint tool were identical. Binary round-trip and tree converter carry checks passed, including Spring Hawthorn and Pass 2 bank pins. No external workshop source rebuild.
- Personally inspected matching camera screenshots of both stands at both sizes. All four full PNG pairs had identical SHA-256 and zero differing pixels. Fallback Image rendering at 1280×720 also matched. Compressed evidence shows the base on the left and the feature on the right in [Scenario 1](scenario-pair.jpg) and [Mixed Showcase](mixed-pair.jpg). See also the [held veil](veil.jpg).
- Browser checks passed at both sizes with no console, network or CSP errors. The canvas was covered on insertion, the GPU signalled before fade, and the node was removed. First pan moved the camera with programs stable at 24 and textures stable at 35. The switch probe fed synthetic MapFrames through the mounted adapter for delayed Scots pine, then a felled tree and planted sapling, then returned to the original stand without a repeated request. Separate selection checks covered native and pine recruits and logs. These are renderer checks, not full simulation journeys.
- Forced WebGL disabled, context loss, HTTP 503, rejected bitmap decode and a hung fetch all cleared the veil and showed a notice. The timeout was accelerated to 1.2 seconds in the probe. Fallback and reduced motion were tested together. All enabled WebGL journeys used the Intel GPU. The disabled case used no WebGL.
- Git whitespace and context-relative path fence checks passed. No unrelated work changed.

## Existing Node checks

All 40 matching Node test files passed on the base. **21 passed and 19 failed on the feature.** The separate scene fingerprint also passed on both. No existing test was edited. The grep also finds five wider browser journey drivers and three Python checks. These were excluded under the limited gate instruction. The following list groups every new failure by the first incompatible assumption.

| Cause | Files |
|---|---|
| Hashes the former inline JS blocks for V2, ground, hawthorn, bank, paths, trees or workshop assets | `test-asset-geometry.mjs`, `test-mg-units.mjs`, `test-hedgerow-hawthorn-oak-beech.mjs`, `test-hedgerow-foundation.mjs`, `test-paths-road-assets.mjs`, `test-realistic-trees.mjs`, `test-workshop-payload.mjs` |
| Injects a mesh failure through `atob`. Binary buffers no longer invoke it | `test-paths-road-layout.mjs`, `test-scots-pine-assets.mjs`, `test-scots-pine-readiness.mjs`, `test-workshop-readiness.mjs` |
| Reads the fake renderer scene synchronously while image loads are held indefinitely | `inspect-stand-clarity.test.mjs`, `test-instand-inspection.mjs`, `test-surround-disposal.mjs` |
| Requires independently staged mock-image readiness and intermediate draws during mount | `test-beech-pass5.mjs`, `test-oak-pass5.mjs`, `test-scots-pine-adapter-readiness.mjs`, `test-sitka-pass7.mjs` |
| Static assertion requires the old CORE failure rebuild comment and procedural fallback path | `test-tree-readiness-no-flash.mjs` |

The intentional behaviour change is atomic presentation with a reload notice on failure. The former incremental rebuilds and procedural failure display are incompatible with that contract. No separate gameplay or visual regression was identified. Assertions after the first failure in a failing test remain unverified. Owner decision pending on test migration. Independent review, wider qualification, other GPUs and other browsers remain open.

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

For browser probes set `CHROME` to Chromium, `PLAYWRIGHT` to an existing Playwright ESM entry file and `CCF_ANGLE=gl`. Run `node tests/startup-perf/measure.mjs <scratch-output>` and `node tests/startup-perf/veil.mjs <scratch-output>`. To measure the base use the same timing probe with `UI_DLL` set to the base Release UI DLL. The optional count and first index arguments allow alternating individual trials. No package install is needed in the lab.
