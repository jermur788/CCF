# Wave 4 · Later-year rack readability

Feature qualification for independent review. No integration, Windows build or owner acceptance is claimed.

## Source and scope

The packet selected `codex/gpt-6.3-astra/high` for implementation and Linux execution with the owner’s fast-mode override. No delegation. Isolated checkout `t3-3cb567f6-361770f52526bd3b` began clean. Fetched coordination on main at `bdeb6a324acaf4129c10fb0846faac8b64974360` and verified the approved parent `origin/feat/unity-sitka-branching-and-stumps-20261222` at `2967573252860db56d327f366a7465162d333369`. Branch `feat/unity-later-year-3d-readability-20261222` starts there.

- `c1ac310c6f561c4ecc01c46aab44a7f1b444bb13` passes the existing rack relief to the planter. The drop anywhere within a radius is bounded by the radius times the maximum slope of the intersected cells. Both triangles count. The base sinks only as far as required by that conservative bound and its existing burial allowance. The shelter footprint includes the offset stake. Four NUnit cases check the diagonal and grid units.
- `d35388cf54a3e99e2d9e872308a12de4cc330b21` adds soft contact shade to the existing floor vertex colours, stronger under a tube than under a bare stem. The coarse grid can soften or offset the darkest point. No additional shader pass or per-frame placement. Sunlight and branch shadows still come from the standing canopy and URP.
- Positions, plant scale, the inherited 0.4–3.5 m display clamp, active-tube spread, expired artwork and omission of absent shelters remain as before. Deepening the foot can hide a little more of the model below the surface. No changes to gameplay, simulation, growth, expiry logic, saves, colliders, dependencies or scenes. No audio files, audio sources or listeners added.

## Evidence boundary and reproduction

The historical [Year 9 Management record](../../Unity-Visual-Overhaul-20261216/checks/b10/saplings.txt) supplied example heights. The read-only bridge inspection at `origin/integration/2d-sim` commit `85037cb5ee51a8d8baba12e17c27389ad06a5d62` confirmed field names and effective protection handling. No replayable Year 10–30 Management snapshot was found in the checked material. The two Year 20 cases are constructed from the existing 40 m walk fixture. They show rendering of the supplied flags for eight-year shelters. They do not test Management ageing, survival or the eight-year transition.

1. In `later.py`, keep 246 standing trees for Occupied. For Gap, replace 27 east-side trees with their cuts dated Year 16. Use identical saplings and player start (20, 20). In observe mode turn toward positive Z and look slightly down. Compare `eye.png`, look up and right for `canopy.png`, then down for `edge.png` and `floor.png`.
2. Walk forward along the rack. At z 22.8 the left beech (0.806 m) and right oak (0.859 m) are inside active green tubes. At z 25.05 the left oak (0.787 m) and right beech (0.796 m) have no shelters. At z 27.3 the left beech (2.956 m) and right oak (2.644 m) rise past weathered split shelters. Look to each side for the `beech` and `oak` close views with suffixes `Active`, `Bare` and `Expired`. The two shorter protected crowns are hidden inside opaque tubes. No species identification from those tubes alone is implied.
3. For regression, use C, H and X, left-click to propose, right-click to clear, E to inspect, T for the tablet and Esc to exit. Expect 13 proposals per marking run including the Habitat refusal, four completed lesson marks and lease release. Inspect the floor walks, six mixed stumps and the isolated CropInteriorB in the other views.

## Transformed mesh check

The disposable Editor probe uses ForestTest’s spawner, the imported prefabs and the same floor geometry as the player. It reads all three woody detail levels and the lower shelter wall and stake, checking bottom vertices and bottom triangle edges at every grid and diagonal crossing. Between crossings both profiles are linear. The test also checks plant heights, x/z, shelter selection, contact shade registration and absence of enabled colliders. The probe and metadata were removed before export.

The route itself already had positive contact. The first narrow search found no steep sites. The broader search picked 100 steep positions, each with a 3.49 m plant and shelter, alternating species and varying active/expired flags. These are geometry stress tests, sometimes clustered, with identical minima in the two layouts. Counts below are per layout. The 100 sites are deliberately selected and give no estimate of occurrence in play.

| Geometry | Checks | Wave 3 minimum cover (mm) | Wave 4 minimum cover (mm) |
|---|---:|---:|---:|
| Six route stems | 339 | 13.782 | 13.782 |
| Four route shelters | 194 | 11.529 | 11.529 |
| Stress stems | 6,522 | −0.452 | 3.503 |
| Stress shelters | 4,680 | −8.025 | 7.636 |

One stem and 39 shelter bases had exposed edges before the change. All sampled bases are covered after it. Recheck the footprint allowances if either model changes. See `baseline/probe.txt`, `probe.txt`, `contact.txt` and `Wave4Checks.cs`.

## Walking review and performance

