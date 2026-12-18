# Parked follow-ups from the Windows preview · 16 December 2026

**Status: PARKED by the owner until after the Friday Windows package (18 December 2026).** Do not start these without a new go-ahead. No work or measurement has been done on them.

## 1. Measure the Windows and Linux differences

Five of ten comparison hashes differ between Windows and Linux. Each PC repeats its own results. The hashes are in [the Windows results](../windows-file-support/review-2-and-windows-results-20261216.md).

- **Question:** how large are the differences in tree counts, survival, growth and timber, and do they grow over a long run?
- **Also check:** which calculation first differs. Rounding in the two systems' maths libraries is likely, but unproven. Check whether Linux saves beyond the two tested are refused on Windows, and the reverse.
- **Boundary:** measurement only. Any change to forestry maths, tolerances or frozen baselines needs its own owner decision.

## 2. Three non-blocking findings from the file-support review

1. `src/Core/Saves/SaveV3Slots.cs:55-65`: if another program holds a save for a little over 0.6 seconds, the next confirmed overwrite can restart the save counter at 1. The woodland and its backup are unaffected.
2. `tests/WindowsFile.Tests/RunChecks.cmd`: a rerun in the same folder can leave an old Results.txt in place.
3. `src/Core/NoFollowRead.cs:47`: the message on unsupported PCs still says Linux x64 only.

Paths are relative to `Tools/MultiRackSitkaP1Lab`.
