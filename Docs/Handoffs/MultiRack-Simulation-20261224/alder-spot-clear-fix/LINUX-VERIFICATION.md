# Linux check of the Common alder spot-clearing fix

**Result: PASS for both runs.** On Linux x64 the fix passes every engine test, and all 9 frozen anchors match their pins. The same is
true when it is merged with the current 2d-sim. The failures seen on Windows did not appear here. No code, test or pin was changed.

This is a test report, not a review decision. A separate independent reviewer decides on integration.

| | Run A: the fix | Run B: the fix merged with 2d-sim |
|---|---|---|
| Build | 0 warnings, 0 errors | 0 warnings, 0 errors |
| Core.Tests | **569/569 passed**, 0 failed | **584/584 passed**, 0 failed |
| ASC-01 to ASC-09 | all 9 passed | all 9 passed |
| Frozen anchors matching | **9 of 9** | **9 of 9** |
| Failed tests | none | none |

Every test that passed in Run A also passed in Run B. The other 15 tests in Run B come from newer work on 2d-sim.

## Commits tested

- Run A: `04b4a75a90aa3449cf54d2169b33dc494e496e0e`
- Run B: `fdb5702bbb44ce74dc2ee677932dd3209c042ce0` (live `integration/2d-sim`) with the Run A commit merged in using
  `git merge --no-ff --no-commit`. There were no conflicts. The merge was not committed or pushed.
- Review that asked for this check: `4d554e3865421606dc6b1d82ceb149638aa0122a`

After the tests, a second fetch showed the feature branch and 2d-sim still at these commits.

## Machine and setup

- Linux Mint 22.3, kernel 7.0.0-42-generic, x86_64
- .NET SDK 8.0.133, chosen by `global.json`
- New temporary worktrees on a Linux filesystem. Git showed LF endings for every text file in the lab folder.
- `TMPDIR` was outside the repository.
- `.p0ref/SitkaLab.Core.dll` was copied from an existing worktree, not rebuilt. SHA-256 in both runs:
  `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`

## Commands

From `Tools/MultiRackSitkaP1Lab`, for each run:

    dotnet build MultiRackSitkaP1Lab.sln -c Release -m:1 -p:UseSharedCompilation=false
    dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll

Both commands exited with code 0 in both runs. `MSBUILDDISABLENODEREUSE=1` was set for the builds so that no build processes were left
running. The two runs ran at the same time in separate worktrees.

## The 9 frozen anchors

### Run A

| # | Anchor | Pinned value | Actual value | Result |
|---|---|---|---|---|
| 1 | Single-area Model 0 | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | Match |
| 2 | Multi-area 0/0/0/0 | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | Match |
| 3 | Multi-area 0/0/1/0 (Crown C2) | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | Match |
| 4 | Stage 4 1/1/1/0 | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | Match |
| 5 | Stage 5 1/1/1/1 | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | Match |
| 6 | Stage 5 5.0 m purity | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | Match |
| 7 | Phase 2 Q6 (1/1/1/1/1 vs 1/1/1/1/0) | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` and `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | Match |
| 8 | P0 Core binary .p0ref/SitkaLab.Core.dll | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | Match |
| 9 | MA-1-MIXED 30-year fingerprint | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | Match |

### Run B

| # | Anchor | Pinned value | Actual value | Result |
|---|---|---|---|---|
| 1 | Single-area Model 0 | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | Match |
| 2 | Multi-area 0/0/0/0 | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | Match |
| 3 | Multi-area 0/0/1/0 (Crown C2) | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | Match |
| 4 | Stage 4 1/1/1/0 | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | Match |
| 5 | Stage 5 1/1/1/1 | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | Match |
| 6 | Stage 5 5.0 m purity | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | Match |
| 7 | Phase 2 Q6 (1/1/1/1/1 vs 1/1/1/1/0) | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` and `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | Match |
| 8 | P0 Core binary .p0ref/SitkaLab.Core.dll | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | Match |
| 9 | MA-1-MIXED 30-year fingerprint | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | Match |

How the actual values were obtained:

- **1, 2, 4, 5, 6, 7 and 9:** read from the values Core.Tests printed. Anchor 7 has two values, and both must equal the pin.
- **3:** Core.Tests checks this value but does not print it. A small program outside the repository called the test build's own
  fingerprint function (`Stage4Tests.Fingerprint`) and printed the result. It also gave the pinned value for anchor 2.
- **8:** SHA-256 of the DLL file.

The pins came from each run's `build/2d-gate/frozen-anchors.json`. The copies of those pins in the source files, which exist for anchors
1 to 6 and 8, also match.

## Not tested

- The original base commit and unmerged 2d-sim. These were only needed if something failed.
- `Phase1.Save.Tests`, `selftest.sh`, browser tests and Unity.
- Loading a real older save, and how much extra alder appears over many years.
- Why Windows gives different values for five anchors.
