# REPAIR PACKET — UI Redesign Slice 3 (after independent review)

- **Candidate under repair** `feat/multi-2d-ui-redesign-slice3-v1` at `8fb69bbf5dbbf95ef73dbfd85a32bd58cdb511fe`
  (product `e2fe057a`, base `a1513604a3ce745e170a92b56af809d651d7779f`).
- **Independent review** Codex GPT-6.2 Sol, `INDEPENDENT-REVIEW.md` in the review worktree
  (`CCF-Multi-2D-UIRedesignSlice3-Review-20261205`), verdict `INTEGRATION DECISION: NEEDS CHANGES` (1 MAJOR, 3 MINOR).
- **Repair builder** Claude Opus 5.5 (Claude Code), the original builder, same worktree and branch. 6 December 2026.
- **Repair commits** `31c258b6` (R1–R4) and `a47239e0` (R4 follow-up: the expanded laptop Map Key clears the map status
  pill). Not pushed, not merged, no PR, no tag.
- **Fence kept** Only `src/Ui/multi/main.js`, `multi.css` and `multi.html` changed (plus this file and the handoff). No change
  to `src/Core/**`, `src/Ui/wwwroot/**`, `map/view25d/**`, `tests/view25d-slice/**`, `Assets/`, `Packages/`,
  `ProjectSettings/` or `Docs/Project/`. No new module, route or dependency. No forestry, spacing, timber or money
  arithmetic in JavaScript. Served HTML has zero inline `style=` and one `<script>`.

## Finding → fix → evidence

