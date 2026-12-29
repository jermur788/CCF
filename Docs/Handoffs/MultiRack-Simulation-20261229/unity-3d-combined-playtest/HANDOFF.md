# L127 combined Linux playtest

Ready for review on `feat/unity-3d-combined-playtest-20261229`. Tested merge `2eff982b9d3d845579da0c2d86959f9b425bced5` combines L124 `242dc117d551475b548acc65cfe7b0e69124554e` and L126 `6cd37d218c46703f105083f676ca5cf85d47bae8` from base `27e3d05329381df2c77c56fdcd8644fda3700413`. Both sets of edits in RackStand.cs matched their original changes. No fixes. Context `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e`.

## Unity 6000.6.0f1

Fresh import and three assemblies compiled with zero errors. All 272 C# warning lines matched L124’s log and a recompile of L126 after path and position normalization. No shader errors. XML reports under `~/ccf-scratch/unity-3d-combined-20261229/logs/` show no failures or skips.

| Check | Passed | Expected | XML |
|---|---:|---|---|
| EditMode | 978 | 933 + 954 − 909 shared | edit.xml |
| PlayMode | 8 | 5 + 8 − 5 shared | play.xml |
| Vulkan waypoint and HUD | 246 | 245 + 1 stand case | vulkan.xml |
| Vulkan graphics | 53 | 51 + 2 root moss cases | gfx.xml |
| Vulkan branch PlayMode | 3 | All three | branches.xml |

Player `~/ccf-builds/CombinedAll-20261229/CCF-S1-20261229-L127-2eff982-Linux-x64/CCF.x86_64` passed the private ID and path scan. Verified all 187 manifest entries after play. Executable SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`. Build reported 0 errors and 209 warnings, as on L124. All six required art files matched despite the existing whole-pack warning.

## Live check

[Walk and Stand Map](walk.jpg) · [Year-five lift on R1-73](lift.jpg)

Used a private 1920 × 1080 Vulkan display and the copied 2D game `c472525601fa5b7574502e3212bf3abab3916dc0` with a disposable Scenario 1 replica. **E** showed Tree Info, **Tab** opened the Stand Map and **B** expanded it. R1-94’s Root ring showed at 13 m and alongside bare lower branches and blended moss and litter at 6 m. The 2D host received the Crop mark on R1-73.

The real host API executed 2.5 m, advanced five years and planned 5 m. Two short returns to rack 1 from the same camera position showed lower branches present while pending and gone after execution. Higher attachments remained. The host also reduced R1-73’s crown radius from 1.524 to 1.402 m. R1-74 stayed unpruned. All three F10 returns succeeded with zero exceptions. Existing display DPI and stripped URP post-processing notices remained.

Raw PNGs are in `~/ccf-scratch/unity-3d-combined-20261229/shots/`. Sibling `play/runs/{walk,before,after}/` holds Player.log and host returns. No live 6.5 m comparison, browser UI, save/reload, other scenarios, platforms, resolutions or performance measurements. Review and publication remain with the coordinator.
