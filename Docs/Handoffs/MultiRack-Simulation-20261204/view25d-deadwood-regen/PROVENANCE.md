# Provenance — 2.5D workshop deadwood + regen packs

Task `view25d-deadwood-regen-v1`. Machine-readable records (authoritative):
`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/deadwood-provenance.json` and `regen-provenance.json`. This
page summarises them.

## Sources (locked, read-only)

| Pack | Exports folder | Status in its manifest |
|---|---|---|
| Deadwood | `/media/jer/ZX20/CCF-Asset-Workshop/Deadwood-Stumps-Brash-20261204/exports` | OWNER APPROVED 2026-12-04, locked as-is (manifest version `workshop-candidate-2026-12-04`) |
| Regen | `/media/jer/ZX20/CCF-Asset-Workshop/Regen-Shelters-Undergrowth-20261204/exports` | OWNER APPROVED, LOCKED (2026-12-04) (manifest version `regen-shelters-undergrowth-2026-12-04`) |

The packers only read these folders. Each input file is pinned by SHA-256 in the packer script, and every pin equals that
folder's `SHA256SUMS.txt` (unit test U08 compares them when the folders are present). The manifests are read and
cross-checked, but not pinned: their status text can change at sign-off. Manifest SHA-256 at generation: deadwood
`be548a2930fafc59f9770421d531674c96264bc7950e833d23c2f4a40f3caa55`, regen
`f693c9d77b8cbc00d016f14db557ee21e90db4399a53d397b10b8f4a9cd23253`.

## SHA-256 pins

### Deadwood GLBs

| File | SHA-256 |
|---|---|
| glb/stump_conifer_fresh.glb | f6f507566f147f2acf15fd34bfc9a992c352130a5b1c6776b37177c6d3ba9a23 |
| glb/stump_broadleaf_fresh.glb | d8402801f10c623c4590d20c22ae6b5c4197058ca9d2df4124155a9f7ded0fc1 |
| glb/brash_patch_conifer_01.glb | a3252d8d6cb218aff86f1a9de93a1d95f9d8841c275d86652ecd949b56057732 |
| glb/brash_patch_conifer_02.glb | a6e37a23d2ed6f2c8e2578e827acf0396faac369e79a1f31a9bd365e375f1373 |
| glb/snag_conifer_01.glb | c541c185d00f4bd9c2f9ddb15fa34e44361098a024186da947f08f6c6444258b |
| glb/snag_conifer_01_lod1.glb | fb1e54fb64b7a506974aba2e786d59c7b9676859c63910bf96e4175fe0883f1f |
| glb/snag_broadleaf_01.glb | 95bbf1bcd4ea54f28ff32ab7e0970b3b0240f64e7ac157ca2a7fdc19178b09b6 |
| glb/snag_broadleaf_01_lod1.glb | d51fec7807304f08988fd148fe5e59af5439476cd74f9aa2ec85fb50625e2e5a |
| glb/fallen_log_early.glb | c2d1f2d07607072126b9caace1a9307f18be929ce530aef6c679e12627ff70a7 |
| glb/fallen_log_weathered.glb | 6d315b85fb7a6125512059746b3c9ab9d32d74f9428134a37ab948ff14c69dd9 |

### Deadwood textures (each embedded once)

| File | SHA-256 |
|---|---|
| textures/ccf_deadwood_albedo.jpg | 33fd5932d564bd34b3ce1996de8caa4ddbb3bc5245e73707b00bd4bd567238cb |
| textures/ccf_deadwood_normal.jpg | 5f13cea0adc6bdebd8ffd899392ba10a1a9b79a748728f530ccd7b4d7a7594f1 |
| textures/ccf_deadwood_orm.png | d9c6b3ad900832ffa4f7db65b8f794aff0685f32df3cf88b5b9805a39e374352 |
| textures/ccf_brash_albedo.png | d7d744bd5ffafdfacfbfa06cd7f8688c89b56dbcea2cf1ae6d3b34e43f2c6992 |
| textures/ccf_brash_normal.jpg | 4059af6e683d84d5f01ece75e18d4e3b21d9586268672900fddfcd6e6c528253 |
| textures/ccf_brash_orm.png | 181781a0eb8891ff56b1e44b736931bd2f7520b9a59c07a823b4c31756ab325b |

### Regen GLBs

