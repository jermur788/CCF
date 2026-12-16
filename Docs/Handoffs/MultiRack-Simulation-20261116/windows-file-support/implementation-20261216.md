# Native Windows x64 file support for the 2D simulator

**Source approved, and the targeted file and save checks passed on one native Windows PC.** See [the second review and Windows results](review-2-and-windows-results-20261216.md), which supersede any statement below that those are still outstanding. The first review returned NEEDS CHANGES, see [findings and dispositions](review-1-dispositions-20261216.md). No PR, merge, integration or player acceptance.

Codex was the sole implementation worker on `feat/multi-2d-windows-file-support-20261216`. The branch and context started at live `origin/integration/2d-sim` commit `7b398c97b344f7810d70dbb543a5dafb56831107` after fetch. The checkout was clean. Live main coordination was inspected at `bdeb6a324acaf4129c10fb0846faac8b64974360`. The owner packet grants the narrow Core, tests and handoff paths. Git HTTPS rejected the login on dry run. The GitHub app recreated the local commits with matching tree IDs. The repair source and bundle stamp are `0a12703600d6ba29c2950e96d29c5253d2a727e2`, tree `fdd72cad750f24e0a9d5ace63b4f8d4123b0b114`. The branch was fetched and the identical tree checked before packaging from a clean checkout. Only documentation follows that commit.

**Phase1 is frozen again.** The entire `src/Core/Phase1` tree is `fe970e3f78362310821156de0d34bea990387aee` at both base and candidate. The server captures v2 for MA-1 and v3 for Forest Maker. On Windows the common SaveV3Slots entry point publishes both. On Linux it still delegates v2 to Phase1SaveSlots. Windows tests cover the original OpenOrCreate, listing, inspection and loading methods plus direct v2 write and recovery refusal. With valid inputs those direct mutations reach the original Linux-only WriteDurable guard before creating a temp. This is a source finding pending native confirmation.

## Scope and guarantees

All paths below are relative to `Tools/MultiRackSitkaP1Lab`. `src/Core/NoFollowRead.cs` dispatches to the new read-only `src/Core/WindowsRead.cs`. `src/Core/Saves/SaveV3Slots.cs` owns the Windows publisher. The two existing save stores remain the only writing seams. The original 644 B-01 check still asserts exactly two exemptions. `tests/WindowsFile.Tests/` adds the project, Program, Child, Fixtures, Report, Scenarios, RunChecks.cmd and publish.sh. No Unity, UI, CLI, launcher, packages, frozen tests, fixture files, codecs, save formats, simulation logic or expected hashes changed.

