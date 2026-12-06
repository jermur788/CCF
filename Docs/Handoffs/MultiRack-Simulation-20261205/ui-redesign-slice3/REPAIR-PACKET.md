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

---

# Repair 2 — after the independent re-review

- **Candidate under repair** `feat/multi-2d-ui-redesign-slice3-v1` at `bfa201cd8cee660e2269f104f556e59ebd96e102` (Repair 1).
- **Independent re-review** `REREVIEW-SLICE3.md` in the review worktree (`CCF-Multi-2D-UIRedesignSlice3-Review-20261205`),
  verdict `INTEGRATION DECISION: NEEDS CHANGES`. R2 and R3 were confirmed FIXED, and R4 was FIXED at the two requested sizes.
  Four MINOR findings remain: R5 (the rest of R1), regressions R6 and R7, and the pre-existing R8. Evidence:
  `/media/jer/Files/CCF/Verification/UIRedesignSlice3Rereview-20261206-71s9wL/`.
- **Repair builder** Claude Opus 5.5 (Claude Code), the original builder, same worktree and branch. 6 December 2026.
- **Repair commit** `f1c902cb` (R5–R8, product). Not pushed, not merged, no PR, no tag.
- **Fence kept** Only `src/Ui/multi/main.js` (+11 lines) and `multi.css` changed (plus this file and the handoff). Nothing in
  Core, wwwroot, `map/view25d/**`, `tests/view25d-slice/**`, `Assets/`, `Packages/`, `ProjectSettings/` or `Docs/Project/`.
  No new module, route or dependency. No forestry, spacing, timber or money arithmetic in JavaScript. Served HTML has zero inline
  `style=` and one `<script>`.

## Finding → fix → evidence (Repair 2)

Every check is in section "2c" of the Linux Chromium probe (`verify.mjs`, run tag `r2`). All of them passed at 1920×1080 and
1280×720 on `f1c902cb`. The geometry checks resize the viewport inside each run, so both runs measure every listed size.

| Finding | Fix | Evidence |
|---|---|---|
| **R5 MINOR**: With a card open, Shift+Tab from the control after it skipped the card. From the Map Key button (Overlays open) or the first mini-map rack (Map Key open), focus went to the still-expanded button. | `wireFootCardFocus()` adds one capture-phase `keydown` listener for each card. Shift+Tab from the control that follows the card's button now goes to the card's last control. That control is the Map Key button after Overlays, and the first control after the lens bar after the Map Key. The same `tabbableIn()` rule is used as for forward Tab, so the reverse path mirrors it exactly. Forward Tab, Esc, re-click and outside click are unchanged. | 13 `R5 …` checks per size. Tab out of open Overlays lands on Map Key. Shift+Tab then reaches the last Overlays control, `lane-mode-toggle`, and a further Shift+Tab moves to `cand-habitat-toggle` in the card. Esc returns focus to Overlays with `aria-expanded="false"`. Forward Tab from the button still enters the first control, and re-click still closes. For the Map Key, with lens symbols and with Show all symbols, Tab out lands on the first control after the lens bar (`minimap-lane:MA-A`). Shift+Tab reaches the card's last control, `legend-toggle`, and Esc returns focus to the button with `aria-expanded="false"`. |
| **R6 MINOR**: At 1280×720 the full Map Key, with Light Guide, Undergrowth or Natural Seedlings active, grew up to y=76 and covered the one-line status pill (y 66–93.6). | The `.ov-pop` `max-height` now also subtracts `--s2-pill-row` (2.25rem), which reserves the one-line status pill row under the panel top. A taller card scrolls inside (`overflow-y: auto`, as before). The Map Key footer, which holds the Show all symbols switch and the scale, is `position: sticky` at the card's bottom edge. It has a doubled scheme background, so it stays in view and readable while the symbols scroll. | 31 `R6 …` checks per size (1 setup check, then 5 for each of 3 overlays at both 1280×720 and 1600×900). At 1280×720 the full Map Key is 394–774 × 112–654 against the pill 687.8–896 × 66–93.6, so the intersection is 0. Before the fix the card was 394–774 × 76–654. A real mouse-wheel scroll brings the ground legend fully above the pinned footer (Light Guide 531.8–585.7, footer top 596.9). The switch and scale stay inside the footer while scrolled, and scrolling back shows the first symbol again. At 1600×900 the card is 520–940 × 132–824 against the pill bottom at 105.6. |
| **R7 MINOR**: Inside 1024–1599 px the cards reached into the mini-map: about 28 px at 1240, and 116 px (Map Key) and 56 px (Overlays) at 1152, masking the scale. | New `--s2-minimap-w` (200 / 150 px) sizes the mini-map, and the card `max-width` stops one card gap short of it: `100% + gap − clear − minimap − card gap`. Cards narrow on narrow windows: at 1152 both are 256 px wide, and the full Map Key scrolls inside with its footer pinned. | 37 `R7 …` checks per size. At 1152, 1240 and 1280 × 720, each card state was checked: Overlays, compact Map Key and full Map Key (Light Guide active). Each has zero intersection with `#woodland-minimap` and `.zoom-stack`. Each is clear of the tutorial card, the right-hand panel and the pill, and sits above the lens bar inside the window. The Map Key scale hit-tests inside the card. 1152: cards 394–650, mini-map 658–808. 1240: Overlays 394–714 and Map Key 394–738, mini-map 746–896. 1280: Overlays 394–714 and Map Key 394–774, mini-map 786–936. With the cards closed, every rack centre hit-tests to its own rack at all three widths. A real click on the other rack at 1152 focuses it, and a second click focuses the first again. |
| **R8 MINOR** (pre-existing): At 1600×900 the cards were centred on the lens bar and covered the tutorial card (Overlays 404–764, Map Key 374–794, tutorial ending at 508). | The placement rule now covers every width from 1024 px: `margin-left: max(clear, (100% − card width) / 2)`. A card is centred on the lens bar where that clears the tools rail and tutorial card. Otherwise it starts just right of them. At 1920×1080 the centred position wins, so placement is unchanged there by construction. | 25 `R8 …` checks per size. At 1600×900, Overlays is 520–880, compact Map Key 520–940 and full Map Key 520–940 × 132–824, with the tutorial ending at 508 and the mini-map starting at 968. Each has zero intersection with the tutorial, mini-map, panel and pill. At 1920×1080, `unchanged placement` checks pass: Overlays 564–924, and both Map Key states 534–954. |

