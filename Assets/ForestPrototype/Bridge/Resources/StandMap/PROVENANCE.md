# Stand Map display data

Source is the 2D game at `c4d43d831f37143c4d3c084c2ad0ad3262458b22`,
under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/`.

- Ground uses the original litter and rack colour images from `packs/ground.bin`.
- MixedFloor is the original `forest-floor` image from `packs/asset.bin`, byte for byte
  (sha256 `7fd270f5…d9c4a0`). The 2D game blends it from its own needle, moss, leaf-litter
  and soil images. It covers racks where Sitka is under three quarters of the trees.
- Sitka uses all eight fitted forms and textures from `sitkaforms.bin`.
- Oak and beech each use seven fitted models from `oakforms.bin` or
  `beechforms.bin`, plus the woodland and open models and shared Pass 5
  textures in `sessile-oak.bin` and `beech.bin`.
- Pine uses the three full-detail variants and six images from `pine.bin`.
- Birch and alder use the exact cluster geometry and trunk builders in
  `geometry.js`, including its spruce trunk shared by alder.

Images retain their source encoding. Model streams use lossless gzip over
the original quantised attributes, indices and fit data or, for clusters,
the generated float attributes. Material factors include the Stand Map's
linear daylight balance. See `StandMapAssets.cs` for the binary layout.

Original CCF procedural geometry, ground and needle art remain project
assets. Sitka and pine bark use regraded Poly Haven pine_bark and pine's
upper bark uses japanese_zelkova_bark (CC0). See the 2D source's
`assets/{sitka-forms,broadleaf-forms,trees,pine,ground}-provenance.json`
and the Unity Oak-Beech Variations handoff of 2026-12-18. The oak and beech
textures already ship in the 2D game. Commercial clearance remains an open
owner decision. No public distribution licence is granted here.
