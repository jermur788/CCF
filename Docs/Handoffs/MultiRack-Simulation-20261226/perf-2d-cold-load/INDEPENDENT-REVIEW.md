# Independent camera delta review, 2026-12-27

Reviewed `ca5f9be50843d2ebbaea7e4b45395ca811276cd2..193957598daf66fb1089ee0066462fd3cbee6b52`. The tested code is `197e356323a59f465fe162780ff505a3b55e05bb`. The tip adds only the build handoff. Review merge `703e1097914151df44ca37de184fd7141c9bde52` differs from the tip only in this report and the ledger. All five delta paths are in scope. Core is unchanged.

## Earlier blockers

- **Scenario 2 framing closed.** At `adapter.js:3012–3019,3348–3357` the final opening render rebuilds the latest stand before consuming the camera request. At 1280×720 and 1920×1080 in Chromium, hold the Sitka forms and deliver Scenario 2's stand reply in pause two with `new-woodland-camera-browser.mjs`. The uncovered view, Reset View and a fresh Scenario 2 opening agreed on 123.8 m centred at [30, 3.47, −40], including identical zoom and position.
- **Ready Sitka forms and missed-draw test coverage remain closed.** The previous review verified Light Guide during a held stand-in read and mutations of draw, rack and model readiness. This delta retains those guards. I repeated the opening suite, not the earlier image matrix.
- The accepted WebGL2 fallback download cost remains outside this repair.

## Findings

No blocking findings. Paths below are relative to the lab, with `adapter.js` under `src/Ui/multi/map/view25d/`.

- **Note — scope of the draw count.** The handoff at `BUILD-HANDOFF.md:112–113` holds for the opening cases measured. On both revisions, the recording renderer saw identical pack order, three shader requests and one draw before reveal for ordinary Sitka, a changed size with a fit in pause two, two successive replacements with fits in that pause and failed display forms with a stand-in. The last of two replacements now wins at 123.8 m versus 97.759 m previously. After opening, `adapter.js:1143–1153,3118,3412` also removes a duplicate draw. Open just MA-A with both rack IDs known, request MA-B with redraw disabled, then render both racks with MA-B active. The old adapter submitted two identical draws and the repair submitted one, both at 56.379 m centred on [60, −10]. No lost frame or loading change. The “screenshot hook only” comment at line 478 is stale.
- **Note — existing controls test failure.** Run `node tests/view25d-slice/test-camera-controls.mjs` on either adapter. The wheel event at line 248 reaches `adapter.js:1505`, but the mock document at lines 182–183 lacks `elementFromPoint`. Both runs stop with the same TypeError. Adding only a null-returning stub in scratch let all 48 assertions pass. This file falls outside the handoff's `*.test.mjs` count. The stub does not verify hover picking.

## Independent checks

- Release builds of the solution and the UI project each passed with zero warnings and errors. The supplied reference DLL retained its pinned SHA-256. Module graph passed for 55 modules.
- Node passed all 37 opening assertions, 93 in-stand inspection assertions, 46 Inspect Stand clarity checks and 21 Wave 2 inspection checks. These exercised rack and zoom order, reset, pan, rebuilds, close and remount during preparation, inspection camera ownership and restoration. In a separate recording-renderer probe, focus MA-B, zoom, pan, resize from 800×600 to 1380×720, change the structural revision and retry failed Sitka forms. Both versions kept the same target, position, height and 1.25 zoom.
- Both browser sizes passed under a 180-second limit per run. Extra 1920×1080 scratch runs delivered the reply in pause one or released it at pause two without extending the timer. Both matched normal opening and kept the zoomed, east-panned camera through a 1440×900 resize. In the unextended case the scenario promise was still pending at timer resumption, so only the controlled run proves the exact ordering.
- Regression sensitivity confirmed by replacing only the adapter with the previous revision in scratch. The new Node test failed on the loaded-model case at 56.379 m instead of 123.8 m. The rebuilt scratch UI failed the 1920×1080 browser check at 69.4 m centred at [20, 0, −20]. Reset and fresh opening both gave 123.8 m.

I did not repeat all 57 Node files, the full browser suite, a real year advance through the menus, Windows, Edge or Unity. Year changes here used renderer frames. I did not measure race frequency or rerun cold timing because opening scheduling was unchanged.

INTEGRATION DECISION: APPROVED
