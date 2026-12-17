# Stand Inspection with bare branches

Ported Branches by hand from `946b153c` onto `588ebf8b`. Local only.

## Player behaviour and files

Use I, middle-click or Inspect in the stand. The selected tree and up to five ranked rivals show wood. Other living neighbours become solid stumps with retained marks. Spread opens at 1× and eases back to the stand at the edge, up to 3×. It preserves engine readings, ranks and membership. Radius starts at 8 m (5–10 m). Stumps start at 1 m (0–3 m, presets and hide). These choices and rings last until reload. Spread resets on opening.

Crop hides ordinary white rings. Yellow candidate rings keep the recorded radius even with Crown rings off. Ranked candidates keep an inner rank rim. Contrast still fades ticked wood over a planned cut. Blockers beyond the radius hide until clear.

In `Tools/MultiRackSitkaP1Lab/src/Ui/multi`, `map/view25d/turntable.js` draws and picks wood, cuts and rings. `map/view25d/adapter.js` passes display options and handles keyboard input and diagnostics. `main.js`, `multi.html` and `multi.css` wire the controls, focus, layout and Settings note. The camera, streamed packs, veil and recovery stay in place.

## Changed checks

Under `tests` the changed assertions are grouped by file.

- `crop-turntable/turntable.test.mjs` checks inclusive 8 m, duplicates, 1× and optional spread. Sets, counts and ownership expect retained stumps and hidden blockers. Only ticked wood uses depth compositing. Checks cover bark colour, flight and settled opacity, contrast, depth, no tint or ID shader, one target, resize, disposal and no draw without ticks.
- `inspect-stand-clarity/inspect-stand-clarity.test.mjs` checks retained cuts, Crop hiding white rings, 32 light cells at 8 m, stationary badges and trees, optional spread, hidden blockers, procedural stems, draft opacity and a stem click instead of leaves. The seeded ray stress uses both triangulations as wood at its original 9.5 m. A separate packed Sitka check uses real roles to verify foliage exclusion from drawing and picking.
- `view25d-slice/test-instand-inspection.mjs` places neighbours within 8 m and checks hidden IDs, opaque stems and cuts with crown aid and during flight, fading rims, warmup without ghosts and owned cut geometry. `test-oak-sitka-joints.mjs` checks two ticked rivals, both morph fits and 40 joint rings.
- `wave2-stand-inspection/wave2-stand-inspection.test.mjs` expects retargeting with display options and no synthetic crown hit. `startup-perf/recovery.mjs` requires opaque wood without leaves.
- `wave2-stand-inspection/drive-wave2.mjs` replaces the removed lesson and cue checks with optional inspection during Finish Rack 1, controls fitting without scrolling, 1×, no movement and 8 m. Pause before testing both directions of free-play marking.
- `stage1-playtest-polish/drive-stage1-polish.mjs` checks step 4 of 12, exclusive switches both ways, Rack 1 selection, optional inspection and Overhead/Crop cues. Both drivers follow Wave 4, wait for reveal and honour ANGLE.
- New `inspect-stand-clarity/branches.test.mjs` checks wood IDs, beech, marks, bounds, readings, rings, disposal and exact restoration. New `drive-branches.mjs` checks meshes, positions, sliders, keys, presets, rings, layout, close, reopen and browser errors.

## Reproduce

From the lab, use .NET 8.0.133 and the installed Chromium and Playwright module. Set DOTNET, CHROME, CHROMIUM, BROWSER, PLAYWRIGHT and PLAYWRIGHT_MODULE to the corresponding executables or module. Use a fresh external evidence directory E. Recovery filters its arguments by mode, so the scratch-only command needs a second invocation to exercise all modes.

```bash
export CCF_ANGLE=gl NODE_OPTIONS=--no-warnings
dotnet --version
node build/2d-gate/module-graph.mjs
for f in tests/*/*.test.mjs; do node "$f" || exit 1; done
SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh "$E/slice"
for f in startup-perf/veil startup-perf/recovery inspect-stand-clarity/drive-branches wave2-stand-inspection/drive-wave2 stage1-playtest-polish/drive-stage1-polish; do
  dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
  node "tests/$f.mjs" "$E/${f##*/}"
done
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node tests/startup-perf/recovery.mjs "$E/recovery" fatal hung decode fence draw camera inspection stale first later timeout fallback remount
git diff --check 588ebf8b..HEAD
git diff --name-only 588ebf8b..HEAD
sha256sum .p0ref/SitkaLab.Core.dll
```

## Results on 78d94472e29b68e031cde5cbf72e467606b1029b

- Release builds before browser runs had zero warnings and errors. The graph has 47 reachable modules, no cycle and one module script. All 33 Node files passed. Existing optional checks skipped the missing Cycle 4 frame captures and 25 original Cut corners images.
- In separate runs the view25d slice passed 31/31, veil 8/8 and Wave 2 58/58. Escape, Close and Fit took 23.7, 29.4 and 15.1 ms at 1080p and 14.7, 21.4 and 16.1 ms at 720p. The original 50 ms limit stayed in place.
- Recovery passed all 13 named modes. The scratch-only invocation ran no cases. Branches passed all four combinations of Scenario 1 Sitka and mixed sessile oak at 1280×720 and 1920×1080 with zero console, page or WebGL errors. Inspected all 12 open, spread and Crop screenshots plus tutorial and Fell-plan views. Beech had unit coverage.
- Stage 1 passed 94 checks. Two unchanged checks failed on the same Step 2 body at 1280×720. It needs 499 px in 497 px. The identical driver against the saved base UI reproduced both failures (46 passed, two failed at this size). The lesson fits the viewport and Continue is visible. This occurs before inspection. The tutorial layout needs a separate decision on a two-pixel adjustment.
- Scope, whitespace and reference hash passed. The reference stayed at `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No tutorial or encyclopedia sentence became false. The Stage 2 prompt to press I remains accurate. No Settings decision needed.

## Earlier failures and retries

- Base CDP failed with a long temporary path. Standard scratch revealed old Observe/Trees timeouts, a stalled software-rendered screenshot and the Step 2 overflow.
- Old foliage, ghost, light, spread, radius and picking assertions failed. Pinning the stress radius restored 2778 seeded second-primitive hits from 2794. Corrected the browser probe for outer rings, lesson overlap and oversized checkboxes. Retried an unavailable Python command with Python 3.
- Old journeys waited for a removed inspection card, measured its replacement and tried unmarking in the retain-only lesson. A map click switched racks, breaking Habitat Tab and competitor unlock on both builds. Return to Rack 1 and pause through Learn before free play.
- `ef7dfbc4` had a concurrent build copy warning, a numeric range mock error and two source-shape failures (F6 and ring materials). Kept the guards and fixed the code. Concurrent Wave 2 missed exit timings and unmarking. Slice, Stage and recovery shells ended with status 143.
- On `78d94472`, Escape took 61.5 ms at 1080p against 50 ms. A base probe reported the two expected missing Branches checks at both sizes and Close at 82.2 and 69.7 ms. The forced timeout named oak before ground. Base veil passed 8/8. The first slice ended with status 143 after U26.

Skipped by scope were Core.Tests, Phase1.Save.Tests, selftest.sh, the full 2D gate and Unity. No integration, independent review or publication is claimed.
