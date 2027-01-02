# Task 2 — walk guidance, tablet and prompted return

Local branch `feat/unity-3d-walk-ui-tablet-return-20270102` from `8f6d7c7039b81c9d4a709701405d33ec5a6a9df7`. Code `49da34d5931c3f52d45d96c5ed5baeb1736405c8`. Awaiting review and publication.
In Rack 1, use F twice from Off for Habitat Lens, H for the white can, then left-click an unmarked living trunk within 4 m. H again stows the can.
Tab fits the available map at 1×. The player arrow has a 17-unit minimum radius. Zoom and pan persist for the same map in a walk. A fresh walk or changed bounds reset the view.
The previous player settled at 1.120× in all three stages and cropped the adjacent rack. Its active rack and player were visible. A feet-only close-up was unconfirmed.
Pause keeps Resume focused. The static gold arrow button appears when the visible objective instruction, copy or footer names `RackCoach.ReturnLabel`.
For planting, include `RackCoach.ReturnHow` when ready and keep the return instruction out of all three places until then.
Only activating that highlighted button sets `CCF.RackWalk.PromptedReturnUsed` on this device. No simulation, woodland save, scene, package or input changes.

## Wording changes

Common lead-ins are shown once. Unchanged surrounding words are omitted. When holding the requested can, the lead-in is “Your can is ready. Left-click”.

| Before | After |
|---|---|
| Press C and left-click | Press C for the blue can. Left-click |
| Press H and left-click | Press H for the white can. Left-click |
| Press X and left-click | Press X for the orange can. Left-click |
| C and left-click keep a new one. | Press C for the blue can. Left-click to keep a new one. |
| Use H and left-click to keep it. | Press H for the white can. Left-click to keep it. |
| Use C and left-click to keep it. | Press C for the blue can. Left-click to keep it. |
| Use C or H and click to change a mark. | Choose blue (C) or white (H). Left-click to change a mark. |
| You can keep one new suggestion with C and a click. | Left-click with the blue can to keep one new suggestion. |
| Press H and left-click. | Press H for the white can. Left-click to spray. |
| Press F for green rings in Habitat Lens. | Cycle lenses with F. Habitat Lens shows green rings. |
| X + left-click to mark 1–2 rivals. | Press X for the orange can. Left-click to mark 1–2 rivals. |
| C + left-click to mark well-spaced Crop Trees across the half. | Press C for the blue can. Left-click to mark well-spaced Crop Trees across the half. |
| H + left-click to protect a Habitat Tree in the dashed half. | Press H for the white can. Left-click an unmarked trunk in the dashed half to protect a Habitat Tree. |
| To change it to Habitat, press H and click within 4 m. | For Habitat, choose white (H). Left-click within 4 m. |
| Return to Stand Map | →  Return to Stand Map (first prompted use only) |

## Verification

Unity 6000.6.0f1 compiled with 0 errors and the same 272 normalized warnings. Affected EditMode 672/672, full EditMode 1,235/1,235 and full PlayMode 21/21 passed.
An initial PlayMode reflection call lacked the held-can argument. Fixed it and repeated the gates. Added a two-rack PlayMode test for zoom after layout and reopening.
Linux x64 player `~/ccf-scratch/shift-3d-20270102/build/CCF-S1-20270102-L02-49da34d-Linux-x64/`.
Folder SHA-256 `bb66cee51297b6d7e97c3a0d467f0ba3983ca2cdc675f1311f218a442fcaf965`. The L01 player is preserved.
Evidence in `~/ccf-scratch/shift-3d-20270102-evidence/task2/`. Baseline `before-720-{half,first,follow,gap}/` has card, tablet and pause PNGs.
For both 720 and 1080, open `after-{height}-half/` for second-half, checklist, white-can and pause-no-prompt PNGs.
In `after-{height}-{first,follow,gap}/`, stage1/2/3-first-open show both racks and the player at 1×. First also has zoom, reopened (same centre at 1.25×) and sprayed.
Follow shows pause-before-use. Gap shows pause-first-prompt, pause-repeated and keyboard-focus. Used shows pause-after-use.
Real X11 input and the combined server confirmed H alone made no mark and left-click protected R1-68. No clipping or overlap observed at either size.
Enter and mouse both worked. The 1080p focus PNG comes from the separate keyboard-1080-gap run. Two interrupted captures exited 143 and were repeated.
All 11 completed candidate sessions exited 0 with zero Player.log exceptions. Review and integration remain with the coordinator.
