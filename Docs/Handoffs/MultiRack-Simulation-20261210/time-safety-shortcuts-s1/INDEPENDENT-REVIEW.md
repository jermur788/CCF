# Independent review of M2D time advance, shortcuts, and Scenario 1

INTEGRATION DECISION: NEEDS CHANGES

| Review context | Observed value |
|---|---|
| Task and attempt | `M2D-TIMESAFE-SHORTCUTS-S1`, `ATT-M2D-TIMESAFE-REVIEW-1` |
| Reviewed feature | `feat/multi-2d-time-safety-shortcuts-s1-v1` at `5e6c5b217e966114aebdb00db017f804ee56bc60` |
| Review branch | `review/multi-2d-time-safety-shortcuts-s1-v1`, initially at the same candidate SHA |
| Base | `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f` (remote `integration/2d-sim`) |
| Protected remote main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Reviewer | Codex, GPT-6.2 Sol, independent of the Claude Opus 5.5 implementation. The routing events are self-reported, with null receipts. |
| Environment | Provisioned WSL review worktree, initially clean. `$HOME/.local/node/bin/node` is a Linux ELF executable, v22.22.1. .NET SDK 8.0.134. |

## Gates

| Gate | Result | Commands and evidence |
|---|---|---|
| G2 acceptance | FAIL | Ran the literal Release build, module graph, shortcut and fast suite commands listed below. Confirmed the selected-tree click regression and an unrecorded Crop Tree mark. Inspected `tests/ui-smoke-multiarea.sh` and its G2 caller. The full gate was excluded by the packet. |
| G3 measurement integrity | FAIL | Ran `node tests/view25d-management-graphics/test-mg-units.mjs` on both revisions. Independently replayed the same QM-U02 and QM-U03 paths against both revisions' exported `createPressTracker` with `node --input-type=module`. QM-U02 now asserts the lost Crop Tree toggles as successes. The four unrelated suite failures are identical at base. |
| G4 integration readiness | FAIL | Ran `git diff --check`, `git diff --check 74e90a7b..5e6c5b21`, `git diff --name-only 74e90a7b08ce3b9ace7552dbe4fcae6874e1191f 5e6c5b21`, `git ls-remote origin` for the protected and feature refs, and `sha256sum .p0ref/SitkaLab.Core.dll`. The audits passed. The input regression and G2 smoke dependency block integration. |
| Native browser input and dialogs | NOT TESTED | Node replay, simulated DOM and source inspection only. |

## Findings

1. **High — two previously accepted right-clicks orbit and silently skip marking.** `src/Ui/multi/map/view25d/adapter.js:34` and `:975`, `tests/view25d-management-graphics/test-mg-units.mjs:514` and `:519`. The candidate sends no Crop command for the same 7.81025 px and 8.06226 px presses that the base accepts as clicks. QM-U02 changes the expected outcomes of those inputs from click to drag. It now verifies the implementation's new cutoff while removing the locked click-acceptance coverage for those cases. The build handoff disclosed the reversal. G3 fails regardless of that disclosure.
2. **High — the active G2 multi-area smoke witness still expects an immediate skip.** `tests/ui-smoke-multiarea.sh:2341`, called by `build/2d-gate.sh:648`. Its eligible case clicks `skip-review` and waits for Year 4 plus the summary. It never clicks `skip-confirm`. The new handler stops at confirmation, so the existing wait cannot succeed through this path. This is a source-proven test contract mismatch, with the full smoke witness unexecuted in this review. Update the witness to check the confirmation and then confirm intentionally.
3. **Medium — Z misses the latest Crop mark after resolving a pending Fell conflict.** `src/Ui/multi/main.js:2431`, `:2449`, `:2468`, `:3007` and `src/Ui/multi/commands.js:237`. Select a tree with a pending Fell, press C, then choose **Remove Fell Mark & Set as Crop Tree**. The success path calls the Crop endpoint directly and bypasses the undo recorder. An in-memory probe used the real key and conflict handlers with stubbed successful replies. The Crop mark committed, the stack still held only an older rival tick, and Z sent no Crop reversal. Existing H05 starts from a pre-recorded mark and misses this entry point.
4. **Low — the controls lesson overstates time-key safety and omits a locked binding.** `src/Ui/multi/tutorial/lessons/controls.js:17`, `:26`, `:65`, `src/Ui/multi/main.js:3412` and `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs:301`. “Time never moves from a key press” conflicts with ordinary Enter or Space activation of a deliberately focused Advance Year button. The lesson teaches most of the locked map and points to the card for the rest. It never mentions X for crown see-through, so it misses the packet's exact lesson-to-map alignment. T03 passes without checking that binding.

