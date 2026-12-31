# Independent review: Stand Map playtest UX, 31 December 2026

**Reviewed:** commit `619a1f812208788b2c53b6292798863b75a294ba` against base `d453fab8baee83cfb81706a3c5566f7a2bfd6ef4`. Reviewer: Claude Opus 5.6, no subagents, read-only.

**Result:** no blocking findings. All four items meet their requirements. The owner's 4 to 5 second stall was **not reproduced** by me or by the builder. The one measurable cause found has been fixed. Because these are visual changes, the owner still needs to look at them before a merge.

## Findings

Blocking: none.

Notes (not blocking). Paths are under `Tools/MultiRackSitkaP1Lab/`.

1. **During a running Scenario 1 lesson the new dialog never opens.** Start Scenario 1, queue orders, press Advance Year. The lesson's own message appears instead ("Unapproved draft marks won't be cut…"), and nothing is sent. The guard at `src/Ui/multi/commands.js:1507` is the same on base, and the message is in the fenced tutorial folder. The owner sees the three choices only with the lesson paused or finished, or in another scenario. Screenshot: `active-lesson-advance.png`.
2. **The time limit in the new 60-order test is too loose.** `tests/stand-map-playtest-ux-20261231/batch.mjs` allows 10 seconds, so a 5-second stall from some new cause would pass. It does catch the known cause (see Item 3). A limit near 3 seconds would be more useful.
3. **The receipt appears slightly later than before.** The median delay grew by about 30 to 130 ms at normal speed, because the finished stumps are now drawn in the first pass. The whole action finishes sooner, so this is a fair trade.
4. **The edited Scenario 2 driver was not run by the builder, and it looks out of date.** `tests/s2-playable-screen/drive-s2.mjs` waits for preset `working-mixed-forest-v1`, but the app opens `working-mixed-forest-v2`. No C# changed, so this was already so on base. I did not run that driver. I checked the new dialog in Scenario 2 with my own script.
5. **The `R1-65` report could say why the tree is skipped.** See Item 4.

## Item 1: Advance Year with pending work

I used real clicks and keys, and watched which commands were sent.

