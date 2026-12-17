# CCF woodland walk · B08 · Windows x86-64

Build `@BUILD_ID@`
Source `@GIT_SHA@`

Private test copy. Keep it separate from the earlier build. Extract the whole ZIP to a fresh folder and keep CCF.exe, CCF_Data, MonoBleedingEdge and the supplied DLLs together. Launch CCF.exe. No Unity Editor installation is needed.

## A five-minute walk

1. The landscape should appear once with “The Continuous Cover Forester” already visible and “Loading the woodland…” beneath it. The message stays still during engine startup. A gold bar then advances as the trees and forest are prepared. The picture should fade directly into a fresh forest. There is no menu or tutorial to go through. Walk with W A S D and look around with the mouse. Hold Shift to run. Click the forest if the pointer is free after switching windows. Report any untitled picture, dark gap or jump in scale.
2. Follow the track. Look up through the spruce crowns and back toward the sky. Check for black undersides, flickering cutouts or a bright seam overhead.
3. Approach a stem to about one metre. Look down at the bark, root flare, cones, moss and worn track. Walk into the stem. It should stop you. Nearby branches may slow travel.
4. Aim at an unmarked trunk. Press E to read its card and E again to close it. Press X to mark it for removal and X again to clear it. Press C to mark it as a Crop Tree and C again to clear it. Look down for the removal disc at the base and check the blue crop band at trunk height.
5. Walk the headland and look toward the stone bank and south approach. The entrance is scenery. The player remains inside the property.
6. Press Esc. The forest should pause and the mouse pointer should appear. Choose Resume, or press Esc again, and check that the mouse turns your view again. F10 opens the same menu. Controls lists the keys. Quit closes the game at once and does not save.

## First visit

Run `CCF.exe --observe-only` for a first look around. Walk, look and inspect with E. This visit has no aiming dot or marking controls. F5 and F9 leave existing saves untouched. Use Esc or F10 and choose **Continue to Management** to close the walk. When started directly, this button exits the game. It does not start Management itself.

The same flag works alongside the two launch arguments below. Management can also request this visit by sending `"observeOnly": true` in the rack snapshot. Both routes return without proposals.

## Optional walk from Management

In Management choose the rack and open its 3D walk through the desktop launcher. The same bar shows progress while connecting and preparing the rack. A connection notice replaces the loading picture. Keep the temporary link private. The launcher supplies both arguments after registering the walk. This example uses placeholders.

```
CCF.exe --ccf-bridge-url=http://127.0.0.1:PORT/s/TOKEN/api/unity-bridge/ --ccf-bridge-rack=0
```

The final slash is required. Rack numbers start at zero on the command line. Rack 1 opens with a 25 m buffer. The rack must match the opening walk. A cancelled walk cannot be reused. Aim at a trunk and press E to inspect. Press E again to release the selection. C stages Crop Tree (blue), H Habitat Tree (green), X Pending Fell (orange) and Backspace clears the mark. The last choice for each tree counts. Red shows Approved Fell. An approved Work Plan makes the entire walk view-only.

Use Esc or F10 and choose **Return to Management**. Closing the window also sends staged proposals and releases the woodland. Read any refusals before exiting. Check Management if delivery is uncertain. Only Management can approve work or change the woodland. F5 and F9 are disabled in this mode.

## Laptop display

Try your usual resolution first. To compare a slower laptop at 720p, open a command prompt in the extracted folder and run the following command.

```
CCF.exe -screen-fullscreen 0 -screen-width 1280 -screen-height 720
```

## Saves and testing

This branch uses the existing version 24 save format. Test only with saves made by the same build. Two extracted copies can still share local game data. For an isolated save test, use a separate Windows user profile or back up your previous forest before saving. F5 saves and F9 loads. The walk above needs no disk save. Every launch starts a fresh forest; press F9 to return to a saved one.

Native Windows behaviour remains to be checked on the target laptop. Record the build ID, resolution, GPU, any stutter and the direction you were looking. If the game fails to open, keep Player.log from that launch. Check the log for private information before sharing. Do not redistribute this candidate or its assets.