## Independent command results

Commands below used Linux Node from `Tools/MultiRackSitkaP1Lab`. The G2 smoke dependency was found by tracing the source, without starting an application server.

| Command | Observed |
|---|---|
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Success, 0 warnings, 0 errors. No reference-path override. |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, all reachable from `main.js`, one module script tag. |
| `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 38 passed, 0 failed. |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>` | 26 suites passed, 0 failed, U01–U26. U24 passed 48 assertions. Evidence in `/tmp/ccf-timesafe-review-slice.eTWdx1`. |
| `node tests/crop-turntable/turntable.test.mjs` | 47 passed. |
| `node tests/intro-three-page/check-intro-contract.mjs` | 142 passed, 0 failed. |
| `node tests/theme/theme.test.mjs` | 26 passed. |
| `node tests/candidate-cycling/candidate-cycling.test.mjs` | 73 passed, 0 failed. |
| `node tests/tutorial-s1-50yr/stages.test.mjs` | 20 assertion groups passed. |
| `node tests/tutorial-planting/chapter2.test.mjs` | 52 assertions passed. |
| `node tests/tutorial-ch3/chapter3.test.mjs` | 19 assertion groups passed. |
| `node tests/encyclopedia/encyclopedia.test.mjs` | 29 passed, 0 failed. |
| `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | PASS for static contracts 2.1–2.6. |
| `node tests/custom-woodland-ui/compact-frame.test.mjs` | 251 passed, 0 failed, 1 skipped (C20 matrix captures unavailable). |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | Candidate and base each 115 passed, 4 failed of 119, exit 1. Identical failure lines below. |
| `node tests/woodland-picker/scenario2-picker.test.mjs` | Candidate and base each 12 passed, 1 failed of 13, exit 1. A5 expects `Refused (TestRefusal): test refusal text` and gets `Refused: test refusal text`. |

For the comparison I ran `git worktree add --detach <fresh /tmp path> 74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`, checked its tracked files clean, and used a read-only copy of `.p0ref` with the same hash. I removed the temporary worktree after verification. Both Management Graphics runs printed exactly these failures.

```text
FAIL GR-U01 the ground block follows the V2 block, ends the file and matches ground-provenance.json (sha256 027ab0af...)
FAIL asset crowns (3 species x 3 variants x 3 LODs) never rise above H (worst 1.7e+0 m)
FAIL SP-U14 main.js quick marks reuse onCrop / onAddReference / removePending only (no direct API call, never Approve or Execute) and are off in survey inspection
FAIL UC-U10 the T shortcut sits after the typing / open-dialog guards and is also refused while the Work Plan overlay is open
```

The candidate has 21 changed paths, all under the three allowed roots. The worktree and committed-range whitespace checks passed. The review reference DLL's SHA-256 before and after the checks was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Remote `main`, `integration/2d-sim`, and the feature ref matched the expected SHAs. The owner checkout was outside the working lane for this review.

## Required adjudications

### (a) G3 and the 6 px trade-off

I replayed the fixture coordinates through both implementations' actual `down`, `move`, and `up` methods. They use maximum excursion from the press point, including release. `tryQuickMark` checks the same limit and returns `drag` before it constructs or sends a request. The two drift paths also appear in the X11 replay driver at `tests/view25d-management-graphics/real-input-xdotool.mjs:338`. These are scripted X11 paths for realistic drift plus their event fixtures. They do not measure rates of hand drift across users.

| Path | Furthest travel (CSS px) | Base 10 px | Candidate 6 px |
|---|---:|---|---|
| QM-U01 stationary right click | 0.00000 | click | click |
| QM-U02 right click, furthest point `(7, 4)` | 8.06226 | click | drag |
| QM-U02 right click, furthest point `(-5, 6)` | 7.81025 | click | drag |
| QM-U02 right click, furthest point `(0, 6)` | 6.00000 | click | click |
| QM-U03 right drags (direct, short, out-and-back) | 23.85372, 12.00000, 12.00000 | drag, drag, drag | drag, drag, drag |
| New QM-U04 synthetic right out-and-back drag | 7.00000 | click | drag |
| New U24 A03 synthetic short right drag | 10.00000 | click | drag |

The original click and QM-U03 drag replay distances do not overlap. Their nearest edges are 8.06226 px and 12 px. The newly asserted 7 px short orbit sits inside the 6–8.06 px click-drift span. A cutoff that rejects that 7 px path necessarily rejects the 7.81 and 8.06 px clicks as well. The candidate improves rejection of two synthetic short-drag shapes, while the verified QM-U03 drags already worked on base. At 6 px, two of three drift fixtures no longer toggle Crop Tree. That fails the locked behavior and needs an owner decision if accepting the loss is required. A cutoff at or above 8.06226 px and below 10 px would distinguish these clicks from the 10 px synthetic drag but would still accept the 7 px path. This fixture range is insufficient to select a production threshold without settling that trade-off.

### (b) Digits and lenses

PASS in source and the saved Node harness. `store.js:222` uses bare digits for the `tick` action and Shift plus physical `Digit1`–`Digit5` codes for `lens`. H01 ticks and unticks with a selected Crop Tree and then exercises no Crop Tree, with zero lens calls. H02 sends `!`, `@`, `#`, `$`, and `%` along with their codes. The real page dispatch at `main.js:2883` routes to the handler at `:2907`, which calls `setLens` for an allowed lens. Chapter restrictions still apply. The dedicated Crop Tree inspection keeps its rank-only input path.