Four Wave 3 baseline runs and four code-tip runs exited cleanly. The openings show sky between the crowns and a bright patch with irregular edges, broken by long shadows over the wheel marks and moss. The same view with standing trees is shaded. The fixed lower-centre floor crop (22–78% of width and 55–86% of height) averaged 98.88 against 53.57 at 720p and 98.77 against 53.56 at 1080p on an 8-bit greyscale. This is a screenshot comparison, including changes in nearby scenery, not a light model. The contact shading is subtle in direct light. The short bare beech remains fine at a distance, especially against moss. Approach to inspect. The close views showed no daylight below the bases.

On Intel UHD 630 with Vulkan, the same stationary views settled for two seconds before eight seconds of unscaled frame intervals each. Positions and directions were checked against the frame logs. The walking sections vary with input timing and are excluded. Frame times are high on this integrated GPU. Small differences in single short runs do not establish an improvement or a regression.

| View | Wave 3 median / p95 ms | Wave 4 code tip median / p95 ms |
|---|---:|---:|
| 1280×720 gap eye | 75.18 / 75.47 | 76.29 / 77.28 |
| 1280×720 gap floor | 57.05 / 57.26 | 57.57 / 57.83 |
| 1280×720 occupied eye | 88.74 / 90.27 | 88.30 / 89.48 |
| 1280×720 occupied floor | 72.79 / 73.33 | 72.43 / 72.66 |
| 1920×1080 gap eye | 110.67 / 113.24 | 110.83 / 112.58 |
| 1920×1080 gap floor | 83.92 / 85.33 | 83.98 / 85.60 |
| 1920×1080 occupied eye | 119.87 / 122.06 | 121.30 / 123.51 |
| 1920×1080 occupied floor | 97.43 / 99.75 | 98.17 / 99.61 |

Compare the matching `before`, `trial` and final `portable` directories named for Gap or Occupied and the image height. See `trial-later.txt` for counts.

## Linux checks and exact replay

Unity 6000.6.0f1 imported and exported the code tip successfully. Mono NUnit passed 60/60 with no skips. Both compiler warning lists matched Wave 3 (266 runtime and six Editor), zero C# errors and no shader errors or warnings. The first import after the disposable probe ended during startup with status 137. Cause unknown. The unchanged retry passed. See `interrupted/import` and `progress.txt`. Only known auto-generated settings changes were restored after comparing diffs. The inherited disk guard was set to 5 GiB for this checkout, with monitoring in `disk.csv`. The stage scripts compare drift to the approved Wave 3 code-tip logs. The build reuses one output directory.

External evidence root `~/CCF-qualification/day-sprint-20261222/wave4-evidence`. The adjacent runnable is `final-linux-player/CCF.x86_64`. The first import and mesh reference are in `baseline/`. Code-tip gates are in `code-tip/`. For the exact replay including this document, read `commit.txt`, `nunit.log`, `checks.txt`, `portable-later.txt`, `portable-summary.txt`, `portable-layout.txt`, `portable-sitka.txt` and the individual Player logs. The final set comprises four marking and twelve visual walks. The package step replaces only the local managed debug-symbol path in the game assembly before player testing. Original and portable digests are recorded. The runnable excludes the Burst backup. Check `linux-player.sha256`, `sources.sha256` and `evidence.sha256`. Host-local identifiers in evidence are masked.

From a clean feature checkout on the qualification host with Wave 3 evidence and player present, use a fresh sibling directory and output name to preserve this run. The scripts use private displays, ephemeral loopback fixtures, and non-nested `flock -n /tmp/ccf-unity.lock` operations. The inherited stage checks expect the same host environment.

```bash
set -euo pipefail
D="$HOME/CCF-qualification/day-sprint-20261222"
Q="$D/wave4-evidence"
export E="$(mktemp -d "$D/wave4-replay.XXXXXX")"
mkdir "$E/tmp"
cp "$Q"/{*.sh,*.py,RunEditorTests.cs,Wave4Checks.cs,compositor.conf,v2.json} "$E/"
sed -i "s/wave4-evidence/$(basename "$E")/g" "$E/editor.sh"
sed -i "s/final-linux-player/$(basename "$E")-player/g" "$E"/{release,verify-release}.sh
(cd "$D/wave3-evidence" && sha256sum --quiet -c linux-player.sha256)
(cd "$E" && python3 later.py)
bash "$E/gates.sh" | tee "$E/gates.log"
bash "$E/later.sh" before | tee "$E/before.log"
bash "$E/portable-build.sh"
bash "$E/final-players.sh" | tee "$E/final-player.log"
bash "$E/views.sh" portable | tee "$E/portable.log"
bash "$E/release.sh"
bash "$E/verify-release.sh"
git diff --check 2967573252860db56d327f366a7465162d333369
git status --short
```

For the additional mesh inspection after import, run `flock -n /tmp/ccf-unity.lock bash "$E/probe.sh"` in the clean checkout. The script removes its temporary C# and metadata on exit. Compare settings drift with the import before restoring generated changes. The test scope excludes live Management, owner playtesting, physical input, save/load, Windows and wider gameplay qualification.
