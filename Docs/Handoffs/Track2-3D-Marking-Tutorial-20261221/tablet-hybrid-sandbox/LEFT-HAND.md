# Left-hand field tablet

Builder and qualifier handoff for the Track 2 sandbox, 21 December 2026. Branch `feat/unity-track2-field-tablet-hybrid-sandbox-20261221` started clean at `172b41f407e80e8b0e79de7b4a20d608c0c3e415`. Context and live coordination matched `bdeb6a324acaf4129c10fb0846faac8b64974360`. The task packet assigned one writer and Unity slot and explicitly selected codex/gpt-6.3-astra/high for this local Linux implementation and qualification. The executing route matched. No delegation.

## What to try

1. Start a rack marking walk with a trunk in reach. Use E twice to inspect and close. Tab frees the cursor. Tab or a click in the woodland returns to mouse look. R cycles Field Frame, Minimal Sight and Hidden.
2. Press T. The upright Portrait 90° clipboard rises on the left. The raised bar starts at the left margin, and Field Frame hides the redundant right-hand map until lowering. The aim and woodland should stay clear. G cycles Straight on, Angled towards, Angled away and back. Try each with all three HUDs. Straight on shows extra tree assessment when aimed. Angled away defaults to compact.
3. Press B or click Compact or Expand. Each hold remembers its size for this walk. Change HUD, lower and raise again to check that preference. Pick a dot in a neighbouring rack, return to aim and switch map extent. The Draft Work Plan remains for the occupied rack. There is no approval action.
4. Walk with WASD while raised. Try C, H, X, U, Backspace and both mouse buttons. No paint or clear proposal should leave the tablet. T lowers and restores look. A walk can change which tree is in reach.
5. On foot, C marks a blue Crop ring, H a white Habitat triangle and X orange diagonal Fell slashes. Right-click clears, left-click sprays the selected mark. Try X over a protected Habitat mark and check that the refusal leaves the triangle intact. Esc pauses and resumes. F10 returns to Management.

## Implementation boundary

The two ends of the case are positioned from the camera viewport at their own depths. The angled views reverse which edge is near. The face and its existing pointer hit plane share the same transform. The left edge starts at 2% of screen width. The expanded landscape rim targets 45% on the right, compact 35%. Portrait targets 29% and 23%. Near-edge heights are 69% and 53%. The display uses larger labels and a two-line draft strip within a smaller texture. The trade-off is less space for the map while reading notes.

Only RackTabletBody, RackTablet, RackHudState, RackWalkHud, StandaloneSessionMenu.Bridge, WalkOverlays.uss and Editor RackHudTests changed in the game project. No changes to tree generation, species, simulation, marking rules, saved data, serialized assets, project settings or dependencies are part of the patch.

## Offline 3D asset workshop queue

- Review branch attachment, taper, spacing and silhouette at eye level and against the sky. Inspect a range of distances and pruning states on individual stems before changing assets.
- Check Sitka spruce, oak and beech side by side for comparable branch detail, recognisable form, variation and LOD transitions. Use matching age and management states where available. Treat this as visual feedback for asset review. No biological finding or species calibration follows from this HUD trial.

## Qualification and limits

Qualified source commit `8a23f2d6c174b3541058d25fafcd5ff4a92b3392`. The follow-up commit adds only this handoff. The external directory is `~/CCF-qualification/tablet-hybrid-sandbox-left-hand/`. See `commit.txt`, `sources.sha256`, `build.sha256`, `source.diff` and `evidence.sha256` for source and output identity. Prior qualification evidence was left in place.

