# Independent review · test debt sweep

- Commit reviewed: `db5bd131d30600827cec52fff6c068a24ca057d7`
- Base: `3f40e1b1ec4de8d0ac26f73844fb9e1b73b5fc09`, still the tip of the shared 2D branch when checked. The merge has no conflicts.
- Files changed: five test files and the README, all inside the permitted paths. No product, fixture, lesson or bridge file changed.

No BLOCKING findings. Five NOTES.

## Was each product change deliberate?

| Test | Verdict | Evidence |
|---|---|---|
| `quick-mark-api.mjs` | Deliberate | `a401c57be` added a named rule that stops recommending a close, level fork or wolf-tree rival of a Crop Tree as Habitat. `f5c06d689` documents that trees queued for felling are never offered. Staging sets both, so the advice should change. Player Habitat marks take precedence and stay put. |
| `test-mg-units.mjs` | Deliberate | `30f62143c` still awaits the Crop save. It also stores the promise so that Tab can wait on it. The new pattern is stricter than the old one. |
| `mark-wording.test.mjs` | Deliberate | Three commits changed the lesson after the old pin: `03ea7625b`, `73c536c6f` and `4f2df708e`. The full difference is the competitor icons, the Stand Map wording and comparing before the walk, as their messages say. |
| `theme.test.mjs` | Deliberate | `e4c4c806c` rebuilt the Work Plan as a transparent sheet on the inspector, which still uses its theme colour. |
| `identity.mjs` | Deliberate | I compared every buffer and image the test reads at `628b6f899` with `776e71735`. The only original items changed or removed are Scots pine, starting at the pine needle commit `d843ee900`. Everything else added is Sitka forms. No other species, ground, hedge, road or deadwood item moved. |

The original Quick Mark test passes 12/12 on the parent of `a401c57be` and fails on that commit after two groups, as the README says.

## Do the tests still catch breakage?

All breakage was made in scratch copies.

| Broken on purpose | Result |
|---|---|
| Core ignores close rivals of Crop Trees in Habitat advice | Fails, at the five-rack list |
| Core offers trees queued for felling as Habitat | Fails, at the three-rack list |
| After staging: a diameter changes by 0.01 cm, a tree dies, a Habitat mark is added, or one Habitat advice flag flips | Each fails. The untampered copy passes 12/12 |
| Crop save promise not stored, not awaited, not cleared, or a direct server call added | Each fails SP-U14. The clean copy passes 127 |
| Work Plan sheet, inspector colour, either display typeface or sheet markup changed | Each fails. The clean copy passes 26 |
| One lesson sentence changed | Fails. The clean copy passes 2 |
| One byte flipped in the pine pack or in the hedgerow pack | Each fails |

The tree-state comparison now ignores `isHabitatCandidate`, but the exact before and after lists cover that flag for every tree. Nothing meaningful is hidden.

`identity.mjs` still proves the original conversion was lossless, now at the commit that made it. It then proves that the same set of live assets, 1,028 buffers and 65 images, matches `776e71735` byte for byte. Together with the comparison above, that keeps the old guarantee for everything except the deliberate pine change.

## What I ran

- UI Release build, SDK 8.0.133: 0 warnings, 0 errors. Built in scratch, with the two shared growth files taken from the commit. The frozen DLL hash matches.
- Quick Mark API: 12/12.
- `identity.mjs`: original conversion passes, 1,028 buffers and 65 images match.
- Theme 26, mark-wording 2 and management units 127 pass on this commit.
- The base versions of the theme and management unit tests fail against the same product code, for the reasons given.

## Diagnostic for the owner

**The README paragraph is accurate.** A fresh Scenario 1 start through the live API gave:

| | Living trees | Trees/ha | Quadratic mean diameter | Arithmetic mean | Basal area |
|---|---|---|---|---|---|
| Rack 1 | 123 | 1,537.5 | 20.404 cm | 20.205 cm | 50.273 m²/ha |
| Rack 2 | 123 | 1,537.5 | 20.412 cm | 20.219 cm | 50.314 m²/ha |

No tree in Rack 1 has the same position and diameter as a tree in Rack 2, so the panel is not showing one rack twice. The 42.2 m²/ha arithmetic is right. The free-play Replica gives identical figures.

**Where 1,316 and 80.3 could come from**

Proven:

- The four figures cannot describe one stand of 123 trees. 123 trees at 1,316/ha needs 0.0935 ha, but a rack is 0.08 ha. Basal area of 80.3 at that density needs a quadratic mean of 27.9 cm.
- It is not a later year. I ran an untreated stand to Year 20. Both racks hold 123 trees only from Year 0 to Year 5, when basal area is 62.6 at most. By the time it passes 80, there are about 100 trees with a mean near 28 cm.
- It is not the 3D map summary with a different area. That summary divides one living-tree count by a square 40 m or 80 m stand. 123 trees would give 769 or 192 per hectare, and both racks together 1,538 or 384.
- The status bar shows the arithmetic mean and the whole-woodland basal area. On a fresh start those are **20.2 cm and 50.3 m²/ha**.

Hypothesis, not proven: the figures were misread or mistyped. 80.3 differs from the true 50.3 by one digit, 20.2 is the correct status bar reading, and 1,316 resembles 1,538. I found no code path that produces 1,316. The original screenshot or save would settle it.

## Findings

1. **NOTE · README could name the likely source.** It says 1,316, 20.2 and 80.3 could not be reproduced together, which is true. It does not mention that the status bar shows 20.2 cm and 50.3 m²/ha. Reproduce: start Scenario 1 and compare the status bar with the Rack panel.
2. **NOTE · Exact Habitat lists are sensitive to tuning.** Any deliberate change to Habitat advice or these presets will need new lists in `quick-mark-api.mjs`. Reproduce: change the rival rule in `Marteloscope.cs`, rebuild and run the test.
3. **NOTE · Part of the wording test compares only old revisions.** The checks after the live comparison in `mark-wording.test.mjs` read two past commits, so they cannot catch a new edit. The exact live file comparison above them does. Reproduce: read the `approved` and `old` imports.
4. **NOTE · Unused colour setting.** `--plan-overlay-bg` is still defined three times in `multi.css` and nothing uses it. This predates the work and was outside its permission. Reproduce: search the UI folder for the name.
5. **NOTE · Oak and beech form packs are outside `identity.mjs`.** A code comment says it compares every live buffer, but it only reads assets that have a decode function. `oakforms.bin` and `beechforms.bin` have none. The base test had the same gap, and `test-forms-node.mjs` pins the hash of both packs separately, so nothing is unguarded. Both files match those pins. Reproduce: search `tests/view25d-sitka-variations/test-forms-node.mjs` for `oakforms`.

## Not verified

- I did not rerun Core.Tests, UnityBridge.Tests, Phase1.Save.Tests, the Quick Mark UI test or the full 111-file Node sweep. Those results are the builder's.
- I read the 3D map code but did not run Unity. No browser was opened.
- The original playtest session behind the four figures was not available to me.

INTEGRATION DECISION: APPROVED