One cleanup check (`R5-R8 cleanup`) brings the total to 107 new checks. 290 = the 183 Repair 1 checks, unchanged, plus these 107.

### Discrimination of the new checks (Repair 2)

The probe was also run at 1280×720 against a disposable Release build of the **unrepaired `bfa201cd`**. The build used
`git archive` in `/tmp` plus the two linked Unity sources and `.p0ref`, so the worktree was untouched. Result: `263 passed, 27 failed`.
Every failure is an R5–R8 check, and all 183 earlier checks passed. R5 failed because Shift+Tab went to the Overlays button and then
`view-mode-25d`, and from `minimap-lane:MA-A` to the Map Key button. R6 failed because the card's 76 px top covered the pill for
all three overlays. R7 failed on mini-map intersection at 1152 for all three card states and at 1240 for both Map Key states. The
scale was masked or scrolled away at 1152, 1240 and 1280. R8 failed on tutorial intersection for all three states at 1600×900. Log:
`explore/repair2-baseline/verify-1280x720-base.log`.

## Gates and runs on `f1c902cb`

- Required gates (`logs/gates-repair2.log`): Release build 0 warnings / 0 errors; module graph PASS (35 modules, 1 script
  tag); theme 27 PASS; intro contract 128 / 0 failed; Chapter 2 40 PASS; `git diff --check` clean (tree and vs base).
- Linux Chromium 156.0.8078.79 (headless, raw CDP, real input), with a fresh server, fixture and profile for each size:
  **1920×1080 290/290 PASS, 1280×720 290/290 PASS** (`logs/verify-<size>-r2.json` / `.log`). There were zero console errors,
  exceptions, CSP violations, 404 responses or 5xx responses. The deliberate `409 Phase2DuplicateOrder` was the only refusal.
- Extra witness (not a gate): `ui-smoke-multiarea.sh` `OVERALL: FAIL (298 passed, 4 failed)` (`logs/ui-smoke-multiarea-r2.log`). The four IDs are M09, J01, J02 and J99, the same as the base, the original candidate and Repair 1.

## NOT TESTED (Repair 2)

Real Windows Microsoft Edge is **NOT TESTED**. The owner-approved Linux Chromium substitution applies. Screen readers were not
assessed. Only the DOM focus order was checked. Widths below 1152 px were not run. The rule still keeps cards clear of the
mini-map there, but cards get narrower. Multi-line alerts or a long notice in the top-centre column can still be taller than
the reserved one-line pill row. The 2.5D Stand view with cards open and the legacy Edge/Playwright drivers were not run.
Independent re-review of Repair 2 has not been done.

