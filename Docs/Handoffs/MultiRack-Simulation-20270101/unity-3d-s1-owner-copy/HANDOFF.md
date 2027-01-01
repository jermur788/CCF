# Scenario 1 guided walk cards

Feature `feat/unity-3d-s1-owner-copy-20270101` starts at `5e1b44383a7a8941772a822bbc9ed22fa5148486`. Implementation `b57988d93d4d7911a6a3bb3f3de15cc81ae0d72f` and bridge test correction `cf86bee302cb838d118be5586aaa3781d1000e39` precede this handoff. The latter is the tested Linux build source. Review, integration and owner acceptance remain open.

## Changes

Under `Assets/ForestPrototype/`, `Bridge/RackCoach.cs` uses the approved introduction and OwnCrop wording. `Bridge/RackWalkHud.cs`, `Bridge/RackHudState.cs` and `Bridge/Resources/WalkOverlays.uss` centre only the introduction, hide the reticle until Enter and remove the explanation row and M action on the introduction, FirstInspect, FirstCrop and Review. Other card wording and wheel behaviour are unchanged.

Tests in `Editor/RackFirstWalkTests.cs`, `Editor/RackGuidePanelTests.cs`, `Editor/RackTabletFitTests.cs` and `Tests/PlayMode/RackWalkPlayTests.cs` cover copy, controls and fit. The inspector layout test now uses OwnCrop, which still has an explanation.

## Verification

- Unity 6000.6.0f1 on Linux with private settings and displays. Zero compile errors. The final incremental compile logged 17 existing warning occurrences. Independent builds of the three assemblies produced identical lists of 272 normalized warnings on base and candidate.
- The initial 508/509 EditMode run exposed a stale assertion about crowns. After its correction, 509/509 EditMode and 20/20 PlayMode passed with no skips. All previous cases ran, plus the new introduction test and 42 field-visit cases. Automatic competitor display was off in the private Editor preferences as in the previous run. Unity's incidental material change matched the known diff and was restored.
- Linux x64 build `CCF-S1-20270101-L01-cf86bee` passed the 187-file check. All six required art files matched despite the existing overall pack checksum difference. Package digests matched before and after the launches.
- Reviewed the original and new introductions and all four updated cards at 1280 × 720 and 1920 × 1080. The introduction clears the compass and controls. Enter restores the reticle and top-right guide. No clipped text, leftover explanation space or HUD overlap observed. The previous player at `4cb88cd4df315262f668b41d7ed584b3c80ebce7` differs from the base only by its handoff.
- Fresh Scenario 1 replicas used the Stand Map bridge. For OwnCrop, pre-marked R1-99 for timber, R1-93 for removal and R1-122 for habitat. Review added R1-1 and R1-57 for timber. At both sizes four wheel-up events in OwnCrop selected blue, white, orange and blue. Wheel-down returned to orange. M revealed the shortened amber-ring explanation. All nine player logs, including a capture retry, had zero exceptions.

## Evidence and limits

The five full-size PNGs in the adjacent `captures/` folder are only on `evidence/unity-3d-s1-owner-copy-20270101` at `a5ac12f9d42c2bb9f359b13bf988502036c9206d`. **Never merge the evidence branch.** OwnCrop shows the explanation open.

Local evidence is under `~/ccf-scratch/s1-owner-copy-20270101/3d/`. See `final/`, `matrix.txt`, `build1.out`, `players.txt` and `selected/`. Some captures repeated an earlier frame. Use these reviewed files.

| View | 720p | 1080p |
| --- | --- | --- |
| Before | `before720-1/intro.png` | `before1080-1/intro.png` |
| Introduction | `proof720-1/intro.png` | `proof1080-1/intro-window.png` |
| First tree | `proof720-1/first.png` | `proof1080-1/first-direct.png` |
| OwnCrop | `proof720-2/own.png` | `proof1080-2/own-window.png` |
| OwnCrop with M | `proof720-2/why-direct.png` | `proof1080-2/why-direct.png` |
| Review | `proof720-3/review-direct.png` | `proof1080-3/review-direct.png` |

FirstCrop with the inspector was tested in EditMode. The player first-tree stills show FirstInspect. No continuous manual playthrough, physical mouse, other aspect ratios, launcher, persistence, performance, Windows build or repository-wide EditMode suite was tested.
