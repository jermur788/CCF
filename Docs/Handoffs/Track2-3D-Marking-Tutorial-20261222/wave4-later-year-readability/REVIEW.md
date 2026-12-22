# Wave 4 · Independent review record

## Provenance ledger

| Role | Assigned route | Execution record |
|---|---|---|
| Builder and Linux runner | `codex/gpt-6.3-astra/high` | `codex/gpt-6.3-astra/high`, priority (owner’s fast-mode override) |
| Independent reviewer | `antigravity/gemini-4-neon/medium` | `gemini-4-neon-medium` |
| Documentation recorder | `codex/gpt-6.3-astra/high` | Recorded the supplied independent review on the docs-only branch `review/unity-later-year-3d-readability-20261222` |

The independent reviewer’s report follows verbatim. It covers the [Wave 4 implementation](IMPLEMENTATION.md) at the reviewed feature tip.

## Wave 4 Independent Review Report

- **Reviewed SHA:** `ef5a629831af0e486ab23951a45b37730ad92b85` (`feat/unity-later-year-3d-readability-20261222`)
- **Approved Base SHA:** `2967573252860db56d327f366a7465162d333369`
- **Diff Scope:** 8 files changed (+156 / -8):
  - `Assets/ForestPrototype/Bridge/RackGround.cs`
  - `Assets/ForestPrototype/Bridge/RackRelief.cs`
  - `Assets/ForestPrototype/Bridge/RackSaplings.cs`
  - `Assets/ForestPrototype/Bridge/RackStand.cs`
  - `Assets/ForestPrototype/Editor/RackReliefTests.cs` (+ `.meta`)
  - `Assets/ForestPrototype/WoodlandFloor.cs`
  - `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave4-later-year-readability/IMPLEMENTATION.md`
- **Scope & Safety Verification:** Clean worktree, read-only review, no audio additions, no scene/prefab/package/dependency edits, no changes to Management simulation, shelter expiry logic, colliders, or save data.

---

### Checks Performed

1. **Code & Mathematical Review (`git diff 2967573252860db56d327f366a7465162d333369..ef5a629831af0e486ab23951a45b37730ad92b85`)**
   - `RackRelief.CellSlope` and `SteepestSlope`: Verified gradient formulas match the SW–NE triangulation in `WoodlandFloor.AddGrid` and `RackRelief.Height` (`Steps * max(|(se-sw, ne-se)|, |(ne-nw, nw-sw)|)`). Cell index clamping prevents out-of-bounds access, and taking the max slope across intersected cells gives a valid conservative upper bound on vertical drop within `radius`.
   - `RackSaplings.Plant`: Verified conservative stem burial (`Mathf.Max(SinkM, drop + shown * .0022f + .002f)`) and shelter rim/stake seating (`ground - Mathf.Max(0, fall - .023f)` over `footprint = .102f`). Confirmed authoritative Management JSON fields (`id`, `species`, `xM`, `zM`, `heightM`, `hasShelter`, `shelterActive`) are preserved unchanged and colliders remain stripped.
   - `WoodlandFloor.LateUpdate` / `Stamp`: Verified `Rack.SaplingBases` contact shade runs during `refreshCover` after `RackSaplings.Plant` populates bases and before `RackGround.Show` triggers mesh build, using existing green vertex-color shading (`strength` 0.78 sheltered / 0.60 bare, safely clamped to `byte`). No extra shader pass or per-frame placement cost.
   - `RackReliefTests.cs`: Confirmed 4 NUnit `[TestCase]` assertions covering flat, lower-triangle, upper-triangle, and mixed slopes in metres.

2. **Probe Methodology & Fixtures (`wave4-evidence/Wave4Checks.cs`, `later.py`, `check-later.py`, `contact.txt`)**
   - Verified `Wave4Checks.cs` inspects transformed vertices and bottom triangle edges across all 3 woody LOD meshes and the shelter mesh at every grid-line and SW–NE diagonal crossing (exact minimum along piecewise-linear profiles), plus height, x/z, active/expired/absent shelter selection, `SaplingBases` registration, and absence of enabled colliders.
   - Verified `contact.txt` matches `IMPLEMENTATION.md`: 100 steep stress sites moved from exposed edges (`-0.452 mm` stem, `-8.025 mm` shelter; 1 stem and 39 shelters exposed) to full coverage (`+3.503 mm` stem, `+7.636 mm` shelter; 0 exposed).
   - Verified `later.py` constructs paired Year 20 `Gap` (219 standing trees + 27 Year-16 cuts) and `Occupied` (246 standing trees) rack fixtures with identical 6 saplings (European beech and Sessile oak across active, absent/bare, and expired shelter states).

