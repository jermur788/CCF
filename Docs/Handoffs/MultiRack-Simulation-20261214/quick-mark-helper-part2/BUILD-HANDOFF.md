# Large-stand Quick-Mark, Part 2

Implemented on `feat/multi-2d-quick-mark-helper-ui-20261214` and ready for review. Integration remains pending.

- Integration base `3d5777d3fef1e70a89c59ba29d0dbd10b640d04d`
- Project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`
- Code and tests `7d99ecffe23933066943152c319f9b0e527ccd02`
- The following commit adds this handoff and `routing-ledger.jsonl`.

## Changes

Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

- `src/Ui/multi/multi.html` and `multi.css` put Quick-Mark in the Work Plan header. The preview scrolls inside the panel, leaving the map clear.
- `src/Ui/multi/main.js`, `store.js` and `panels/work-plan.js` wire the controls, remember the preview and refresh the plan. Builder rectangles and free-play replicas qualify. Guided sessions and read-only inspections hide the control.
- `tests/quick-mark/quick-mark-ui.test.mjs` and `tests/quick-mark/drive-quick-mark-smoke.mjs` exercise the controls and the built host.

Opening previews This Rack using its index in the full stand. Whole Stand omits the index. Counts, percentages and safety notes come from the engine. The API groups marked and protected competitors in one skipped count. Empty proposals cannot stage. Changing scope or woodland invalidates outstanding previews.

Staging sends the original fence, scope and preview key through the existing command handler. It refreshes the authoritative view and Work Plan before confirming. Removals stay Pending. Refusals permit another preview. Unknown command outcomes retain the existing re-read safeguard. No simulation, save, map, tutorial, dependency or Unity changes.

## Verification

Run the first five checks from the lab with SDK 8.0.133 and Linux Node v26.15.0. Run the Git checks from the repository root with `base=3d5777d3fef1e70a89c59ba29d0dbd10b640d04d`.

| Check | Command | Result |
|---|---|---|
| Release | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false -nodeReuse:false` | PASS, 0 warnings and 0 errors |
| Modules | `NODE_OPTIONS=--no-warnings "$(node -p process.execPath)" build/2d-gate/module-graph.mjs` | PASS, 46 reachable modules, acyclic, one module script |
| UI tests | `NODE_OPTIONS=--no-warnings "$(node -p process.execPath)" tests/quick-mark/quick-mark-ui.test.mjs` | PASS, 7/7 |
| Chromium | `NODE_OPTIONS=--no-warnings "$(node -p process.execPath)" tests/quick-mark/drive-quick-mark-smoke.mjs` | PASS, ephemeral port 35199, clean shutdown |
| Reference | `sha256sum .p0ref/SitkaLab.Core.dll` | PASS, read-only copy matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| Paths | `git diff --name-only "$base"..HEAD` | PASS, only the nine files listed above |
| Whitespace | `git diff --check "$base"..HEAD` | PASS |
| Privacy | `git diff -U0 "$base"..HEAD \| grep '^+' \| grep -Ei "/(home\|media\|Users\|mnt\|tmp)/\|\\b$(id -un)\\b\|@[[:alnum:]]+[.](com\|org)"` | PASS, no matches. Added lines also reviewed for names. |

Chromium started at 1280×720. Guided Scenario 1 hid Quick-Mark. Both previews matched the three-rack Builder engine response and left the full view unchanged. One stage marked 65 Crop Trees and queued 25 Pending removals with no approval, execution, deaths or year change. No HTTP, page or console errors. The same browser checked preview width at 1920×1080 and returned to 1280×720 before staging. Neither size overflowed.

An initial software-rendering run stalled. The harness defaults to the lab's GL setting for this smoke. Leaving the Work Plan open while switching woodlands exposed two 409s from projection and pruning quote requests using the previous session. Those reads now wait for a current session. The final run kept the tab open and checked all HTTP errors.

## Known limits

Survey hiding, empty proposals, stale replies and refusals were exercised in Node. Browser coverage used one three-rack preset. No screenshot or performance sweeps, full regression, Unity or integrated qualification. Dashboard synchronization remains with coordination.
