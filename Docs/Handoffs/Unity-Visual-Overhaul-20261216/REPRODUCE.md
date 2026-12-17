# Reproduce the woodland checks

Use a fresh worktree at the **build source** in [the B06 repair note](B06-REPAIR.md). Give it its own Library. Reserve the machine-wide Unity lock. Use Unity 6000.6.0f1 revision `f7f8ed4d1e24` with the Windows Mono module. This project pins URP 17.6.0. The Unity Version Control package is no longer in the project. No further package or settings change is required. The existing locally licensed Starter art pack remains outside Git.

Before opening a **new** checkout, set `CCF_ART_PACK_DIR` to the licensed copy of Ultimate Nature – Starter or its parent. The following setup verifies its manifest, then installs only the six required inputs into the ignored project folder if they are missing.

```sh
python3 -B - <<'PY'
import os
import sys
from pathlib import Path
sys.path.insert(0, "Tools/Build/S1B")
import art_pack
print(art_pack.prepare(Path.cwd(), os.environ["CCF_ART_PACK_DIR"]))
PY
```

## Fastest visual check

Launch the supplied Player following [the tester guide](windows/TesterREADME.md), or open the enabled [ForestTest scene](../../../Assets/Scenes/ForestTest.unity) and press Play. The walk starts by itself after the opening painting. The original ground boxes, walls and tree previews remain in Edit Mode. The live displays follow the generated forest.

1. Look along the track, tilt up into the crowns and approach a trunk. Check the sides facing away from the sun, the root flare at your feet and transitions in distant crowns. Look down at the litter as the track bends.
2. Walk into a stem. With the crosshair on it, press X twice, then C twice. Check for an orange disc near the base and a blue band on the stem. Both must clear. Open and close F10 and confirm walking resumes.
3. Walk the headland and look out towards the stone bank. The south entrance remains blocked. Only the comparison camera can use the outside viewpoint.
4. Test saving only in a separate profile. A second ZIP on its own does not isolate a save. Compare the same tree after F5 and F9. Record resolution, GPU, any pause and direction of travel.

## Verify the ZIP first

Run these commands from the worktree root on Linux. Set `ARCHIVE` to the ZIP, `BUILD_SHA` to its forty-character source revision and keep the adjacent `.zip.sha256` file with it.

```sh
python3 -B Tools/Verification/S1B/verify_windows_archive.py "$ARCHIVE" --commit "$BUILD_SHA"
```

Expect `WOODLAND_WINDOWS_ARCHIVE_PASS`. The [validator](../../../Tools/Verification/S1B/verify_windows_archive.py) checks the ZIP checksum, file set, file sizes, CRCs, SHA-256 values, build identity, target scene, three PE32+ AMD64 headers, required runtime code and excluded payloads. It also searches every file for the Unity account and project IDs and for local folder paths. The manifest lists the payload. The separate checksum also covers the manifest.

## Editor measurements

Start with a clean checkout. Export `UNITY_EDITOR` for the pinned Editor, `CCF_WALK_OUTPUT` for a new folder outside the worktree and `XDG_CONFIG_HOME` for an isolated, licensed test profile. Keep Unity's temporary directory on a filesystem that supports Unix sockets. Use a graphical Vulkan session on the intended GPU. Export any optional variables from the table before running the probe. Set `CCF_FULL_SCENARIO_UI=1`, because the probe drives the older title screen. It has not been rerun since B06. Leave direct entry and geometry overrides unset.

The [probe](../../../Tools/Verification/WoodlandWalkProbe.cs) is a disposable script. The following Bash procedure runs a single pass and removes only its own staged copy and generated metadata after Unity closes. Use a fresh output directory for each pass. Check Git status before and after each run. Inspect any local importer changes against the clean source before reverting them.

