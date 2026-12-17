# Opening title, Scenario 1 briefing and observe-only walks: build handoff

- Date: 2026-12-17
- Branch: `feat/multi-2d-intro-title-observe-flow-20261217`
- Base: `f2af1bbd35e5f8df67735ce09fc8e984abb7e65a` (`integration/2d-sim`)
- Code commit (checked as below, unless a line says otherwise): `1b904706b595d1fcf3bc1788e6b7431d1941ca28` (repair round 1; the reviewed code was `37cf9035d9b0f7ec7f3b36d9c2d05e55bbca11d1`)
- State: committed locally. Not pushed, merged or tagged.

**The opening walk does not work end to end yet.** The launcher must be updated first; see "The message to the desktop app".

## What changed

**Title screen**
- The title steps down to the right: The / Continuous / Cover / Forester. The heading text is still "The Continuous Cover Forester".
- A label and a loading bar sit directly under FORESTER. The bar follows real loading: each painting, the fonts and the page's first read of the server. It ends on "Ready", also when one of them fails.
- Continue works at any time. With reduced motion the bar does not animate.

**Opening order**
- Title, page 1 ("1 of 2"), page 2 ("2 of 2"), Starting Menu.
- The old third page, "The Scenario 1 woodland", is now the Scenario 1 briefing. It opens from the Scenario 1 button when that button says Start or Replay.
- The briefing has **Begin Scenario 1** and **Back**. Back or Escape returns to the menu, with focus on the Scenario 1 button and nothing changed.
- Continue goes straight back to the lesson. New Woodland and Load never show the briefing.

**Opening walk**
- In the desktop app, Begin creates or opens the Scenario 1 woodland and then opens a walk of Rack 1.
- If the walk returns, is cancelled, expires or fails, the player lands in Step 1.
- In a plain browser there is no walk and no message about one; Step 1 simply starts.
- If the player keeps their unsaved woodland, or the new one cannot be created and they stop there, the walk is dropped and cannot appear later.

**Walk This Rack in 3D**
- It sends the two new fields below.
- A walk with no marks now says only "Returned from 3D walk". Marks that do come back are still listed.

**Also fixed:** a Replay begun before the page's first server read was lost. It now completes.

## Repair round 1: closing the discard question early (review finding B1)

