# Independent review of the opening and Scenario 1 walks

Reviewed `de0624165fdea163ec5441743b4c4be0428b856d` against `f2af1bbd35e5f8df67735ce09fc8e984abb7e65a`. The code is `37cf9035d9b0f7ec7f3b36d9c2d05e55bbca11d1`. Only the build handoff changed after that commit.

## Blocking finding B1 — closing the dialog can drop a successful Scenario 1 start

1. Open a custom woodland, mark a tree and leave the change unsaved. Open the Starting Menu, choose Start Guided Tutorial or Replay Scenario 1 and click Begin Scenario 1.
2. Click **Discard and start new woodland**. Immediately press Escape while the request is in flight. The outer Cancel button also reproduces this. For repeatability, hold the successful response from `api/multi/woodland/new` for 1.6 seconds and close the dialog before releasing it.
3. The server replaces the woodland as confirmed. The new Tutorial woodland appears in free play without Step 1. No intro walk is registered or posted. On Replay the previous completed stages remain. In a standalone browser the same race loses Step 1.

I reproduced this at 1280×720 on Start and Replay with no injected delay, then with a held response, including a real HTTP 200 on standalone Start. Leaving the dialog alone until the reply produced Step 1 and exactly one intro walk with the mock host. On the base, Escape while the request was busy still led to Step 1. The base has no intro walk.

`main.js:4032–4036` now calls `cancelPendingReplay` on every close. That clears both records in `tutorial/runner.js:1419` before the new session renders. A normal successful close works because the two-rack response is applied synchronously before the queued close event. A player can close the dialog earlier while the confirmed request is outstanding.

Keep the confirmed operation alive until its result is known. Prevent Escape and the outer Cancel button from dismissing it during submission, or distinguish the request in flight from an unanswered question. Preserve cancellation before submission and after failure. Add a test holding a successful response across both ways of closing, then verify the new session, Step 1, exactly one intro message with the host and silent entry without it. Evidence includes `fast.log`, `retest.log`, the standalone case in `more.log` and `cases.jpg`.

## Notes

- **N1 — existing early-start behaviour.** With unsaved custom work, reload, hold the first woodland read, press Begin, release the read and decline discard with Cancel or Escape. The work survives and no walk starts, but the page persists a guided lesson and shows Step 1 on the custom woodland. I reproduced this on the base too. The start decision in `tutorial/runner.js:1494–1503` runs before unsaved status is known. Waiting for the first read before committing the lesson would preserve free play.
- **N2 — retry wording in the handoff.** Drop the first create after confirming discard on Replay. While the same dialog remains open, click Start woodland and confirm again. The successful retry starts the lesson and one intro walk. In contrast, the step-card retry after a failed quiet create starts the lesson with no walk. The handoff describes only the latter outcome as applying to retries. Closing before discard and later loading even a saved tutorial woodland produced no stale walk.
- **N3 — compatibility.** The handoff gives the exact five fields and correctly flags both the outdated tests and the launcher's three-property check in `Core/RackWalk.cs`. That launcher ignores both messages. With a silent host, Unlock & Cancel Walk returned to usable Step 1. The launcher change remains separate.

## Verification

| Check | Result |
|---|---|
| Release UI build with SDK 8.0.133 | 0 warnings, 0 errors |
| Module graph | 48 reachable modules, no cycles, one module script |
| Builder driver, both sizes | 14/14 scenarios, 471/471 checks, comprising 231 at 1920×1080 and 240 at 1280×720 |
| Independent Chromium checks | 22 scenarios, 170 passed assertions and 14 failed assertions. Eleven failures reproduce B1 and three reproduce N1 |
| Scratch negative controls | 5/5 detected with nonzero exits for flat title, count of three, wrong observeOnly on intro, wrong observeOnly on rack and removal of the first-read Replay guard |
| Scope and hygiene | Seven changed files, all allowed. Whitespace, personal-name, host-path and rack wording checks clear. Ports 33767, 43649 and 46593 free |
| Copied reference DLL SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

