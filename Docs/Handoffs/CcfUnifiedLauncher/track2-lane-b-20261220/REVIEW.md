# Independent review: Track 2 Lane B, Unified Launcher walk flags and return

- Role: independent reviewer. I did not write this code.
- Commit reviewed: `105cf19949981fb55ae9e1aa9a3fb61f45f41090`
- Base: `e563786a1e17c20f31dd64645d8fe101db927d1f`
- Specs and owner decisions read at: `074ee59f70b71f2c74ba09d54309762ad56c6a00`
- Review date: 2026-12-21

No blocking findings. Five notes, none of which needs a change before integration.

## Requirements

| Requirement | Result |
|---|---|
| Begin Scenario 1 (`intro`) is always observe-only | Met, even when the message asks to mark |
| Walk This Rack (`rack`) with `observeOnly:false` omits `--observe-only` and passes `--ccf-walk-kind=rack` | Met |
| Explicit `observeOnly:true` is honoured | Met |
| Older three-field messages still work | Met: observe-only, no kind flag |
| Invalid kinds, unknown fields and repeated fields fail closed | Met: message ignored, no launch |
| Cancel, crash recovery and clean exit still work, with no processes left | Met on Linux |
| Return refreshes Management | Met through the page's existing poll, as Spec 02 §3.6 says |
| Return restores focus | Code read only. Not run on Windows |

Page text cannot reach the command line. The arguments are built from the session address, a parsed whole number and fixed constants (`Tools/CcfUnifiedLauncher/Core/RackWalk.cs:49-66`, `77-83`).

The coordinator's interpretations hold. The packet's rule that the opening walk is always observe-only could not be met without editing `RackWalk.cs`, because the base let `intro` with `observeOnly:false` mark. The `RackWalk.cs` edit is minimal and inside the packet's fence. Spec 02 §3.6 says no new refresh mechanism is needed, and Owner Decision 2 withdraws the account-link item.

## Findings

### BLOCKING

None.

### NOTE

**N1. The crash message mentions marks after walks that could not make any.** `Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs:96`

The text matches Spec 04 Lane B work item 1 word for word, and it is not false. After an observe-only crash, though, it talks about marks when none were possible. That covers every walk until the Lane D page change lands, because the page still always sends `observeOnly:true`. If the Work Plan is already approved, "draft Work Plan" is also the wrong name for it.
Reproduce: start any observe-only walk, end `CCF.exe` in Task Manager, and read the message. I found this by reading; the launcher window was not run.
Suggestion: show the marks sentence only for walks launched with marking.

