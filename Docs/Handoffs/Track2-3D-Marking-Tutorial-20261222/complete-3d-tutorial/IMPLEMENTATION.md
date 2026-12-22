# Track 2 · Two guided rack walks

Task 1 implementation and Fedora qualification, 22 December 2026. Ready for independent review. No merge, PR, Windows work, Task 2 or owner acceptance.

Branch `feat/unity-track2-complete-3d-marking-tutorial-20261222` began clean at the authorised `25c07d5652b60aafb583afa45c8f4cd0624fb875`. Canonical context and live coordination matched `bdeb6a324acaf4129c10fb0846faac8b64974360`. Requested, selected and executed builder and live runner `codex/gpt-6.3-astra/high` in the assigned isolated checkout with an independent Library. No delegation. Only Bridge display and interaction, Editor tests and this handoff changed.

## Play through both phases

1. Open Rack 1 in observe mode. Start walking, move with WASD, turn with the mouse, aim at a trunk within 4 m and press E. Close with E. Try R twice and check the centered sight and immediate measurements each time. Tab frees the cursor for Hide and Show guide. Press Tab to resume looking. Esc opens the pause menu. Choose Return to Management.
2. Open Walk This Rack. Aim at a tree to keep and press C for a blue ring. Right-click to clear it and left-click to spray again. Check the crown and use X on two direct canopy competitors for orange slashes. H marks a retained Habitat tree with a white triangle. Try X over the triangle and check the refusal. U or Backspace requests undo of the last confirmed change in this walk. Check that removing a mark also removes its progress.
3. In either phase, T raises the read-only tablet. G cycles Portrait 90°, Straight on, Angled towards and Angled away. Each remembers its size with B or the button. Walk with WASD. Pick a neighbouring tree on the map, return to aim and switch extent. The occupied rack keeps its own Work Plan. Mark, clear and undo must be inactive while raised. T lowers the tablet. After live marking, look for three ticks and a draft of one Crop, one Habitat and two Fell on a clean start. Esc then Return to Management releases the walk. No approval or cutting occurs here.

## Behaviour and limits

- Launch kinds `observe` and `intro` and the existing `--observe-only` switch prevent paint. The `rack` and `live-marking` launch spellings still require Management's `rack` and `mark` at opening, after lock and in the snapshot. A missing kind or read-only downgrade gets a visible reason. Unknown or repeated kinds stop before connection. Work Plan approval, identity, lease, fence and tree guards still apply.
- The checklist reads net server progress separately from the occupied draft totals. The bridge counts PendingFell. The player judges canopy competition. Amber hints prefer supplied candidate flags or ranked `rivalsOf` when available, otherwise nearby eligible stems. They make no ecological determination. The fixture supplies no ranking. Marked rings dim, the guide can be folded, and the previous illustrated Crop notes remain accessible.
- Undo goes back through the proposal path. A changed snapshot invalidates local history. A rejected proposal leaves the confirmed mark intact. Habitat remains session-only under the existing contract. No save, simulation, model, asset, package or settings changes.
- The tablet uses the existing complete-rack summary interface. The live fixture has two racks. Additional complete summaries beyond the buffer are synthetic. Unsupported coverage stays unavailable. No claim of a live Management round trip, physical keyboard or mouse use, translated layouts, other aspect ratios, audio qualification, save/load, or Windows support.

## Reproduce on the qualification host

The evidence root is `~/CCF-qualification/complete-3d-tutorial-20261222`. Retain that directory, the earlier left-hand evidence, and the sibling `tablet-hybrid-sandbox/fresh` warning and settings references. Use the clean feature checkout, assigned Unity slot, idle Editor, Hub Flatpak Unity 6000.6.0f1, its bundled Roslyn and Mono, private KWin and XWayland, XTest and the Intel Vulkan driver. Inspect the scripts first. Reserve at least the 8 GiB abort floor plus build and capture space.

