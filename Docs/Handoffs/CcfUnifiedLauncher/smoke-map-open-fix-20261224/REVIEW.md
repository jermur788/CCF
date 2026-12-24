# Independent Windows launcher review

Reviewed `4cf283aa16c5b1c5561b4a0ded878cd7be380e82` against `8a9a71c54f5106ed133e621b4aa2837afc771690`. The final code is `78a5d34ed59be3f417a565142e21d3b783b3d4e6`. The only later changes were the builder's report and ledger. No blocking findings.

## What I ran

- With SDK 8.0.134 I built Desktop and Tests in Release with warnings as errors, one build worker and build servers disabled. Both builds including dependencies had zero warnings and errors. All 236 Windows checks passed. The Linux skip warning appeared as expected.
- I exported the reviewed launcher to a temporary directory outside Git and replaced the retry body with `await create();`. The copy built, passed checks 1 through 227 and failed the first new check, "browser opens once the last one lets go of its folder".
- I recreated the missing empty staging directory for the settings guard. Through that guard I ran the reviewed smoke script once against the staged final build. Kill, close and return passed in 23.8 seconds total. Each saw ten descendants and zero survivors. The guard restored all 204 entries identically (review-83694988.log). I shut down the build servers.
- I checked the complete diff, commit messages, trailers and paths. All seven files are within scope. The three commits have the builder's Executed-By trailer followed by model attribution. No personal names, absolute profile paths or new player wording appeared. Git's whitespace check passed. The staged core DLL hash matches the handoff.

## Evidence I inspected

The earlier Windows report records three browser creation failures with the same error. The WPF probe calls EnsureCoreWebView2Async directly. Its lock log shows COMException 0x800700AA with an exclusive lock and success on attempt five on the same control after release. The installed 1.0.2792.45 WPF documentation confirms retry after failed initialization. Different arguments against a running browser gave 0x8007139F twice. The shutdown trace found the lock still held in four of six samples for 57 to 223 ms after HasExited, with process termination taking 81 to 932 ms across all six.

The forced test isolates a real cause. The earlier natural failures did not record the lock directly. Likewise, the stale element reproduced eight times in ten, four of five early walk requests came from about:blank and were ignored, and one accepted walk preceded map opening by 501 ms. These support the handoff's stated inferences about earlier runs. The opening summary sounds more certain than the evidence warrants. The cause sections distinguish the historical uncertainty correctly.

I checked the builder's build and test logs (227 base, 236 final), five base and five final smoke runs, and final times and memory figures against the tables. The three final negative runs exited 1 with the expected server, lock and missing runtime messages in 7.7, 19.8 and 8.5 seconds. The forced run showed base failure at 3.370 seconds, fixed opening at 8.009 seconds, persistent failure at 12.394 seconds, successful reopening after release in 1.647 seconds and exit 0 during backoff. I inspected those logs without repeating those runs.

## Correctness and limits

Only the measured COM error retries. WPF awaits resume on the dispatcher. Cancellation interrupts backoff and prevents another attempt. Repeated Cancel and TrySetCanceled are safe here. The server refusal path precedes browser creation, and the server watcher removes the view before reporting a later failure. The old view cannot replace that message. Reopen builds a fresh view. The preference bootstrap, Auto-switch to Fell storage, F11 and fullscreen logic are unchanged.

The browser host starts hidden and appears after successful navigation. The smoke check requires a visible child and a matching map target, and refreshes the automation root to read failures. A sent message alone cannot pass. It requires two live walk processes, fresh exact arguments for both walk kinds, a hidden launcher, the server and browser, and the original target on return. WaitForExit(0) checks termination of every captured handle. This covers observed descendants, with no census of processes born after the last snapshot. It checks launcher navigation and a stand-in walk, without validating the rendered map content or Unity.

## Nonblocking notes

- **Timing.** Run the persistent busy test with a 250 ms budget and timestamp each call. The third attempt can start around 300 ms because the limit is checked on failure before the delay. Ten seconds is approximate and cannot interrupt a pending native call. OpenAsync retains separate 90 second waits for the first task and then page load. Retries consume the first budget.
- **Late faults during teardown.** To exercise the existing race, delay creation, remove the view so loaded.Task cancels first, then fault the pending creation. OpenAsync can already have returned and leave a late NavigateAsync fault unobserved. The same applies after its first timeout. Cancellation of the retry delay itself produces a canceled task. I found no new path to a false success or lost live error. This is a source-level observation, not a reproduced crash.

I did not induce a native call stuck in progress, repeated disposal, the natural race or memory pressure. I did not exercise F11 or setting persistence in the real window, Linux, Unity or packaging.

INTEGRATION DECISION: APPROVED
