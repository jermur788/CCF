# B09 marking repair · independent G2/G3 re-review

Reviewed `feat/unity-b09-bridge-surround-20261217` detached at `8e177536ace3ec0f876baea729cf89c867cfe8c9`. Build source `36a51031c69ecd04a3c4870aad5ed0156e03bf31`. Previous review `2434c683` / source `e3f30c34`, B08 base `4b603d38`, context `bdeb6a32`.

**Finding 1 closed. No blockers.** In the full delta only `Bridge/RackStand.cs` changed outside this handoff. The bar and input use the same decision. I checked it against Management's bridge and Crop, Habitat and Fell session commands. Eligibility uses the recorded mark. Returning to it removes the proposal.

## Player and Management

I ran 12 Linux L22 sessions and five P22 probe sessions against isolated real Management. All 17 exited 0 and unlocked. No bridge URL, token or lease ID in Player logs or console output.

| Reproduction | Observed on return |
| --- | --- |
| Rack 1 Tree 68, recorded Fell, X then hidden C at 1080p | Band stayed off, removal stayed staged, Management removed Fell |
| Same tree, recorded Crop, H then hidden X at 720p | Green Habitat band and staged badge held, Management recorded Habitat |
| Mixed stand after one year, inspect standing dead Rack 1 Tree 43, press H | No band, badge or proposal. No change |

Repeated keys, switching, same-key removal and Backspace passed. Restoring Crop sent no proposals request. Both observe-only kinds and an approved plan blocked changes. A deliberately incomplete snapshot produced a visible refusal and preserved Crop.

On P22 I inspected Rack 1 Tree 24 while aiming at Rack 2 Tree 23. C, X, H changed only the inspected tree. After closing inspection I marked the second tree to fell. Bands, badges and counts of 0, 1 and 2 agreed. Menu return recorded Habitat and Fell. Reopening from Rack 2 and closing the window recorded Crop and cleared Fell.

**Notes.** Queue Prune on Tree 68, open the walk, press H and return. The snapshot omits Prune, so H stages Habitat. Management correctly refuses it, explains why and records no change. This limits the handoff's claim that keys no longer send refused changes. The refusal path works without altering a snapshot.

A stale state request on the second probe launch caused a probe-only startup exception. Clearing the command between launches and repeating both racks gave the same results without exceptions.

## Build evidence and limits

Windows ZIP SHA-256 `26deb8e02cd9be95cb0eb375da603ca092418adbbac7f7c79b1b3321229ade7e`. Passed `sha256sum` and `verify_windows_archive.py --commit` with the full source SHA. Independent scan of 157 entries found no personal or host paths, libonigwrap.dll, DontShip or probe. B06–B08 sidecars and handoff checksums matched.

Both platforms' compiler symbols contained all 201 project C# source hashes, including the repair. Stripped game assemblies matched the deliveries. Rehashed all 187 Linux manifest files and build tooling. B09 identifies the current build and attributes the earlier pictures, boundary, standalone and timing evidence to `e3f30c3`.

No Windows execution, launcher, rebuild, full matrix repeat or integration. Used P22 for dead-tree positioning and two-rack state checks.

INTEGRATION DECISION: APPROVE