---

# Repair 3 — after re-review round 3

- **Candidate under repair** `feat/multi-2d-ui-redesign-slice3-v1` at `3ebbb00f0d836ec7bd844d72eb7e386b40f454dc` (Repair 2).
- **Independent re-review** `REREVIEW2-SLICE3.md` in the review worktree (`CCF-Multi-2D-UIRedesignSlice3-Review-20261205`),
  round 3, verdict `INTEGRATION DECISION: NEEDS CHANGES`. R6, R7 and R8 were confirmed FIXED. R5 was PARTIAL: Shift+Tab from a
  card's own button still left the card (now R9). There was one new MINOR finding: at 1024×720 both cards shrank to 128 px and
  clipped their labels (now R10). Evidence: `/media/jer/Files/CCF/Verification/UIRedesignSlice3Rereview2-20261206-t8Evvj/`.
- **Repair builder** Claude Opus 5.5 (Claude Code), the original builder, same worktree and branch. 6 December 2026.
- **Repair commit** `dea2a8a1` (R9, R10, product). Not pushed, not merged, no PR, no tag.
- **Fence kept** Only `src/Ui/multi/main.js` (+7 −4) and `multi.css` (+7) changed, plus this file and the handoff. Nothing in
  Core, wwwroot, `map/view25d/**`, `tests/view25d-slice/**`, `Assets/`, `Packages/`, `ProjectSettings/` or `Docs/Project/`.
  No new module, route or dependency. No forestry, spacing, timber or money arithmetic in JavaScript. Served HTML has zero inline
  `style=` and one `<script>`. The Slice 2 locked lens rule is untouched.

## Finding → fix → evidence (Repair 3)

Every check is in section "2d" of the Linux Chromium probe (`verify.mjs`, run tag `r3`). All of them passed at 1920×1080 and
1280×720 on `dea2a8a1`. The geometry checks resize the viewport inside each run, so both runs measure every listed width.

| Finding | Fix | Evidence |
|---|---|---|
| **R9 MINOR** (rest of R1/R5): With a card open, Shift+Tab from the card's own button went to the previous dock control: `view-mode-25d` from Overlays and `overlays-toggle` from the Map Key. | The button's existing `keydown` handler in `wireFootCardFocus()` now handles both directions while its card is open. Tab still goes to the card's first control, and Shift+Tab now goes to its last control. It uses the same `tabbableIn()` list. The handler skips an event that another handler has already taken (`event.defaultPrevented`). The successor reverse path (R5), Esc, re-click and outside click are unchanged. | 15 `R9 …` checks per size: 5 each for Overlays, the Map Key with lens symbols and the Map Key with all symbols. Shift+Tab from the opened card returns to the button with the card open. Shift+Tab from the button then reaches the card's last control (`lane-mode-toggle` for Overlays, `legend-toggle` for the Map Key) with `aria-expanded="true"`. Esc from inside closes the card, returns focus to the button and sets `aria-expanded="false"`. Forward Tab from the button still reaches the first control. Re-click closes the card with focus on the button. Each step resets its own start, so one failure cannot cascade. The R5 checks (successor reverse entry, Esc, re-click) still pass unchanged. |
| **R10 MINOR** (1024×720): The Repair 2 width cap left both cards 128 px wide. Overlays had a scroll width of 204 in a client width of 126, and Map Key 178 in 126. Natural Seedlings and Adjacent racks overflowed, and the Show all symbols knob covered its label. | One new rule at `(min-width: 1024px) and (max-width: 1151px)`. While a card is open (`.ov-foot:has(.ov-pop:not([hidden]))`), the mini-map is `display: none`. The card's `max-width` becomes `100% − clear`, so the card uses the freed band up to the foot's own edge, which stops short of the right-hand panel. The mini-map returns as soon as the card closes, because the rule is pure CSS state with no timer or script. A hidden mini-map has no client rects, so the card focus path skips it. The zoom pill stays in place. The rule does not apply from 1152 px up, so the Repair 2 placement there is unchanged. | 71 `R10 …` checks per size. At 1024×720 and 1100×720, with Chapter 1, the two-rack reference woodland, Light Guide active and the one-line pill shown, Overlays, the compact Map Key and the expanded Map Key each pass these checks. `scrollWidth <= clientWidth`. The card is at least 260 px wide. Every visible label's text fragments (screen-reader-only text excluded) lie inside their control and the card's client box. No leaf control overlaps another. Natural Seedlings and Adjacent racks are fully inside their buttons, and Show all symbols is inside its switch, clear of the knob. The mini-map is stepped aside, and the card is clear of the tutorial card, panel, pill, lens bar and zoom pill. The Map Key scale hit-tests inside the card. When the card closes, the mini-map is back. With the cards closed, every mini-map rack hit-tests at its centre at both widths. At 1024 a real click on the other rack selects it, and a second click selects the first again. With the Map Key open at 1024, Tab leaves the card for a visible control after the lens bar, Shift+Tab re-enters at the last control, and Esc brings the mini-map back. A further 15 checks confirm placement unchanged from Repair 2 at 1152/1240/1280/1600/1920 for all three card states, with the mini-map still shown beside the card. |

