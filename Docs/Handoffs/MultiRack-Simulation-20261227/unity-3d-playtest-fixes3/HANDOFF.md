# Woodland walk fixes 3

Based on `62f1a3816`. Linux player CCF-S1-20261227-L108-c2530bd uses code `c2530bd9974819265e825988174d4bbdb5911520`. Only this handoff and review images follow the build. Local work, awaiting integration.

## Why Stage 2 went missing

L107 logged `CCF_BRIDGE_STAND rack=1` (Rack 2). The missing objective follows from the 2D source at `946e48d0f`. In `Ui/multi`, the follow-up in `tutorial/lessons/01-reading-releasing.js` needs Rack 1. With Rack 2 still selected, `scenarioWalkStage` in `tutorial/runner.js` returns null. `walk.js` registers that selection. Unity treated this as free play.

* **2D fix still needed.** Select `walkRack - 1` before computing the stage. Use that index for UI, registration and launch. Send `s1-follow-up` for index 0 and retain completion checks.
* **Unity fallback.** On two-rack Year 4 arrivals without an objective, check the host view once for matching session, source, draft revision, starter recipe, economy off and non-Replica badge. Replica shares the recipe. Uncertain matches stay free. Guidance survives refresh without changing permissions or completing an objective.
* The banner tracks feet with boundary hysteresis. From Rack 2 walk west to look. To mark in Rack 1 use Esc, Return to Map, select Rack 1 and walk again. The tablet keeps the card, compacted on the expanded map.

## Walk transitions

| Visible step | Trigger or correction |
|---|---|
| Free | Unrecognised or absent lesson outside the fallback. No tutorial progression. |
| LookAround | Every unmarked first walk explains crowns and Crop Trees. Enter dismisses it. Turning and moving leave it in place. A draft with marks resumes at the first unmet mark condition. |
| FirstInspect → FirstCrop | E on the example changes the inspection hint. Painting directly is allowed. With no suitable example the Crop card invites a choice. |
| FirstRival | A confirmed Crop Tree leads to its host-ranked rivals. Wait for the list or choose another group if none is available. One linked Pending Fell demonstrates release. |
| HabitatInspect → HabitatMark | E on the example changes the hint. The white ring highlights R1-122. Heavy branches are described only when the host reports coarse branching. Missing examples use another suggestion or the general Habitat card. |
| OwnCrop | A protected Habitat Tree and a released Crop Tree lead to two more Crop Trees. A free crown needs no cut. |
| Tablet → TabletInspect → Review | The three Crop Trees, linked rival and Habitat Tree formerly jumped straight to the exit text. Now raise the tablet on this draft, then lower it. Restoring marks never restores a tablet action. Changes invalidate review. Undo and correction recompute the required step. The final card introduces the Woodland Map. |
| HalfCrop | Act 3 stays on one optional checklist. Count current living marks below the midpoint, including restored ones. Ticks show any Crop Tree, one or two host-ranked marked rivals per group, and any Habitat Tree. Undo removes ticks. The card flags an empty Habitat Lens. Spacing is advice. No quota, completion claim or exit block. |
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

* Unity 6000.6.0f1 on Linux, `-runTests -testPlatform EditMode -testFilter 'Rack[A-Za-z]+Tests'` **903/903** and `-runTests -testPlatform PlayMode -testFilter RackWalkPlayTests` **4/4**. Zero compile and shader errors. The pre-fix run at `5948f5cdb` failed both starter arrivals, restored tablet review, 15 m focus and Inspector distance. The Replica control passed. All six pass in the final suite.
* Real Vulkan player, current 2D host from `946e48d0f`, disposable data. At both 1280×720 and 1920×1080, register a fresh `s1-pocket` walk, move before Enter, inspect and keep R1-99, mark R1-93 to fell, protect R1-122, keep R1-110 and R1-72. Check T twice before the exit card. In `s1-replicate`, cycle F, walk and turn with T up, try Tab and B, drag, zoom, pick, pin and clear, then mark R1-57 and undo.
* Execute the starter draft and advance four years. Launch on Rack 2 without an objective, cross west, then relaunch on Rack 1 with and without `s1-follow-up`. Check the banner before moving and after crossing, including with E and T. Repeat the null launch on the Replica for free play. The harness registers each walk directly on the real host. The 2D browser flow was traced in source only. EditMode covered stale revisions and fractional wheel input.
* 22 walks and 144 reviewed PNGs including two extra ring crossings. Real Esc → Return to Map and badge clicks worked at both sizes. All completed walks returned and unlocked, with zero Player.log exceptions. The player still logs the existing stripped post-processing warnings. Three attempts lost the private display. One logged a fatal signal after disconnect. All affected routes were repeated successfully.
* R1-99 and rivals were visible at 14.88 m and 15.05 m. Walk over a dashed ring looking down on the starter and on Rolling Hills. In 16 consecutive samples per terrain at 720p and 12 and 13 in the repeat at 1080p the line stayed on the ground. Some initial 1080p grabs showed horizontal tearing across the whole scene. Repeating with a delay after each frame update showed no ring-specific flicker. No clipping or overlap found in the reviewed HUD states. Hardware outside this Linux setup and the complete multi-year scenario were not tested.

[Opening](intro.jpg) · [Habitat and Inspector](habitat.jpg) · [Woodland Map](return.jpg) · [Checklist](checklist.jpg) · [15 m comparison](rings.jpg) · [Rack 2 start](rack-two.jpg) · [Rack 1 visit](rack-one.jpg) · [Tablet](tablet.jpg)
