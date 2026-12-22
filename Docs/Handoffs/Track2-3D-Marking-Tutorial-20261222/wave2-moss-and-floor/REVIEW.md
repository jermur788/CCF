# Wave 2 independent review record

## Provenance ledger

| Role | Assigned route | Executed model | Work |
|---|---|---|---|
| Builder and live runner | `codex/gpt-6.3-astra/high` | `gpt-6.3-astra` at high effort | [Implementation and initial qualification](IMPLEMENTATION.md) at standard speed |
| Final qualification and feature delivery | `codex/gpt-6.3-astra/high` | `gpt-6.3-astra` at high effort | Packaged Linux Player checks and feature push at priority speed |
| Independent reviewer | `antigravity/gemini-4-neon/medium` | `gemini-4-neon-medium` | Source, evidence, rendered captures and private Linux Player replay |
| Report recorder | `codex/gpt-6.3-astra/high` | `gpt-6.3-astra` at high effort | Documentation only |

The coordinator supplied the independent report below. The recorder preserved it verbatim on `review/unity-trunk-moss-and-varied-floor-20261222`. The verdict applies to the reviewed commit on `feat/unity-trunk-moss-and-varied-floor-20261222`.

---

# Wave 2 Independent Review Report

- **Reviewed commit (HEAD):** `71c9e70da75c4935e2f6f65625d2c01c547a4791`
- **Approved base:** `b921fe96c7349f41f3c00aef965a39574fd0af62`
- **Branch / worktree state:** Clean working tree before and after review; `git diff --check` clean; no repo or evidence files modified.

---

## Checks Performed

