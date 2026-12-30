# Stand Map and opening screen polish

Implemented locally on `feat/multi-2d-intro-and-playtest-polish-20261230`. Base `3b33fa252f135c2c485c5dc3d182d0365821b9de`, context `3049c4cbc3661005c29057d7b54c136ed4a8d854`, tested product and tests `9084e30f71b2d999b4f01ccd61a281e677d38218`. Review the ten PNGs in [screenshots](screenshots/) in pairs. Each panel uses a real 1920 × 1080 or 1280 × 720 capture.

## Changes and review points

1. **Quote.** Removed the figure’s background pseudo-element on page 0 and the loading screen. Option 1 stays at `top:3.4cqw`. The existing letter shadows remain. The first few words can cross light sky. The bank contains one quote, so it is also the longest. Checked the full text and a shorter 62-character layout sample, including the loading bar and walk dialog. No clipping, overlap or replacement backdrop. To switch, change only `top` in the existing rule in `src/Ui/multi/intro/intro.css`, or append one of these overrides.

```css
/* Option 2 */
.pv .forestry-quote { top: 23cqw; }
```
```css
/* Option 3 */
.pv .forestry-quote { top: 35cqw; }
```

2. **Felling mark.** The live base and raw WebP both show four orange rectangles. Step 3 reads “Competitor” and has no rectangle above it. I interpreted “centre tree” as the middle of the marked trio above step 2, at source pixel (750, 909). Please confirm the target. I used an AI-painted detail from the original crop, blended back into the bark and background. Lossless WebP, 2560 × 1440, 3,849,462 → 3,826,688 bytes. Only 727 pixels differ, all within 30 × 26 at (735, 896). The other three marks remain unchanged. The comparison shows the base on the left and the candidate on the right, with 8× crops below.
3. **Tutorial.** The starter tally came from the step card’s `CHROME.openingObjectives`, separate from `rackMarks`. Removed it and the `rackHalf` echo from `CHROME.halfCounts`, including its zero form. Kept no-rival and missing-habitat warnings, finders, the walk recap, completion checks and all other lesson text. The 75-check playtest passed both halves, Work Plan approval and execution, Stage 1 completion and entry to Stage 2.
4. **Space.** Rendering restored focus to the clicked checkbox or overhead tag. Number ticks after marking a Crop Tree left focus on the Crop button. The control guard let Space activate that control on release. Successful pointer and number ticks now return focus to the Stand Map. The existing queue, repeat and keyup guards stay intact. The browser test checks pending IDs, one request per rival, no release click and unchanged camera position.
5. **Brightness.** No setting, default or rendering change. The earlier package is measurably darker at equal settings. At 100% its sampled region is 18.6% darker than the base. Only the Sitka display forms, geometry and related assets differ in the UI and Core comparison. This supports a scene difference. The saved slider was 1.2, which lightens the view. Clean storage and 100% agree, with no CSS filter. Both tested backends reported sRGB and differed by 0.28% at 100%. The system browser and backend used during play, physical panel brightness, gamma and perceived readability remain unknown.

## Stand Map measurements

Mean relative luminance from composited PNGs after linearising sRGB, using 0.2126 R + 0.7152 G + 0.0722 B. Central region x = 37.5–62.5%, y = ⅓–⅔, excluding panels. Fresh Scenario 1, Year 0, position (53.71, 107.25, 63.44), target (20, 0, −20), elevation 50°, zoom 1. Compare within each resolution. GL used the hardware renderer. The software comparison used SwiftShader. The read-only earlier package is `c050579bf9b446ddfc38ce383b46c3a33ee2f142`.

| Build and backend | Clean | 75% | 100% | 120% |
|---|---:|---:|---:|---:|
| Earlier GL 1080p | .046825 | .026693 | .046825 | .067705 |
| Base GL 1080p | .057535 | .032461 | .057535 | .083670 |
| Base SwiftShader 1080p | .057698 | .032700 | .057698 | .083904 |
| Candidate GL 1080p | .057535 | .032461 | .057535 | .083670 |
| Earlier GL 720p | — | .020973 | .036303 | .052106 |
| Base and candidate GL 720p | — | .025417 | .044492 | .064263 |

## Verification

Run from `Tools/MultiRackSitkaP1Lab` in Bash with SDK 8.0.133 and Node 24.24.0. The comparison used a temporary archive of base UI and tests plus the clean base Release output saved before edits. The commands below use that DLL as `$baseDll`.

```bash
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl TMPDIR=/tmp
export DOTNET=$(command -v dotnet) DOTNET_CLI_USE_MSBUILD_SERVER=0 MSBUILDDISABLENODEREUSE=1 UseSharedCompilation=false
export CHROMIUM=~/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome
export CHROME="$CHROMIUM" PLAYWRIGHT_MODULE=~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs
T=tests/intro-polish-20261230
export CAPTURE="$PWD/$T/raw"
baseDll="$CAPTURE/base/dll/sitkap1-ui.dll"
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
for t in tests/{s1-tutorial-pacing-20261225/pacing.test,walk-rack/{flow-a,walk}.test,playtest-r3-20261223/unit.test,time-safety-shortcuts/time-safety-shortcuts.test,tutorial-s1-50yr/stages.test,intro-three-page/check-intro-contract}.mjs; do
  node "$t"
done
for mode in intro space keyboard tag canvas number light; do
  timeout 180s node "$T/drive.mjs" "$mode"
done
for mode in before space keyboard tag canvas number light; do
  UI_DLL="$baseDll" timeout 180s node "$T/drive.mjs" "$mode"
done
CCF_ANGLE=swiftshader UI_DLL="$baseDll" timeout 180s node "$T/drive.mjs" light
UI_DLL=~/ccf-playtest-20261230/2d/server/sitkap1-ui.dll timeout 180s node "$T/drive.mjs" light
timeout 180s node tests/intro-three-page/run-intro-three-page.mjs "$CAPTURE/legacy-intro"
timeout 180s node tests/playtest-overhaul-20261228/drive.mjs 1280
timeout 180s node tests/playtest-r3-20261223/drive.mjs "$CAPTURE/r3" --no-shots --only=1280
timeout 180s node tests/walk-rack/drive-flow-a.mjs "$CAPTURE/walk" 1280
sha256sum .p0ref/SitkaLab.Core.dll
git diff --check 3b33fa252f135c2c485c5dc3d182d0365821b9de..HEAD
```

- Release passed with 0 warnings and 0 errors. Module graph passed, 63 modules. Node checks passed on both revisions, 27 + 11 + 2 + 10 + 56 + 12 + 145 = 263. No intro wording failures reproduced.
- Targeted candidate routes passed 7/7 with zero console, WebGL or HTTP errors. Base first Space passed 1/4 (angled canvas), failed 3/4 (inspector checkbox, overhead button and numbers with Crop button focused). Candidate passed 4/4. Both passed text input, dialog and F6/Tab button checks.
- Intro browser passed 210/210 on both revisions. First candidate launch found no CDP page yet, then passed unchanged on retry. Playtest overhaul passed 75/75 and R3 passed 41/41.
- **Existing failure** in `walk-rack/drive-flow-a.mjs:256` at 1280 on both revisions, 0 passed and 1 failed before the bridge run. R1-99 renders `HighFork` where the test expects `CropInterior` or `CropInteriorB`. Left the form assertion intact. Its later walk checks remain unverified.
- Reference SHA-256 unchanged at `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No Core, save, Unity, package or reference edits. Skipped the full 2D gate, selftest, Core.Tests, Phase1.Save.Tests and Unity as directed. No physical display test, desktop walk, push, integration or dashboard publication.
