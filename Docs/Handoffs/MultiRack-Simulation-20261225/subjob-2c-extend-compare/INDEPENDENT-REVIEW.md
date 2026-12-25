# Sub-Job 2C independent review

Reviewed `63c9981ad0ae0d1900fc5a606edd8a04a53db166` against `7dfd1cb8a09c736432d94473a9557249ea02a5af`. Only the handoff and six screenshots followed the tested code at `091dd31b926f43567090f513f4d46da15f512c4c`.

## Blocking finding 1 — Inspect still gives no visible explanation for an unticked Rack 2

Reproduced in Chromium at 1280×720 with the guided driver's older-progress setup.

1. In Scenario 1 mark R1-99 as Crop and R1-122 as Habitat. Stage R1-93 for release. Resume at `rack2-thinning` with no Rack 2 Habitat Tree.
2. Open Extend with Rack 1 as the source. Before inspecting, untick Rack 2.
3. Choose the still enabled **Inspect R2-13**. The map zooms into the canopy but there is no details card or labelled pin. The panel still says “No target selected.” There is no console or HTTP error.
4. Tick Rack 2 again. The pin now appears and Apply is already enabled. The tutorial skips the inspection prompt even though the click showed neither the pin nor the details.

This repeats the reported stuck experience on a reachable path. In `panels/work-plan.js`, `extendTargetNode` renders Inspect for every eligible target (line 778), while `extendInspection` looks only in included highlights (lines 504–515). The click sets `forkSeen` unconditionally for R2-13 (lines 639–646), and the next preview inherits it (line 622).

Show Inspect only for included targets, or let it display the actual suggestion independently of inclusion. Credit the visit only when inspection is shown. Add a browser check that starts with no previous inspection and clicks or checks the action **while unticked**. The current unit and changes tests tick the rack again before clicking. A single genuine visit surviving a refresh of the same tree is reasonable.

## Other requirements

- **Extend, partial.** Included Rack 2 shows details and a named pin in angled, Overhead, orbited and single-rack views. With a loaded empty source the panel explains what to do without a refused request. Five rapid Inspect clicks produced one visible inspection. Switching tabs cleared it. After Apply the pin and card were gone. Pressing Z left two pending orders, so I did not establish a batch undo. The acceptance command is unchanged.
- **Work Plan, pass.** The base already kept Quick-Mark behind its own action. Basal area before and after describes the player's orders. Compare starts hidden, shows the engine proposal as one option alongside existing marks, and hides the rings again. Mouse and keyboard worked. Nine rapid toggles left the entire server view identical. The table tracked approval, editing and execution, dropping the executed order from “to fell” while retaining the current-year source. Advancing to Year 1 closed the comparison.
- **Scope and presentation, pass.** All changes are within the allowed paths. The HTML adds only the comparison section. Badges, headers and other controls remain. No new inline style attributes, personal identifiers, machine paths or simulation calculations found in the changes. The UI uses racks. All four feature commits have the required trailer.
- **Engine agreement.** Only Fell exists in WorkAction. Pruning, clearing, planting and salvage use separate collections. The engine requires a current-year harvest death with the harvest mechanism. The UI also accepts current-year execution records and checks the death cause without the mechanism. The normal execution writer sets both. I found no valid loaded case where windblow, a prior year or a non-felling order qualified. An unloaded rack without visible orders or events remains unknown and Extend may ask the engine.
- **Regression checks.** Pacing still checks the tutorial advice and Apply state and now requires zero errors. Wave 4 removes the target rack's detailed data to force a real server refusal and retains the late-response, retry and request-count assertions.

## Non-blocking notes

- The draft-review wording could send a beginner to Compare even though the card only requires opening Work Plan. It does not prevent progress.
- When the first source with felling is Rack 3, Compare says to open Extend, which starts on Rack 1. The empty-source advice points back to Rack 3. Naming the source selection in Compare would save a step.
- A hidden inspection can reappear when a rack is ticked again because the panel keeps the inspected ID. Cover the intended behaviour explicitly when fixing finding 1.

## Independent checks

Release UI rebuild with SDK 8.0.133 succeeded with 0 warnings and 0 errors. The isolated base build also succeeded. The reference DLL SHA-256 matched the supplied digest. Module graph passed with 55 reachable modules, no cycles and one module script. Node 22 passed 13/13 Extend and Compare tests and 27/27 pacing tests.

| Chromium route | 1280×720 | 1920×1080 |
| --- | --- | --- |
| Base fault | 2 passed, 5 failed | 2 passed, 5 failed |
| Feature fault | 7/7 | 7/7 |
| Guided | 20/20 | 20/20 |
| Free | 32/32 | 32/32 |
| Pacing panel | 38/38 | 38/38 |
| Pacing nothing | 49/49 | 49/49 |
| Wave 4 follow-up | 10/10 | 10/10 |

The base failed on missing inspection feedback, missing pin, missing empty-source advice, the refused request and its errors. Wave 4 counted three deliberate refusals per size. Counts above are completed runs after moving screenshot output off a quota-limited temporary volume and selecting the Playwright 1.66.1 ES module entry for Wave 4.

Additional 1280×720 runs passed 12/12 for five racks and 17/17 for changes. These covered no marks, an unloaded target, changing racks, editing, reload and save/load. Changes deliberately provoked one competition 409. No unexpected page, console or HTTP errors occurred on completed feature runs. The separate unticked-rack probe above failed visually despite clean error logs.

I simulated older lesson progress and loaded a current save. I did not use an authentic older-release save, create a windblow or prune-only woodland, compare save files byte for byte, or run the other unit and browser suites, Core.Tests, Phase1Save.Tests, selftest.sh, the full 2D gate, Unity or the desktop launcher.

INTEGRATION DECISION: NEEDS CHANGES
