# Planting on a free walk through the racks

Local implementation on `feat/unity-3d-walk-planting-polish-20261230`. All merges remain on hold. The manager assigned this bounded Unity pass to OpenAI Codex GPT-6.3 Astra high, with local Editor, player and native input access in the existing warm worktree. This is the requested and executed route. No additional workers. The base is `d1eb8e67eeb43c80acd5975ddf3999d6eec7d3ec`, with project context `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e`.

## What changed

- In `Bridge/RackSaplings.cs` and `Bridge/RackPlanting.cs` the preview uses the existing model’s bark and leaf atlas on a private copy of the transparent SprayMist material. The atlas alpha leaves gaps between leaves. The blue tint has 0.22 alpha to limit how much overlapping leaves hide. The continuous pale ring still distinguishes a preview. The dashed gold ring identifies a draft and living planted saplings have no ring.
- The chip, refusal and confirmation use the owner’s shorter wording in `Bridge/RackPlanting.cs` and `Bridge/RackSession.cs`. The pause card in `UI/StandaloneSessionMenu.Walk.cs` only mentions plantings when the walk supports them. Guided Scenario 1 retains its existing text.
- The existing in-flight guard still covers a pending proposal. For 550 ms after a successful Plant, `RackSession` ignores a repeat within 5 cm on each ground axis. This tolerates slight mouse movement. Another spot goes through immediately. A confirmed Remove clears the guard. All decisions about spacing still come from Build A.
- Undo withdraws the added notice in the frame that sends the matching request. A plan refresh that drops the order also invalidates it. Undo switches to the removal notice on the first HUD update after the server confirms removal. Pending and refused removals do not claim success.

All Unity paths here are relative to `Assets/ForestPrototype`. No new Unity files, art, shared asset edits, tutorial prose changes, changes to simulation, saves, server, dependencies or project settings. The Build A server is the preserved build from `8b75fac7b84964dc1a96dc37ac4fa7b4ae7b549f`. The pinned core DLL SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Wording

The new pause sentence is “Marks and plantings stay in the draft.”

The 20 approved messages follow.

1. “Very shaded here.”
2. “Aim at ground within 4 m.”
3. “Planned planting added to the Work Plan.”
4. “Planting removed from the Work Plan.”
5. “Choose ground in the rack where you started.”
6. “Too close to a living tree.”
7. “Too close to another sapling.”
8. “You can’t plant this species here.”
9. “Choose another spot on the ground.”
10. “That spot is already in the Work Plan.”
11. “Remove earlier plantings on the Stand Map.”
12. “That planting is no longer in the draft.”
13. “The walk ended. Check your planting on the Stand Map.”
14. “Planting could not be confirmed. Check the Stand Map.”
15. “Check the Work Plan and reopen this rack.”
16. “There’s no sapling here to shelter.”
17. “This sapling already has a shelter.”
18. “Approve and execute on the Stand Map.”
19. “Take out or stow the planting tool. Scroll to choose a species. Left-click to add a draft.”
20. “Close the tablet, stow the planting tool, then pause and choose Return to Stand Map.”

The two shelter messages only translate refusals. The walk cannot request a shelter.

The short HUD labels are “Draft planting”, “Dashed ring · Planned”, “Planting   ·   Draft only”, “Species”, “Stow”, “P  Plant”, “[P] Plant”, “Left-click  Plant   ·   U  Undo   ·   P  Stow” and “Left-click  Plant    Scroll  Species    [U] Undo    [P] Stow”. The remaining readings are “Low light in this square”, “Moderate light in this square”, “Bright light in this square” and “Light not known”.

## Verification and reproduction

Evidence root is `~/ccf-scratch/walk-planting-polish-20261230` (S). The original player and qualification XML remain in sibling `unity-3d-walk-planting-20261230`. Its code was `8bf042716de5d51b9f10232d60a197d3549150d7`. The only subsequent change up to the base was the earlier handoff. The baseline suite counts below come from that XML. The baseline compile and failing regression run were repeated locally.

The tests-only commit `a604dc8240e0332afc95d3ebec11538fed23c098` uses production code identical to the base. See `logs/red`. All nine targeted regressions failed there with 12 unaffected refusal cases passing.

