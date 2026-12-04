# Coordinator verification — startup-race repair

| Field | Value |
|---|---|
| Repaired candidate | `feat/multi-2d-intro-three-page-v1` (repair base `f4e04498`; repair commits `d67c5667` + `0e1948a9`) |
| Original candidate | `2ae6063c` (implementation `21dd745e`, builder docs `3df68d33`) |
| Base | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| Review finding | `INDEPENDENT-REVIEW.md` @ `59d436fe`, **BLOCKER** — legacy opening takeover after Begin when the first render is delayed |
| Verification clock | 2026-12-04T22:4x UTC |
| Environment | .NET SDK 8.0.134; Node v26.14.0; Chrome for Testing 159 headless; `.p0ref` pinned `9a99f781…` |
| Method | Coordinator re-ran all five gates and the independent race probe against the repaired worktree. |

## Gates

| Gate | Exact command | Result |
|---|---|---|
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS** — `Build succeeded. 0 Warning(s) 0 Error(s)` |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — 32 modules, acyclic, all reachable, 1 script tag |
| Static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=112 failed=0` |
| Main browser | `node tests/intro-three-page/run-intro-three-page.mjs …` | **PASS** — `INTRO-THREE-PAGE PASS viewports=2 pages=3 checks=137` |
| Race regression | `node tests/intro-three-page/run-intro-race.mjs …` | **PASS** — `INTRO-RACE PASS checks=17`; delayed boot leaves `#tutorial-opening` closed and focus on `#map-heading`; Learn still opens it |
| Coordinator's own probe | `/mnt/c/.../race-probe.mjs` (Fetch-paused `api/multi/stand`) | **PASS** — `AFTER {"introOpen":false,"dialogs":[],"focus":"map-heading","tutorialOpen":false}`; `RACE-PROBE PASS checks=3` |
| Fence | `git diff --name-status f4e04498..HEAD` | **PASS** — only `intro.js`, `tutorial/runner.js`, `check-intro-contract.mjs`, `run-intro-race.mjs`, `REPAIR-RESULT.md` |

## What the fix does

- `intro.js` sets `dialog.dataset.introShown = 'true'` once, immediately after `showModal()`; `begin()` and the `close`
  listener never clear it.
- `runner.js` `maybeOpenOpening()` returns early when `introShown` is true (durable) or `introActive` is true
  (settled-path fallback). The tutorial's `openIntro()`, Learn handlers, lessons, `INTRO_PAGES` and all simulation code
  are unchanged.
- The contract test now also checks that `introShown` is set after `showModal()` and is never cleared; it is not weaker.

## Accepted residual / minor

- The OFL texts keep their upstream line-21 trailing whitespace; they remain byte-identical to the staged licence
  provenance. The reviewer's **MINOR** is accepted, not changed.
- The race test uses fixed pauses alongside condition waits (600 ms before release check, 1200 ms after the render) and
  holds only `api/multi/stand`. Recorded in `REPAIR-RESULT.md`.
- Other `/multi` drivers, other viewports, Edge/Firefox, asset-failure injection and automated pixel comparison remain
  **NOT TESTED**; the packet excludes the other drivers, and the rest are residual risks.

This is verification evidence, not the re-review verdict.
