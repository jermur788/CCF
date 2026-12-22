# Wave 1 • Rack walk and marking

Feature qualification for independent review. No integration, owner sign-off, Windows packaging, audio, simulation, persistence, prefab, scene, package or tablet shell changes.

## Source and authority

The owner selected the native builder and live runner `codex/gpt-6.3-astra/high` at standard speed. This matched the executed route. No delegation. One isolated checkout, private Library, machine-wide Unity lock. The Wave 1 packet controls the live interaction change. Context and feature base `3a7bdcbbd2357e872b54ce928e9185207ba04c66` on `origin/feat/unity-forest-floor-overhaul-20261222`, fetched coordination on main `bdeb6a324acaf4129c10fb0846faac8b64974360`. Clean at entry. Branch `feat/unity-track2-playtest-polish-and-canister-20261222`. The external record `commit.txt` identifies the exact replay including this handoff.

## Try it in a live Rack 1 walk

Use a registered Management rack with mode `mark`, its loopback bridge URL, rack index 0 and either `--ccf-tutorial-stage=pocket` or `--ccf-tutorial-stage=replicate`.

1. In pocket, aim at a living trunk within 4 m. C raises the blue Crop can. Check for a gloved hand and the ring on the can. Repeat C and left-click. Expect an empty hand and no change. H selects white Habitat and X selects orange Fell. Switching colour never sends paint. E inspects and stops spraying while open.
2. Select C, then left-click. Only an accepted reply updates the trunk, map and draft. Right-click clears, U or Backspace requests undo. Mark one Crop Tree and two nearby Competitors to Fell. Look down at the green Habitat cues. Keep a tree for wildlife with H and left-click. The lesson follows Management's net count of new marks, independently of rack totals. The player judges competition. Nothing is cut.
3. Raise the tablet with T. The can disappears. Click Work Plan to read confirmed marks for the occupied rack. Inspect switches back. Check that colour keys, clicks and undo cannot edit the draft here. G changes the hold, B changes size. T restores the can. R cycles HUD layouts. Esc and Return to Management release the cursor and walk lock.
4. In replicate, look for the earlier 2D paint, walk past it with W and repeat the exercise in the second half. Compare the earlier draft with both pages of the resulting plan. Existing marks count in totals and never earn new lesson credit by their presence alone.

## Boundaries

- RackSession treats older launch labels as hints. A live rack registration permits both stages even if an old launcher passes observe or intro. A server downgrade, invalid lease or approved Work Plan still prevents proposals. The separate 2D service on `origin/integration/2d-sim` explicitly rejects intro marking and observe proposals in `MultiApi.UnityBridge.Live.cs`. Its launcher and service are outside the assigned paths. They must provide live rack registrations and the stage argument for the unified experience. No claim of an end-to-end 2D launcher run.
- RackStand starts replicate up to three metres before the midpoint facing away from the half with more existing draft trees along the rack's Z axis. A tie points north. With no draft it uses the usual nearby trunk. This display heuristic and candidate rings impose no restrictions. Candidate flags and rival rankings take priority when available. Otherwise nearby eligible trees are visual suggestions only. Green uses #58b77c and amber #f5d57a before blending.
- RackCanister uses first-party vector art on the HUD. RackInk draws pointed Sitka, lobed sessile oak and rounded European beech crowns at the supplied radius with a 1.5 panel-unit visibility floor, also used for optional summaries missing a radius. The woodland shading and shapes are illustrative. RackMaps preserves dimensions and publishes fresh immutable summaries for confirmed changes. RackTablet pages five draft entries at a time from the occupied summary. It has no editing route.
- RackHudState, RackWalkHud, WalkOverlays and StandaloneSessionMenu.Bridge handle equipment, teaching, foreground placement and instructions. RackHudTests and RackSessionTests cover interactions, live mode, filtering, colours, map and draft state. No external assets or dependencies.

## Qualification

Evidence root `~/CCF-qualification/day-sprint-20261222/wave1-evidence`. Runnable Player `~/CCF-qualification/day-sprint-20261222/wave1-linux-player/CCF.x86_64`. Keep the data and libraries beside it. The bridge requires a live URL. Starting without one opens the existing standalone route.

The base Player manifest verified and a clean import passed 49/49 under the Editor's Mono runtime. The adapted scripts use Unity 6000.6.0f1 through the installed Hub, one serial nonblocking lock for each heavy run, isolated XDG data, private KWin and Xwayland, XTest input, Vulkan and an ephemeral loopback fixture. The fixture arranges four real target IDs for reproducible aiming, mixes species around them and supplies three earlier marks in replicate. Only the fixture emulates Management. The Linux Player and controls are real. No personal saves are used.

From a clean feature checkout with a fresh evidence destination prepared from the adapted scripts and fixture, run these commands. The scripts take the lock internally. Keep completed run directories separate before replay.

```bash
set -eo pipefail
export E="$HOME/CCF-qualification/day-sprint-20261222/wave1-evidence"
bash "$E/gates.sh" 2>&1 | tee "$E/gates.log"
bash "$E/final-players.sh" 2>&1 | tee "$E/final-player.log"
git diff --check
git status --short
```

## Results and replay evidence

Code tip `da6557a48b7e7154511cb0e0759d46bbb01edeff` passed import, 56/56 NUnit with zero skips, and Linux export. No new warnings were accepted. Code qualification includes the exact compiler response files from the local import and NUnit assembly discovery under Mono. The first export startup exited 137 and was retried under the same lock. The initial pocket run caught a drawing spike across the can and crowding among nearby map symbols. An initial replicate startup exited 143. Those runs are superseded. The isolated compositor now runs without desktop service activation. Revised replicate at 1280×720 showed clean can outlines, separate map symbols and both pages of a seven-mark draft. It preserved three earlier marks and sent 13 proposals with 12 accepted and one expected protection refusal. There were zero Player exceptions, exit 0, one unlock and a released cursor. The 493 logged on-foot intervals after the first five had median 89.07 ms and p95 111.89 ms.

Use the final replay records at the evidence root, separate from the candidate subdirectories. These files identify the handoff-inclusive commit and its actual measurements without requiring a further source amendment.

| Evidence | Contents |
|---|---|
| `commit.txt`, `sources.sha256`, `linux-player.sha256`, `evidence.sha256` | Exact checkout, source, delivered build and capture manifests |
| `import.log`, `export.log`, `nunit.log`, warning diffs and `progress.txt` | Build and test results, generated change checks and timings |
| `checks.txt` and `final-player.log` | Per-run counts, on-foot timing and input results |
| `pocket720`, `pocket1080`, `replicate720`, `replicate1080` | 1280×720 and 1920×1080 with Player logs, inputs, requests, initial and final drafts, screenshots |

Inspect `blue.png`, `stowed.png`, `white.png`, `orange.png`, `portrait.png`, `blockedTablet.png`, `lowered.png`, `crop.png`, `clear.png`, `refused.png`, `stage1.png` through `stage4.png`, `rings.png`, `initialPlan.png`, `plan.png` and `nextPage.png`. Replicate adds the previous paint and route views. Expect four new marks, 13 requests including the refusal, exit 0, one unlock, zero exceptions and no cursor grab after each run. Logs include the existing emulated audio fallback on the virtual display. Frame timing includes interaction, logging and screenshots, excludes the first five logged samples and is diagnostic only. The integrated GPU remains slow. No general performance claim, unrelated save or ecology test, independent review or merge.

Unity's generated solution setting, graphics settings and render asset diffs were checked against the prior generated changes and restored with path-limited Git checkout. No unrelated changes were present. The coordinator retains the isolated checkout for review and cleanup.
