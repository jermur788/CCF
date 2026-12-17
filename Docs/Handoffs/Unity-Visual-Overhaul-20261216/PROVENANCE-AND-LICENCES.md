# Woodland art rights and provenance

## Scope and authority

The owner confirmed on 16 December 2026 that CCF owns or controls the original art and authorises commercial use in the CCF game. This covers the privately held CCF workshop art and original project art. Copyright stays with its existing holder. There is no grant to publish raw assets, relicense them or make a public release. The older [private build audit](../../Verification/S1B/RightsAudit.md) is historical evidence for a different build. The new confirmation applies only to original CCF work.

The file ledger uses portable paths below the workshop or repository root. Private offline originals have no public URL. Each entry points to its actual pack and file. Sources are read-only. Source SHA-256 values refer to the unmodified exports or archive members, before Unity conversion. No third-party model site, share-alike or non-commercial art is used.

## Source register

| ID | Source and URL | Licence and use |
| --- | --- | --- |
| CCF | Original project art at `bdeb6a324acaf4129c10fb0846faac8b64974360` in [Assets/ForestPrototype](../../../Assets/ForestPrototype/), and original workshop exports identified below | Owner-controlled. Commercial use in CCF authorised. No public asset URL or new source distribution right. |
| Sitka 7 | Offline `sitka-spruce-pass7-browser/exports/`. Check `SHA256SUMS.txt`, `../reports/PROVENANCE-AND-LICENCES.md` and `SITKA-PASS7-REPORT.md` in that reports directory. | Original CCF. Interior, edge and open forms. The full-detail FBXs are format conversions. The two lower levels retain subsets of intact sprays with reduced supporting wood. Linear vertex colours and soil pivots retained. Shared needle colour and normal PNGs are byte copies. |
| Bark006 | [ambientCG Bark 006](https://ambientcg.com/view?id=Bark006) from the offline bank workshop. [Original 2K JPG archive](https://ambientcg.com/get?file=Bark006_2K-JPG.zip). | [ambientCG licence](https://docs.ambientcg.com/license/) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Colour, OpenGL normal and roughness. The archived ZIP digest `7f83e28d86b8526ae52ead233311e5b8e900273b50527f06895aee917d632410` matches the bank workshop provenance. Each map matched its ZIP member. No attribution required. |
| UNS | [Ultimate Nature – Starter](https://assetstore.unity.com/packages/3d/environments/landscapes/ultimate-nature-starter-176906), Innerverse Interactive, 1.3.0, upload 964150. [Project manifest](../../../Tools/Build/S1B/art-pack-manifest.json). | Free [Standard Unity Asset Store EULA](https://unity.com/legal/as-terms). Pre-existing, locally acquired. Permitted as embedded content in the game subject to the EULA. No standalone assets, package files or demo HDR distributed. Six required files verified by GUID and SHA-256. All 97 pack file hashes matched the aggregate. |
| Sitka floor | Offline `Sitka-Ground-Litter-20261203/exports/` checked against `reports/PROVENANCE-AND-LICENCES.md` and `SITKA-GROUND-REPORT.md` | Original CCF under the commercial grant. All maps and scatter meshes are procedural workshop exports. The photographic reference sheets are excluded. |
| Track | [Existing root plate soil](../../../Assets/ForestPrototype/Art/ForestryGround/Textures/Forest_RootPlate_Soil_BaseColor.png) at the base commit | Original CCF under the commercial grant. SHA-256 `6e51ef813614bf260d596529b4d62c2867eeebad74918a89316604148047b0fe`. Used directly for worn soil. |

### Trees input files

| Unity file below `Art/WoodlandUpgrade/` | Workshop file or ZIP member | SHA-256 of input | Source ID |
| --- | --- | --- | --- |
| `Sitka/Bark006_2K-JPG_Color.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/refs/downloads/Bark006/Bark006_2K-JPG.zip#Bark006_2K-JPG_Color.jpg` | `eea9eedc69f4b58b982cf613b51eecadb4795811eb0b30a9cfa1a04ee519910b` | Bark006 |
| `Sitka/Bark006_2K-JPG_NormalGL.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/refs/downloads/Bark006/Bark006_2K-JPG.zip#Bark006_2K-JPG_NormalGL.jpg` | `6e80455eee6005ee462cd99356d7e38213cd2e9d9928133283df8e1cf77f1069` | Bark006 |
| `Sitka/Bark006_2K-JPG_Roughness.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/refs/downloads/Bark006/Bark006_2K-JPG.zip#Bark006_2K-JPG_Roughness.jpg` | `2e3373f0f1b57c0028347b981fdfccfb90d2f0c2eecf18c1d14c526ccf16be90` | Bark006 |
| `Sitka/Sprays.png` | `sitka-spruce-pass7-browser/exports/textures/6920c5973e27e74fe868.png` | `6920c5973e27e74fe8683f7915175001796c42922d5f821411d30af9ab095168` | Sitka 7 |
| `Sitka/SpraysNormal.png` | `sitka-spruce-pass7-browser/exports/textures/1fd0123aee98afe803bb.png` | `1fd0123aee98afe803bb783817624b279d2790899ff27986b6cdcd7e0849fc4e` | Sitka 7 |
| `Sitka/sitka-spruce-edge-pass7-far.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-edge-pass7.glb` | `02c5d8c18fc208bd4b7f12c9c7c2fe798598d34655773c0d89a20301cee0d6a7` | Sitka 7 |
| `Sitka/sitka-spruce-edge-pass7-mid.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-edge-pass7.glb` | `02c5d8c18fc208bd4b7f12c9c7c2fe798598d34655773c0d89a20301cee0d6a7` | Sitka 7 |
| `Sitka/sitka-spruce-edge-pass7.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-edge-pass7.glb` | `02c5d8c18fc208bd4b7f12c9c7c2fe798598d34655773c0d89a20301cee0d6a7` | Sitka 7 |
| `Sitka/sitka-spruce-interior-pass7-far.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-interior-pass7.glb` | `1050c33761ba5ccf500eb4960bea82f9a4dff509d43b11a996de370b8ce4524c` | Sitka 7 |
| `Sitka/sitka-spruce-interior-pass7-mid.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-interior-pass7.glb` | `1050c33761ba5ccf500eb4960bea82f9a4dff509d43b11a996de370b8ce4524c` | Sitka 7 |
| `Sitka/sitka-spruce-interior-pass7.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-interior-pass7.glb` | `1050c33761ba5ccf500eb4960bea82f9a4dff509d43b11a996de370b8ce4524c` | Sitka 7 |
| `Sitka/sitka-spruce-open-pass7-far.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-open-pass7.glb` | `8e3e6ffac2aa32f139c745a106469f2b25f1210f09675660b2dac1827f0625b0` | Sitka 7 |
| `Sitka/sitka-spruce-open-pass7-mid.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-open-pass7.glb` | `8e3e6ffac2aa32f139c745a106469f2b25f1210f09675660b2dac1827f0625b0` | Sitka 7 |
| `Sitka/sitka-spruce-open-pass7.fbx` | `sitka-spruce-pass7-browser/exports/sitka-spruce-open-pass7.glb` | `8e3e6ffac2aa32f139c745a106469f2b25f1210f09675660b2dac1827f0625b0` | Sitka 7 |

### Floor input files

| Unity file below `Art/WoodlandUpgrade/` | Workshop file or ZIP member | SHA-256 of input | Source ID |
| --- | --- | --- | --- |
| `Floor/sitka_floor_microrelief_height.png` | `Sitka-Ground-Litter-20261203/exports/textures/sitka_floor_microrelief_height.png` | `ffae23359e4aae32bb3d9c98e439d54f1fc7613fdfd76e2a07cb43083d892ee3` | Sitka floor |
| `Floor/sitka_floor_scatter_atlas_1024_albedo.png` | `Sitka-Ground-Litter-20261203/exports/textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_albedo.png` | `3412fc87faa9a1299081248d6f3c7f42617c3e6b1dc23491eb26b7dc4b6af028` | Sitka floor |
| `Floor/sitka_floor_scatter_atlas_1024_normal.png` | `Sitka-Ground-Litter-20261203/exports/textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_normal.png` | `afa6a604ff7dc788b3abbcd2d7da4d6b2a6679843ac444b8e68db1e4b54a9c4e` | Sitka floor |
| `Floor/sitka_floor_scatter_atlas_1024_roughness.png` | `Sitka-Ground-Litter-20261203/exports/textures/sitka_floor_scatter_atlas/sitka_floor_scatter_atlas_1024_roughness.png` | `398d9195039c636aec4344c6c58226bab95856dc847bd91541cb5d84a88469f4` | Sitka floor |
| `Floor/sitka_floor_scatter_pack.fbx` | `Sitka-Ground-Litter-20261203/exports/glb/sitka_floor_scatter_pack.glb` | `1823f4410b25ad53ea0df6beafb3e4eaec651a45d9fb19698458753df299b65d` | Sitka floor |
| `Floor/sitka_needle_litter_2048_albedo.png` | `Sitka-Ground-Litter-20261203/exports/textures/sitka_needle_litter/sitka_needle_litter_2048_albedo.png` | `4bff091b4b37d605418d50ff8b707a6748acd73ffa32b91765a258941988966e` | Sitka floor |
| `Floor/sitka_needle_litter_2048_normal.png` | `Sitka-Ground-Litter-20261203/exports/textures/sitka_needle_litter/sitka_needle_litter_2048_normal.png` | `521ec0e7afffceb0faa756617557b13243476cd842300847600bdb6a40ba8268` | Sitka floor |
| `Floor/sitka_needle_litter_2048_roughness.png` | `Sitka-Ground-Litter-20261203/exports/textures/sitka_needle_litter/sitka_needle_litter_2048_roughness.png` | `86fbce38d9ceccc0f071ba3f1978021cd8b42fb592986584b5f55ddffb622874` | Sitka floor |
