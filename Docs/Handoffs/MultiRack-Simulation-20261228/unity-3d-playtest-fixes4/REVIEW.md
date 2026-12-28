# Playtest fixes 4 · independent review

- Reviewed code commit: `64de14068cd9a57fd9ac82d01634e24a77aff097` (branch head `27e3d05329381df2c77c56fdcd8644fda3700413`, docs only on top)
- Base: `8c12e3fabf33c19626dde8e0fe405b35780f5e41`
- Player used: L122 Linux build, unaltered, on a private display with a disposable 2D host

INTEGRATION DECISION: APPROVED

No blocking findings. Seven notes.

## How it was checked

Full diff read, then six scripted player walks of my own, in orders the implementer did not use. All six exited with code 0, with no exceptions in `Player.log`.

| Walk | Size | What it covered |
| --- | --- | --- |
| `rmarks` | 1280x720 | Fell before Crop, Q, four Alt+Tab states, a click held through a focus change, full screen, HUD modes, undo |
| `rguide` | 1280x720 | First guided walk, with tablet and lens used before Enter, and spray followed at once by Tab |
| `rsecond` | 1280x720 | Stage 2, tablet first, competitor list, one rival marked |
| `rnew` | 1920x1080 | Stage 2, new Crop Tree first, then an attempt to fell its rival |
| `rfar` | 1920x1080 | Stage 2, marks seen from about 16 m, crossing into Rack 2 |
| `rground` | 1280x720 | Stage 3, tablet first, minimap, second marker |

The last three captures of `rnew` show the pause menu because my script pressed Esc once too often. `rfar` repeated those checks. I also looked at a selection of the implementer's captures from both sizes, not all 100. Evidence is in `~/ccf-scratch/unity-3d-playtest-fixes4-20261228-review/` (`logs/`, `shots/`, `play/runs/`).

## Requirements

1. **Marked trees stay solid: met.** Nothing in the bridge sets `forceRenderingOff` any more, and marking changes only the paint object. Blue, white and orange trees stayed whole through Q, undo, a focus change, the tablet and both lenses.
2. **Gold barrel: met.** It surrounds the target, draws through trunks, and was readable at 16 to 17 m. It stays on with the tablet up.
3. **M prompt: met.** Dark M on a cream keycap, separate gold caption, no `+`, both open and closed.
4. **Alt+Tab: met within the limits below.** Focus was moved away and back while walking, in the full-screen tablet, with a free cursor and in the pause menu. The mouse was released each time and the earlier state came back. A mouse button held down through a focus change did not stick.
5. **Auto-show competitors: met.** Spraying a Crop Tree turned on Crop Lens with its rivals, even when Tab was pressed straight after. The on/off setting was checked in code, tests and the implementer's captures.
6. **Crop Lens with the tablet: met.** F cycles with the tablet held or full screen, and the rings stay in the woodland and on the map.
7. **Tablet redesign: met.** Only the upright view remains, on the left with the woodland visible. Tab opens Map. E opens Tree Info with five ranked rivals, icons, distances and DBH. The map uses the overhead crowns.
8. **Corner minimap: met.** N toggles it, it shows two racks in the overhead style, and it hides behind the tablet. The Settings switch was checked in code and captures.
9. **Objectives and view-only prompts: met.** Objectives show from the first captured frame. No player text in the 3D bridge says Woodland Map or Woodland View. Stage 2 says to mark one or two rivals here in 3D, for earlier Crop Trees only. That agrees with the 2D host's follow-up step, and the walk refused a rival of the new tree with a clear message.
10. **Stage 3 ground check: met.** The jargon and "if shown" are gone. The first marker sits by the recorded cut and moves to a darker comparison after the player looks down. The card asks how light affects growth and says what the tablet is for.

Boundaries: only `Assets/ForestPrototype` and the handoff folder changed. No scenes, prefabs, packages, ProjectSettings, `.p0ref` or reference stands. No personal names or absolute host paths were added. All six commits have an `Executed-By:` line.

## Blocking findings

None.

## Notes (not blocking)

- **N1. Tree-specific advice is no longer shown.** `Bridge/RackWalkHud.cs:529` shows `InspectNote` only when the tablet is down, but E now always raises it and Esc clears the inspection. Notes such as why a Habitat Tree suits wildlife are therefore never seen. `InspectAimed` (`Bridge/RackStand.cs:1036`) is now called only by tests, so the tests of those notes cover a path players cannot reach. Reproduce: Stage 2, keep a new Crop Tree, press E on its rival, then M. Only the general text appears. The refusal message on spraying still protects the player.
- **N2. The raised-tablet hint can be wrong.** `Bridge/RackWalkHud.cs:521` always says "Press Esc to lower the tablet before marking" on a marking walk. In Rack 2 it replaces "You can only mark trees in Rack 1". From the code, it also replaces "When you're ready, press Esc to lower it" after the marks are done. Reproduce: Stage 2, walk into Rack 2, press Tab.
- **N3. The player cannot turn with the tablet up.** The pointer is always free now, so WASD moves relative to a fixed view (`Bridge/StandaloneSessionMenu.Bridge.cs:135`). This follows from clickable tabs, but it is a change from mouse-look with the tablet raised. Owner's choice.
- **N4. T does nothing now, but the 2D Stage 2 lesson still says "Use T to find earlier marks".** The 2D side was off limits. The handoff already asks its owner to change this to Tab and to align "Woodland Map" with "Stand Map".
- **N5. The first card mentions the gold marker before it exists.** `Bridge/RackCoach.cs:116` says to find R1-99 at the gold marker, but the barrel appears only after Enter. The same sentence begins "Press Enter to start", so the player is not stuck.
- **N6. A nearby barrel draws over the hand and spray can** (`marks720-q.png`). Cosmetic, caused by drawing it through trunks.
- **N7. Leftover names.** Some code comments still say Woodland Map. Not visible to players.

## Not tested

- The EditMode, PlayMode and Vulkan suites were not rerun, and Unity was not opened.
- Alt+Tab with the real desktop task switcher, and anything on Windows. Focus was moved between windows on a private display.
- The Settings switches in my own walks, and whether they persist after a restart.
- The second-half, after-thinning and Year 12 closing walks, sloping ground, and racks with missing readings.
- Performance, and sizes other than 1280x720 and 1920x1080.
