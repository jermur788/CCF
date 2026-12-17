# CCF woodland walk · Windows x86-64

Build `@BUILD_ID@`
Source `@GIT_SHA@`

Private test copy. Keep it separate from the earlier build. Extract the whole ZIP to a fresh folder and keep CCF.exe, CCF_Data, MonoBleedingEdge and the supplied DLLs together. Launch CCF.exe. No Unity Editor installation is needed.

## A five-minute walk

1. The opening picture fades into a fresh forest. There is no menu or tutorial to go through. Walk with W A S D and look around with the mouse. Hold Shift to run. Click the forest if the pointer is free after switching windows. The first launch can stay dark for several seconds while it prepares the forest.
2. Follow the track. Look up through the spruce crowns and back toward the sky. Check for black undersides, flickering cutouts or a bright seam overhead.
3. Approach a stem to about one metre. Look down at the bark, root flare, cones, moss and worn track. Walk into the stem. It should stop you. Nearby branches may slow travel.
4. Aim at an unmarked trunk. Press E to read its card and E again to close it. Press X to mark it for removal and X again to clear it. Press C to mark it as a Crop Tree and C again to clear it. Look down for the removal disc at the base and check the blue crop band at trunk height.
5. Walk the headland and look toward the stone bank and south approach. The entrance is scenery. The player remains inside the property.
6. Press Esc. The forest should pause and the mouse pointer should appear. Choose Resume, or press Esc again, and check that the mouse turns your view again. F10 opens the same menu. Controls lists the keys. Quit closes the game at once and does not save.

## Laptop display

Try your usual resolution first. To compare a slower laptop at 720p, open a command prompt in the extracted folder and run the following command.

```
CCF.exe -screen-fullscreen 0 -screen-width 1280 -screen-height 720
```

## Saves and testing

This branch uses the existing version 24 save format. Test only with saves made by the same build. Two extracted copies can still share local game data. For an isolated save test, use a separate Windows user profile or back up your previous forest before saving. F5 saves and F9 loads. The walk above needs no disk save. Every launch starts a fresh forest; press F9 to return to a saved one.

Native Windows behaviour remains to be checked on the target laptop. Record the build ID, resolution, GPU, any stutter and the direction you were looking. If the game fails to open, keep Player.log from that launch. Check the log for private information before sharing. Do not redistribute this candidate or its assets.
