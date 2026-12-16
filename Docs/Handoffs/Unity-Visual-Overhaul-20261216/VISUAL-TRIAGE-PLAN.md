# Woodland walk — ranked visual triage

16 December 2026 · Captured before any change to the forest. Source and context `bdeb6a324acaf4129c10fb0846faac8b64974360`.

## What the camera showed

I started a fresh Scenario One in the enabled ForestTest scene in Unity 6000.6.0f1, URP 17.6.0. The player camera at walking height looked along the track, up through the sprays, down at P0910 and across the headland. A second look towards the west boundary and from the south approach exposed the wall treatment. The approach is an inspection viewpoint past the gate blocker. The other views are inside the stand.

The strongest giveaway is repetition at head height. Neighbouring spruces have the same tiers of straight, bare spokes and flat combs of needles. In shade they merge into a dark screen. The bark image has detail, but its assigned 2048² normal map contains just one RGB value. The existing roughness image is also uniform. The crown against the sky has hard, crawling edges. The road reads as a bright orange strip with cut edges against dark, blurry soil. Flat green flecks and oversized red mushrooms catch the eye. Looking out reveals tall blank green walls. The sky is a solid blue and distant stems have almost the same contrast as the closest ones.

## Work in this order

| Rank | Change and source | Hands-on estimate | Payoff to check in the same views |
| --- | --- | --- | --- |
| 1 | Reuse the locked Sitka Pass 7 mesh and spray set on unpruned plantation trees. Compare the archived CC0 ambientCG Bark 006 colour, normal and roughness against the CCF bark. Use stable tree-ID rotation and tint, double-sided cutouts and preserved mip coverage. | 65–100 min | Clearer lines between trunks, root flare, tactile bark and legible, asymmetrical crowns. Check the stem join, marks, pruning and cost before reducing any distant foliage. |
| 2 | Reuse the approved Sitka Ground Litter matte maps and micro-relief. Blend the track and clearing into that surface along their existing footprint. | 35–55 min | Remove the abrupt orange strip and dark repeating carpet across the lower half of the walking view. Keep the walking surface and rack geometry intact. |
| 3 | Instance the workshop cones, twigs, litter and moss. Review the existing CCF understorey and keep real cut stumps, brash and regeneration tied to their game states. | 25–45 min | Nearby objects give a reliable sense of scale, soft verges and contact with the soil without obscuring a route or pretending a cut has happened. |
| 4 | Dress the boundary with the locked earth and stone bank and spring hawthorn where exposed. Check the existing broadleaf stages against the woodland view. | 30–55 min | An irregular Irish field edge and a recognisable gateway replace the blank walls. Preserve the gate opening and collision shapes. |
| 5 | Reuse Unity daylight, sky, ambient lighting, shadow and fog controls. Tune on the finished materials. | 15–30 min | Sunlit patches, cooler readable shade, a graded sky and a gentle fall in contrast with distance. Keep nearby marks and distant silhouettes visible. |

These are initial estimates, excluding import, profiling and the Windows build. All five candidates use local sources. No new art download is needed at triage.

## What to leave out

Year zero contains 806 pole and 538 first-thinning Sitkas. Do not mix in ornamental oak, beech, seedlings or cut stumps to make screenshots busier. Leave unrelated scenario art and protected reference data alone. Skip new modelling, texture painting, wind systems, post-processing stacks, package upgrades and a terrain conversion. Keep the existing tree proxy, branch records, pruning and save logic. Compare actual walking, canopy and headland frame times at fixed 1280 × 720, 75° vertical field of view, in the same PC quality setting. Judge any detail reduction against both the measured cost and moving silhouettes.

## Baseline cost

The clean graphics run on a GTX 980M averaged 12.20 ms on the track, 27.97 ms looking into the crowns and 32.22 ms looking in from the headland. The 95th percentiles were 17.44, 52.43 and 49.10 ms respectively. The headland and upward sweep are the stress cases. The probe submitted one camera render per Play Mode frame, warmed 36 frames and sampled the next 180 per route. See [the unedited baseline](before-after/before/) and [the sample summary](frame-times/before.txt). The additional views in the pose log are retained with the full run outside Git.
