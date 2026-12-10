# Independent delta re-review R3 — time-advance safety and shortcuts

INTEGRATION DECISION: APPROVED

- Reviewed feature HEAD `9efde3cadd001850008148087196c049de97a0a5` (`9efde3ca`), repair `1a658348d5f6bdcc3576d57d317a8d06ee9276d3`.
- Base `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`.
- Verification HEAD `8b1aaa66c06a840ff8bb42290019a718c63455d0` on `review/multi-2d-time-safety-shortcuts-s1-v1`. Its complete lab tree matches the feature HEAD. The additional differences are the two prior review reports.
- The pushed R3 HEAD is the commit adding this report. Resolve its exact SHA with `git log -1 --format=%H origin/review/multi-2d-time-safety-shortcuts-s1-v1 -- Docs/Handoffs/MultiRack-Simulation-20261210/time-safety-shortcuts-s1/INDEPENDENT-REVIEW-R3.md`. A commit cannot include its own SHA in its contents.

## Item 1 — Pending Fell disposition and executor · PASS

`removeFellThenCrop` captures the original reason, disposition and label before removal. `stemDispositionInfo` has the same body as before the repair. It checks the active harvest quote first, the pending disposition second and defaults to Sell & Extract. The pending Work Plan buttons use that same function to set their pressed state. The independent HTTP check fed actual economy frames into the helper and recovered both non-default values from the quote and from the pending fallback. [Capture and undo dispatch](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L2454) · [Work Plan](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js#L50)

The committed harness uses the real `restorePendingFell` JS with an HTTP adapter in place of its `api.js` boundary. The control reproduced the original bug. After removing a pending Keep for Own Use order, re-add alone resolved to `SellAndExtract`. The repaired path sent `pending/add` and then `economy/disposition`, both HTTP 200, and read back `KeepForUse / Keep for Own Use` and `LeaveAsDeadwood / Leave as Deadwood` in their respective cases. The Keep for Own Use order was pending with its original reason. The supplemental check also sent real Crop mark and unmark commands for both dispositions and verified that a second pending order survived untouched. [Restore](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L758) · [Harness](repair2-disposition-roundtrip.mjs)

The committed log is credible runtime evidence. The script starts the built Debug UI with a scratch fixture, reads the actual startup URL and issues HTTP requests against that process. I reproduced every line after the PID and port header byte for byte, including the two successful restorations and a pending re-add followed by HTTP 409 `EconomyModelRequired` with a “Partly undone” announcement. Turning Money off intentionally manufactures this refusal at the helper boundary. In normal play a Money toggle resets the session and expires the undo entry. Both optional cases in the committed harness ran in this review. [Committed log](repair2-disposition-roundtrip.log)

The existing guards hold. H05b skips both operations for an approved plan and sends no Fell re-add when un-crop is refused. The supplemental probe fed a real approved frame to the undo decision and independently got HTTP 409 `CropTreeRetained` when it deliberately attempted a re-add while the Crop mark remained. Advance Year moved the engine from year 0 to 1 and Skip to Review moved it from 1 to 5. On each real result frame `popMarkUndo` discarded the old composite entry. All skip variants continue to publish the same session/year/revision used by that stamp. The engine's disposition endpoint requires a matching pending Fell and refuses an approved plan. The repair adds no approve, execute or time-advance calls to the undo. [Undo guards](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js#L275) · [Skip frame publication](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js#L246) · [Engine guards](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Economy/MultiAreaContinuation.Commands.Economy.cs#L104)

**Executor ruling.** The branch is acceptable defensive code for this integration. The Work Plan uses a fixed Contractor label with the accessible name “Contractor only.” The generic `executorForOrder` lookup serves editable non-Fell rows and is independent of that label. The only other defined executor is Landowner, which the live engine refused with HTTP 409 `EconomyFellContractorOnly`. Contractor is retained through the engine default without an extra POST. A non-default Fell executor injected in the unit fixture exercises the conditional POST and the refusal message. The fixture demonstrates the client contract and refusal handling. Successful non-Contractor Fell restoration is outside the current game rules. [Work Plan Fell row](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js#L142) · [Engine restriction](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Economy/MultiAreaContinuation.Commands.Economy.cs#L78)

## Item 2 — Complete time-advance wording · PASS

The lesson and the shortcut card both name Advance Year, Skip to Review, Skip 2 cycles and Skip 3 cycles, specify that none has a keyboard shortcut, and retain the note about deliberately focusing a control and pressing Enter or Space, with focus returning to the map. The six lesson ids retain their order: `select-rack`, `lenses-tools`, `crop-and-competitors`, `review-approve`, `execute`, `advance-history`. Q01 and T03 cover the exact wording and step contract. [Lesson](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/controls.js#L62) · [Shortcut card](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js#L189)

## Independent checks

Commands ran in Ubuntu WSL from `Tools/MultiRackSitkaP1Lab` unless noted, with Node 22.22.1 and .NET 8.0.134.

| Command | Observed result |
| --- | --- |
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj` and the same command with `-c Release` | Both succeeded, each with 0 warnings and 0 errors. |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, all reachable from `main.js`, one module script tag. |
| `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 40 passed, 0 failed. Bare 1–5 only ticks, Shift+1–5 uses `event.code` to select lenses, H toggles Habitat, History has no shortcut, G cycles off → Crop → Habitat → off, E advances rack and W pans. The checks cover the 6 px right / 5 px left gate, Cancel-focused confirmations and map focus after time steps with a simulated page. |
| `node "$handoff/repair2-disposition-roundtrip.mjs" "$PWD"` | 12 passed, 0 failed, Debug UI on port 43455. The log matches the committed one after the process header. The process exited with status 0 and the port closed. |
| `node /mnt/c/Users/hp/AppData/Local/Temp/ccf-r3/runtime-guards.mjs "$PWD"` | 25 passed, 0 failed including 13 supplemental checks, Debug UI on port 39313. Process exited with status 0. Listener inventories before and after each run matched. |
| `CCF_R3_MUTATION=<mutation> node --import /mnt/c/Users/hp/AppData/Local/Temp/ccf-r3/omit-restore.mjs tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | Four in-memory runs, each 39 passed and 1 failed, exit 1. Disabling disposition and executor separately failed H05c each time. Suppressing capture or the forwarding of captured values failed H05b each time. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>` | 26 suites passed, 0 failed, U01–U26. Camera controls U24 passed 48 assertions. |
| `node tests/candidate-cycling/candidate-cycling.test.mjs` | 73 passed, 0 failed. |
| `node tests/tutorial-s1-50yr/stages.test.mjs` | 20 assertion groups passed. |
| `node tests/tutorial-planting/chapter2.test.mjs` | 52 assertions passed. |
| `node tests/encyclopedia/encyclopedia.test.mjs` | 29 passed, 0 failed. |
| `node tests/intro-three-page/check-intro-contract.mjs` | 142 passed, 0 failed. |
| `node tests/theme/theme.test.mjs` | 26 passed. |

The full feature fence contains 27 changed paths, all under the lab's `src/Ui/multi/`, its `tests/` or the handoff folder. I compared the final repair parent to the feature HEAD under `tests/`. Q01 and T03 replace two-control checks with four-control checks and retain the keyboard and focus checks. H05b's expected calls now check the added payload and retain the prior guards. H05c adds coverage. The repair weakens no assertions. Shortcut dispatch, time handling and pointer gate code were unchanged by this delta. The working-tree `git diff --check` and the feature range restricted to the lab both passed. The full committed range `git diff --check 74e90a7b..9efde3ca` flags one new trailing space in the captured transcript at line 20, reproduced by the harness. I left the transcript as committed under the review-only write fence. [Whitespace](repair2-disposition-roundtrip.log#L20)

The reference DLL SHA-256 before and after verification was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Both tracking refs and `git ls-remote origin` agreed on `main` at `bdeb6a324acaf4129c10fb0846faac8b64974360` and `integration/2d-sim` at the base SHA. Only the prepared review worktree was used for repository writes. Neither application process used ports 33767, 43649 or 46593. The pre-existing 43031 listener was left alone.

## Verification limits

The focused Node tests and real-engine calls cover the two repaired items without native browser input. A native keyboard/pointer and focus run, including browser frame refresh between the restore commands, remains unverified. A restore refusal can still leave the re-added pending Fell at the default disposition until the player checks the Work Plan. The repaired message identifies this partial result. The known J99 smoke abort, four baseline management-graphics failures and Scenario 2 picker A5 were carried forward without reruns. The waived CDP drivers, slice browser drive, selftest, full 2D gate, Core.Tests, Phase1Save.Tests and Unity were outside scope. Dashboard publication was also outside this review fence.
