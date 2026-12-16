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
| **B1, blocking.** `smoke.ps1` looked for the close dialog directly under the desktop, where UI Automation does not list owned windows. It would time out and never reach the crash test. | Finds the dialog by its Win32 class and title, then checks its process. The crash run now comes first, so a dialog problem cannot hide it. |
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
- **Not verified:** everything that needs Windows, including the corrected smoke script, which has never been run or even parsed by PowerShell.

## Status

IMPLEMENTED on the feature branch. Repair re-check pending. Not integrated, not verified on Windows, not accepted. The Linux-only server guard and the missing Unity bridge remain open, as described in the implementation handoff.
