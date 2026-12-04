# Builder handoff: R5B repair of the R5 findings

- **Branch:** `feat/multi-2d-ui-controls-and-floor-assets-v1`
- **Repair base:** `4bf0c20c23afdc412270e05337e5c315e67eb27a`, the commit R5 reviewed
- **Review answered:** `INDEPENDENT-REVIEW-R5.md` on `review/multi-2d-ui-controls-and-floor-assets-v1-r5` (R5-1, R5-2, R5-3, plus the secondary reason-picker note)
- **Commits:**
  - `fde625ec`: the fix (`src/Ui/multi/commands.js`, `src/Ui/multi/panels/fell-draft.js`)
  - `903f4a2c`: regression tests (`tests/view25d-management-graphics/drive-ui-controls.mjs`)
  - This handoff is the commit after them.
- **Status:** built and gated by the builder (Claude Opus 5.5). The builder has not had it independently reviewed. Not merged. Unity was not run.
- **Scope:** this is still R4-1/R4-2. No new features.

## R5-1: a later view cannot attribute a Fell to this page

**Problem.** After a 503 `MultiViewPayloadBudgetExceeded` reply to the Fell, the page decided the outcome from whether an order was present. With a pending Fell it said "Added to the Fell Plan", even when another client had added that order. In every other case it said the Fell "was not added", even when its own Fell had committed and was then approved or removed. In the removal case it also restored the Habitat mark.

**Change (`settleFellAfterBudgetReply`, `commands.js`).** The Fell's own fence is now passed in. The function settles from one authoritative read of the same woodland, using that read's tree row:

| Read shows | Mark sent? | Lock? | What the player is told |
|---|---|---|---|
| A pending or approved Fell of the tree | No | No | "A Fell of X is pending in the Work Plan" or "… in the approved Work Plan". The page cannot confirm whether its own request added it, because a later read cannot show who added it. The designation was not restored. Check the Work Plan. |
| No Fell, and the read's fence is byte-identical to the Fell's fence (`sameFence`: session, source and `planStateRevision`) | Only through the existing R4-1 checks, with that read's fence | No | Nothing changed since the Fell was sent, so the Fell did not commit. This is the only path that says "not added". |
| No Fell, but the fence moved | No | Yes | Uncertain outcome. The Fell may have been added and then removed or cancelled, or another window changed the plan. The page cannot tell what happened to its own request. The message then states the tree's current state and says the designation was not restored. It never says "not added". |
| No usable read (failed, another woodland, or no tree row) | No | Yes | Uncertain outcome. The page could not read the tree's current state. |

Other details:
- The batch result no longer records `confirmed`/`confirmedByReread`. It keeps `unconfirmed`. In the pending/approved case it also gets `currentState`, which `renderBatchResult` shows as "Current Work Plan: …; this page cannot confirm whether its own request added it."
- `describeTreeState()` reports Crop, Habitat, Prune and dead states without saying who caused them.
- The unmark-503 lock and the compensating-mark 503 lock are unchanged.
- **Secondary note:** once a pending or approved Fell is established, `resetReasonPicker()` runs. That is the ordinary Fell completion cleanup. It is not run when the outcome is uncertain or unavailable.
- After a 503, the restore path now runs only when the fence has not moved. So `elsewhereNote` no longer adds its "changed elsewhere" sentence for `budgetReply`. The "not added" wording now names the unchanged plan-state revision as its proof.

## R5-2: a refused restore reports the state that resulted

**Change (`reportRestoreRefused`, `commands.js`).** When `habitat/mark` is refused, for example with a 409 `PlayerPlanStateStale`, the page now:
- Takes the tree's state from the refusal reply's own view, if that view passes the schema, belongs to the same woodland and has the tree's row (`stateSource: 'markReply'`).
- Otherwise does one fresh authoritative read.
- Never sends a second mark.

What it reports:
- **Crop:** "the Crop Tree designation was preserved, and its Habitat Tree designation was not restored".
- **Habitat present:** no further change needed.
- **Fell or Prune pending/approved, or tree dead:** states that fact and says to check the Work Plan.
- **No designation and no order:** only here does it say to designate it again or add the Fell.
- **State unavailable:** commands lock. The message says the restore did not apply and the state must be re-read.

The message "is now unmarked" is gone. A successful mark still reports that the designation was restored. `habitatFellOutcome.afterState` records the state that was read.

## R5-3: a view must contain the tree's row

**Change (`commands.js`).**
- `treeStateOfPayload()` returns a state only for a checked, same-woodland view that **contains the confirmed tree's row**.
- `authoritativeTreeState()` tries the fresh `GET api/multi/view` first, then the matching reply view, then returns `null`. A fresh frame without the row is not published.
- `habitatRestoreDecision()` returns an `Unavailable` no-send decision for `!exists` as a defensive guard. This path is not reachable through `authoritativeTreeState`.
- A row that is present with `isLiving=false` still takes the existing "no longer a living tree" branch.

## Regression tests (`drive-ui-controls.mjs`)

Every case drives the real page with real clicks and real engine writes. Each one asserts the exact trace of page mutations (`habitat|pending|crop|plan` routes), the engine state afterwards, the lock state, the reason-picker value, and the alert, lock or batch text. Two text checks apply to every 503 case:
- `NO_FELL_CLAIM`: unchanged, so the page never claims the Fell was not added.
- `OWN_SUCCESS_CLAIM` (new): never "Added to the Fell Plan", "Added 1 tree", "confirms that the Fell", "not added by this page", "from another window or player" or "another change".

