# CCF 2D / Shared Forestry Simulator — Strategic Roadmap (v1.84)
**Status:** Working Strategic Roadmap (Updated 2026-12-25) | **Maintainer Role:** Overall & Day-to-Day Manager | **Audience & Tone:** Plain, everyday forestry language with descriptive task names; exact file paths, SHAs, and branch details sit in Section 5 (Technical Reference) and developer handoffs.

---

## 1. Product Vision, Scope & Guardrails
* **One Shared Forestry Engine, Complementary Views:** Keep the 2D/2.5D web simulator and the eye-level 3D Unity woodland grounded in the same pure-.NET shared forestry engine while keeping protected 3D reference stands (`Compact30`, `Legacy40`, `Enlarged80`, `Reference Future v1`), archived B06–B15 builds/ZIPs, frozen simulation baselines, and `main` untouched until explicit approval.
* **First Player Build Scope — Scenario 1 + Matching Woodland Builder:** Pair **Scenario 1** (*Transforming a Sitka Plantation* — 50-year continuous-cover journey) with a **Woodland Builder** providing the same features, tree species, and management abilities across different plot sizes and rack counts.
* **First-Time Tutorial & Permanent Woodland Builder Unlock:** New players complete the opening tutorial once, permanently unlocking the Woodland Builder for future launches (with `?unlock=builder` available as a session-only browser testing shortcut).
* **Locked Default 3D Asset Rule — Highest-Quality Single Tier, Visual-First Readability:**
  * Use the **highest-quality interactive model** as the single default at every zoom level in the 2.5D stand view—no lower-quality mid/far LOD downgrades unless live large-stand testing shows real frame-rate trouble.
  * Build and refine **one species/model family at a time** in isolated offline workshops calibrated to bright sunny Irish daylight (~165 m mist horizon).
  * **Visual-First Tree Readability (Locked 2026-12-18):** Players should be able to read a tree's form, vigour, Crop Tree potential, and Habitat Tree traits by looking at the tree itself—using hover/inspector readouts for confirmation rather than as the only way to tell trees apart.
* **Locked First-Thinning Framework Calibration:** Preserve **5–7 m Crop Tree framework spacing** with local gap coverage so no 8–10 tree stretch is left empty, targeting **~15–20% basal area removal** for a standard 2-competitor-per-Crop-Tree first thinning.
* **Plain Language & Clean Live Screens:** Use everyday forestry terms on screen (always calling extraction corridors **racks** and **extraction racks**), keep internal calibration notes in docs/specs, never grade players on one "right" thinning cut, and never offer clearfelling.
* **Agent-First Execution — No Manual Multi-Step Runbooks (Locked 2026-12-21):** Never hand the owner lists of manual shell commands or multi-step copy-paste instructions for tasks an agent can execute. Default to **one single self-contained agent handoff** that runs the full workflow end-to-end (file transfers, verification, diagnostics, docs updates, and encrypted `request_secret` password cards whenever `sudo` is legitimately required). Only involve the owner for genuine product/scope/safety decisions, physical hardware actions, browser-only UI clicks with no API, or entering a secret inside an encrypted prompt card.
* **Active Model & Effort Routing (Updated 2026-12-25):**
  * **Standing Rule:** Keep coordinating (read-only), building, and fresh-thread cross-family independent reviewing strictly separate at **standard speed (no fast mode)**; never use Claude Sonnet 5.5; start tasks at medium or high effort (never extra-high by default), escalating to a stronger model rather than pushing a lighter model to extra-high.
  * **Current Cross-Family Lineup:** **Claude Opus 5.6** (medium read-only coordinator, high builder) paired with **GPT-6.3 Astra** (medium fresh separate read-only reviewer; or high builder with Claude Opus 5.6 medium reviewer on quota failover or offline TreeGen workshop tasks). Every commit carries an `Executed-By: <provider/model/effort>` provenance trailer.
  * **Effort Barometer (Added 2026-12-25):** Use `medium` for combines, docs syncs, read-only audits/status checks, CSS/wording tweaks, and exact-fix repairs; use `high` for feature builds, saves, simulation math, geometry, Unity/Blender, regression-proof tests, and unknown-cause debugging.