1. **Scope & Diff Audit (14 files, +269 / -32)**
   - Verified all changed files are strictly within `Assets/ForestPrototype/**` (2 shaders, 7 standing bark `.mat` files, 4 C# scripts: `RackRelief.cs`, `RackGround.cs`, `RackStumps.cs`, `WoodlandScatter.cs`) and `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave2-moss-and-floor/IMPLEMENTATION.md`.
   - No audio additions, no scene/prefab/package/ProjectSettings/simulation/save/input changes, no new binary assets or GUIDs.
   - Verified both referenced texture GUIDs in the 7 bark materials resolve to existing assets (`Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/Moss002_2K-JPG_Color.jpg` and `sitka_floor_microrelief_height.png`).

2. **Code, Shader & Material Review**
   - **`Spruce.shader` + 7 bark materials:** `_ROOT_MOSS` feature guarded by `#if defined(_ROOT_MOSS) && !defined(_ALPHATEST_ON)` so cutout spray marks are excluded. Deterministic per-tree height via `_TreeData.z`, directional shaded bias via `dot(normal, _MainLightPosition.xyz)`, dual-scale relief noise (`patches` + `flecks`) plus moss texture breakup, feathered `smoothstep` fade below `1.18 m`, matte moss smoothness `0.075` (roughness `0.925`).
   - **`ForestFloor.shader`:** Uses `input.positionWS.y` elevation plus dual rotated/offset litter sampling (`p * .197 + shift` and `float2(-p.y, p.x) * .277 - shift + .17`) for warmer ginger-tan needle litter on rises vs darker damp humus and mossy hollows; smoothness clamped to `[0.04, 0.15]` (perceptual roughness `0.85–0.96`).
   - **`RackRelief.cs`:** Adds meandering weathered plough ribbons, gentle hummocks, shallow damp hollows, and lobed organic root swells on the 3-steps/m mesh while preserving rack wheel depressions. Adds `Contains(x, z)` and `Shelter(x, z)` combining root zones, hollows, and rack shoulders.
   - **`RackStumps.cs`:** Samples 12 perimeter points around each stump radius against the 7 cm model skirt (`rim + .055f * height`) to seat downhill edges.
   - **`RackGround.cs` & `WoodlandScatter.cs`:** Deterministic seeded instancing (`System.Random(71203)` and `ScenarioHabitatVisuals.Jitter`), groups moss cushions, cones, twigs, and widened bark flakes (`mesh == 7 && size < .3f`) in sheltered root bases, hollows, and rack shoulders; chord-height crest seating for sticks; rack-mode culling (`7 m` micro-litter, `13 m` larger props) with shadow-casting disabled on micro-litter (`i < 6`) while still receiving shadows; logs `CCF_RACK_INSTANCED` layout hash and `elevatedPivots`.

3. **Evidence, Gates, Redaction & Interrupted Runs (`~/CCF-qualification/day-sprint-20261222/wave2-evidence/`)**
   - `commit.txt` matches `71c9e70da75c4935e2f6f65625d2c01c547a4791`.
   - `sources.sha256`, `linux-player.sha256`, and `evidence.sha256` all verify cleanly with `sha256sum -c`.
   - Exact-tip Mono NUnit: **56/56 passed, 0 failed, 0 skipped** (`nunit.log`).
   - Unity 6000.6.0f1 import and Linux export exited 0 (`gates.log`); compiler warning diffs (`Assembly-CSharp-warnings.diff`, `Assembly-CSharp-Editor-warnings.diff`, `import-warnings.diff`, `export-warnings.diff`) are all 0 bytes (266 runtime / 6 editor warnings, matching Wave 1). Transient Unity edits to `.vscode/settings.json` and URP/Graphics assets during batchmode import/export were not committed.
   - **10 successful packaged walks/views** across 720p and 1080p (`after720`, `after1080`, `afterRack720`, `afterRack1080`, `aftermixed720`, `aftermixed1080`, `pocket720`, `pocket1080`, `replicate720`, `replicate1080`, plus packaged `portable*` reruns): zero shader errors, zero `Exception:` entries, `elevatedPivots=0`, positive `minStemContact` (`0.0956–0.0964 m`), and identical 720p/1080p layout checksums (`33FC2909`, `A64377C6`, `A846EE8B`).
   - **Packaging debug path redaction:** `portable.py` patched only the RSDS CodeView `.pdb` path inside `Assembly-CSharp.dll` (and Mono test DLLs) in-place with null padding, logging original and packaged SHA-256 digests in `portable-symbols.txt`. Confirmed zero absolute home paths remain in `wave2-linux-player/` binaries or top-level evidence logs (`redact.py` + `host-log-original.sha256`).
   - **Interrupted evidence (`interrupted/`):** Inspected `candidateRack1080`, `tunedPocket720`, `pocket720`, and `portableRack720-143` (status 143 / SIGTERM mid-run, retried cleanly) and `interrupted/gpu-startup/after720` (exit `-11` / SIGSEGV in `UnityEngine.Rendering.GPUResidentDrawer:PostPostLateUpdate` right after `CCF_OPENING_SCREEN_SHOWN` on Unity 6000.6.0f1 / Mesa Vulkan; engine startup crash outside project scripts, not reproduced on retry or any subsequent run).
   - **Measured median / p95 vs Wave 1:** Code-tip (`tuned-summary.txt`), exact replay (`after-summary.txt`), and packaged replay (`portable-summary.txt`) stay near Wave 1 parity (e.g., exact replay `-1.85%` to `+0.57%` median; code-tip `-1.05%` to `+2.01%` median; `pocket`/`replicate` walking medians `85.98–86.42 ms` at 720p vs Wave 1 `89.37–89.94 ms`, and `125.82–129.20 ms` at 1080p vs Wave 1 `126.63–127.25 ms`).

4. **Visual Inspection (Before/After at 720p & 1080p)**
   - Inspected `before{720,1080}` vs `after{720,1080}` (`rack.png`, `ground.png`, `litter.png`, `detail.png`), `beforeRack{720,1080}` vs `afterRack{720,1080}` (`rack.png`), `aftermixed{720,1080}/stumps.png`, and `pocket{720,1080}/{crop,habitat,fell}.png`.
   - Confirmed organic feathered root-flare and lower-trunk moss with varied per-tree heights and shaded bias (no flat bands), clear Crop (blue), Habitat (white), and Fell (orange) paint marks, broad weathered plough ribbons/hummocks/hollows, warmer ginger-tan needle rises vs darker damp humus/mossy hollows, matte finish with no tiling grid, grounded trunks/root flares/all 6 stumps/clustered scatter with no hovering.

5. **Private Disposable Replay of Sibling `wave2-linux-player`**
   - Inspected `big.sh`, `display-env.sh`, `player.sh`, `run.py`, `walk.py`, and `pair.sh` before execution.
   - Ran `review720 1280 observe floor flow timing` in an isolated `/tmp/wave2-review.*` directory symlinked to `~/CCF-qualification/day-sprint-20261222/wave2-linux-player`, using private `kwin_wayland` + `Xwayland`, an ephemeral loopback port in `[49000, 60000)` (none of the forbidden ports), and `flock -n /tmp/ccf-unity.lock`.
   - Result: exit `0`, cursor released (`True`), zero exceptions/shader errors, clean `Shutdown.`, exact log match (`CCF_RACK_RELIEF x=20.019 z= minStemContact=0.0964`, `CCF_RACK_INSTANCED counts=13,10,11,67,61,65,0,128,10,11,9 elevatedPivots=0 layout=33FC2909`).
   - Measured 720p median / p95 ms: `rack` `78.97 / 79.80`, `ground` `77.24 / 78.54`, `litter` `82.83 / 84.02` (+0.7% to +1.4% median vs Wave 1 `before720`).
   - Visually inspected freshly rendered `rack.png` and `walked.png`, then deleted the temp directory and verified the Unity lock is free and no background processes remain.

---

## Findings

No blocking findings.

### Optional / Informational Notes

1. **[Info] Post-commit interrupted runs not listed in committed `IMPLEMENTATION.md`**
   - **Location:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave2-moss-and-floor/IMPLEMENTATION.md` (Evidence and replay section) vs `~/CCF-qualification/day-sprint-20261222/wave2-evidence/interrupted/`.
   - **Detail:** `IMPLEMENTATION.md` documents the two pre-commit status-143 retries (`candidateRack1080`, `tunedPocket720`), whereas the evidence archive also transparently retains three post-commit interrupted attempts (`gpu-startup/after720` exit `-11` in `GPUResidentDrawer:PostPostLateUpdate`, `interrupted/pocket720`, and `interrupted/portableRack720-143`) because they occurred during exact-tip replay and portable verification after `71c9e70d` was committed. No code issue; worth noting in handoff transcription.
2. **[Info] `build.sha256` path after packaging relocation**
   - **Location:** `~/CCF-qualification/day-sprint-20261222/wave2-evidence/build.sha256` vs `linux-player.sha256`.
   - **Detail:** `build.sha256` references `build/...`, which was moved to sibling `../wave2-linux-player/` after packaging. `linux-player.sha256` covers the relocated player and passes `sha256sum -c`.
3. **[Info] Minor 720p run-to-run frame-time spread on integrated GPU**
   - **Location:** `~/CCF-qualification/day-sprint-20261222/wave2-evidence/portable-summary.txt` vs `after-summary.txt`.
   - **Detail:** Across three runs of the same code on Intel UHD 630, 720p under-tree medians varied from `-0.8%` (`after720`) to `+1.4%` (reviewer `review720`) to `+3.5%` (`portable720`), while 1080p stayed within `-1.5%` to `+0.6%`. Consistent with normal integrated-GPU thermal/scheduling variance rather than a regression.

---

## Limitations

- Did not re-run Unity Editor import/export, Mono NUnit, or the full 10-run suite; verified those from the exact-tip evidence records and SHA-256 manifests.
- Independent live replay exercised the packaged 720p observe/floor/flow/timing view only (not 1080p, marking tutorial, or mixed-stumps live), relying on the verified evidence runs and rendered screenshots for the remaining 9 views.
- All runtime measurements come from a single Linux integrated-GPU host (`Intel UHD Graphics 630`, Mesa Vulkan); no Windows, audio, save/load, physical input, or live Management server testing was in scope.

APPROVED
