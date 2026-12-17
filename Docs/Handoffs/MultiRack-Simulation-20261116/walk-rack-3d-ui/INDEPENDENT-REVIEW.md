# Independent review: Walk This Rack in 3D

Reviewed `4e9f838d7fa9c87baae062227ccb6517e4b80547` on `feat/multi-2d-walk-rack-3d-ui-20261217` (code commit `bead48f4f60b6638bf3cb59a8e47d339eb16048f`, the later commit adds only the build handoff). Base `63341ccb0808cdedd84572d19cfaf5c08cbaf367`. Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

The work meets the brief. There are no blocking findings and five notes.

## What was run

Everything ran on the reviewed commit, using the real server and the real page in Chromium, a stub in place of `window.chrome.webview`, and a separate simulated Unity client speaking HTTP. The scripts were written for this review. Logs, scripts and screenshots are under `MultiRack-WalkRack3dUi-20261217/review` in verification storage.

| Check | Result |
|---|---|
| Release build of the UI | 0 warnings, 0 errors, SDK 8.0.133 |
| Module graph | PASS, 48 modules, 1 module script |
| `UnityBridge.Tests` | 646 checks pass |
| Malformed `walk` and `walk/cancel` bodies (18), wrong origin, content type, token and method | All refused with the expected 4xx replies, and the server stayed up |
| Net changes against the real woodland: 25 random walks, 318 accepted edits | Every `changes` list equalled the difference between the snapshots before and after |
| Lock against cancel and unlock against cancel, 150 races | Always one clear winner. An unlock that won stayed `returned` |
| Browser scenarios, mostly at 1280x720, with the round trip and layout also at 1920x1080 | 181 checks pass. Two others failed because of timing in the review scripts, and both passed in corrected reruns |
| Deliberate breakages: 11 server, 9 page | 19 caught, 1 missed (note 4). The unbroken control passed |
| Whitespace, permitted files, names and host paths, "corridor" wording, reference DLL hash | Clean |

Two more script mistakes were fixed and rerun: the first layout run did not click through the introduction after a reload, and the first body check reused a connection the server closes after its 413 reply.

The browser scenarios covered:

- **Round trip.** Three fast clicks produced one registration and one message. One Crop Tree, one Habitat Tree and one Pending Fell came back as "3 marks added". Nothing was approved or felled, the year did not change and the page did not send the marks again. The result was announced and focus returned to the button.
- **Keyboard.** Repeated Esc, F10, held Enter, Tab, page shortcuts and clicks outside the dialog neither cancelled the walk nor reached the page.
- **Failures.** Lost, hung and failed requests for start, status, cancel and refresh, and an unreachable server. The player always regained control.
- **Races.** Reload while opening and while walking, late Unity after a cancel, expiry after 60 seconds with marks, and starting while an edit was still in flight.
- **Woodland changes.** An edit, a load, a new woodland and a survey opened elsewhere while a walk was opening. Save, load, approve and advance were refused while locked. Saved marks survived a load.
- **Other states.** Approved plan, standalone browser, a desktop host that throws, refusals under History and Saves, five racks, and a lock held before the first visit.
- **Layout.** No overlap at either size during tutorial steps 1 to 4, with the inspector collapsed, with money on, and after a return.

## Findings

No blocking findings.

1. **Note. A lost start reply leaves a walk that was never sent to the desktop app.** `src/Ui/multi/walk.js:226-239`. Let the server process `POST walk`, but hold its reply for more than 5 seconds. The page recovers the registration and shows "Opening Rack 1 in 3D…", but it never posts the host message. After 20 seconds it says "You can wait or cancel and try again", although waiting cannot help. Cancel works, so the player is not stuck.
2. **Note. Going back after a failed cancel stops the page watching the walk.** `src/Ui/multi/walk.js:94-99, 243-244`. Make `walk/cancel` fail, choose "Unlock & Cancel Walk", then "Back to management". Have Unity add one mark and unlock. No banner appears and the map stays old. The next edit is refused as out of date, which refreshes the page, and the edit after that works. The 3D mark is kept.
3. **Note. A walk ended by another window does not say why.** `src/Ui/multi/walk.js:9-12`. While a walk is opening, change or load the woodland from a second window. The banner reads "3D walk cancelled — no new marks staged", as if the player had cancelled.
4. **Note. One server rule has no automated test.** `src/Ui/MultiApi.Walk.cs:38-44`. Removing the line that cancels an opening walk when the woodland changes still passes all 646 bridge checks. The rule itself works: this review confirmed it for an edit, a load, a new woodland and a survey.
5. **Note. The handoff does not state that rule for the other lanes.** The contract should say that any woodland or plan change before the lock turns `opening` into `cancelled`. The order it already gives Unity, checking again after the lock, handles this safely.

## Verified contract

Routes are relative to `http://127.0.0.1:<port>/s/<token>/api/unity-bridge/`. Every POST needs the exact listener `Origin` and `Content-Type: application/json`.

- **Host message.** One object, `{ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex }`, with no other fields. `bridgeUrl` is the absolute address above with its trailing slash. `rackIndex` is zero-based and matched the snapshot's rack for all five racks tested.
- **`POST walk`** with `{rackIndex, fence}` registers a walk and does not lock. It returns the walk record as `opening`. It gives 409 for an out-of-date fence, an unknown rack, an edit in progress, a held lock or another open walk, and 400 for a malformed body.
- **`GET walk`** returns `{"state":"idle"}` or `{walkId, state, rackIndex, bufferM: 25, changes}`. States are `opening`, `walking`, `returned`, `cancelled` and `expired`. `changes` is empty while the walk is open, then lists net differences as `{treeId, before, after}`. It never contains the lease ID.
- **`POST walk/cancel`** with `{walkId}` releases any lease and returns the record. Unity's old lease is then refused with 409. It does not change a walk that has already ended, and another ID gives 409.
- **A change before the lock** to the woodland or plan turns `opening` into `cancelled`.
- **`lock`, `unlock`, `status`, `proposals` and `rack-snapshot`** keep their previous requests, replies and 60-second lease. A lock without a registered walk still works and reads as `walking` with `rackIndex: null`. A lock that arrives after a cancel also succeeds this way, so Unity must read `walk` again after locking, as the handoff says.
- Finished walks are not replayed on reload, and nothing about a walk is saved.

## Not tested

- The launcher's message handler, the Unity client, real WebView2, Windows and packaging. These belong to other lanes or need other machines.
- A real screen reader. Only the announced text was checked.
- Core.Tests, Phase1.Save.Tests, selftest, the full 2D gate and Unity, as instructed. The long JavaScript and Stage 1 suites were not repeated.

INTEGRATION DECISION: APPROVE
