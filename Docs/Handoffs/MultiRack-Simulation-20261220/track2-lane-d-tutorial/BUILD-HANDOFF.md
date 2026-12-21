# Track 2 Lane D — Scenario 1 Flow A and Management return

Feature branch `feat/multi-2d-track2-lane-d-tutorial-20261220` started at `6bb866c7a80761b2a274b27dcfa76c693830aada`. Read-only spec tip `074ee59f70b71f2c74ba09d54309762ad56c6a00`. The final verification commands below apply to the commit containing this handoff. This branch needs independent review and integration.

## Product and file changes

Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

- `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` keeps the seven opening map steps, adds the action `walk-mark` and the read step `walk-review`, then resumes Finish Rack 1. The shared practice targets are one additional Crop Tree, one additional Habitat Tree and two additional pending Fells in Rack 1. The card offers Overhead in the same step. It describes selecting an unhighlighted tree when the player has already retained the highlighted Habitat Tree. No Stage 5 addition. Save v3 supersedes Decision 3's session-only warning, so no such warning was added.
- `src/Ui/multi/tutorial/checks.js` compares current engine IDs to a same-session Rack 1 snapshot taken on step entry. Removed marks stop counting. Any new Rack 1 pending Fell counts for Step 8, regardless of its source or rank. For the later release checks, confirmed competitor batches and engine-ranked pairs both count. One rival can be linked to several retained Crop Trees. Pairs survive execution through the existing work ledger. The existing per-step baseline slot holds the evidence, with no change to persistence code, keys, schema or game saves.
- `src/Ui/multi/tutorial/runner.js` shows counts from that same check, chooses Overhead copy when necessary, and uses the server order reason to include the 3D review hint only where applicable. It reads `GET api/unity-bridge/rack-snapshot?rack=0` for the practice and remaining drafting steps, including on entry to Finish Rack 1 and on changed revisions. Only matching rack and revision data contributes links. Competition stays in the engine. Existing migration flags preserve all 13 prior resume points and skip both new steps after the first thinning.
- `src/Ui/multi/walk.js` requests observe for the intro. A rack walk can mark only on contract 2 with live marking enabled, an unapproved plan and a confirming registration reply. An older server gets the original registration fields and an observe-only host message. The objective goes only to interactive Rack 1 walks during Step 8. After a successful same-session refresh the return banner lists net changes by resulting mark and any removals, explains that nothing was automatically approved or felled and identifies staged marks awaiting approval. A failed refresh directs the player to re-read.
- `src/Ui/multi/store.js` adds a slot for the walk availability callback. `src/Ui/multi/multi.css` formats the existing banner in the space beside the inspector. Its summary is separate from the Work Plan's per-tree detail list.
- `tests/walk-rack/flow-a.test.mjs` covers counts, capability and reply gates, receipt, fallback, links and stored progress. `tests/walk-rack/drive-flow-a.mjs` runs fresh guided starts with and without a simulated WebView receiver. It selects trees through the page's example-selection hook, clicks real controls and uses real server lease, proposal and unlock requests for the interactive walk.
- `tests/tutorial-s1-50yr/stages.test.mjs` adds a passing mark fixture, the new Continue-only step and the 25th action. `tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs` adds the two Overhead steps and adjusts the full journey's expected draft counts. Its scratch cleanup retries transient browser profile writes. `tests/walk-rack/drive-walk.mjs` expects interactive rack messages, the new receipt and the bridge's observe-only refusal on an approved plan.

## Decisions and limits

The packet's capability gate takes precedence over the earlier instruction to defer interactive walks. Lane C still needs to pair its form selection and HUD with Lane A's form data before native release. Contract 2 measures net progress per walk. The page measures progress since Step 8 began, so partial walks and map edits can combine on the page. Both require two competitors. These are exercise targets only.

The starter reported 28 highlighted Rack 1 Crop candidates. Each had five ranked competitors in the live competition report used by Lane A to populate `rivalsOf` for retained Crop Trees. The test also used the actual retained tree's snapshot rivals for the two proposals. Rankings do not guarantee that each rival remains eligible after other edits.

No Unity, Windows launcher, packaged build, physical input, save round trip, Stage 2–5 browser journey or performance qualification. No Core, Save or C# bridge tests, full gate or selftest. No unresolved owner decision identified.

## Verification

Run from the lab with SDK 8.0.134, Node 22, `CHROMIUM` pointing to the existing Chrome for Testing executable, `PLAYWRIGHT_MODULE` pointing to the installed Playwright directory and `E` an external evidence directory. Browser fixtures use isolated ephemeral loopback servers.

```sh
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl DOTNET="$(command -v dotnet)" TMPDIR="$E"
export UseSharedCompilation=false DOTNET_CLI_DO_NOT_USE_MSBUILD_SERVER=1
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
node --test tests/walk-rack/walk.test.mjs
node tests/tutorial-s1-50yr/stages.test.mjs
node --test tests/tutorial-stage1-ladder/ladder.test.mjs
node --test tests/walk-rack/flow-a.test.mjs
timeout 180s node tests/walk-rack/drive-flow-a.mjs "$E/final" 1920
timeout 180s node tests/walk-rack/drive-flow-a.mjs "$E/final" 1280
git diff --check 6bb866c7..HEAD
git diff --name-only 6bb866c7..HEAD
sha256sum .p0ref/SitkaLab.Core.dll
```

| Check | Result |
| --- | --- |
| Release UI | 1 pass, 0 failures, 0 warnings, 0 errors |
| Module graph | 1 pass, 0 failures, 48 reachable modules, acyclic, one module script |
| Existing walk / 50-year groups / ladder | 2/2, 24/24, 8/8, zero failures |
| New unit tests | 8/8, zero failures |
| 1920×1080 and 1280×720 | 2/2 per size, 4 passes and zero failures |

Both routes reach `thinning-execute` with the Work Plan still in draft. Each size checks zero console, page and WebGL errors and zero horizontal page overflow. The bridge route checks the refreshed marks and approval state, tests text bounds and hit visibility, excludes overlap with the open Work Plan and tutorial and checks that no receipt text needs scrolling. Screenshots include `1920-bridge-receipt.png` and `1280-bridge-receipt.png` in external evidence under `final`.

Diff whitespace, file fence and privacy checks passed. Only the files described above and this handoff changed. The read-only reference SHA-256 remains `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
