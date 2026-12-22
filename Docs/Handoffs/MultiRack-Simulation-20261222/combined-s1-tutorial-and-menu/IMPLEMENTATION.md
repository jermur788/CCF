# Task 1 implementation handoff

The combined Scenario 1 guided tutorial and menu are ready for independent review on the feature branch. Native Windows acceptance and integration remain open.

| Item | Reference |
| --- | --- |
| Worker and role | codex/gpt-6.3-astra/high, Primary Builder & Automated Tester |
| Branch | `feat/multi-2d-combined-s1-tutorial-and-menu-20261222` |
| Integration base | `54c7d64a190d16f518463dbb5be48223ada89237` |
| Project context | `3d8ec2e8febc6f24508a1831625fb7c577585e1c` |
| Implementation tip | `9d8bf693ce878d3fabff7bbbe4faafbdfe395a5b` |
| Handoff | `Docs/Handoffs/MultiRack-Simulation-20261222/combined-s1-tutorial-and-menu/IMPLEMENTATION.md` at the commit adding this file. The final evidence records the full tested HEAD in `head.txt`. |
| Evidence on Files | `CCF/Evidence/combined-s1-tutorial-20261222/final/` |

## Player checks

1. Wait for the loading veil, advance all three painted pages and stop at Starting Menu. Holding Enter on the last page must leave the menu open. Try Custom Woodland Builder and Load / Continue Save. The existing five-stage Builder unlock and save handling remain in effect.
2. Choose Start Scenario 1 (Guided Tutorial). Observe Rack 1 and return to Management. The browser offers a read-only 2.5D look. The desktop requests an observe-only walk. Read the live Average DBH and Basal Area explanations.
3. Keep R1-99 as a Crop Tree and add the coarse rival R1-93 to the draft. Show Habitat Candidates, centre R1-122 with Tab and identify it before marking.
4. Choose Walk This Rack in 3D or use the 2.5D controls. Mark R1-122 as a Habitat Tree, one new Crop Tree and two competitors for removal. Check the return receipt and the draft Work Plan. The exercise counts new Rack 1 marks against its starting state, excluding the previous release. Both views count two new pending fells. The walkthrough chooses two ranked competitors. The counter does not enforce a particular rank or tree ID.
5. Review the draft, Extend Treatment into Rack 2 and inspect the proposed forked R2-13 before applying the marks. Approve and execute once for both racks. The return receipt alone cannot execute work.
6. Advance to Year 4, open History, compare Years 0 and 4 for R1-99 in Then vs. Now and finish Stage 1. Start Stage 2 in the same woodland.

## Scope and lifecycle

- Changes cover the lab UI introduction, menu, tutorial, Work Plan, map controls, receipt and tests, plus launcher lifecycle, arguments, tests, Windows smoke script and usage notes. The checkout was initially clean. No unrelated changes, engine math, save format, serialized Unity files, assets, packages or dependencies changed.
- The launcher hides the map before starting the player. It waits for exit, releases the walk registration, then restores focus to the existing map unless closing. A second launcher exits silently. Rendering a restored window cannot start a second server. The bridge keeps its contract 2 opening kind `intro`. The launcher passes `--observe-only --ccf-walk-kind=observe` for opening and `--ccf-walk-kind=rack` for live marking.
- Browser-only play needs no native player. A cancelled opening can fall back to the same 2.5D observation. Live edits remain subject to the existing server guards. No project reference was installed in the checkout. The external read-only Core reference has SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Reproduction

Run in Bash from `Tools/MultiRackSitkaP1Lab` with the existing Playwright runtime available to Node. Keep each run's evidence in a separate directory. The checked-in SDK selection applies from this directory.

```bash
set -euo pipefail
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
P0="/media/$USER/Files/CCF/Operations/CCF-Orchestration-ScotsPine25d-20261204/p0ref/SitkaLab.Core.dll"
F="/media/$USER/Files/CCF/Evidence/combined-s1-tutorial-20261222/final"
mkdir -p "$F"
git rev-parse HEAD | tee "$F/head.txt"
test "$(dotnet --version)" = 8.0.133
dotnet --version
sha256sum "$P0"
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath="$P0" > "$F/build.log" 2>&1
node build/2d-gate/module-graph.mjs > "$F/graph.log"
node tests/intro-three-page/check-intro-contract.mjs > "$F/intro.log"
node --test tests/{tutorial-stage1-ladder/ladder,walk-rack/flow-a,wave2b-wolf-tree-tags/field-tags,wave4-stage1-fixes/wave4}.test.mjs tests/walk-rack/walk.test.mjs > "$F/unit.log"
dotnet run --project tests/UnityBridge.Tests -c Release -p:P0CorePath="$P0" > "$F/bridge.log"
dotnet build ../CcfUnifiedLauncher/Tests -c Release > "$F/launcher-build.log"
(cd ../CcfUnifiedLauncher && dotnet Tests/bin/Release/net8.0/Tests.dll ../MultiRackSitkaP1Lab/src/Ui/bin/Release/net8.0 ../MultiRackSitkaP1Lab/fixtures/derived) > "$F/launcher.log"
node tests/walk-rack/drive-flow-a.mjs "$F/flow" > "$F/flow.log" 2>&1
node tests/walk-rack/drive-walk.mjs "$F/walk" 1280 > "$F/walk.log" 2>&1
```

## Verification and limits

- SDK 8.0.133. Release UI and launcher test builds passed with zero warnings and errors. The module graph has 48 reachable modules and no cycles. Introduction contract passed 145 checks. Targeted Node tests passed 37 of 37.
- The bridge reported 813 checks, with separate reports for live marking (1,794), Scenario 1 (49), rack maps (202), stumps (65) and save guards (37). The launcher suite passed 221 checks, up from 211 at base.
- Headless Chromium exercised the real server, WebGL view and UI at 1920×1080 and 1280×720. Browser-only and simulated desktop bridge paths at each size reached History and Stage 2. No console, page, HTTP or WebGL errors or horizontal overflow were observed. See `flow.log` and `flow/` for the four runs. The separate 1280-wide walk regression covers cancellation, swaps, removal, approval, lock recovery and real 60-second lease expiry in `walk.log` and `walk/`.
- The desktop message receiver and player requests were simulated against the actual bridge. Launcher tests use child processes. Linux lacks the WindowsDesktop SDK targets (supplemental Desktop build returned MSB4019). The native WPF window, WebView2 focus and Unity player were not run here. On Windows run the updated launcher smoke checks and repeat the two walks with the player. Verify one visible window, focus on return, no relaunch on close and no duplicate launcher. No packaging or merge was performed.
