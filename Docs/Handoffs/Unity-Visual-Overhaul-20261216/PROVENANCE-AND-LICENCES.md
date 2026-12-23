# Woodland art rights and provenance

## Scope and authority

The owner confirmed for this sprint that CCF owns or controls the original art and authorises commercial use in the CCF game. This covers the privately held CCF workshop art and original project art. Copyright stays with its existing holder. The grant covers use in the game. It does not authorise publishing raw assets, relicensing them or releasing this candidate to the public. The older [private build audit](../../Verification/S1B/RightsAudit.md) is historical evidence for a different build. The new confirmation applies only to original CCF work.

The file ledger uses portable paths below the workshop or repository root. Private offline originals have no public URL. Each entry points to its actual pack and file. Sources are read-only. Source SHA-256 values refer to the unmodified exports or archive members, before Unity conversion. No third-party model site, share-alike or non-commercial art is used.

## File register for the Windows candidate

[ART-FILES.csv](ART-FILES.csv) is part of this licence log. It records every project art or UI source identified in the single-scene packing report, the six locally installed Starter assets and the inputs used by the upgrade. It gives the project path, the source IDs from this document, the byte count, the SHA-256 of the file Unity imported and whether Unity named that path in the report. An entry marked `no` can still be an import dependency, such as a prefab flattened into a scene. For B06 there are 1,314 ledger rows, 1,312 of which appear by name. The two other rows cover the Starter mushroom prefab and the original font notice. The ZIP lists its own runtime payload in `package-manifest.json`.

