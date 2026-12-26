# Scenario 1 playtest, 2D tutorial and map

Local feature branch from `837a67863`. Publication and integration are with the coordinator. No changes to Core, saves, the walk bridge, Unity or packages.

1. Instructions start open across lessons. The first **Show me how** still performs the card action. **Hide instructions** folds them until reopened or the step changes. Why starts closed. Main read and finish buttons stay in view.
2. The first half prompts **Overlays → Show Crop Candidates**. In Rack 2, press E and use **Show Habitat Candidates**. The starter offers R2-13 (forked), R2-60 and R2-96 (coarse branching). Players may protect other trees or several. The first completes the card. The walk returns to a protected tree if present. Inspect R2-13 remains conditional on that actual Extend suggestion.
3. Tab and Shift+Tab skip retained trees with candidates on. The tinted half stays reserved until opened. Once the second half runs out, other unmarked Rack 1 suggestions come back. With both switches off, map Tab reviews Crop Trees. After a mouse click on a rival, a panel button or a tutorial button, Tab steps trees and returns focus to the map. F6 into a pane keeps Tab inside that pane. Text fields and dialogs keep ordinary Tab navigation.
4. Species and status sit with the portrait. Remove from Fell Plan sits above the five competitors beside the reason their boxes are locked. The plan status, Edit plan link, blocked reasons and result strip stay readable. The fixed footer pairs the count with the next plan action. Secondary details can still scroll. After an individual Fell order, the panel returns to the selected tree’s new status.
5. Checked trees have one named label and a shaped anchor (Crop circle, Fell square, Habitat diamond). Leaders follow the crown, labels avoid neighbouring marks and panels, and regular badges return on Continue. The earlier Step 4 screenshots showed folded instructions because the driver pressed **Show me how** twice. The driver now checks the untouched instructions and main action before and after **Check my marks**, then tests folding after the pin screenshots.
6. Step 16 reads pending Work Plan entries. Approval or removal clears the warning. Skip to Review refuses both pending and approved work. A one-year advance offers to stay or explicitly cancel outstanding work with zero cuts. Cutting requires execution. See `MultiAreaTimePacing.cs` and `MultiAreaContinuation.Advance`.

## Starter audit

`LESSON.starter`, seed 20261130, pure Sitka, age 25, Year 0, before marks. R1-99 measures 16.895 m high, 26.2 cm DBH and 2.036 m crown radius. **R1-93 ranks first** in the 8 m competition report at 8.25% of total CI 5.226927. Taller R1-88 ranks eighth. The engine's Hegyi score uses relative stem diameter and distance. It does not rank by height or measure crown shading directly.

`api/multi/competition` neighbours ordered by contribution, joined to the live tree records. Shield means the candidate badge in the original stand, not a designation. The panel shows the first five.

| Rank | Tree | Height m | DBH cm | Crown radius m | Distance m | CI | Shield |
|---:|:---|---:|---:|---:|---:|---:|:---|
| 1 | R1-93 | 16.229 | 23.8 | 2.247 | 2.106 | 0.43128 | No |
| 2 | R1-96 | 15.109 | 24.0 | 2.321 | 3.019 | 0.30342 | Habitat |
| 3 | R1-95 | 15.218 | 22.4 | 1.800 | 3.095 | 0.27626 | No |
| 4 | R1-101 | 12.415 | 18.6 | 1.608 | 2.586 | 0.27450 | No |
| 5 | R1-103 | 14.517 | 20.4 | 1.661 | 3.047 | 0.25551 | No |
| 6 | R1-106 | 11.628 | 15.7 | 1.317 | 2.515 | 0.23829 | No |
| 7 | R1-111 | 15.777 | 22.9 | 1.914 | 4.121 | 0.21212 | No |
| 8 | R1-88 | 17.312 | 24.8 | 1.997 | 4.781 | 0.19800 | Crop |
| 9 | R1-114 | 14.342 | 19.0 | 1.620 | 4.327 | 0.16760 | No |
| 10 | R1-107 | 15.222 | 22.8 | 1.974 | 5.210 | 0.16704 | Crop |
| 11 | R1-89 | 14.847 | 19.6 | 1.628 | 4.629 | 0.16162 | No |
| 12 | R1-116 | 14.406 | 20.4 | 1.679 | 4.914 | 0.15844 | Crop |
| 13 | R1-94 | 15.941 | 22.2 | 1.964 | 5.477 | 0.15470 | No |
| 14 | R1-104 | 13.838 | 20.4 | 1.705 | 5.145 | 0.15135 | No |
| 15 | R1-115 | 13.900 | 19.2 | 1.592 | 4.861 | 0.15077 | No |
| 16 | R1-100 | 12.293 | 17.7 | 1.570 | 4.746 | 0.14234 | No |
| 17 | R1-90 | 15.198 | 23.6 | 1.995 | 6.417 | 0.14037 | Crop |
| 18 | R1-84 | 15.055 | 21.1 | 1.724 | 5.989 | 0.13447 | No |
| 19 | R1-121 | 16.830 | 23.8 | 2.196 | 6.910 | 0.13147 | Crop |
| 20 | R1-112 | 14.193 | 19.3 | 1.600 | 5.646 | 0.13048 | No |
| 21 | R1-82 | 15.730 | 22.7 | 1.898 | 6.873 | 0.12607 | No |
| 22 | R1-83 | 12.292 | 20.6 | 1.822 | 6.355 | 0.12372 | No |
| 23 | R1-109 | 11.032 | 12.4 | 1.069 | 3.852 | 0.12288 | No |
| 24 | R1-91 | 13.589 | 18.4 | 1.473 | 6.112 | 0.11490 | No |
| 25 | R1-117 | 14.450 | 20.7 | 1.941 | 7.265 | 0.10876 | No |
| 26 | R1-113 | 12.911 | 17.8 | 1.511 | 6.398 | 0.10618 | No |
| 27 | R1-126 | 13.839 | 20.1 | 1.926 | 7.672 | 0.10000 | No |
| 28 | R1-125 | 14.391 | 19.6 | 1.837 | 7.573 | 0.09878 | No |
| 29 | R1-97 | 15.207 | 19.7 | 1.703 | 7.825 | 0.09609 | No |
| 30 | R1-108 | 12.870 | 18.0 | 1.563 | 7.915 | 0.08680 | No |
| 31 | R1-81 | 13.679 | 16.9 | 1.534 | 7.880 | 0.08185 | No |
| 32 | R1-102 | 11.942 | 16.8 | 1.446 | 7.929 | 0.08087 | No |

