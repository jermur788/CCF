# Custom Woodland Builder audit and repair

Builder on `feat/multi-2d-woodland-builder-audit-fix-20261218`, base `2148787762196efdfa5f82d127a781965350a14e`, project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`. The roadmap-only update 599516fc stays on integration. Last implementation commit `467dbd4a7096f80824e4ab1c6d9ecd4f3fc67f3f`. The coordinator gets the full handoff tip and its post-commit rerun separately. Local commits only. Publication and integration are pending.

## Evidence and repairs

* On the base, open the menu with `?unlock=builder`. Only the three-species Demo 1 form was reachable. Even opening the dormant full dialog through its module and selecting custom gave a missing width on first preview. It read shape inputs before creating them. The unlocked card now offers **Full custom builder**. It starts with engine defaults, invalidates late previews, disables Start while waiting and treats a created or loaded custom stand as free play. The ordinary presets, first-launch lock and guided starter retain their own scope.
* From 100% oak to 100% Sitka on a 60 × 40 m three-rack stand at 500 stems/ha, the base showed hidden tree proxies without a veil for 380.7 ms. The renderer reuses the existing preparation veil for pending first loads of Sitka and Scots pine, through the GPU draw fence. Background scenery and retries with a visible fallback remain independent. Switching oak → Sitka and beech → Scots pine exercised both pending packs. All six pure stands and six-species mixes rendered correctly. The earlier species fix held. Birch and alder use the existing procedural trees.
* Preview the default 80 × 60 m mix at 1,500 stems/ha with 3 racks and seed 26 or 8 racks and seed 9. MA-B could not seat tree 493 or 183 respectively. Moving east alone cannot recover every rounded edge point. Core keeps every successful prior placement, then searches millimetre rings in fixed order up to the same 63 mm bound. Without clearance both recipes retain all 720 distinct stems. No random draws were added.
* A full custom rectangle lacked the cleared racks and gateway that the preset builder already provided. The full form now requests the existing Year 0 opt-in. Core checks eligibility, excludes seated stems including edge seed trees from the 4 m strips, counts retained trees and supplies its existing geometry to the plan, gate and 2.5D view. No new save keys. Old recipes and API callers omitting the opt-in keep their previous layouts. **Gameplay calibration** uses the existing 14 m minimum mean management rack width on whole-metre rectangles with square corners. Narrower, fractional and clipped fields retain their old layout and a preview note. This is a layout choice, with no new ecological claim. No edits to growth, competition, mortality, RNG, frozen anchors, Unity or packaging.
* On a 3-rack custom stand, Quick-Mark was absent and its API returned HTTP 409 QuickMarkUnavailable. The screen and server now allow it for free-play custom stands. On 3 and 5 racks the moisture control looked for cells on rack summaries. It now reads the detailed areas. Money On worked through the API, but the Demo 1 scope hid cash and quotes. The full builder and its stands now expose Money separately. Toggling Money on a 40 × 40 m 2-rack oak stand dropped the recipe and layout because the reset response omitted the recipe. That response now includes the same projection as a fresh read. Multi-rack saves and Work Plans no longer say two racks.
* After enabling Quick-Mark, create a 48 × 50 m 3-rack mix, Money Off, mark by right click, stage Quick-Mark and Extend Treatment, approve and execute, then save. HTTP 409 SaveInconsistent reported plan revision 86 against minimum 125. A Money On draft after one executed Fell also failed at revision 4 against minimum 62. Core now advances the plan revision for each mark and order in one atomic publication. Save validation is unchanged. The API tests cover draft save and executed batch reload as well as a single Fell, exact quote settlement, Money reset and restored cash.
* Existing hawthorn and bank assets worked with the engine anchors. Checked 40 × 40, 45 × 40, 48 × 50, 80 × 50 and 112 × 40 m. The 2, 3, 5 and 8 management racks have 1, 2, 4 and 7 cleared extraction racks respectively. Checked every stem against strip edges, the gate centre and opening, surrounding trunks outside the plot, hawthorn presence and bank contact. Observed maximum float was zero. This samples specific views and sizes.
* Scenario 1 still hides Quick-Mark. Its opening tutorial and page fit without scrollbars. On 3 and 5 racks the browser also drove right-click marking, Quick-Mark, Extend Treatment, immediate Execute without advancing a year, both Soil Moisture transitions, saves and reloads. The browser-only Walk action explained the desktop requirement. With a substitute WebView message receiver the real walk lease, rack snapshot, species, cancellation, return to menu and builder worked. Native Windows launcher and Unity rendering were not run.
* Stand Inspection remains intentionally hidden by b097dd82. In a separate disposable Chromium run only, intercepting the store module and flipping that one flag let the selected-tree inspection open, draw and close on both mixed stands. Production smoke checks the hidden state. No production flag change.

## Verification

The clean base passed both Release builds and Debug Core build with zero warnings and errors, module graph (48), Core 516/516 and Phase 1 Save 104/104. The additional Demo 1 suite on the base failed W03, expecting automatic Light Guide despite the newer opt-in behaviour. The updated check keeps the guide off until chosen. Source checks cover the expanded anchor and free-play predicates. The older Quick-Mark drive now passes the introduction, waits for the opening veil and checks the new revision count.

Development runs passed 8 focused Core tests, 20 API checks, 77 desktop checks and 75 laptop checks before the last two label assertions were added. Demo 1 passed 47/47, unlock parity 21/21, tree readiness 16 assertions, hedgerow 36 assertions and compact-frame 251 passed with the external Cycle 4 capture matrix absent. Post-handoff results take precedence. SDK 8.0.134 followed the repository's latestPatch setting. The verified P0 SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

Run from `Tools/MultiRackSitkaP1Lab` with Node 22 on PATH. The new suites use isolated temporary profiles, fixtures and saves, ephemeral ports and cleanup. Set SHOTS to an existing external directory to retain captures.

```bash
export DOTNET=$(command -v dotnet) NODE_OPTIONS=--no-warnings
export CHROMIUM=/usr/bin/chromium-browser CCF_ANGLE=gl
(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)
dotnet build MultiRackSitkaP1Lab.sln -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj
dotnet tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll
dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj
node tests/woodland-builder-audit-20261218/api.mjs
node tests/woodland-builder-audit-20261218/browser.mjs 1920x1080
node tests/woodland-builder-audit-20261218/browser.mjs 1366x768
```

From the repository root run `git diff --check origin/integration/2d-sim..HEAD` and inspect `git diff --name-only 21487877..HEAD`. Only the lab's Core, Ui/multi, Ui API, tests and this handoff are in scope. No push, merge or pull request by the builder.

## Repair 1

B-1 supersedes the earlier custom clearance and gate observations above. On `79be0a99a2cf94140d0e6248ad67092d408f956d`, a default preview with `clearRacks: true`, 60 × 40 m and 3 racks split the field at z 13.333 and 26.667 m but cleared x 18–22 and 38–42 m. It also cleared 112 × 40 m with 8 racks and left 40 × 120 m with 3 racks uncut. I ran the new regression tests against 79be0a99 before changing production code. They failed as follows.

* Core with `--builder-audit` passed 4 of 10. All four 2, 3, 5 and 8 rack checks failed on the full shared edge. Both depth eligibility checks failed.
* The API failed on the shared edge and tree clearance check for 3 racks. Chromium at 1366 × 768 failed on the 2-rack clearance and gate check. Test commit `f2e7df21` records these cases.

Repair `92816e85` uses the custom rack depth to apply the existing 14 m minimum. A 60 × 40 m field with 3 racks therefore gets no strips. Try 48 × 50 m with 3 racks to see two 4 m strips at z 16.667 and 33.333 m. Core reads the clipped boundaries, rounds them like the rack polygons and passes those offsets to the Year 0 generator facing west. The west gate opens onto the middle strip, choosing the southern one of the middle two on a tie. The readout supplies the south and north rack IDs and the strip centre Z. The renderer follows those bounds and the engine gateway for the verge opening, track and wheel ruts. Demo 1 keeps its own placement and south entrance. No changes to simulation rules, random draws, preset recipes or save encoding. The Phase 1 validator change is comment only.

Pre-branch custom saves have no clearance opt-in and retain their original placements. As authorised, there is no compatibility path for custom clearance saves made only on the unreleased build. In a separate scratch build of 21487877 I saved a 40 × 112 m eight-rack custom stand with Money On and a 60 × 40 m three-rack Demo 1 stand at Year 1. On the repair, their polygons, tree views, pending counts and cash matched the original at load and after each of two more years. The custom stand retained zero strips and Demo 1 retained two. The browser checks the preview outlines, rendered gate axis and opening, rack count, tree positions, surrounding trunks, bank contact and hawthorn presence on sampled stands. These are Year 0 checks. No Unity or native launcher run.

The eight-rack overhead capture exposed an additional gap in the west bank below the gate. The approach turned too close to the bank, so the existing road clearance removed it. Only the west approach now turns beyond the outer tree and bank clearance. A nine-rectangle probe from 2 through 8 racks found bank points within 0.71 m along the edge of every sampled rack end and both other edge midpoints. The browser now checks this coverage within 2 m on every creation.

Before the extra bank check, development checks passed 10/10 focused Core, 26 API, 77 laptop browser checks and 47 Demo 1 checks. Repeat the commands above on the handoff tip, plus `node tests/demo1-builder/demo1-builder.test.mjs`, `node tests/demo1-builder/demo1-api-contract.mjs` and both `tests/view25d-hedgerows/test-*.mjs` scripts. Set SHOTS for the optional eight-rack overhead capture. The final tip rerun and hash comparison are reported to the coordinator separately. Local commits only, awaiting independent re-review and integration.
