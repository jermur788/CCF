# Scenario 1 · Woodland Map handoff

Phase 3A, 27 December 2026. Local feature `feat/multi-2d-s1-unified-and-fixes-20261227` starts at `6e384710b52ad6c2fbfb4bd8a9439b51290304a3` on the 2D integration line. Project context is `3049c4cbc3661005c29057d7b54c136ed4a8d854`. The unmodified designer preview is `598e529eb3b35bcec6db327fca6365703c9ac825`. The two audits and [Phase 2 decisions](UNIFIED-SCRIPT-AND-PICK.md) are verbatim coordinator inputs.

## What to check

- Start Scenario 1. The first thinning teaches the worked examples, two independent choices, a linked release, habitat and a separate finish for each half of Rack 1. The review names the actual marks. Try Rack 2 with Show Habitat Candidates, then Extend Treatment from Rack 1. A real preview can have zero removals. Check the manual route and choose by hand. Optional pruning queues work. Approval locks the whole plan and execution carries it out.
- After the observation in Rack 2, advance to Year 4. Check a previously retained tree in Rack 1. The Tree panel pairs its actual diameter and crown radius across years. An unrelated woodland or missing evidence shows “No earlier reading for this tree”. Follow-up accepts an empty plan or work. One extra Crop Tree may occupy an engine-suggested gap. If an indivisible extension would exceed that limit the proposal stays visible, Apply is unavailable and the guide directs a manual review.
- At Year 8 compare patches in Regeneration. Queue a sheltered oak or beech, execute, grow and check the sapling record. A real spacing refusal permits an explicit revisit with an empty plan. History, Woodland structure, an independent decision, another review and a closing visit precede free play. Adding new work invalidates a prior no-work choice.
- The six visit IDs and permissions follow the [bridge table](UNIFIED-SCRIPT-AND-PICK.md#how-the-map-and-the-walk-agree). The map retains the walk identity and camera in session storage. Only a matching return counts. Launch failure, cancellation or expiry keeps retry and an explicit map route available. The map-only route records its own review. The previous course's earned replay survives migration. Old Stage 4 alone resumes at final review.
- Check both B layouts at 1280 × 720 and 1920 × 1080. Try Tab and Shift+Tab on suggestions, then on a marked Crop Tree. Keys 1–5 change displayed rivals only. Spacebar requires matching current ticks. Check Pruning and Back to tree, then inspect mixed Fell and Prune orders across both racks. Each tree gets one line with Details and Remove. Long queues scroll within the plan while approval remains visible.

## Why the smaller tree is offered

The original report had no tree IDs or save. This is a reproducible match, with no claim to identify that original pair. The browser route keeps R1-99, proposes R1-93, protects R1-122, then keeps R1-15. It reads the live engine flags. R1-4 is suggested at 16.1 cm with straight Class A form. R1-11 at 24.3 cm with a slight bend and R1-21 at 24.0 cm are absent. R1-60 at 24.3 cm remains suggested elsewhere.

The [coordinator’s calibration trace](UNIFIED-SCRIPT-AND-PICK.md#why-a-smaller-crop-tree-can-appear-beside-a-larger-tree) gives the exact sequence. R1-21 initially covers R1-4 at 5.96 m. R1-15 brings R1-21 inside the 5.5 m exclusion distance at about 4.8 m. R1-4 fails both the 22.8 cm initial threshold and the crown test. The 7 m coverage pass prioritises form before crown class and diameter. No stronger clean dominant or co-dominant stem within 3.2 m meets the displacement rule. The bend excludes R1-11 from that test. R1-4 is third of 19 coverage additions and then covers R1-11 just 2.29 m away. Form decides this case. These are game settings. The map displays the engine’s result and players remain free to choose. No Core changes.

## Bounded repair after independent review

The review cases were reproduced on `4a99d4a875cd4133941de73152d7f36b315bb4bb`. The original screenshots and logs are in `Verification/s1-unified-20261227/2d/repair-base-4a99d4a875cd`. The reviewer’s evidence remains separate.

- F1. Early time requests, approved work and a second follow-up Crop Tree previously left no visible explanation. A map notice now gives the same instructions as the announcement. Draft work can be approved and executed or cleared. Approved work can be executed or cancelled. The browser test checks Advance Year, the menu increment, Skip, a confirmation overtaken by real work and a second choice. It checks visibility, announcement, year and plan revision. See the `blocked-*` captures.
- F2. A renewed session previously lost four comparisons and History. Save now records the returned slot and checksum, year, experiment and manifest alongside the existing tutorial observations. A matching Load links only the saved trees and follow-up baseline to the renewed session. Commands still use the current session. R1-99 retains 26.20 → 28.09 cm and 2.036 → 2.099 m. A real second slot retains the one-tree limit. Replacing the first slot outside the UI with another save at the same seed and year suppresses both comparisons. Unit cases cover a fresh woodland and rollback before later marks. The launcher test reopens the slot with a fresh server and private view.
- F3. Completion alone previously left the earned builder key empty before and after Replay. The menu now records earned access before restarting. The replay check exercises both points for completion alone, both keys and incomplete historical Stage 4. Only the two completed cases earn access.
- P1. The cancellation message now separates the retry instruction with a full stop. Crown and its class stay together on the Tree panel at 720p.

The link belongs to the existing tutorial progress store. Earlier unlinked saves, moved slots, missing progress or cleared observations cannot supply verified earlier measurements. No readings are reconstructed. The save file format, server, engine and builder testing switch are unchanged.

The 720p repair checks recorded 113 browser checks, 95 launcher checks and six menu and replay checkpoints. The final SHA’s results file records all gate totals at both sizes. The launcher check includes a private view restored from launcher preferences.

## Reproduce

Run from the feature root in Bash with the existing Linux .NET 8.0.133 toolchain, Node 26.15.1, Chromium and Playwright Core. Use an unused evidence directory. The reference DLL remains read-only. No Unity or package work is involved.

```bash
set -euo pipefail
root=$(dirname "$(realpath "$(git rev-parse --git-common-dir)")")
evidence="$root/Verification/s1-unified-20261227"
out="$evidence/2d/recheck-$(git rev-parse --short=12 HEAD)"
mkdir -p "$out"
export PATH="$HOME/.local/share/vite-plus/js_runtime/node/26.15.1/bin:$PATH"
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl
export PLAYWRIGHT_MODULE=$(echo "$HOME"/.npm/_npx/*/node_modules/playwright-core | cut -d' ' -f1)
git diff --check 6e384710b52ad6c2fbfb4bd8a9439b51290304a3
cd Tools/MultiRackSitkaP1Lab
dotnet --version
node -v
sha256sum .p0ref/SitkaLab.Core.dll
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --nologo
dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj -c Release --nologo
node build/2d-gate/module-graph.mjs
suite=tests/s1-tutorial-reshuffle-20261225
node --test "$suite"/{reshuffle,continuity}.test.mjs \
  tests/{tutorial-s1-50yr/stages,candidate-cycling/candidate-cycling,playtest-camera-rack1-recovery/playtest-fixes}.test.mjs \
  tests/{demo1-builder/demo1-builder,woodland-builder-parity-unlock/unlock-parity,tutorial-ch3/chapter3}.test.mjs \
  tests/{time-safety-shortcuts/time-safety-shortcuts,thin-ground-rings/thin-rings,wave4-stage1-fixes/wave4}.test.mjs \
  tests/{stage1-playtest-polish/stage1-polish,s1-tutorial-pacing-20261225/pacing,playtest-r3-20261223/unit,walk-rack/flow-a}.test.mjs
node "$suite/verify-legacy.mjs" "$evidence/baseline/legacy-journey-observed"
CCF_ANGLE=gl timeout 180s node "$suite/drive-replay.mjs" "$evidence/baseline/legacy-journey-observed" "$out"
for w in 1280 1920
do
  for route in acts browser rings
  do
    CCF_ANGLE=gl timeout 180s node "$suite/drive-reshuffle.mjs" "$out" "$w" "$route"
  done
  CCF_ANGLE=gl timeout 180s node tests/s1-save-continuity/drive-save-continuity.mjs "$out" "$w"
done
for route in fewer cancelled
do
  CCF_ANGLE=gl timeout 180s node "$suite/drive-reshuffle.mjs" "$out" 1280 "$route"
done
sha256sum .p0ref/SitkaLab.Core.dll
git status --short
```

## Verification boundary

The evidence set in Files CCF under `Verification/s1-unified-20261227/2d` uses the 12-character feature SHA for its screenshot directory, log prefixes, results and checksum list. Compare the `starter`, `then-now`, `overlays`, `orders`, `details`, `other-rack`, `growth` and `complete` captures. The reference SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The script SHA-256 is `1b586a859f22196a03af474c218288d1e3a859e4665ac202b149de767fffeaf0`.

The browser drives the Release server and actual bridge with a WebView stand-in. The continuity harness also runs the launcher test host and real persistence. Ten observed legacy browser progress records are checked separately from woodland saves. Neither harness runs the native Unity player. Cross-branch visual and input checks on foot remain for integration.
