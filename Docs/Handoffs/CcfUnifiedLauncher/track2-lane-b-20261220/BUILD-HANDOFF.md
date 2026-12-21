# Track 2 Lane B — Unified Launcher walk flags and return

Implemented on the task branch and ready for independent review. Integrated Windows play remains unverified.

- Role — sole launcher builder
- Branch — `feat/track2-lane-b-launcher-interactive-walk-20261220`
- Staging base — `e563786a1e17c20f31dd64645d8fe101db927d1f`
- Project context — `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`
- Read-only specification and decisions — `074ee59f70b71f2c74ba09d54309762ad56c6a00`
- Final implementation HEAD and ledger target — `e9ef7f0d13d1c24a24efc525ce85df3bb8eec053`
- Final builder HEAD — the documentation-only commit adding this file. Resolve its full SHA with `git log -1 --diff-filter=A --format=%H -- Docs/Handoffs/CcfUnifiedLauncher/track2-lane-b-20261220/BUILD-HANDOFF.md`. A commit cannot contain its own SHA.

## Changed files

Under `Tools/CcfUnifiedLauncher/`, `Core/RackWalk.cs` restricts marking to explicit rack requests, `Desktop/Home.xaml.cs` explains where confirmed marks remain after an unexpected exit, and `README.txt` describes the flags. `Tests/WalkChecks.cs` covers the protocol and player lifecycle. `smoke.ps1` adds rack and intro requests with boolean false alongside both legacy shutdown cases. This directory adds `BUILD-HANDOFF.md` and `routing-ledger.jsonl`. No changes to the page, server, simulation, saves, Unity assets, packages or project settings.

## Launch contract

For a valid same-page `ccf-walk-rack-3d` request, U is the exact session bridge URL and I is the validated nonnegative rack index. Each space separates arguments in order.

| walkKind | observeOnly | Complete arguments |
|---|---|---|
| `"intro"` | Any value or absent | `--ccf-bridge-url=U --ccf-bridge-rack=I --observe-only --ccf-walk-kind=intro` |
| `"rack"` | JSON `false` | `--ccf-bridge-url=U --ccf-bridge-rack=I --ccf-walk-kind=rack` |
| `"rack"` | `true`, absent or non-boolean | `--ccf-bridge-url=U --ccf-bridge-rack=I --observe-only --ccf-walk-kind=rack` |
| Absent | Absent (legacy three fields) | `--ccf-bridge-url=U --ccf-bridge-rack=I --observe-only` |
| Absent | Any value including `false` | `--ccf-bridge-url=U --ccf-bridge-rack=I --observe-only` |
| Any other raw value, including escaped spellings | Any | `PageMessage.Ignore`, no launch |

Unknown or repeated fields in a walk request still reject the message. The launcher constructs arguments from the session, parsed index and constants. Unity can still enforce an observe-only server snapshot.

## Scope decisions and compatibility

The builder packet supersedes Spec 04 Lane B's restriction on `RackWalk.cs` and Spec 02 §2 M-5's assumption that the existing parser sufficed. The base allowed any literal false to enable marking and silently dropped unrecognised kinds. The new rules enforce Decision 1 even if the opening request asks to mark. The field set and flag names are unchanged. Base `Tests/WalkChecks.cs:103-124` expected marking for intro or missing kind with false and allowed invalid kinds. Those expectations now enforce the stricter contract. Decision 2 withdraws work item 3. No trust-table edits, checksum changes or rebase in this lane.

Before editing, `git grep -n 'ccf-walk-rack-3d' e563786a -- Tools/MultiRackSitkaP1Lab/src/Ui` found only `multi/walk.js:246`. Both buttons pass rack at 259–260 and the opener passes intro at 283. The sender includes the kind and always sends true on this base. No four-field false sender depends on the old behaviour. Interactive play needs the page change from Lane D and the integrated server and player.

## Return and refresh evidence

