# Scenario 1 map playtest fixes · 27 December 2026

Base `946e48d0f`. Local feature branch, awaiting coordinator publication and review. No engine, save schema, launcher, Unity or dependency changes.

## What to try

1. Finish Rack 1’s first half. Walk the second half and return, or choose the map route. The previous map only tinted the reserved square and stopped sending it when the walk opened that half. A white dashed outline now follows the active half through camera moves. The first half spans 20–40 m and the second 0–20 m along the starter rack, as in `tutorial/checks.js`. Finish the half to clear the outline.
2. Open Extend and scroll from Source sample to Stand Snapshot. Both use labelled rows and the same panel colours and spacing as the proposal. The sample counts, pattern and timing come from the preview, the stand readings from the rack and ecology data.
3. Find the tree and rack symbol on the Rack tab and its tutorial badge. The tab keeps its icon when the page refreshes its labels. Compare the two columns in Scenario 1. Tree counts, trees/ha, mean DBH and basal area use each rack’s `stand.livingCount`, `stemsPerHa`, `quadraticMeanDbhCm` and `basalAreaM2PerHa`. Marks count the rack’s Crop and Habitat IDs. DBH is measured at 1.3 m. Larger trees carry more weight in this mean than in the top bar’s simple average. There is no fixed DBH target in the earlier Rack panel.
4. Approve and execute both racks. Advance to Year 4 and start Stage 2. The old course and its continuation logic both stopped at a required Rack 2 observation. The year choice now follows execution. Saves on the retired visit resume there, earlier steps retain their order and later or completed saves keep their history. The old walk registration is gone. No curriculum or encyclopedia link depended on it.
5. The card before returning to 3D only asks for the second half of Rack 1.
6. On return, check Crop Tree spacing and Habitat Tree protection. The 5–7 m guide comes from the existing lesson. Work Plan’s **Basal area before → after** shows the projected reduction across the woodland. The 15–20% guide applies to the complete first thinning across both racks. It does not gate progress. History searches found the earlier explanations in the parent of `0fa08e261`, the Rack reads in `ab1ca9b7f` and `6a83c56d0`, and the measurement guidance in the encyclopedia’s Average Diameter and Basal Area entries.
7. Compare living trees, trunk size and basal area together. Review Rack 1 marks and choose a Habitat Tree in Rack 2. The next card explains how Extend uses a sample to save work across larger stands before asking for Apply.
8. With Rack 2 active, choose **Walk Rack 1 in 3D** at Year 4. Before the fix the only launch button used the active rack and lost the objective. Now it switches the map to Rack 1 first. The registered objective carries `s1-follow-up` and its title in marking mode. The desktop message omits `tutorialStage` because `Tools/CcfUnifiedLauncher/Core/RackWalk.cs` only accepts `pocket` and `replicate` there. The bridge snapshot and saved walk record carry Year 4. Returning opens Review. Outside follow-up the ordinary button uses the selected rack.
9. Read the three revised Timber & Habitat prompts and Rack inventory. They use trunks and trees. Historical charts are unchanged.

## Verification

Results apply to the commit containing this handoff. Its full Git ID is in the external evidence directory’s `commit` file. From `Tools/MultiRackSitkaP1Lab`, using SDK 8.0.133 and the pinned browser environment, the checks are

```sh
dotnet build MultiRackSitkaP1Lab.sln -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node --test --test-concurrency=2 $(cat "$BASE/part-aa")
node --test --test-concurrency=2 $(cat "$BASE/part-ab")
CCF_ANGLE=gl timeout 180s node tests/s1-tutorial-reshuffle-20261225/drive-reshuffle.mjs "$OUT" "$WIDTH" "$ROUTE"
git diff --check 946e48d0f..HEAD
```

Evidence is under `~/ccf-scratch/s1-2d-fixes3-20261227/evidence/`. BASE is its `base` directory and OUT is named for the first 12 characters of the handoff commit. The two test lists together match all 59 test files. Each browser run uses a fresh server.

| Check | Result |
| --- | --- |
| Solution and explicit Release UI builds | 0 warnings and 0 errors each |
| Module graph | 55 reachable modules, acyclic, one module script |
| Node | 293 results, 269 passed, 23 failed, one skipped. All failures also failed on the base, which had 28 failures. The separate Release UI build made five live checks runnable. |
| Chromium at 1280×720 and 1920×1080 | At each size, acts 46, browser 117 and focused 38 passed, zero failed |
| Diff whitespace and privacy scan | Clean |

The acts route checks cancellation and retry after reload from Rack 2, actual desktop message fields, live registration, Year 4 snapshot and return. Both marking routes sample white dashes and gaps in screenshots. See `*-second-half.png`, `*-rack-overview.png`, `*-extend.png` and `*-stand-snapshot.png`. The desktop host and 3D player were simulated against the real HTTP bridge. No native Windows or Unity run, other historical browser drivers, independent review or integration.
