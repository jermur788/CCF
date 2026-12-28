# Woodland walk fixes 3

Based on `62f1a3816`. Linux player CCF-S1-20261228-L109-f845a52 uses code `f845a52cde00a60378ba6a264326e0fdaf77d00f`. Only this handoff and review images follow the build. Local work, awaiting integration.

## Why Stage 2 went missing

L107 logged `CCF_BRIDGE_STAND rack=1` (Rack 2). The missing objective follows from the 2D source at `946e48d0f`. In `Ui/multi`, the follow-up in `tutorial/lessons/01-reading-releasing.js` needs Rack 1. With Rack 2 still selected, `scenarioWalkStage` in `tutorial/runner.js` returns null. `walk.js` registers that selection. Unity treated this as free play.

* **2D fix still needed.** Select `walkRack - 1` before computing the stage. Use that index for UI, registration and launch. Send `s1-follow-up` for index 0 and identify the later Rack 2 check explicitly. Both a stale Rack 2 selection and the later visit can arrive without an objective. Unity cannot distinguish them. Keep completion checks in 2D.
* **Unity fallback.** On two-rack Year 4 arrivals without an objective, check the host view once for matching session, source, draft revision, starter recipe, economy off and non-Replica badge. Replica shares the recipe. Uncertain matches stay free. Guidance survives refresh without changing permissions or completing an objective.
* The banner tracks feet with boundary hysteresis. Stage 2 starts in Rack 1. Walk west from Rack 2, or look around Rack 2 if Rack 1 is already checked. If registered on Rack 2, use Esc, Return to Map, select Rack 1 and walk again to mark there. A Rack 1 start explains draft marking. The tablet keeps the card, compacted on the expanded map.

## Walk transitions

| Visible step | Trigger or correction |
|---|---|
| Free | Unrecognised or absent lesson outside the fallback. No tutorial progression. |
| LookAround | Every unmarked first walk explains crowns and Crop Trees. Enter dismisses it. Turning and moving leave it in place. A draft with marks resumes at the first unmet mark condition. |
| FirstInspect → FirstCrop | E on the example changes the inspection hint. Painting directly is allowed. With no suitable example the Crop card invites a choice. |
| FirstRival | A confirmed Crop Tree leads to its host-ranked rivals. Wait for the list or choose another group if none is available. One linked Pending Fell demonstrates release. |
| HabitatInspect → HabitatMark | E on the example changes the hint. The white ring highlights R1-122. Heavy branches are described only when the host reports coarse branching. Missing examples use another suggestion or the general Habitat card. |
| OwnCrop | A protected Habitat Tree and a released Crop Tree lead to two more Crop Trees. A free crown needs no cut. |
| Tablet → TabletInspect → Review | The three Crop Trees, linked rival and Habitat Tree formerly jumped straight to the exit text. Raise and lower the tablet on this draft. Act 1 omits the second-half diagram. Restoring marks never restores a tablet action. Changes invalidate review. Undo and correction recompute the required step. The final card introduces the Woodland Map. |
| HalfCrop | Act 3 stays on one optional checklist. Count current living marks below the midpoint, including restored ones. Ticks show any Crop Tree, one or two host-ranked marked rivals per group, and any Habitat Tree. Undo removes ticks. F introduces the rack-wide Habitat Lens. The card distinguishes local suggestions, first-half suggestions only and an empty rack. Spacing is advice. No quota, completion claim or exit block. |
| AfterThinning / FollowUp | Approach the stump within 3 m if present, then look up at a retained crown within 6 m in the registered rack. Only the local hint changes. A wrong-rack start keeps the directions instead. |
| Gap → Shade / Closing | Look down within 3 m of the bright patch to target a dimmer one if available. Closing is observational. Neither completes an objective. |
| Crossing / return | Crossing changes location guidance, never registration. Close any tablet, Inspector or competitor list, then Esc and Return to Map. |

## Field controls and rings

* F or the unlocked badge cycles Off → Crop Lens → Habitat Lens → Off on foot. Each launch starts Off. Wheel or C, H, X select cans except on look-only walks.
* T keeps mouse-look and WASD. Tab toggles the pointer. B opens the full map with pointer free. Wheel then zooms, drag pans, click picks, right-click pins and Delete clears.
* E opens the Inspector. Aim for 0.22 s or spray another trunk to switch. Empty aim keeps it. Beyond 12 m it closes. Clicking a painted Crop Tree opens its rival list.
* Groups previously faded at 4.5 m and dropped at 5–5.6 m. Full strength reaches 15 m, with 17 m acquisition and 19 m release. Aiming or selecting overrides proximity. An aim delay and score margin prevent rapid swaps. Paint reaches 4 m.
* The strip floated 6 cm above ground. Both edges shared centre depth and a projected probe could cross the eye plane. Short segments now sample both edges at 14 mm clearance with independent depth and an analytic screen tangent. Depth testing remains on.

## Verification and reproduction

* Unity 6000.6.0f1 on Linux, `-runTests -testPlatform EditMode -testFilter 'Rack[A-Za-z]+Tests'` **906/906** and `-runTests -testPlatform PlayMode -testFilter RackWalkPlayTests` **4/4**. Zero compile and shader errors. The pre-fix run at `5948f5cdb` failed both starter arrivals, restored tablet review, 15 m focus and Inspector distance. The Replica control passed.
* **R1 before and after.** At Year 0 keep R1-99, R1-110 and R1-72, mark R1-93 to fell and protect R1-122. Start `s1-replicate`, face R1-75 and press F twice. L108 said the lens was empty despite the green ring. Its checklist tested only second-half suggestions. L109 shares the lens eligibility check across both halves, explains that all green rings here are in the first half and suggests looking for heavy side branches here. Protect R1-57 and undo to see the tick appear and clear. The mesh checks for first-half only, local and no suggestions plus the returning walk failed at `35d74e101` and now pass.
* **L109** ran 9 walks with 35 reviewed screenshots at 1280×720 and 1920×1080. Check all three lens states, then resume `s1-pocket` on the same marks and press T twice. After thinning and four years, launch without an objective on Rack 2, cross west and relaunch on Rack 1. Check both tablet sizes. All walks returned and unlocked, with zero player exceptions and no visible HUD clipping. Two interrupted private display runs were repeated. A repeat at 720p confirmed the queued “Mark cleared” notice follows the tick clearing. Existing stripped post-processing warnings remain.
* **Earlier L108 coverage** included 22 walks, registered visits, Inspector changes, tablet interaction, wheel, badge clicks and flat and sloping ring crossings. R1-99 and rivals stayed visible at about 15 m. These broader player checks were not repeated for the text repair. The harness registers walks directly on the real host from `946e48d0f` with disposable data. Browser flow was traced in source only. Other platforms and the complete scenario remain untested.

## Known notes

* **N4** Leaving a free crown alone can leave a rival tick empty. Return remains available.
* **N5** With the tablet up and cursor locked, wheel changes the can while its badge is hidden.
* **N6** Stepping nearer another Crop Tree can switch groups. Aiming at the farther trunk wins.
* **N7** A custom woodland matching the starter recipe exactly can also receive Stage 2 guidance. The Replica is excluded.

L109 · [Check marks](check-marks.jpg) · [Checklist](checklist.jpg) · [Protected](protected.jpg) · [Rack 2 start](rack-two.jpg) · [Rack 1 visit](rack-one.jpg) · [Tablet](tablet.jpg)

L108 · [Opening](intro.jpg) · [Habitat and Inspector](habitat.jpg) · [Woodland Map](return.jpg) · [15 m comparison](rings.jpg)
