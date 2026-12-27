# Scenario 1 · Woodland Map · Phase 4A independent review

27 December 2026. Reviewer: Claude Opus 5.6, medium, standard speed. Read-only for the product.

| Item | Value |
| --- | --- |
| Target | `feat/multi-2d-s1-unified-and-fixes-20261227` at `4a99d4a875cd4133941de73152d7f36b315bb4bb` |
| Base | `integration/2d-sim` at `6e384710b52ad6c2fbfb4bd8a9439b51290304a3` |
| Context | `3049c4cbc3661005c29057d7b54c136ed4a8d854` |
| Brief | [UNIFIED-SCRIPT-AND-PICK.md](UNIFIED-SCRIPT-AND-PICK.md) |

## Result

Two problems need a bounded repair before integration. In the lesson, time controls and one marking control can refuse without showing the player anything, including while **Advance Year** is highlighted as the next action. After a normal save and load, Then vs. Now loses every earlier reading. The four stages, walk bridge, migration, keyboard safety and both chosen layouts otherwise held up.

## Findings to repair

### F1 · Blocking · Refused actions show nothing on screen

**Repro A, highlighted control.** 1280 × 720 or 1920 × 1080. Finish the first thinning and reach “Let the woodland grow to Year 4” (Stage 1, step 14). Select any Rack 2 tree, choose Fell this tree, then Approve in Work Plan. The draft warning goes away on approval. Advance Year is highlighted. Click it.

**Repro B, any earlier card.** Begin Scenario 1. On the first card, click Advance Year. Separately, open More time choices and click Skip to Review.

**Repro C, follow-up limit.** In Stage 2, keep one new suggested Crop Tree. Select another suggestion and choose Mark as Crop.

- **Expected.** The player sees why nothing happened and what to do. For A, execute or cancel the approved work.
- **Actual.** No year change, dialog, alert or other new visible text in A, B or C. The probe compared all visible page text before and after each click. In B, Skip to Review also closes its menu. The reason is written only to `#announce`, which is a screen-reader-only region. Advance Year stays enabled with no explanation.
- **Impact.** The guide tells the player to press a button that appears broken. In A, the card gives no hint that approved work is the cause. The base opened a consent dialog for A and allowed B, so this is new. Blocking time and the second Crop Tree is right. Only the missing visible feedback is wrong.
- **Where.** `tutorial/runner.js`: `hooks.allowLessonTime` and `hooks.allowFollowUpCrop`. Callers: `commands.js` `sendAdvance` and `onAdvance`, `panels/time-history.js` `openSkipDialog` and `confirmSkip`, `main.js` Crop marking. The `advance1` warning uses `hasDraftWork`, which excludes approved work.
- **Test gap.** `pendingWarning` in `drive-reshuffle.mjs` asserts that the dialog is absent and the year unchanged. The `fewer` route asserts only the Crop Tree count. Both pass with a silent refusal.

### F2 · Blocking · Save and load removes the Then vs. Now evidence

**Repro.** Complete Stage 1 and reach Year 4. Select R1-99. The panel reads Diameter 26.20 → 28.09 cm and Crown radius 2.036 → 2.099 m. Save the woodland, load that same save and continue Stage 2. Select each marked Crop Tree, then open History.

- **Expected.** The same saved woodland keeps its recorded comparison. A different woodland never borrows it.
- **Actual.** All four marked Crop Trees say “No earlier reading for this tree”. History says “This comparison belongs to another woodland, so no numbers are shown.” That is untrue here. All four readings are still in browser progress.
- **Impact.** Anyone who saves after Year 0 and returns later cannot do the central comparison of Stage 2, although its card still asks for it. Continue works, so the player is not stuck. Woodland and progress are safe. This breaks the Then vs. Now requirement for interrupted and saved play, and is a regression: the base matched the experiment and manifest, then showed the figures with a caution.
- **Where.** `earlierReading` and `renderThenNowInto` in `tutorial/runner.js` require an identical `sessionId`. The engine issues a new random one on every load (`MultiAreaContinuation.cs`, `NewSessionId`).
- **Boundary for the repair.** No Core change is needed or permitted. Keep refusing unrelated woodlands. The current unit test treats every new session as unrelated, so it cannot reveal this. Test an actual save and load, plus a different woodland.

## Lower-severity finding

### F3 · Minor, currently masked · Replay can drop an earned builder unlock when its flag is missing

**Repro.** Use the observed `old-scenario-complete.json` progress without `ccf.multi.demo1.builder-unlock.v1`. Open the Starting Menu, which correctly offers Replay. Start the replay.

