# Stand Map overlays and Stage 1 marking

Ported to `feat/multi-2d-overlays-stage1-gate-port-20270101` on `1a52ffbe87f453e874cfee1b78fc167bbabaac1f`. Only the 13 approved commits in `722b4b6d8..25982b668` were picked. The Stand Map retains Select Tree and the left-hand Tools box. The Inspect Cell bottom bar, Survey pin, extra Skip choices, walk planting and tutorial wording changes are excluded. Port evidence goes in `~/ccf-scratch/overlays-port-20270101-evidence/`.

Both reports originally reproduced on `722b4b6d8` and a disposable export of `1a52ffbe8`.

## What the player saw

- At the desktop Step 10 walk prompt, the closed half reduced 19 eligible Crop Trees to zero. Habitat had two live dashed rings. Overlays covered both centres at both sizes. F alone displayed both Habitat rings. Extend also suppressed an enabled layer. The renderer already keyed redraws on both lists.
- After the five opening marks, five Undo presses left the finish button available with no marks. Loading an empty starter save retained Step 10. Pausing, skipping to Year 4 and choosing Stage 2 bypassed the exercise. Executing unrelated removals in both racks jumped to Step 15.
- Continue and tutorial control shortcuts only complete reading cards. The only latched check is the quote. The half count has no automatic completion consumer in this revision.

## Changes

The Stand Map frame uses the active rack’s unmarked living suggestions if a guided half has none. Tab, the half count and the first selection retain the guided list. The Habitat example remains restricted to its lesson when eligible. Overlays closes if it leaves no clear suggestion. Extend keeps the visible layer. Re-enabling a switch retries a refused read. F and G cycle off → Crop → Habitat → off.

The runner checks the existing opening tasks against the current starter before showing a later card, accepting half completion, advancing over a cut or offering another stage. It temporarily shows the earliest missing task and keeps the original bookmark. The opening requires three Rack 1 Crop Trees, one linked rival and one Habitat Tree. There is no new per-half quota. Approved work, executed releases and earlier thinning history count. No save schema, engine, card copy or visual assets changed.

## Independent review repair

On `6f8a55792`, testing the centre missed labels that ignore pointer events. At 1280×720, the best clear Habitat outline in Builder and Step 2 measured 22% with Overlays open. At Step 4 the single R1-122 example measured 36% via either route. On an explicit toggle the renderer now checks 24 points on each projected outline. It leaves the camera alone, closes Overlays if needed and moves the status labels and alerts below a covered suggestion if necessary. A Year 8 reload followed by Stage 4 also exercised a covering mortality alert.

The previous gate treated a change of session as proof of earlier work. With a paused lesson it lost the rival pairing after execution. At Year 4 three retained Crop Trees and a Habitat Tree now count with an executed Rack 1 cut, before and after reload. Pending and approved orders still need a real link. An unresolved link read keeps the previous card until the ranking arrives. The driver deliberately fails the first read and checks recovery.

Executed orders lack the original rival rankings. A Rack 1 removal can therefore count even when the exact rival cannot be proven. A single cut followed by elapsed time or Load never excuses missing retained trees. Once the opening checks, first thinning and Year 4 are satisfied, starting a later stage directly records the same Stage 1 completion as resuming it. Completed lessons stay complete. For older continuations with both racks thinned and removals before and from Year 4 onward, the gate accepts that later management may have replaced the original trees. This can admit unrelated cuts in both periods.

## Second review repair

With Habitat already enabled on `21d062ae8`, only 36% of the Step 4 example and 18% of the last Builder suggestion remained clear at 1280×720. The check ran only on a switch press. The final change checks the drawn candidates after the frame and layout settle. It combines changes to ring positions, camera, rack, session, labels, alerts and panels into one layout check. The cache uses the labels’ original positions so moving them cannot trigger another check. Camera movement remains under player control.

Load keeps the current switch and fetches fresh suggestions for the restored woodland. The switch is a page display choice. It is not written to the save. Starting a new session or refreshing the page still uses the normal defaults. The Stage 1 gate is unchanged in this round. The two-period thinning allowance described above remains an owner decision.

The `b3-repro` and `b3-final` folders contain the before and after runs. The driver leaves each switch on through changes to marks, Undo, rack changes, resizing, inspector collapse, camera focus, loading, execution and year advance. It checks label bounds, restoration, idle frames and a redraw with Overlays open.

## Evidence and limits

The external folder `overlays-and-gate-20270101-evidence` holds the original evidence, `repair-before`, `repair-final` and `verification.log`. Comparison PNGs identify each revision. At 1280×720 and 1920×1080 the driver checks mounted mesh counts, eligible IDs and 72 independent outline samples against canvas hits and rectangles of pointer-transparent chrome. At least one ring must be 75% clear. It tests Stage 1 Steps 2, 4 and 10, Stages 2–4 and the Builder replica. Marking R1-75, R1-96 and R1-122 in Builder Rack 1 exhausted Habitat suggestions and correctly left no rings.

The original review reported three pre-existing startup failures (floating tutorial, playtest controls and map-first lenses) on its own branch. The walk test uses a simulated desktop receiver with the real local bridge. No Unity, native desktop session, physical display, historic binary saves or exhaustive playthrough of every card was tested. Manual panning outside the rack remains under player control.