The input tables below give the original export or archive member and its checksum. Repeated GLB hashes identify distance variants from the same source. The same 38 distinct direct inputs account for 44 of the 71 files added under [WoodlandUpgrade](../../../Assets/ForestPrototype/Art/WoodlandUpgrade/). The other 27 are two shaders, fourteen materials, ten prefabs and the [opening painting](#opening-painting). Unity metadata accompanies these files. The sources of the combined bank atlases are listed separately.

The existing [Section Five art](../../../Assets/ForestPrototype/Art/SectionFive/) and the [forestry prefabs](../../../Assets/ForestPrototype/Prefabs/Forestry/) supply the older tree forms, fern and bramble meshes, grass, herbs, cut surfaces, regeneration and decay stages under the CCF grant. The floor uses the existing soil image at track level. The HUD uses the existing Liberation Serif file under the terms below. Unity engine modules and package code retain the licences and third-party notices shipped with the Player. No other external art entered this pass.

## Source register

| ID | Source and URL | Licence and use |
| --- | --- | --- |
| CCF | Original project art at `bdeb6a324acaf4129c10fb0846faac8b64974360` in [Assets/ForestPrototype](../../../Assets/ForestPrototype/), and original workshop exports identified below | Owner-controlled. Commercial use in CCF authorised. No public asset URL or new source distribution right. |
| Woodland | [CCF Unity bindings and conversion tools](../../../Tools/Build/Woodland/) and [woodland shaders](../../../Assets/ForestPrototype/Art/WoodlandUpgrade/Shaders/) on this branch | CCF game integration. The materials and prefabs use the separately identified inputs. The shaders use the installed Unity URP 17.6 Lit includes. Unity package terms and notices accompany the Player. |
| Sitka 7 | Offline `sitka-spruce-pass7-browser/exports/`. Check `SHA256SUMS.txt`, `../reports/PROVENANCE-AND-LICENCES.md` and `SITKA-PASS7-REPORT.md` in that reports directory. | Original CCF. Interior, edge and open forms. The full-detail FBXs are format conversions. The two lower levels retain subsets of intact sprays with reduced supporting wood. Linear vertex colours and soil pivots retained. Shared needle colour and normal PNGs are byte copies. |
| Oak 5 | Offline `sessile-oak-pass5-browser/exports/`. Checked against `SHA256SUMS.txt` and `../reports/PROVENANCE-AND-LICENCES.md`. | Original CCF under the commercial grant. Bark colour and normal on the existing oak models. |
| Beech 5 | Offline `european-beech-pass5-browser/exports/`. Checked against `SHA256SUMS.txt` and `../reports/PROVENANCE-AND-LICENCES.md`. | Original CCF under the commercial grant. Bark colour and normal on the existing beech models. |
| Bark006 | [ambientCG Bark 006](https://ambientcg.com/view?id=Bark006) from the offline bank workshop. [Original 2K JPG archive](https://ambientcg.com/get?file=Bark006_2K-JPG.zip). | [ambientCG licence](https://docs.ambientcg.com/license/) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Colour, OpenGL normal and roughness. The archived ZIP digest `7f83e28d86b8526ae52ead233311e5b8e900273b50527f06895aee917d632410` matches the bank workshop provenance. Each map matched its ZIP member. No attribution required. |
| UNS | [Ultimate Nature – Starter](https://assetstore.unity.com/packages/3d/environments/landscapes/ultimate-nature-starter-176906), Innerverse Interactive, 1.3.0, upload 964150. [Project manifest](../../../Tools/Build/S1B/art-pack-manifest.json). | Free [Standard Unity Asset Store EULA](https://unity.com/legal/as-terms). Pre-existing, locally acquired. Permitted as embedded content in the game subject to the EULA. No standalone assets, package files or demo HDR distributed. Six required files verified by GUID and SHA-256. All 97 pack file hashes matched the aggregate. |
| Sitka floor | Offline `Sitka-Ground-Litter-20261203/exports/` checked against `reports/PROVENANCE-AND-LICENCES.md` and `SITKA-GROUND-REPORT.md` | Original CCF under the commercial grant. All maps and scatter meshes are procedural workshop exports. The photographic reference sheets are excluded. |
| Track | [Existing root plate soil](../../../Assets/ForestPrototype/Art/ForestryGround/Textures/Forest_RootPlate_Soil_BaseColor.png) at the base commit | Original CCF under the commercial grant. SHA-256 `6e51ef813614bf260d596529b4d62c2867eeebad74918a89316604148047b0fe`. Used directly for worn soil. |
| Banks | Offline `Earth-Stone-Hedgerow-Banks-20261213/exports/`, Pass 2. See the pack’s `reports/PROVENANCE-AND-LICENCES.md` and `EARTH-STONE-HEDGEROW-REPORT.md` | CCF models and assembled atlases under owner grant. The 13 CC0 inputs below were checked against the workshop records and original ZIPs. |
| Hawthorn | Offline `Hawthorn-Hedgerow-Upgrade-20261216/seasonal/exports/`, verified against `seasonal/reports/SEASONAL-COLOUR.md` and checksums | Original CCF forms A and C and spring sprays under owner grant. Bark incorporates CC0 Bark006. No reference images or lighting environments imported. |
| Sky | [Poly Haven, Kloofendal 48d Partly Cloudy, Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky). [2K HDR download](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr) on 17 December 2026 | [Poly Haven licence](https://polyhaven.com/license) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Commercial use permitted. No attribution required. Byte-identical `Art/WoodlandUpgrade/Sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr`, SHA-256 `5244534e9cf5b606f2ff513aa00ddb161b0a4826ffd88a0d3bd03ac29247d198`. Sky only. The scenery on the horizon is in-game geometry. |
| Moss002 | [ambientCG Moss 002](https://ambientcg.com/view?id=Moss002). See the [archived CC0 materials](#components-of-the-bank-and-shrub-atlases) below. | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The colour and OpenGL normal are byte copies of the verified ZIP members. Both the soil and cushions use them at existing moss sites. |
| Regen | Offline `Regen-Shelters-Undergrowth-20261204/exports/`, checked against `exports/SHA256SUMS.txt`. See the pack's `reports/PROVENANCE-AND-LICENCES.md` and `REGEN-SHELTERS-UNDERGROWTH-REPORT.md` | Original CCF under the commercial grant, owner approved and locked on 4 December 2026. B10 uses only the active and expired tree shelters and their wood atlas. The shelter look is generic, not a specific maker's product. The pack's sapling models were not imported, because the walk reuses the existing CCF oak and beech saplings. No EcoViz, commercial or AI-generated input. |
| Rough Wood | [Poly Haven, Rough Wood](https://polyhaven.com/a/rough_wood), 2K maps downloaded on 4 December 2026 for the deadwood workshop and copied read-only into the Regen workshop | [Poly Haven licence](https://polyhaven.com/license) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). No attribution required. Regraded and resampled into the weathered-stake band of the Regen wood atlas. It is not imported as a separate file. |

### Starter pack and typography

The following six assets are all from **UNS** in the register above. They retain the same Standard Unity Asset Store EULA. The table covers installation dependencies, including prefab inputs that may be flattened by the build. All paths start below `Assets/InnerverseInteractive/`. The locally acquired source stays outside version control.

| Source path | SHA-256 | Unity GUID |
| --- | --- | --- |
| `Ultimate Nature – Starter/Environment/Props/Logs/Models/UNS_Stump.fbx` | `98bfc4f8b312b9cce901d15ca899d016e966370d7c826090f1dee3955d904c42` | `e019a327afd8a364a8cae984935ca573` |
| `Ultimate Nature – Starter/Environment/Props/Logs/Prefabs/UNS_Stump.prefab` | `019a06064206d8c47093f496da776f5f97c91949053f50dcefba91bff6ca8ebc` | `3aa54be08e092174ab6b689e524fdf44` |
| `Ultimate Nature – Starter/Environment/Shared/Palettes/Materials/UNS_Color_Palette.mat` | `c515a745ee2784ae839998bb3f83ab6934124c19c5b5017c16cfeacc424f1e3f` | `b725cacc7387b1f4e991c4bdfcd832c8` |
| `Ultimate Nature – Starter/Environment/Shared/Palettes/Textures/UNS_Color_Palette.png` | `1c0cd97c3fdfd513686fe0e6d0d5bc7b3619f59a3c753af77f27304bf3cbbfbe` | `7a7b50c8e3f46334b94675bfece2d781` |
| `Ultimate Nature – Starter/Environment/Vegetation/Mushrooms/Models/UNS_Mushroom_Patch.fbx` | `d4eedf5d96b5b5bdcb58e4c7e19072e7fd6fd14ee00c06c7bd9f0caf37d1fde8` | `27c3f4d36f77dde429372ccba3513837` |
| `Ultimate Nature – Starter/Environment/Vegetation/Mushrooms/Prefabs/UNS_Mushroom_Patch.prefab` | `eec206edb25e59b64dd48dd28169dfc9207d62fae8c73aab04ec29320aea41c2` | `d0fa3c49b2c9cd84bb5a644c53ef025e` |

The installed six-file set matches the [project manifest](../../../Tools/Build/S1B/art-pack-manifest.json). Its content digest is `440176a0e1c2745eb15bb7d588c7a6e76bdc31fad46d47873324ffc245e918ac`. The complete 97-file pack digest is `f3b387fecd31dba360bcbb7cbd6014af123b92b9246b9a3c95ea67df96e1f5ba`. Neither the example environment nor the demo panorama is required.

The existing [Liberation Serif display font](../../../Assets/ForestPrototype/UI/Resources/Fonts/LiberationSerif-Regular.ttf) is a UI dependency, separate from the art acquisitions. [Liberation Fonts](https://github.com/liberationfonts/liberation-fonts) distributes it under the [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/). Font SHA-256 `705903ae1382f0150f115d6f10a30f5b2f3d6ade649c474afe6366c39174fb65`. Original copyright and full licence text are in [the bundled notice](../../../Assets/ForestPrototype/UI/Resources/Fonts/LiberationSerif-LICENSE.txt) and in the Windows Notices directory. The font file is unchanged. The Windows player also uses this face for panel text if the system default cannot be loaded.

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

### Banks input files

| Unity file below `Art/WoodlandUpgrade/` | Workshop file or ZIP member | SHA-256 of input | Source ID |
| --- | --- | --- | --- |
| `Boundary/hawthorn_bark.png` | `Hawthorn-Hedgerow-Upgrade-20261216/seasonal/exports/textures/hawthorn_bark.png` | `47361ceb39619ed296b23762c91a8a1d59e95d02344b02429e09056069ca48af` | Hawthorn |
| `Boundary/hawthorn_hedgerow_a_spring.fbx` | `Hawthorn-Hedgerow-Upgrade-20261216/seasonal/exports/hawthorn_hedgerow_a_spring.glb` | `94c5d501a97b049c9c74f5d81a3b6a6796bce01a9a0c8a95ca59458bfdfdd040` | Hawthorn |
| `Boundary/hawthorn_hedgerow_gnarled_c_spring.fbx` | `Hawthorn-Hedgerow-Upgrade-20261216/seasonal/exports/hawthorn_hedgerow_gnarled_c_spring.glb` | `8dd96f4bc33dc88d31b07061e078c724620c68aec1c17b5fef23522f82178525` | Hawthorn |
| `Boundary/hawthorn_spring.png` | `Hawthorn-Hedgerow-Upgrade-20261216/seasonal/exports/textures/hawthorn_spring.png` | `c4863435eefc01857e71c5905c6dd4f6362c9e563204fd60a937481725a7ecc3` | Hawthorn |
| `Boundary/stone_hedge_endcap.fbx` | `Earth-Stone-Hedgerow-Banks-20261213/exports/glb/stone_hedge_endcap.glb` | `66bfd7b0e9ec3eac98165e9ce681a4ed83ef57437e557bf8d334aaa8cc90f8fd` | Banks |
| `Boundary/stone_hedge_full_a.fbx` | `Earth-Stone-Hedgerow-Banks-20261213/exports/glb/stone_hedge_full_a.glb` | `139e8a4d1bb4025a5d83b14f874ed37b0921dc5a9bc9e5db04b86182505b9957` | Banks |
| `Boundary/stone_hedge_full_b.fbx` | `Earth-Stone-Hedgerow-Banks-20261213/exports/glb/stone_hedge_full_b.glb` | `17893af7ab094b0edb4861faf019387dc6005fd26afeef47785bca0f03b57cae` | Banks |
| `Boundary/stone_hedge_gappy.fbx` | `Earth-Stone-Hedgerow-Banks-20261213/exports/glb/stone_hedge_gappy.glb` | `bf447a681315561196b27fddde286c30c27feec253aec0d8b7a82b10178616d5` | Banks |
| `Boundary/stonehedge_bank_basecolor_1k.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/exports/textures/stonehedge_bank_basecolor_1k.jpg` | `3985a9ddac3806eba25a08a9f7df5b9577e895f7adb747a71a94ff090ba9e209` | Banks |
| `Boundary/stonehedge_bank_mr_1k.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/exports/textures/stonehedge_bank_mr_1k.jpg` | `ee700948408fdf5f11ce31a01e3b93acd3c643f9032e3282a7d3aaa348792310` | Banks |
| `Boundary/stonehedge_bank_normal_1k.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/exports/textures/stonehedge_bank_normal_1k.jpg` | `161b8c7da388cce9b2ff6ba2b19860b4c776f0addc2ecc3bdcf90f4dded376ba` | Banks |
| `Boundary/stonehedge_shrub_basecolor_alpha_1k.png` | `Earth-Stone-Hedgerow-Banks-20261213/exports/textures/stonehedge_shrub_basecolor_alpha_1k.png` | `9eeb14cbc37b6191fe2c621eeb41c6bd8b1e7441da83185f5f39254613f68721` | Banks |
| `Boundary/stonehedge_shrub_mr_1k.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/exports/textures/stonehedge_shrub_mr_1k.jpg` | `3ecd431ec0c628d764c06984c1fbfe4f18ea62ef890a20b981a71ee30e8d2b63` | Banks |
| `Boundary/stonehedge_shrub_normal_1k.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/exports/textures/stonehedge_shrub_normal_1k.jpg` | `bd840ed291b56ab6438ad4c3f53027585db38f90795b868772d11283c9d81ab4` | Banks |

### Components of the bank and shrub atlases

All the following [ambientCG](https://docs.ambientcg.com/license/) inputs are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They came from the archived workshop, with no new art downloads. Only the derived bank and shrub atlases, hawthorn bark, three Bark006 maps and two Moss002 maps enter Unity.

| Source | Original archive | SHA-256 | Contribution |
| --- | --- | --- | --- |
| [Ground085](https://ambientcg.com/view?id=Ground085) | [Ground085_2K-JPG.zip](https://ambientcg.com/get?file=Ground085_2K-JPG.zip) | `d77024923ecb39ff6f1d0683b3b0dfdbb00feb2500bb46c20b0061de5b74c75e` | dark damp earth on the faces and crest. Darkened, chroma reduced. |
| [Ground068](https://ambientcg.com/view?id=Ground068) | [Ground068_2K-JPG.zip](https://ambientcg.com/get?file=Ground068_2K-JPG.zip) | `68762adfb880057de03a2370c20df9566842aa65f87723ebcfcd8b8f7dc8ebe8` | mossy earth patches |
| [Moss002](https://ambientcg.com/view?id=Moss002) | [Moss002_2K-JPG.zip](https://ambientcg.com/get?file=Moss002_2K-JPG.zip) | `03fe8868a5b5618b30037fcece05fff9ea736a61227d9566291a9d4b3a2bb047` | moss flecks on the faces, moss on the crest, moss patches on the stones |
| [Grass001](https://ambientcg.com/view?id=Grass001) | [Grass001_2K-JPG.zip](https://ambientcg.com/get?file=Grass001_2K-JPG.zip) | `a47570077b55f260a6c54890a560087caffb9eb8b2b78a84f8247ba1966d7d1d` | shaggy grass foot margin |
| [Rock046S](https://ambientcg.com/view?id=Rock046S) | [Rock046S_2K-JPG.zip](https://ambientcg.com/get?file=Rock046S_2K-JPG.zip) | `1a643f129a66563ab5bc7d8fc19106a1b4c7c1d5f4a86209d34d9a63c3899672` | weathered grey limestone fieldstones (stone band, left half) |
| [Rock012](https://ambientcg.com/view?id=Rock012) | [Rock012_2K-JPG.zip](https://ambientcg.com/get?file=Rock012_2K-JPG.zip) | `ad81d9d1eb54878012bb54ea20a20aeae3b8000d5e3ad5b2b25d3f8b12f476ba` | dark grey-brown shale fieldstones (stone band, right half) |
| [Bark006](https://ambientcg.com/view?id=Bark006) | [Bark006_2K-JPG.zip](https://ambientcg.com/get?file=Bark006_2K-JPG.zip) | `7f83e28d86b8526ae52ead233311e5b8e900273b50527f06895aee917d632410` | bark strip for the thorn stems. Darkened, lichen orange reduced. |
| [LeafSet001](https://ambientcg.com/view?id=LeafSet001) | [LeafSet001_2K-JPG.zip](https://ambientcg.com/get?file=LeafSet001_2K-JPG.zip) | `26b43318e64ae442241f396309e78ee772dac53577bd92edc450d294b46ae9ba` | photo surface (colour, veins, normal) inside the modelled hawthorn leaf outline and on blackthorn leaves |
| [LeafSet002](https://ambientcg.com/view?id=LeafSet002) | [LeafSet002_2K-JPG.zip](https://ambientcg.com/get?file=LeafSet002_2K-JPG.zip) | `70e4803679df2f74803feb23be1f8777f0cc590cce64f5aeddbf4c9376a3a223` | small-leaved sprigs in blackthorn spray B |
| [LeafSet014](https://ambientcg.com/view?id=LeafSet014) | [LeafSet014_2K-JPG.zip](https://ambientcg.com/get?file=LeafSet014_2K-JPG.zip) | `8065d616032cc3a2dfa7ff40ba716e483b7fc854ae8c8f03fa95ada2cb7fccc6` | hazel spray and bramble leaflets (palmate 3/5 compound leaves) |
| [LeafSet017](https://ambientcg.com/view?id=LeafSet017) | [LeafSet017_2K-JPG.zip](https://ambientcg.com/get?file=LeafSet017_2K-JPG.zip) | `33a80b2ea270fa14db3b423c59cb339eb1d52b76e889d707d5f1bfa887650f4b` | ivy clusters |
| [LeafSet013](https://ambientcg.com/view?id=LeafSet013) | [LeafSet013_2K-JPG.zip](https://ambientcg.com/get?file=LeafSet013_2K-JPG.zip) | `04ecfc83fc719dffda3620b47c0cc43b602efbc709106494612807df28501546` | hart's-tongue strap fronds and pinnae of the pinnate fern |
| [Foliage001](https://ambientcg.com/view?id=Foliage001) | [Foliage001_2K-JPG.zip](https://ambientcg.com/get?file=Foliage001_2K-JPG.zip) | `3a617bfe6abd5bcb4add69fad928e48371d02b9717802ddffbd95a9c44001c7d` | grass blades (green and straw-coloured dead blades) |

### Moss input files

| Unity file below `Art/WoodlandUpgrade/` | Workshop file or ZIP member | SHA-256 of input | Source ID |
| --- | --- | --- | --- |
| `Floor/Moss002_2K-JPG_Color.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/refs/downloads/Moss002/Moss002_2K-JPG.zip#Moss002_2K-JPG_Color.jpg` | `62897c8074d8bd8a2231b7a63d903ced1e6fec5718a716a069ae05d5ae0b9022` | Moss002 |
| `Floor/Moss002_2K-JPG_NormalGL.jpg` | `Earth-Stone-Hedgerow-Banks-20261213/refs/downloads/Moss002/Moss002_2K-JPG.zip#Moss002_2K-JPG_NormalGL.jpg` | `c74daa9810de11b97702267125f061f8540bb04f915fc778e80b7d703f7e8b7a` | Moss002 |

### Broadleaves input files

| Unity file below `Art/WoodlandUpgrade/` | Workshop file or ZIP member | SHA-256 of input | Source ID |
| --- | --- | --- | --- |
| `Broadleaves/BeechBarkColour.png` | `european-beech-pass5-browser/exports/textures/dbdc4375a9546d36b6b5.png` | `dbdc4375a9546d36b6b57df870b00d7d145abe0c150c7200a0178a3422c3656d` | Beech 5 |
| `Broadleaves/BeechBarkNormal.png` | `european-beech-pass5-browser/exports/textures/0c5d595e6079a5465edf.png` | `0c5d595e6079a5465edf7769a26fb6b44b949a9f6a1519932e4a37d2a7911f95` | Beech 5 |
| `Broadleaves/OakBarkColour.png` | `sessile-oak-pass5-browser/exports/textures/5f3565ac74e1e15eb986.png` | `5f3565ac74e1e15eb98665c99624373cfb74abbbb4d0951a63ef7d7e6e351ba6` | Oak 5 |
| `Broadleaves/OakBarkNormal.png` | `sessile-oak-pass5-browser/exports/textures/dd824e01068495d6b19c.png` | `dd824e01068495d6b19c4ec43f965e01853fac0ada1166113f1dd9c9b36b5c88` | Oak 5 |

### Earlier and later Sitka sprays

| Unity file below `Art/WoodlandUpgrade/` | Workshop file or ZIP member | SHA-256 of input | Source ID |
| --- | --- | --- | --- |
| `Sitka/EarlySprays.png` | `Assets/ForestPrototype/Art/Trees/Sitka_Mature_01/Textures/Sitka_Needles_Albedo.png` | `69671f60e7a2483bdbc36f8724c527a23aa33a223a655b329336efbf9e920049` | CCF |

The earlier needle layout uses the byte copy above, with coverage preserved at 0.35 on its own importer. The later and pruned displays reuse the original [plantation spray sheet](../../../Assets/ForestPrototype/Art/SitkaPlantation02/Textures/Sitka_NeedleSprigs_BaseColorAlpha.png) directly, SHA-256 `596f2393bcda13d450d632b0e7840d96795ff784a9fc52942627495182d5e0c6`. This is original CCF art under the same grant. The 0.38 cutout matches its existing mip setting. The individually modelled oak and beech leaves use their existing CCF colours with Unity’s built-in white texture for full coverage.

### Tree shelter input files

| Unity file below `Art/WoodlandUpgrade/` | Workshop file | SHA-256 of input | Source ID |
| --- | --- | --- | --- |
| `Shelters/tree_shelter_active.fbx` | `Regen-Shelters-Undergrowth-20261204/exports/glb/tree_shelter_active.glb` | `50e7ccb02fc845d9e28ba64f52841864bbb6dbbe2618c04fcb42c494aeb42b2b` | Regen |
| `Shelters/tree_shelter_expired.fbx` | `Regen-Shelters-Undergrowth-20261204/exports/glb/tree_shelter_expired.glb` | `ddb68b30077dc779d9af810ad5304f58555ef75e71c979b4856f619667a8f9c3` | Regen |
| `Shelters/ccf_regen_wood_albedo.jpg` | `Regen-Shelters-Undergrowth-20261204/exports/textures/ccf_regen_wood_albedo.jpg` | `88676ec0a653d40e70f9cc8555a67e13cd1444a1d49754772a398a7ce1d7c2d9` | Regen, Rough Wood |
| `Shelters/ccf_regen_wood_normal.png` | `Regen-Shelters-Undergrowth-20261204/exports/textures/ccf_regen_wood_normal.png` | `636cc28be6f744e19c7b31b5a2f4648fef509b3f1970407d51eb7ebd80a0bed5` | Regen, Rough Wood |

The two FBXs are format conversions made with [convert_workshop.py](../../../Tools/Build/Woodland/convert_workshop.py) in Blender 4.0.2. They keep 244 and 300 triangles. The two images are byte copies. `ShelterWood.mat` is a URP Lit material using both images with constant smoothness 0.3. The workshop's packed occlusion, roughness and metal map is not used. The prefabs `Resources/Woodland/ShelterActive.prefab` and `ShelterExpired.prefab` hold the converted meshes with no colliders. [ImportShelters.cs](../../../Tools/Build/Woodland/ImportShelters.cs) made the material and prefabs and was then removed from the project. Rough Wood source SHA-256 values are in the workshop's `textures/src/SOURCES.sha256`. The colour map is `0bd2b3195db9b54d55aa0f842801220ec5e1d389f5fc1e670b378bdaca3f8e7b` and the height map is `f41a9053cd5404e439edc6b2f901b322e9d6e43c1d775abfc7ae70439a96f522`.

### Opening painting

| Unity file below `Art/WoodlandUpgrade/` | Original file | SHA-256 of original | Source ID |
| --- | --- | --- | --- |
| `Splash/Source/CcfOpeningLandscape.png` | `ccf-intro-page-0-title-2560x1440.webp` from the simulator's intro folder at `60f62032` (refined painting, last changed in `fe40e8f3e`) | `fb6d605f2a3394b0733d525a878efce0760df082e48837d168b8c0be7a016118` | CCF |
| `Splash/Resources/CcfOpeningTitle.png` | B08 title and loading message composite of the unchanged landscape and Liberation Serif Regular, rendered with [compose_opening.sh](../../../Tools/Build/S1B/compose_opening.sh) | `bce354655567ef454ece98fb36afb684caaa2cbd69fbedb3e185f465f7dec7d8` (output) | CCF, OFL 1.1 |

This is CCF's own title artwork for the management simulator. The owner authorised its use as the opening screen of this game on 17 December 2026. The simulator's records describe it as a Blender render of CCF's own tree models with a painterly finish, made without an image-generation model. It was copied read-only. Unity cannot import WebP, so the file here is a PNG with identical pixels, SHA-256 `622efd0f0de10f0b6251bc80ca5164b2ee29dcc5fe9c03bc4033b4166e9c63cc`. B07 uses the same rasterized title for both startup and loading. Since B10 Repair 1 the untitled painting is kept outside `Resources` as source art only, so the Player packs just the titled image. Run `bash Tools/Build/S1B/compose_opening.sh` from the repository root with ImageMagick 7. On 23 December 2026 both files were replaced, keeping their GUIDs, by the refined painting above: a lossless decode of the WebP to a PNG with identical pixels, SHA-256 `002b479a360a46567df8705b3cd2fc7344c943113fcb2ec30111ac6928224ec1`, lettered again with the same script (ImageMagick 7.1.2-36 had first reproduced the earlier title byte for byte). The earlier WebP was `cba3eb76…2591b94` at `588ebf8b`, its PNG `622efd0f…9c63cc` and its title `25b82da8…b61df3`. See [the playtest fixes handoff](../Unity-3D-20261223/playtest-tutorial-tablet-halos/IMPLEMENTATION.md). The bundled OFL 1.1 notice exempts documents created with the font. The font itself remains unchanged.

## Build tools and runtime notices

These downloads are the build toolchain, separate from the art register. The Linux installation used the existing Unity entitlement under the [Unity Editor Software Terms](https://unity.com/legal/editor-terms-of-service/software). Both installers came from the [Unity 6000.6.0f1 release](https://unity.com/releases/editor/whats-new/6000.6.0f1), revision `f7f8ed4d1e24`. Their sizes and MD5 values matched that release's metadata.

| Official component | Download size in bytes | Published MD5 |
| --- | ---: | --- |
| [Linux x86-64 Editor](https://download.unity3d.com/download_unity/f7f8ed4d1e24/LinuxEditorInstaller/Unity-6000.6.0f1.tar.xz) | 4,167,231,268 | `eaf2d0f5307e795a6e18f44810ab6bb4` |
| [Windows Build Support (Mono)](https://download.unity3d.com/download_unity/f7f8ed4d1e24/MacEditorTargetInstaller/UnitySetup-Windows-Mono-Support-for-Editor-6000.6.0f1.pkg) | 377,207,377 | `11e8465649f14cba2c7b3627d1d81f70` |

The Windows ZIP carries the [Unity Player notice](../../../Tools/Build/S1B/Notices/UnityPlayer-Windows-Mono-6000.6.0f1.pdf) and notices supplied by the [pinned packages](../../../Packages/packages-lock.json). The packager also keeps notices for installed Editor-only packages. A package notice does not mean that its assembly ships. B05 shipped `libonigwrap.dll`, an editor library from Unity Version Control (`com.unity.collab-proxy` 2.13.6), without a notice naming it. The project does not use that package. It was removed for B06, and neither the library nor the package notices are in the B06 ZIP. The ZIP check now rejects any native plug-in other than Unity's compiled Burst library. Source archives, Unity installation files and the local entitlement stay outside the ZIP.