- **Problem:** with unsaved work, the player agreed to discard it and then closed the dialog before the server answered. The new woodland still opened, but Step 1 and the opening walk were lost. On Replay the old completed stages also stayed.
- **Cause:** closing the dialog always dropped the waiting start. It could not tell an unanswered question from a create already sent.
- **Fix:** once the create has been sent, the start waits for the answer. A new woodland brings Step 1 and, in the desktop app, one walk. If the create fails and the dialog is closed, the start ends at that moment, so nothing opened later can set it off. Cancelling before sending, or closing after a failure, still drops it.
- Pressing Begin again while the first create is on its way does nothing extra.
- Changed: `tutorial/runner.js`, `main.js` (the dialog's two send buttons) and the driver.

## Files

`intro/intro.js`, `intro/intro.css`, `main.js`, `walk.js` and `tutorial/runner.js` under `Tools/MultiRackSitkaP1Lab/src/Ui/multi`, plus the new driver `Tools/MultiRackSitkaP1Lab/tests/intro-scen1-order/drive-intro-scen1-order.mjs`.

## The message to the desktop app

```js
{ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex, observeOnly: true, walkKind: 'intro' | 'rack' }
```

| Field | Meaning |
|---|---|
| `type` | Always `ccf-walk-rack-3d`. |
| `bridgeUrl` | The game's own bridge address, ending in `api/unity-bridge/`. Unchanged. |
| `rackIndex` | Rack to walk, counted from 0. Always 0 for `intro`. |
| `observeOnly` | Always `true`. The player looks round and marks nothing in 3D. |
| `walkKind` | `intro` is Scenario 1's opening walk. `rack` is the Walk This Rack in 3D button. |

The page registers the walk with the server first, using only the rack and fence as before. The two new fields go only in this message.

**Launcher (blocker).** On `origin/feat/ccf-unified-launcher-tier3-hook-20261217`, `Core/RackWalk.cs` accepts a message with exactly three properties and silently ignores any other. It therefore ignores **both** kinds of walk from this branch. The player sees "Opening Rack 1 in 3D…" and can cancel to Step 1. The launcher must accept these five properties, check the two new ones, and pass them to the 3D side. Combine the two branches only once that is done.

**3D side.** It must turn marking off when `observeOnly` is true, and may use `walkKind` to choose its wording. The server does not enforce observe-only: it would still accept marks sent during a walk.

## Checks

All run again on the code commit, after the last code change.

| Check | Result |
|---|---|
| Release build, SDK 8.0.133 | 0 warnings, 0 errors |
| `module-graph.mjs` | PASS: 48 modules, acyclic, 1 module script tag |
| New driver, 1920×1080 | PASS: 429 checks, 17 of 17 scenarios, no unexpected console, 404, CSP or page errors |
| New driver, 1280×720 | PASS: 438 checks, 17 of 17 scenarios, no unexpected console, 404, CSP or page errors. Includes the real 60-second expiry. |
| Unit tests, `tests/*/*.test.mjs` | 106 tests: 94 pass, **11 fail**, 1 skipped |
| `.p0ref` hash | Matches the brief |
| Ports 33767, 43649, 46593 | Free |

**Unit test failures.** Ten of the 11 also fail on the untouched base (95 pass, 10 fail, 1 skipped). The new one is in `walk-rack/walk.test.mjs`: it expects the old "no new marks staged" wording, which the brief asked to change.

**`ui-smoke-multiarea.sh` fails on the base too:** 308 passed, 1 failed (J99). An early commit of this branch gave the same result. It was not run again on the final code commit.

**The repair, before and after** (1280×720, create held back):

| Driver scenarios | Before, `de062416` | After |
|---|---|---|
| Start and Replay, closed with Escape and with Cancel, with and without the desktop app (8) | 8 fail: no Step 1 | 8 pass |
| Begin pressed again while the create is on its way | fails | passes |
| Closed, then the create fails, then a Scenario 1 woodland is loaded | passes | passes |

The last one passed before because the old code always dropped the start. It guards against the opposite mistake. Two deliberate breaks of the fix that keep a failed start waiting both make it fail. Two further breaks, of the redraw guard and the second-Begin guard, were also caught.

The reviewer's own scripts for this finding were run again on the code commit: 69 checks pass and 2 fail. Both failures are review note N1 (open point 6).

**Can the rest of the driver fail?** Before the repair I broke the code on purpose in 14 ways. The driver caught 12. These were not repeated after the repair.
- "Cancel leaves the walk waiting" passed because a second guard clears the walk. With both guards removed, the driver caught it.
- "Walk starts before the woodland is open" was caught before a refactor and not after it. From reading the code, the page then refuses the early walk because no woodland is chosen yet. The driver does not prove that guard by itself.

**Driver failures on the way.** Earlier driver runs failed while it was being written, again in this repair. Most were timing or selector mistakes in the driver. They were fixed before the final runs.

## Run it again

From `Tools/MultiRackSitkaP1Lab`, with SDK 8.0.133:

```
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
PLAYWRIGHT_MODULE=<playwright entry> node tests/intro-scen1-order/drive-intro-scen1-order.mjs <screenshot folder> [1920|1280] [scenario]
```

Scenarios: `opening`, `helper`, `walk`, `endings`, `unsaved`, `closingFailed`, `failure`, `replay`, `closing-<start|replay>-<escape|cancel>-<app|browser>` and `closing-begin-again`. Always rebuild first: the page files are inside the built program.

## Existing tests that are now out of date

None were edited. I found these by reading them; apart from `walk.test.mjs`, I did not run them.

- **Old "no new marks staged" wording:** `walk-rack/walk.test.mjs` (one test fails) and `walk-rack/drive-walk.mjs`. The driver also expects the three-field message.
- **Old title and page order:** `intro-three-page/check-intro-contract.mjs`, `run-intro-three-page.mjs` and `run-intro-race.mjs`.
- **Expects four clicks through the opening, now three:** `view25d-slice/drive-view25d-slice.mjs`, check C00.
- **Click through the old third page:** the drivers in `floating-tutorial-ux`, `inspector-portraits`, `playtest-camera-rack1-recovery`, `playtest-controls-tutorial`, `quick-mark`, `stage1-playtest-polish`, `tutorial-playtest-polish`, `tutorial-stage1-ladder`, `ui-redesign`, `wave1-controls-colours-workplan`, `wave2-stand-inspection`, `wave2a-panels`, `wave2b-wolf-tree-tags`, `wave4-cleanup`, `wave4-followup` and `wave4-stage1-fixes`. Most also expect Step 1 straight after the Scenario 1 button.
- **Expect Step 1 straight after the Scenario 1 button, without the briefing:** `extend-treatment`, `screen-polish-ui`, `tutorial-flow-fix`, `tutorial-part1-ui` and `woodland-builder-parity-unlock`.

`tests/shared/intro-opening.mjs` works unchanged.

## Not tested

- The real desktop app, WebView2 on Windows, and Unity. The driver uses a stand-in for the desktop app and plays the 3D side through the real server routes.
- Screen readers. Labels, roles and focus were checked in the browser only.
- Skipped as instructed: Core.Tests, Phase1Save.Tests, selftest.sh and the full 2d-gate.sh.

## Open points

1. `multi.html` was outside the fence. It still holds the old three-page markup, which `intro.js` rearranges when the page starts. It is worth tidying there later.
2. Also in `multi.html`: the cancel button reads "Unlock & Cancel Walk", which is heavy wording for an opening look round.
3. Walking with an approved Work Plan still warns "you cannot add marks until you cancel the approved Work Plan". That is out of date now that walks are observe-only.
4. Retrying after a failed create works in two ways. Trying again in the same open dialog starts Scenario 1 with its one opening walk. The retry button on the step card starts it without the walk. This is deliberate.
5. Already so on the base: the Woodland Builder button does nothing until the page's first server read arrives.
6. Already so on the base, and left alone (review note N1): reload with unsaved work, press Begin before the page's first server read arrives, then decline the discard. The work is safe and no walk starts, but Step 1 shows on the player's own woodland. Fixing it means delaying the start decision until that read, which is a separate change.
7. Already so on the base: if the dialog is closed and the create then fails, the failure message is inside the closed dialog, so the player is not told. Their woodland is unchanged.