* **Parallel Independent Lanes, Minimum Testing & Single-Integrator Combines:** Run non-overlapping lanes cleanly across engine, 2D/2.5D screen, Windows launcher, 3D Unity walkthrough, and offline 3D asset workshops; combine reviewed work onto `integration/2d-sim` or `integration/unity-3d` strictly one piece at a time (`--no-ff` by exact SHA; never merge review or audit branches); run minimum necessary targeted checks (using GPU rendering `CCF_ANGLE=gl` and `timeout 180s` for WebGL checks); and bundle single-writer GitHub syncs whenever this roadmap updates.
* **Host Environment Strategy (Updated 2026-12-25):**
  * **Primary Desktop (Fedora Linux):** Native Linux host for heavy 2D builds, browser verification, and Scenario 1 E2E audits.
  * **Dedicated-GPU Linux Laptop:** Higher-headroom host for Unity `6000.6.0f1` 3D builds, 3D performance benchmarks, and offline Blender/TreeGen asset workshops. Cleanup on 2026-12-25 freed ~74 GB (System SSD 42 GB free, Files 63 GB free, Videos 225 GB free for monthly transcript archiving); Claude history retention extended to 365 days and memory index trimmed from 25,593 to ~6.4k characters.
  * **Windows Laptop (~3.4 GB usable RAM):** Reserved for lightweight native Windows launcher checks, desktop smoke runs, playtesting, and sequential docs/audit work (keep heavy builds and browser suites on Linux). Driver Support One was uninstalled on 2026-12-25; its driver service is gone and only an inactive `JitDriver.sys` file remains.

---

## 2. Current State (as of 2026-12-25)

### Completed & Submitted — Unity Fellowship Milestone
* **Unity Fellowship Application Submitted (2026-12-18):** Submitted ahead of deadline with Windows Prototype **B14** (frozen until early-2027 judging), unlisted 3-minute YouTube gameplay video (frozen), and 4-page GDD & Roadmap PDF aligned with winter playtests, spring 2027 Steam Early Access, and February 2028 1.0 Windows release.

### Combined & Live on the Shared 2D & Launcher Branch (`origin/integration/2d-sim` @ `b5b0f96f`)
* **Core Foundation Through v1.83:** 50-year Scenario 1 arc, multi-rack engine (14.0 m clearance, 4.0 m extraction racks), five-lens workspace, Woodland Builder parity, sunny-day daylight, 3D woodland trio (Beech/Oak Pass 5, Sitka Pass 7) + 2.5D Sitka/Oak/Beech variations, Earth-and-Stone hedgerow banks, Spring Blossom Hawthorn, Built-In Stands Save v3, Live 3D Tree-Marking Bridge, all-racks map summary, hybrid Scenario 1 tutorial, Pass 1 + Pass 2 (246-tree Scenario 1 v2 starting stand, trait-driven Sitka visual forms, Wolf/Habitat separation, structural Extend Treatment), Local Survey / Drone-LiDAR import UI, deer stem-form damage engine hook, all six botanical Tree Inspector portraits, Windows settings-persistence fix (`8a9a71c5`), Windows quick-reopen folder-lock fix (`c5ee6032`), and Scenario 1 Continue / Stage 4 lesson card / Inspect Cell contrast fixes (`571b5639`, owner-accepted with rare startup-hang known issue; needs live Windows check during next package test).
* **One-Page Agent Rules Card (Combined 2026-12-25, Docs-Only):** Live in merge `24c4b8dd` (`docs/agent-rules-card-20261225` @ `5b9fac4d`, independently **APPROVED** by GPT-6.3 Astra @ `1a134ba6`, zero blockers) — cuts startup reading by ~86% (56,760 → 7,837 chars; card 4,327 chars) while keeping every safety rule intact. The 3D branch now has the same card and short task list (merge `a90f1860`), and the Drive mirror generator on both branches includes the card.

### Combined & Live on the Dedicated 3D Unity Branch (`origin/integration/unity-3d` @ `6e265fd2`)
* **Dedicated 3D Integration Branch Active (`origin/main` Untouched at `bdeb6a32`):**
  * **3D Round 3 Core Gameplay & Field Tablet Pass** + **3D Regeneration Step A (Seedlings & Woodland Floor Cues)** + **3D Scenario 1 Performance Optimization Sweep & 2-Cell Floor Fallback Fix** (`10ae0c8b`).
  * **3D Playtest Repairs (`8956a3b0` — APPROVED by GPT-6.3 Astra):** 3.5 cm uniform non-fading crown-radius ground rings (far flicker cut ~50% while walking), competitor rings persist while marking a Crop Tree, cleaner walk daylight with less haze and better contrast (508/508 tests, 6/6 walks clean).
  * **3D Codebase Audit (Unmerged Reference Branch `4f9debda` — Never Merge):** Logged top reliability leads: 3-in-482 start-up crash (needs time-boxed crash-dump capture), cancel-and-reopen rack lock race (needs small 2D + 3D fix), sunlit-gap FPS / single 1.16 s stall, brief stale tablet competitor advice after clearing a Crop Tree, and walk-camera-only scope for the depth-first speedup.
