# Delta review: L127 combined Linux playtest

Reviewed `33a28cdc1f65ef9f8a24d58d74f41844631f8224` (tip, docs only) over code merge `2eff982b9d3d845579da0c2d86959f9b425bced5`.
Parents: L124 `242dc117d551475b548acc65cfe7b0e69124554e` and L126 `6cd37d218c46703f105083f676ca5cf85d47bae8`. Base `27e3d05329381df2c77c56fdcd8644fda3700413`.

INTEGRATION DECISION: APPROVED

No blocking findings.

## Confirmed

1. **Clean combine.** `git merge-tree --write-tree 242dc117d 6cd37d218` gives tree `00a89977689d1b39846a678a8215f951c125a992`, identical to the merge's tree. The tip adds only HANDOFF.md and two images.
2. **Interaction.** `RackStand.cs` is the only file both sides changed, and no conflict in behaviour was found.
   - The walk plants trees only after the pruned heights arrive. That request has a 1.5 s limit and swallows its own errors, so it cannot fail or indefinitely hold the start. The waypoint and Tree Info work only after planting.
   - The Root ring takes its radius from DBH and terrain, not from branch or crown meshes. The added branches start at 2.3 m, above the ring's collar at 1.24 m.
   - The added branches have no colliders, so aim and E still hit only the trunk.
   - Rack candidates, lens suggestions and Tree Info read marks and rack summaries. The branch code does not write to any of these.
   - The two sides changed different shaders. The pruning cut is applied in all four Spruce passes.
   - Neither side's tests rely on something the other removed or bypassed.
3. **Tests.** All five XMLs show every case passed with none skipped, and each run's recorded commit is the code merge.

   | Suite | Passed | Against L124's final XML |
   |---|---:|---|
   | edit | 978 | none of 933 missing, 45 added |
   | play | 8 | none of 5 missing, 3 added |
   | vulkan | 246 | none of 245 missing, 1 added |
   | gfx | 53 | none of 51 missing, 2 added |
   | branches | 3 | not applicable |

   The 45 added edit cases equal L126's 954 less the 909 shared cases. Every test method in L126's source is in the XMLs except `GoldBarrelSurroundsThePinnedTreeEvenInPreviewAndBehindTheTablet`. L124 deliberately replaced that one with the Root ring test when it removed the gold barrel.
4. **Player.** The build identity names the code merge. All 187 manifest entries match by SHA-256, with no extra or missing files. A byte search found no personal name, email or path from this computer. The only absolute paths are the vendors' own, inside stock Unity, libdecor and Newtonsoft binaries.
   The whole-pack art warning did exist before. L124's build output has the same text, and the L122, L123, L124 and L127 manifests record the same whole-pack checksum and the same matching checksum for the six required files.
5. **On screen.** See below.
6. **Protected paths.** Nothing under Tools, Packages or ProjectSettings, and no scene, prefab, `.asset` or `.p0ref` file, differs from the base or either parent. No files were deleted. No LOD or quality reduction was added. The remote `main`, `integration/unity-3d` and `integration/2d-sim` heads match the brief.

## Notes (not blocking)

- **N1, evidence.** L126's own XMLs are no longer at the evidence path its handoff names, so its 954 could not be compared case by case. The source comparison and count above stand in for it. Reproduce: list `~/ccf-scratch/unity-3d-tree-structure-v1-20261229/`.
- **N2, evidence.** The whole-pack warning is not in the Unity build log beside the L124 player. It is in `~/ccf-scratch/unity-3d-field-record-20261229/repair/logs/build-final.out` and in the player's manifest.

## Run by this reviewer

One launch of the L127 player at 1920 x 1080 with Vulkan, on a private display with its own Stand Map host and disposable saves. It exited with code 0, no exceptions, and the walk returned normally.

- E opened Tree Info for R1-73 with its ranked competitors. Tab opened the Stand Map, and B expanded and restored it.
- Picking R1-94 on the Stand Map, opening its Tree Info and setting a waypoint all worked. The Root ring appeared at 13 m, partly behind the tablet.
- Dead lower branches showed on unpruned Sitka spruce. R1-73, after a real 2.5 m lift, kept its higher stubs and its Crop paint.
- Moss and litter blended on the floor.

The script pressed Tab where Esc lowers the tablet, so the tablet stayed up for the rest of the walk. The unobstructed Root ring at 6 m, the floor close up and the 2.5 m to 5 m lift comparison were therefore checked from the builder's captures, which show them correctly.

Also run: the merge comparison, manifest hashing, byte search, test-name comparison and path checks. The Unity suites and the player build were read from evidence, not rerun.

## Untested

A 6.5 m lift live in this player, Scots pine close up, save and reload, other scenarios, other resolutions, Windows, and performance.
