# Wave 2 • Trunk moss and woodland floor

The Wave 2 packet authorises the builder and live runner `codex/gpt-6.3-astra/high` at standard speed. This was the executed route, with no delegation. Clean isolated checkout from the fetched and independently approved Wave 1 tip `b921fe96c7349f41f3c00aef965a39574fd0af62`. Fetched main coordination at `bdeb6a324acaf4129c10fb0846faac8b64974360`. Feature branch `feat/unity-trunk-moss-and-varied-floor-20261222`, code tip `969437f304ee6522f7bf88157ebdda782ded8e02`. The external record `commit.txt` identifies the exact replay including this document. Independent review, integration and owner acceptance remain separate.

## Appearance and implementation

- Seven standing bark materials opt into `Spruce.shader` root moss. The existing per-tree bark offset varies its reach in metres above the object pivot. The main light direction favours shaded faces. Two scales of noise and fine moss colour break up the edge, with a fade below 1.18 m. The cutout path used for paint is excluded. Shared materials also affect other displays using this bark. Only the rack walk was qualified.
- `RackRelief.cs` adds meandering, faded plough ribbons, hummocks and lobed root swells on the existing three-step-per-metre mesh. Wheel depressions remain in inferred rack openings. The existing opening heuristic can miss partial or oblique racks. `ForestFloor.shader` uses elevation with offset, rotated textures for ginger-tan litter on rises and darker humus and moss in hollows. The existing clamp gives perceptual roughness 0.85–0.96. No visible tile grid in the inspected views.
- `RackGround.cs` and `WoodlandScatter.cs` favour sheltered locations near flares, hollows and shoulders. The seeded instancing batches reuse cones, twigs, cushions and shortened, widened pieces of the dead branch for bark flakes. Scatter follows the same triangles as the visible surface. Long sticks also sample both ends. `RackStumps.cs` checks twelve points around each stump against the 7 cm model skirt to seat the downhill edge. See `stump-models.txt` for the six measured meshes.
- No new binary assets, GUIDs, scene, prefab, package, simulation, save, movement collider or input changes. The colouring and shade bias are artistic choices. The existing [source and licence record](../../Unity-Visual-Overhaul-20261216/PROVENANCE-AND-LICENCES.md) covers the project litter, scatter, soil, relief and ambientCG Moss002.

## What to check in the player

1. Start a Rack 1 observe walk, look down toward the three nearest Sitka flares and turn toward the pale beech stems. Compare how far the moss reaches up either side. Move across the stand with WASD. Look for low ridges, irregular mounds and clustered debris in the hollows. Walk along the opening to check both shoulders.
2. In a writable marking walk, aim at a close eligible tree. Select C, H or X and left-click. Check the blue Crop, white Habitat and orange Fell strokes separately, clearing between trials. Check guide rings, E inspection, T tablet and Esc return. Read-only registration blocks proposals.
3. For the six-stump test use the mixed fixture below. Inspect the downhill sides of the three clean and three weathered cuts. The fixture supplies species explicitly.

## Timing and contact

These are code-tip samples on Intel UHD Graphics 630, Mesa 26.3.2, Vulkan. Each pair uses the same snapshot data and input sequence in the Wave 1 player and the tuned build. Each fixed view settles for two seconds before eight seconds of unscaled frame intervals. Values are median / p95 in ms. The files `tuned-summary.txt` and `after-summary.txt` give counts and deltas for the code tip and exact replay respectively.

| View | Wave 1, 720p | Wave 2, 720p | Wave 1, 1080p | Wave 2, 1080p |
|---|---:|---:|---:|---:|
| Trunks | 78.42 / 78.74 | 79.67 / 79.93 | 112.13 / 114.43 | 111.70 / 113.85 |
| Roots | 76.32 / 77.25 | 77.85 / 79.15 | 103.25 / 104.43 | 103.61 / 105.71 |
| Litter | 81.72 / 83.37 | 83.36 / 84.87 | 109.17 / 110.47 | 109.88 / 112.01 |
| Along rack | 89.02 / 90.93 | 88.15 / 89.29 | 123.32 / 125.57 | 122.56 / 124.96 |
| Rack shoulder | 81.82 / 83.21 | 80.96 / 82.70 | 107.30 / 109.08 | 107.02 / 108.78 |