**N2. A rejected kind leaves the page waiting.** `Tools/CcfUnifiedLauncher/Core/RackWalk.cs:64`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/walk.js:243-246`

The page registers the walk before it messages the launcher. If the launcher ignores the message, the dialog stays on "Opening…" until the player cancels. No page code sends an invalid kind, other ignored messages already behaved this way, and the player can always cancel. The packet asks for rejection.
Reproduce: register a walk, then post the message with `walkKind:"other"`. By reading only.

**N3. The new crash text has no automated check.** `Tools/CcfUnifiedLauncher/Desktop/Home.xaml.cs:96`

The Linux tests do not build the desktop window. `smoke.ps1` in `kill` mode ends the launcher, not the player, so the message never appears there. I compared the text with the spec by eye.
Reproduce: change the string and run `test.sh`. The tests project references only `Core`, so nothing can fail.

**N4. The README gives developer flags to players.** `Tools/CcfUnifiedLauncher/README.txt:17-22`

The paragraph is accurate. Command-line flags and `walkKind` values are of little use in the file that ships with the game, and would fit better in developer notes.
Reproduce: read the file.

**N5. An older page test is out of date. This was there before the change and is outside this lane's fence.** `Tools/MultiRackSitkaP1Lab/tests/walk-rack/drive-walk.mjs:59`

It expects the three-field message, but the page on the base already sends five fields (`walk.js:246`). Lane D should update it.
Reproduce: compare the two lines. I did not run the browser test.

## Builds and tests

.NET SDK 8.0.134. The ignored reference DLL has SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. From `Tools/CcfUnifiedLauncher/`:

| Command | Result |
|---|---|
| `dotnet build Core/Launcher.csproj -c Release` | 0 warnings, 0 errors |
| `dotnet build Desktop/Desktop.csproj -c Release` | 0 warnings, 0 errors |
| `dotnet build Tests/Tests.csproj -c Release` | 0 warnings, 0 errors |
| `DOTNET=$(command -v dotnet) ./test.sh` | exit 0, `242 checks passed`, none failed or skipped |

The base count of 200 was supplied by the coordinator. I did not rerun the base.

## Do the tests fail when the rules are broken?

Yes. I made 17 single changes, each in its own disposable copy, and ran the launcher tests on each. All 17 failed, at a check for the broken rule or an earlier check of the same behaviour. An unchanged copy passed all 242.

| Change | First failing check |
|---|---|
| `intro` honours false | marking request for intro |
| Missing kind with false allows marking | false without an explicit rack walk stays observe-only |
| Invalid kind dropped instead of rejected | discard invalid walk 68 |
| Any value except true allows marking | rack with malformed observeOnly: null |
| Missing `observeOnly` allows marking | missing observeOnly for rack |
| `rack` never marks | marking request for rack |
| `rack` ignores explicit true | explicit observe-only for rack |
| Escaped spellings of a kind accepted | discard invalid walk 98 |
| Unknown fields accepted | discard invalid walk 44 |
| Repeated fields accepted | discard invalid walk 45 |
| Raw kind text put on the command line | discard invalid walk 68 |
| `rack` kind flag omitted | explicit observe-only for rack |
| Return callback removed | intro walk returns once and clears player tracking |
| Return callback made twice | intro walk returns once and clears player tracking |
| No release after exit | missing player cancels opening registration |
| Player tracking not cleared | failed process start releases its own walk |
| Duplicate request releases the running walk | duplicate message protects the running walk |

Reproduce: copy `Tools/CcfUnifiedLauncher` elsewhere, make one change in `Core/RackWalk.cs` or `Core/Children.cs`, build `Tests`, and run `Tests.dll` with the lab's Release UI folder and `fixtures/derived` as arguments.

## Extra probes

All were kept outside the repository.

1. **Random messages.** 400,000 messages mixed valid, malformed, repeated, escaped and unknown fields with wrong page addresses. The expected result came from how each message was assembled. 153,553 launched, 31,446 of them with marking. There were 0 disagreements on launch, marking or the exact argument list.
2. **Real map server.** A stand-in player used the real lock, snapshot, proposal and unlock routes, launched through the launcher's own code.

   | Walk | Launcher result | State the page reads next | Draft orders |
   |---|---|---|---|
   | `intro`, false, normal return | Returned | returned | 0 to 0 |
   | `rack`, true, crash | UnexpectedExit | cancelled | 0 to 0 |
   | `rack`, false, normal return | Returned | returned, 1 change | 0 to 1 |
   | `rack`, false, crash after a confirmed mark | UnexpectedExit | cancelled, 1 change | 1 to 2 |
   | `rack`, false, page cancel, then player killed | UnexpectedExit | cancelled, 1 change | 2 to 3 |

   In every case map edits were refused during the walk and worked again straight afterwards, the callback ran once, and no process was left. The crash row confirms that the new message is true: a confirmed mark stays in the draft Work Plan.
3. **Page poll.** The unmodified `walk.js` ran in Node with stubbed page parts. After returned, cancelled and expired it reread the woodland once, closed the dialog, moved focus to the walk button, listed the change and dropped the old undo entry for that tree.

## Read-only checks

- **Launcher return path.** `Core/Children.cs:52-61` clears tracking, calls back once and always attempts release. `Desktop/Home.xaml.cs:104-124` restores the window and queues focus for the same map view. Neither path changed in this work.
- **Unity flag names.** Unity commit `2e156ee5` reads the same flag names (`Bridge/RackSession.cs:13-14`, `WalkTheStand.cs:9-14`).
- **`smoke.ps1`.** The four cases build messages with the right fields and a real boolean false, and expect arguments in the order the launcher adds them. I found no fault by reading.
- **`BUILD-HANDOFF.md` and ledger.** The argument table, the source citations I checked, test counts and stated limits agree with the code. The handoff's remark about an unrelated map server cannot be checked now.
- **Fence.** All seven changed files are inside the allowed folders.
- **Whitespace and privacy.** `git diff --check` is clean. No personal names, account names or host paths were found in the diff or commit messages.

## Not verified

- Windows at runtime: keyboard focus, bringing the window forward, full-screen restore, the crash message on screen, and WebView2.
- `smoke.ps1`. No PowerShell was available, so it was not even syntax-checked.
- The real Unity player and real marking in 3D.
- The complete live path. It also needs the Lane A server, Lane C player and Lane D page. Until Lane D lands, the page requests observe-only for every walk.
- Browser and WebGL tests, lab Core and Save suites, and Windows packaging. These were outside this review.

INTEGRATION DECISION: APPROVE