* **First-Person Hand Attachment:** Spray canister and Field Tablet hand sockets are ready on `integration/unity-3d`; wiring held pending owner visual sign-off on phone preview renders.
* **3D Spatial Woodland Audio:** Remains **parked** for human-curated or field-recorded Irish woodland audio.

### Completed Audits (2026-12-25 — Zero Repo Edits)
* **30-Day History & Slow-Tooling Audit:** Identified top time/token savers (ending repeat repair rounds, browser timeout + GPU fail-fast guard, replacing polling loops with background jobs, one-step worktree setup + known-paths card, and trimming startup context).
* **Read-Only 2D Dead-Code Audit:** Confirmed codebase is clean (427 lines / 24,582 bytes verified safe by GPT-6.3 Astra, plus 3 MB of unused intro images approved for post-packaging removal, and one real browser rule leak where competitor strength in `turntable.js` duplicates `PlayerCompetitionDiagnostics.cs`). Temporary desktop clones cleared.
* **Read-Only Parked Housekeeping & Stale-Docs Audit:** Confirmed 6 parked sub-items and 4 roadmap entries already fixed (dropped below), surfaced the `R-01` two-step 2D click race, and confirmed the Common alder spot-clear fix (`04b4a75a`) is not yet on either branch (earlier review returned `NEEDS CHANGES`).

### Offline Asset Workshop & Experimental R&D (`~/CCF-Asset-Workshop/` — Zero CCF Repo Edits)
* **TreeGen v2.24.0 Ten-Template Offline Pilot (APPROVED 2026-12-24):** Bounded offline pilot comparing 10 native `.treegen` templates (seeds 334 & 335 for Sessile oak, European beech, Downy birch, Common/Black alder, and Sitka spruce; ~100 MB native budget) against existing CCF controls across Gates 1–4.
* **Sitka Growth & Distant Projected Shadows Experiment:** Strictly experimental in the offline lab (purely visual; never feeds back into canopy light, growth, or saves).

---

## 3. Active Priority Queue (As of 2026-12-25)
1. **Fresh Unified Windows Scenario 1 Package & Native Playtest:** Package `origin/integration/2d-sim` + `origin/integration/unity-3d` (`6e265fd2`) cleanly (keeping archived B06–B15 builds and separate save folders untouched) and playtest natively on Windows:
   * Verify **Continue Scenario 1** on Windows.
   * Verify **Auto-switch to Fell** persists across desktop reopen.
   * Verify quick close/reopen without *"The map couldn't open"*.
   * Walk the updated 3D Scenario 1 stand (3.5 cm crown rings, competitor persistence, cleaner daylight, seedlings/floor cues) and check for any leaf/bark flicker.
2. **Reliability & Tooling Quick Wins:**
   * **2D + 3D Reliability Pass:** Fix the `R-01` two-step 2D map click race (plus `F-04` Spot Clear lock, `R-04` salvage Remove, `R-02` check), the 3D cancel-and-reopen lock race, brief stale tablet advice, and the competitor-strength browser rule leak (`turntable.js` -> engine label). Optionally run a time-boxed crash-dump capture for the 3-in-482 Unity start-up crash.
   * **Worktree Setup Script & Browser Guard:** One setup script for `.p0ref`/defaults plus hard browser timeouts and software-graphics fail-fast.
   * **Post-Packaging Dead-Code & Wording Cleanup:** Run the verified C# Engine/API dead-code cleanup (156 lines) and, after Scenario 1 packaging, the Browser UI dead-code cleanup + 3 MB old intro image deletion + remaining quick-win wording/comment fixes.
3. **Forester Review Pack & First-Person Hand Attachment:** Draft the plain-English **Forester Review Pack & First-Time Tester Guide**; wire the Blender first-person hand to the spray canister and Field Tablet on `origin/integration/unity-3d` once phone previews are signed off.
4. **Complete Offline TreeGen v2.24.0 Ten-Template Pilot (Zero CCF Edits):** Run the 10-template comparison across Gates 1–4 before any integration decision.
5. **Next-Wave Features (After Scenario 1 Package):** Resolve the review blockers on the **Common alder spot-clearing fix** (`04b4a75a`); connect banked **deer stem-form damage & perimeter fencing** into live gameplay; build **Scenario 2 (*Working Mixed Forest*)** starting stand & lessons; wire **Open-Source Satellite Map** screen controls (if wanted); and advance **Pure-Engine Realism** (thinning damage, pruning value, mixed-broadleaf crowding).

