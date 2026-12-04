# Independent review R5C · Habitat-to-Fell recovery

INTEGRATION DECISION: APPROVE

- Reviewed feature tip `cd86c17a5ed3c766ea2f2d4943bb3de6fe3f52f2` on `feat/multi-2d-ui-controls-and-floor-assets-v1`, verified against the remote feature ref.
- Delta base `e588ef5e0953da8ba4d6f61d8df8da8e7f612a30`, the tip reviewed in R5B.
- Review branch `review/multi-2d-ui-controls-and-floor-assets-v1-r5c`. Integration target `origin/integration/2d-sim`. Scope is the remaining R5B acceptance finding and its focused regression gates. [R5B review](https://github.com/jermur788/CCF/blob/review/multi-2d-ui-controls-and-floor-assets-v1-r5b/Docs/Handoffs/MultiRack-Simulation-20261203/ui-controls-and-assets/INDEPENDENT-REVIEW-R5B.md) · [Builder handoff](BUILDER-HANDOFF-R5C-REPAIR.md)

## R5B finding

**R5-1 is closed.** No blocking findings. A readable view of the same woodland, with no pending or approved Fell of the tree and the submitted full fence, now clears `result.unconfirmed` and sets `result.notCommitted` before the Habitat restore. The engine checks session, source and plan-state revision under the command lock. A successful manual Fell add and a later removal each advance the revision. The batch header says “not added” and expanded Details names the tree and explains the unchanged fence. Both agree with the alert. [Recovery](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L475) · [Batch rendering](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js#L338) · [Engine fence check](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs#L1298) · [Fell add and remove](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Fell.cs#L7)

UC-07o forwards the real page request with only its reason blanked. It requires the real HTTP 409 `WorkReasonRequired` before substituting the 503, zero second-client writes, and the exact page mutation trace `habitat/unmark → pending/add → habitat/mark`. It checks one HTTP 200 restore, an order-independent match between the restore and submitted Fell fences, and engine state showing a living Habitat Tree with neither Crop nor a pending or approved Fell. It requires `fellQueued=false`, `restored=true`, unlocked commands, an alert confirming the Fell was not added and Habitat was restored, and a batch that says “not added” with no uncertainty or success claim. The independent probe additionally captured the recovery GET itself to verify the fence and absence of either Fell directly, and opened Details to check its rendered text separately from the heading. [UC-07o](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs#L847)

The independent probe ran five real-host browser paths. All five sent exactly one restore using the submitted Fell fence, retained `fellQueued=false` and showed “not added” in both the batch heading and Details. The follow-up outcome varied with the restore reply.

| Restore scenario | Observed outcome |
|---|---|
| Real `WorkReasonRequired` Fell refusal under the substituted 503 | Restore HTTP 200. Engine Habitat restored, no Crop or Fell, commands available. |
| Real `WorkPlanAlreadyApproved` Fell refusal under the substituted 503 | Restore HTTP 200. The unrelated approval remained in the engine, target Habitat returned and the page reported the restoration. |
| Crop write between the same-fence recovery read and the restore | Restore HTTP 409 `PlayerPlanStateStale`. Engine Crop survived. `restored=false`, commands available and alert says the restore did not apply. |
| Successful mark reply replaced by a 503 | Engine Habitat restored. The page reported `restored=null` and locked commands pending a re-read. The lock alert identified the restore as uncertain and the Fell as not added. |
| Successful mark reply discarded as a transport failure | Engine Habitat restored. The page retained the same restore-uncertain lock and confirmed Fell non-commit. |

## Announcement assessment

The early announcement is a truthful interim status and does not block approval. `addSequence` schedules “no confirmed result” while the browser has only the 503. With the recovery read deliberately delayed, a DOM observer captured that message followed by “Fell order not queued” on success and refusal. On a lost or substituted restore reply, the final announcement explicitly confirmed the Fell non-commit and scoped uncertainty to the restore. The live region uses a 50 ms debounce, so a quick recovery can replace the queued message. This check covered the live-region DOM and timing with injected delays. Actual assistive-technology speech delivery remains unverified. [Batch announcement](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js#L303) · [Live-region updates](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L1204)

## Regression-test assessment

- The driver diff preserves every pre-existing assertion. The shared harness captures the Fell fence and restore fences and statuses. The request rewrite is opt-in for UC-07o.
- UC-07i, UC-07j and UC-07l preserve current pending or approved Work Plan state with unconfirmed attribution. UC-07k preserves unconfirmed attribution and locks after the fence moves. UC-07i2 and UC-07n lock when the state cannot be read. All return before the new batch resolution. I checked the browser telemetry for each case to confirm its original unconfirmed state was retained and `notCommitted` stayed unset. [Recovery branches](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L489) · [Regression assertions](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs#L797)
- UC-07e/f/g/h/h2 and UC-07m retain the woodland replacement, post-unmark fence, fallback and Crop-race protections. R5-2 and R5-3 remain closed under the focused gates. UC-11 retains overhead and angled snap, selection and Work Plan stability. UC-11c retains hover through both snaps and releases it on pointer movement.

## Independent verification

Commands ran from `Tools/MultiRackSitkaP1Lab`. Evidence is under `/media/jer/Files/CCF/Verification/CCF-2D-UI-R5C-Review-20261204/` (`$evidence` below). The .NET SDK was 8.0.133. Browser runs used Node 26.14.0, `DOTNET=/usr/bin/dotnet`, Chromium 148.0.7778.96 with SwiftShader, and `SKIP_MG_DRIVE=1 SKIP_SELECTION=1`.

| Gate | Result |
|---|---|
| `bash build/build-p0-core-ref.sh` | PASS, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | PASS, 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | PASS, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 31 modules reachable and acyclic |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | PASS, 118 assertions |
| `VIEWPORTS="1920x1080 1280x720" bash tests/view25d-management-graphics/run-mg-linux.sh "$evidence/controls-both"` | PASS, 85 passed and 0 failed overall. UI controls 40/0 at each viewport. |
| `VIEWPORTS=1920x1080 bash tests/view25d-management-graphics/run-mg-linux.sh "$evidence/controls-1920-run2"` | PASS, 45 passed and 0 failed overall. UI controls 40/0. |
| External browser probe `$evidence/probe-r5c.mjs`, adapted from the R5B probe and run using its isolated fixture launcher | PASS, 5 same-fence cases. Request traces, engine state and live-region messages are in `probe-r5c.log`. |

UC-07e/f/g/h/h2/i/i2/j/k/l/m/n/o, UC-11/11c and UC-13 passed in all three browser executions. UC-07o restored with HTTP 200 and the full submitted fence at revision 76 each time. UC-11 reached 89.99° overhead elevation and returned to 40° polar. In UC-11c, the stationary pixel hit a different tree overhead in both 1920×1080 runs and open space at 1280×720. UC-13 recorded zero failed, 404 or external requests, zero console errors, and zero CSP violations throughout.

## Path fence and limitations

The delta touched exactly `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js`, `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs` and `BUILDER-HANDOFF-R5C-REPAIR.md`. `git diff --check` passed. Intake was clean. The review commit adds only this report. C#, Core, Unity assets, package and project settings, and `Docs/Project` were outside the write scope. Dashboard synchronization was outside the packet.

The tests substitute the 503 at the browser response boundary. Natural payload-budget overflow was outside this verification. Core.Tests, Corridors.Tests, Phase1.Save.Tests, selftest, the full solution, Unity, the management graphics and selection drivers, and headed or assistive-technology runs were outside the requested gates. Approval applies to the reviewed feature tip. Integration and post-integration verification remain pending.