Measured on `dea2a8a1` (CSS px; Light Guide active; the 1280×720 run and the 1920×1080 run gave the same rectangles):

| Width | Card | Box | scroll / client width | Neighbours |
|---|---|---|---|---|
| 1024×720 | Overlays | 394–668 × 221.5–654 (274 wide) | 272 / 272 | tutorial ends 386, panel starts 692, pill 431.8–640 × 66–93.6, lens bar top 662 |
| 1024×720 | compact Map Key | 394–668 × 299–654 | 272 / 272 | same |
| 1024×720 | expanded Map Key | 394–668 × 112–654 | 272 / 272 | pill bottom 93.6 (18.4 px gap) |
| 1100×720 | Overlays | 394–714 × 253.2–654 (320, its full laptop width) | 318 / 318 | tutorial ends 386, panel starts 768, pill 507.8–716 × 66–93.6 |
| 1100×720 | compact / expanded Map Key | 394–744 (350 wide), expanded top 112 | 348 / 348 | same |
| 1024 / 1100 closed | mini-map | 530–680 / 606–756 × 578.5–654 | n/a | back at once, racks hit-testable |
| 1152 / 1240 / 1280 / 1600 / 1920 | Overlays · Map Key | 394–650 · 394–650 / 394–714 · 394–738 / 394–714 · 394–774 / 520–880 · 520–940 / 564–924 · 534–954 | n/a | Repair 2 positions, unchanged |

One cleanup check (`R9-R10 cleanup`) brings the total to 87 new checks. 377 = the 290 Repair 2 checks, unchanged, plus these 87.

### Discrimination of the new checks (Repair 3)

The probe was also run at 1280×720 against a disposable Release build of the **unrepaired `3ebbb00f`**. The build used `git
archive` in `/tmp` plus the two linked Unity sources and `.p0ref`, so the worktree was untouched. Result: `348 passed, 29 failed`.
Every failure is an R9 or R10 check. All 290 earlier checks passed, and so did the 15 placement-unchanged checks. R9 failed three
times, because Shift+Tab from the button went to `view-mode-25d` (Overlays) or `overlays-toggle` (both Map Key states). R10 failed
26 times. At 1024, Overlays had a 204 scroll width in 126 and the Map Key 163/178 in 126. Both cards were 128 wide, labels were
clipped, Natural Seedlings and Adjacent racks were outside their buttons, the Show all symbols label was clipped, and the mini-map
stayed beside the card. At 1100 the cards were 204 wide, Overlays was 204/202 and the expanded Map Key 216/202, with clipped labels.
These match the reviewer's numbers. Log: `explore/repair3-baseline/verify-1280x720-base.log`.

## Gates and runs on `dea2a8a1`

- Required gates (`logs/gates-repair3.log`): Release build 0 warnings / 0 errors; module graph PASS (35 modules, 1 script
  tag); theme 27 PASS; intro contract 128 / 0 failed; Chapter 2 40 PASS; `git diff --check` clean (tree and vs base).
- Linux Chromium 156.0.8078.79 (headless, raw CDP, real input), with a fresh server, fixture and profile for each size:
  **1920×1080 377/377 PASS, 1280×720 377/377 PASS** (`logs/verify-<size>-r3.json` / `.log`). There were zero console errors,
  exceptions, CSP violations, 404 responses or 5xx responses. The deliberate `409 Phase2DuplicateOrder` was the only refusal.

## NOT TESTED (Repair 3)

Real Windows Microsoft Edge is **NOT TESTED**. The owner-approved Linux Chromium substitution applies. Screen readers were not
assessed. Only the DOM focus order was checked. Widths between 1024 and 1100 other than these two, and heights other than 720 at
those widths, were not run. Below 1024 px the older non-floating layout applies. Only the one-line status pill row is reserved.
The 2.5D Stand view with cards open and the legacy Edge/Playwright drivers were not run. Independent re-review of Repair 3 has
not been done.
