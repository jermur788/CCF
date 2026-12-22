# Wave 3 · Sitka branching and stump grounding

## Provenance ledger

| Role | Route | Execution |
|---|---|---|
| Builder and Linux runner | `codex/gpt-6.3-astra/high` | Priority (fast mode) |
| Independent reviewer | `antigravity/gemini-4-neon/medium` | `gemini-4-neon-medium` |
| Review recorder | `codex/gpt-6.3-astra/high` | Priority (fast mode), documentation only |

The independent reviewer supplied the report below. The recorder preserved it verbatim.

## Wave 3 Independent Review Report

- **Reviewed Tip SHA:** `2967573252860db56d327f366a7465162d333369` (branch `feat/unity-sitka-branching-and-stumps-20261222`, clean working tree)
- **Approved Wave 2 Parent SHA:** `71c9e70da75c4935e2f6f65625d2c01c547a4791`
- **Asset Commit SHA:** `18257162eb6bd0c4be098f1e80e672b45e7688e4`
- **Source Branching-Parity Commit SHA:** `0172d74b01cd5a25e8286965f057c382415dbc6b`
- **Handoff:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave3-sitka-and-stumps/IMPLEMENTATION.md`
- **Evidence & Packaged Player:** `~/CCF-qualification/day-sprint-20261222/wave3-evidence/` and `~/CCF-qualification/day-sprint-20261222/wave3-linux-player/`

---

### Checks Performed

1. **Git Scope & Byte Provenance**
   - Verified `git rev-parse HEAD` equals `2967573252860db56d327f366a7465162d333369` and `git status --short` is empty.
   - Verified `git diff --name-status 71c9e70da75c4935e2f6f65625d2c01c547a4791..HEAD` touches only two files:
     - `M Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior-b.fbx` (685,900 -> 670,108 bytes)
     - `A Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave3-sitka-and-stumps/IMPLEMENTATION.md`
   - Confirmed byte-for-byte identity against `0172d74b01cd5a25e8286965f057c382415dbc6b:Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior-b.fbx` (SHA-256 `8fdccf7af41955ca00ca9497960c833af1f3c4abe649c1d5a0e0b9fc54404f66`).
   - Confirmed `Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior-b.fbx.meta` has zero diff against Wave 2 (SHA-256 `f227b70768a8588f3fbbe515a29b91ba6f8ddc70ab87bc9d7a43bcd18a4040c6`, GUID `07ba59d2bf2e2039980bf589ea5d5503` preserved).
   - Confirmed no audio, Windows, C#, scene, prefab, package, or ProjectSettings changes were committed.

2. **Checksums, Gates, Warnings & Packaged Provenance**
   - Verified `sources.sha256`, `linux-player.sha256`, and `evidence.sha256` all pass `sha256sum -c`.
   - Verified `commit.txt` matches `2967573252860db56d327f366a7465162d333369` and `code-tip.txt` matches `18257162eb6bd0c4be098f1e80e672b45e7688e4`.
   - Verified `nunit.log` reports `NUnit leaves=56, passed=56, failed=0, skipped=0`.
   - Verified warning diffs (`Assembly-CSharp-warnings.diff`, `Assembly-CSharp-Editor-warnings.diff`, `import-warnings.diff`, `export-warnings.diff`) are all 0 bytes (no new warnings vs. Wave 2).
   - Verified `portable-symbols.txt` documents only the local debug symbol path replacement in `Assembly-CSharp.dll` (and Mono test assemblies), matching the packaged `wave3-linux-player/CCF_Data/Managed/Assembly-CSharp.dll` SHA-256 `6b755aca0b507e40a960db8a31459358d4b378c973add7999812b6a6b62979f6`.

3. **Unity Import, Mesh Probe & Stump Contact Methodology**
   - Audited `wave3-evidence/Wave3Checks.cs` against `Assets/ForestPrototype/Bridge/RackGround.cs` and `Assets/ForestPrototype/Bridge/RackStumps.cs`, and reviewed `wave3-evidence/probe.txt`.
   - Confirmed `SitkaB11/SitkaCropInteriorB` imports at unit scale, zero pivot, GUID `07ba59d2bf2e2039980bf589ea5d5503`, 2 renderers / 0 `LODGroup`, Trunk `-0.2000..22.0200 m` (Bark 1,184 tris with `_ROOT_MOSS` / `_RootMoss=1` / `_Moss` texture; Deadwood 1,292 tris), Crown `9.1355..22.0139 m` (Branch 1,641 tris; Foliage 7,538 tris), total 11,655 tris, all using `CCF/Woodland/Spruce` with no shader errors.
   - Confirmed stump burial probe builds the 234-stem `RackGround` and `RackStumps.Plant(...)` for all 6 variants (`Stump_{Sitka,Beech,Oak}_{Clean,Mossy}`), extracts the 88-vertex skirt rim per stump, and evaluates `ground.SurfaceHeight(p.x, p.z) - p.y` across all 88 rim vertices plus every third-metre grid line and SW-NE diagonal crossing (632 evaluations total). Minimum burial is strictly positive for all 6 variants:
     - Clean: Sitka `28.720 mm`, Beech `35.988 mm`, Oak `25.634 mm`
     - Mossy: Sitka `54.547 mm`, Beech `35.662 mm`, Oak `58.626 mm`
   - Confirmed `CCF_BRIDGE_STUMPS count=6 buffer=0 fallback=0 mossy=3` in both `probe.txt` and live mixed-rack player logs.

4. **Interrupted Runs, Final 12 Packaged Runs & Performance**
   - Inspected `wave3-evidence/interrupted/import137/` (Unity startup terminated with rc=137) and `wave3-evidence/interrupted/sitka143/` (player run terminated with rc=143 before `profile.png`); confirmed both are quarantined and excluded from all passing results, and the retried runs succeeded on the exact tip.
   - Checked `Player.log` across all 12 final packaged runs (`pocket720`, `pocket1080`, `replicate720`, `replicate1080`, `portable720`, `portable1080`, `portableRack720`, `portableRack1080`, `portablemixed720`, `portablemixed1080`, `portableSitka720`, `portableSitka1080`): zero exceptions, zero shader/readback errors (only the expected headless FMOD output-device init lines, identical to Wave 2).
   - Verified `portable-sitka.txt` and `portable-summary.txt` frame timings show parity with Wave 2 on Intel UHD 630 / Vulkan (e.g., Sitka upward view 720p `80.16 / 81.27 ms` -> `80.46 / 81.81 ms`; 1080p `131.90 / 133.44 ms` -> `132.27 / 134.78 ms`; rack/ground/litter deltas within `-0.55%` to `+1.48%`).

5. **Visual Inspection of Rendered Evidence (1280x720 and 1920x1080)**
   - Compared `beforeSitka720/limbs.png` & `beforeSitka1080/limbs.png` against `portableSitka720/limbs.png`, `portableSitka1080/limbs.png`, `portableSitka1080/side.png`, and `portableSitka1080/moss.png`.
   - Verified live variant identification (`MA-A-0031`, `Sitka spruce · Rack 1 · Tree 31 · DBH 26.1 cm · Height 17.4 m`, `CropInteriorB=1` at `(10.000, 0.000, 23.200)`).
   - Confirmed the unnatural thorn-like lower limb whorls visible in Wave 2 are completely gone at both 720p and 1080p, leaving only subtle irregular remnants, a continuous stem into the crown, and intact trunk-base moss flare blending.
   - Inspected `portablemixed720/{stumps,close}.png` and `portablemixed1080/{stumps,clean,mossy,reverse}.png`: confirmed all six cut stump variants sit firmly embedded in the uneven thinned rack floor with zero floating edges or daylight gaps and natural collar/moss transitions.

6. **Isolated Disposable Replay of Packaged `wave3-linux-player`**
   - Inspected `big.sh`, `display-env.sh`, `player.sh`, `run.py`, and `walk.py` first; confirmed private `kwin_wayland` + `Xwayland` display, ephemeral loopback port in `49000..59999` (explicitly excluding `33767`, `43649`, `46593`, `34567`), and `flock -n /tmp/ccf-unity.lock`.
   - Ran two short isolated replays (`reviewSitka720` and `reviewMixed720`) directly against the packaged `~/CCF-qualification/day-sprint-20261222/wave3-linux-player/CCF.x86_64` in a fresh `/tmp` directory outside the repo and evidence tree.
   - Both replays exited `0` with `cursor free True`, clean `Shutdown.`, zero exceptions, `CCF_RACK_SITKA_FORMS ... CropInteriorB=1` (`reviewSitka720`, 99 frames median `81.17 ms` / p95 `82.71 ms`), and `CCF_BRIDGE_STUMPS count=6 buffer=0 fallback=0 mossy=3` (`reviewMixed720`).
   - Visually verified fresh live captures (`reviewSitka720/limbs.png` and `reviewMixed720/close.png`) match the archived evidence.
   - Removed the temporary replay directory, verified originals (`linux-player.sha256`, `evidence.sha256`, `git status`) are untouched, Unity lock released, and no background jobs remain running.

---

### Findings

- **Blockers:** None.
- **Optional / Non-Blocking Notes:**
  1. **[Info — Handoff Timing Snapshot]** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave3-sitka-and-stumps/IMPLEMENTATION.md` tabulates the `trialSitka` asset-commit timings (`80.35 / 81.71 ms` at 720p, `132.26 / 134.32 ms` at 1080p from `wave3-evidence/trial-sitka.txt`), whereas the final packaged tip replay (`wave3-evidence/portable-sitka.txt`) measured `80.46 / 81.81 ms` (720p) and `132.27 / 134.78 ms` (1080p). The handoff accurately labels the column "Wave 3 asset commit" and points to `portable-sitka.txt`; values are within normal run-to-run variance.
  2. **[Info — Interrupted Attempts]** `wave3-evidence/interrupted/import137/` (rc=137) and `wave3-evidence/interrupted/sitka143/` (rc=143) are properly quarantined and documented with unknown cause (host free disk was ~9.3 GiB at the time). Both retried cleanly on the same commit and do not taint any passing gate.

---

### Limitations

- Independent live replay was scoped to two short 1280x720 runs (`Sitka` and `mixed` stumps) against the packaged Linux player rather than repeating the full 12-run suite or Unity Editor import/export.
- Stump burial measurements verify the 6-stump 35 cm DBH mixed-rack fixture on Wave 2 uneven thinned rack relief; steeper slopes, other diameters, and live Management-supplied species metadata remain outside this fixture's scope.
- Linux standalone qualification uses the loopback bridge fixture on Intel UHD 630 / Vulkan; Windows, live Management, save/load, physical input, and audio are not qualified here.

APPROVED
