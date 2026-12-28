# Opening quote and Scenario 1 copy editor

Implemented locally on `feat/multi-2d-quote-and-unified-copy-editor-20261228`. Ready for independent review. No push, merge, Unity launch, game copy edit or save change. Publication, integration and dashboard checks remain with the coordinator.

- Map base `434bb481927252000204140646f8a776e2180818`
- Walk snapshot `9684229f3fa28fe57c9344b7428c74ff79095c20`
- Project context `3049c4cbc3661005c29057d7b54c136ed4a8d854`
- Code `17603234fa692583b3ae6c9f4db850e58827566a`

## What changed

The game change is confined to a translucent dark backing in `multi/intro/intro.css`. Quote, type, attribution, selection and position are unchanged.

Open `Tools/TutorialCopyEditor/index.html` directly. **Main copy** lists variants. The 535 shared and individual fields span 16 walk cards and 41 map cards (33 steps, three opening instructions, four completions, one second-half return). See the [README](../../../../Tools/TutorialCopyEditor/README.md) for export and application. Rebuilding and applying require both Git snapshots. Any difference in a target file blocks the whole bundle before writing.

## Order and wording for review

- Desktop shows the map’s opening instruction before the first 3D walk. A completed walk can skip the initial map invitation and five satisfied marking prompts. The second-half map invitation precedes one updating 3D checklist and map confirmation. At Years 4 and 8 map instructions precede walks. Shade depends on finding darker ground. The closing walk follows final History.
- The map calls F the Field Lens. The walk cycles Crop Lens, Habitat Lens and off. Map text says return to Woodland Map but the menu says Return to Map.
- The second walk asks for habitat in that half. Map confirmation allows none there. Stage 2 map text omits the walk's restriction to rivals of earlier Crop Trees. Blue and white paint correspond to gold and green map rings.

## Independent review repairs

- Cards 1, 22 and 32 now show the three previously missing instructions displayed for up to 20 seconds before marking walks. Both export and apply reject empty instructions, lengths above 120 UTF-16 units and control characters, matching the bridge. Added the Rack 1 crop refusal, reserved-half labels, walk messages and active plan progress.
- Removing “Protection lost” or swapping all walk bodies and prompts passed previously. Temporary mutations now fail on C162 and G116 respectively. Removing the crop refusal mappings fails on R1983. Additional checks drop each message separately, including R2027. A new source message fails the snapshot check as before and an injected lesson string independently fails literal accounting.
- The reviewer saw 69 and 7 unedited overflow warnings. A full scan here found 72 and 11 before repair. With alternatives shown separately there are zero at both sizes across 738 groups and 2,401 field selections per size. A deliberately long edit still warns. Walk diagrams are explicitly excluded from the estimate.
- Map paragraphs now collapse single line breaks and separate at blank lines. Previously an older tab silently erased a newer edit. Two real tabs now show a conflict warning, keep the newer saved draft through reload and allow local export from the older tab. Edits are not automatically merged.

## Exclusions

`tests/map-exclusions.json` and `tests/coverage.mjs` list coordinates and reasons. Fingerprints guard eight map and nine walk files. Walk roles are checked against the C# guide signatures and calls. Ordering follows runner.js, RackStand, RackFirstWalk.Next and Review, RackSession.ResolveVisit and RackFieldVisit.Guide.

Excluded are UNITY_EDITOR coaching, the unused Opening sample, old half-map diagrams and objectives, obscured tablet objective, free play, unwired Retry, after-thinning objective never sent here, and registered Rack 2 follow-up (registration requires Rack 1). The unregistered Year 4 fallback is included. Also excluded are IDs, keys, general HUD and menu controls, measurements, diagnostics, bridge faults, painted intro, encyclopedia and icon content, dormant progress helpers, other scenarios and observation-only objective titles. Gap and closing walks display a common opening message instead. General walk availability, retry and transport messages outside the lesson are listed separately in the exclusions.

## Quote evidence

Contrast against the 99th percentile background luminance of each whole text box, with text and shadow transparent in a lossless capture.

