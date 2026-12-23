# Habitat candidate bar: independent review (Track A, 2026-12-23)

- **Commit reviewed:** `5daa38428803a0ca7cc5da00b96fe56f453e29b5`
- **Base:** `60f62032c5a8982cfa504b7cd52793db36bd4a30`

## Result

The change does what the owner asked. Each rack now offers at most three automatic Habitat candidates, at least 8 m apart.
Scenario 1 still teaches R1-122 in Rack 1 and R2-13 in Rack 2. Crop advice, growth and saves did not move.
There are no blocking findings and six notes.

All changed files are inside the permitted folders. `src/Core/Phase1` and `src/Ui` are untouched.

## Builder's logs, inspected but not repeated

| Check | Log result |
|---|---|
| Clean Release builds | 0 warnings, 0 errors |
| Core.Tests | 560/560 passed |
| Frozen anchors (G3) | 9/9 verified, each with `ok: true` |
| UnityBridge.Tests | exit 0, 823 checks |
| New session tests run against the old rule | 9 of 13 fail, as the hand-off says |

I recalculated the hand-off's summary from the two raw reports, and it is correct: 168 rack-years, 714 to 267 candidates,
largest rack 52 to 3, smallest gap 1.4 m to 8.4 m, and no rack lost all its candidates. The Crop and timber-note lines of the two
reports are identical.

## What I ran

I built base and new in separate scratch copies with SDK 8.0.133 (UI and Core, 0 warnings, 0 errors), then ran the same
probe against both.

| Check | Result |
|---|---|
| Tutorial path, 360 simulated sets of 8 Rack 1 Crop Trees (4 per half) | R2-13 proposed with no shortfall in 360/360, on base and new |
| Managed woodlands, 340 states | Everything except the Habitat shortlist identical to base |
| Shortlist rules in those 340 states | 0 violations |
| Old saves: 20 files written by the base engine | All load; 38 states compared, all identical to base |
| Odd stands | No crash, sensible result |
| `extend-treatment-api.mjs` (real server, no browser) | 92/92 on base and new |
| Ten Node test files that touch candidates or the tutorial | Same results on base and new (details below) |
| Six deliberate faults put into the new code | Four are caught, one changes nothing today, one is missed (N-1) |

**Tutorial path.** The sets varied the Crop Trees, the spacing (at least 4 m or 5 m), one or two rivals per tree, whether the
player avoids trees with a candidate shield, the first Crop Tree, and whether R1-122 is marked third or last. The page's extraction
corridors were included.
R1-122 was a candidate after the first Crop Tree and rival every time. It stopped being highlighted in 5 of the 360 sets, all where
the player left it until after all eight Crop Trees. The base does exactly the same in the same number of sets. The player can still click
or search for the tree and mark it.

**Managed woodlands.** Ten woodlands, two random histories each: Scenario 1, both Scenario 2 mixes, three Forest Maker
presets, MA-1 mixed, a builder template and two custom six-species L-shaped woodlands. Each history mixed Crop marks, Habitat marks,
fell queues, approval, felling and 24 years of growth. I compared every assessment field (Crop flag, timber class, note, vigor,
measures), every tree record, the Quick Mark proposal and the save contents. Only time stamps, hashes and session IDs were masked in
saves. The shortlist check covered the cap (including racks filled by designations), 8 m spacing across racks, dead stems, fell-queued
stems, and Crop Trees or candidates. The session read and the page read gave the same list every time.

**Odd stands.** One to five trees, all dead, trees on the same point, very large and negative positions, four designated trees in
one rack. The builder's tests cover the empty rack, the empty woodland and shuffled input.

**Readers of the flag.** Quick Mark uses Crop candidates only. The Working Mixed Forest Crop filter also reads the Habitat flag, but
only for straight stems, which never carry it, so its result is unchanged. The map, page API and Unity bridge show the shorter list.
Extend Treatment chooses from the shorter list (N-2). The flag is never saved.

