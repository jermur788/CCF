# Build hand-off: spot-cleared patches and natural Common alder

- Branch: `feat/engine-alder-spot-clear-cell-fix-20261224` (local, not pushed)
- Base: `8efd819e0a4e6de43d538d29664739598506adef`
- Final code commit: `5ae5b98a738fa68991ce343f9c6a038866b4dd06` (a docs-only commit follows it)

## The rule

**Before:** a ground cell counted as bare for alder if a spot-cleared patch covered the exact centre of the cell.

**Now:** it counts if the cleared circle shares any area with the square cell.

The second way to pass (undergrowth below 0.10 at the cell centre) is unchanged. So are light, the 0.40 undergrowth limit,
moisture, seed trees, free cell, good seed year, chance, random keys and order, recruit position, birch, planted saplings and other
species' rules. The change is one check and one small helper, `PatchOverlapsCell`, in
`src/Core/MultiArea/BirchAlder/BirchAlderLive.cs`. This is a game calibration, not a measured seedbed rule.

## Decisions

| Case | Decision |
|---|---|
| Cell bounds | The full square from its column, row and the grid size in the options (2.5 m by default, 5 m also supported). |
| Touching an edge or corner | Does not count: no shared area. |
| Tiny overlap | Counts. There is no minimum area. |
| Patch ordered in another lane | Counts, as before. A lane line is no barrier on the ground. |
| Patch over several cells | Counts for each cell it reaches into. |
| Cell partly outside its lane or the woodland | The whole square is used, because light and undergrowth are stored for the whole cell. The cell centre must still be inside the lane. An overlap lying only in the outside part of the cell therefore counts. |
| Arithmetic | Double precision, no square root, no random draw. |

## Consequences

**(a) Saves and replays.** From reading the load code, no existing save is refused or changed on load. Loading restores the stored
recruits, patches and yearly accounts; it does not re-run past regeneration years. The only records replayed on load are deadwood
records, and the only thing regenerated is the starting woodland. Neither uses this check. Future years can differ: an old
off-centre patch in a loaded save now counts from the next good alder seed year. Saves do not record which version of this rule
made them. Save schemas were not touched.

**(b) Recruit position.** The recruit still appears at the cell centre, which can now be outside the patch. Its later smothering
check then uses the cell's undergrowth, not the patch's. By hand calculation, at full light and default browsing it passes the
1.0 m danger height just before undergrowth reaches the deadly 0.70. Heavier browsing or slower growth could kill it.

**(c) Old patches.** An old, regrown patch still counts, as before. Because more patches now count, this matters more often. The
cell's own 0.40 undergrowth limit still applies.

**(d) How many cells one patch opens.** At 2.5 m cells and the game's 0.564 m patch radius:

| Cells passing the patch check, for a random patch position | Before | Now |
|---|---|---|
| None | 84% | 0% |
| 1 | 16% | 30% |
| 2 | 0% | 50% |
| 3 | 0% | 4% |
| 4 | 0% | 16% |
| Average | 0.16 | 2.06 |

These are geometry figures away from the woodland edge. Each cell must still pass every other gate and its own chance roll
(25% before the site modifier), so one patch can now lead to up to four alders.

**Birch over several years.** Birch's own rule and rolls do not change. However, an extra alder occupies a cell and uses a number
in the shared recruit counter, so later birch positions and ID numbers can differ in a woodland that gains extra alder.

## Checks (Windows, .NET SDK 8.0.134)

| Check | Base | Final code commit |
|---|---|---|
| Solution build | 0 warnings, 0 errors | 0 warnings, 0 errors |
| Core.Tests | 545 of 560 passed, 15 failed | 554 of 569 passed, the same 15 failed |
| tests/Core/BirchAlder | not run | 40 of 40 passed |

The 9 extra passes are the new `ASC-01` to `ASC-09` tests. With the old centre check in place, ASC-02 to ASC-09 failed; ASC-01
tests only the overlap helper. The birch test compares years with no patch, off-centre patches and centred patches. The old rule
treated an off-centre patch as no patch, so this also compares birch before and after the change.

The 15 failures have identical messages on the base, apart from random temporary folder names:

- 3 need Linux or link privileges: `original: symlink file...`, `644 M-02`, `644 B-01`.
- 1 compares a linked file outside the lab folder byte for byte: `source: linked CCF files...`. Its checkout has Windows line endings.
- 11 compare pinned simulation hashes: `work: legacy no-work advance...`, `continuation: sequential fixture years...`,
  `multi MA-E01`, `model0 F-01`, `model0 F-02`, `crown C2-01`, `S4 V-01`, `S4 V-02`, `S5-01 F-01`, `S5-10 D-01`, `P2-01 F-01`.
  Likely cause: small Windows/Linux maths differences. This was not proven.

### The 9 frozen anchors

There was no drift between base and final on this machine. **Five anchors (1, 2, 3, 4 and 9) do not reproduce their pinned value
here, on the base or the final commit**, so a Linux run is still needed to confirm those five against the pins.

| # | Anchor | How it was checked | Result |
|---|---|---|---|
| 1 | Single-area Model 0 | Same fingerprint function run from the base and final builds | Equal (`06ba610c...`); not the pin |
| 2 | Multi-area 0/0/0/0 | As above | Equal (`54b46c5a...`); not the pin |
| 3 | Multi-area 0/0/1/0 | As above | Equal (`e2e6dab7...`); not the pin |
| 4 | Stage 4 1/1/1/0 | As above | Equal (`67876f40...`); not the pin |
| 5 | Stage 5 1/1/1/1 | Value printed by S5-10 in both runs | Matches the pin |
| 6 | Stage 5 5.0 m purity | S5-07A passes in both runs | Matches the pin |
| 7 | Phase 2 Q6 pair | Both values printed by P2-03 in both runs | Match the pin |
| 8 | P0 Core binary | SHA-256 of the file and its three source pins | Matches the pin |
| 9 | MA-1-MIXED 30 years | Value printed by P2-10 in both runs | Equal (`191c91b8...`); not the pin |

The pins in the test sources still equal `frozen-anchors.json`. Neither was changed.

## Not tested

- Linux, including the pinned values of anchors 1, 2, 3, 4 and 9.
- Loading a real older save (reviewed in code only), and Phase1.Save.Tests.
- Browser tests, `selftest.sh`, Unity, and a multi-year balance run of how much extra alder appears.
