# Scenario 1 guided walk cards

Feature `feat/unity-3d-s1-owner-copy-20270101` starts at `5e1b44383a7a8941772a822bbc9ed22fa5148486`. Implementation `b57988d93d4d7911a6a3bb3f3de15cc81ae0d72f` and bridge test correction `cf86bee302cb838d118be5586aaa3781d1000e39` precede this handoff. The original build used the latter commit. Re-review, integration and owner acceptance remain open.

## Repair 1

Review `b2c50ab445dc95b6ade43b2b168e5fa8f6700a8d` found two regressions at `c4afa4c2cbfaa6a06d54f12cb8b8a39c2dc9b00f`. Both reproduced in the original player before the repair. Source `4db2a34b1656a483f272c19083ed274d58076147` changes the HUD and tests only. All approved wording is unchanged.

- **B1.** E then M at R1-99 previously left the starter note inaccessible. The M row and shortcut now follow the available text, giving priority to an inspection note. No text means no row and no action. The explanation closes when its text disappears or the step changes. Bridge tests cover the starter on FirstInspect and FirstCrop, the Rack 1 restriction on both steps and Review, closing inspection, and moving to the next card.
- **B2.** R previously drew the aimed-tree readout across the introduction and C left the can partly covered. The introduction now hides both along with the reticle. The HUD mode and tool selection stay intact. Fit tests exercise all three HUD modes with a target, blue can and notice at both sizes.

### Repair verification

- Unity 6000.6.0f1 compiled without errors. The compile log repeats 549 warnings. Comparing all three assemblies gave the same 272 normalized warnings as both the reviewed commit and the original base.
- All 518 EditMode tests in the same 12 classes and all 20 PlayMode tests passed with no skips. All previous cases ran plus nine new ones. A reboot interrupted the first EditMode run before it wrote results. The complete rerun used the same commit, filter and private preferences. The known material change was checked and restored by exact path.
- Linux x64 build `CCF-S1-20270101-L01-4db2a34` passed. All six required art files matched despite the existing overall pack checksum difference. All 187 package entries matched the manifest after play. The whole package digest was unchanged.
- Inspected player captures at 1280 × 720 and 1920 × 1080 on private displays. E then M at R1-99 showed the straight trunk, Class A and Dominant points. Closing inspection removed the row. The introduction stayed clear in both alternate HUD modes and with C, H, X and scrolling. Enter restored the readout, reticle, selected can and top-right guide. No clipping seen.
- P showed no planting tool or chip. Planting requires a free walk. The lens, minimap, inspector and raised tablet cleared the card. Expanding the tablet hid the card until collapse. Nine completed runs and two interrupted 1080p attempts had zero exceptions across 11 player logs. Both interrupted captures were retried successfully.

The three 720p PNGs are under `captures/repair1/` on the evidence branch at `32259a2e36b285715b676dec904e376205f954d9`. **Never merge this branch.** Local evidence is under `~/ccf-scratch/s1-owner-copy-20270101/3d/repair1/`. See `matrix.txt`, `final/`, `build1.out`, `checked.txt`, `player-exceptions.txt` and the following full-size captures.

| View | 720p folder | 1080p folder |
| --- | --- | --- |
| `intro-r.png`, `intro-c.png`, `after-enter.png` | `repaired-720-overlay/` | `retry-1080-overlay/` |
| `3-starter-inspect-m.png` | `repaired-720-starter/` | `repaired-1080-starter/` |
| Other controls | `repaired-720-extras/` | `repaired-1080-extras/` |

The wrong-rack warning, FirstInspect note, notice placement and open-note transition were checked in EditMode only. The player reached FirstCrop on E. OwnCrop and Review player captures below are from the original build. The original platform and scope limits still apply.

## Original delivery

### Changes

Under `Assets/ForestPrototype/`, `Bridge/RackCoach.cs` uses the approved introduction and OwnCrop wording. `Bridge/RackWalkHud.cs`, `Bridge/RackHudState.cs` and `Bridge/Resources/WalkOverlays.uss` centre only the introduction, hide the reticle until Enter and remove the built-in explanations on the introduction, FirstInspect, FirstCrop and Review. Repair 1 restores the separate inspection notes. Other card wording and wheel behaviour are unchanged.

Tests in `Editor/RackFirstWalkTests.cs`, `Editor/RackGuidePanelTests.cs`, `Editor/RackTabletFitTests.cs` and `Tests/PlayMode/RackWalkPlayTests.cs` cover copy, controls and fit. The inspector layout test now uses OwnCrop, which still has an explanation.

### Verification

- Unity 6000.6.0f1 on Linux with private settings and displays. Zero compile errors. The final incremental compile logged 17 existing warning occurrences. Independent builds of the three assemblies produced identical lists of 272 normalized warnings on base and candidate.
- The initial 508/509 EditMode run exposed a stale assertion about crowns. After its correction, 509/509 EditMode and 20/20 PlayMode passed with no skips. All previous cases ran, plus the new introduction test and 42 field-visit cases. Automatic competitor display was off in the private Editor preferences as in the previous run. Unity's incidental material change matched the known diff and was restored.
- Linux x64 build `CCF-S1-20270101-L01-cf86bee` passed the 187-file check. All six required art files matched despite the existing overall pack checksum difference. Package digests matched before and after the launches.
- Reviewed the original and new introductions and all four updated cards at 1280 × 720 and 1920 × 1080. The introduction clears the compass and controls. Enter restores the reticle and top-right guide. These default HUD captures showed no clipping, leftover explanation space or overlap. See B2 above for other HUD states. The previous player at `4cb88cd4df315262f668b41d7ed584b3c80ebce7` differs from the base only by its handoff.
- Fresh Scenario 1 replicas used the Stand Map bridge. For OwnCrop, pre-marked R1-99 for timber, R1-93 for removal and R1-122 for habitat. Review added R1-1 and R1-57 for timber. At both sizes four wheel-up events in OwnCrop selected blue, white, orange and blue. Wheel-down returned to orange. M revealed the shortened amber-ring explanation. All nine player logs, including a capture retry, had zero exceptions.

### Evidence and limits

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
