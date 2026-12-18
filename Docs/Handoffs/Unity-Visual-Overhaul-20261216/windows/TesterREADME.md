# CCF woodland walk · B13 · Windows x86-64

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

## Observe-only visit

Run `CCF.exe --observe-only` for a look around without marking. Once the forest has faded in, a short notice explains the visit. The pointer is free until you click **Start Walking** or press Space, Enter or Esc. Then walk, look and inspect with E. F5 and F9 leave existing saves untouched.

`--ccf-walk-kind` only chooses the wording.

| Argument | Notice | Exit button behind Esc |
| --- | --- | --- |
| `--ccf-walk-kind=intro` | Explore the Stand (Observe Only) | Continue to Management |
| `--ccf-walk-kind=rack`, left out or anything else | Walking This Rack (Observe Only) | Return to Management |

Both buttons close the walk. When started directly, the game exits and does not start Management. The flags work alongside the two launch arguments below. Management can also request this visit by sending `"observeOnly": true` in the rack snapshot. No route returns proposals. Without observe-only the walk kind does nothing.

## Optional walk from Management

In Management choose the rack and open its 3D walk through the desktop launcher. The launcher supplies both arguments after registering the walk. Keep the temporary link private. This example uses placeholders.

```
CCF.exe --ccf-bridge-url=http://127.0.0.1:PORT/s/TOKEN/api/unity-bridge/ --ccf-bridge-rack=0
```

The final slash is required. Rack numbers start at zero on the command line. The rack must match the opening walk, and a cancelled walk cannot be reused.

1. The floor should look like the standalone forest, with moss, cones and twigs. A stone bank with hawthorn closes the stand on all four sides. Walk, run and jump into it, including the corners. It should stop you, and the ground beyond should fade into haze. Report any gap, hole or hard edge.
2. Aim at a trunk within four metres. The bar at the bottom names the species, the tree as Management shows it, for example Rack 1 · Tree 57, and any mark. A filled badge is recorded in Management. An outlined badge marked Staged is sent when you return.
3. The second line shows the keys that work on this tree. X marks it to fell, C keeps it as a Crop Tree and H keeps it as Habitat. The same key again removes the mark, and so does Backspace. Management does not take a Fell mark for a tree it already keeps, or a keep mark for a tree already marked to fell, so those keys are left out and do nothing until the recorded mark is removed and you have returned. A standing dead tree takes no marks.
4. Press E to read height, DBH and crown radius at the top left, and E again to close it.
5. Planted Sessile oak and European beech saplings stand where Management planted them, at the height Management gives. A sheltered sapling grows inside a green tube tied to a wooden stake. Once the shelter's eight years are over, the tube shows pale and split. Saplings are scenery here. They take no marks, bring up no bar and do not stop you walking. A rack with nothing planted shows no saplings or shelters, as in B09.
6. In the linked rack walk, compare living Sitkas with the same trees in 2.5D. Only a Habitat Tree (green ring) should have pale-edged bracket fungi. A habitat candidate alone gets none. A Crop Tree (gold ring) should have a clean stem. Try marking or clearing one. Only the band changes during this walk. Return to Management, apply the change and walk again to see the new shape.
7. Other Sitkas use the same tree IDs for the 2.5D edge and open forms. Look for released and wolf crowns respectively, even away from the boundary. Interior trees can be clean, rough with dead branches, forked or broken at the top. Models and facing can differ between views. These shapes give no timber grade or habitat score. Standalone still uses B10’s Pass 7 Sitka. Report any tree that floats, sinks, glows, flickers or shows a pink or missing surface.

Red shows Approved Fell. An approved Work Plan makes the walk view-only. Use Esc or F10 and choose **Return to Management**. Closing the window also sends staged marks and releases the woodland. Read any refusals before exiting and check Management if delivery is uncertain. F5 and F9 are disabled in this mode.

## Laptop display

Try your usual resolution first. To compare a slower laptop at 720p, open a command prompt in the extracted folder and run the following command.

```
CCF.exe -screen-fullscreen 0 -screen-width 1280 -screen-height 720
```

## Saves and testing

This branch uses the existing version 24 save format. Test only with saves made by the same build. Two extracted copies can still share local game data. For an isolated save test, use a separate Windows user profile or back up your previous forest before saving. F5 saves and F9 loads. The walk above needs no disk save. Every launch starts a fresh forest; press F9 to return to a saved one.

Native Windows behaviour remains to be checked on the target laptop. Record the build ID, resolution, GPU, any stutter and the direction you were looking. If the game fails to open, keep Player.log from that launch. Check the log for private information before sharing. Do not redistribute this candidate or its assets.
