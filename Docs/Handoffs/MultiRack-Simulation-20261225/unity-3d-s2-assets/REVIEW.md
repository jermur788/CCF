# Independent review of Scenario 2 woodland assets

Reviewed `bafd246b0092aca3e22035a0186ebb489f87d392` against `8956a3b043400cfa5ecb18e2806bbe7cea204004`. The last asset and test change was `4cf560693069d1b1334bf51de1d9e845220dad3b`. The last commit changed the handoff only.

## Checks

- Ran `sha256sum -c SHA256SUMS` from each approved pack’s reports folder. Packs 3 through 7 passed 55, 158, 107, 93 and 86 entries respectively, 499 of 499 in total. All five manifest seals match the brief. The Pack 7 approval names the same seal.
- Reviewed the full C# change and the import, material and prefab settings. The 44 models import normals and skip embedded materials. The 62 textures use mipmaps, trilinear filtering and repeat wrapping. All 10 cutout maps preserve coverage. Pack 7 has outward faces on both sides of each leaf. Its front-face rendering follows the pack instructions. Across 24 materials the source green channel and smoothness give 0.8512–0.9569 effective roughness before GPU compression. The shared shader uses zero metallic.
- All 44 prefabs are collider-free on disk. Standing stems get their colliders at runtime. All 60 renderers have shadows enabled. There are no new prefab LOD groups. The floor uses distance limits, including a 30 m cutoff for bluebells and a 24 m shadow range for shrubs. Selection and placement use snapshot data, stable IDs and seeded cells. I found no simulation, save, scene lighting or terrain system changes.
- Ran `tools/nunit independent` with Unity 6000.6.0f1 using isolated review output. **598/598 passed** in a 260 s Editor run, with zero skipped, failed or inconclusive. The incremental compile emitted no C# diagnostics. Compared the full base and final compile logs separately. Both have zero C# errors and the same 549 warning lines, 272 distinct after normalising one truncated filename. The recorded base suite passed 508/508.
- Sampled the deliberate failures. The old Habitat meshes failed 6 of 12 cases and removing rack clearance failed the log test. My run found zero detached parts among 476 beech and 437 oak pieces using the branch test’s 20 mm proximity threshold. At eight fitted sizes the minimum embedded shares were 72% for the beech fungi and 36% for the oak stub.
- Checked all 392 changed paths, 380 under Assets and 12 in the handoff. No fence violation, duplicate new texture, LFS pointer or private identifier found in the diff, eight commit messages or binary metadata. Largest file was 6,293,788 bytes. `git diff --check` reported only Unity trailing spaces on 1,011 metadata lines, 24 material lines and 26 prefab lines.
- Sampled all 14 builder walk summaries including two base runs. All returned with zero exceptions. The six-species timing logs give median changes of +1.9 ms south, +4.1 ms north and +3.5 ms looking up. The Scenario 1 timings in the handoff predate the final repair. I did not repeat the benchmark or build for Windows.

## Independent player checks

Used the L74 Linux release player with Vulkan and real mouse and keyboard events on a private 896 × 504 display. The loopback harness replayed snapshots and accepted draft marks locally. Evidence names below are relative to the review evidence folder.

| Run | What I observed |
|---|---|
| `sitka` | 225 stems on Scenario 1. Floor layout `16CFDA00` matches the base run. No mixed flora, brash or gate. |
| `mixed` | 501 stems from the unmodified three-species host snapshot. 17 broadleaf snags, 12 logs including 3 broadleaf, 16 brash mats from 48 recent stumps, 9 shrubs, 72 low plants and a gate with a large stack. |
| `six` | 501 stems in the relabelled six-species fixture. Aimed at common alder 137, Scots pine 85 and downy birch 98 and sprayed each with the Crop can. All 3 proposals were accepted. I saw the correct species, blue bands on bark, thin rings, hand and can in all three pictures. |
| `watch` | The real mixed stand with four Habitat flags added. I walked around beech 135 and oak 108, then looked at their bases, undersides and crowns from near and farther away. All eight close side views identified the right tree. The beech brackets appeared joined to the trunk and the dark openings stayed within the visible silhouettes. |
| `limits` | Synthetic 14-stem snapshot. One dead tree of each species yielded 3 hollow and 1 tall broadleaf snag plus 2 conifer snags. A 3.55 m birch, 4.01 m alder and 29 m pine with a 55 cm DBH and 1.3 m crown radius selected BirchSapling, AlderOpen and PineHabitat. All 3 planted juveniles loaded, one in a shelter. The unnamed stump used the fallback. |