```bash
set -eo pipefail
Q="$HOME/CCF-qualification/complete-3d-tutorial-20261222"
export E="$(mktemp -d "$Q-replay.XXXXXX")"
mkdir "$E/tmp"
cp "$Q"/{editor.sh,check-stage.sh,verify.sh,RunEditorTests.cs,display-env.sh,big.sh,player.sh,run.py,walk.py,xdriver.py,v2.json,report.py,final-check.py,changed-scripts.txt} "$E/"
sed -i "s/complete-3d-tutorial-20261222/$(basename "$E")/g" "$E/editor.sh" "$E/display-env.sh"
test -z "$(git status --porcelain)"
sha256sum -c "$Q/sources.sha256"
git rev-parse HEAD > "$E/commit.txt"
flock -n /tmp/ccf-unity.lock bash -ec 'bash "$E/editor.sh" import; bash "$E/check-stage.sh" import'
bash "$E/verify.sh" | tee "$E/nunit.log"
flock -n /tmp/ccf-unity.lock bash -ec 'bash "$E/editor.sh" export; bash "$E/check-stage.sh" export'
flock -n /tmp/ccf-unity.lock bash "$E/big.sh"
(cd "$E" && python3 final-check.py observe720 mark720 observe1080 mark1080 && python3 report.py observe720 mark720 observe1080 mark1080)
git status --short
```

The display number is selected from unused sockets. Each fixture binds an ephemeral private loopback port. The driver moves four existing fixture stems to known bearings and starts with an empty draft for reproducible aiming. It checks the sequence and confirmations, including a deliberate HabitatTreeRetained refusal. The player returns via the pause button. The fixture compares the final draft, unlock count and cursor state. Inspect the captures for visual content.

## Qualification record

The unmodified base passed 38/38 with the bundled Mono runner and a fresh import. See `baseline/nunit.log` and `baseline/import.log`. The two before runs used the prior verified Linux Player at `8a23f2d6c174b3541058d25fafcd5ff4a92b3392` after checking its build manifest and source hashes. Only the previous handoff differed from the authorised base. See `before720/` for live and `before1080/` for observe, including `ground.png` and `rack.png`.

The first full candidate `1f400b686cd7b68eb001016aa4392ca86155dfbe` passed 49/49 and exported with 0 compiler errors and 0 changed-script warnings. The 272 import and 206 export warnings matched the prior sets. The checker compared and restored only the known generated solution preference and Unity settings diffs. The first export startup stopped with status 137 and one subsequent replay stopped with status 143. Those attempts are excluded and retained under `interrupted/`. Clean reruns passed. No cause was established.

The four completed candidate runs used Intel UHD Graphics 630 Vulkan on Fedora with software audio fallback. Each resolution produced 42 observe and 55 live captures, no Player exceptions, exit 0, one unlock and a released cursor per walk. Each observe walk sent zero proposals. Each live walk sent 13, with 12 accepted and the expected protected Habitat refusal. Neither inspection nor the raised tablet submitted edits. The map pick showed Rack 2 Tree 68 and returned to Rack 1 Tree 68. Walking changed the view. Sampled median on-foot frame intervals were about 83–86 ms at 720p and 120–123 ms at 1080p. This is slow on the test GPU. The samples include capture overhead and omit raised, inspection and unlocked frames. They are diagnostic only. See `candidate/` for this first pass.

The final source `27552d38` refreshes the tablet's aim after movement, uses the Competitors label and hides the next-colour highlight on collapse. It passed 49/49 before the handoff. The final rerun uses the commit containing this record. Check `commit.txt`, `sources.sha256`, `gates.log`, `import.log`, `export.log`, `nunit.log`, `checks.txt` and `summary.txt` at the evidence root for exact identity and outcome. `build.sha256`, `linux-player.sha256` and `evidence.sha256` cover build, runnable copy and raw evidence respectively. The runnable copy excludes the Unity backup directory.

For rendered review, use `observe720/`, `observe1080/`, `mark720/`, `mark1080/` and the matching `-holds.jpg`, `-hud.jpg`, `-map.jpg` and `-flow.jpg` sheets. Inspect `ready.png`, `ground.png`, `rack.png`, `inspect.png`, `hidden.png`, `neighbour.png`, `aimAgain.png`, `walked.png` and `pause.png`. The marking runs add `refused.png`, `stage1.png` through `stage4.png`, and `plan.png`. Compare each run's `input.jsonl`, `bridge.jsonl`, `snapshot.json`, `final-draft.json`, `cursor.txt` and `Player.log`. Extra probes can be repeated under the same lock with `bash "$E/big.sh" short720 1280 mark short far` and `bash "$E/big.sh" extended720 1280 mark extended`.
