# Independent review · Stand Map controls, Execute and walk pin · 31 December 2026

Reviewed commit: `e3c0ce72b337ebd97066f42e100bf56f43fa8670`. Base: `3d90e59f1efeeb2f7574eee42573b404113fbe68`.
Reviewer: Claude Opus 5.6, medium. The builder was GPT-6.3 Astra.

## Verdict

No blocking findings. Four notes.

## Notes (not blocking)

1. **A broken member name inside `groundPin` returns 500, not 400.** POST `api/unity-bridge/walk` with an unpaired surrogate escape as a member name (for example `"\ud800":1`) returns 500 "Outcome unconfirmed" and writes one server error line. No walk opens. The existing `preferences` member does the same. No page code can produce this. Bad surrogates in `label` and `rackId` return 400.
2. **Comparison stays open after an Execute whose result could not be read.** If Execute commits but its reply or the follow-up rack read is lost, pressing Re-read shows the correct woodland but leaves the comparison open and shows no execution receipt. The base also leaves the comparison open. No work is carried out twice. Pressing Execute again after a failed rack read replays the same key, closes the comparison and shows the receipt.
3. **The reported 4–5 seconds was not reproduced.** The handoff says so. The measured gains are real but small, so the owner's original delay cannot be called fixed.
4. **The refusal in `execute.mjs` is a stand-in reply, not a server 409.** I checked real 409 refusals separately on two and five racks (below).

## Requirements

| Requirement | Result |
|---|---|
| F cycle | Pass. Off, Crop, Habitat, Off in the running page. The existing typing, dialog and modifier checks pass. |
| Tab after H | Pass. Forward, reverse, double Tab, unmark and refused saves. Also passes at natural key speed, and when C or H is pressed while the other mark is saving. C then Tab still advances. |
| Comparison closes | Pass. Execute and carry out before advancing, on two and five racks. Real 409 refusals leave it open on two and five racks. |
| Execute speed | Pass. No Core file changed. The handoff figures match the raw timing log. The page state digests for base and changed builds are the same in all four cases, and so are the save digests in the three cases that saved. |
| Ground pin | Pass. See below. |
| Roadmap v1.89 | Pass. Every tip, merge and ancestry claim I checked is true in Git. The v1.88 decisions remain. UTF-8, LF. |
| Scope | Pass. Only permitted files, no styles, page markup or lesson files. Every commit has its trailer. |

## Execute reply on three or more racks

Checked on a five-rack woodland, over HTTP and in the page with Money on.

* Success returns only `replyMode` and `execution`. The page then matches the server for events, approval, year, work revision and the whole money snapshot, and shows the receipt.
* Replaying the key returns the same receipt marked as replayed. The woodland and money are unchanged.
* A wrong plan or key returns 409 with the full view and changes nothing.
* No header, another header value, or a two-rack woodland gets the ordinary full reply.
* Failed rack read after success: the page reports it, stays usable and does not carry out the work twice. The base behaves the same.
* Carry out then advance: one event and one year. If the rack read fails, the year does not advance.
* Lost reply: commands lock until Re-read, then the page shows one event.
* The execution reply no longer builds the full view, so that view cannot push a completed Execute over the size limit. The existing limit handling stays for the follow-up read. I checked this by reading the code, not by forcing an overflow.

## Ground pin

* 155 valid pins on five racks were accepted: corners, points along every edge and trees.
* Null, arrays, NaN, cut-off JSON, duplicate members (including an escaped duplicate), a repeated `groundPin`, wrong capitals, empty label and bad surrogates in text returned 400 and opened no walk.
* Load and survey inspection clear the pin. A replacement woodland published to the page clears it too. New woodland uses the same reset as Load, checked by reading.
* A pin does not block a walk after Execute. After survey inspection, the next walk carried no pin.
* The save request and reply contained no pin.

## Tests

Rerun and passing: Release build with no warnings, 63-module graph, all four parts of UnityBridge.Tests, 38 Node tests, 127 management checks, the four new page drivers, and the F, Advance Year, guided halves and 1280 walk drivers.

* The new Habitat, Execute and five-rack drivers fail against the base build, as they should. The builder's log shows the pin tests failing before the change.
* The three edited tests are not weaker. The full ordered status list is still checked in `LiveMarkingTests`, and the new capability is checked as the last member. The management guard now checks both marks. The session helper only gained an output folder setting.
* The five Extend comparison journeys stop at the same opening assertion on base and changed builds, with identical logs. The driver expects an older lesson opening. With only the opening adapted, the three journeys logged on both builds give identical results, and the other two pass on the changed build. This is an existing test fault.

## Not tested

Unity, the native desktop app, desktop autosave, Windows, the Unity reader (not written yet) and fresh timings. I checked the timing figures against the builder's raw log and did not measure again. I did not rerun the batch driver, the walk driver at 1920, the walk focus and flow drivers, or the Extend journeys. I read their logs.

APPROVED
