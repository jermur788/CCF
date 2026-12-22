# Wave 3 · Sitka branching and stump contact

Linux feature qualification for independent review. This work has no integration or owner acceptance claim. The packet assigned the builder and live runner to `codex/gpt-6.3-astra/high` with the fast-mode override. No delegation.

## Traceability

- Fetched and checked the independently approved Wave 2 parent `71c9e70da75c4935e2f6f65625d2c01c547a4791` and coordination on main `bdeb6a324acaf4129c10fb0846faac8b64974360`. Clean isolated checkout `t3-2a397009-2d80fee2329ce18b`. Branch `feat/unity-sitka-branching-and-stumps-20261222`, asset commit `18257162eb6bd0c4be098f1e80e672b45e7688e4`. The external `commit.txt` records the exact replay tip including this handoff.
- Only `Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior-b.fbx` was restored from `feat/unity-tree-branching-parity-20261222` at `0172d74b01cd5a25e8286965f057c382415dbc6b`. Blob `f7dc76012e030dc2e0ecef681601f60efd7c53cd`, 670,108 bytes, SHA-256 `8fdccf7af41955ca00ca9497960c833af1f3c4abe649c1d5a0e0b9fc54404f66`. Unchanged metadata blob `0d0757773bde3ee689d61ec31fa47ff4228a6886` preserves GUID `07ba59d2bf2e2039980bf589ea5d5503`.
- Source record at that source commit, `Docs/Handoffs/Tree-Branching-Parity-20261222/BRANCHING-PARITY-REPORT.md`. Original CCF B13 geometry with ten irregular primary remnants replacing the five tiers of 27 repetitive branches. The source report documents the retained crown, original bark surface and workshop checks. Existing needle atlas and CC0 Pine Bark usage are covered by the [rights audit](../../Unity-Visual-Overhaul-20261216/windows/RightsAudit.md). No embedded textures, new dependencies, sound assets, audio sources, listeners, gameplay, scene, prefab, package or settings changes.
- Unity 6000.6.0f1 imported both mesh references at unit scale with a zero pivot. The trunk spans −0.2000 to 22.0200 m. The crown spans 9.1355 to 22.0139 m. The first disposable check incorrectly expected identical top heights within 1 mm. Its log is in `diagnostic/`. The corrected check keeps the trunk height assertion and checks the crown separately. The two renderers in a single tier use Spruce bark with root moss enabled, deadwood, branch and foliage with 1,184 / 1,292 / 1,641 / 7,538 triangles respectively. Total 11,655, unchanged. See `probe.txt`. The temporary Editor check and its metadata were removed before the final gates.

## What was measured

The six-cut fixture uses explicit species IDs, 35 cm diameters, and cuts aged zero and four years, respectively. The Editor check recreated the 234-stem snapshot through the existing rack floor and stump placement code. For each transformed skirt it evaluated all 88 perimeter vertices and every crossing of a grid line or triangle diagonal. Between crossings both height functions are linear. The minimum over all 632 evaluations was positive. Standing-stem centre overlap alone would not prove this.

| Species | Clean minimum burial (mm) | Mossy minimum burial (mm) |
|---|---:|---:|
| Sitka spruce | 28.720 | 54.547 |
| European beech | 35.988 | 35.662 |
| Sessile oak | 25.634 | 58.626 |

In both 1280×720 and 1920×1080 player captures the clean collars enter the litter and the green patches follow the weathered flares, without daylight at the ground. No change to `RackStumps.cs` was warranted. This verifies these placements. Other slopes and diameters remain untested. The linked data may omit species and then uses the existing Sitka fallback. These fixtures supplied all three species. A standing stem obstructed the first reverse approach, so the final route walks around it.

## Live comparison and review steps

