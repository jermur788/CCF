APPROVED

# Independent review: ribbon stake, Option 1

Read-only review of the exported files, dated 2 January 2027. Buffer parsing, Blender 4.5.9 re-imports and renders used the reviewer's own scripts. The pack was not changed.

| # | Requirement | Result | Measured evidence |
| --- | --- | --- | --- |
| 1 | Match to Option 1 | PASS | Same section (0.103 x 0.087 m), tie height, painted band, gold upper tail and cream lower tail. The slab-like mockup knot is now a believable tie. Tails reach x = 0.576 m. |
| 2 | Timber | PASS | 1.140 m above ground. Rounded top edges, growth rings and checks on the cut end, grain and knots on the sides. Roughness 0.780-0.898, metallic 0. No plastic look at arm's length. |
| 3 | Burial and pivot | PASS | Lowest point Y = -0.100 m. Root and both meshes at the origin. The low view shows a clean ground intersection with no gap. |
| 4 | Ribbon | PASS | Palette #FFFEF3, #F2D472 and #10231F matches the Survey pin at the named commit. Roughness 0.729-0.871, no emission. Front, end-on (both ends) and behind all read at 3 m and 13 m in shade and sun. At 13 m in very dark test shade, the brightest 100 pixels averaged 46-67 against a background median of 4-9 (0-255). The side facing away from the tails is weakest. |
| 5 | Geometry | PASS | 7,648 triangles in 6 closed shells, all with positive volume. 0 open or non-manifold edges, 0 winding errors, 0 zero-area faces, 0 opposed normals. Tangents are unit length, perpendicular and aligned with the UVs. No shell intersects itself. 189,111 outside rays gave 0 back-face first hits. Area-weighted UV stretch at the 95th percentile: timber 1.05, ribbon 2.18, with none visible. Shell crossings are confined to the tie, and no poke-through or hovering was seen. |
| 6 | Exports | PASS | Both import into an empty scene upright, at scale 1, with the right names and textures. FBX and GLB positions agree within 0.0002 mm and UVs within 0.00000003. Normals differ by at most 0.014 per component. FBX is Y up, unit factor 100, identity node transforms, with valid tangents. Mask R = 0, G = occlusion, A = 255 - roughness exactly. Normal maps are +Y. |
| 7 | Provenance | PASS | The texture script uses only seeded noise and maths. The build loads only those maps. Licence notes are candid about uncredited references. All 11 checksums and all 10 manifest hashes verify. |
| 8 | Comparison sheets | PASS | Three sheets at each exact size. Option 1 is left, model right, with shade, sun and tie close-up. Exported vertices projected through the approved camera land on the model renders. The right panels match those renders within 0.7-1.5 levels out of 255. |
| 9 | Privacy | PASS | No personal names, handles or absolute host paths found in text, FBX fields, GLB JSON, PNG chunks or the source file. No "corridor" wording. |

## Findings

**Blocking:** none.

**Low, documentation only:** NOTES.md asks for 0.58 m of clearance along local +X. That is correct in the FBX and GLB files. Unity's FBX importer normally mirrors X when it converts handedness, so the tails should point along local **-X** in Unity. Fix: add "-X after Unity FBX import; confirm in the Editor" to that line.

## Notes, not defects

- The GLB has no occlusion texture. NOTES.md lists what it embeds. Use the supplied mask map in Unity.
- Flagging occlusion is a constant 255, so folds rely on scene lighting and ambient occlusion.
- If placement code can choose yaw, avoid pointing the tails directly away from the player's usual approach.

## Not tested

- Unity import, material assignment, mipmaps, anti-aliasing, terrain slopes, walking visibility and runtime cost.
- Exact approved game lighting in the reviewer's renders. Those used simple dark trunks and estimated lights.
- The close-up sheet's camera was checked from its script and by eye, without a separate projection test.
- Reference links were not opened.

## Key renders

- `m3.png`: 3 m, shade above sun; front, end-on, behind, opposite end
- `m13.png`: 13 m, same order
- `mc.png`: knot, end-on knot, wrap from behind, ground line
- `md.png`: knot from below, sawn top, knot close-up, tails from both sides
- `full.png`: larger knot, wrap and ground-line views
