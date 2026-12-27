# Tablet and Tree Inspector fonts

Source: the 2D simulator at `837a67863c6f4f61640952eb6cd8648adc689874`,
`Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts/`:
`figtree-latin.woff2` (variable, weight 300–900) and `newsreader-latin-roman.woff2`
(variable, weight 200–800, optical size 6–72), with `OFL-Figtree.txt` and
`OFL-Newsreader.txt` beside them (trailing spaces trimmed).

Both fonts are under the SIL Open Font License 1.1. Neither copyright line names a
Reserved Font Name.

Conversion with fontTools 4.55.3: each WOFF2 was decoded and pinned to one static
instance with `varLib.instancer`, then saved as TrueType. The name table gives each
file its own family and style, and the variation and style tables were dropped.
Only the weights these two screens use are kept:

| File | Instance | Bytes |
| --- | --- | ---: |
| `Figtree-Medium.ttf` | wght 500 | 24,440 |
| `Figtree-SemiBold.ttf` | wght 600 | 24,508 |
| `Figtree-Bold.ttf` | wght 700 | 24,448 |
| `Figtree-ExtraBold.ttf` | wght 800 | 24,500 |
| `Newsreader-Medium.ttf` | wght 500, opsz 28 | 50,112 |
| `Newsreader-SemiBold.ttf` | wght 600, opsz 28 | 50,144 |

The Latin subsets have ×, ·, —, °, –, − and the curly quotes. They have no ▲, ▼, ← or →,
so the screens draw those as shapes.
