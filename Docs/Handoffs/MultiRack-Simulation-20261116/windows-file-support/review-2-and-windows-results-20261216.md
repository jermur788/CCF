# Windows file support: second review and native Windows results · 16 December 2026

## Second review: APPROVED

Exact head `a9c36b8d2e66b1e0d7a6c502d11df26ed4ad657c`, base `7b398c97b344f7810d70dbb543a5dafb56831107`. Fresh read-only Claude Opus 5.5 thread, high effort. The builder was GPT-6.3 Astra. These are the requested routes. The tools did not report the executed models. The approval was source approval, conditional on the Windows run below. No blocking findings.

The reviewer confirmed on Linux: Core.Tests 497/497 with the nine frozen hashes, Phase1.Save.Tests 104/104, WindowsFile.Tests 30 passed and 4 Windows-only skips, Linux and win-x64 Release builds with 0 warnings and 0 errors, `src/Core/Phase1/**` identical to the base, and byte-identical v2 and v3 saves. The protected-path check (G7) exits 4 on both the base and the candidate with the same seven older violations. This branch adds none.

Non-blocking findings, left open so that the tested code stays the approved code:

1. `SaveV3Slots.cs:55-65`. If another program holds a save for a little over 0.6 seconds, the next confirmed overwrite can be stamped generation 1. Only that counter is wrong. The forest and the backup are safe, and nothing orders or chooses saves by it.
2. `RunChecks.cmd:8,20,25`. A rerun in the same folder can leave an old Results.txt in place. Use a fresh extraction.
3. `NoFollowRead.cs:47`. The refusal on unsupported PCs still says Linux x64 only.

## Native Windows run: 32 passed, 0 failed, 1 skipped, twice

- Bundle `CCF-Windows-file-checks-2-20261216.zip`, SHA-256 `a4fd6b83422e5fe2a257a5db1bf8ebbe4a3dee7663eadfe5ab35c503657a3525`, source `0a12703600d6ba29c2950e96d29c5253d2a727e2`. Code and tests at that commit are identical to the approved head.
- Windows 11 Home x64, 26H2, build 26300.10251, ordinary account, NTFS, 3,498 MB of memory. Run by a Claude Opus 5.5 test thread on the owner's linked laptop, from a folder with spaces in its path.
- Two full runs from fresh copies gave identical Results.txt files, exit code 0, in 27 and 28 seconds. No process or temporary folder was left.
- Passed: long, spaced and Unicode paths, bad names, hard links, junctions, held folders, new save, overwrite, backup, recovery, five injected faults, no-clobber, files held open by another process, a folder without write permission, the original Phase1 folder, and the real server through start, /multi, save, kill, restart, list and load.
- The server check requires the save to report `durablyCommitted` on NTFS, so that status was confirmed. No power-loss test was made.
- Skipped: a symbolic link to a file, because the account may not create one.
- A first attempt ended with exit code 9009 before any check started. The test agent's own shell had `NoDefaultCurrentDirectoryInExePath` set, which stops `cmd` finding a program by its bare name. The variable was cleared for that shell only. An ordinary double-click should not meet this but was not tried. Calling `.\WindowsFile.Tests.exe` in the script would avoid it.

## Windows and Linux do not give identical simulation results

Both Linux-made saves loaded and continued on Windows, and their regenerated year-one bytes matched. Repeated runs on the same PC matched. But five of the ten Linux comparisons differed:

| Comparison | Windows | Linux |
|---|---|---|
| PinnedSingleAreaHash | `06ba610c2e3ce33836d428aba4f3a98788e0033ac2812d0a1a711835da8b416c` | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` |
| PinnedMultiAreaHash | `54b46c5a28a2f5c62bffbea5436d3c856a0113687754f1c2a80cd2ca4692f5bf` | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` |
| PinnedStage3CrownModel1Hash | `e2e6dab7e01878e6a7a178deebc8b85c38fcb181f721bd8d862fc472abb3bdf1` | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` |
| PinnedStage4FullRunHash | `67876f401538a97e2c71941d513a4f2af85957119c27fdbe15686503aceeaf47` | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` |
| P2-10 D-01, 30 years | `191c91b8ee4ca1138f78087bf2f71f9c62c948ea754c2131ba6f0cba313971da` | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` |

Matching: both year-one saves, PinnedStage5FullRunHash, PinnedFiveMetrePurityHash and P2-03 M-08.

The likely cause is last-digit rounding in each system's maths library. That has not been proven. A hash shows only that something differs, not how much, so the effect on tree counts, survival or timber is **unknown**. No hash, formula or tolerance was changed. Frozen-baseline tests that pin Linux hashes should be expected to fail if run on Windows. Two saves loading does not show that every Linux save will.

## Status

IMPLEMENTED, REVIEWED (APPROVED), and the targeted checks passed natively on one PC. Not integrated and not accepted. Not tested: the map inside the launcher on Windows, double-click and SmartScreen behaviour, OneDrive, antivirus interference, FAT or exFAT drives, and power loss.
