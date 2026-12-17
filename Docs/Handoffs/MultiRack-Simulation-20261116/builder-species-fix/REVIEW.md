# Independent review: Woodland Builder species fix

**Verdict: `APPROVED`**, no blocking findings.

| Item | Value |
|---|---|
| Commit reviewed | `ec759590629e15ecd72a9d2442c7953c552bcb19` (code `e3ee649f4b5bef671fed50cb1b19e14be1ba8859`) |
| Base | `c9b6d7640afd1052908ff89c214de389397db038` |
| Builder | GPT-6.3 Astra, high |
| Reviewer | Claude Opus 5.5, high, fresh read-only thread |
| Coordinator | Claude Opus 5.5 |
| Status | Published on the feature branch. Not merged. |

This record and the review line in `HANDOFF.md` are the only changes after the reviewed commit.
The coordinator wrote this summary from the reviewer's report.

## Notes, not blocking

1. **Test gap.** The new tests never create a builder stand with Money on. Limiting the fix to Money-off stands
   would break Money-on stands and still pass all 8 new tests. The shipped code has no such limit, and the
   reviewer's own Money-on checks passed. New-session deadwood and storms are also not covered by the new tests.
   One `CheckStand` case using `Phase2WithEconomy` and deadwood would close most of the gap.
2. **Old saves and the Money switch.** Loading an old builder save keeps its Sitka trees. Switching Money on or off
   afterwards rebuilds a new Year 0 stand from the recipe, which now has the requested species. The save file is
   not changed. Found by reading the code, not run on an old save.
3. **Already on the base.** Some valid-looking recipes are refused with `cannot seat tree`. Example: a 50/90/70 m
   tapered wedge, 3 lanes, 2,000 stems/ha, 20 edge trees, seed 20261128. The base refuses it in the same way.

## What the reviewer ran

The same probes ran on the base and on the fix.

| Check | Result |
|---|---|
| 400 random recipes, Money and deadwood on or off | 331 built, all with the exact species per tree and exact counts. 69 refused as invalid. The base had thousands of mismatches |
| UI request handlers called in-process, 20 stands | 0 problems. Preview counts matched the live stand |
| 13 years of mixed play on 9 stands | 252 save and load round trips, 0 problems |
| Storms, 12 stands over 30 years | 218 windthrown trees, 0 species or save errors |
| 2,940-stem stands over 60 years | Exact round trips |
| 126 old saves written by the base's own code | All load. Bytes and two further years of play identical on base and fix |
| Presets, the Scenario 1 starter recipe, Sitka/oak/beech builder stands | Byte-identical to the base at Year 0 and through 6 years |
| 7 deliberately broken versions of the fix | The new tests caught 6. The missed one is note 1 |

The file fence, `git diff --check` and the check for personal names and host paths all passed.

## Coordinator's checks on the reviewed commit

SDK 8.0.133. Release build 0 warnings, 0 errors. Core 505/505 (base 497/497), CustomWoodlandBuilder 46/46,
Scenario2 8/8, Phase1.Save 104/104, ScotsPine 27/27, BirchAlder 40/40, Deadwood 57/57.

## Not tested

- Browser pages, a running server, Unity, the launcher and integrated builds.
- The Scenario 1 Replica button. Its recipe and creation path were tested.
- Saves from builds earlier than the base.