---

## 4. Parked Housekeeping & Long-Term Roadmap Items
* **Parked 2D/3D/Launcher Housekeeping (Cleaned 2026-12-25):**
  * **What the `R-` and `F-` labels mean:** `R-01` to `R-05` and `F-03` to `F-06` are explained in roadmap v1.82, section 3, item 2 (this file at commit `7dfd1cb8`).
  * **Quick Wins (Bundle Together Later):** Lane D notes 5 & 6 (cancel-approval card sentence + cancelled-walk "nothing felled" wording); *"Execute approved two-rack plan"* wording on 3+ rack stands; stale comment at `MultiApi.Woodland.cs:201`; `R-05` private paths in two Dec 15–16 review docs; closing notes on three already-merged Dec 24 handoffs.
  * **Parked / Optional:** `geometry.js` code split (757 KB — mesh/image data split already done in `628b6f899`, code split optional); rare infinite-hang local-server startup case + 3 minor notes from `571b5639`; minor late-fault-on-close launcher note from `c5ee6032`; 2 named older failing Node tests (`test-scots-pine-adapter-readiness.mjs`, `test-camera-controls.mjs` — plus broader pre-existing unit-test sweep); optional beech idle preload; server-side ~300 ms 5-rack Money payload (~1.1 MB) & unread Money fields; `R-03`, `F-05`, `F-03`, `F-06`, tab helper; timing the updated 3D walk on the normal desktop.
* **Commercial Texture Licence Clearance:** Formal sign-off on commercial foliage/bark texture licences remains pending before Steam Early Access.
* **3D Spatial Woodland Audio:** Held for human-curated commercial/field recordings or first-party Irish woodland recordings.
* **Longer-Term Vision:** Scenario 3 (*New Farm Woodland*), Kerr mixed-species planting layouts, terrain/elevation/contours, progressive hydrology/streams/bridges/paths/roads, expanded tree library (including fruit & nut trees), community tutorial/language packs, Drone-to-Field Living Marteloscope pipeline, side-by-side woodland comparisons, large-estate scaling (10,000+ trees), and Unified Single-Engine 3D World.

---

## 5. Technical Reference (For Developer Handoffs Only)
* **Repository:** `https://github.com/jermur788/CCF` (`Tools/MultiRackSitkaP1Lab`, `/multi` UI, `Tools/CcfUnifiedLauncher`)
* **Protected `origin/main` (UNTOUCHED):** `bdeb6a324acaf4129c10fb0846faac8b64974360`
* **Live Shared 2D & Launcher Trunk (`origin/integration/2d-sim`):** `b5b0f96f83a103c26eec3dd2d07580ec7104b8f1` when last updated; check the live branch (prior recorded tip `05602fbfe7f5141a7580b6dc13e151ab70f6eab8`)
  * Agent rules card, combined in merge `24c4b8dd0e321763f9c25cd202f4d2950c923c28`: `docs/agent-rules-card-20261225` @ `5b9fac4d8c58748bd22a43eb9b0f2e1b31b1264f` (review `review/agent-rules-card-20261225` @ `1a134ba64d302daf71f7eb54c8f38c8a4b2c85bc` — GPT-6.3 Astra `INTEGRATION DECISION: APPROVED`)
* **Live Dedicated 3D Trunk (`origin/integration/unity-3d`):** `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e` when last updated; check the live branch (prior recorded tip `8956a3b043400cfa5ecb18e2806bbe7cea204004`)
  * 3D Playtest Repairs merge: `8956a3b043400cfa5ecb18e2806bbe7cea204004` (approved feature `6b219256f3af12b56c0374f0821c1221e1fbb8d3`, review `bd172254c3c300596945cab7d427156479c3986e`)
  * Unmerged 3D Codebase Audit reference branch (NEVER MERGE): `4f9debda567f330b028d1d7b5fc999fc42b88923`
* **Offline TreeGen Workshop Reference (No CCF Repo Edits):** `~/CCF-Asset-Workshop/procthreetree-eval-20261224/` (TreeGen v2.24.0, ProcThreeTree `ffd1b960b3c9f81afe7bac006042e3b5f5ddf658`, active pilot subfolder)