| File | SHA-256 |
|---|---|
| glb/sapling_sitka.glb | 349332ca068e911832485f917b45db8d6c3a02e97a11159ae6d5c77e097094ec |
| glb/sapling_pine.glb | 3c0a122cc9d7b3941cf4e6287ae9c10b78344150b179ddf6e185fc9020bc539a |
| glb/sapling_oak.glb | be287b1b5b16a70a6c40c55e8191ace8ef9ac65fdc28564e54fe522df46eb82f |
| glb/sapling_beech.glb | 79a6e8cc361d43ebe5af5904407b59ad1cb34a9fb2ded8799572bc709e02c618 |
| glb/seedling_cluster_conifer.glb | 20f659bfe97c84255a426eb96d25509ad6f80b888ffc08d3e44430ead3ca080b |
| glb/seedling_cluster_broadleaf.glb | 8da2370e944ed5f3dc37b4b363cc6b1ed51f7bd32c13d05b2a682eb5abe96b00 |
| glb/tree_shelter_active.glb | 50e7ccb02fc845d9e28ba64f52841864bbb6dbbe2618c04fcb42c494aeb42b2b |
| glb/tree_shelter_expired.glb | ddb68b30077dc779d9af810ad5304f58555ef75e71c979b4856f619667a8f9c3 |
| glb/undergrowth_bramble_01.glb | fd408cb4f2230f048c176a154323ead9ec9ea0253529eaa45d7cd733fad85945 |
| glb/undergrowth_bracken_01.glb | 8448ba3442bb247c5e368ae523d453a0233293e63dfdae384f30dd92c13fb477 |

### Regen textures (each embedded once)

| File | SHA-256 |
|---|---|
| textures/ccf_regen_wood_albedo.jpg | 88676ec0a653d40e70f9cc8555a67e13cd1444a1d49754772a398a7ce1d7c2d9 |
| textures/ccf_regen_wood_normal.png | 636cc28be6f744e19c7b31b5a2f4648fef509b3f1970407d51eb7ebd80a0bed5 |
| textures/ccf_regen_wood_orm.png | 3b73385c3850cfb29e7285989eac4c1a27d404987181f686f4ae3d122a5cd5ee |
| textures/ccf_regen_foliage_albedo.png | 7d8f04da8372d2573de61bfa701b6a6c21e3ec5fedf3ab943d450584b0be6fe6 |
| textures/ccf_regen_foliage_normal.png | dc3a95a01c66a3a90672e498dcc4be90d34abaf07054877a451f7413159fe05c |
| textures/ccf_regen_foliage_orm.png | 1598cd4878b61fb5ffcfacdf56e7b74e296d830d58b97aaa9c73d6fd864752e0 |

The preview JPEGs (`*_preview.jpg`) are review images. They are not embedded.

## Licence and provenance (as the workshop reports state it)

**Deadwood** (`reports/PROVENANCE-AND-LICENCES.md`):

- Original work made in the workshop (Blender Python + NumPy):
  - all geometry;
  - the end-grain discs;
  - the brash card atlas.
- Bark, wood and moss bands come from CC0 scans, regraded and resampled:
  - Poly Haven `pine_bark`, `jolcham_oak_bark_01` and `rough_wood`;
  - ambientCG `Moss002`.
- No commercial, EcoViz or AI-generated material.

**Regen** (`reports/PROVENANCE-AND-LICENCES.md`):

- Original work made in the workshop:
  - all geometry;
  - the foliage atlas (16 modelled plant parts baked to cards);
  - the procedural wood / shelter atlas.
- The only third-party image in any GLB is the CC0 Poly Haven `rough_wood` scan (the weathered-stake band), regraded.
- No commercial, EcoViz or AI-generated material.

**Ecology boundary** (both manifests): these are art assets only. They carry no rule for:

- decay timing;
- brash browning;
- snag fall;
- growth, survival or browsing;
- shelter life or cover.

All of that belongs to the engine.

Public publication and production licensing acceptance remain separate owner gates.

## Embedded outputs

| Block | Bytes | SHA-256 | Binary blob (raw / base64) | Textures (raw / base64) |
|---|---|---|---|---|
| GENERATED DEADWOOD PAYLOAD | 4,145,506 | c74beb35904766bfbdd7acf134c9d0cf05d620212564974fce507f3ed4d78cd7 | 121,432 / 161,912 | 2,971,367 / 3,961,963 |
| GENERATED REGEN PAYLOAD | 3,442,050 | 863f72b6a20cf08981f613fd2ba68c2fd4cb19d0986023c58d556a35d5e1dc4e | 169,112 / 225,484 | 2,395,360 / 3,193,953 |

**Texture de-duplication.** Deadwood has 36 GLB image references and regen has 48, but each pack embeds only its 6 texture
files. Embedding a copy per GLB would cost 16,690,214 and 19,162,880 bytes. The packs embed 2,971,367 and 2,395,360 bytes,
which saves 13,718,847 and 16,767,520 bytes.

Reproduce with `python3 -I -B .../assets/pack-deadwood.py --check` and `pack-regen.py --check`. Both write nothing. Each
exits 0 only when its generated `geometry.js` block is reproduced byte-for-byte and the committed provenance JSON, parsed,
has values equal to the regenerated ones for the top-level fields `command`, `embeddedModels`, `embeddedTextures`,
`generator`, `materialMapping`, `notEmbedded`, `output` and `source`. The generation-environment fields `python`, `zlib`
and `manifestAtGeneration` are not compared, so the JSON file is not byte-compared.