### (c) Selected-tree right-click

The target rule passes for an accepted click. `map/view25d/adapter.js:975` takes the tree and rack directly from `lastFrame.selection`. The right-button branch at `:1937` exits before the pointer hit test. `main.js:2475` checks that request against the live selection and calls the existing Crop request path. The right button still maps only to Crop, with the existing Select Tree and eligibility gates. The regressions in (a) come from classifying two click fixtures as drags, rather than from a target change.

### (d) Command shortcuts and field guards

PASS for the new page bindings. `main.js:2861` checks prevented events, Ctrl/Meta/Alt, open dialogs and typing before reaching the key map. `isTypingContext` at `:2646` covers input (including number), textarea, select, option and contenteditable or descendants. The adapter's capture listener also checks the modal and typing contexts before claiming a pan key. The traced shortcut handlers do not route to Approve, Execute, Advance Year or Skip. Normal keyboard activation of a deliberately focused button remains available. The retained time-menu focus on its first item is guarded against repeat Enter and Space at `main.js:2772`.

### (e) Advancement, focus and Cancel

PASS for the inspected normal paths and simulated cases. Advance and the menu equivalent move focus off the button at activation and `commands.js:1028` focuses the map again after publishing the new year. Both skip routes focus the map at confirmation and `panels/time-history.js:275` restores it once the resulting frame is published. `focusMapViewport` arms tree cycling and uses the stand-map heading when the canvas is unavailable. The Spacebar queue passes `keepFocus: true`, which bypasses the usual post-batch button focus, and F01 verifies continuing Tab cycling in the simulated page.