| Screen | Size | Quote before → after | Attribution before → after |
|---|---|---|---|
| Page 0 | 1280×720 | 2.065 → 8.033 | 1.430 → 6.255 |
| Loading | 1280×720 | 2.065 → 8.033 | 1.430 → 6.255 |
| Page 0 | 1920×1080 | 2.056 → 8.033 | 1.432 → 6.255 |
| Loading | 1920×1080 | 2.056 → 8.033 | 1.432 → 6.255 |

Brightest single pixel after the change gave 7.761 for text and 5.897 for credit. No overlap with title, progress, Continue or walk dialog. The test reopens the production veil in walk mode with a sample dialog status. Evidence in this folder follows `{before,after}-{title,loading}-{1280,1920}.webp` and `editor-{walk,map}-{1280,1920}.webp`.

## Verification

Run from the root. Use a short temporary directory, system Chromium, SDK 8.0.133 and the cached playwright-core entry in PLAYWRIGHT_MODULE for Playwright checks.

```sh
export PATH="$HOME/.local/share/vite-plus/js_runtime/node/26.15.1/bin:$PATH" NODE_OPTIONS=--no-warnings
export CHROMIUM=/usr/lib/chromium/chromium CHROME=/usr/lib/chromium/chromium CCF_ANGLE=gl DOTNET=/usr/bin/dotnet
P=Tools/MultiRackSitkaP1Lab
E=Tools/TutorialCopyEditor
(cd "$P" && nice dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -nodeReuse:false)
NODE_OPTIONS=--no-warnings nice node "$P/build/2d-gate/module-graph.mjs"
nice node "$E/generate.mjs" --check
nice node "$E/tests/coverage.mjs"
nice node "$E/tests/roundtrip.mjs"
timeout 180s nice env -u DISPLAY -u WAYLAND_DISPLAY node "$E/tests/browser.mjs"
timeout 180s nice node "$P/tests/playtest-r3-20261223/quote-contrast.mjs"
```

All passed. Build 0 warnings and 0 errors. Graph 63 reachable modules, acyclic, one module script. Pinned DLL unchanged at `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. For before images use the same test with `UI_DLL` pointing to the untouched base build and add `--before`.

Every locator and all 535 fields round-tripped across 13 files on temporary copies. Dry run, stale target, stale original, tampering, repeat application and missing token refusals checked. Edited lessons, runner, curriculum and walk modules imported. The DOM entry point passed a separate syntax check. Roslyn parsed C# syntax only. The game C# was **not compiled**. No real source was targeted.

Both sizes passed offline order, typing, live preview, variants, sharing, filters, jumps, resets, reload, stale and blocked storage, clipboard readback and download. Zero editor console errors or other requests. Fonts and size estimates approximate CSS and USS. Unity wrapping, diagrams and playthrough remain unverified.

## Existing checks from the quote change (unchanged in this repair)

From the lab, run the named scripts under `tests/` with Node. Give browser drivers a scratch output directory. Runs were serial and headless. Failures reproduced on the untouched base without changing tests.

| Check | Result |
|---|---|
| playtest-r3-20261223/unit.test.mjs, playtest-fixes-20261217/playtest-fixes.test.mjs, theme/theme.test.mjs | Pass 10/10, 25/25, 26/26 |
| intro-three-page/drive-title-light.mjs | Pass both sizes |
| intro-three-page/check-intro-contract.mjs | 131/145, old wording |
| intro-three-page/run-intro-three-page.mjs | 208/210, page 2 Continue expectation |
| intro-three-page/run-intro-race.mjs | 14/15, old Starting Menu |
| intro-scen1-order/drive-intro-scen1-order.mjs | At each width, helper 4/4. Opening times out on the retired camera step. Walk expects observe-only intro instead of the current pocket marking walk. Only opening, walk and helper were selected. |
| playtest-r3-20261223/drive.mjs | With --no-shots and --only=1280 or --only=1920, all 21 checks through the toast pass at each size, including quote and walk dialog. Both runs then time out waiting for the retired Woodland Map welcome. |

The order driver takes the output directory, width (1280 or 1920) and case name (opening, walk or helper) in that order. Unrelated later scenarios were outside this quote check. No test expectations were changed.
