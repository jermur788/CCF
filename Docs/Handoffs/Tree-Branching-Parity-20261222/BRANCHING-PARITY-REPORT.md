# Sitka spruce branching in the linked walk

22 December 2026 · Primary Builder & Automated Tester · Offline handoff for independent review

**Finding.** The strongest match for the thorn-like lower stem is **Sitka spruce, CropInteriorB**. Only this form has the five conspicuous tiers of added dead limbs. The model identity and its use in the linked walk are verifiable. Matching it to the particular playtest tree remains an inference because there is no screenshot, tree ID or snapshot for that sighting.

**Result.** The lower stem is clear at walking height. Short weathered stubs give way to a few swept boughs higher up. The separate crown, stem profile, root and original small deadwood details are intact. The comparison sheets show how this reads between two cleaner Sitkas.

## Scope and custody

- Dedicated branch `feat/unity-tree-branching-parity-20261222`, based on `origin/feat/unity-species-stumps-moss-20261220` at `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`. Context commit `bdeb6a324acaf4129c10fb0846faac8b64974360`. Clean starting checkout.
- The coordinator explicitly assigned this bounded offline Blender implementation and automated verification to `codex/gpt-6.3-astra/high`. Blender 4.5.9 LTS was available locally. Independent review and publication remain with the coordinator.
- The only production change is `Assets/ForestPrototype/Art/SitkaVariationsB11/Models/sitka-crop-interior-b.fbx`. The only other Git file is `Docs/Handoffs/Tree-Branching-Parity-20261222/BRANCHING-PARITY-REPORT.md`.
- CCF original geometry, derived from the existing B13 asset, plus original procedural replacement wood. The input matches the 18 December Sitka eye-level workshop manifest. See `Docs/Handoffs/Unity-Visual-Overhaul-20261216/windows/RightsAudit.md` for the first-party needle atlas and the colour-adjusted CC0 1.0 [Poly Haven Pine Bark](https://polyhaven.com/a/pine_bark) stand-in. The FBX embeds no maps. Existing project textures were used for the offline renders. No new external assets, licences or dependencies.
- No changes to scripts, prefabs, import settings, GUIDs, materials, scenes, packages, saves, simulation, reference data or other forms. This is visual calibration for a standing tree. It makes no claim about branch survival, pruning state or defect frequency.

## How the tree reaches the player

`ProjectSettings/EditorBuildSettings.asset` enables `Assets/Scenes/ForestTest.unity`. Its spawner has mature visual sets for beech and sessile oak. In `Assets/ForestPrototype`, the requested linked walk takes `UI/StandaloneSessionMenu.Walk.cs` through `Bridge/StandaloneSessionMenu.Bridge.cs` to `RackStand.PlantRack` and `Plant`. Living Sitkas resolve through `Bridge/RackSitkaForms.cs`. Established broadleaves have their own selector. The separate standalone plantation display can use `Woodland/SitkaInterior` and recorded low wood. The B11 model change is scoped to its actual resource users.

Habitat and crop designations select Habitat and CropInterior respectively. For other Sitkas the ID hash modulo three must be zero for an interior pick. The second hash, `WoodlandSpruce.Variation(id + "/form") % 100`, selects CropInteriorB for buckets 35–63. This is 29 of 100 interior buckets. The prefab `Resources/SitkaB11/SitkaCropInteriorB.prefab` references the FBX GUID `07ba59d2bf2e2039980bf589ea5d5503` twice, for Trunk and Crown. The shader fits stem width separately from the outer crown.

Historical runtime corroboration comes from the Files CCF archive at `Verification/Unity-Species-Stumps-20261220/polish/build/logs/live-final-Player.log`, lines 363–364. The walk included 3 CropInteriorB, 12 CropInterior, 22 CropReleased, 12 Wolf, 3 Forked, 1 ForkedB and 1 BrokenTop among 54 Sitkas, plus oak and beech. This log predates the replacement.

## Geometry audit

The offline scan covered all eight Sitka, seven oak and seven beech form FBXs and the three separate Pass 7 interior distances. Each of the 22 selectable form files resolved to one matching resource prefab. For a reproducible lower-stem comparison, group faces within each material by shared vertex position rounded to five decimal places in metres. Measure horizontal radius from the root axis. Estimate attachment height by averaging heights within 2 cm of each group's minimum radius. Count Trunk deadwood groups attached at 2.5 to under 7.5 m, minimum radius under 0.26 m, vertical span under 2.5 m and maximum radius above the indicated threshold. These source-scale thresholds describe silhouettes, not biological categories. Crown foliage, forks and Habitat shelves are distinct.

| Sitka form | Beyond 0.30 m | Beyond 0.80 m |
|---|---:|---:|
| CropInteriorB before | 27 | 23 |
| CropInteriorB after | 9 | 2 |
| CropInterior | 0 | 0 |
| CropReleased | 0 | 0 |
| Forked | 9 | 0 |
| ForkedB | 13 | 0 |
| BrokenTop | 17 | 4 |
| Wolf | 12 | 9 |
| Habitat | 0 | 0 |

Wolf also has low live crown geometry, with foliage down to 2.60 m. CropInteriorB foliage starts at 9.14 m, leaving the repetitive limbs exposed. The other species lack this added Sitka deadwood pattern. The original `Workshops/Sitka-EyeLevel-20261218/derive.py` and the matching FBX confirm 5, 6, 5, 6 and 5 primary limbs around 2.96, 3.78, 4.62, 5.47 and 6.73 m. Each of the 27 used the same 28-triangle construction. Seventeen had paired 10-triangle shoots. These 61 pieces account for the final 1,096 Trunk triangles, starting at face 1380, zero based.

## Replacement and checks

Ten primary remnants are placed unevenly from 3.24 to 7.39 m. Four are short stubs, six are longer boughs and four carry a single side shoot. The shortest stub stays inside 0.30 m. Runs beyond bark vary from 0.105 to 0.89 m, with varied insertion pitch, lateral bend, droop, lift and broken ends. Flared collars overlap the stem, with longitudinal UVs and vertex tint in the existing deadwood material. These are closed intersecting pieces, preserving the original stem surface. The builder uses Blender mesh data and its binary FBX writer to replace just the added geometry while preserving object identities and untouched channel values.

| Measure | Before | After |
|---|---:|---:|
| FBX bytes | 685,900 | 670,108 |
| Trunk control points | 1,664 | 1,482 |
| Crown control points | 16,875 | 16,875 |
| Trunk bark / deadwood triangles | 1,184 / 1,292 | 1,184 / 1,292 |
| Crown branch / foliage triangles | 1,641 / 7,538 | 1,641 / 7,538 |
| Total triangles | 11,655 | 11,655 |

The file shrank by 15,792 bytes. The single-tier form remains below the workshop budget of 12,000 triangles, with exactly the slot counts required by `Tools/Build/Woodland/ImportSitkaVariations.cs`. There are no companion LOD meshes to update. The original two renderers and four slots remain. Control points do not predict Unity's final vertex count after UV and normal splits.

**57 offline checks passed** in `scripts/check.py`. The model rebuilt byte-identically on a second run.

- Empty-scene imports of both versions returned only Trunk and Crown. Positive Y up, metre units, unit scale, origin at Y = 0, top at 22.02 m. Retained the required buried skirt to Y = −0.20 m. Crown bounds still determine overall width and the prefab source radius remains 3.4463682 m.
- Original FBX object IDs, names, order, model transforms, materials and connections match. The full Crown data matches. The first 906 Trunk points and 1,380 faces retain positions, indices, normals, UVs and colours. Both objects carry UVMap, Col and custom normals. Recalculated tangents are finite. All replacement UV triangles have positive absolute area.
- Zero inverted face normals by geometric versus mean imported normal over 11,655 faces. No corner normal opposed its face across the complete replacement FBX, including all 3,288 new corners. All 14 new parts have paired edges, positive signed volume, parent contact and no self-crossings at stem fit factors 0.60, 0.85, 1.00, 1.15 and 1.40, using the radial blend in `WoodlandUpgrade/Shaders/Spruce.shader`. These are sample fits. Open foliage cards use the face-normal test.
- The FBX author field is blank. String metadata was checked for private paths and email addresses.

SHA-256 before `863230ccf73a9e539fbb13018e308eebec8490cc2115272cd2f3d6d56b3bf879`

SHA-256 after `8fdccf7af41955ca00ca9497960c833af1f3c4abe649c1d5a0e0b9fc54404f66`

## Evidence and reproduction

The offline archive is `Workshops/Tree-Branching-Parity-20261222/` under the Files CCF root. It contains the source copies, builder, measurements, render setup, raw frames and report. The following two comparison sheets were visually inspected.

- `comparisons/01_BEFORE_VS_AFTER_BRANCHING.jpg` shows the five original rows against the rebuilt stem at 1.65 m camera height, then looking 40° up with an additional 40° turn. The repeated long spokes and paired spikes have gone. Short collars sit against the bark with no visible gaps.
- `comparisons/02_MIXED_STAND_PARITY.jpg` keeps CropInteriorB centred between CropInterior and CropReleased, with sessile oak and beech at the sides. The lower stem now fits the neighbouring silhouettes and the upper remnants remain distinguishable. Both views use identical cameras within each pair. The Cycles lighting, foliage fill and source-scale placement are approximations. The stand is a comparison fixture.

For a repeat, use a disposable copy of the workshop, set `REPO` to the checkout root and `B` to the verified Blender 4.5.9 executable. Run from that copy with the archived `before/` inputs. The builder overwrites the copy's `after/` output. Check the original measured values in `reports/audit-before.txt`, `reports/audit-after.txt`, `reports/parts.json` and `reports/check.log`.

```bash
export REPO
run_blender() {
  "$B" -b --factory-startup --offline-mode -t 6 --python-exit-code 1 -P "$@"
}
run_blender scripts/audit.py -- before
run_blender scripts/rebuild.py
run_blender scripts/audit.py -- after
run_blender scripts/check.py -- after
sha256sum --check reports/outputs.sha256
run_blender scripts/render.py -- before solo mixed
run_blender scripts/render.py -- after solo mixed
bash scripts/sheets.sh
```

The checksum list covers the archived FBX and JPEGs. ImageMagick and Open Sans were used for sheet layout. Render bytes may vary with hardware.

## Remaining Unity gates

Ready for independent review on the task branch. Unity import, gameplay, frame timing, integration and player acceptance remain unverified. No Unity process or live session was started.

1. In an authorised Unity 6000.6.0f1 lane, reimport only the updated FBX. Confirm a clean Console, intact Trunk and Crown mesh references on SitkaCropInteriorB and the four correct materials. Check the ground pivot, buried skirt and single distance tier.
2. Open ForestTest through the linked walk with a known snapshot for the racks. Confirm a positive CropInteriorB count in `CCF_RACK_SITKA_FORMS` and locate the matching clone. Compare it with CropInterior and CropReleased from eye height and looking up at several yaw angles. Expect shorter, irregular wood, continuous bark, unchanged crown and no floating parts or distance pop.
3. Check approach, aim and staged paint at varied heights and diameters. Compare the same camera path and snapshot before and after in the Profiler for frame time, visible triangles and draw calls. The static budget alone cannot establish runtime performance.