1. Use the private rack fixture in observe mode. In the 102-tree comparison snapshot, Rack 1 Tree 31 (`MA-A-0031`, 17.393 m, DBH 26.1 cm) is the only `CropInteriorB`. Its source size, ID and form are retained, positioned at (10, 0, 23.2) with CropInterior on the left and CropReleased on the right. Check `snapshot.json`, the first `CCF_RACK_SAMPLE`, `CCF_RACK_SITKA_FORMS` and the on-screen tree label. The initial player position is (10, 20) facing positive Z. Look up, then move right and turn back toward the trunk.
2. Compare `beforeSitka720/` and `beforeSitka1080/` with the corresponding `trialSitka` and final `portableSitka` folders. Use `eye.png`, `limbs.png`, `side.png`, `profile.png`, `moss.png` and `crown.png`. On the asset commit the regular spiked rings visible on Wave 2 are gone at both sizes. Short irregular pieces remain. The stem reads continuously into the canopy and the moss still meets the flare. The precise tree in the original playtest is unknown.
3. For the mixed thinned rack, walk toward the cuts, look down and turn to each side. Check `trialmixed720/`, `trialmixed1080/` and the matching final `portablemixed` folders, especially `stumps.png`, `close.png`, `clean.png` and `mossy.png`. Left to right the front view shows clean Sitka, beech, oak, then the weathered versions in that order. Expect six cuts, three weathered, zero fallbacks.
4. In the marking runs, use C, H and X with left-click to mark, right-click to clear, E to inspect, T for the tablet and Esc to return. The replay checks 13 proposals per walk, including the deliberate Habitat refusal and completion of the four-mark lesson, followed by lease release.

The fresh asset-commit import and Linux export exited 0. Mono NUnit passed 56/56 with no skips. Both compiler warning lists matched Wave 2 (266 runtime and six editor), with no C# errors or shader errors or warnings. The two Wave 2 and four Wave 3 focused walks exited 0 with no Player.log exceptions. The fixed upward view measured unscaled frame intervals for eight seconds after two seconds to settle on Intel UHD 630, Vulkan. The integrated GPU is slow. These short measurements cannot establish performance on other hardware.

| Resolution | Wave 2 median / p95 (ms) | Wave 3 asset commit median / p95 (ms) |
|---|---:|---:|
| 1280×720 | 80.16 / 81.27 | 80.35 / 81.71 |
| 1920×1080 | 131.90 / 133.44 | 132.26 / 134.32 |

## Evidence and exact replay

The external root is `~/CCF-qualification/day-sprint-20261222/wave3-evidence`. The runnable sibling is `wave3-linux-player/CCF.x86_64`. See `code-tip/` for the first gates and the root for the exact replay of this handoff. See `trial-sitka.txt` and `portable-sitka.txt` for direct comparison against the Wave 2 player. The five additional fixed rack views use the archived Wave 2 portable samples with matching inputs and snapshots in `portable-summary.txt`. The final four marking and eight visual runs are recorded in `checks.txt`, `progress.txt`, `portable-layout.txt` and the individual player logs. The inherited portability step replaces only the local debug symbol path in the managed game assembly before player testing. See `portable-symbols.txt`, `original-build.sha256`, `build.sha256`, `linux-player.sha256`, `sources.sha256` and `evidence.sha256`.

From the clean checkout on the qualification host with the Wave 2 player, warning records and original reference settings in place, use a fresh directory to preserve the evidence. Use a fresh sibling destination for the replay package. The scripts use private displays, ephemeral loopback fixtures, and one non-nested Unity lock per operation.

```bash
set -euo pipefail
D="$HOME/CCF-qualification/day-sprint-20261222"
Q="$D/wave3-evidence"
export E="$(mktemp -d "$D/wave3-replay.XXXXXX")"
mkdir "$E/tmp"
cp "$Q"/{*.sh,*.py,RunEditorTests.cs,Wave3Checks.cs,compositor.conf,v2.json} "$E/"
sed -i "s/wave3-evidence/$(basename "$E")/g" "$E/editor.sh"
sed -i "s/wave3-linux-player/$(basename "$E")-player/g" "$E/release.sh"
(cd "$D/wave2-evidence" && sha256sum --quiet -c linux-player.sha256)
bash "$E/gates.sh" | tee "$E/gates.log"
bash "$E/sitka.sh" before | tee "$E/before.log"
bash "$E/portable-build.sh"
bash "$E/final-players.sh" | tee "$E/final-player.log"
bash "$E/views.sh" portable | tee "$E/portable.log"
bash "$E/release.sh"
git diff --check 71c9e70da75c4935e2f6f65625d2c01c547a4791
git status --short
```

The optional mesh inspection uses `flock -n /tmp/ccf-unity.lock bash "$E/probe.sh"` after an import, with the disposable copy removed on exit. Compare any generated settings diff with the import record before restoring it. The standalone player uses a bridge fixture. No live Management, Windows, physical input, save/load, wider gameplay regression or audio qualification.