- The bundled Mono runner passed 35/35 at the base and 38/38 for this change, no failures or skips. New coverage checks left bounds and size contrast, tilt direction and size memory across HUD changes. The raised input guard and every hold/HUD pairing also passed. See `baseline/baseline.log` and `nunit.log`.
- Unity 6000.6.0f1 imported this checkout with its own Library and exported the Linux Player under the machine lock. Both candidate stages exited 0 with no C# errors or changed-script warnings. The 272 import and 206 export warnings matched the earlier distinct warning sets. Generated changes to the editor solution preference, volume profile, render pipeline settings and graphics settings matched the known diffs and were restored. See `import.log`, `export.log`, `*.status`, `*.diff` and `progress.txt`.
- Both `hybrid720/` and `hybrid1080/` have 46 PNGs each. Visually inspected the four holds across Field Frame, Minimal Sight and Hidden at 1280×720 and 1920×1080. The left controls, case and labels cleared the aimed trunk and right woodland. The far-edge text remained readable in the fixtures. Smaller dots are easiest to pick expanded. Review `hybrid720-matrix.jpg`, `hybrid1080-matrix.jpg`, the size and controls sheets, and the original captures. Rows are Portrait, Straight on, Towards and Away. Columns follow the HUD cycle.
- Both replays picked Rack 2 Tree 68, returned to Rack 1 Tree 68 and changed map extent. Walking while raised moved the player. T, Tab and clicking the woodland gave the expected pointer states. The average absolute channel difference in the trunk region before and after lowering was 0.16 and 0.17 on a 0–255 scale, versus 22.15 and 22.95 after walking. See `woodland.txt` and `cursor.txt`. This is a visual check with moving foliage.
- No raised or inspection proposals. The nine on-foot requests per matrix were all for the original Rack 1 tree, with eight acceptances and the expected HabitatTreeRetained rejection. The captured triangle remained after refusal, and the blue band and orange slashes appeared on confirmation. Initial and final drafts matched. See `marks.png`, `input.jsonl`, `bridge.jsonl` and `Player.log`.
- The 720p layout probe added eight captures and the angled hit test added eleven. Both tilted map picks found Rack 2 Tree 68 and both Return to aim buttons restored Rack 1 Tree 68. Compact Portrait and Towards were checked separately. See `angles.jpg`. All four Player runs exited 0, each unlocked once and released its cursor, with 111 native PNGs in total and zero exceptions or readback errors. No test process or private X socket remained. Lock reacquisition passed. Minimum sampled free space was 17.64 GiB.

The bridge was a synthetic two-rack fixture on private loopback. Input came from XTest. The Player used software audio fallback on the private display. Physical input, live Management, long or translated labels, other aspect ratios, save/reload, frame time and Windows remain unqualified. Independent review, owner playtest and integration remain separate.

## Reproduction on the qualification host

Use the clean feature checkout containing the qualified sources, the Unity 6000.6.0f1 Hub Flatpak installation, bundled Mono, private KWin and XWayland display 87, XTest and the Intel Vulkan driver. Require the assigned Unity slot, idle Editor and an unused display. The harness stops at an 8 GiB free disk floor. The stage checker compares generated settings diffs with the previous run before restoring them. Inspect the scripts and run in a new sibling directory. The old evidence must remain available for those comparisons.

```bash
set -eo pipefail
Q="$HOME/CCF-qualification/tablet-hybrid-sandbox-left-hand"
export E="$(mktemp -d "$Q-replay.XXXXXX")"
mkdir "$E/tmp"
cp "$Q"/{editor.sh,check-stage.sh,verify.sh,RunEditorTests.cs,changed-scripts.txt,display-env.sh,big.sh,player.sh,run.py,walk.py,xdriver.py,v2.json,analyse.py,review.py,angles-run.py,angles-big.sh,angles-player.sh} "$E/"
sed -i "s/tablet-hybrid-sandbox-left-hand/$(basename "$E")/g" "$E/editor.sh" "$E/display-env.sh"
test -z "$(git status --porcelain)"
sha256sum -c "$Q/sources.sha256"
git rev-parse HEAD > "$E/commit.txt"
flock -n /tmp/ccf-unity.lock bash -ec 'bash "$E/editor.sh" import; bash "$E/check-stage.sh" import'
bash "$E/verify.sh" | tee "$E/nunit.log"
flock -n /tmp/ccf-unity.lock bash -ec 'bash "$E/editor.sh" export; bash "$E/check-stage.sh" export'
flock -n /tmp/ccf-unity.lock bash "$E/big.sh" probe 1280 mark preview
flock -n /tmp/ccf-unity.lock bash "$E/big.sh"
flock -n /tmp/ccf-unity.lock bash "$E/angles-big.sh" angles 1280 mark angles
(cd "$E" && python3 analyse.py probe hybrid720 hybrid1080 angles && python3 review.py hybrid720 hybrid1080)
git status --short
```