- **Expected.** Old completion preserves earned access without depending on the separate flag.
- **Actual.** The flag is absent at the menu and still absent after Replay clears the completion records. No proof of the earned access remains.
- **Impact.** None today: `DEMO1_BUILDER_TESTING_UNLOCK` is true, so the builder stays open. With that switch off, the player would have to finish again. Players normally have the flag. This does not block by itself, but the brief names the case and it fits the same repair: record the unlock before clearing completion.
- **Where.** `tutorialAfterRender` in `tutorial/runner.js` now returns early for any Scenario 1 stage until a woodland is chosen, before `recordScenarioOneUnlock`. The base returned early only for Stage 4, so from its source an active completed Stage 5 would still have stored the flag. The testing switch is unchanged from the base.

## Optional polish

- **P1.** An expired or cancelled lesson walk joins two sentences without a full stop: “…in your draft Work Plan Try Walk This Rack in 3D again…”.

## Requirement check

| Area | Result | Basis |
| --- | --- | --- |
| Allowlist, Core, Assets, Packages, ProjectSettings, `.p0ref` | Pass | 40 files, none outside the four paths. `git diff --check` clean |
| Four stages, script, inline Show me how, collapsible Why, 5–7 m and 10–12 m guidance | Pass | Source, live map route through Stage 2 step 2, implementer’s full routes |
| Removed exercises: duplicated check, pins, stale quotas, second welcome | Pass | Source and live route |
| Stage 1 walks, halves, Rack 2 habitat, Extend, optional pruning, Approve, Execute | Pass | Source, live map route with a manual Rack 2 choice, implementer’s routes |
| Stage 2 decisions, one optional gap Crop Tree | Pass except F1 and F2 | The second tree is refused correctly but silently |
| Stages 3 and 4, no-work decisions, closing visit | Pass | Source and implementer’s evidence. Not replayed by me |
| Objective IDs, permissions, launcher flags | Pass | Source, unit tests, implementer’s real bridge routes. I registered `s1-pocket` and a free walk live |
| Cancelled, failed, expired and free walks never complete a visit | Pass | My live bridge probe |
| Reload during a walk, marks kept, exact camera restored | Pass | My live bridge probe |
| Older progress, old Stage 4 alone, Replay | Pass except F3 | All ten observed records in the migration check, five in the real menu |
| Tree panel and pending orders, both sizes | Pass | Screenshots inspected. Five rivals, actions and comparison visible together; one line per order across racks |
| Tab, Shift+Tab, 1–5, Spacebar, no blind felling | Pass | Source, unit tests and implementer’s real-key checks |
| Calm Advance Year, committed marks above suggestions, one visual tier | Pass | Source and screenshots |
| Forestry math in the engine only | Pass | The browser compares and displays engine values |
| R1-4 (16.1 cm) and R1-11 (24.3 cm) explanation | Pass | Documented with the original report’s missing tree IDs stated. Implementer’s live flags match |

Progress from an unfinished course with no saved woodland opens as Start. That follows the existing rule against offering Continue without a woodland and is not a finding.

## What I ran

All on the exact target, using its existing Release UI build, fresh disposable servers and temporary data.

- Seven JavaScript test files: 71 passed, 0 failed. Ten legacy checkpoints passed. Module graph passed with 55 modules.
- `probe.mjs`, map-only, at 1280 × 720 and 1920 × 1080: Stage 1, Year 4, save, load and Stage 2. Both reproduced F1 and F2. No console or page errors.
- `live.mjs`, 1280 × 720, real bridge with a stand-in desktop: cancel, launcher exception, retry, reload during a walk, exact camera and free Rack 2 walk. Final run passed. Two earlier runs failed because my script held the walk open until its lease expired. The product kept the marks and offered a retry in that case.
- `old.mjs` and `replay.mjs`, 1280 × 720: older progress in the real Starting Menu, and F3.
- Checksums for all 140 recorded entries of the supplied evidence matched.

Evidence is in Files CCF under `Verification/s1-unified-20261227/review-2d`, with scripts, logs, screenshots and `SHA256SUMS`. Start with `1280-probe-02-advance-with-approved-work.png` and `1280-probe-05-comparison-after-load.png`.

## What I relied on

I did not rebuild or rerun the full suites. I relied on the recorded Release builds with 0 warnings and errors, 136 JavaScript passes, 555 browser assertions, the launcher continuity runs and 123 screenshots, of which I inspected five.

## Limits

- No native Unity player ran. On-foot visuals, input and the four new objectives in 3D remain for integration.
- I did not replay Stages 3 and 4, or the four new objectives, myself.
- The base comparisons for F1, F2 and F3 come from its source. I did not run the base.

INTEGRATION DECISION: NEEDS CHANGES
