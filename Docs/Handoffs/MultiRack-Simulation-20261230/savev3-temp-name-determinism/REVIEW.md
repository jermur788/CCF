# Windows temporary save names — independent review

The fix restores the determinism check while preserving the Windows temporary filename format. The random value only names the temporary file. Save contents, checksums and simulation state are unchanged.

- Base and integration target `integration/2d-sim` at `a8090b1ed4dde10e5729561db5fb97199e5355cb`
- Reviewed `fix/savev3-temp-name-determinism-20261230` at `5f3f309f0baf01457a4a417ffbee6cf388893f11`

Paths below are relative to `Tools/MultiRackSitkaP1Lab/`.

## Checks and results

The diff contains only the cryptography import and filename expression in `src/Core/Saves/SaveV3Slots.cs` and one entry in `build/2d-gate/determinism-allowlist.txt`. The diff passed whitespace checks. The gate script is unchanged and still rejects `Guid.NewGuid` unconditionally.

I inspected the stage helper and ran the extracted G6 and G3 functions on headless Linux. I built the three Release targets sequentially with SDK 8.0.133, `MSBUILDDISABLENODEREUSE=1` and `-nodeReuse:false`, then ran the two Linux test DLLs concurrently.

| Check | Independent result |
| --- | --- |
| Solution, Phase1.Save.Tests and WindowsFile.Tests | All built with 0 warnings and 0 errors each |
| Core.Tests | 656/656 passed |
| Phase1.Save.Tests | 155/155 passed |
| G3 using this run's Core log | 9/9 frozen anchors verified |
| G6 on disposable base copy | Failed as expected, 288 files, sole F1 violation at SaveV3Slots.cs:242 for Guid.NewGuid |
| G6 on fixed source with base allowlist | Failed as expected, sole unlisted F2 hit at SaveV3Slots.cs:243 for RandomNumberGenerator in PublishWindows |
| G6 on reviewed commit | Passed, 288 files, F1=0, F2_allowed=5, F2_unlisted=0, 17 RNG patterns, 0 violations |

Both disposable copies were removed. The SHA-256 of `.p0ref/SitkaLab.Core.dll` before and after was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Logs are under `~/ccf-scratch/savev3-g6-fix-20261230/evidence/review/`.

## Findings

No blocking defects.

- **Informational, non-blocking** — `src/Core/Saves/SaveV3Slots.cs:243`. Encoding 16 random bytes as lowercase hex retains the 32-character suffix in `<slot>.ccf2d.json.tmp-v3-[0-9a-f]{32}`. This follows `src/Core/Phase1/Phase1SaveSlots.cs:413` with twice its byte count to preserve the previous length. UUID version and variant bits are no longer fixed. No consumer parses them. Slot validation and the directory and filename checks in `Confined` at line 409 remain intact. Only exclusive file creation receives the path. Writes and read-back use the supplied bytes, rename uses the intended destination, and failed publication deletes by handle. Linux naming is unchanged.
- **Informational, non-blocking** — `src/Core/Phase1/Phase1SaveSlots.cs:332`. Inspection and cleanup match the primary name followed by `.tmp-*`, which includes the v3 prefix. Slot listing requires the final `.ccf2d.json` extension and excludes temporary files. The legacy leftover test at `tests/Phase1.Save.Tests/Program.cs:365` and Windows checks at `tests/WindowsFile.Tests/Program.cs:186,221,233-240` remain compatible.
- **Informational, non-blocking** — `build/2d-gate/determinism-allowlist.txt:8`. The exact file, member and token match G6's reported hit. This is the narrowest key supported by `build/2d-gate.sh:1794`, consistent with existing entries. Another use of the same token in that member or a same-named overload would also pass. Future edits there still need review for how randomness is used.

## Coverage limits

WindowsFile.Tests compiled only. **PublishWindows was not run on Linux.** On Windows, `tests/WindowsFile.Tests/Program.cs:295-309` calls the v3 wrapper for creation, replacement, backup and recovery, each reaching line 243. The fault tests at lines 179–187 also reach it before injecting failures. They check cleanup and preservation of the primary. They do not directly assert the generated suffix format. The synthetic leftovers at lines 233–240 test matching independently of generation.

The owner will run WindowsFile.Tests on Windows before merge. The full gate, Unity and browser sweeps were outside scope. No integration was performed.

INTEGRATION DECISION: APPROVED for the reviewed change. Windows runtime verification remains required before merge.

APPROVED
