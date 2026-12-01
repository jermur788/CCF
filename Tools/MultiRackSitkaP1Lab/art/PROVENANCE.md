# /multi crown sprites and Sheet v2 icons — provenance

Task CCF-2D-CROWNUI-20261130 (decision d-ccf-2d-crownui-20261130-1).

## Sources (owner concept art, not committed)

The seven source boards were supplied by the project owner as T3 thread attachments. They are 1254 x 1254 RGB PNG files
without alpha. They are **not** committed; their SHA-256 values are pinned in `crops.json`, and the script refuses to run
if any source differs.

| Key | Original file | SHA-256 |
|---|---|---|
| sheet | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` |
| sitka | Sitka.png (Spruce Crown Assets board) | `1ce74faaaba24f176df59b41f3d0252e9cb095bce9bcc0577ea436e086dcfb26` |
| beech | Beech Crown Assets board | `bd1cfcd6d2e9f167951e78cf33aafebf292ef18e3e277e9658c1f24c322937e2` |
| oak | Oak Crown Assets board | `edc4237f1748c2a981b3772d8fbf42e3d4a67d8382acc162d56508138a39e787` |
| pine | Scots Pine Crown Assets board | `4e7ef29ba019fe8b8ba9c210f788972d35e34295e93cfc0d4b5f4768de9cd877` |
| birch | Downy Birch Crown Assets board | `44ca450a1302f41adc23b2f1c0eb16de5da970ad4a4157e200359fe295558fa8` |
| alder | Common Alder Crown Assets board | `74764fb0bd82ae91833030882768cd4acb209af88025521dbad79e295c35afef` |

## How to reproduce

```bash
# <sources> holds the seven boards renamed as in crops.json (sheet-v2.png, board-sitka.png, ...)
python3 -I -B Tools/MultiRackSitkaP1Lab/art/extract_sprites.py --sources <sources> \
  --out Tools/MultiRackSitkaP1Lab/src/Ui/multi/art --provenance <scratch>/provenance-table.md