| Property | Linux x64 | Windows x64 implementation awaiting native verification |
|---|---|---|
| Startup and CLI | Existing catalog checks and descriptor rules | PlayerWorkPlanAdapter → AnnualEngine → FixtureAccess.ReadDerived now reaches the new reader. The CLI stream guard still requires Linux before statx. Other unsupported targets refuse PlatformUnverifiable. |
| Path confinement | Existing openat walk from root with O_NOFOLLOW | Local drive paths only. Reject UNC, mapped network drives, device and drive-relative paths. Use extended UTF-16 paths after normalization. Reject separators, ADS colons, trailing dots/spaces and invalid characters in a leaf. Open each component from the root with [CreateFileW](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew), OPEN_REPARSE_POINT and BACKUP_SEMANTICS. Retain all ancestors without delete sharing, allowing the system to open the destination directory for writes. Initial folder creation remains the original Phase1 OpenOrCreate, which can create a missing directory before checking its ancestors. Use a trusted per-user data root. The Windows wrapper anchors listing, reads and publication separately. |
| Links and type | statx on descriptor, regular file with one link | Inspect [attribute and tag information](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_attribute_tag_info) on each handle. Refuse [name surrogates](https://learn.microsoft.com/en-us/windows/win32/fileio/reparse-point-tags) including symlinks, junctions and mount points. An ordinary OneDrive tag alone is allowed. Disk handle, non-directory, one link and length checked on the actual file. Error 87 on the tag query alone triggers a basic same-handle attribute query that rejects all reparse points. Offline data may still fail to open or hydrate. |
| Length and change | Trusted length and expected+1 cap | Share read only on the leaf. Compare trusted size or apply the saved-game size ceiling on the handle. Probe one extra byte and reject short or growing reads. Reuse FileMissing, FileSizeMismatch, NotRegularFile, HardLinked, SymlinkRefused, DirectorySymlinkRefused, FileChangedDuringRead and corresponding slot codes. |
| Permissions | Existing 0700 directory and 0600 temps | Inherit the per-user folder permissions. No production ACL manipulation. The test uses icacls only on its own new temporary child, then removes its deny entry. |
| Save and recovery | Existing exclusive same-folder temp, file flush, read-back, backup and rename paths | Exclusive CREATE_NEW temp, read/write/delete access, [file flush](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-flushfilebuffers), same-handle byte comparison and one handle rename. Read the primary again immediately before backup and refresh only if it verifies. Backup temps use the primary cleanup prefix. Reject recovery over a valid primary or after an I/O failure. Accept recovery over a missing, corrupt or oversized primary. Failed publication requests deletion on close for that temp alone. Orphan temps never count as slots. A successful backup refresh can precede a failed primary rename. |
| Concurrency | Existing in-process per-slot gate and renameat2 no-replace or link fallback | Keep the gate. If initially absent, always publish with replacement disabled, even with overwrite consent. Existing destination maps to SlotExists. Sharing and lock errors get up to four delays of 20, 40, 80 and 160 ms per operation. Rename also retries access denied. Exhaustion gives an ordinary refusal such as OpenFailed or SlotRenameFailed. No cross-process transaction across primary and backup, and no new coordination between two simultaneous confirmed overwrites. |
| Durability | Directory fsync success permits DurablyCommitted | Open the exclusive temp with FILE_FLAG_WRITE_THROUGH. Require successful pre-rename flush, verification, rename, post-rename FlushFileBuffers and an NTFS [volume query through the same handle](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-getvolumeinformationbyhandlew). Also require confirmation for any refreshed backup. Only then return DurablyCommitted. A failed final flush or unknown/non-NTFS volume returns ReplacedDurabilityUnconfirmed. The UI warns that power loss could roll back the saved slot. |

Microsoft’s [CreateFileW caching remarks](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew#caching-behavior) explicitly include rename metadata resulting from a write-through request on NTFS. The durability status relies on that OS contract and successful file flushes. It does not certify physical storage caches, hardware failures or whole-directory persistence. The successful rename is never undone if the extra flush fails.

[MoveFileExW](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw) offers path-based replacement and optional cross-volume copy/delete. Its write-through language does not establish a parent-directory fsync. [ReplaceFileW](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-replacefilew) needs an existing target and documents partial failure states where the original name may be lost. We use [SetFileInformationByHandle](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-setfileinformationbyhandle) with classic [FileRenameInfo](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_rename_info) on the still-exclusive verified temp. The x64 layout is explicit. ReplaceIfExists controls collision behavior. The [rename rules](https://learn.microsoft.com/en-us/windows-hardware/drivers/ddi/ntifs/ns-ntifs-_file_rename_information) limit rename to one volume and restrict replacing open targets. We request a single filesystem rename with no copy fallback or POSIX override. Atomic namespace publication relies on local filesystem semantics, targeting NTFS. Microsoft gives no universal crash guarantee across filesystems and filters. No truncation or deletion of the primary precedes publication.

## Numeric compatibility

The catalog checks SHA-256 over fixture bytes and canonical manifest data. Derived crown checks use float conversion and a linear rule. MA-1 generation uses integer millimetres. I found no dependency on a Linux annual-run fingerprint matching in order to start the default server. Saved checksums protect canonical encoded bytes, including bit patterns. They do not rerun annual growth. In contrast, v2 RequireExpected compares model, lineage, generator, manifest hash, seeds and exact area bits. V3 VerifyRecipeGenesis regenerates the woodland and compares its identity after checking the recipe hash. Restore also checks deterministic options and orders.

Platform differences in Pow, Exp, Log or Sin can affect crown, mixed-density, seed-rain and angled corridor results. A different regenerated identity could refuse a Linux save with SaveGenesisMismatch or SaveRecipeGenesisMismatch. A save can also load and later diverge in state, bytes or fingerprint. No tolerance, migration or hash adjustment was added. The runner reports cross-platform numeric differences separately from pass/fail. Same-machine comparisons remain assertions. The runner restores real Linux v2 and v3 year-one saves, separately compares regenerated fixed-clock bytes and runs the pinned scenarios. This samples two recipes and cannot certify every woodland, CPU or continuation.

## Reproduction and evidence

Run from the lab root on Linux with .NET SDK 8.0.134. The ignored pin was copied once into the initially empty checkout.

```bash
export PATH="$HOME/.dotnet:$PATH"
cp -r /home/jer/Development/CCF-Recovery-20261205/p0ref-seed .p0ref
sha256sum .p0ref/SitkaLab.Core.dll
for p in MultiRackSitkaP1Lab.sln src/Ui tests/Phase1.Save.Tests tests/WindowsFile.Tests; do
  dotnet clean -c Release "$p"
done
for p in MultiRackSitkaP1Lab.sln src/Ui tests/Phase1.Save.Tests tests/WindowsFile.Tests; do
  dotnet build -c Release "$p"
done
for p in tests/Core.Tests tests/Phase1.Save.Tests tests/WindowsFile.Tests; do
  dotnet run -c Release --no-build --project "$p"
done
for p in src/Ui tests/WindowsFile.Tests; do
  dotnet restore -r win-x64 "$p"
  dotnet clean -r win-x64 -c Release "$p"
  dotnet build -c Release -r win-x64 --self-contained true "$p"
done
tests/WindowsFile.Tests/publish.sh "$HOME/Downloads/CCF-Windows-file-checks-2-20261216.zip"
unzip -tq "$HOME/Downloads/CCF-Windows-file-checks-2-20261216.zip"
git diff --check 7b398c97
git diff --name-only 7b398c97
git diff --exit-code 7b398c97 -- src/Core/Phase1
```

All four Linux and both win-x64 Release builds had zero warnings and zero errors. Cross-compilation only for Windows. No Windows, Wine or PowerShell was available here.

| Linux run | Unmodified base | Candidate |
|---|---:|---:|
| Core.Tests | 497/497 | 497/497 |
| Phase1.Save.Tests | 104/104 | 104/104 |
| WindowsFile.Tests | 29 passed, 0 failed, 3 skipped with the original harness | 30 passed, 0 failed, 4 skipped with the repaired harness |

The base suites used `dotnet run -c Release --project tests/Core.Tests` and the same command with `tests/Phase1.Save.Tests`. The new runner was also built against a disposable git archive of the base with the unmodified base server, temporarily using the already-authorized friend assembly name SitkaP1.Core.Tests only in that copy. The repaired harness adds checks and uses the new Windows fault hook. The two harness totals are different test sets. The four Linux skips cover Windows names/CLI, the directory-only rename control, direct Phase1 Windows refusal and Windows exclusive/brief locks. Linux exercised both real server launches, /multi 200, fenced save, process kill, restart, slot listing and load with checksum and session checks. The child's XDG_DATA_HOME was the fresh test root. Final cleanup passed. The two full suites passed on the repaired production files, last run at f40703ba. The only subsequent source delta was filtering helper stack frames in the test report. Both server and runner were clean-built again for Linux and win-x64 at the stamped commit and the runner repeated. No session URL or personal path appeared in the Linux report.

The nine hashes from build/2d-gate/frozen-anchors.json appeared unchanged in both Core logs. The v2 golden 24,703-byte sample and embedded checksum passed. The P0 pin before, after and in both zip applications was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No pin rebuild. The full 2d-gate was excluded because G2 invokes tests/build-output-safety.sh even on the seeded path, which rebuilds the protected pin. Standalone G7 exited 4 on both the untouched base and candidate, with identical seven inherited violations in AGENTS.md and Docs/Project from the extra T0 comparison. [Reproduction and scope](review-1-dispositions-20261216.md) are recorded separately. File-fence inspection found three Core files, eight test files and two handoff documents. Linux read, write, rename and fsync implementations are unchanged. The former platform test moved intact into RequireLinux.

For the byte comparison, the same Fixtures.Write helper wrote fixed UTC year-one slots before the Core edits and again after them. Reproduce in separate empty directories with `dotnet run -c Release --project tests/WindowsFile.Tests -- --write-linux "$DIR"` on each version, using the base test assembly setup above. Both cmp comparisons passed. The bundle copies matched too.

| Slot | SHA-256 on both Linux versions |
|---|---|
| linux-v2.ccf2d.json | `80743e2cfaf70df22d6ad90364f16cde74742f4cac86c14f163aa1f53ff9c796` |
| linux-v3.ccf2d.json | `0eb4b5dd4544fa0da9592596d08d3c0bded1c7bf37ade0cd86e965418dd23160` |

A disposable base copy with three deliberate breaks accepted multiple links, bypassed unconfirmed overwrite refusal and replaced a racing new slot. The runner exited nonzero with all three corresponding failures plus five dependent fault assertions (21 passed, eight failed, three skipped). No mutation entered this branch.

## Owner run still required

The external archive `CCF-Windows-file-checks-2-20261216.zip` is 161,771,648 bytes, SHA-256 `a4fd6b83422e5fe2a257a5db1bf8ebbe4a3dee7663eadfe5ab35c503657a3525`. Zip integrity, manifest, both application stamps, both P0 copies and Linux save bytes were checked. No binaries are committed.

- [ ] Extract the entire archive into a fresh local folder on native x64 Windows. Use an ordinary account. No SDK or browser is needed.
- [ ] Double-click **Run checks.cmd**, or use PowerShell 5.1 from the extracted directory for unattended execution.

```powershell
& '.\Run checks.cmd' --unattended
$LASTEXITCODE
```

- [ ] Require exit 0 and a SUMMARY with zero failures. A leaf symlink privilege skip is possible. The junction case must run. Check the separate same/different results and both Linux save restores. Return only **Results.txt**. Keep Errors.txt local because raw stderr may contain private details.
- [ ] Confirm no test server remains. Investigate any cleanup note. Check a synced Desktop where available. Hardware power loss, antivirus behavior, non-NTFS volumes and cloud hydration remain unqualified.
- [ ] Obtain independent repair review before integration. The existing UI can temporarily label a locked slot corrupt. That display issue is outside this grant.