| Case | Sequence | What it proves |
|---|---|---|
| UC-07i (updated) | The real Fell returns 200, then the reply is replaced by a 503. Reads work. | Trace is unmark → add. No mark. Engine has the pending Fell with the page's custom reason. Outcome `fellPresent: 'Pending'`, `attribution: 'Unconfirmed'`. Not locked. Reason picker cleared. Batch has 0 confirmed and the "cannot confirm" line. |
| UC-07i2 (updated) | As UC-07i, but every read after the unmark fails. | No mark. Locked with "may or may not have been added". Custom reason kept. |
| UC-07j (new, A) | The Fell returns 200, a second client approves the plan (200), then the 503. | No mark. Engine has the approved Fell. Alert says "in the approved Work Plan" and "cannot confirm whether its own request added". Nothing is attributed. |
| UC-07k (new, B) | The Fell returns 200, a second client removes it (200), then the 503. | No mark. Engine tree has no Fell, no Habitat and no Crop. Locked with "woodland changed after the request was sent" and "cannot tell what happened to its own request". Never "not added". Custom reason kept. |
| UC-07l (new, C) | A second client queues the same tree first (200). The page's Fell gets a real 409, which is replaced by a 503. | No mark. Engine has only the second client's order (its reason is checked). The page reports the pending Fell without claiming it as its own. Batch has 0 confirmed. |
| UC-07m (new, D) | The page's Fell gets a real refusal (a second client moved the fence). The recovery read shows a plain tree. Just before the page's `habitat/mark` is forwarded, a second client sends `crop/mark` with that mark's fence (200). | The restore gets 409. Trace is exactly unmark → add → mark, with no second mark. Engine has Crop and no Habitat. `afterState.crop` comes from the refusal view (`markReply`). Alert says "restore did not apply" and "Crop Tree designation was preserved", never "unmarked". Not locked. |
| UC-07n (new, E) | The Fell returns 200, then the 503. Every `GET api/multi/view` after the unmark has the tree's row removed. | No mark. Locked with "could not read the tree's current state". The text never says the tree is dead or "no longer a living tree". The engine tree is still living with the pending Fell. |

All existing assertions in UC-07e/f/g/h/h2 and UC-11/11c are unchanged. UC-07i/i2 changed only where R5-1 requires different behaviour: no "Added"/"confirms" text and no confirmed batch. UC-07i2 keeps all its previous assertions.

## Gates

Run from `Tools/MultiRackSitkaP1Lab` with the same environment as R5: Node 26.14.0, `DOTNET=/usr/bin/dotnet`, Playwright Chromium 1223, `SKIP_MG_DRIVE=1`, `SKIP_SELECTION=1`.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | PASS, 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | PASS, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, acyclic, all reachable |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | PASS, 118 assertions |
| `run-mg-linux.sh` with `VIEWPORTS="1920x1080 1280x720"` → `r5b-controls-both` | **PASS, 83 passed, 0 failed** (UI controls 39/0 at each viewport) |
| `run-mg-linux.sh` with `VIEWPORTS=1920x1080` → `r5b-controls-1920-run2` | **PASS, 44 passed, 0 failed** (UI controls 39/0) |

Results for each case (UC-07, UC-07b/b-T4/d/e/c also passed):

| Case | 1920×1080 | 1280×720 | 1920×1080 repeat |
|---|---|---|---|
| UC-07e | PASS | PASS | PASS |
| UC-07f | PASS | PASS | PASS |
| UC-07g | PASS | PASS | PASS |
| UC-07h | PASS | PASS | PASS |
| UC-07h2 | PASS | PASS | PASS |
| UC-07i | PASS | PASS | PASS |
| UC-07i2 | PASS | PASS | PASS |
| UC-07j | PASS | PASS | PASS |
| UC-07k | PASS | PASS | PASS |
| UC-07l | PASS | PASS | PASS |
| UC-07m | PASS | PASS | PASS |
| UC-07n | PASS | PASS | PASS |
| UC-11 | PASS · 89.99° / 40° | PASS · 89.99° / 40° | PASS · 89.99° / 40° |
| UC-11c | PASS | PASS | PASS |

Skipped as instructed: Core.Tests, Corridors.Tests, Phase1.Save.Tests, selftest, the full solution and Unity.

**Evidence:** `/media/jer/Files/CCF/Verification/CCF-2D-UI-R5-20261204/r5b-controls-both/` and `/media/jer/Files/CCF/Verification/CCF-2D-UI-R5-20261204/r5b-controls-1920-run2/`. Each folder holds the per-viewport telemetry JSON, screenshots, build logs and `runner-stdout.log`.

## Residual risks

- **No-commit proof relies on an assumption.** The proof that the Fell did not commit (identical fence) assumes every committing engine command advances `planStateRevision` or the source token. I confirmed this by inspection for add, remove, approve and cancel. I did not audit every command.
- **"Pending" may come from this page.** In the pending/approved case the page cannot say whose order it is, so it says so. When there was no second client, the order is in fact this page's. That is accepted ambiguity, not a defect.
- **Some branches checked by inspection only.** The Prune-pending, genuinely-dead and "Habitat present" branches of `reportRestoreRefused` are not driven by a browser case.
- **503 is substituted, not real.** The 503 is still produced at the browser boundary. The host was not driven to its real size ceiling.
- **Other flows keep the old 503 wording.** Mutation flows outside the Habitat recovery are out of scope, as R5 noted.

## Path fence

Tracked changes since `4bf0c20c`:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js`
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs`
- This handoff

No C# changed. Nothing changed under `src/Core`, lab `src/Ui/*.cs`, `Assets`, `Packages`, `ProjectSettings` or `Docs/Project`. `git diff --check` is clean. No merge and no history rewrite.
