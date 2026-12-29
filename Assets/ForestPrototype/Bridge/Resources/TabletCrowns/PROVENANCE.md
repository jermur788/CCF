# Tablet map crowns

Project artwork from the 2D simulator at `837a67863c6f4f61640952eb6cd8648adc689874`,
`Tools/MultiRackSitkaP1Lab/src/Ui/multi/art/crowns/`. The original licence and project
permissions apply. The 18 PNGs are the 2D game's own top-down crown pictures, copied
byte for byte with `git show` (no conversion): six species, three variants each, every one
256 × 256 RGBA. Together they are 2,503,051 bytes.

Unity imports them with mipmaps and normal-quality compression, at most 256 pixels, with
alpha used as transparency, so a crown stays smooth when the map is zoomed right out.
`RackMapInk.CrownPicture` picks the picture by species and tree; an unknown species falls
back to a textured Sitka crown. The map shades each tip and casts its shadow onto lower crowns.
