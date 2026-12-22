# Task 2 · Forest floor for the 3D rack walk

Implementation and Fedora 45 qualification on 22 December 2026. Ready for independent review. No integration, owner acceptance, PR or Windows build.

The clean isolated branch `feat/unity-forest-floor-overhaul-20261222` starts at the approved Task 1 remote tip `374bb240c85a814dd98b31e87db0afe2fd79d1a7`. Live main coordination at start was `bdeb6a324acaf4129c10fb0846faac8b64974360`. The owner selected the available native builder and live runner `codex/gpt-6.3-astra/high` for direct access to Unity and the GPU. The executed route matched. One writer, independent Library, serial Unity lock, no delegation. Code tip `3115bfbf7c4942e999370bc95e4b01636f576963`. The final replay records the commit containing this handoff in `commit.txt`.

## What to look for

Start an observe walk in Rack 1. Look down at the nearest root flare, move sideways with A or D and walk east with WASD toward the open rack around x = 20 m in the two-rack fixture. Look north along it, walk through both wheel depressions, then look back toward the shaded trees. Check the soft irregular transition from pressed soil into needles, damp patches, small cones, moss cushions and crossed sticks. Trunks should enter the hummocks, stumps should sit on the surface and nothing on the floor should block the player. In a marking walk aim at a nearby stem, mark with C and X on different trees, inspect with E, open and close the tablet with T, then return through Esc. Check that the guide rings follow the surface and that movement and marking still work.

## Rendering and limits

- RackRelief builds the existing three-step-per-metre grid before stumps and saplings request heights. It mixes the relief map with noise, depresses paired wheel marks and raises a minimum surface under root flares. Height queries interpolate the rendered triangles along their actual diagonal. Movement still uses the original level collider. The relief is visual and does not change aim, tree placement, save data or simulation.
- RackGround receives stand limits and delivered stems only. The visual approximation uses uninterrupted 4–8 m gaps along either axis with at least four stems on each side. The fixture opening is at x = 20.019 m. A partial buffer, clearing, oblique or custom layout can hide a rack or produce a false one. This carries no authority for planning or ecological state.
- The rack grid selects the new shader blend through the second UV component. Two rotated needle samples, humus, bark fragments, soil, three scales of relief and local moss stamps break up repetition. The shared floor shader clamps smoothness to 0.04–0.15 (perceptual roughness 0.85–0.96), including scatter, pasture and standalone floor. The standalone placement path is unchanged. Standalone scenes were not visually qualified.
- The visual seed is local. Cones and twigs draw within 10 m, dead branches, broken ends and cushions within 17 m, using the existing instancing batches of at most 500. The pivots follow triangle heights, with a small burial allowance and slope estimated across each footprint. A rigid twig may bridge a hollow. No proof of every vertex touching the surface, no GPU counter trace or performance claim for larger stands.
- All inputs already shipped in the project. [Provenance and hashes](../../Unity-Visual-Overhaul-20261216/PROVENANCE-AND-LICENCES.md) cover the CCF commercial grant for procedural Sitka litter, relief, scatter FBX and atlas, the existing forestry soil image and ambientCG Moss002 under CC0 1.0. No external downloads, new binary assets, licence changes, package, scene, prefab or material edits. Relief, visibility and scatter density are artistic choices.

## Evidence and comparison

The external evidence root is `~/CCF-qualification/forest-floor-overhaul-20261222`. The Task 1 source and Linux Player manifests were checked before the baseline. Use these matching subdirectories for both 720 and 1080 suffixes.

| View | Task 1 | Task 2 | Files |
|---|---|---|---|
| Under trees, four fixed tutorial bearings | before720, before1080 | after720, after1080 | ground.png, litter.png, detail.png, walked.png |
| Looking along the opening | beforeRack720, beforeRack1080 | afterRack720, afterRack1080 | rack.png, ground.png, detail.png, walked.png |

The second camera fixture widens the occupied bounds solely to start the eye over the opening, with the original 246 delivered stems. The first uses the 227-stem tutorial fixture. Both use an isolated loopback service, private KWin/XWayland, XTest and Intel UHD Graphics 630 Vulkan. Each fixed view settles for two seconds then logs eight seconds of on-foot frame intervals before capture. The driver compares input sequences, trees and bounds, checks motion, dispatch counts, contact diagnostics, exits, cursor release and a single unlock. These are diagnostic frame times including logging, with one window per view. Lower is better. Performance remains slow.