```

Standard library only (`pngio.py` is a small PNG reader/writer). The output is deterministic: the same sources and
`crops.json` give byte-identical PNGs (checked by running twice and comparing, and again after the final crop change).

## Method

- **Crowns** (`kind: crown`): only the three large straight-down specimens in the top row of each board are used (the
  small top-right specimens are too small for 256 px, and the lower board area mixes sizes and partial overlaps). Each
  crop is a square centred on the specimen's foliage bounding box with radius `min(mean half-extent, distance to the
  panel border - 4 px)`, so the gold panel border is never inside the circle.
  **Matte (repair cycle 1, replaces the earlier `max(key, solid interior)` matte):** alpha = `foliage key x soft rim`,
  with **no opaque interior fill**. The board is a dark teal (R ~ 0, G ~ B, median of the square's corners). The key
  scores each pixel by `max(luminance above the board, (R above the board) + (G - B above the board's G - B))`, then
  `smoothstep(10, 26, score)`. Board pixels (colour within distance 6 of the board median) score <= 10 on every board,
  so the board, its drop shadow and the teal gaps between twigs become fully transparent, also deep inside the crown;
  dark green foliage, orange/white bark and the shaded side of the canopy score far higher and stay opaque. The rim
  fade is `1 - smoothstep(0.955 R, R)` only. Partly keyed pixels have the board colour un-mixed
  (`(observed - (1 - a) x board) / max(a, 0.25)`), so no teal fringe shows on a light ground.
  Premultiplied area-average resampling to 256 x 256; no colour quantisation.
- **Work Plan action icons** (`kind: disc`): the seven circular containers from the Sheet v2 "Work Plan action icons"
  row, cut as soft-edged discs that stop above each caption pill (no caption text).
- **Ecology / state markers** (`kind: keyed`): rectangle crops that stop above every caption; alpha from the colour
  distance to the local sheet background, so the panel and title pill borders are excluded.
- Pending / Approved / Completed chips, the map reticle, crop ring, status rings and the Spot Clear ring are
  hand-authored SVG in `src/Ui/multi/multi.html` that follow the sheet (they must stay crisp at map scale); the sheet's
  pill crops would have carried their words as pixels, so the words are real text instead.

## Outputs

Crowns: 18 files, 2,503,051 bytes (each <= 147,217 B, 256 x 256). Icons: 17 files, 469,101 bytes.
Total added image bytes: **2,972,152** (budget 4 MB; per-sprite budget 350 KB).

| Output | Source file | Source SHA-256 | Crop x,y,w,h (px) | Kind | Size | Bytes | Output SHA-256 |
|---|---|---|---|---|---|---|---|
| `crowns/sitka-spruce-1.png` | Sitka.png (Spruce Crown Assets board) | `1ce74faaaba24f176df59b41f3d0252e9cb095bce9bcc0577ea436e086dcfb26` | 39,117,356,356 | crown | 256x256 | 136200 | `e5b2bfe33b4b3761507de9062d6080f949c9987970d2693c4abddd381cd38f16` |
| `crowns/sitka-spruce-2.png` | Sitka.png (Spruce Crown Assets board) | `1ce74faaaba24f176df59b41f3d0252e9cb095bce9bcc0577ea436e086dcfb26` | 430,118,342,342 | crown | 256x256 | 136971 | `3c8b241ab0c2e07a58de88bb60f3aa8ff6ec811ff2d5c5011a1b0926bfecf31f` |
| `crowns/sitka-spruce-3.png` | Sitka.png (Spruce Crown Assets board) | `1ce74faaaba24f176df59b41f3d0252e9cb095bce9bcc0577ea436e086dcfb26` | 796,151,290,290 | crown | 256x256 | 117937 | `2435ff54494d63301f13c53bff9ff03c2d7c7db202777a02cf52f0adefe83bd3` |
| `crowns/beech-1.png` | Beech Crown Assets board | `bd1cfcd6d2e9f167951e78cf33aafebf292ef18e3e277e9658c1f24c322937e2` | 38,114,328,328 | crown | 256x256 | 143617 | `7cd5df5bb7a58bba5ef44fe1811f864a667afbba87fcf060970ccc7bc4564e65` |
| `crowns/beech-2.png` | Beech Crown Assets board | `bd1cfcd6d2e9f167951e78cf33aafebf292ef18e3e277e9658c1f24c322937e2` | 415,114,338,338 | crown | 256x256 | 146768 | `dda69b3bb6df945b9609d52abba58cf0ce9dc3de8177b4a214f262c02e7fac70` |
| `crowns/beech-3.png` | Beech Crown Assets board | `bd1cfcd6d2e9f167951e78cf33aafebf292ef18e3e277e9658c1f24c322937e2` | 788,141,286,286 | crown | 256x256 | 137058 | `a64f216a2926f0c0fd5f0db1795ba0451a162560aaa12248dc06a03a345a5cc1` |
| `crowns/sessile-oak-1.png` | Oak Crown Assets board | `edc4237f1748c2a981b3772d8fbf42e3d4a67d8382acc162d56508138a39e787` | 37,124,338,338 | crown | 256x256 | 140503 | `88c5c480e7307cda9fbfad43efa5c099e21178637b6dffd0cb71ebdb9ebca301` |
| `crowns/sessile-oak-2.png` | Oak Crown Assets board | `edc4237f1748c2a981b3772d8fbf42e3d4a67d8382acc162d56508138a39e787` | 403,118,344,344 | crown | 256x256 | 138979 | `f0b820e2de2da6b56080d7e4416531ea6fb9f4f0d42b16abfce325c61d713d3d` |
| `crowns/sessile-oak-3.png` | Oak Crown Assets board | `edc4237f1748c2a981b3772d8fbf42e3d4a67d8382acc162d56508138a39e787` | 773,139,306,306 | crown | 256x256 | 137588 | `def33f6c514d5f627f4e7292ec7335cc6269c0a8b6b131845fc1af0ef832f95c` |
| `crowns/scots-pine-1.png` | Scots Pine Crown Assets board | `4e7ef29ba019fe8b8ba9c210f788972d35e34295e93cfc0d4b5f4768de9cd877` | 36,122,316,316 | crown | 256x256 | 145139 | `cd2fb1bf52d35e456bae160252fad29781f055542878a8ef83a88984d984e836` |
| `crowns/scots-pine-2.png` | Scots Pine Crown Assets board | `4e7ef29ba019fe8b8ba9c210f788972d35e34295e93cfc0d4b5f4768de9cd877` | 396,112,332,332 | crown | 256x256 | 145914 | `1ee6e7e9683d5ffebe13a4e855a785afd4037bbf3d0b521170d264a571fbdecf` |
| `crowns/scots-pine-3.png` | Scots Pine Crown Assets board | `4e7ef29ba019fe8b8ba9c210f788972d35e34295e93cfc0d4b5f4768de9cd877` | 761,132,304,304 | crown | 256x256 | 128830 | `6bbe0b227c6f90e3d817fe51bff9f63270e6ea5cb750c71f1c648394cdd77123` |
| `crowns/downy-birch-1.png` | Downy Birch Crown Assets board | `44ca450a1302f41adc23b2f1c0eb16de5da970ad4a4157e200359fe295558fa8` | 32,118,336,336 | crown | 256x256 | 140191 | `43a535d0a1da19c9020115a424d8e70e833351bbde37d804760ce792f0d59b4b` |
| `crowns/downy-birch-2.png` | Downy Birch Crown Assets board | `44ca450a1302f41adc23b2f1c0eb16de5da970ad4a4157e200359fe295558fa8` | 407,113,340,340 | crown | 256x256 | 147217 | `f0205d6b35cd74e89b2ac84fab6599c8c3f7d1da75ed03401feae7712c245dc4` |
| `crowns/downy-birch-3.png` | Downy Birch Crown Assets board | `44ca450a1302f41adc23b2f1c0eb16de5da970ad4a4157e200359fe295558fa8` | 770,133,300,300 | crown | 256x256 | 132696 | `5b656e4aea20d0e00ff584de9dffebe0ddfa95cadaff6ef5410af478536bb1e9` |
| `crowns/common-alder-1.png` | Common Alder Crown Assets board | `74764fb0bd82ae91833030882768cd4acb209af88025521dbad79e295c35afef` | 35,119,330,330 | crown | 256x256 | 141088 | `85356ee36c5e64a8e2cd7613b07da7d5566eafb9b268c416f987201f9d1dc450` |
| `crowns/common-alder-2.png` | Common Alder Crown Assets board | `74764fb0bd82ae91833030882768cd4acb209af88025521dbad79e295c35afef` | 397,113,342,342 | crown | 256x256 | 146183 | `e4174c4cc8dbeec0563ae05231e618c7304b5ca518525fc71652fd2bf36f6a10` |
| `crowns/common-alder-3.png` | Common Alder Crown Assets board | `74764fb0bd82ae91833030882768cd4acb209af88025521dbad79e295c35afef` | 763,130,306,306 | crown | 256x256 | 140172 | `bbdbcaabe888b7b5de0bbe1afc9294ac9d5932d092d45b5ae19b2deff2be73e6` |
| `icons/action-fell.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 47,490,146,146 | disc | 128x128 | 29014 | `d182adfd613ae0f8c493891e49d592e476ba10a76b46da9d2c3b6b13964c975c` |
| `icons/action-prune.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 214,492,146,146 | disc | 128x128 | 26400 | `9c4513c38345a244555cbd40e76493a7ba08b6d332ff4a77d3e55dce5e6008e3` |
| `icons/action-clear.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 386,491,146,146 | disc | 128x128 | 35015 | `439204b0a2ee56b889da83a29a0bed978c2f147080e9643d6f12ddb49c43f042` |
| `icons/action-plant.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 554,491,146,146 | disc | 128x128 | 28689 | `a2ddf9f88797014a0ad7cc75a87497c916853d188cf244ba18541fbca20a02a9` |
| `icons/action-shelter.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 722,491,146,146 | disc | 128x128 | 31816 | `2d79621d6da021149a20ec7e88ea396db9de66403fe93ec29ee2d0c7ce3eafd2` |
| `icons/action-shelter-expired.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 887,491,146,146 | disc | 128x128 | 29707 | `d24e156cc7b49b161056aaad9cff73ff99dc285b1759f304cc87b241c715213c` |
| `icons/action-spot.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 1059,491,146,146 | disc | 128x128 | 32994 | `fd9c21ad8d5a1520799377cdd94829e58bb8b23ec29ef975b4983028ebf1a351` |
| `icons/young-tree.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 686,151,104,80 | keyed | 104x80 | 11750 | `758a558505a11149988b9784c2fd576859ed7af2008250317e76dc0eda98e212` |
| `icons/regen-cohort.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 804,151,106,80 | keyed | 106x80 | 15920 | `104c3ce8a77618f83bb4a4cb613aa62b895da63e9c9f71431b2bd6d070552f73` |
| `icons/browse.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 946,151,106,80 | keyed | 106x80 | 13824 | `fb44d493216c7e531870c10ddee07a21035c43f50c93cf7c6bde3f130e7b863d` |
| `icons/undergrowth.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 1080,151,144,80 | keyed | 144x80 | 22269 | `4add33772f8f6425fc2171f946b8c4a9af4f58f4c11defd20a9f74a4b97362bd` |
| `icons/spot-patch.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 728,282,98,80 | keyed | 98x80 | 16783 | `5c79a194fa267a6ee41fc13ffa717d9eb092d7054af835117d147b54a88ab8d9` |
| `icons/shelter-active.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 902,266,92,104 | keyed | 92x104 | 20073 | `ccbdaa441c962b99486b2527050e3889a86dcbc376648fc8667a341bdb63eaa5` |
| `icons/shelter-expired.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 1066,266,98,104 | keyed | 98x104 | 18957 | `794ae5af0fa7d4a5d8c32dc58eff4747b26be5aa2368655a7a7a12285c4728fe` |
| `icons/selected-tree.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 60,762,148,124 | keyed | 148x124 | 47857 | `57e1325918f1b7c1609120d4eb27473bb979ee518bd1a003620162adab397e90` |
| `icons/crop-tree.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 238,759,144,129 | keyed | 144x129 | 44598 | `baaec6b3a864494cf6fe5e65b13f9c6833841826123ab1b441c2f27dfc7b3374` |
| `icons/deadwood.png` | Standard SVG Asset Sheet v2.png | `35a44df40c88abeac58fe7d40469dbad2ddbcfbc017e404cd0872d4c34c0227f` | 1050,738,164,140 | keyed | 164x140 | 43435 | `6378dd85020aecf6ba460feff4c6affcb9ace6bbe74fb88525bdff0d43e7403a` |

Total: 2972152 bytes in 35 files.