Line numbers below refer to the staging base. Launcher paths are relative to `Tools/CcfUnifiedLauncher/`. Page paths are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

- `Desktop/ManagementView.cs:100-108` dispatches accepted walks. `Desktop/Home.xaml.cs:158-166,78-88` binds the current Management view, captures window mode and registers the return callback. `Core/Children.cs:49-61` clears tracking, invokes the callback once for a started player and releases the registration even on failure.
- `Desktop/Home.xaml.cs:104-124` restores the window, brings the active popup forward and queues focus for the same visible WebView. After a notice, lines 99–101 and 234–239 restore content focus. No new launcher message.
- `Core/Children.cs:29-33,149-173` retains Busy refusal and timed shutdown. `Core/WalkRegistration.cs:24-38,43-64` only attempts an origin-bearing `walk/cancel` for the same active ID, protecting the running walk on duplicate requests. A returned walk needs no cancel.
- `walk.js:68,151-171` polls until a terminal state, including returned or cancelled. For a matching ID, `finish` at 109–132 waits for idle, calls `reread(true)` at 122 and shows the receipt or a refresh warning. `commands.js:1314-1323,1366-1391` starts the Management reread. This is source inspection only.

### Citation corrections against the base

| Audit or spec citation | Staging base |
|---|---|
| RackWalk.cs 30, 39–41, 49–54 and 62 | 29, 38–40, 42–47 and 54–55 respectively |
| RackWalk.cs 56–58, 70–77, 79–85 | 49–52, 63–70, 72–78 respectively. New implementation uses 49–66 and 77–83 |
| Home.xaml.cs 93–103, 98, 106–126, 264–291 | 91–102, 96, 104–124, 250–275 respectively |
| WalkChecks.cs 101–135, 117–118 | Argument cases at 102–124, five-field false at 107 and 116–117 |
| walk.js 253, 112–135, 162–179 | 246, 109–132, 155–172 respectively |

The cited Children.cs 16, 29–33 and 49–61, WalkRegistration.cs 43–64, Tests/Program.cs 148 and smoke.ps1 143–148 still cover the same base behaviour. The smoke argument comparison is at 149.

## Linux evidence

.NET SDK 8.0.134. Copied the existing ignored reference for testing and checked the DLL SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No regeneration or tracked reference changes.

Commands from `Tools/CcfUnifiedLauncher/` and their result lines follow.

```text
dotnet build Core/Launcher.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)
dotnet build Desktop/Desktop.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)
dotnet build Tests/Tests.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)
DOTNET=$(command -v dotnet) ./test.sh
    0 Warning(s)
    0 Error(s)
242 checks passed
```

Baseline supplied with the packet was 200. All 242 passed on Linux with zero skipped. A stand-in player received the ordered arguments. The interactive rack tests checked one callback and cleared tracking on clean return and kill, no cancellation after unlock and exactly one matching cancellation on unexpected exit. Busy refusal, timed kill and zero owned children passed. The process scan distinguished an unrelated pre-existing map server, left running.

The base-to-HEAD diff passed whitespace, write-fence and privacy checks. `git grep -n "github[.]com/" -- Tools/CcfUnifiedLauncher` returned no matches. Initial worktree clean.

## Remaining checks

Windows WPF and WebView2 focus, PowerShell smoke, Unity, real marking and integrated refresh have no runtime evidence here. No Windows packaging, browser/WebGL, lab Core/Save suites or broader gates ran. Dashboard synchronization remains with coordination outside this write fence.

On an integrated Windows build, run `powershell -ExecutionPolicy Bypass -File Tools/CcfUnifiedLauncher/smoke.ps1 -Folder <unpacked-folder>` for the stand-in cases. With the real player, begin Scenario 1 and confirm observation only. Enter an eligible rack, confirm a mark and return. Check keyboard focus, restored window mode and the refreshed draft Work Plan. Repeat after an unexpected player exit and check the notice and retained confirmed mark.
