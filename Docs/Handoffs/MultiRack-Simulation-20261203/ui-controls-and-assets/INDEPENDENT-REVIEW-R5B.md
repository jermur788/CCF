# Independent review R5B · Habitat-to-Fell recovery

INTEGRATION DECISION: NEEDS CHANGES

- Reviewed feature tip `e588ef5e0953da8ba4d6f61d8df8da8e7f612a30` on `feat/multi-2d-ui-controls-and-floor-assets-v1`, verified against the remote feature ref.
- Delta base `4bf0c20c23afdc412270e05337e5c315e67eb27a`, the tip reviewed in R5.
- Review branch `review/multi-2d-ui-controls-and-floor-assets-v1-r5b`. Intended integration target `origin/integration/2d-sim`. [R5 review](https://github.com/jermur788/CCF/blob/review/multi-2d-ui-controls-and-floor-assets-v1-r5/Docs/Handoffs/MultiRack-Simulation-20261203/ui-controls-and-assets/INDEPENDENT-REVIEW-R5.md) · [R5B builder handoff](BUILDER-HANDOFF-R5B-REPAIR.md)

## Blocking finding

**R5-1 remains open for contradictory batch status after a confirmed non-commit.** The unchanged-fence branch calls `applyHabitatRestore` without resolving the batch's `unconfirmed` state. In a real-host browser probe, a second client queued and approved an unrelated order before the page sent the Fell. The page request reached the engine unchanged and got HTTP 409 `WorkPlanAlreadyApproved`. The probe substituted the budget 503 for that reply. The recovery GET returned no Fell for the target and the same complete fence the page submitted (plan-state revision 4). The page sent exactly one Habitat mark with that fence. The engine accepted it at revision 5, restored Habitat and retained the unrelated approved order. Commands stayed unlocked. The alert correctly said “the Fell was not added” and that Habitat was restored. The batch header simultaneously displayed “Stopped after 0 of 1 · unconfirmed R1-1,” repeated as “Unconfirmed: R1-1” in Details. A second probe reproduced this with a real `WorkReasonRequired` refusal and no concurrent write, by blanking the reason at the browser transport boundary while preserving the original fence. [Unchanged-fence branch](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L524) · [Restore result and alert](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L637) · [Batch rendering](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js#L348)

Resolve the original Fell batch as a confirmed non-commit once the full fence matches and the read shows no Fell for the target. Keep the independent Habitat restore result, including its own uncertain outcome if the mark reply is lost. Add a browser check that verifies the same-fence evidence, one fenced restore, engine truth and agreement between alert and batch. Preserve unconfirmed attribution for pending, approved, moved-fence and unreadable outcomes.

## Closure status

| Finding | Status | Independent observation |
|---|---|---|
| R5-1 · Fell attribution after a 503 | **Open** | The approval, removal and second-client add sequences each sent only `habitat/unmark → pending/add` as page mutations. In approval, the real Fell and the second-client approval both returned 200. The page showed the approved Fell as current Work Plan state and kept commands available. In removal, the real Fell and subsequent removal both returned 200. Recovery saw no Fell and revision 4 instead of the submitted 2, kept attribution uncertain and locked. In second-client add, the other client's order returned 200 and retained its distinct reason, while the page's actual request got stale 409. The page reported the pending order without attributing it and kept commands available. The unchanged-fence path made the correct single restore and recorded `fellQueued: false`, with the conflicting batch status documented above. UC-07i2 covered unavailable reads. |
| R5-2 · Crop write between the recovery read and compensating mark | **Closed** | After the page's real stale Fell refusal and successful recovery GET, a second client used the outgoing mark's fence to set Crop with HTTP 200. The single Habitat restore got HTTP 409 `PlayerPlanStateStale`. The engine still showed Crop, no Habitat and no Fell for the target. The unlocked page said the restore did not apply and Crop was preserved. The same result held when the probe removed the tree row from the mark refusal view, forcing a fresh full read. |
| R5-3 · Confirmed tree row missing from recovery view | **Closed** | A missing row following substituted Fell 503 locked the page as unavailable with no mark, while a direct engine read showed the living tree and the committed Fell. After an actual Fell refusal, omitting only the full GET row used the complete matching refusal reply, and one mark succeeded using that reply's fence. Omitting the row from both sources locked the page with no mark. Neither unavailable case described the living tree as dead. |

The non-commit inference is supported by the engine's serialized fence check and the checked revision increment on every successful manual Fell add. Removing that order also increments the revision. The recovery predicate checks the complete fence, and the restore carries the fence from the same authoritative tree state used for eligibility. [Engine fence validation](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs#L1298) · [Fell add and remove](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.Fell.cs#L10) · [Fenced restore](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L611)

## Regression-test assessment

- **UC-07i/i2.** Both require real Fell HTTP 200, exact relevant page mutation order, engine pending Fell and no Habitat. UC-07i replaces the obsolete success-attribution assertions with an empty confirmed batch, present pending state and explicit uncertainty in the alert and batch. It also checks that the custom reason reached the engine and that the input reset. UC-07i2 retains failed reads, a locked page and an unconfirmed budget batch, and checks that the custom reason remains.
- **UC-07j/k/l.** The interleavings use real engine writes and assert their statuses and engine truth. The shared checks require the exact page trace across Habitat, Crop, Pending and Plan mutation routes, no mark, no attributed outcome and truthful batch and alert text. The case-specific checks distinguish approved, moved-fence removal and pending from the other client. The UC-07j/l batch assertions reject false attribution. Their positive current-state assertion is on the alert, and the independent probe also checked the batch's “Current Work Plan” line.
- **UC-07m/n.** UC-07m requires both second-client writes, the stale Fell code, exactly one attempted restore with HTTP 409, continued Crop in the engine, and an unlocked alert saying Crop was preserved. UC-07n requires real Fell HTTP 200 and a missing row, no mark, a living tree with its Fell in engine truth, and a lock without a dead-tree claim. UC-07n covers the 503 branch. The independent probe additionally covers the matching-refusal fallback and the case where both readable payloads omit the row.
- **Previously closed cases.** The delta preserves UC-07e/f/g, UC-07h/h2 and UC-11/11c assertions. UC-07i's changed expectations reflect the corrected attribution contract. I found no weakened assertion for retained behavior. The committed driver has no unchanged-fence non-commit case, which left the conflicting batch label untested.
- **Reason picker.** Current pending or approved Fell uses the ordinary `resetReasonPicker` helper, which also clears the release checkbox and closes Details. The committed UC-07i/i2/k cases check the input. The separate probe observed reset for approved and the second-client pending Fell, and retention for removal. [Control cases](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs#L779) · [Reset helper](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js#L188)

## Independent verification

Commands ran from `Tools/MultiRackSitkaP1Lab`. The .NET SDK was 8.0.133. Controls used Node 26.14.0, `DOTNET=/usr/bin/dotnet`, Chromium 148.0.7778.96 with SwiftShader, and `SKIP_MG_DRIVE=1 SKIP_SELECTION=1`. Build output and browser evidence are under `/media/jer/Files/CCF/Verification/CCF-2D-UI-R5B-Review-20261204/` (`$evidence` below).

| Gate | Result |
|---|---|
| `bash build/build-p0-core-ref.sh` | PASS, SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | PASS, 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | PASS, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 31 modules reachable and acyclic |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | PASS, 118 assertions |
| `VIEWPORTS="1920x1080 1280x720" bash tests/view25d-management-graphics/run-mg-linux.sh "$evidence/controls-both"` | PASS, 83 passed and 0 failed overall. UI controls 39/0 at each viewport. |
| `VIEWPORTS=1920x1080 bash tests/view25d-management-graphics/run-mg-linux.sh "$evidence/controls-1920-run2"` | PASS, 44 passed and 0 failed overall. UI controls 39/0. |
| `bash "$evidence/run-probe.sh" "$evidence/probe.mjs"` | 9 independent real-host scenarios completed. The same-fence path reproduced the blocking batch status. |
| `REVIEW_MODE=same-fence-approved bash "$evidence/run-probe.sh" "$evidence/probe.mjs"` | Same conflict reproduced with an unaltered page Fell request, real `WorkPlanAlreadyApproved` refusal and preserved unrelated approval. |

UC-07e/f/g, UC-07h/h2, UC-07i/i2, UC-07j/k/l/m/n and UC-11/11c passed in all three browser executions. UC-11 reached 89.99° overhead elevation and returned to 40° polar each time. UC-11c retained hover through both snaps and released it on real pointer movement. The stationary pixel hit a different tree overhead in both 1920×1080 runs and open space at 1280×720. UC-13 reported zero failed, 404 or external requests, zero console errors, and zero CSP violations in all three.

## Path fence and limitations

The feature delta is exactly `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js`, `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs` and `BUILDER-HANDOFF-R5B-REPAIR.md`. `git diff --check` passed. Intake was clean. The review adds only this report. Source, tests, C#, Core, Unity assets, package and project settings, and `Docs/Project` are outside the review write scope. Dashboard synchronization was outside the report-only packet and remains unverified.

HTTP 503 and omitted rows were injected at the browser response boundary. The probe did not force a natural payload-budget overflow. The alternate same-fence probe changed only the forwarded reason to trigger a real refusal. Screen verification covered the specified controls suite and independent recovery probes. Core.Tests, Corridors.Tests, Phase1.Save.Tests, selftest, the full solution and Unity were skipped per the packet. No integration was performed.