Source locations are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`. Every check below is in the Linux Chromium probe
(`verify.mjs`, run tag `r1`). It passed at 1920×1080 and 1280×720 on `a47239e0`.

| Finding | Fix | Evidence |
|---|---|---|
| **R1 MAJOR**: Opening Overlays or Map Key from the keyboard left focus on the button. The cards come before the buttons in DOM order, so Tab skipped their controls. | `toggleFootPopup()` moves focus to the opened card. Each card is a `<section tabindex="-1">`, and a keyboard opening shows the focus ring. `wireFootCardFocus()` gives each card a focus path as if it sat right after its button. With the card open, Tab on the button enters the card. Shift+Tab from the card or its first control returns to the button. Tab past the last control moves to the control after the button. Every dismissal returns focus to the button. Esc and re-click already did this. An outside click now does it too when the click left focus on the page body (bare map). A click on another control leaves focus on that control. `aria-expanded` is set by the same `setPopup()` as before. | 14 `R1 …` checks per size. Enter on the button opens the card and moves focus into it. Tab reaches a control inside the card. Shift+Tab returns to the button with the card still open. Tab from the button re-enters the card. Tab past the last Overlays control lands on Map Key. Esc from inside, re-click and outside click each close the card, return focus to the button and set `aria-expanded="false"`. The same checks cover the Map Key, with the Map Key button as the trigger and focus target. |
| **R2 MINOR**: The ground radio group had a separate Tab stop on each radio, and the arrow keys did nothing. | Roving tabindex in `renderOverlayMenu()` gives `tabindex="0"` only to the checked choice, or to the first offered choice when the checked one is hidden. The other choices get `-1`. `onOverlayChoiceKey()` handles Right/Down (next) and Left/Up (previous), wrapping at the ends, plus Home and End. Each key selects and focuses the new choice through the existing `setOverlay()`. Only choices the woodland and lens offer take part. The Soil Moisture switch stays a separate button. | 10 `R2 …` checks per size. The group has one Tab stop, `off`. Tab reaches None. Right Arrow checks and focuses Light Guide, updates the hidden select hook and draws Light Guide cells with badge 1. Down Arrow moves to Undergrowth. Up then Left return to None. Left on the first choice wraps to Natural Seedlings, and the Tab stop follows it. Home returns to None. Tab then leaves the group for Show Crop Candidates. |
| **R3 MINOR**: After the Map Key was dismissed, it could still consume the next Escape, because the expanded-legend layer ignored whether the card was visible. | The global Escape layer now requires `state.legendExpanded && !byId('map-key-panel').hidden`. A dismissed card takes no Escape. Its Show all symbols choice stays saved for the next opening and is not cleared. | 6 `R3 …` checks per size (including two setup checks). Turn on Show all symbols, dismiss the card with Esc, then choose Inspect Cell. **One** Escape returns to Select Tree. The reopened Map Key still shows all symbols, and Esc on the visible card closes it. |
| **R4 MINOR**: At 1280×720 the Overlays card covered about 78 px of the tutorial card. The expanded Map Key covered about 108 px. | At `(min-width: 1024px) and (max-width: 1599px)`, `.ov-foot-pops` spans `.ov-foot`. Each `.ov-pop` card starts right of the tools rail and tutorial card, using `margin-left` of rail + card + two card gaps. Its `max-width` keeps it inside `.ov-foot`. The 2.5D display aid in the same column stays centred. The 1920×1080 placement is unchanged. Follow-up `a47239e0`: tighter legend rows at laptop widths keep the expanded Map Key below the one-line map status pill. Its new position had started to reach that pill. | 20 `R4 …` checks per size (including the tutorial-card setup check), covering open Overlays, the full Map Key and the compact Map Key in Chapter 1. Each card has zero intersection with the tutorial card and the mini-map/zoom stack. Each is clear of the right-hand panel, above the lens bar, inside `.ov-foot` and inside the window. The full Map Key is also clear of the map status pill. Measured at 1280×720: tutorial card 86–386 px. Overlays card 394–714 × 253.2–654. Full Map Key 394–774 × 106.8–654. Compact Map Key 394–774. Panel starts at 948 and the lens bar top is at 662. At 1920×1080 the cards keep their original positions: Overlays 564–924, Map Key 534–954, tutorial card ending at 508. |

### Discrimination of the new checks

The updated probe also ran at 1280×720 against a disposable Release build of the **unrepaired** `8fb69bbf`. It was built
from `git archive` in `/tmp`, so the worktree was untouched. Result: `92 passed, 24 failed`. Failures covered every finding: R1 focus
stayed on the button and Tab went to Map Key; R2 had 4 Tab stops and the arrows did nothing; R3 left Inspect Cell pressed after
one Escape; and R4 showed tutorial-card intersection for Overlays and both Map Key states. After those failures the driver lost its
expected state and stopped. Log: `explore/repair1-baseline/verify-1280x720-base.log`. This run predates the status-pill check.

## Gates and runs on `a47239e0`

- Required gates (`logs/gates-repair1.log`): Release build 0 warnings / 0 errors; module graph PASS (35 modules, 1 script
  tag); theme 27 PASS; intro contract 128 / 0 failed; Chapter 2 40 PASS; `git diff --check` clean (tree and vs base).
- Linux Chromium 156.0.8078.79 (headless, raw CDP, real input), fresh server, fixture and profile per size:
  **1920×1080 183/183 PASS, 1280×720 183/183 PASS**. The original 133 checks are unchanged, and 50 repair checks are added.
  There were zero console errors, exceptions, CSP violations, 404 responses or 5xx responses. The deliberate `409 Phase2DuplicateOrder` was the only refusal.
- Extra witness (not a gate): `ui-smoke-multiarea.sh` `OVERALL: FAIL (298 passed, 4 failed)`. The four IDs are M09, J01, J02
  and J99, unchanged from the base and the original candidate.

## NOT TESTED

Real Windows Microsoft Edge is **NOT TESTED** because it does not exist on this host. The owner approved Linux Chromium as the
substitute. Also not tested: screen readers, screens below 1280×720 (between 1024 and 1279 px the cards narrow to fit), the
2.5D Stand view with the cards open, and the legacy Edge/Playwright drivers.
Independent re-review of this repair has not been done.