3. **Qualification Evidence, Provenance, Interrupted Runs & Logs (`wave4-evidence/`)**
   - Verified `commit.txt` equals `ef5a629831af0e486ab23951a45b37730ad92b85`.
   - Verified `sha256sum -c` passes for `evidence.sha256` (644 files), `linux-player.sha256` (188 files against sibling `final-linux-player`), and `sources.sha256` (7 source files).
   - Verified `original-build.sha256` vs `build.sha256` differs only in `Assembly-CSharp.dll` (local debug-symbol path sanitization in `portable.py`); Burst backup is excluded from delivery.
   - Verified `nunit.log`: `leaves=60, passed=60, failed=0, skipped=0`, including all 4 `RackReliefTests` cases.
   - Verified compiler warning diffs (`Assembly-CSharp-warnings.diff`, `Assembly-CSharp-Editor-warnings.diff`, `import-warnings.diff`, `export-warnings.diff`) are all empty (0 new warnings).
   - Audited all 16 final `Player.log` files (`pocket`, `replicate`, `portable`, `portableRack`, `portablemixed`, `portableSitka`, `portableGap`, `portableOccupied` at 720p and 1080p): all exited `0` with `0` exceptions or error matches.
   - Audited both rc=137 interrupted imports (`interrupted/import/import.log` and `interrupted/final-import/import.log`): both terminated 3 seconds into Unity startup immediately after registering platform support modules, and both succeeded on unchanged retries (`progress.txt`).
   - Reviewed stationary frame-time measurements (`trial-later.txt`, `portable-later.txt`, `portable-summary.txt`): Wave 4 tracks Wave 3 within ~1 ms across 720p and 1080p with no regression.

4. **Visual Inspection (720p and 1080p Screenshots)**
   - Inspected `portableGap720`, `portableOccupied720`, `portableGap1080`, and `portableOccupied1080` across `eye.png`, `canopy.png`, `floor.png`, and high-resolution close-ups (`beechActive.png`, `oakActive.png`, `oakBare.png`, `beechBare.png`, `beechExpired.png`, `oakExpired.png`).
   - Confirmed thinned canopy gaps open clearly to sky/sunlight, casting dappled sunlit patches and long shadows across Wave 2 wheel ruts, litter, stumps, and moss, contrasting clearly with shaded `Occupied` racks.
   - Confirmed active green shelters + stakes, weathered split expired shelters + stakes, and bare beech/oak saplings seat cleanly into uneven Wave 2 relief with zero floating or daylight beneath bases, subtle contact darkening, and crisp legibility at both resolutions.

5. **Isolated Disposable Packaged Replay (`final-linux-player`)**
   - Executed one isolated 720p `Gap` later-year rack replay (`reviewGap720`) in a fresh temporary directory outside the repository, symlinking `final-linux-player` without duplicating the build, using a private `kwin_wayland` + `Xwayland` display, an ephemeral loopback port in `49000–59999` (verified outside reserved ports), and `flock -n /tmp/ccf-unity.lock`.
   - Observed clean exit `0`, `cursor free True`, `Shutdown.` logged, bridge `unlock` returning `{"locked": false}`, zero exceptions/errors in `Player.log`, all 6 `CCF_RACK_SAPLING` entries and `CCF_BRIDGE_SAPLINGS oak=3 beech=3 active=2 expired=2 skipped=0` verified, and stationary frame times matching evidence (`eye`: 106 frames, median 75.17 ms, p95 76.46 ms; `floor`: 140 frames, median 57.06 ms, p95 57.38 ms).
   - Visually verified live-captured `eye.png` and `oakExpired.png`, then removed the temporary directory and confirmed lock release, clean git status, and zero stray processes.

---

### Findings

No blocking defects were found.

1. **[Optional / Informational] Minor Handoff Timing Drift Between `trial` and Post-Commit `portable` Runs**
   - **Location:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave4-later-year-readability/IMPLEMENTATION.md` (sections "Walking review and performance" and "Linux checks and exact replay") vs `wave4-evidence/README.txt`, `wave4-evidence/progress.txt`, and `wave4-evidence/portable-later.txt`.
   - **Reproduction:** Compare `IMPLEMENTATION.md` (committed at `ef5a6298` prior to the final post-doc import and `portable` runs) against `wave4-evidence/portable-later.txt` and `wave4-evidence/interrupted/final-import/`.
   - **Detail:** `IMPLEMENTATION.md` cites `trial-later.txt` numbers (e.g., 1080p Occupied floor mean luminance `53.56` vs `53.57` in `portable-later.txt`; frame times within ~1 ms) and mentions only the first post-probe rc=137 (`interrupted/import`), whereas the second rc=137 on the first final import (`interrupted/final-import`) is documented in `wave4-evidence/README.txt` and `wave4-evidence/progress.txt`. Because the C# code did not change between `trial` and `portable` and `commit.txt` + `sources.sha256` tie the final build to `ef5a6298`, this is informational only.

2. **[Optional / Informational] Prefab-Coupled Grounding Constants**
   - **Location:** `Assets/ForestPrototype/Bridge/RackSaplings.cs` (lines 56–60 and 69–71).
   - **Reproduction:** Inspect `radius = shown * .012f`, `shown * .0022f + .002f`, `footprint = .102f`, and `.023f` against current oak/beech and shelter prefabs.
   - **Detail:** Constants are accurately derived for the current prefabs and verified by `Wave4Checks.cs`, and `IMPLEMENTATION.md` explicitly flags re-checking them if either model changes.

---

### Limitations

- Verification uses constructed Year 20 rack fixtures (`Gap` and `Occupied`) rather than a live Management Year 10–30 progression snapshot; shelter ageing, survival, and 8-year expiry transitions in Management are outside this review's runtime scope.
- Independent execution ran one isolated 720p `Gap` replay on `final-linux-player` rather than repeating the full 60-test NUnit suite, Unity export, or all 16 packaged walks (those were audited from logs, diffs, and checksums).
- Windows builds, save/load persistence, physical input, and owner playtesting were not executed.

APPROVED