- `Editor/RackPlantingTests.cs` adds four cases. A completed first request still allowed the duplicate, giving two proposals. The same test also checks that a different spot immediately succeeds. The free pause card lacked the new sentence. Both oak and beech had 0.48 opacity instead of the translucent range. These cases also require a private, transparent, depth-write-off material referencing the original leaf atlas and unchanged source material. Two existing cases now require exact light and living-tree wording.
- `Editor/RackTabletFitTests.cs` strengthens the two layout cases. The full European beech chip uses the real light reading. The previous text measured 519 layout units against 447 available at both scales.
- `Tests/PlayMode/RackWalkPlayTests.cs` adds one case. A Plant followed by a confirmed Remove still showed the addition after the next HUD update. The test checks both messages verbatim. The existing HUD fixture also uses the shorter reading.

With Unity closed and the built-code checkout clean, make the local Hub licence available to the isolated Editor profile and run `bash "$S/gate" repeat`. Temporary licence copies were removed after verification. This uses the copied gate, Unity 6000.6.0f1 on Linux with Vulkan, the shared process lock, separate virtual displays and the same isolated Editor preferences as the original qualification (`CCF.RackWalk.AutoCompetitors=0`). EditMode filter is `^Rack.*Tests\.` and PlayMode is `^Rack(Walk|Branches)PlayTests\.`. This is a matched comparison. A fresh preference profile was outside this pass.

| Check | Base | Built code |
|---|---|---|
| Compiler errors | 0 | 0 |
| Compiler warnings | 272 | 272 |
| EditMode | 1,107 / 1,107 | 1,111 / 1,111 |
| PlayMode | 13 / 13 | 14 / 14 |

Final code and player identity are `ffc7fb33eec31f31da1a3a5667c0972435657721`. Only this handoff follows the build. No skipped tests. The warning lists in `logs/baseline.norm` and `logs/final.norm` match byte for byte with source line and column numbers removed. The Editor repeated diagnostics during compilation (549 warning occurrences in the red run and 1,081 on the final run). The distinct warning lines match byte for byte in `logs/red-unique` and `logs/final-unique`. Unity’s incidental stump material rewrite was restored. The Linux builder passed the package check for 187 files. As in the previous build, the whole art pack checksum differed but the required files matched. The builder removed its temporary script, identity resource and metadata and restored Unity’s settings rewrites.

## Player and evidence

The Linux executable relative to S is `build/CCF-Linux-x64/CCF.x86_64`. Its sibling `build-identity.json` records the code commit above.

- Launcher SHA-256 is `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`.
- Folder digest is `b8e8be0ba1852ef263fd0429504d9745f190dd62daaef8dfe0fa3508d0feb4c4`. It includes game data, unlike the launcher hash. From the player directory run `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum`.

### Why there was a second build

During the first 720p player check (`2db3a9d72`), a frame captured about half a second after U showed the plan already removed with the previous message still visible. The server reply can arrive after the HUD update but before the scene is rendered. The first fix only invalidated the message on confirmation. The final version also tracks the pending removal ID and withdraws the matching notice when sending Undo. The existing session test now holds the reply to check the ID and its lifetime. The PlayMode regression also checks the pending frame, where removal is still unconfirmed. The earlier red run predates these extra assertions. The first run's captures remain under `first-pass`. All results below use the rebuilt player.

## Live checks at both sizes

Use the preserved player and this build one at a time with the same private Build A server version. Input came through the virtual display as keyboard, wheel and mouse events. The local relay recorded proposals and replies without changing the data. The test woodland has two racks, a 40 m square footprint and seed 20261. See `play/runs` for snapshots, `input.jsonl`, `proposals.json`, `capture.jsonl`, timing samples and logs.

1. In a free walk after thinning, press P and aim at clear ground within 4 m. Double-click at about 400 ms between presses. Expect one dashed gold ring and the planned planting confirmation. Press U promptly. The addition notice clears while Undo is pending. The ring disappears and the removal message follows confirmation.
2. Scroll to European beech in the shaded square. Look for the one-line reading. Click once, turn and immediately click another clear spot. Two distinct draft orders should appear. Click beside a living tree. Expect the living-tree refusal and no third order. Press Escape to stow, then Escape again for the pause card.
3. For the visual comparison, use the steep woodland four years after thinning. Execute an oak on the Stand Map and add a draft beech. At the same starting position look 3° across and 10° down, then 64° across and 12° down towards the bracken. The two versions show the same three sapling states. The new preview shows individual translucent leaves with vegetation visible through the crown. The leaf layers overlap more densely in places.
4. Open a guided Scenario 1 rack. Press Return, then P. The tutorial, compass, checklist, initial target and controls stay in place without the planting tool. Press H and click. Both versions mark MA-A-0068 as a Habitat Tree.