## Canopy

The 40 × 40 m recipe requests 1,800 stems/ha (2.36 m equivalent square spacing). The actual view has 246 stems, 123 per rack, 1,537.5/ha overall, with 1.98 m mean nearest-neighbour distance. The starter intentionally clears the 4 m extraction rack at X 18–22 m. See `Year0RackClearance.cs`.

The live Sitka forms used mean crown radius 1.730259 m. In a disposable browser probe, each source form radius times the horizontal scale of the actual crown matrix matched the engine radius within 0.00000014 m across all 246 trees. The nominal radii were 2.247451 m for R1-93 and 2.036438 m for R1-99.

The asset packer (`pack-sitka-forms.py`) deliberately multiplies the mean source half-width by 3.42/3.152 for calibration. Measured from the crown mesh bounds along local X and Z before rotation, the scaled half-widths average 92.16% of nominal, or 1.594671 m overall, 2.071335 m for R1-93 and 1.876857 m for R1-99.

Offline sampling at 2.5 cm intervals gave 88.48% cover for solid circular crown envelopes over the whole plot and 97.66% outside the extraction rack. A 5 cm grid agreed within 0.01 percentage points. Using the mesh half-widths as circular radii instead gives 85.72% and 94.92% on the 2.5 cm grid.

The open middle strip follows the layout. Among stems, crown envelopes overlap heavily. Irregular branching and gaps in the foliage let more ground show than solid discs would. These figures describe simulated envelopes, not measured leaf cover. No clear radius bug was found, so crown scale is unchanged.

## Independent review follow-up

B-1 reproduced on `2e1a2a7dc`. With two orders and the Add result showing, the last row ran under the footer by 79 px at 720p and 107 px at 1080p after approval. Reopening the draft left 32 and 33 px covered. On pending R1-93 with three blocked neighbours, Remove was 91 and 26 px below the footer. The repair keeps the existing text sizes and portrait dimensions. The browser test requires eight clear pixels for the rows and Remove, measures before scrolling, and checks active controls, full titles and blocked reasons. It covers the approved and reopened plan, all five rivals pending with and without the result, the pending rival and the long Habitat badge on R1-122.

N-3 removes the extra space below Continue on the Step 4 report. N-5 points at the E key on Step 12 when Habitat Candidates is already on in Rack 1.

The coordinator parked four review notes.

- N-1. The first help press still performs its action. The second folds the instructions.
- N-2. With many pins, long leaders can cross.
- N-4. The reference summary strip can cover a pin label.
- N-6. Preserve the wording pin at `6ee0c1359` with a regular merge. Squashing loses the pinned commit.

## Approved plan follow-up

R-1 reproduced on `979cfe071` at 720p. The footer covered 10 px of row five on approved R1-93 with four marked neighbours and 8 px on R1-99 with five approved rivals (1 px after dismissing the Add result). The approved Fell chip now shares the compact layout with pending orders. The Add result keeps its font size with closer line spacing. The browser check measures both cases at both sizes, including dismissal. When all rivals are blocked, the note offers Edit plan alone (R-2). On an approved Fell it explains how to edit before marking as Crop (R-4). The keyboard focus note R-3 remains parked.

## Verification scope

Linux Chromium with WebGL and a fresh local Release server. The reshuffle driver covers the full list and long Habitat badges, returned marks at three zooms and Overhead, Rack 2 choice and real draft changes. The mouse checks verify the next unmarked candidate in the first half and map focus after ticking a rival and after Add to Fell plan. Pacing covers the Snapshot and Stage 2. Evidence goes in the external playtest folder. The desktop receiver is simulated against the real bridge API. No real Unity player or Windows run. The independent re-review covered `979cfe071`.