The first candidate added 3.2–4.1 ms to the three 720p under-tree medians. To reduce work, rack cones and twigs now receive shade without casting shadows and draw within 7 m. The larger props draw within 13 m. This can make distant scatter appear later. The integrated GPU remains slow. Measurements describe these views and do not establish parity on other hardware or larger stands.

Unity 6000.6.0f1 import and Linux export exited 0 on the code tip. Mono NUnit passed 56/56 with no skips. Both compiler warning lists matched Wave 1 (266 runtime and six editor), with no C# errors, shader errors, shader warnings or observed player exceptions. The 720p pocket test exercised all 13 proposals, including the deliberate Habitat refusal, and completed the four-mark lesson. Blue, white and orange remained distinct.

The 227-stem, 246-stem and 234-stem mixed fixtures had positive minimum stem-centre overlaps of 96.4, 95.6 and 96.4 mm respectively. No elevated scatter pivots were logged. All instance matrix checksums matched between 720p and 1080p within each fixture (33FC2909, A64377C6 and A846EE8B respectively). This is a same-build visual placement comparison only. The six stumps and sampled flares looked seated. Pivot tests and sampled views cannot certify every edge or every unseen stand. A rigid twig may bridge a local depression.

## Evidence and replay

External root `~/CCF-qualification/day-sprint-20261222/wave2-evidence`. Runnable sibling `wave2-linux-player/CCF.x86_64`. `first-build/` retains the initial gate records, `code-tip/` the tuned records, and the root the exact replay. See `gates.log`, `nunit.log`, import and export logs and warning diffs, `checks.txt`, `after-contacts.txt`, `after-layout.txt`, and the source, Linux player and evidence SHA-256 manifests. The first candidate rack 1080p and tuned pocket 720p attempts ended with status 143 for undetermined reasons. Both were excluded and retained in `interrupted/` before successful retries.

Use `before720/`, `before1080/` and corresponding `after` directories for `rack.png` (trunks), `ground.png`, `litter.png`, `detail.png` and `walked.png`. Use `beforeRack` and `afterRack` with the same suffixes for the opening. Use `aftermixed720/stumps.png` and `aftermixed1080/stumps.png` for cuts. The pocket and replicate directories at both sizes hold the live marking evidence including `crop.png`, `habitat.png`, `fell.png`, `rings.png`, `stage4.png`, `plan.png` and `walked.png`.

From the clean feature tip on the qualification host, with its own Library, the adjacent Wave 1 player and warning records, the original reference settings and an idle Unity slot, use a fresh sibling so the earlier runs are preserved. The scripts use private displays, ephemeral loopback fixtures, and a single non-nested lock for each Unity operation.

```bash
set -euo pipefail
D="$HOME/CCF-qualification/day-sprint-20261222"
Q="$D/wave2-evidence"
export E="$(mktemp -d "$D/wave2-replay.XXXXXX")"
mkdir "$E/tmp"
cp "$Q"/{editor.sh,check-stage.sh,verify.sh,RunEditorTests.cs,display-env.sh,compositor.conf,big.sh,player.sh,run.py,walk.py,xdriver.py,v2.json,pair.sh,opening.sh,compare.py,layout.py,gates.sh,views.sh,final-players.sh,final-check.py} "$E/"
sed -i "s/wave2-evidence/$(basename "$E")/g" "$E/editor.sh"
(cd "$D/wave1-evidence" && sha256sum --quiet -c linux-player.sha256)
flock -n /tmp/ccf-unity.lock bash "$E/pair.sh" before
flock -n /tmp/ccf-unity.lock bash "$E/opening.sh" before
bash "$E/gates.sh" | tee "$E/gates.log"
bash "$E/views.sh" after | tee "$E/after.log"
bash "$E/final-players.sh" | tee "$E/final-player.log"
git diff --check b921fe96c7349f41f3c00aef965a39574fd0af62
git status --short
```

The views script runs the matching pair and opening, mixed fixtures and placement comparisons. A private bridge fixture drives a real Linux Player. No physical input, live Management, Windows, audio, save/load, wider gameplay regression or standalone scene claim.
