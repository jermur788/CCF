# Independent review: inspector portraits for Scots pine, Downy birch and Common alder

2026-12-24 · Independent reviewer (did not build the change) · Not merged, no PR

- Reviewed: `e06f642c45f57f30fc70580710c4272adc86c2d8` (code commit `7ad5f9e37cc08ebee353112398e8c9b92b9db5e4`)
- Base: `fdc07a3967edda824a7738d28082cd73c81c1a45`

## Result

No blocking findings. The 12 new portraits meet the brief, the 12 old ones are unchanged, and the wiring follows engine state. One minor display defect needs a follow-up in `multi.css` (N1).

## What I ran

| Check | Result |
| --- | --- |
| Release build, SDK 8.0.133 | Succeeded, 0 warnings, 0 errors |
| Module graph | PASS, 53 modules, acyclic |
| Unit test | 29 passed, 0 failed |
| Own byte comparison of the 12 old strings with base | 12 of 12 identical |
| Own SVG script (Python ElementTree) on all 24 | All parse. The new ones are 6,669 to 9,962 bytes, with the right viewBox per state, no root size, unique ids with the right prefixes, and every reference resolved. No filters, external URLs, style attributes or handlers |
| Seven mutations of a scratch copy | All caught by the unit test: swapped Crop/Habitat priority, dead tree shown, broken reference, one changed old-art value, wrong species key, stale slot, species not loaded |
| Builder's live check, 1920x1080 and 1280x720, **WebGL off** | 60/0 and 60/0 |
| Own browser probe of the real inspector, both sizes, **WebGL off** | Woodland, Crop and Habitat correct for all three species; no page errors; title measurements in N1 |
| Scope and privacy | Only allowed files changed. No owner name, user path, session URL or "corridor" wording in the diff, commit messages or screenshots. Executed-By is on every commit |
| Screenshots | All 15 inspected. The true-size sheet is byte-identical to one I regenerated |

For the live check I used a scratch copy with only the 3D-canvas wait conditions removed, because software WebGL is very slow here. The page, server, engine and inspector were the real ones, including real Prune and Fell orders and seven engine years to a natural death.

## Findings

### Blocking

None.

### Notes (not blocking)

**N1 · Minor · At 1920x1080, three-digit tree titles lose the edge of their last digit.**
- Reproduce: open the birch/alder or Scots pine preset at 1920x1080 and select any living pine, birch or alder numbered 100 or above, for example `MA-A-0139`.
- Measured: the title runs 5.7 px past its box, cutting the last digit (16.9 px wide). With the portrait hidden, as on base, it has 66 px to spare. One- and two-digit titles fit, and so does everything I measured at 1280x720.
- Sitka spruce is cut by the same 5.7 px. The cause is existing CSS: `.ref-id` hides overflow and the `h2` cannot shrink.
- **For pine, birch and alder this is new.** They had no portrait on base, so their titles were whole. In the starting active racks it affects 131 of 210 living pines, 96 of 127 birches and 27 of 95 alders. The handoff's "it existed before this change" is true only of species that already had a portrait.
- Why it does not block: I checked last digits 1 to 9 and each can still be told apart. The full label (for example "Reference R1-139") also shows on the map for a reference tree. No control, role chip or data is hidden, no requirement in the brief is broken, and `multi.css` was off limits.
- Recommended follow-up: a small `multi.css` fix, such as a slightly smaller title beside a portrait, which would cure all six species.

**N2 · Test wording.** `live-check.mjs` leaves title overflow out of its layout checks and passes if Sitka is clipped too, with the label "so it is not caused by the new portraits". A worse clip would also pass, though it does print a NOTE naming the trees. Tighten this when N1 is fixed.

**N3 · Lost click in the driver.** In my 1280x720 run, one Crop Tree removal click had no effect and the driver's retry worked. My own probe clicked the same control six times per size without a loss. I did not find the cause. It looks like the lost-click case the driver describes, not a portrait fault.

**N4 · Tiny leftovers.** `ccf-alder-a-habitat-ck` is defined but never used (harmless). The unit test calls `rowan` "a real species id", but it does not appear under `src/`; it still works as an unsupported key.

## The 12 portraits

Judged at true size, 3x and 5x, and in greyscale. Ground line, outline weight, framing and accents match the existing set.

| Portrait | Verdict |
| --- | --- |
| Scots pine, Woodland | Good. Flat, tiered blue-green crown, orange upper stem and grey base; nothing like the Sitka cone |
| Scots pine, Crop | Good. The strongest of the set: orange flaky bark over grey plates, with tufted needles |
| Scots pine, Pruned | Good. Clean lower bole, and the two-tone change is clear |
| Scots pine, Habitat | Good. Dark cavity and silvered stub read at 56x66. The plates look slightly brick-like enlarged |
| Downy birch, Woodland | Good. Thin white stem, dark base and airy crown; clearly not beech |
| Downy birch, Crop | Good. Bold lenticels and toothed leaves separate it from the smooth beech |
| Downy birch, Pruned | Good. Clean pale lower stem. The crown leans right, which looks natural |
| Downy birch, Habitat | Good. Fork, rot pocket, peeling bark and pale brackets. The fork and brackets echo beech, but the lenticels and dark base separate them. The base is a little brick-like enlarged |
| Common alder, Woodland | Good. Dense, dark, rounded cone on a dark straight stem |
| Common alder, Crop | Good. Fissured bark, round leaves and small cones. The darkest Crop picture, but it reads |
| Common alder, Pruned | Good. Clean dark bole. Lower contrast than the others, still clear |
| Common alder, Habitat | Good. Orange-rimmed hollow, moss and broken limb. The upper right bough is faint in greyscale |

In greyscale, alder and beech are the closest pair by crown; the dark and pale stems separate them.

## Not tested

- A complete run with WebGL on. My WebGL probe hit its time limit after the birch and part of the alder steps, so full coverage with the 3D stand drawn rests on the builder's runs and screenshots.
- A real GPU, other themes, and window sizes other than the two above.
- A mutation of the live check itself; mutations were run against the unit test only.
- Base was not built separately. The base title layout was measured by hiding the portrait, since `multi.css` is unchanged.
- Skipped as instructed: Unity, Core.Tests, Phase1.Save.Tests, `selftest.sh`, Calibration Workbench suites and tutorial browser sweeps.

INTEGRATION DECISION: APPROVED