Both sizes passed these checks. Each free walk sent one Plant for the double-click, one matching Remove, two accepted Plants at different positions and one refused Plant with `PlantTooCloseToAdult`. Two orders remained. The first reply reached the relay before the second press. No duplicate refusal replaced the confirmation. The shaded reading fit on one line for both species.

| Size | Double-click interval | First reply before second press | U after first click | Different-spot click interval |
|---|---|---|---|---|
| 1280×720 | 401 ms | 236 ms | 1,020 ms | 493 ms |
| 1920×1080 | 401 ms | 127 ms | 1,175 ms | 492 ms |

At 720p the addition was gone in the capture about 501 ms after U. At 1080p that sample still showed both the plan and the confirmation. Both sizes showed the removal message within the next half second. A closer 1080p repeat in `proof/extra` captured the message gone at 558 ms, the ring gone at 681 ms and the removal feedback at 802 ms. These are capture times from key input on a slow virtual display. The PlayMode test separately checks the first HUD update. No sampled frame in the final runs showed a removed plan with the old addition message.

## Proof and frame times

In `proof` each stem has `-720p.png` and `-1080p.png`. I inspected the six sheets, their native source frames and the seven extra Undo samples. The 28 files in `proof/raw` are byte copies of the captures, including the early Undo frames. Each image on a sheet is a native-size frame with a separate label. The sheet pixels below the labels were checked against the originals.

- `01-preview-sapling-before-vs-after` compares the previous and final players at the same two poses, including the planted oak and planned beech.
- `02-wording-and-pause-card` shows all three revised strings and the pause card.
- `03-double-click-and-quick-undo` shows the kept confirmation, removal, quick pair and guided Scenario 1 before and after.

Run `python3 verify.py` and `python3 evidence.py` in S to check receipts and regenerate the sheets and timing table. The timing comparison uses one stationary six-second window per state, player and size in the steep woodland at the open-ground pose. Each median excludes the first six samples and the final one. The table gives milliseconds and before/after sample counts. The same Linux Vulkan system, input, display settings, camera and two sapling records were used. All changes are within 10%. These figures measure relative cost on this machine. They do not establish smooth play.

| Size | View | Before ms | After ms | Change | Samples |
|---|---|---|---|---|---|
| 1280x720 | Tool away | 80.86 | 81.95 | +1.4% | 67 / 66 |
| 1280x720 | Ghost | 80.88 | 81.99 | +1.4% | 67 / 66 |
| 1920x1080 | Tool away | 112.49 | 111.31 | -1.1% | 46 / 47 |
| 1920x1080 | Ghost | 112.55 | 111.48 | -1.0% | 46 / 46 |

## Limits and status

- Eleven completed comparison and verification visits exited normally and returned to the Stand Map server. Zero exceptions across all 17 retained Player logs, including earlier checks. One additional startup attempt ended in a native crash before the walk opened. The capture driver hit an X11 BadWindow during discovery and closed the virtual display. The player logged a lost X connection and SIGSEGV. See `startup-retry`. I adjusted only the scratch window lookup to tolerate transient windows and repeated that run successfully on the same binary. No measurements from the failed launch are used.
- The guided visit covered the opening and one Habitat Tree mark. A full tutorial playthrough, other platforms, other resolutions and a new save/load qualification were outside this pass.
- A repository search found the superseded strings only in the previous historical handoff, which was left intact. No personal names, account names or absolute local paths were found in the added lines. The diff is confined to seven existing Unity scripts and this handoff. The preserved player’s folder digest still matches the previous handoff.
- The shared lock is free. The task’s Editors, players, displays and private servers are closed. About 17.7 GiB remained free. Ready for independent review on the local branch. Publication, integration and owner acceptance remain pending.
