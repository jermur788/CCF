# CCF Windows launcher: first review and repair · 16 December 2026

## Review verdict

**NEEDS CHANGES** on exact head `8e66c292adbca9afa04eb99baf9979b06071843a`, base `927a5863589d37faa4ec0e7bf9e98c03d1811f65`.

- Builder: GPT-6.3 Astra, high effort, requested route. Reviewer: Claude Opus 5.5, high effort, requested route, in a fresh read-only thread. The tools did not report the executed models, so those stay UNKNOWN.
- The reviewer ran the tests (66/66), the packaging and several deliberate breakages on Linux, and only read the Windows code. Nothing ran on Windows.
- The reviewer found no blocking defect in the application. The one blocker was in the Windows smoke script.

## Findings and repairs

The coordinating Claude Opus 5.5 thread made these repairs. It neither built nor reviewed `8e66c292`, but it is now the author of this delta, so the delta needs its own independent check.

| Finding | Repair |
|---|---|
| **B1, blocking.** `smoke.ps1` looked for the close dialog directly under the desktop, where UI Automation does not list owned windows. It would time out and never reach the crash test. | **First repair incomplete, see the second review.** Finds the dialog by its Win32 class and title, then checks its process. The crash run now comes first, so a dialog problem cannot hide it. |
| **N1.** After one server stop, the launcher ignored Ctrl+C and later servers inherited that, so they were killed after four seconds. | The setting is undone before each server start. The window title says it is closing. |
| **N2.** SmartScreen stayed on for the map view, whose address holds the private session code. | Turned off for that view, which can only load the one local page. |
| **N3.** A page reload would restore older settings over newer ones. | Reloads are cancelled. |
| **N4.** Tests missed a loosened page check and a missing polite stop, and did not name the failed check. | Four page refusals and a polite-stop check added. A failed check now prints its name. |
| **N5.** The handoff wrongly said the tutorial dock choice survives restarts. | Sentence corrected and unused key removed. |

Not adopted from N1: staying attached to the server's console until it exits. The signal is already sent before the launcher detaches, and waiting there would block the window. The Windows checklist covers the behaviour.

## Evidence for the repair

- `./test.sh`: **71/71 passed**, real Linux server included.
- Loosening the page check to a plain prefix now fails at the first new page refusal. Removing the stop request now fails at "real server stops politely when asked".
- `./package.sh`: win-x64 Release publish with warnings as errors succeeded. ZIP integrity and file-type checks passed. New ZIP SHA-256 `632ef9cf829b0975ca8007787bcf77c7287200e734c47b054f9d271587d82ff4`.
- **Not verified:** everything that needs Windows, including the corrected smoke script, which has never been run.

## Second review and repair

A Gemini 4 Neon re-check stopped on its usage quota without a verdict. A fresh Claude Opus 5.5 thread, sharing a model with the repair author, then returned **NEEDS CHANGES** on `398e0497fbed655eee8896838ea1552d939deb06`. It confirmed N1 to N3 by reading, N4 by running and N5 as corrected. It found no defect in the application code.

| Finding | Repair |
|---|---|
| **Blocking.** B1 was half fixed. The script found the dialog, but UI Automation called from PowerShell 5.1 is unlikely to load the support needed to press a Win32 button, so `close` would still fail. | UI Automation is no longer used for this dialog. The script checks the window's process ID, then posts the Yes command to it. |
| **Low.** Windows blocks `.ps1` files by default, so the documented command would be refused. | The command now allows that single run. |
| **Nit.** Stale implementation commit. | Corrected. |

After this repair the script was parsed and its Win32 declarations compiled in PowerShell 7 on Linux. That is not Windows PowerShell 5.1, and the script has still never run. The launcher source and the package are unchanged by this second repair.

## Final review

**APPROVED** for the feature branch at exact head `b33efbe4f77f061e43e4e5125160a16d2d238cd6`, by a fresh Claude Opus 5.5 thread that shares a model with the repair author. It took the application review at `398e0497` as given, read the whole smoke script against the launcher source, and ran the close-dialog block against stand-in functions in PowerShell 7 on Linux. No blocking findings. This is source approval only. Nothing has run on Windows.

Three nits. Two document errors are corrected in the commit that adds this section. The third is left as it is, so the approved script stays unchanged: if antivirus briefly holds the temporary `CCF.exe`, the script's final clean-up can show an error and leave a temporary folder. If both PASS lines were printed first, the result still stands.

## Status

IMPLEMENTED and REVIEWED (APPROVED) on the feature branch. Not integrated, not verified on Windows, not accepted. The Linux-only server guard and the missing Unity bridge remain open, as described in the implementation handoff.
