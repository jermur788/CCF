# Independent re-review of the Scenario 2 screen picker

- G2 acceptance for candidate `90f6ad1aa8db6316f20007bbab64c39683b74a43` against base `610d9296f3b1d4fa39750d4bd8776a3fe650557d`.
- Review branch `review/multi-2d-scenario2-screen-picker-v1-r2`. First review `14f84433f6663a1ab2f477fcd011dfcf63dece8c` covered candidate `1052da62be3230e27bbb99dd7eac3220ca2350c5`.
- The supplied task packet matched SHA-256 `484a63ba0908a49604e8a6b8c69c49b0d647454b542106c7a78f9598e78d6f0f`. I checked the live GitHub coordination file on default branch `main` at `bdeb6a324acaf4129c10fb0846faac8b64974360` and used the bounded review brief for scope.

## Findings

| ID | Verdict | Independent observation |
| --- | --- | --- |
| F1 | FIXED | In the same dialog, selecting Scenario 2 and returning to Pure Sitka restored all five switches. The captured Pure Sitka POST used economy, jay, nearby oak and deadwood off, storm 0 and `siteMoisture: "Neutral"`. A second entry after changing ordinary switch values restored the second set of values on exit. Reopening restored the ordinary defaults. |
| F2 | FIXED | Scenario 2 cleared and disabled a previously checked Nearby oak control with jay on. A subsequent field change kept it locked. Outside Scenario 2 the control was enabled with jay on and disabled with jay off. |
| F3 | FIXED | With the previous preset's preview POST in flight, selecting Scenario 2 synchronously displayed its static preview and enabled Create with no debounce pending. Resolving the earlier request as a 409 left the static box and Create state intact. The following POST matched the Scenario 2 body. |
| F4 | FIXED | I paused the isolated Release server with SIGSTOP just after the create response, using temporary launch and curl wrappers outside both worktrees. The unchanged edge harness reported Z01 failure after its 15 s loop, sent SIGKILL, reported exit 137 at Z02, passed Z03–Z05 and exited 1 before the external 45 s deadline. The normal run shut down on SIGINT and exited 0. |

No new regression was observed in the scoped review. The production-module test retained coverage of picker order and copy, site lock, edits after selection, static preview without a preview request, the three-rack frame path, refusal and reopen reset. The Scenario 2 POST carried the current fence, `choice: "preset"`, `presetId: "working-mixed-forest-v1"`, explicit nulls for `recipe` and `builder`, economy, jay and deadwood on, nearby oak off, storm 0 and `confirmDiscardUnsaved: false`. It omitted `siteMoisture`. The numeric copy is display text supplied by the packet. Stand generation and browse pressure use the existing server preset.

The tested payloads, response facts, gate results and failure counts match the repair-round claims in [BUILDER-RESULT.md](BUILDER-RESULT.md). The forced shutdown probe adds direct evidence for the F4 path.

## Independent gates

Ran the following in `Tools/MultiRackSitkaP1Lab` from the review worktree with `DOTNET_ROOT=/home/jer/.dotnet` and `/home/jer/.dotnet` and `/home/jer/.local/share/vite-plus/bin` prepended to PATH. The pre-seeded `.p0ref/SitkaLab.Core.dll` matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

| Command | Observed result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | PASS, exit 0, 0 warnings and 0 errors. |
| `node build/2d-gate/module-graph.mjs` | PASS, exit 0, 31 modules, acyclic, all reachable from `main.js`, one module script tag. |
| `node tests/woodland-picker/scenario2-picker.test.mjs` | PASS, exit 0, `SCENARIO2-PICKER-SUMMARY checks=13 failed=0`. |
| `bash tests/woodland-picker/run-scenario2-picker-edge.sh` | PASS, exit 0, `SCENARIO2-PICKER-EDGE PASS`. The served module and create endpoint both returned 200. The create response contained `MA-A`, `MA-B`, `MA-C` with 240 trees each and experiment `mad-fm-working-mixed-forest-v1`. Z01–Z05 passed, including normal process exit, unchanged tracked tree and scratch removal. |

I copied the repaired module tree and picker test into a temporary directory, replaced only `woodland.js` with the blob from `1052da62`, and ran the same Node test there. It exited 1 with `checks=13 failed=4`. Both F1 assertions failed on switch restoration, F2 failed on the disabled state and F3 failed on synchronous rendering. In a second scratch run I removed only the sequence increment from the repaired static-preview function. F3 then failed after delivery of the stale refusal, with `checks=13 failed=1`. Both probes left the candidate untouched.

## Fence and residual risk

`git diff --name-status 610d9296...90f6ad1a` listed only `BUILDER-RESULT.md`, `src/Ui/multi/dialogs/woodland.js` and the two files under `tests/woodland-picker/`. All are packet-authorised. `git diff --check` exited 0. The review worktree already contained untracked `REVIEW-BRIEF.md` and `RE-REVIEW-BRIEF.md`; both were preserved.

Rendered browser layout, native browser input and a dirty-session discard confirmation were outside the executed evidence. Core/Corridors, 2.5D, `selftest.sh`, the full `build/2d-gate.sh` and Unity were excluded by the packet. This verdict covers the pinned candidate's G2 re-review.

INTEGRATION DECISION: APPROVE
