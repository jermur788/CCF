# CCF-2D-25D-QUICKMARK-20261202: manager handoff

**From:** Claude Opus 5.5 (sole writer, takeover session, 2026-12-03). **To:** the Overall Manager / orchestrator. Claim: https://github.com/jermur788/CCF/issues/904.

```text
VERDICT: IMPLEMENTED. Acceptance per owner playtest: owner reported "it works well" on the desktop (2026-12-03).
  Automated: PASS. Independent review of the final code: NOT TESTED (owner chose no re-review).
TASK / SCOPE:
  Objective. Fix physical-mouse 2.5D quick marks on the selected tree: right = toggle Crop Tree, middle = toggle Pending
    Fell (Work Plan only, never approve or execute). Strict gates in the original packet: Select Tree mode, mutable
    woodland, tree selected, 10 px quick-mark tolerance, left keeps 5 px, drags pan / dolly, fix the chord cursor.
  Owner rule change (2026-12-03, after the desktop test). With a tree selected, a right / middle click ANYWHERE on the
    2.5D canvas acts on the selected tree, whatever is under the pointer. This replaces the packet's "unselected trees and
    bare ground do nothing". Still: nothing with no selection, Select Tree mode only, > 10 px stays a pan / dolly drag.
    main.js still re-checks survey inspection, busy, batch and living state; engine refusals still show.
  Exclusions. No merge; 2D map quick marks not added; side panel / HUD right-click left to the browser.
BASE / CHECKPOINT:
  Repo:         jermur788/CCF
  Branch:       feat/multi-2d-view25d-quickmark-mouse-fix-20261202-v1
  Base:         a9e9ec763f7e10bf93a03b8a8ca983e583d5d357
  Final HEAD:   b3e5e1fa9c1c241555572b07ea731270f644a489, pushed (local = origin), worktree clean,
                plus the commit adding this file
  Code commits: 31d8bd5e (drift / chord fix), 684c896c (test diagnostics),
                3cfb3d7f (click-anywhere rule); docs commits 78857058 and b3e5e1fa.
  Protected refs unchanged: origin/main bdeb6a324acaf4129c10fb0846faac8b64974360,
    origin/integration/2d-sim 4aa74016c134e4527628982646f6cdea01eb7f5d.
RESULT:
  Root cause. Real right / middle presses drift a few px; the base 5 px gate read them as pan / dolly, so nothing happened.
    A reversed-release chord left a stale press, so the cursor stuck on grab.
  adapter.js:
    - createPressTracker(), a DOM-free press tracker; right / middle allowance is 10 px max excursion, left keeps 5 px.
    - The chord's last release clears the press.
    - A wheel notch during a middle press is swallowed.
    - tryQuickMark targets lastFrame.selection and never reads the pointer position.
  main.js. Info-tier "Not sent" note instead of silently dropping a mark while busy or on a non-living tree.
  Tests (tests/view25d-management-graphics/**):
    - X11 real-input harness (Xvfb / Xephyr + xdotool), RI-00..11.
    - CDP gates SP-20..24; SP-06 and RI-08 assert the click-anywhere rule.
    - 86 unit assertions.
  Scope. base..HEAD touches only the allowlist: adapter.js, main.js, tests/view25d-management-graphics/**, and this
    handoff dir. contract.js (9-method MapRenderer) is untouched; no JS forestry / money math.
VERIFICATION (WSL2 Ubuntu, Chrome for Testing 159, SwiftShader; evidence outside the repo at
  /home/jer/Development/CCF-Multi-2D-View25dQuickmarkFix-Evidence-20261203/ on the owner's Windows PC):
  PASS  Full run-mg-linux.sh at 3cfb3d7f, both viewports, perf vs base Debug DLL, REAL_INPUT=chromium:
        OVERALL PASS 168/0, exit 0 (U01 86 assertions)
  PASS  Real X11 input (xdotool XTEST on private Xvfb) at 3cfb3d7f: 13/0. RI-08 covers right / middle over another tree
        and over bare ground, acting on the selected tree.
  PASS  Discrimination. The same drivers on the base DLL fail: selection driver SP-06, SP-20, SP-21, SP-21w, SP-24;
        real input 9/4 (RI-05, RI-05w, RI-08, RI-09).
  PASS  1,440-tree perf parity: identical calls / triangles / instances to base; frame times within run spread.
  PASS  build/2d-gate/module-graph.mjs: 31 modules, acyclic.
  PASS  Earlier rule at 684c896c: suite 168/0; base suite 137/0 with identical shared gates. The interrupted-run
        MG05-03 / MGC-05 / SP-24 failures did not reproduce, including SP-24 5/5 under 6-core CPU load.
  PASS  Owner desktop playtest (attributed report, not observed by me). Which machine / browser was not stated.
  NOT TESTED  Firefox real input (no Firefox on this host).
  NOT TESTED  Windows / macOS contextmenu-on-mouseup ordering under automation.
  NOT TESTED  Wayland-native Chromium.
  NOT TESTED  Real GPU.
  NOT TESTED  build/2d-gate.sh G0–G7.
  NOT TESTED  Unity (not applicable).
FAILURES / RISKS:
  - A right / middle click over an unselected tree marks the SELECTED tree. This is the intended owner rule, but it can
    surprise a player who expects the tree under the pointer.
  - Open review nits from e384de51 that still apply: F-02 tracker up() has no pointerId guard (multi-touch only); F-04
    a comment labels the recorded browsers "Chromium 148 / Firefox 159" (cosmetic); F-05 the "Not sent" alert takes focus.
  - F-01 is moot after 3cfb3d7f. F-03 (handoff wording) was corrected in b3e5e1fa.
REVIEW:
  Gemini 4 Neon (antigravity_2 / gemini-4-neon, thought_level high), fresh thread and worktree:
  APPROVED 78857058 (code 684c896c) on review/multi-2d-view25d-quickmark-mouse-fix-20261202-v1 @ e384de51;
  0 blocker, 0 should, 5 nit. Does NOT cover 3cfb3d7f (click-anywhere rule). The re-review is NOT TESTED by owner
  decision ("no review").
INTEGRATION: No PR exists for the branch; not merged. No integrated revision verified.
READINESS / CORRELATION:
  Ready for Manager integration decision. Open gates:
    - Independent review of 3cfb3d7f: the owner directed "no review" on 2026-12-03; Manager to record the waiver.
    - Formal owner acceptance: Manager to record from the owner's "it works well" report.
  Records: claim #904 (no status comment posted by this session); ledger ids UNKNOWN to me (previous dispatch named
    "DEC-007 attempt-01"). Runtime ledger: not written (portable fallback = this file).
EVIDENCE / RESOURCES: Writer Claude Opus 5.5 (claude-opus-5-5). Duration / tokens / cost UNKNOWN.
NEXT / DESTINATION: Manager decides:
  (a) record the owner's playtest as acceptance and the review waiver;
  (b) whether and when to integrate into integration/2d-sim.
  No further writer action is authorized or pending.
```

Detail: `OPUS-IMPLEMENTATION-RESULT.md` (Amendment 1 at the top, earlier rule below). Review: `NEON-INDEPENDENT-REVIEW.md` on the review branch.
