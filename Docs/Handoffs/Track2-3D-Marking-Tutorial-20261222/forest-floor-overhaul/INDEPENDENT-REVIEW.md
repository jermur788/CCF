# Task 2 · Forest Floor Overhaul — Independent Review

## Review Metadata

- **Reviewed branch:** `feat/unity-forest-floor-overhaul-20261222`
- **Reviewed SHA:** `3a7bdcbbd2357e872b54ce928e9185207ba04c66` (code tip `3115bfbf7c4942e999370bc95e4b01636f576963`)
- **Comparison base (approved Task 1):** `374bb240c85a814dd98b31e87db0afe2fd79d1a7`
- **Review branch:** `review/unity-forest-floor-overhaul-20261222`
- **Review date:** 2026-12-22
- **Reviewer route:** requested Gemini 4 Neon (independent review), executed `antigravity/gemini-4-neon/medium`
- **Evidence root inspected (read-only):** `$HOME/CCF-qualification/forest-floor-overhaul-20261222`
- **Independent verdict:** **APPROVED**

## Integration Decision

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 ACCEPTANCE (Task 2 bounded forest floor overhaul scope)
Reviewed branch: feat/unity-forest-floor-overhaul-20261222
Reviewed HEAD: 3a7bdcbbd2357e872b54ce928e9185207ba04c66
Base compared: 374bb240c85a814dd98b31e87db0afe2fd79d1a7
Reasons:
- All 7 changed files fall strictly inside the authorised floor/terrain/shader/scatter scope under Assets/ForestPrototype/** plus the designated handoff.
- Source code, shader math, and matched 1280x720 and 1920x1080 Linux Player captures confirm uneven woodland micro-relief, paired wheel depressions along racks, subtle root mounds with zero floating trunks/stumps/scatter, matte multi-layer Sitka needle/humus/moss blending (roughness 0.85-0.96, zero plastic sheen), and deterministic GPU-instanced scatter reusing shipped assets.
- Independent Linux Player replays on private KWin/XWayland under /tmp/ccf-unity.lock reproduced deterministic diagnostics (minStemContact=+0.0699 m, elevatedPivots=0, 10 active instanced mesh variants), comparable walking frame rates (+1.16% to +2.84% median ms vs Task 1 baseline), grounded stumps, 1-stem fallback safety, and full live marking/inspect/tablet/walk regression with zero exceptions or shader errors.
Required fixes / remaining gates:
- None blocking for Task 2. Integration, owner playtest acceptance, standalone scene visual checks, and Windows builds remain separate downstream gates.
```

## Scope and Diff Audit

Compared `374bb240c85a814dd98b31e87db0afe2fd79d1a7..3a7bdcbbd2357e872b54ce928e9185207ba04c66` (`7 files changed, 324 insertions(+), 24 deletions(-)`):

- `Assets/ForestPrototype/Art/WoodlandUpgrade/Shaders/ForestFloor.shader` — multi-layer matte rack litter/humus/bark/moss blend, pressed rack tracks, smoothness clamped to `0.04..0.15` (perceptual roughness `0.85..0.96`).
- `Assets/ForestPrototype/Bridge/RackGround.cs` — passes delivered stems to `WoodlandFloor.Enclose` and keeps moss cushions off racks (`Distance(p.x, p.z) < 0.3f`).
- `Assets/ForestPrototype/Bridge/RackRelief.cs` (+ `RackRelief.cs.meta`) — 3 steps/m visual surface with micro-relief, paired rack wheel depressions, stem root mounds, exact triangle-diagonal barycentric `Height(x, z)`, and optional `CCF_LOG_WALK_FRAMES=1` contact diagnostic.
- `Assets/ForestPrototype/WoodlandFloor.cs` — wires `RackRelief` into `SurfaceHeight`, grid construction (`uv.y = 1` on racks), and `WoodlandScatter.PlaceLitter`.
- `Assets/ForestPrototype/WoodlandScatter.cs` — deterministic local `System.Random(71203)`, clustered litter/twig/cone/branchlet/moss placement with secant-slope seating and burial allowance, GPU instancing (`Graphics.RenderMeshInstanced`, max batch 500, 10 m / 17 m culling), and pivot-elevation diagnostic.
- `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/forest-floor-overhaul/IMPLEMENTATION.md` — implementation and qualification record.

No standing tree models/branching, HUD/tablet/tutorial scripts, Unity scenes, prefabs, materials, `ProjectSettings`, `Packages`, or `Tools` were modified. No new binary assets or external dependencies were added. `sources.sha256` and `linux-player.sha256` both verified cleanly against the checked-out commit and supplied Linux Player build.

## Checks Performed

### 1. Static & Code Review (`3a7bdcbbd2357e872b54ce928e9185207ba04c66`)
- Verified `RackRelief.Height(x, z)` barycentric weights match the southwest-to-northeast triangle diagonal in `WoodlandFloor.AddGrid`.
- Verified `RackRelief.Root(p, dbh)` guarantees every vertex within `foot = dbh * 0.0075 + 0.5` m (exceeding one grid diagonal) is at least `p.y + 0.012` m, preventing floating trunks.
- Verified `RackRelief.FindOpenings` handles stands with fewer than 8 stems without index errors.
- Verified `ForestFloor.shader` uses two rotated non-commensurate needle scales (`0.197`, `0.277`) plus three `_Relief` noise scales (`p/20`, `p/7.7`, `p/2.91`), leaves the non-rack `Litter` albedo path unchanged, and clamps `surface.smoothness` to `[0.04, 0.15]` (perceptual roughness `0.85–0.96`).
- Verified `WoodlandScatter` consumes only its local `System.Random(71203)` and does not touch `UnityEngine.Random` or ecological simulation RNG; `Place` (standalone path) is unchanged.

### 2. Inspection of Existing Qualification Evidence
- Verified `$HOME/CCF-qualification/forest-floor-overhaul-20261222/sources.sha256` and `linux-player.sha256` (`OK`).
- Inspected `IMPLEMENTATION.md`, `after-summary.txt`, `checks.txt`, `contacts.txt`, and `nunit.log` (49/49 passed, 0 failed, 0 skipped).
- Visually compared matched Task 1 vs Task 2 screenshots at both 1280×720 and 1920×1080:
  - `before720/{ground,detail}.png` vs `after720/{ground,detail}.png`
  - `beforeRack720/rack.png` vs `afterRack720/rack.png`
  - `before1080/ground.png` vs `after1080/ground.png`
  - `beforeRack1080/rack.png` vs `afterRack1080/rack.png`
  - `afterRack1080/ground.png`, `after1080/litter.png`, `aftermixed720/stumps.png`, `mark1080/stage4.png`
- Confirmed matte rich Sitka needle litter, dark damp humus, irregular moss patches, soft compacted wheel depressions along racks, grounded trunks/stumps/scatter, and no repeating grid or plastic sheen.

### 3. Independent Linux Player Execution (Private KWin/XWayland)
Executed the supplied Linux Player (`$HOME/CCF-qualification/forest-floor-overhaul-20261222/linux-player/CCF.x86_64`) in a separate temporary directory (removed after inspection) on private KWin/XWayland under `flock /tmp/ccf-unity.lock` using ephemeral loopback ports only, without disturbing the desktop or prior evidence:

| Run | Resolution & Mode | Result | Key Diagnostics / Timings (vs Task 1 baseline) |
|---|---|---|---|
| `rev720` | 1280×720 observe floor/litter | PASS (exit 0, cursor free, 1 unlock) | `rack` 79.73 ms median / 79.97 ms p95 (+2.05%); `ground` 80.77 / 82.58 ms (+2.68%); `litter` 87.17 / 88.59 ms (+2.43%); `minStemContact=0.0699`, `elevatedPivots=0` |
| `revRack720` | 1280×720 observe along rack | PASS (exit 0, cursor free, 1 unlock) | `rack` 90.53 ms median / 92.38 ms p95 (+2.17%); `ground` 83.17 / 84.41 ms (+2.84%); `minStemContact=0.0699`, `elevatedPivots=0` |
| `revRack1080` | 1920×1080 observe along rack | PASS (exit 0, cursor free, 1 unlock) | `rack` 122.45 ms median / 123.97 ms p95 (+1.32%); `ground` 106.69 / 108.45 ms (+1.16%); `minStemContact=0.0699`, `elevatedPivots=0` |
| `revmixed720` | 1280×720 mixed species + 6 stumps | PASS (exit 0, cursor free, 1 unlock) | All 6 stumps (3 fresh, 3 mossy) seated cleanly on relief; guide ring follows surface; `elevatedPivots=0` |
| `revsingle720` | 1280×720 1-stem edge case | PASS (exit 0, cursor free, 1 unlock) | `CCF_RACK_RELIEF x= z= minStemContact=0.0791`, `elevatedPivots=0`; zero spurious racks, matte surface even in direct sunlight |
| `revmark720` | 1280×720 full marking tutorial | PASS (exit 0, cursor free, 1 unlock) | All 13 proposals matched (including `HabitatTreeRetained` refusal), inspect (`E`), tablet (`T`/`G`/`B`), HUD cycles (`R`), walking, and `Esc` return succeeded |

All 6 runs recorded zero Unity exceptions, zero shader errors, and identical deterministic instanced counts `[23, 23, 29, 160, 160, 173, 0, 271, 11, 13, 13]` on the full fixture.

## Findings

### Blockers
None.

### Optional / Non-Blocking Notes

1. **[Low / Optional Note] Heuristic axis-aligned rack detection (`RackRelief.FindOpenings`)**
   - **Reviewed SHA:** `3a7bdcbbd2357e872b54ce928e9185207ba04c66`
   - **Detail:** `RackRelief` infers rack centres from uninterrupted 4–8 m axis-aligned gaps in delivered stem coordinates with at least 4 stems on each side. Oblique racks, partial buffers, or internal clearings could miss a rack or produce an unintended track.
   - **Reproduction:** Inspect `Assets/ForestPrototype/Bridge/RackRelief.cs` (`FindOpenings`); also disclosed in `IMPLEMENTATION.md`.
   - **Assessment:** Acceptable for current visual-only scope (carries no planning/ecological authority), and degrades safely to zero racks on sparse stands (verified via `revsingle720`).

2. **[Low / Optional Note] Shared shader smoothness clamp affects standalone scenes (`ForestFloor.shader`)**
   - **Reviewed SHA:** `3a7bdcbbd2357e872b54ce928e9185207ba04c66`
   - **Detail:** `surface.smoothness = clamp(surface.smoothness, .04h, .15h)` applies to all materials using `CCF/Woodland/Forest Floor`, including standalone scenes and pasture surround, while standalone scenes were not visually re-qualified in this task.
   - **Reproduction:** Inspect `Assets/ForestPrototype/Art/WoodlandUpgrade/Shaders/ForestFloor.shader` line 159.
   - **Assessment:** Intentional matte roughness constraint (`0.85–0.96`) and explicitly disclosed in `IMPLEMENTATION.md`.

3. **[Low / Optional Note] Rigid branchlet bridging and flat movement collider**
   - **Reviewed SHA:** `3a7bdcbbd2357e872b54ce928e9185207ba04c66`
   - **Detail:** `WoodlandScatter.Seat` aligns each prop to a secant normal across its footprint with a small pivot sink; long rigid branchlets can slightly bridge tight hollows, and player movement continues to use the flat ground collider while visual relief varies by a few centimetres.
   - **Reproduction:** Inspect `Assets/ForestPrototype/WoodlandScatter.cs` (`Seat`) and `Assets/ForestPrototype/Bridge/RackGround.cs` (`Colliders`).
   - **Assessment:** Reasonable lightweight trade-off, disclosed in `IMPLEMENTATION.md`, and no floating scatter or awkward traversal was observed in sampled views.

## Limitations

- Did not re-run Unity Editor import, NUnit suite (49/49 already logged on exact SHA), or Linux Player export; relied on SHA-verified `sources.sha256` and `linux-player.sha256` plus independent execution of the supplied Linux Player binary.
- Independent runtime checks used the synthetic two-rack fixture, mixed-stump fixture, and 1-stem edge fixture on Intel UHD Graphics 630 Vulkan with software audio fallback; no live Management server, Windows build, standalone Unity scenes, save/load, or larger-stand GPU profiling were executed.

## Final Verdict

APPROVED
