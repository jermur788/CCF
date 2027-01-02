# Task 2 · Stand Map keys and Plant

Base `562881c50`. Escape opens Menu after the existing dismissal sequence and restores focus on return. Held presses, consumed keys, dialogs, loading and text entry do not trigger the shortcut. Overlays names F for candidate overlays (Crop, Habitat, off). Plant keeps a cream and gold Survey pin through pressing and dragging. The SVG point and CSS hotspot are both (16, 27). No picking, engine, save or tutorial copy changes.

The new headless browser test failed at opening Menu on the base. It passed at 1280×720 and 1920×1080 with zero console or page errors, including the tutorial, read-only survey, tools, native cancel, F cycle, real planting refusal and executed sapling position. It uses a desktop message sink for the walk dialog and cancels through the UI. No Unity walk. Stand Inspection is disabled in this build. The existing Inspect Cell test now expects the pin only for Plant.

Base exceptions are the encyclopedia discovery list expecting the Crop step and the older intro order driver waiting for the retired camera step. Neither assertion was changed. Logs and Menu, Overlays, Plant and labelled cursor renderings are in the shift evidence folder under `task2/`. Hold for cross-family and owner visual review. No merge.
