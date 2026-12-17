# Walk This Rack in 3D

Local implementation for review on `feat/multi-2d-walk-rack-3d-ui-20261217`. Base `63341ccb0808cdedd84572d19cfaf5c08cbaf367`, context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`, tested code `bead48f4f60b6638bf3cb59a8e47d339eb16048f`.

The management bar uses the active rack in whole-woodland order. It waits for the current command, warns before a read-only walk on an approved plan and explains how to open the desktop app in a standalone browser. History and survey inspection prevent starting. The modal traps focus, ignores Escape and offers cancellation while opening or walking. After 20 seconds without a lock it explains the delay. A reload or a refused edit can recover the modal.

## Desktop and Unity contract

The session root is `http://127.0.0.1:<port>/s/<token>/`. Append `api/unity-bridge/` including the last slash to form `bridgeUrl`. All routes below are relative to that URL. Keep the token and lease private. POSTs require the listener's exact `Origin: http://127.0.0.1:<port>` and `Content-Type: application/json`. Same strict JSON, 16,384-byte limit, Host, capability and inspection checks as the bridge.

1. Management sends **POST walk** with `{rackIndex, fence}`. The index is zero-based. The current view supplies the unmodified fence `{sessionId, source, planStateRevision}`. Success is HTTP 200 with the walk record below in `opening`. Registration does not lock. A stale fence, invalid rack, active writer or outstanding walk gives 409. Malformed bodies give 400.
2. Management posts this object once through WebView2.

   ```js
   window.chrome.webview.postMessage({ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex })
   ```

3. The launcher must check the sending page, exact active session URL and selected rack. **GET walk** takes no body and returns HTTP 200 with `{"state":"idle"}` before the first walk, otherwise the most recent record. Require `opening` and the matching index. Launch the linked player with `--ccf-bridge-url=<bridgeUrl>`. Keep the page able to cancel and return to it after exit.
4. Unity reads **GET walk** before taking the existing **POST lock** with `{}`. Require an opening rack. Check **GET walk** again for the same `walkId`, rack and `walking` before using **GET rack-snapshot?rack=<rackIndex>&bufferM=25**. If the registration changed or disappeared, release any newly acquired lease and exit. A late plain lock can still succeed because independent walks remain supported. An unregistered lock has `rackIndex: null`.
5. Unity renews **POST lock** with `{leaseId}` every 15 seconds. Respect `workPlanApproved`. Send **POST proposals** with `{leaseId, fence, proposals: [{treeId, mark}]}`, using the latest returned fence and checking each result. Accepted edits apply immediately. Return to Management sends **POST unlock** with `{leaseId}`. The page never receives the lease or replays edits.
6. Management polls **GET walk**. **POST walk/cancel** takes `{walkId}` and returns the HTTP 200 record with `cancelled`, releasing the lease if held. A late cancel preserves a completed outcome. Another ID gives 409. On an invalid lease Unity must stop and discard unsent edits. A crash without renewal expires the lease after 60 seconds. An opening registration can be cancelled even if Unity never starts.

Example record after returning from Rack 2

```json
{"walkId":"22bfb9bb-0a1e-46ae-ba6a-c57bf4202010","state":"returned","rackIndex":1,"bufferM":25,"changes":[{"treeId":"MA-B-001","before":null,"after":"CropTree"}]}
```

The walk ID is a public UUID for this session. States are `opening`, `walking`, `returned`, `cancelled` and `expired`. Changes are empty while open. Final records list only net differences by tree, including swaps and removals. Each side is `CropTree`, `HabitatTree`, `PendingFell` or null. A new walk replaces the last record. Nothing about the walk is saved. The page re-reads the live stand, plan and dependent panels and announces the result. Nothing automatically approves, fells or advances the year.

## Reproduce from the lab

Use the verified read-only P0 reference, SDK 8.0.133, Node, Chromium and the existing Playwright module. Set `DOTNET`, `CHROME`, `CHROMIUM`, `BROWSER` to the corresponding executables, `PLAYWRIGHT_MODULE` and `PLAYWRIGHT` to the installed entry module and `OUT` to an external evidence directory.

```sh
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl
dotnet --version
sha256sum .p0ref/SitkaLab.Core.dll
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
dotnet build tests/UnityBridge.Tests -c Release --disable-build-servers
dotnet run --no-build -c Release --project tests/UnityBridge.Tests
node --test tests/*/*.test.mjs
for width in 1280 1920; do
  dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
  node tests/walk-rack/drive-walk.mjs "$OUT/screenshots" "$width"
done
git diff --check 63341ccb..HEAD
git diff --name-only 63341ccb..HEAD
```

For the complete Stage 1 journey, rebuild as above before each run of `node tests/wave4-stage1-fixes/drive-wave4.mjs "$OUT/stage1" SIZE`, once per size (`1280x720` and `1920x1080`).

## Results on the tested code

- SDK 8.0.133. Both Release builds had zero warnings and errors. The read-only reference matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Module graph passed with 48 modules and one module script.
- Bridge passed 646 checks, including all 65 POST routes. All 34 JavaScript test files ran. Node reported 105 passes, zero failures and one skipped original SVG comparison. The compact-frame suite separately skipped its external capture matrix. Both source sets were unavailable.
- Chromium with a WebView2 stub and real HTTP passed at 1280×720 and 1920×1080 with zero console or page errors. Both runs covered Rack 2, the exact object, keyboard focus, three visible draft marks, unchanged year and living trees, no automatic approval, empty return, standalone editing, cancellation before and during the lease, old lease refusal, edits after cancel, swaps, removal, approved plan, real expiry and reload during an independent lock. At 1280×720 the driver also tested an ignored launch and unreadable status. Full Stage 1 passed 9/9 at each size. Reviewed the screenshots, including the stacked approval and expiry messages.
- Whitespace, permitted files, private text and protected listener checks passed. Evidence is under `MultiRack-WalkRack3dUi-20261217/builder/final` in verification storage.
- Earlier attempts had two exits with signal 143, during the combined run and after the separate large viewport reported its checks. The isolated rerun exited cleanly. Screenshot review caught the expiry banner covering the approval notice at 1280×720. The final change stacks them and tests clearance. All final runs exited successfully.

## Remaining integration

The launcher still needs its validated message handler and Unity needs the linked client and return controls. Their native behaviour, Windows, assistive technology and packaging were not tested. No Unity, Core.Tests, Phase1.Save.Tests, selftest or full 2D gate ran. No integration or publication was performed.
