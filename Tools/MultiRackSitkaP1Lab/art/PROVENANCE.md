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
  panel border - 4 px)`, so the gold panel border is never inside the circle. Alpha = `max(foliage key, solid
  interior) x soft circular edge`: the foliage key is a smoothstep on luminance above the board background (taken from
  the square's corners), so the dark board, the drop shadow and the border become transparent while the crown interior
  stays dense. Sitka spruce and Scots pine use a smaller solid interior (0.58 R) so their star / tufted outline shows.
  Premultiplied area-average resampling to 256 x 256; no colour quantisation.
- **Work Plan action icons** (`kind: disc`): the seven circular containers from the Sheet v2 "Work Plan action icons"
  row, cut as soft-edged discs that stop above each caption pill (no caption text).
- **Ecology / state markers** (`kind: keyed`): rectangle crops that stop above every caption; alpha from the colour
  distance to the local sheet background, so the panel and title pill borders are excluded.
- Pending / Approved / Completed chips, the map reticle, crop ring, status rings and the Spot Clear ring are
  hand-authored SVG in `src/Ui/multi/multi.html` that follow the sheet (they must stay crisp at map scale); the sheet's
  pill crops would have carried their words as pixels, so the words are real text instead.

## Outputs

Crowns: 18 files, 2,467,050 bytes (each <= 146,240 B, 256 x 256). Icons: 17 files, 469,101 bytes.
Total added image bytes: **2,936,151** (budget 4 MB; per-sprite budget 350 KB).

| Output | Source file | Source SHA-256 | Crop x,y,w,h (px) | Kind | Size | Bytes | Output SHA-256 |
|---|---|---|---|---|---|---|---|
| `crowns/sitka-spruce-1.png` | Sitka.png (Spruce Crown Assets board) | `1ce74faaaba24f176df59b41f3d0252e9cb095bce9bcc0577ea436e086dcfb26` | 39,117,356,356 | crown | 256x256 | 134158 | `756a5a386de04e6a6a798a5e8b40dcf87ff6cad9d37de3188a90dd4a53408432` |
| `crowns/sitka-spruce-2.png` | Sitka.png (Spruce Crown Assets board) | `1ce74faaaba24f176df59b41f3d0252e9cb095bce9bcc0577ea436e086dcfb26` | 430,118,342,342 | crown | 256x256 | 134792 | `96f495a609d18b7d1cc5bc98bc65618780ce23cd93ef3fcc4e4eb97caa5a62b2` |
| `crowns/sitka-spruce-3.png` | Sitka.png (Spruce Crown Assets board) | `1ce74faaaba24f176df59b41f3d0252e9cb095bce9bcc0577ea436e086dcfb26` | 796,151,290,290 | crown | 256x256 | 122159 | `93a53f8c23715f432236da65337c238a38d4be8cb09f10afc5ccfd3065edb208` |
| `crowns/beech-1.png` | Beech Crown Assets board | `bd1cfcd6d2e9f167951e78cf33aafebf292ef18e3e277e9658c1f24c322937e2` | 38,114,328,328 | crown | 256x256 | 139146 | `7a50259b847c9ae9f70dad72f413a5b298f65f85c0511b8995ffcc5a919d02a0` |
| `crowns/beech-2.png` | Beech Crown Assets board | `bd1cfcd6d2e9f167951e78cf33aafebf292ef18e3e277e9658c1f24c322937e2` | 415,114,338,338 | crown | 256x256 | 142337 | `6df4b0d93d2b0dc15728825cf7564021df9d05165cc299c7121322e83d3fff1e` |
| `crowns/beech-3.png` | Beech Crown Assets board | `bd1cfcd6d2e9f167951e78cf33aafebf292ef18e3e277e9658c1f24c322937e2` | 788,141,286,286 | crown | 256x256 | 133240 | `8dcc5ec781b274bdb6a6a3eaf78d22934a519885c1d9fc6ea859bb4682d76fcf` |
| `crowns/sessile-oak-1.png` | Oak Crown Assets board | `edc4237f1748c2a981b3772d8fbf42e3d4a67d8382acc162d56508138a39e787` | 37,124,338,338 | crown | 256x256 | 136452 | `1bc46a710ef074873093a7f188afc7fdff87e5db5751870eb8fc1493ba6b1ec0` |
| `crowns/sessile-oak-2.png` | Oak Crown Assets board | `edc4237f1748c2a981b3772d8fbf42e3d4a67d8382acc162d56508138a39e787` | 403,118,344,344 | crown | 256x256 | 136232 | `c3caa41741dd2e46fa69686f666d676c1f3ec7180fc632a1632833dc2bbb1761` |
| `crowns/sessile-oak-3.png` | Oak Crown Assets board | `edc4237f1748c2a981b3772d8fbf42e3d4a67d8382acc162d56508138a39e787` | 773,139,306,306 | crown | 256x256 | 134675 | `a039e5be8e6913acb192817918b3e05fcfc02b602810b804d212a0df2e6eb238` |
| `crowns/scots-pine-1.png` | Scots Pine Crown Assets board | `4e7ef29ba019fe8b8ba9c210f788972d35e34295e93cfc0d4b5f4768de9cd877` | 36,122,316,316 | crown | 256x256 | 143167 | `766d330a162802d62e2900dfd565c768abae4cde29472cfc81f568de9cc49fc9` |
| `crowns/scots-pine-2.png` | Scots Pine Crown Assets board | `4e7ef29ba019fe8b8ba9c210f788972d35e34295e93cfc0d4b5f4768de9cd877` | 396,112,332,332 | crown | 256x256 | 144909 | `499234e4a56ed341b9738ff6a87a1bb02296018a2e6c04ae124d0d2ee55c53b1` |
| `crowns/scots-pine-3.png` | Scots Pine Crown Assets board | `4e7ef29ba019fe8b8ba9c210f788972d35e34295e93cfc0d4b5f4768de9cd877` | 761,132,304,304 | crown | 256x256 | 132160 | `c572e191b101d649f817fd0c832150a830a4896b4d395a43cc80ea914a3db857` |
| `crowns/downy-birch-1.png` | Downy Birch Crown Assets board | `44ca450a1302f41adc23b2f1c0eb16de5da970ad4a4157e200359fe295558fa8` | 32,118,336,336 | crown | 256x256 | 141456 | `4e92f48e7efa246ee8e0c5e2fec6cbf5b6ce81ab91a2086a7482cfa80c1d2610` |
| `crowns/downy-birch-2.png` | Downy Birch Crown Assets board | `44ca450a1302f41adc23b2f1c0eb16de5da970ad4a4157e200359fe295558fa8` | 407,113,340,340 | crown | 256x256 | 146240 | `9d90245aabcd87a3d2cedc786181db68c66d8fb7e278043ce563c7040620409d` |
| `crowns/downy-birch-3.png` | Downy Birch Crown Assets board | `44ca450a1302f41adc23b2f1c0eb16de5da970ad4a4157e200359fe295558fa8` | 770,133,300,300 | crown | 256x256 | 135314 | `5dcccaa2bd4fa4852034cffebae566bb01add7b06057932dec417d3602a7f558` |
| `crowns/common-alder-1.png` | Common Alder Crown Assets board | `74764fb0bd82ae91833030882768cd4acb209af88025521dbad79e295c35afef` | 35,119,330,330 | crown | 256x256 | 135303 | `b3b3a6156102c81724032f74e94f988373ff5aaf52aa57a71e0c88a99f15220c` |
| `crowns/common-alder-2.png` | Common Alder Crown Assets board | `74764fb0bd82ae91833030882768cd4acb209af88025521dbad79e295c35afef` | 397,113,342,342 | crown | 256x256 | 140599 | `4ffed5e216d45699f8989e05fb82b0ae36de1c0a11ec1fb3f50d864d12e89810` |
| `crowns/common-alder-3.png` | Common Alder Crown Assets board | `74764fb0bd82ae91833030882768cd4acb209af88025521dbad79e295c35afef` | 763,130,306,306 | crown | 256x256 | 134711 | `0211c5bba728fafaee801ba1be6ec57405aae4401cb2b4cad80eef8ed40fad84` |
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

Total: 2936151 bytes in 35 files.