Code-tip sample from `chips-summary.txt` at `3115bfbf`, before this Markdown-only commit. The corresponding runs use `chips` in place of `after`. The final builder replay of the same code writes `after-summary.txt`. Both files include counts and p95 for all ten windows.

| View | Task 1 median ms | Task 2 median ms | Task 1 p95 ms | Task 2 p95 ms |
|---|---:|---:|---:|---:|
| 1280×720 ground | 78.66 | 80.90 | 79.08 | 81.67 |
| 1280×720 along rack | 88.61 | 89.04 | 90.44 | 91.21 |
| 1920×1080 ground | 101.76 | 106.51 | 103.37 | 108.37 |
| 1920×1080 along rack | 120.86 | 122.21 | 122.81 | 123.63 |

The code tip passed 49/49 NUnit tests, Linux import and export with zero C# errors and no new compiler warnings. See `code-tip/`. No shader errors or Player exceptions were observed. On both fixtures the minimum stem-centre contact was +0.0699 m and zero generated scatter pivots were above the mesh. The first Game camera submitted instanced draws for all ten intended mesh variants. The duplicate runs returned matching first-draw counts. The six-stump fixture included three mossy stumps with no model fallbacks. Sampled views showed no detached trunks, stumps or suspended scatter.

The first import caught a missing System qualifier on the diagnostic, now fixed. The first render showed needle stretching and overly uniform dark wheel marks. The second showed a hard-edged litter patch on moss. See `candidate720/detail.png`, `candidateRack720/rack.png`, `refined720/detail.png` and `chips720/detail.png` for the iterations. The final placement leaves mesh slot 6 unused. One early 1080p run ended with status 143 and one intermediate export startup with 137. Cause undetermined. Excluded and preserved in `interrupted/`, with successful clean retries.

## Qualification and replay

Check the evidence root for `commit.txt`, `sources.sha256`, `gates.log`, `import.log`, `export.log`, `nunit.log`, `final-player.log`, `contacts.txt`, `after-summary.txt`, `checks.txt` and the build, linux-player and evidence SHA-256 manifests. The runnable `linux-player/` omits Unity backup files. Each capture directory has its own `Player.log`, `input.jsonl`, `snapshot.json`, `bridge.jsonl`, cursor and exit records. For stumps see `aftermixed720/stumps.png`. For regression coverage see `observe720/`, `mark720/`, `observe1080/` and `mark1080/`, especially `inspect.png`, `plan.png`, `walked.png` and the live `stage4.png`. The tutorial runs check the empty observe draft and all 13 live proposals, including the deliberate Habitat refusal.

The baseline and the candidate use software audio fallback in the private display. No physical input, speaker, live Management, Windows, save/load, old-world or full simulation regression claims. Verification uses the supplied Task 1 fixture. No permanent verification scripts were placed under Assets.

To repeat on the qualification host, inspect the external scripts first. Start in the clean feature checkout with its own Library, the original Task 1 evidence and sibling warning reference present, an idle Unity slot, and free space for a build and captures above the 8 GiB abort floor. Use the installed 6000.6.0f1 Hub Flatpak Editor, its bundled Roslyn and Mono, and the same Intel Vulkan driver. Each run gets a private display and an ephemeral loopback port. The checker compares known generated settings diffs before restoring them.

```bash
set -eo pipefail
Q="$HOME/CCF-qualification/complete-3d-tutorial-20261222"
F="$HOME/CCF-qualification/forest-floor-overhaul-20261222"
export E="$(mktemp -d "$F-replay.XXXXXX")"
mkdir "$E/tmp"
cp "$F"/{editor.sh,check-stage.sh,verify.sh,RunEditorTests.cs,display-env.sh,big.sh,player.sh,run.py,walk.py,xdriver.py,v2.json,pair.sh,opening.sh,compare.py,gates.sh,final-players.sh,final-check.py} "$E/"
sed -i "s/forest-floor-overhaul-20261222/$(basename "$E")/g" "$E/editor.sh" "$E/display-env.sh"
test -z "$(git status --porcelain)"
sha256sum --quiet -c "$Q/sources.sha256"
(cd "$Q" && sha256sum --quiet -c linux-player.sha256)
flock -n /tmp/ccf-unity.lock bash "$E/pair.sh" before
flock -n /tmp/ccf-unity.lock bash "$E/opening.sh" before
bash "$E/gates.sh" | tee "$E/gates.log"
bash "$E/final-players.sh" after | tee "$E/final-player.log"
git status --short
```
