# Independent review of woodland detail and defective Sitka

Reviewed `a9c7f219af8f4ecf5a92b84e4247f716f4f1bf9c` against `ef5a629831af0e486ab23951a45b37730ad92b85`. No blocking finding.

## Independent player checks

I drove the supplied Linux player at 1280×720 on a private display using the evidence walk driver, simulated Management bridge and keyboard and mouse input. Evidence is under the separate qualification folder in `review/runs/`.

- **Mixed generations.** In `legacy`, start with the short Year 20 fixture, remove the form field from the CropInterior variants and keep explicit defects. The log shows 16 B11 Wolf, three B11 Forked and one B11 ForkedB alongside seven Coarse Wolf and nine Low Fork. I aimed at tree 35 (9 m ForkedB) with H and tree 40 (5 m Wolf) with X. Both clicks produced accepted proposals for the intended IDs. The green Habitat ring, canister, minimap and draft counts responded. Walking into the gap gave the same layout 91D0F7DC as the supplied short fixture.
- **Invalid input.** In `mixed`, alternate missing CropInterior fields with the unrecognised value `wolf ` including a trailing space. The player stopped the walk with a FormatException notice before the first frame and the driver reported early exit. This is the existing strict validation path. Explicit null, blank and non-string values also fail validation by inspection. Only absence selects the historical fallback.
- **Sparse stands.** In `sparse0` and `sparse1`, keep zero or one tree from the Year 0 fixture. Giving the lone beech a Wolf field still produced BeechCropB and no Sitka. Both sparse walks and the mixed-generation walk exited 0 with one unlock each and zero exceptions. No player or private display remained and the lock was free.
- I inspected full-size eye-level captures including my two marks, gap and empty stand, and the supplied north rack, close bramble and mature Wolf stem views. I saw clear wheel tracks, grounded bases and visible root moss. The supplied three marking runs record 15 acceptances and three Habitat protections across both resolutions.

## Findings

1. **Note — small Wolf paint can be hidden.** Reproduce with the second mark above from (11.6, 15), looking at 0.6 m. In `legacy/0040.png` the lower branches obscure the orange stroke from this angle. The target, ring, map symbol and accepted Fell status remain clear. This matches the disclosed short-tree limit.
2. **Note — very open stands fill densely.** Reproduce with the two sparse fixtures above. An empty 48 × 44 m stand produced 3,392 clumps and no loose pieces. One beech produced 3,375 clumps and two pieces. The visual rule interprets fully exposed ground as open canopy without requiring evidence of prior cutting. These synthetic extremes are outside the closed Year 0 and thinned Year 20 performance comparison.
3. **Note — layout digest omits appearance.** In `RackUndergrowth.Layout`, compare two sites with identical transforms but different kind or style. Only matrix entries enter the digest, so swapping a fern for bracken at the same transform would preserve it. The required placement repeatability check covers transforms. Species counts and rendered views provide separate evidence. Including kind and style would strengthen future appearance checks.

## Diff and evidence checks

- Reviewed the 93-file delta, including runtime paths, tests, prefab bindings, import settings and handoff. All 24 model and texture hashes matched the manifest. The two trimmed trees use the existing height, crown and DBH fit. The 18 mm figure describes the source rim. Actual cover varies with scale and raised relief. On short forks the diameter curve clamps below the split. Bark colliders use fitted geometry with capsule fallback. Fitted meshes are destroyed on teardown, the camera callback unsubscribes on disable, and batches are reused. The bridge exits the process after a walk.
- Checked instancing, distance and shadow limits, two-sided alpha cutout, normal sampling, linear normal and metallic maps, sRGB colour, mipmaps and matte settings. The post-processing shader notices also occur in the base player. No package, settings, audio, licence file or other fence change. Diff whitespace, privacy and racks wording checks found no issue. Commit trailers use the requested service attribution.
- Inspected NUnit XML (60/60 base and 90/90 final, none skipped), identical warning lists and the rule-break records. All twelve mutations were caught including the rerun after adding the narrow-opening case. Tests check actual prefab choice, fitted rim contact, sampled rotated feet on slopes, crown and light exclusion, positive edge population, wheel clearance and deterministic transforms. Out-of-bounds canopy samples count as shaded and the bank margin excludes edge roots. The ten supplied final walks all exited cleanly. Their smallest logged clearance after subtracting reach was 7 mm. Standard Year 20 repeated 116 plants and 475 pieces, closed Year 0 zero and 509.
- Recomputed both timing tables from the run summaries. Matched snapshots apart from walk identity and checked positions and headings within 0.01 across pairs. The two-repeat set has identical Assets to the reviewed commit. Its largest relative median cost was 7% on the 720p Year 20 rack. The exact-commit single pair at 1080p Year 20 rack went from 63.5/67.5 to 65.5/116.7 ms median/p95. The spike is visible in the evidence and its cause is unresolved. These GTX 980M figures do not establish integrated-GPU performance.

I did not repeat the Editor import, NUnit, mutations, build or timing runs. I sampled screenshots and did not independently measure camera pitch, profile native memory, test Windows or integrated graphics, connect to live Management or perform owner acceptance.

APPROVED