| Case | Result |
|---|---|
| 60 pending; approved only; 3 racks with Money on | Approve (when needed), execute, advance, once each. Year +1 |
| Seven mixed orders (fell, prune, clear, plant, shelter) | Counted as 7, all carried out |
| Orders plus one unsent draft | Draft explained separately, then cleared |
| Double click, on carry out and on discard | One year only |
| Enter held through 12 repeats | One year only |
| Escape | Nothing sent, plan unchanged |
| Return to Work Plan, also from the time menu | Work Plan tab open and focused |
| Another writer changes the plan while the dialog is open | Real server refusal at Approve. Stops, explains, year unchanged |
| Simulated refusal at Approve and at Execute (builder's test, rerun) | Stops, year unchanged |
| Reply lost after Approve; Execute never sent; reply lost after Execute; unreadable Execute reply | Page locks until Re-read. Year command not sent |
| Reply lost on the year step | Page locks. Not sent again |
| Not enough cash (mocked in the page) | "The year has not advanced", with the reason. Nothing sent |
| Plan restored from a save, Money on | The existing "Sell & Extract?" question still appears. "Review choices first" sends nothing |

No red button or "Cancel ALL" wording remains in the dialog. It neither scrolls nor clips at either size, including its longest text. With Money on it says that costs and income will be settled. It no longer lists each tree, but Return to Work Plan shows them.

## Item 2: F key

The order was Off, Crop, Habitat, Off at both sizes, with the lesson active and paused, in the tilted view. The switches, saved state and on-map label agreed after every step. That included mouse changes in the menu, G, Tab, seven rapid presses and the Regeneration lens. Extend refuses F with an explanation.

F did nothing in the tree search box, a text area, a select, an editable area, a slider, a tick box or an open dialog, or with Ctrl, Alt or Meta. The slider and tick box were test fields I added to the page. I tested F on the first lesson step only, not on the later step that asks for Habitat Candidates.

## Item 3: 60 orders

My own script ran on both versions, alternating, with none of my other jobs running, three runs per case. The desktop, a browser and a screen recorder were already open on the laptop. Values are medians in ms from the click on Execute. "Finished" is the end of the last long task or frame gap within five seconds, so it covers work after the server reply.

| Case (1920x1080) | Base: receipt | Base: finished | New: receipt | New: finished |
|---|---:|---:|---:|---:|
| Tilted, lesson paused | 390 | 831 | 448 | 459 |
| Overhead, lesson paused | 308 | 850 | 340 | 629 |
| Tilted, **lesson active at its Execute step** | 312 | 761 | 438 | 438 |
| Tilted, Execute pressed with no settling time | 307 | 1170 | 348 | 1127 |
| Tilted, lesson active, processor slowed 4 times | 937 | 2930 | 993 | 2577 |

- **Nothing reached 4 to 5 seconds.** The slowest run was 3055 ms, on base with the processor slowed. The slowest at normal speed was 1620 ms, on the new version, with no settling time.
- **Cause:** on base the stump models loaded only after Execute, so the whole stand was built twice. They now load while orders are being planned.
- **After the reply:** three short reads took about 5 to 30 ms each. No autosave request was seen, and lesson checks added no visible stall. What remains is one stand build of about 270 ms, or about 870 ms when slowed. Two other tree packs sometimes load in idle time and extend "finished", on both versions.
- **A possible explanation, not proven:** a busy or slower computer. The slowed runs grew to about 3 seconds.
- The active-lesson case used seeded lesson progress, with 50 orders in Rack 1 and 10 in Rack 2 so that the step completed.

**Would the test catch the cause returning?** Yes. It passed on the commit. It failed on the base program, with the early load removed, and with the full panel redraws restored.

**Regression checks:**
- With the stump file delayed five seconds, simple stumps showed at once and all 60 were replaced when it arrived, as on base. After a failed first load it recovered.
- With delayed plan figures, the panel said it was reading rather than showing old numbers.
- The receipt never appeared before the event, and it stayed when late figures arrived.

## Item 4: `R1-65`

The builder's report is correct. From a fresh stand:
- The stem is at x 8.543 m, z 20.709 m, and the crown radius is 1.811 m.
- The rule puts 20 m and above in the first half (`src/Ui/multi/tutorial/checks.js:547`), so the tree is clearly in the first half. Its crown reaches about 1.1 m over the line, which is why it looks as if it belongs to both.
- A direct click selects it at both sizes. The engine lists it as neither a Crop nor a Habitat candidate, so it gets no ring and no Tab stop.

It is a straight, dominant Class A tree, so its absence is surprising. The likely reason is the engine's spacing rule, which thins out bunched candidates: suggested trees `R1-57`, `R1-62` and `R1-72` stand 2.24, 2.49 and 3.18 m away. I inferred this from the rule and the distances and did not trace the engine's decision. Moving the half-way line would not change it.

## Other checks

- Fences: no changed file is in a fenced area, and no C# file changed. No host paths or personal names were added.
- UI Release build: 0 warnings, 0 errors (incremental). Module graph script completed.
- New tests: consent, choices, lenses, halves and batch all passed.
- Existing unit suites: 249 passed, 1 skipped. The 2.5D opening suite hit my time limit in that group, then passed alone with 47 assertions.
- Anchors: the source pins I spot-checked for anchors 1 to 6 and 8 match. I did not recompute any anchor output.

## Sign-off

Screenshots are in `~/ccf-scratch/rv-smux/shots/`.

| Item | 1920x1080 | 1280x720 |
|---|---|---|
| 1. Advance Year dialog | VERIFIED (with screenshot) `orders-and-draft-1080.png` | VERIFIED (with screenshot) `orders-and-draft-720.png`, `money-720.png` |
| 2. F key | VERIFIED (with screenshot) `f-active-crop-1080.png`, `f-active-habitat-1080.png` | VERIFIED (with screenshot) `f-paused-crop-720.png`, `f-active-habitat-720.png` |
| 3. 60 orders carried out | VERIFIED (with screenshot) `executed-1080.png`, `timing-new-late-tilted.png` | VERIFIED (with screenshot) `executed-720.png` (result only; timed at 1920x1080) |
| 4. `R1-65` | VERIFIED (with screenshot) `r1-65-1080.png` | VERIFIED (with screenshot) `r1-65-720.png` |

## Not tested

- The owner's own session, computer or visible desktop window; Windows; Unity.
- A real shortage of cash from the server (mocked only).
- Core.Tests, UnityBridge.Tests and the full 2D gate, which I did not repeat.
- The full map-first and Scenario 2 drivers.
- Salvage orders in the running app (covered by the count unit test only).

INTEGRATION DECISION: APPROVED
