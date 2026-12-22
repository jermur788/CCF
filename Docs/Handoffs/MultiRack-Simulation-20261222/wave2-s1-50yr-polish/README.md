# Wave 2 · Scenario 1 through Year 50

Local builder and tester handoff on `feat/multi-2d-s1-50yr-end-to-end-polish-20261222`.

- Approved Wave 1 base `165ab4a3f8b439fe6c4620cc105b698bb578184f`
- Project context `3d8ec2e8febc6f24508a1831625fb7c577585e1c`
- Initial implementation and driver `2e00bb3578468613d09162ec8ab8bb9796ed171d`
- Post-commit evidence lives in `/media/jer/Files/CCF/Verification/20261222-Wave2/<full handoff commit SHA>/`. Read `summary.log`, `build.log`, `node.log`, `extra.log`, `1920.log` and `1280.log` there. The width prefixes also identify the screenshots.

## What changed

- If the player removes an earlier Rack 1 Crop Tree mark while replicating the treatment, the lesson shows the missing first-half count even when the second half reads 4/4. The reserved-half label stays inside the map at steep tilt and leaves view when panned away.
- Work Plan shows a single execution receipt. A new year with no pending work returns the heading and progress indicator to marking. The work revision alone can stay unchanged across several years.
- Planted tree details use the first growing season, shelter status and readable labels. The plan describes positions in metres east and north. The planting controls, growth labels and History comparison fit the smaller window. Long panes can scroll vertically.
- The final History comparison uses the original Year 0 reading. The lesson gives guidance for a Crop Tree that has died by Year 50. The History drawer no longer repeats instructions over the charts.
- The existing Rack walkthrough now accepts a continuation. Its original standalone browser and bridge checks remain available. The new driver keeps a single page and server per size. It reads projections for real canvas clicks and reads session data for assertions. It never writes progress or injects marks.

## Reproduce the route

1. Start a fresh Scenario 1 with Woodland Builder locked. Use the 2.5D route. Mark the R1-99 pocket, protect R1-122, finish four Crop Trees and their rivals in the first half, then repeat in the other half. Check the reserved label at maximum tilt. Extend Treatment to Rack 2, inspect R2-13, approve and execute the combined draft once.
2. Advance to Year 4. Review growth and competition for R1-99, mark two more rivals, approve and execute the second thinning. Advance to Year 8.
3. Compare in History and make a light opening. Inspect ground light using Regeneration. Queue European beech with shelter, check the plan, approve and execute. Inspect the sapling immediately and again at Year 12.
4. Open around R1-69. Plant sheltered Sessile oak and inspect it. Advance to Year 16 and release around R1-65. Visit Years 20 and 24. Expect seven executed plans in total.
5. Skip three cycles to Year 36 and inspect both planted trees. Skip three more cycles to Year 48 and advance twice. Check all 51 years in History and expand the comparison. Verify Year 0 and Year 50 living counts, basal area and average diameter against their respective readings. Finish the lesson and open Woodland Builder from the menu.

## Verification

Run from `Tools/MultiRackSitkaP1Lab` with Linux Node and the installed Playwright module. Use a fresh external directory for repeat runs. Check that the SDK is 8.0.133 before building.

```bash
test "$(dotnet --version)" = 8.0.133 || exit 1
dotnet build src/Ui -c Release -p:P0CorePath=/media/jer/Files/CCF-Integration-2d-sim/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll --disable-build-servers
node build/2d-gate/module-graph.mjs
node --test tests/{walk-rack,tutorial-stage1-ladder,tutorial-s1-50yr}/*.test.mjs
node --test tests/{playtest-ch1-ch2-fixes,woodland-builder-parity-unlock,polish-sweep-20261220,playtest-tidy}/*.test.mjs
for mode in REGRESSIONS R3 R4; do
  env CHAPTER2_${mode}_ONLY=1 node tests/tutorial-planting/chapter2.test.mjs || exit 1
done
export PLAYWRIGHT_MODULE="$HOME/.npm/_npx/e41f203b7505f1fb/node_modules/playwright"
out="/media/jer/Files/CCF/Verification/20261222-Wave2/$(git rev-parse HEAD)"
node tests/tutorial-s1-50yr/drive-50yr.mjs "$out" 1920
node tests/tutorial-s1-50yr/drive-50yr.mjs "$out" 1280
```

Both sizes reached Year 50 and opened Woodland Builder on `d4ba6d7ca3611235517b866b60db15dc66ab0cd0`. Both showed 246 to 83 living trees, 50.3 to 83.7 m²/ha basal area and 20.2 to 42.9 cm average diameter. These are observations from this starter. The driver checks each run against its own snapshots. Screenshot review caught a mid-word break in “Died naturally”. The final gate also checks word wrapping in that cell. Each run checks console, page, HTTP and WebGL errors, page overflow and selected panes and labels at the captured steps. The external logs record the exact post-commit results.

Two additional historical suites have failures reproduced against the approved base. The full `tutorial-planting/chapter2.test.mjs` looks up the removed observe step. The full `demo1-builder/demo1-builder.test.mjs` expects older menu text, a previous SurroundAnchorsFor call, a removed trees step and a fixed count of 18 encyclopedia entries. Those checks remain unchanged. The focused planting modes and unlock parity suite passed during development.

This exercise covers the Chromium management view and real local simulation through the browser fallback. It does not verify a native Unity walk, packaged launch, another desktop platform or every possible selection and camera angle. No changes to Core, the reference DLL, launcher, Unity, dependencies or frozen outputs. Review and integration gates remain with the coordinator. No packaging, push or merge.