```bash
(
  set -eu
  test -z "$(git status --porcelain)"
  source_file=Tools/Verification/WoodlandWalkProbe.cs
  staged=Assets/ForestPrototype/WoodlandWalkProbe.cs
  test ! -e "$staged"
  test ! -e "$staged.meta"
  mkdir "${CCF_WALK_OUTPUT:?}"
  cp "$source_file" "$staged"
  cleanup_woodland_probe() {
    if cmp -s "$source_file" "$staged"
    then
      rm -f -- "$staged" "$staged.meta"
    fi
  }
  trap cleanup_woodland_probe EXIT
  mode=(-batchmode)
  if [[ ${CCF_WALK_INPUT:-0} == 1 ]]
  then
    mode=()
  fi
  export __GL_SYNC_TO_VBLANK=0
  "$UNITY_EDITOR" "${mode[@]}" -force-vulkan -projectPath "$PWD" -job-worker-count 2 \
    -executeMethod WoodlandWalkProbe.Begin -logFile "$CCF_WALK_OUTPUT/editor.log"
  grep WOODLAND_WALK_PASS "$CCF_WALK_OUTPUT/editor.log"
)
```

| Environment for a fresh run | Purpose |
| --- | --- |
| No optional flags | Eleven 1280 × 720 poses. Compare `poses.csv` byte for byte with [the pinned poses](before-after/poses.csv). One URP camera render per Play Mode frame. Each of three routes warms for 36 frames and records 180. |
| `CCF_WALK_HD=1` | Repeat at 1920 × 1080 with a fourth, longer sweep. |
| `CCF_WALK_INPUT=1` | Run in a visible, focused Game view. Unity's New Input System queues real key states on the keyboard. Leave the window focused. The menu, camera, physical capsule and save controls run normally. |
| `CCF_WALK_EMPTY_SAVE_DIR` with input mode | Optional disk round trip. Set this to the exact, empty test save directory for the isolated profile. The probe refuses a different path or an existing save. The new test save remains there. |
| `CCF_WALK_LIFECYCLE=1` | Validate pivots, tree forms, materials, stability, pruning, preview loads and return to the original forest. Writes a measured `fits.csv`. |

For geometry, point `SITKA_EXPORTS` at the locked `sitka-spruce-pass7-browser/exports` folder. This read-only check measures source mesh sections at the live tree scales, including the shader's radial adjustment.

```sh
python3 -B Tools/Verification/check_woodland_fits.py "$SITKA_EXPORTS" "$CCF_WALK_OUTPUT/fits.csv"
```

Expect `WOODLAND_GEOMETRY_PASS`. To repeat the baseline, use the probe and project at `d66ab391`. That commit added instrumentation and the initial findings after capture. Its game and scene match the pinned base. Leave the original baseline evidence intact.

## Standalone timing and release

Only a **separate diagnostic Player** built with `--smoke` contains [the optional walk](../../../Tools/Verification/S1B/StandalonePlayerSmoke.cs). Run it in a focused graphical desktop with a fresh test profile and an empty sample directory. It submits the camera normally, keeps the HUD on, measures the three camera routes and holds W along 35 m of headland. This mode does not request a save. The 35 m input route takes as many frames as the device needs.

```sh
python3 -B Tools/Build/S1B/build_linux.py --unity "$UNITY_EDITOR" --project "$PWD" \
  --license-dir "$UNITY_LICENSE_DIR" --art-pack "$CCF_ART_PACK_DIR" --smoke \
  --sequence L90 --output-root "$PRIVATE_BUILD_ROOT"
"$PRIVATE_LINUX_PLAYER" -force-vulkan -screen-fullscreen 0 -screen-width 1280 -screen-height 720 \
  --ccf-woodland-walk --ccf-smoke-output "$EMPTY_SAMPLES" -logFile "$PRIVATE_PLAYER_LOG"
```

For the Windows test candidate use a clean source revision with **no** staged verification script. Set the environment variables for a valid licence directory and a fresh output root. Use an unused B sequence. This writes a new candidate and never overwrites an earlier one.

