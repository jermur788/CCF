# Field Tablet and hybrid HUD sandbox

Builder handoff, 21 December 2026. Local candidate for independent review. No integration, remote publication by the builder, Windows package or owner acceptance.

## Scope and custody

- Started clean on `feat/unity-track2-field-tablet-hybrid-sandbox-20261221` at Design 1 R3 `4cd74a077e0d85ac28f7acc62dbb826274dcf191`. Read the independent review at `158166db` and fetched main coordination at `bdeb6a32`. The current packet assigns one isolated writer and qualifier. The packet selected Codex GPT-6.3 Astra high, standard speed, for the available local Unity and Linux input route. Same executing route, no delegation.
- Source tip `776bad3ae2309ac6c48a09d1e7c6846d48be78a0`. Changes are confined to the Bridge scripts, WalkOverlays stylesheet, runtime tablet shader and metadata, Editor RackHudTests and this handoff. No scene, prefab, package, project setting, save schema, engine, launcher or Management edits. Unity's own generated changes are compared with the earlier qualification and restored only on matching paths and contents.
- The local three-concept design bundle supplied Field Frame, Field Notes, the Original map and Sightline. The named holds follow the task description. A separate Option 07 reference was not found locally. Minimal Sight takes its near-reticle labels from Sightline. The tablet is an original camera-mounted mesh with rounded edges, URP overlay shader and a UI Toolkit render texture. It has no collider. It stays in front of nearby bark.

## Walkthrough

1. Open a rack marking walk. Field Frame starts with Field Notes, the original north-up map and normal aim. Tab frees the pointer and Tab or a woodland click recaptures it. E inspects and E closes. R cycles Field Frame, Minimal Sight and Hidden. Explicit inspection and Esc remain available even with the ordinary HUD hidden.
2. Raise with T. G or the hold button cycles Portrait 90°, Straight on, Angled towards and Angled away. R or the second button changes the HUD independently. T lowers to mouse look. Esc pauses and resumes. F10 returns to Management. The tablet temporarily takes the notes and paint controls out of use. No colour, mark or clear gesture is routed to a proposal while raised.
3. Pick a dot in the other rack. The tablet identifies that tree while the physical target stays anchored. Return to aim resets the inspector. Use Show whole plantation and Show two racks. They cover identical ground in the two-rack fixture. A complete `rackSummaries` set can extend the view. With gaps, the tablet reports the available pair or single rack and the whole view is unavailable. The Work Plan strip shows occupied-rack draft counts. Map picks have no reference to a writable session.
4. Walk with WASD or Shift while raised. The regular player needs a locked cursor and recaptures on any click, so the bridge drives the same CharacterController with SimpleMove while the normal player is disabled. The sandbox uses the player defaults of 4 and 7 m/s. Jump is on foot only. The camera's original yaw and pitch are restored on lowering. Walking changes position, so a different tree can then be in reach. No saved preferences.
5. On foot C, H and X still mark Crop, Habitat and Fell. Repeat to clear. Left sprays the current colour and right, U or Backspace clears. The lesson and objective sequence still follow Management confirmations. Protected Habitat refuses Fell. Changes are draft only. The R3 height formatter is unchanged.

## Qualification

External evidence folder relative to the qualification store is `tablet-hybrid-sandbox/`. The builder used disposable synthetic registrations over ephemeral loopback and XTest on a private virtual KWin and XWayland display. No real Management session, physical human input, performance comparison, persistence playthrough or Windows check. Existing unrelated C# warnings, headless audio fallback and stripped post-processing messages remain. Small text on the far edge of an angled display is easiest to read straight on.

- `fresh/` records the first clean import and export. The first 720p trial (`probe720/`) exposed a shutdown null reference and a driver ambiguity between R and relative motion. The fix retains the display GameObject directly for teardown, adjusts grip clearance and height wrapping, and uses Management's tree names. The driver now checks the number of motion arguments. One reimport exited 137 before compilation (`rc137/`, cause unconfirmed). After checking process and lock state the one-worker retry succeeded.
- The corrected source in `source/` passed 35/35 Mono NUnit tests with no skips, including four new tests for hold/HUD independence, locked-pointer safety and map coverage. Unity 6000.6.0f1 incremental import and Linux export returned 0, with baseline warning sets (272 and 206 distinct C# warnings), no changed-script warnings or C# errors. This used the same checkout's own Library.
- `probeFixed/` and `probeHD/` passed at 1280×720 and 1920×1080 with 37 screenshots each. Each ran all four holds, both selectors, neighbour pick, return, scope switch, R HUD changes, inspection, attempted edits on the tablet with and without a confirmed mark, walking, Tab, Esc, mouse look and F10. The mock saw zero proposals from the tablet or E inspection and nine on-foot requests for MA-A-0068, including one expected HabitatTreeRetained rejection. The final draft matched the initial draft. Both runs unlocked once, released the pointer, recorded zero exceptions and exited 0.
- Compare ready and lowered in each run, then preWalk and walked, lowerWalk and look. Centre-region mean absolute 8-bit channel differences were 0.16 and 0.17 before/after lowering, versus about 27 after mouse movement. See `probe-summary.txt`. This is a visual cross-check alongside the explicit yaw/pitch restore, not a floating-point camera trace.
- The final documentation commit is followed by a clean rerun. Look for its SHA in `commit.txt`, results in `nunit.log`, `import.log`, `export.log`, `progress.txt`, `summary.txt` and individual Player folders. The final matrix adds all twelve hold/HUD combinations at 720p, synthetic four-rack complete and incomplete summaries, intro, completion and the R3 shortFar replay. Review `input.jsonl`, `bridge.jsonl`, `Player.log`, drafts and PNGs together. Server support beyond the supplied snapshot remains an external dependency.

## Independent reproduction

Use a clean checkout at the reviewed SHA on the assigned feature branch. Work from the checkout root. Set E to a new sibling of the external evidence directory. Copy its shell scripts, Python scripts, RunEditorTests.cs, v2.json, changed-scripts.txt and commit.txt into E. Replace the sandbox evidence directory name in editor.sh, display-env.sh, walk.py and run.py with that sibling name. Create the tmp subdirectory. Preserve the existing design1-r2 evidence and the read-only compiler reference checkout used by verify.sh. The scripts assume the same installed Unity Hub Flatpak, bundled Mono, XTest, KWin and Intel Vulkan host. Require an idle Editor, available private display and more than 8 GiB free disk throughout.

```bash
export E GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.autocrlf GIT_CONFIG_VALUE_0=false
set -eo pipefail
test -z "$(git status --porcelain)"
test "$(git rev-parse HEAD)" = "$(cat "$E/commit.txt")"
git diff --check 4cd74a07..HEAD
bash "$E/verify.sh" | tee "$E/nunit.log"
flock -n /tmp/ccf-unity.lock bash -ec 'for stage in import export; do bash "$E/editor.sh" "$stage"; bash "$E/check-stage.sh" "$stage"; done'
flock -n /tmp/ccf-unity.lock bash "$E/big.sh"
(cd "$E" && python3 analyse.py hybrid720 hybrid1080 extended clipped complete intro shortFar)
git status --short
```

A cached stage can omit earlier warnings and generated settings changes. The stage checker rejects added warnings, any changed-script warning, errors and unexpected diffs. The fresh run retained exact warning comparisons. Large evidence and the runnable Linux build stay outside Git. Coordinator owns publication and checkout retirement. Independent review, owner playtest, merge and Windows packaging remain separate.
