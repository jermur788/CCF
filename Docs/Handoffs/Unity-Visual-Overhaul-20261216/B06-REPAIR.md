# B06 repair note

B06 replaces B05. **Do not share B05.** Its game data contains the Unity account and project IDs, and it ships a library nobody needed.

**Status: built and checked on Linux and under Wine. Waiting for an independent review and a run on a real Windows laptop.** Nothing has been pushed or merged.

| Record | Value |
| --- | --- |
| Branch | `feat/unity-forest-visual-overhaul-20261216`, on top of the reviewed `cae2fd3c18a9524cc0203ffb8b5df46a741d0e37` |
| Build source | `770b5668d4e679f5a0bfb2f232d392a6d61ec668` |
| Player | `CCF-S1-20261217-B06-770b566` · Windows x86-64, Mono, Unity 6000.6.0f1 |
| ZIP | `CCF/Builds/Unity-Visual-Overhaul-20261216/CCF-S1-20261217-B06-770b566-Windows-x64.zip` plus `.zip.sha256` |
| ZIP SHA-256 | `b215b0b15c365b4b655f6057a38de01aa2a6e4a19e24f4e7cb1be0c5399eeca1` |
| Author | Claude Opus 5.5. The review must come from a different model family. |

Everything after the build source changes files in this handoff folder only.

## What was wrong and what changed

**F-01, account IDs in the Player.** Unity copies `organizationId` and `cloudProjectId` from ProjectSettings into `CCF_Data/globalgamemanagers`. The build scripts in [Tools/Build/S1B](../../../Tools/Build/S1B/) now blank both values while Unity builds and then restore the tracked file. They refuse to package a Player that contains either ID or a local folder path. The [ZIP check](../../../Tools/Verification/S1B/verify_windows_archive.py) searches every file in the archive for the same things. The IDs remain in the tracked project settings, as before, because the Editor uses them.

The same check found this worktree's folder path in the private Linux test Player. The Linux builder now removes it the way the Windows builder already did.

**F-03, the unexplained `libonigwrap.dll`.** It came from the Unity Version Control package, `com.unity.collab-proxy`, which the project does not use. The package is removed. The DLL and the package's two notices are gone from the ZIP, and the project compiles without errors.

**Owner's additions for the player:**

- The game opens on CCF's own title painting and fades into the forest. There is no title menu, map or tutorial in between.
- Esc or F10 opens a short pause menu with Resume, Controls and Quit. It frees the mouse. Resume takes it back. Quit closes the game at once and does not save.
- Walking, trunk collisions, inspecting with E and marking with X and C work as before. F5 saves and F9 loads. Every launch starts a fresh forest.
- The older title screen, map, Work Plan, lessons and help are still in the project. [WalkTheStand](../../../Assets/ForestPrototype/WalkTheStand.cs) keeps them closed. In the Editor, set `CCF_FULL_SCENARIO_UI=1` to get them back. A built Player always opens on the walk.

The owner's list did not mention the Work Plan or the planning keys (Tab, M, O, B, P, G, U, F, R, F1). They lead to the older screens, so they do nothing in this build.

## Checks

| Check | Result |
| --- | --- |
| Export from a clean commit | 0 errors, 209 warnings. B05 had 0 and 209. |
| [ZIP check](checks/b06/archive.txt) | Passed. 155 files, 72 managed assemblies, no ID, path or extra DLL. |
| [Separate search](checks/b06/private-scan.txt) of every unpacked file for the IDs, account name and local paths | 0 hits |
| The same ZIP check on B05 | Fails, as it should |
| [Contents against B05](checks/b06/contents-against-B05.txt) | Three files removed, none added |
| [Walk under Wine 9](checks/b06/wine-walk.txt) | Passed, including marks, save, load, a second launch and two clean exits |
| [Mouse clicks on the pause menu](checks/b06/native-clicks.txt) | Controls, Resume and Quit all work in a native Linux Player built from the same commit |
| Packaging tests | Windows 83 of 83, Linux 51 of 51 |

Screenshots: [opening](checks/b06/opening.png) · [pause menu](checks/b06/pause.png) · [controls](checks/b06/controls.png) · [inspecting a tree](checks/b06/inspect.png). The pause and controls pictures are from the Linux Player.

## Still open

1. **Native Windows has not been tested.** Mouse clicks on menus do nothing under Wine. B05's menu ignores them too, and they work natively on Linux, so this looks like a Wine limit. Please click all three buttons on the Windows laptop.
2. At launch the painting shows, the screen goes almost black for about three seconds while the forest is planted, and the painting returns with the title. Measured under Wine only.
3. On the private nested Linux display, the Player's window sometimes never appears. The Linux Player from before this repair does the same. It has not been seen under Wine.
4. The twelve check scripts for the older screens now set `CCF_FULL_SCENARIO_UI=1`. They have not been rerun.
5. F-02 is unchanged. The three older introduction pictures are still packed in the game data, though never shown. The project's own records describe their sources as AI-generated illustrations, while the art register lists them only as CCF. The owner needs to decide whether to relabel or drop them.
6. The frame times in [the main handoff](HANDOFF.md) were measured before this repair and have not been repeated. The forest and its art are unchanged.

## For the reviewer

Review `cae2fd3c..HEAD`. Start with the ZIP.

```sh
python3 -B Tools/Verification/S1B/verify_windows_archive.py "$ARCHIVE" --commit 770b5668d4e679f5a0bfb2f232d392a6d61ec668
git diff --stat 770b5668d4e679f5a0bfb2f232d392a6d61ec668..HEAD
(cd Docs/Handoffs/Unity-Visual-Overhaul-20261216 && sha256sum --quiet --check SHA256SUMS)
```

Then look at how the IDs are blanked and restored, whether any route still opens an older screen, and whether the pause menu can ever leave the player stuck.