`multi.html:1405` and `panels/time-history.js:170` give both skip routes the same native dialog, initially focused on Cancel. Skip to Review makes a read-only preview POST when opened. From there, clicking Cancel or firing the dialog's cancel event clears `skipPending` and makes no skip request. Only explicit confirmation reaches `api/multi/year/skip`, and stale session/year data is refused. Advance with pending work or drafts opens on Keep/Stay (`commands.js:1067`). The unsaved-woodland, Load, Restore, and Money reset confirmations focus their Cancel action. Native Esc closes those dialogs without invoking the commit handlers. S01 mocks the HTTP and dialog boundaries, so it proves dispatch and focus intent rather than native browser focus, native Esc, or a successful server skip.

### (f) Locked letter keys and aliases

PASS against the review rulings for H, History, G, E, Q, brackets and W. H calls the selected-tree Habitat toggle. History opens from its button, with Esc still allowed to dismiss the drawer. G cycles off → Crop → Habitat → off. E and `]` go next, Q and `[` go previous. W continues to pan. Its pre-existing direction is camera-forward in the renderer and the west pad step under page fallback. The original implementation packet also described W as “pan north”. The review ruling specifies preservation as a pan key, and N is the fixed north binding. The affected Z path is reported in finding 3.

### (g) Player-facing copy

I searched the full `src/Ui/multi` tree with `grep -RIn` for flat 2D and view switching, shortcut hints and titles, History, Work Plan, pan-east and digit/lens references. The targeted stale bindings were absent from player-facing text. The E label on the on-screen east button is a compass direction. The adapter retains an old W-for-Work-Plan source comment at `map/view25d/adapter.js:1890`, invisible to players. `SHORTCUTS` matches the runtime page bindings, subject to the click drift and undo findings. The controls lesson has the additional mismatch in finding 4.

### (h) Scenario 1

PASS for curriculum structure and copy scope. `tutorial/curriculum.js:19` still registers the five ordered Scenario 1 stages, with the two-rack starter and Money off. The final stage retains the Year 50 completion check. The Stage 2 inspector copy describes inspecting the numbered competitors and reading their panel values without specifying a view. Scenario tests passed for the stage structure and persistence tests. The Encyclopedia tests passed for related topics, in-lesson links, and guided availability. Tutorial progress still uses browser-local `ccf.multi.tutorial.v1`, separate from woodland and save APIs. `tutorial/lessons/01-reading-releasing.js:277` and the `SHORTCUTS` row at `store.js:169` both teach right-click anywhere on the map to toggle the selected tree’s Crop mark and pair it with Tab/Shift+Tab. The lesson promise exceeds the behavior for the two drift fixtures in (a).

### (i) Collateral test risk

The active fast suites listed above made no assumption of an immediate eligible skip. The active G2 non-browser multi-area smoke witness does, as detailed in finding 2. The legacy Phase 1 Time History browser driver has the same assumption at `tests/phase1-time-history-ui/drive-step2.mjs:613` and `:640`. The map-first browser driver's inspected call exercises the Work Plan refusal path, which still occurs before confirmation. The floating tutorial and tutorial Part 1 drivers reference or highlight the control without testing immediate eligible skip at those sites.

## Residual risk and verification limits

- No browser or application server was started for the review. Protected ports 33767, 43649 and 46593 had no listeners at the before and after checks. An existing dotnet application process on 43031 predated the review and was left alone.
- No native click feel, pointer scale effects, native button repeat, Esc/close ordering, WebGL rendering, or server-backed skip was verified. The active multi-area smoke consequence and legacy driver impact are from inspection. The waived CDP drivers, full 2D gate, gate selftest, Core.Tests, Phase1Save.Tests, and Unity were outside the requested verification.
- The four Management Graphics failures and the Scenario 2 picker failure remain present at both SHAs. The compact-frame C20 matrix check lacked captures. The dashboard publisher was outside this review's writable scope, and no dashboard synchronization was verified.
