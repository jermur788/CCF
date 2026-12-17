# Independent review of the B09 Windows package

Private owner playtest, 2026-12-17 · G2/G3 · `stage/ccf-unified-windows-b09-20261217` at `65752e688a59e5f2b76c1c8ba9ef9f094587ad9e` · context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`.

`CCF-Simulator-20261217-B09-Windows-x64.zip` SHA-256 `8e2b7b56a4f9f95a29240258501c2565654cd3566963baad71d7f4a7a4e077a8`.

## Blocking verification defects

The ZIP passed independent checks. Two builder checks accepted bad inputs. Replace or correct those checks and record the negative controls against this ZIP. No product change is indicated.

1. **Unexpected exit accepted.** I called the original `e2e.mjs:142–151` recovery function with a matching walk number, `UnexpectedExit playing=False`, normal return text, unlocked server and empty changes. It returned normally. Require `Returned playing=False` on every exit.
2. **32-bit requirement missed.** I set the CLR `32BITREQUIRED` bit in memory on the server's `Microsoft.VisualBasic.dll` (0x09 → 0x0B). `contents.py:21–24` still returned `anycpu` based on CLR header presence alone. Read the flags and require IL-only without a 32-bit requirement.

My independent checks rejected both cases.

## Package and runtime evidence

- Confirmed detached HEAD. Only the handoff differs from `e563786a1e17c20f31dd64645d8fe101db927d1f`. Rebuilt with SDK 8.0.133, win-x64 8.0.33, English resources and the supplied Razor exclusion. Restoring the Git archive's missing `SourceRevisionId` resolved four binary differences. All 500 files matched, including pinned P0. All 157 UnityPlayer files matched B09 (ZIP SHA-256 `26deb8e02cd9be95cb0eb375da603ca092418adbbac7f7c79b1b3321229ade7e`). Verified both Windows and L22 manifests at `36a51031`.
- 553 entries, 255 x64 PE32+ and 155 IL-only PE32 files. No symlinks, duplicate names, prohibited binaries, symbols, developer backups, saves, preferences or test debris. Present were the GUI launcher, x64 WebView2 loader, server executable, self-contained runtime, README and both sets of notices. Windows needs WebView2 Runtime.
- Scanned names and contents in UTF-8 and both UTF-16 byte orders. No private emails, Unity IDs or local paths found. The only owner match was the public account in two source links in `SitkaP1.Core.dll`. Third-party notices and upstream runtime files contain public credits and contacts.
- Ran packaged DLLs on isolated Linux .NET 8.0.33 without Razor Pages. The empty Kestrel builder uses one handler for embedded resources and JSON. No MVC or Razor registration or application manifest dependency. Exclusion is safe for these routes.
- Drove Management in Chromium via a WebView2 stand-in using `RackWalk.Parse`, `AddArguments`, `Children.WalkAsync` and L22 at 1280×720. Verified observe-only arguments and rendered labels. Begin on index 0 showed “Explore the Stand (Observe Only)” and “Continue to Management”. Racks 1 and 2 showed “Walking This Rack (Observe Only)” and “Return to Management”. C, H, X and Backspace left crop, habitat and plan state unchanged after each key and on return. No proposals.
- The three menu exits, page cancel followed by close, and direct window close all exited 0 and unlocked. Cancel released the lock while the Player was open. No session URL, token, lease or walk ID appeared in Player logs or output. One extra capture attempt stopped before cancellation on a stale frame and its cleanup terminated that child. The complete rerun captured fresh frames for all five cases. No review processes remained.

## Nonblocking notes and limits

- At source, `node --test tests/walk-rack/walk.test.mjs` passed one and failed one. Line 11 expects the old no-marks suffix removed in `9a20d504`. The remaining summary assertions passed separately. The actual return text matches Management.
- During intro, Management says Return instead of Continue. With a plan approved, the warning and “Walk without marking” imply cancellation enables marking. The draft-change heading and summary require nonempty changes. These are copy issues in `walk.js` and `multi.html`. The sole walk sender always sets observe-only and the Player explains the restriction.
- Native Windows startup, WPF, WebView2, preference bootstrap, fullscreen, language fallback and Windows Player execution remain unverified. Local review only. No push, merge or dashboard publication.

INTEGRATION DECISION: NEEDS CHANGES
