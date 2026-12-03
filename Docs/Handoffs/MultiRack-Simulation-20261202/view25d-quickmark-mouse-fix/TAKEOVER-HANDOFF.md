# TAKEOVER HANDOFF — real-mouse quick-mark fix (CCF-2D-25D-QUICKMARK-20261202)

**Written by:** DeepSeek V4.1 Flash orchestrator, 2026-12-03.
**For:** the agent continuing this task on the owner's other PC.
**Read this whole file before touching anything.** It is self-contained; you do not need the previous session.

## 1. Objective

Fix an owner-reported defect: on a real Linux desktop with a physical mouse, hovering a tree in the 2.5D Stand View shows a pointer cursor and left-click selects the tree, but **right-clicking (toggle Crop Tree) and middle-clicking (toggle Pending Fell) the already-selected tree do nothing**. Automated Playwright tests passed, so the automated path was not faithful.

Owner requirements in force:
- Right-click on the already-selected living tree toggles **Crop Tree** through the same engine action as the side panel.
- Middle-click on it toggles **Pending Fell** in the Work Plan only — never approve, never execute.
- Strict gates: Select Tree mode, mutable woodland, tree already selected, click hit-tests that same tree, small pointer travel. Unselected trees, bare ground and read-only Survey Inspection do nothing.
- Quick-mark tolerance **10 px**; left-click selection keeps its 5 px rule; genuine 12–15 px+ drags pan/dolly and never toggle.
- Fix the chorded-button cursor quirk from the prior review.
- Keep the 9-method `MapRenderer` contract, zero JS forestry/money math, 1,440-tree performance parity.
- **Do not merge** into `integration/2d-sim` or `main`. Owner acceptance is not implied.

## 2. Routing and roles

- Orchestrator: **DeepSeek V4.1 Flash**, read-only; coordinates, never writes code.
- Sole writer: **Claude Opus 5.5** (`claudeAgent/claude-opus-5-5`, effort `high`). One writer at a time.
- Independent reviewer: **Gemini 4 Neon** (`antigravity/gemini-4-neon`, `thought_level: high`), fresh read-only thread, separate worktree.
- Claim: https://github.com/jermur788/CCF/issues/904
- Evidence root (on the previous machine only): `/media/jer/Files/CCF/Verification/View25dQuickmarkFix-20261203/` — **not accessible from your PC**; regenerate your own.

## 3. Repository state (already pushed)

| Item | Value |
|---|---|
| Repo | https://github.com/jermur788/CCF |
| Base (APPROVED) | `a9e9ec763f7e10bf93a03b8a8ca983e583d5d357` |
| **Feature branch** | `feat/multi-2d-view25d-quickmark-mouse-fix-20261202-v1` |
| **Pushed HEAD** | `31d8bd5e6cc3f5ae99e29efd294fab17428b31f0` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Protected `origin/integration/2d-sim` | `4aa74016c134e4527628982646f6cdea01eb7f5d` |

The pushed HEAD contains **code and tests only**. A handoff draft exists on the previous machine but was deliberately **not** committed, because it claims "verified, pushed" and contains unfilled placeholders. Write your own.

## 4. Root cause (established, do not re-derive from scratch)

A physical right or middle press drifts a few pixels while the button is held (the middle button is the wheel and drifts most). The base gate used a single 5 px threshold and read any press that strayed further as a pan/dolly drag, so `tryQuickMark` returned `drag` and nothing visibly happened. The CDP tests sent press and release at the identical coordinate (0 px travel), which never exercises that path.

Reproduced with XTEST input (`xdotool`) on a private X display, in Chromium 148 and Firefox 159:

| Gesture on the selected tree | Base `a9e9ec76` |
|---|---|
| stationary right / middle click | toggles correctly |
| right / middle click drifting ~7 px while held | `drag` — **nothing happens** |
| left down → right down → left up → right up | press never cleared, cursor stuck on `grab` |

Recorded real sequence for a right click (Chromium/Linux): `pointerdown b=2` → `mousedown b=2` → `contextmenu` (PREVENTED, fires on mousedown) → `gotpointercapture` → `pointerup b=2` → `mouseup` → `lostpointercapture` → `auxclick`. **No `pointercancel`.** So the failure was the travel threshold, not event ordering.

## 5. What the pushed commit already does

`31d8bd5e` touches exactly these 8 files (no protected paths):

- `src/Ui/multi/map/view25d/adapter.js` — new `createPressTracker()` (DOM-free, unit-testable); records the tree picked at press time so drift does not lose the target; `QUICK_MARK_TRAVEL_PX = 10` for right/middle while left keeps 5 px; chord release clears the press so the cursor recovers; wheel jitter during a middle press ignored; quick-mark diagnostics gained `pickedAt`.
- `src/Ui/multi/main.js` — narrow wiring only.
- `tests/view25d-management-graphics/` — `real-input-xdotool.mjs` (X-level harness), `run-real-input-linux.sh`, `bidi-shim.mjs`, extended `drive-selection.mjs` (SP-20…SP-24), `test-mg-units.mjs` (85 assertions), `run-mg-linux.sh` wiring.

