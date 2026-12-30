# Independent review: draft planting in the 3D walk, Build A

- **Commit reviewed:** `8b75fac7b84964dc1a96dc37ac4fa7b4ae7b549f`. Code is `56c1d4f7241479fd59483081ffc3130ec2a98728`; only documents changed after it.
- **Base:** `76406e9ec7da8edaf12910ae91683c22186ccd91`
- **Reviewed:** 2026-12-30, on `review/multi-2d-bridge-walk-planting-20261230`. The reviewer did not write the code and changed only this file.
- **How:** the base and reviewed commits were exported with `git archive` to `~/ccf-scratch/bridge-walk-planting-20261230-review/`, built there and run there. No Unity was used.

No blocking problem was found.

## Requirements

| Requirement | Result | Evidence |
|---|---|---|
| A walk can remove a draft planting it added | VERIFIED | Live server: order `P2W0001` was planted, removed and gone from the snapshot. |
| Removal is limited to this walk, this rack and before approval | VERIFIED | `RequireWalkPlanting` checks approval, order, rack and ownership in that order. Disabling the rack or ownership check makes the new tests fail. |
| Lease, fence, walk, observe-only and requestId checks apply to Remove | VERIFIED | Remove goes through the same gate as marks. The new tests cover each refusal. Live: a stale fence, an ended walk and a Remove without a requestId but with an old fence all returned 409. |
| A repeated request cannot remove twice or remove another order | VERIFIED | Live: the replay was byte-identical and moved no revision. After replanting at the same spot the new order had a new ID, and replaying the old Remove left it alone. The same order listed twice in one batch was removed once. |
| Walk summary and return counts stay correct | VERIFIED | Live: after several removals, the walk reply, the snapshot and the Stand Map plan all held the same single order. |
| Remove leaves the same state as the Stand Map's own remove | VERIFIED | Both call the engine's `RemovePlanting`. Save files made after a plant, shelter and two removals were byte-identical by either route, and identical to the base using the Stand Map route. |
| `plannedPlanting` shows this rack's pending and approved orders, Stand Map ones included, never executed ones | VERIFIED | New tests, plus live snapshots of both racks. Showing every rack, or leaving out approved orders, makes the tests fail. |
| State is honest after save and load | VERIFIED | See "Saved approvals" below. |
| Status flag `draftPlantingRemoval: true`, contract still 2 | VERIFIED | Live status reply. |
| Requests without the new features get the same replies | VERIFIED | Seven live replies (status, snapshot, walk, plant, wrong kind, other rack, refused plant) matched the base byte for byte after removing the two additions and masking random IDs. |
| The current Unity client keeps working | VERIFIED by reading | At `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`, `RackSession.cs` parses replies as `JObject` and reads named fields, so an extra snapshot field is ignored. It never requests `status` and sends no planting. Not run in Unity. |
| No engine, save format, random-number, Stand Map or Assets change | VERIFIED | No file under `src/Core`, the page scripts or `Assets` differs. The Stand Map's saved result is byte-identical to the base. |
| Only permitted files; no private names or absolute paths | VERIFIED | Ten files: three server, six bridge test files including the README, and the handoff. A search of added lines for private names and absolute home or media paths found none. |

## Saved approvals

The builder's statement is correct, and the behaviour is not new. On the base, an approved planting that was saved, then loaded after a server restart, came back with `workPlanApproved: false`, one pending order and no approved orders. `Phase1RootMapping.cs` does this on purpose: it never rebuilds an approval. The reviewed code did the same, and `plannedPlanting` correctly changed from `approved` to `pending`.

## Findings

No blocking findings. Four notes, none needing a change before merging:

1. **Note: an older-style walk can plant in another rack but cannot undo it.** A walk registered without `walkKind`, `mode` or `objective` may plant outside its rack, as on the base, but Remove answers `OutsideWalkRack`. Reproduce: register `{rackIndex: 0, fence}`, plant in `MA-B`, then remove that order. Nothing is harmed and the Stand Map can remove it. The planned Unity tool uses a rack walk, which cannot reach this. File: `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.Planting.cs`, `RequireWalkPlanting`.
2. **Note: a refused Remove returns `orderId: null`.** In a batch, the client must match results by position. The handoff says so. Same file, the `catch` block.
3. **Note: the message for an unknown `kind` still lists only Plant and Shelter.** This was kept on purpose so old replies stay identical. Same file, `PlantingProblem`.
4. **Note: undoing a plant does not undo its shelter.** The Stand Map's own remove command behaves the same way. Build B should undo the shelter first, as the handoff says.

## Tests run by the reviewer

| Test | Base | Reviewed commit |
|---|---|---|
| UnityBridge, all four parts | not rerun | 68,661 passed, 0 failed |
| Release build of UnityBridge | 0 warnings, 0 errors | 0 warnings, 0 errors |
| Quick-Mark API | 2 passed, then stops at line 90 | same; logs match apart from port and folder |
| `mark-wording.test.mjs` and `theme.test.mjs` | 1 passed, 2 failed | same; logs match apart from folder and timings |
| Multi-rack HTTP smoke | 308 passed, 1 failed (J99) | 308 passed, 1 failed (J99) |
| Live HTTP sequence | replies captured for comparison | 14 checks passed, 0 failed |
| Save comparison and load after restart | Stand Map route | both routes, all files identical |

The existing failures were rerun on the exported base, not only read from the builder's logs, and are the same there.

**Do the new tests catch breakage?** Yes. Seven faults were added one at a time to a scratch copy and each made the planting tests fail: no rack check, no ownership check, walk entry kept after removal, removal reported but not done, no replay, orders from every rack, and approved orders left out. The same copy with no fault switched on passed.

**Not rerun:** Core, Phase1.Save, the single-rack smoke and the rest of the node scripts. For these the builder's results stand. No Unity input or drawing was tested.

Servers used random private ports and all were stopped.

INTEGRATION DECISION: APPROVED
