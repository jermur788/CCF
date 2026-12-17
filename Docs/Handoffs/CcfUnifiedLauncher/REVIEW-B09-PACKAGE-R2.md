# B09 Windows package independent re-review

Both blockers from `10b02c36` are closed. The repair note matches my results.

Reviewed `stage/ccf-unified-windows-b09-20261217` at `3ad174a01572a7710fa40d6da6877828e61452eb` against `e563786a1e17c20f31dd64645d8fe101db927d1f`, context `9d69b0ea`. Only `B09-PACKAGE.md` differs. Since `65752e68` the only addition is the repair note. The verification scripts are external to Git.

The B09 Simulator ZIP retained SHA-256 `8e2b7b56a4f9f95a29240258501c2565654cd3566963baad71d7f4a7a4e077a8` before and after testing.

## Independent controls

- I exercised both versions of `recovered()` with the same successful page response. The old check accepted `UnexpectedExit playing=False`, `Returned playing=True` and extra trailing text. The fixed check rejected all three, required the exact numbered `Returned playing=False` result and still rejected a held lock or nonempty changes.
- I changed copies of the packaged server’s `Microsoft.VisualBasic.dll` in memory. The old classifier accepted `32BITREQUIRED` (0x09 → 0x0B), 32-bit preference and cleared IL-only. The fixed classifier rejected each, both 32-bit flags together, and missing, short or unmapped CLR directories. It accepted the original.
- `contents.py` passed on the real ZIP. All 157 UnityPlayer files matched B09. The 500 files included 255 x64 and 155 IL-only PE files, with no unknowns. The sole privacy match was confined to the two documented public source links.

## Five-walk run

I ran the unchanged `e2e.mjs` with the three DLLs extracted from the ZIP, Linux .NET 8.0.33 without Razor Pages, Chromium, the launcher host stand-in and manifest-verified L22 (`36a51031`). Opening, rack 1, rack 2, page cancel followed by close, and direct window close each ended `Returned playing=False`, unlocked with zero changes. Cancel unlocked before close and displayed the cancellation notice. C, H, X and Backspace left marks and plans unchanged on the three menu walks. There were no proposals or page errors. Player logs and output contained no session URLs, tokens, lease IDs or walk IDs.

I checked the rendered cards and exits. Opening showed “Explore the Stand (Observe Only)” and “Continue to Management”. Racks showed “Walking This Rack (Observe Only)” and “Return to Management”. The first two opening-menu captures were stale. A second intro-only repeat captured the menu clearly. Both repeats exited cleanly.

No review processes remained. This narrow local review excludes native Windows execution and does not repeat the first review’s rebuild. No push or merge.

INTEGRATION DECISION: APPROVE