The first limits run was interrupted by the command runner after the four Habitat pictures. I repeated that snapshot in `repeat` and confirmed the unknown species displayed “Other species” and “Stand-in model”. The `empty` run opened with zero stems. The `future` run is described below. All seven completed runs exited 0 and released the walk once each. All eight logs including the interrupted run had zero exceptions. The stripped post-processing shader warnings also occur on the base player. I inspected all 30 captures at native size. I did not independently exercise the tablet or a full competitor sequence.

## Owner watch items

**Undersides pass.** At eye level and looking up, the two crowns retained variation in the leaves and readable branches. In `runs/watch/form-MA-A-0108-up.png` the oak sample gave 51 at the fifth percentile and 90 at the median. In `form-MA-A-0135-up.png` the beech gave 75 and 96. Both had 0.0% at or below 4. These are screen luma values out of 255 using the supplied leaf mask on boxes (395,247)–(500,351) and (370,242)–(508,337). They describe sampled patches, not the entire canopy.

**Beech colour passes.** The yellow-green sits naturally beside existing beech and oak and reads as brighter than the dense Sitka. I compared the level and upward pictures with the unmarked mixed walk. The beech patch averaged 80° hue against 79° for the neighbouring broadleaf patch at (665,352)–(763,437). I see no reason to tint the Habitat materials or adjust daylight.

## Findings

### BLOCKING 1 — Habitat oak and beech can bypass both reworked models

Open `limits.json` as a rack walk. Trees 11 and 12 are living Habitat oak and beech at 10 and 11.99 m. P13 and P14 are living Habitat oak and beech at 19 and 20 m with promoted `PL-` IDs. The HUD identifies all four as Habitat. The forms log has one YoungOakPole and one YoungBeechPole, with zero OakHabitat or BeechHabitat. See the four trunk pictures in `runs/limits`.

In `Bridge/RackStand.cs` lines 396–407, young forms win below 12 m. Above that threshold `RackBroadleafForms.Shows` excludes every promoted planted ID. The host promotes broadleaves with that prefix and allows living trees without conflicting orders to receive Habitat marks irrespective of height or origin. These are standing trees in the snapshot, separate from unpromoted saplings. Players miss the promised hollow and other Habitat cues even after reopening the walk.

Route living Habitat oak and beech before those exclusions. Test the actual models instantiated by PlantRack on both sides of 12 m and with promoted IDs. The current “EveryHabitat” test calls the selector directly at 20 m, so it passes even when the walk never calls that selector.

### BLOCKING 2 — A future cut creates fresh harvest scenery

Replay `future.json`, with stand year 1, one living beech and a single non-buffer beech stump dated year 2. The player logged `mats=1 freshStumps=1` and `stack=StackSmall freshStumps=1`. The damaged snapshot supplies no credible past cut. Players see fresh brash and stacked timber a year before the only recorded felling.

`RackStumps.Cuts` computes an age of −1 and `RackHarvestDressing.Fresh` at line 39 accepts every age at or below two. Require a nonnegative age as well. Apply that check to fresh log eligibility in `RackFallenLogs.Choose` too. Add a negative-age case alongside ages 0, 2 and 3. I verified the failure with damaged input only.

### BLOCKING 3 — The required picking test can pass with unpickable trees

In `Editor/RackMixedWoodlandTests.cs` lines 188–199, the test accepts any enabled capsule or populated mesh collider, then submits the ID directly to the session. A concrete fault to try in a disposable copy is to set every collider on a newly created pine to the Ignore Raycast layer after AimAtBark. Neither assertion reads the layer and the proposal bypasses aiming. The default raycast at `RackStand.cs` line 815 would miss that pine, leaving players unable to select or spray it. This is a source-level counterexample. I did not mutate the review checkout. All three live marks succeeded on the submitted build.

Exercise the walk’s raycast and hit-to-ID lookup from a clear position at marking height for each new species before proposing. Confirm the layer fault turns that test red.

### NOTE — The handoff understates the largest beech hollow measurement

Read the eight `HOLLOW BeechHabitat` rows in either final test XML. The 23.8 cm tree measures 1.4 mm, while the 62 cm tree reaches 3.1 mm. Both pass the size-dependent tolerance. I saw no projecting slab on Tree 135. Correct the reported maximum so the owner can judge the larger size.

INTEGRATION DECISION: NEEDS CHANGES
