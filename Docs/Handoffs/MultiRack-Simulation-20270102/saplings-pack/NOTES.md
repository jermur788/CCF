# Winter planting stock

Two original dormant transplants for CCF. No standalone licence has been granted. Visual approval is pending. See [photo register](references/SOURCES.md) for private nursery imagery and Commons credits. Keep the references folder and all four private boards out of public distribution.

| Model | Above collar | Root depth | Stem triangles | Root triangles | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| European beech | 536.9 mm | 180.2 mm | 3,906 | 3,888 | 7,794 |
| Sessile oak | 496.8 mm | 193.7 mm | 4,494 | 3,366 | 7,860 |

## Placement and materials

Use the species parent at unit scale. Both meshes share its collar origin. The ground is Y = 0 in the exports and Z = 0 in Blender. Disable only the Roots child when planted. The stem, buds and material are shared across uses. No foliage cards, alternate stock shapes or LODs. Closed intersecting shells represent branches, scales, scars and rootlets. UV islands reuse procedural atlas regions and are unsuitable for unique lightmap baking.

Each species has a single opaque material. GLB embeds the three maps. FBX references the adjacent textures directory. Base colour is sRGB. Normals are tangent-space +Y. Roughness is linear. The additional linear UnityMask supplies metallic in red, white occlusion in green, zero detail in blue and inverse roughness in alpha for a smoothness workflow. Automatic shader assignment in Unity is unverified.

## Evidence and limits

The [manifest](exports/asset-manifest.json) records per-file checks and hashes. Blender 4.5.9 reloaded each export in an empty scene with one material and three resolved maps. Raw GLB positions, indices, normals, tangents and UVs were read independently. Exact XYZ welding removes UV and shading splits for edge counting. Each connected shell has positive signed volume. Checks found zero open or non-manifold edges, inconsistent edge directions, opposed normals, zero-area triangles or degenerate UV triangles. The Blender sources also reopened. SHA256SUMS.txt at the workshop root covers the packet and the copy in exports covers that subtree.

The session used the earlier planting kit from a scratch copy. The comparison renders use the exported GLBs. Twelve linked instances fill one compartment. The grips use the full planting pose at frame 61 with a 10 cm collar offset below the grip. The planting panel composites root-hidden instances over the supplied open-gap frame. It is a visual mock-up with approximate perspective and contact shadows. Scale bars are calibrated to the whole-plant orthographic renders only. Nursery pictures are uncalibrated. The winter oak bundle is English oak, used only for habit and roots. The individual sessile oak reference is in leaf. Both oak bud studies are sessile oak. Beech is leafless by design.

No Unity import, runtime lighting, performance, planting animation sweep, collision or clearance certification was performed. No exhaustive shell intersection test or botanical validation. No change to a repository or approved source asset. Existing unrelated coordination edits were left untouched.

## Production record

The scripts directory contains procedural atlas generation, Blender construction and export, source cleanup, reopening, raw and imported mesh checks, Cycles rendering, sheet layout and packaging. Render reconstruction uses a scratch copy of the approved Planting.blend, its original relative workshop neighbour for textures and the supplied backdrop collection. Temporary downloads and the copied rig are excluded from delivery. Scratch retains the camera targets and numeric check reports. No source photography is used in the material generator.