**Node files.** Seven pass on both versions. `wave4.test.mjs` and `stands.test.mjs` fail on both with the same failing tests, so
those failures are not from this change. `inspect-stand-clarity.test.mjs` hit my 40-second limit on both; with more time it passes on
the new code (46 checks). I did not rerun it on base.

**Deliberate faults.** Spacing 5 m, cap 4 and "offer fell-queued stems" are caught by the new tests. "Offer release rivals" is missed
by the new tests but caught by two existing `Stand v2` tests. Removing the structural exclusion from the Crop input changes nothing,
because every structural stem is Class C and is excluded by that as well. Dropping the species data is missed (N-1).

**Edits to existing tests.** None weakens a behaviour check. The exact old Habitat formula is replaced by a full rule check, and
the R1-96 adjustment still fails when the release-rival rule is broken.

## Findings

### N-1 (NOTE): no test notices if live woodlands stop passing species to the shortlist

The broadleaf bonus works today. If `view.TreeSpecies` and `at.Phase2?.TreeSpecies` are removed from
`MultiAreaContinuation.Commands.Habitat.cs`, all 17 new tests still pass, and so does the rest of Core.Tests apart from seven tests
that cannot run in a scratch copy without Git history and the older lab. The shortlist then differs in 55 of my 340 managed states.
The unit tests cover the bonus only with hand-made input. A test on one managed mixed woodland would close the gap. The required
rarity and spacing checks are not affected.

### N-2 (NOTE): two Habitat Trees in Rack 1 now usually give a shortfall in Rack 2

Reproduce: follow the tutorial, then also mark R1-75 or R1-96 as Habitat before Extend Treatment. In 90 sets the base proposed
R2-13 and R2-125 in 81. The new rule proposed R2-13 with a shortfall of one in 82 (8 were unaffected in both versions). The player reads
"Habitat shortfall of 1. No further trees qualify in this rack." The proposal is still valid, R2-13 is still there, and the lesson
can be completed. The hand-off mentions more shortfalls in other woodlands, but not this Scenario 1 case. The cause is that Extend
Treatment draws from the display shortlist. Whether it should use a wider pool is a later design choice.

### N-3 (NOTE): the before/after table has no header row

`HANDOFF.md`, "Before/after": the table starts at its first data row, so it does not say that the four columns are years 0, 5, 10 and
20, and it will not display as a table.

### N-4 (NOTE): the "established" ecology statements have no source

`HANDOFF.md`, "Assumptions", calls three statements about microhabitats, tree size and broadleaves established without citing a
source. The project rules ask for one. Every number in the rule is correctly labelled as gameplay calibration, and the 8 m spacing is
clearly described as not being an ecological claim.

### N-5 (NOTE): two code comments are out of date

`CropCandidateSpacing.cs` lines 65 and 279-281 still say that Habitat *candidates* are excluded from Crop advice and that a Class C stem
"belongs on the Habitat shortlist". The engine now excludes every stem with a habitat structure, shortlisted or not.

### N-6 (NOTE): the hand-off's open question about eight Crop Trees is now answered

The hand-off says the full set of about eight Rack 1 Crop Trees was not covered. The 360 sets above cover it in Core. A
permanent test with one such set would be useful.

## Not tested

- No browser, Unity or on-screen check: overlay appearance, Tab stepping and the 3D walk were not seen.
- The full Core.Tests suite, G3 and UnityBridge.Tests were not rerun on the reviewed commit; I relied on the logs.
- The simulated Crop Tree choices are plausible, not exhaustive.
- Trees with no valid position (NaN) are not kept apart by the spacing rule. Nothing in the game was found that creates them, so this
  is not a finding.
- The outdated encyclopedia text is already recorded as a follow-up and was not reviewed.

The probe source and logs are in the `review/` subfolder of this run's evidence folder.

INTEGRATION DECISION: APPROVED