```sh
python3 -B Tools/Build/S1B/build_windows.py --unity "$UNITY_EDITOR" \
  --license-dir "$UNITY_LICENSE_DIR" --art-pack "$CCF_ART_PACK_DIR" \
  --date 20261217 --sequence B90 --output-root "$BUILD_ROOT" \
  --tester-notes Docs/Handoffs/Unity-Visual-Overhaul-20261216/windows --strip-unused-runtime
```

[The wrapper](../../../Tools/Build/S1B/build_windows.py) verifies the local art installation, stages its identity and Editor builder, and checks for source drift on return. A build may produce a local log, a settings diff, a licence cache and developer backups. Keep those private. Only the release ZIP and its checksum are for the tester.

## Art maintenance

All required Unity assets and their metadata are already committed. Do not reimport the workshops to play or verify. The [format converter](../../../Tools/Build/Woodland/convert_workshop.py) took locked GLBs into a new output directory in Blender 4.0.2. It preserved metre scale, orientation, colours and material slots. The reduced spruce levels keep complete needle sprays. [ImportWoodland](../../../Tools/Build/Woodland/ImportWoodland.cs) is a disposable Editor importer. Its Daylight action saves ForestTest. Use it only during an intentional art revision with scene ownership. Keep the original workshops read-only.

## Existing project checks

Use the same isolated profile and one Unity process at a time. For these additional checks only, export `CCF_TEST_DIRECT_ENTRY=1`. Copy the relevant script to `Assets/ForestPrototype/` under its original filename, run its static entry point in place of `WoodlandWalkProbe.Begin`, then remove the matching staged file and its generated metadata after Unity closes. Use the same guarded cleanup pattern. The habitat check already lives in the project under its Editor guard. Leave that tracked file where it is.

| Check | Entry point | Extra setup |
| --- | --- | --- |
| Habitat | `ScenarioHabitatPresentationVerification.Begin` | `CCF_STAND_GEOMETRY=0`, batch graphics. |
| [Headland](../../../Tools/Verification/RackV2Headland/RackV2HeadlandQualification.cs) | `RackV2HeadlandQualification.Begin` | Use a visible, focused Game view. Set `CCF_ACCEPTANCE_OUTPUT` to an empty evidence folder. Leave the geometry override unset. |
| [Enlarged80](../../../Tools/Verification/StandGeometry/Enlarged80Verification.cs) | `Enlarged80Verification.Begin` | Batch graphics, no geometry override. The pinned script expects v23. Apply the [v24 difference](checks/geometry-v24.diff) to a temporary copy only for the second run. |
| [Pruning](../../../Tools/Verification/ScenarioOnePruningVerification.cs) | `ScenarioOnePruningVerification.Begin` | Batch graphics, `CCF_STAND_GEOMETRY=0`, empty isolated save directory. This script writes a save. Apply the [pre-scenario fixture correction](checks/pruning-v9.diff) to a temporary copy only for the second run. |

The expected markers for both versions are in [the stand checks](checks/stand-checks.txt). Keep unrelated profiles and reference archives out of the test. Unset the test environment variables before the next normal launch.

## Independent review copy

The local branch and bundle include the handoff and original matched PNGs. The bundle contains only the commits after the pinned base. It requires a repository that already has that commit. It contains controlled CCF source. Keep it with the private project. To check it without changing a branch, set `REVIEW_BUNDLE` to the file named in the handoff.

```sh
git bundle verify "$REVIEW_BUNDLE"
git bundle list-heads "$REVIEW_BUNDLE"
git diff --name-only 770b5668d4e679f5a0bfb2f232d392a6d61ec668..HEAD
(cd Docs/Handoffs/Unity-Visual-Overhaul-20261216 && sha256sum --quiet --check SHA256SUMS)
```

Run the last two commands from the feature worktree at the evidence revision. Only files under this handoff should differ from the build source. The checksum list covers all files in this handoff except itself. The Windows ZIP stays separate. It also has its own checksum.