Real-input results reported by the writer (not yet independently reviewed): fix **13/0** on both browsers; base **10 passed / 3 failed** with exactly the owner symptoms.

## 6. Why the task was stopped — what is unfinished

The full regression run was **interrupted** and the branch was pushed only afterwards, with these known failures at **1920×1080** (1280×720 passed everything):

| Gate | Failure |
|---|---|
| `MG05-03` | approve ring / no pending marks after Approve |
| `MGC-05` | Pending → Approved transition: 0 solid pale-blue rings + check badges |
| `SP-24` | reversed-release chord: `onTree=false`, cursor `grab`, nothing toggled |

The run was killed during the perf-candidate stage, so there is **no completed full-suite result and no base run under the same load**. Host load average was ~6 from another session's Blender jobs.

`SP-24` detail from the telemetry: after the chord the pointer is no longer over a tree (`hc.onTree=false`, `computed=grab`), while `h0`/`h1` show no toggle and no state change. The right-button pan during the chord nudges the camera, so the tree slides out from under the pointer. That is most likely a **test artefact**, but it is unproven. Do **not** "widen the settle window" as a fix; that is not a diagnosis.

`MG05-03`/`MGC-05` are plausibly load artefacts, but the 1280/1920 asymmetry is not proof.

## 7. Your job, in order

1. **Set up on a quiet machine.** Create a worktree at the pushed HEAD, confirm .NET 8:
   ```bash
   git clone https://github.com/jermur788/CCF.git ccf && cd ccf
   git checkout feat/multi-2d-view25d-quickmark-mouse-fix-20261202-v1
   cd Tools/MultiRackSitkaP1Lab && dotnet --version   # must be 8.0.133/8.0.134, never 10
   ```
2. **Reproduce the three failures on the base and the fix under the same conditions**, back to back. Only that comparison can separate host load from regression. Use the Debug build of `a9e9ec76` as `BASELINE_DLL` for perf.
3. **Judge `SP-24` honestly.** If the camera nudge is the cause, fix the assertion (re-hover before testing the cursor, or assert `heldButton === null` plus a fresh-hover pointer) and explain why in the handoff. Do not relax timing.
4. **Run the complete suite to green** at both viewports on a quiet host, or document a base-equivalent failure precisely.
5. **Write `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-quickmark-mouse-fix/OPUS-IMPLEMENTATION-RESULT.md`** with: exact root cause and event sequence, 40-char SHAs, changed files, every command and result, check counts, the real-input reproduction procedure, and a truthful NOT TESTED list. No placeholders.
6. **Push the branch.** Do not merge.
7. **Then hand to Neon** for independent review on a fresh thread and review branch `review/multi-2d-view25d-quickmark-mouse-fix-20261202-v1`, including the xdotool reproduction.

## 8. Environment notes for the new machine

- **Real-input harness needs X11**: `xdotool`, plus `Xvfb` or `Xephyr`, and a headed browser. The previous host had no Xvfb and used Xephyr. On WSLg this may need a different display setup; if X-level input is impossible there, say so explicitly in the handoff and do not claim a physical-mouse verification you did not perform.
- The harness starts its own private display and a scratch fixture copy, so it does not touch the local save or the desktop pointer.
- Chrome windows without a window manager keep a 56 px top strip (screen = client + (0,56)); the harness accounts for this.
- Build with the pinned SDK from the lab directory; never SDK 10.
- `run-real-input-linux.sh` is Linux-only. Windows/macOS contextmenu timing differs (contextmenu on mouseup) and was never exercised.

## 9. Definition of done

- Full suite green at 1920×1080 and 1280×720 on a quiet host, with the three problem gates either passing or explained by an identical base failure.
- `SP-24` fixed for the right reason.
- Handoff complete and truthful, pushed.
- Independent Neon verdict APPROVED, published as `INTEGRATION DECISION` on the review branch.
- Nothing merged; owner acceptance not claimed.

## 10. Stop and ask the owner if

- The real-input path cannot be run on the new machine and the only evidence would be CDP.
- A failure survives the base comparison (i.e. it is a real regression), because that needs a scope/repair decision.
- Any fix would need a file outside: `adapter.js`, `main.js` (narrow wiring), `tests/view25d-management-graphics/**`, `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-quickmark-mouse-fix/**`.
- Protected paths would need to change: `origin/main`, `origin/integration/2d-sim`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `src/Ui/wwwroot/**`, `map/view25d/assets/**`, the embedded payload (`7fbb3c6e…`), `Docs/Project/**`, the nine frozen baselines.

## 11. Evidence from the previous machine (reference only)

`/media/jer/Files/CCF/Verification/View25dQuickmarkFix-20261203/` held 52 files: `diagnose-base/`, `verify-base/`, `verify-fix/` and the interrupted `full-31d8bd5e/` (telemetry for MG05-03, MGC-05, SP-24 and the 1280 pass set). Your own runs regenerate equivalent evidence; do not cite the old paths as if they were yours.