I used isolated real servers, headless Chromium, clicks and keyboard input, with and without a mock WebView. I inspected screenshots of the title, both counted pages, briefing and Step 1 at each size. Each word starts farther right. The bar aligns under FORESTER, clear of Continue. Focus, Escape, Back, Learn, direct Continue, double click, delayed first read, replay on an existing starter, missing paintings and fonts, reload during a walk and real lease expiry were exercised. New Woodland and Load closed back to their menu controls. A custom Rack 2 walk sent index 1 and returned a pending fell mark to the draft. Zero marks gave the short return message. No unexpected console, page, 404 or CSP errors occurred in the counted runs.

Independent counts use `verified.log` (68/0), `expiry.log` (3/0), `retest-custom.log` (24/0), `after.log` (6/0), `retest.log` (27/5), `fast.log` (36/8) and the standalone case of `more.log` (6/1), in pass/fail order. Superseded probes sampled a retry too soon or sent a setup mark before the new custom session rendered, causing stale-request 409s. I reran those cases after waiting for the enabled step control or the new session. Deliberate network faults, negative controls and base comparisons are separate from ordinary browser errors.

I did not run the real desktop launcher, WebView2, Unity, Core.Tests, Phase1Save.Tests, selftest, the full 2D gate, the unit suite or legacy opening drivers. The unit counts and list of outdated drivers are the builder's evidence. This review covers the local 2D candidate only.

The first round returned NEEDS CHANGES for B1.

## Repair re-check

I checked `adebfa9a3f9a72effe6fbae3baa545530c0474f5` (code `1b904706b595d1fcf3bc1788e6b7431d1941ca28`) against the previous candidate. The detached review merge differs from the repaired candidate only by this report.

**B1 fixed.** At 1280×720, all 16 combinations of Start or Replay, Escape or outer Cancel, mock host or standalone, and normal timing or a held HTTP 200 passed. The browser recorded the dialog closing while the create was busy in every case. Step 1 opened on the replacement woodland. The host received exactly one observe-only Rack 1 intro message. Standalone made no walk request and showed no walk banner. Replay cleared all five stages’ prior completion records.

| Check | Result |
|---|---|
| Release UI build with SDK 8.0.133 | 0 warnings, 0 errors |
| Module graph | 48 reachable modules, no cycles, one module script |
| Builder driver | 34/34 scenarios, 867/867 checks. 429 at 1920×1080 and 438 at 1280×720, including real lease expiry |
| Independent Chromium checks | 25/25 scenarios, 270/270 assertions across `matrix.log` (176), `extras.log` (68) and `recovery.log` (26) |
| Scratch copy with only `main.js` and `tutorial/runner.js` restored from `de062416` | All eight B1 cases exited nonzero on missing Step 1. Repeated Begin also failed the request-count check. The separate closed-then-failed case passed all 53 checks as expected. |

Cancelling before submission preserved the unsaved mark. Closing after a failure allowed a fresh Begin. Retrying in the same open dialog produced one intro walk. After closing in flight and losing the connection, creating another woodland or loading a custom or Scenario 1 save triggered no late lesson or walk. A lost reply after the server had committed also caused no walk on reload. Repeated Begin, New Woodland, reopening the dialog and trying to load a save could not start a competing replacement. Ordinary creates with and without unsaved work passed in both dialogs. Demo 1 routes the menu to Woodland Builder, so I opened the full New Woodland dialog through its exported function and used its normal controls.

**Nonblocking limitation.** The existing create request has no application timeout. With the request held for 65 seconds the page remained busy and Begin ignored a second submission. A connection reset released the wait and a fresh Begin worked. Reloading during a separate stalled request also recovered. I saw no case where the new sent flag blocked Begin after the request settled.

Normal Start, Replay and Continue passed. There were zero unexpected console, page, 404 or CSP errors. The counts exclude injected network faults as errors and exclude a launch attempted before the Release DLL existed. That launch stopped before the browser opened. I ran the full driver once with the Release DLL selected explicitly.

All eight changed files since the base were within scope. Whitespace, personal-name and host-path scans passed. The copied reference DLL matched the SHA-256 recorded above. Ports 33767, 43649 and 46593 were free after testing.

No new blocker found. This decision covers the local 2D repair only. I did not run the real launcher, WebView2, Unity, Core.Tests, Phase1Save.Tests, selftest, the full 2D gate, the unit suite or legacy three-page drivers. The launcher compatibility issue remains separate.

INTEGRATION DECISION: APPROVE
