# CCF 2D / Shared Forestry Simulator — Strategic Roadmap (v1.90)
**Status:** Working Strategic Roadmap (Updated 2027-01-01) | **Maintainer Role:** Overall & Day-to-Day Manager | **Audience & Tone:** Plain, everyday forestry language with descriptive task names; exact file paths, SHAs, and branch details sit in Section 5 (Technical Reference) and developer handoffs.

---

## 1. Product Vision, Scope & Guardrails
* **One Shared Forestry Engine, Complementary Views:** Keep the 2D/2.5D web simulator and the eye-level 3D Unity woodland grounded in the same pure-.NET shared forestry engine while keeping protected 3D reference stands (`Compact30`, `Legacy40`, `Enlarged80`, `Reference Future v1`), archived B06–B15 builds/ZIPs, frozen simulation baselines, and `main` untouched until explicit approval.
* **First Player Build Scope — Scenario 1 + Matching Woodland Builder:** Pair **Scenario 1** (*Transforming a Sitka Plantation* — 50-year continuous-cover journey) with a **Woodland Builder** providing the same features, tree species, and management abilities across different plot sizes and rack counts.
* **First-Time Tutorial & Woodland Builder Access:** Historically, new players completed Scenario 1 once to unlock the Woodland Builder (with `?unlock=builder` as a session-only browser testing shortcut). Stage 4 (approved and combined) opens immediate playtest access to both **Scenario 2 (*Working Mixed Forest*)** and the **Woodland Builder** on a fresh profile while preserving earned unlock records for players who completed Scenario 1.
* **Locked Reference-First Art Rule (2026-12-30).** Before creating or changing any 3D, 2.5D or UI visual asset, inspect real photographs or reference images supplied or approved by the owner. This covers trees, bark, sky, props and HUD overlays. If none are accessible, STOP and ask the owner for references. Never improvise from text.
* **Locked Default 3D Asset Rule — Highest-Quality Single Tier, Visual-First Readability:**
  * Use the **highest-quality interactive model** as the single default at every zoom level on the 2.5D Stand Map—no lower-quality mid/far LOD downgrades unless live large-stand testing shows real frame-rate trouble.
  * Build and refine **one species/model family at a time** in isolated offline workshops calibrated to bright sunny Irish daylight (~165 m mist horizon).
  * **Visual-First Tree Readability (Locked 2026-12-18):** Players should be able to read a tree's form, vigour, Crop Tree potential, and Habitat Tree traits by looking at the tree itself—using hover/inspector readouts for confirmation rather than as the only way to tell trees apart.
* **Locked First-Thinning Framework Calibration:** Preserve **5–7 m Crop Tree framework spacing** with local gap coverage so no 8–10 tree stretch is left empty, targeting **~15–20% basal area removal** for a standard 2-competitor-per-Crop-Tree first thinning.
* **Plain Language & Clean Live Screens:** Use everyday forestry terms on screen (always calling extraction corridors **racks** and **extraction racks**), keep internal calibration notes in docs/specs, never grade players on one "right" thinning cut, and never offer clearfelling.
* **Agent-First Execution — No Manual Multi-Step Runbooks (Locked 2026-12-21):** Never hand the owner lists of manual shell commands or multi-step copy-paste instructions for tasks an agent can execute. Default to **one single self-contained agent handoff** that runs the full workflow end-to-end (file transfers, verification, diagnostics, docs updates, and encrypted `request_secret` password cards whenever `sudo` is legitimately required). Only involve the owner for genuine product/scope/safety decisions, physical hardware actions, browser-only UI clicks with no API, or entering a secret inside an encrypted prompt card.
* **Locked Autonomy & Workflow Upgrades (T3 Code Audit, 2026-12-30).** From late October to 25–30 December, median productive run time rose from 21 minutes to 38 minutes. Runs lasting 90 minutes or more rose from 6% to 30%, and hung waits fell to 0%.
  * Queue 2–3 independent tasks per packet on each machine when available. Give each a separate branch and fresh cross-family review. Park blocked work and continue.
  * Fix all related cases in scope together. Allow at most two repair rounds per task across all reviews. If still unapproved, park and report.
  * The owner pre-approved automatic merges of **APPROVED non-visual work** into its shared integration branch when all gates pass and there are no conflicts. Always hold visual work and `main` for owner review.
  * Run the free-space pre-flight at task start. Keep 20 GB free on the laptop and 18 GB on the Fedora Unity host. Below the floor, use automatic reclaim only for finished worktrees that pass all five safety checks in the quick card. Stop once the floor is reached.
* **Locked Anti-Drift Working Rules (2027-01-01).** These add to the rules above. No safety rule, review gate or owner hold is removed.
  * **Scenario 1 Focus Lock.** Work goes to Scenario 1 until the owner accepts it from start to finish: its Stand Map, its 3D walk, and the shared engine, saves or Woodland Builder parts it needs. Park other ideas in Section 4. Only the owner lifts the lock or dispatches other work.
  * **Deep Queues of Tiny Tasks & Shift Staging.** Split work into small tasks that can each be built, checked and reviewed alone, and queue enough of them to fill an unattended shift. Gather a shift's approved work on a staging branch or playtest build so the owner can play it together. Staging is not approval to merge into a shared branch.
  * **Real-Path Verification.** Check a change along the route the player takes: real screens, real local server, real engine and a real save. Reproduce a reported fault there before fixing it. Never inject progress or hand-edit state to get a pass. Name every stand-in and list what was not tested.
  * **Automated Scenario 1 Golden-Path Gate.** Any change that can affect Scenario 1 on the Stand Map must pass `Tools/MultiRackSitkaP1Lab/tests/stage3-checkpoints/golden.mjs` before it joins `integration/2d-sim`. It plays Year 0 to Stage 3 in about 25 seconds. A failure blocks the merge. Update it only for an intended change to the lesson route, never to hide a fault. It does not cover Stages 3–4 or the Unity walk.
  * **Voice-Dictated Playthrough Copy Workflow.** The owner plays Scenario 1 and dictates wording changes. An agent writes them up as proposed edits in the offline Copy Editor, and the owner approves the exact words before they go into the game. Scenario 1 card wording stays frozen otherwise.
* **Active Model & Effort Routing (Updated 2026-12-25):**
  * **Standing Rule:** Keep coordinating (read-only), building, and fresh-thread cross-family independent reviewing strictly separate at **standard speed (no fast mode)**; never use Claude Sonnet 5.5; start tasks at medium or high effort (never extra-high by default), escalating to a stronger model rather than pushing a lighter model to extra-high.
  * **Current Cross-Family Lineup:** **Claude Opus 5.6** (medium read-only coordinator, high builder) paired with **GPT-6.3 Astra** (medium fresh separate read-only reviewer; or high builder with Claude Opus 5.6 medium reviewer on quota failover or offline TreeGen workshop tasks). Every commit carries an `Executed-By: <provider/model/effort>` provenance trailer.
  * **Effort Barometer (Added 2026-12-25):** Use `medium` for combines, docs syncs, read-only audits/status checks, CSS/wording tweaks, and exact-fix repairs; use `high` for feature builds, saves, simulation math, geometry, Unity/Blender, regression-proof tests, and unknown-cause debugging.
* **Parallel Independent Lanes, Minimum Testing & Single-Integrator Combines:** Run non-overlapping lanes cleanly across engine, 2D/2.5D screen, Windows launcher, 3D Unity walkthrough, and offline 3D asset workshops; combine reviewed work onto `integration/2d-sim` or `integration/unity-3d` strictly one piece at a time (`--no-ff` by exact SHA; never merge review or audit branches); run minimum necessary targeted checks (using GPU rendering `CCF_ANGLE=gl` and `timeout 180s` for WebGL checks); and bundle single-writer GitHub syncs whenever this roadmap updates.
* **Host Environment Strategy (Updated 2026-12-31):**
  * **Primary Desktop (Fedora Linux):** Unity `6000.6.0f1`, 3D builds, walk verification and performance measurements.
  * **Dedicated-GPU Linux Laptop:** Headless 2D builds, browser verification and Scenario 1 end-to-end audits. Keep offline Blender and TreeGen workshops separate. Cleanup on 2026-12-25 freed ~74 GB (System SSD 42 GB free, Files 63 GB free, Videos 225 GB free for monthly transcript archiving); Claude history retention extended to 365 days and memory index trimmed from 25,593 to ~6.4k characters.
  * **Windows Laptop (~3.4 GB usable RAM):** Reserved for lightweight native Windows launcher checks, desktop smoke runs, playtesting, and sequential docs/audit work (keep heavy builds and browser suites on Linux). Driver Support One was uninstalled on 2026-12-25; its driver service is gone and only an inactive `JitDriver.sys` file remains.

---

## 2. Current State (as of 2027-01-01)

### Completed & Submitted — Unity Fellowship Milestone
* **Unity Fellowship Application Submitted (2026-12-18):** Submitted ahead of deadline with Windows Prototype **B14** (frozen until early-2027 judging), unlisted 3-minute YouTube gameplay video (frozen), and 4-page GDD & Roadmap PDF aligned with winter playtests, spring 2027 Steam Early Access, and February 2028 1.0 Windows release.

### Combined & Live on the Shared 2D Stand Map & Launcher Branch (`origin/integration/2d-sim` @ `256c451f4` plus this docs update)
* **Core Foundation Through v1.83:** 50-year Scenario 1 arc, multi-rack engine (14.0 m clearance, 4.0 m extraction racks), five-lens workspace, Woodland Builder parity, sunny-day daylight, 3D woodland trio (Beech/Oak Pass 5, Sitka Pass 7) + 2.5D Sitka/Oak/Beech variations, Earth-and-Stone hedgerow banks, Spring Blossom Hawthorn, Built-In Stands Save v3, Live 3D Tree-Marking Bridge, all-racks map summary, hybrid Scenario 1 tutorial, Pass 1 + Pass 2 (246-tree Scenario 1 v2 starting stand, trait-driven Sitka visual forms, Wolf/Habitat separation, structural Extend Treatment), Local Survey / Drone-LiDAR import UI, deer stem-form damage engine hook, all six botanical Tree Inspector portraits, Windows settings-persistence fix (`8a9a71c5`), Windows quick-reopen folder-lock fix (`c5ee6032`), and Scenario 1 Continue / Stage 4 lesson card / Inspect Cell contrast fixes (`571b5639`, owner-accepted with rare startup-hang known issue; needs live Windows check during next package test).
* **One-Page Agent Rules Card (Combined 2026-12-25, Docs-Only):** Live in merge `24c4b8dd` (`docs/agent-rules-card-20261225` @ `5b9fac4d`, independently **APPROVED** by GPT-6.3 Astra @ `1a134ba6`, zero blockers) — cuts startup reading by ~86% (56,760 → 7,837 chars; card 4,327 chars) while keeping every safety rule intact. The 3D branch now has the same card and short task list (merge `a90f1860`), and the Drive mirror generator on both branches includes the card (`9ffd573f`).
* **2D UI & Tutorial Polish Combines (2026-12-25, Approved & Combined):** Extend Treatment inspection fix and Work Plan *Compare with proposed* button (`ce5f07f12`), Review Snapshot readability check and Rack 1 draft card wording (`b5b0f96f8`), and the *"Go to Rack 2"* draft review button label (`e987d1bc6`).
* **Scenario 2 Stage 3 — Sloped Hillside Engine (`working-mixed-forest-v2`, Approved & Combined 2026-12-25):** Combined at `7da86c9d760d6acf17bc748ecb466525d6cfd154` (independently approved in review `fb971fdc1442e5815a46f105616ff90b21dd4ae2`). Places Scenario 2 on a made-up hillside falling east and south (~11.3 m relief) with drier upper ridge Scots pine pockets, moister lower-slope sessile oak and European beech pockets, Sitka spruce across the rest, two 4.0 m cleared starting extraction racks (20 m and 40 m from the west edge) with slope access readouts, `GET api/multi/scenario-two`, and mixed-save block consistency checks. Version 1 (`working-mixed-forest-v1`) and Scenario 1 remain untouched.
* **Scenario 2 Stage 4 — Playable Screen, Guided Lessons & Immediate Playtest Access (Approved & Combined 2026-12-25):** Combined at `837a6786`. Unlocks both Scenario 2 and the Woodland Builder on a fresh profile while preserving earned unlocks; launches `working-mixed-forest-v2` from Scenario 2 entry points while still treating v1 saves/woodlands as Scenario 2; renders server-supplied elevation, contours toggle, slope, moisture, exposure, starting racks' access, systems, and made-up woodland disclosure in existing panels without JS forestry/terrain/cost math; and adds three live Scenario 2 guided lessons (uneven ground & extraction racks, balancing faster conifers against slower broadleaves, and mixed-species timber sorting, quotes & extending only across comparable racks).
* **Stand Map and playtest updates through 30 December.** The 2D view is now called the **Stand Map**. The shared branch includes the revised Scenario 1 Work Plan and tutorial, updated opening pictures, field grass, Scots pine and Sitka changes, and changes to rival selection. Pressing Space once now adds the ticked rivals. A local satellite image and its location file can sit beneath the trees.
* **Survey uploads and backdrop.** The local survey and drone/LiDAR import (`dbaf57e0a`, `72b24ec4e`) accepts field data for inspection. The optional satellite backdrop pairs a local image with its location file (`434bb4819`). Later merges corrected blank survey provenance and the rack walk test (`e9d962cce`) and added a survey elevation grid (`d453fab8b`).
* **Opening and lesson copy.** The opening quote gained a darker backing. The unified offline Scenario 1 editor covers both map and walk cards and exports proposed wording for review (`418ce94c8`).
* **Reliability and housekeeping.** Tab waits for a Crop save, comparison closes after a guided half, the upload reader limits row width and the browser tests follow the current lessons (`f8ecdf3a3`). The reference rule and roadmap v1.88 landed in `1cf947268`. The blocking Unity gate and its method and stale-lock checks landed in `76406e9ec` and `3f40e1b1e`. Quick Mark and Node test repairs landed in `adcad8637`.
* **Stand Map on 31 December.** F cycles from Off to Crop to Habitat and back to Off. Advance Year offers to carry out the plan, discard it or return to it. The first Execute speed change reduced duplicate drawing (`3d90e59f1`).
* **Stand Map on 1 January 2027.** All approved by fresh independent review and combined.
  * **Candidate Overlays & Stage 1 Gate (`05782288b`).** Crop Tree and Habitat Tree candidate rings stay visible when guidance runs out or a panel covers them. Stage 1 cannot be finished or skipped past without the required marks.
  * **Fast Work Plan discard (`6c739f8ac`).** The whole plan is discarded in one request. Discarding 60 Fell orders before a skip took about 0.3 seconds, down from 4.7, in a local headless test. Five older Extend and Compare browser journeys were updated to the current lessons.
  * **Survey pin and bottom bar (`3b5fb19d4`).** `Inspect Cell` sits beside the lenses, the walk marker uses the Survey pin and `Clear pin` is gold. The owner allowed a wording exception for two Scenario 1 map cards (`look-around` and `follow-up`).
  * **Small wording and layout fixes (`8635fbc8c`, `75029daf2`).** On-screen text no longer names the removed Select Tree button, and the compass clears the bottom bar at 1024 × 768.
  * **Dual Stage 3 Playtest Checkpoints (`256c451f4`).** Saved games has a Playtest Checkpoints section. Start at Stage 3 from the built-in Year 8 woodland or from a separate personal checkpoint. The built-in one was made by playing Stages 1–2 through the real engine. Not yet tested in Unity, on Windows or in a packaged build.
* **Scenario 3 — New Farm Woodland.** The bare-ground establishment engine is combined (`a8090b1e`). Nothing calls it yet and the calibration values are placeholders.

### Combined & Live on the Dedicated 3D Unity Branch (`origin/integration/unity-3d` @ `acaa375c`)
* **Dedicated 3D Integration Branch Active (`origin/main` Untouched at `bdeb6a32`):**
  * **3D Round 3 Core Gameplay & Field Tablet Pass** + **3D Regeneration Step A (Seedlings & Woodland Floor Cues)** + **3D Scenario 1 Performance Optimization Sweep & 2-Cell Floor Fallback Fix** (`10ae0c8b`).
  * **3D Playtest Repairs (`8956a3b0` — APPROVED by GPT-6.3 Astra):** 3.5 cm uniform non-fading crown-radius ground rings (far flicker cut ~50% while walking), competitor rings persist while marking a Crop Tree, cleaner walk daylight with less haze and better contrast (508/508 tests, 6/6 walks clean).
  * **3D Scenario 2 Mixed-Woodland Asset Packs (`b2d8610b` — Approved & Combined 2026-12-25):** Merged `feat/unity-3d-scenario2-asset-packs-20261225` adding Scots pine, downy birch, common alder, dedicated Habitat oak and beech models (with seated bark fungi/hollows and height/origin fixes), deadwood, shaped brash heaps, rounded hedge ends, open entry gate, rack dressing, light-placed understorey shrubs, and a steep-angle low-mark raycast fix.
  * **Uneven Ground & Sloped Walk (`acaa375c`).** The Unity walk follows hills from the engine’s elevation grid. The guide wording has been updated.
  * **3D Codebase Audit (Unmerged Reference Branch `4f9debda` — Never Merge):** Logged top reliability leads: 3-in-482 start-up crash (needs time-boxed crash-dump capture), cancel-and-reopen rack lock race (needs small 2D + 3D fix), sunlit-gap FPS / single 1.16 s stall, brief stale tablet competitor advice after clearing a Crop Tree, and walk-camera-only scope for the depth-first speedup.
* **First-Person Hand Attachment:** The spray canister and Field Tablet hand wiring was merged into `origin/integration/unity-3d` in `334cfe6a6`.
* **3D Spatial Woodland Audio:** Remains **parked** for human-curated or field-recorded Irish woodland audio.

### Unified 3D player, ready for final playtest (1 January 2027)

The approved unified 3D player is on the Fedora desktop in `~/ccf-builds/Unified3D-20270101/`. It was built from `4cb88cd4d` and published as `origin/feat/unity-3d-tree-inspector-option1-20270101` at `5e1b44383` (review `7aaf20c15`, approved). It includes every branch in the table below, the 31 December sky, tablet, planting spade and map pin work (`93c1ca211`), the loading screen fix (`d7f817e81`) and matching Tree Inspector tiles. It is not merged into `origin/integration/unity-3d`; that waits for the owner's playtest.

### Unmerged 3D work on Fedora, checked 31 December

These branches share work. Each row includes the earlier rows by Git ancestry. None of these tips is in `origin/integration/unity-3d`. Use the latest reviewed combination for playtesting and keep the shared build separate until owner review.

| Branch under `origin/feat/unity-3d-` | Tip | Work included |
|---|---|---|
| `floor-and-tablet-combined-20261228` | `8c12e3fab` | Scenario 1 Fixes 3 (`68c70188d`), Trunk Moss (`9684229f3`), Tablet/Waypoint/Inspector (`94c8bd1a9`) and Forest Floor Overhaul V1 (`3e07260b2`) |
| `combined-playtest-20261229` | `33a28cdc1` | Fixes 4 (`27e3d0532`), tree structure and field record changes |
| `cleanup-hud-sitka-sky-20261230` | `5b378e3ed` | Tablet controls and lighting passes. The top-right Tutorial Steps box and separate Stage Objectives checklist returned. The walk restores the earlier Sitka crowns and bark, keeps the lower dead branches, perimeter rows and muted poles, and lifts the overcast sky halfway. |
| `walk-planting-compass-combined-20261231` | `3d33e15cd` | Walk planting and polish (`ef881acbf`) with the compass and tablet controls (`735bfc30a`) |
| `field-journal-hud-20261231` | `6d148b4fa` | Field journal and walk display |
| `understorey-pack-import-20261231` | `d61c43701` | Understorey pack on top of the journal work |

The matching 2D walk planting changes (`8b75fac7b`) are in `origin/feat/multi-2d-bridge-hud-figures-20261231` (`22b7c2639`). Neither tip is in the shared 2D branch.

### Completed Audits (2026-12-25 — Zero Repo Edits)
* **30-Day History & Slow-Tooling Audit:** Identified top time/token savers (ending repeat repair rounds, browser timeout + GPU fail-fast guard, replacing polling loops with background jobs, one-step worktree setup + known-paths card, and trimming startup context).
* **Read-Only 2D Dead-Code Audit:** Confirmed codebase is clean (427 lines / 24,582 bytes verified safe by GPT-6.3 Astra, plus 3 MB of unused intro images approved for post-packaging removal, and one real browser rule leak where competitor strength in `turntable.js` duplicates `PlayerCompetitionDiagnostics.cs`). Temporary desktop clones cleared.
* **Read-Only Parked Housekeeping & Stale-Docs Audit:** Confirmed 6 parked sub-items and 4 roadmap entries already fixed (dropped below), surfaced the `R-01` two-step 2D click race, and confirmed the Common alder spot-clear fix (`04b4a75a`) is not yet on either branch (earlier review returned `NEEDS CHANGES`).

### Offline Asset Workshop & Experimental R&D (`~/CCF-Asset-Workshop/` — Zero CCF Repo Edits)
* **Step 3 3D Planting Art Pack — Owner-approved offline.** The owner accepted the pinch at the left elbow because it stays off camera.
* **TreeGen v2.24.0 Ten-Template Offline Pilot (APPROVED 2026-12-24):** Bounded offline pilot comparing 10 native `.treegen` templates (seeds 334 & 335 for Sessile oak, European beech, Downy birch, Common/Black alder, and Sitka spruce; ~100 MB native budget) against existing CCF controls across Gates 1–4.
* **Sitka Growth & Distant Projected Shadows Experiment:** Strictly experimental in the offline lab (purely visual; never feeds back into canopy light, growth, or saves).

---

## 3. Active Priority Queue (As of 2027-01-01)

**Scenario 1 Focus Lock applies.** Next is the owner's final playtest of the unified 3D player with the current Stand Map. Scenario 2, Scenario 3 and other next-wave items below stay parked until the owner lifts the lock.

**Before packaging.** The optional ground pin and its Stand Map buttons are combined. Review the matching bridge and stacked walk changes together before choosing the Windows build. The packaging and longer-term priorities below carry forward from v1.88.

1. **Fresh Unified Windows Scenario 1 Package & Native Playtest:** Package the shared 2D and Unity branches listed in Section 5 cleanly (keeping archived B06–B15 builds and separate save folders untouched) and playtest natively on Windows:
   * Verify **Continue Scenario 1** on Windows.
   * Verify **Auto-switch to Fell** persists across desktop reopen.
   * Verify quick close/reopen without *"The map couldn't open"*.
   * Walk the updated 3D Scenario 1 stand (3.5 cm crown rings, competitor persistence, cleaner daylight, seedlings/floor cues) and check for any leaf/bark flicker.
2. **Reliability & Tooling Quick Wins:**
   * **2D + 3D Reliability Pass:** Fix the `R-01` two-step Stand Map click race (plus `F-04` Spot Clear lock, `R-04` salvage Remove, `R-02` check), the 3D cancel-and-reopen lock race, brief stale tablet advice, and the competitor-strength browser rule leak (`turntable.js` -> engine label). Optionally run a time-boxed crash-dump capture for the 3-in-482 Unity start-up crash.
   * **Worktree Setup Script & Browser Guard:** One setup script for `.p0ref`/defaults plus hard browser timeouts and software-graphics fail-fast.
   * **Post-Packaging Dead-Code & Wording Cleanup:** Run the verified C# Engine/API dead-code cleanup (156 lines) and, after Scenario 1 packaging, the Browser UI dead-code cleanup + 3 MB old intro image deletion + remaining quick-win wording/comment fixes.
3. **Forester Review Pack & First-Person Hand Attachment:** Draft the plain-English **Forester Review Pack & First-Time Tester Guide**. The first-person hand wiring is complete (`334cfe6a6`).
4. **Complete Offline TreeGen v2.24.0 Ten-Template Pilot (Zero CCF Edits):** Run the 10-template comparison across Gates 1–4 before any integration decision.
5. **Next-Wave Features (After Scenario 1 Package):** **Scenario 2 (*Working Mixed Forest*) Stage 4** is now combined. Resolve the review blockers on the **Common alder spot-clearing fix** (`04b4a75a`); connect banked **deer stem-form damage & perimeter fencing** into live gameplay; consider any further **Open-Source Satellite Map** controls beyond the local image backdrop (if wanted); and advance **Pure-Engine Realism** (thinning damage, pruning value, mixed-broadleaf crowding).

---

## 4. Parked Housekeeping & Long-Term Roadmap Items
* **Parked 2D/3D/Launcher Housekeeping (Cleaned 2026-12-25):**
  * **What the `R-` and `F-` labels mean:** `R-01` to `R-05` and `F-03` to `F-06` are explained in roadmap v1.82, section 3, item 2 (this file at commit `7dfd1cb8`).
  * **Quick Wins (Bundle Together Later):** Lane D notes 5 & 6 (cancel-approval card sentence + cancelled-walk "nothing felled" wording); *"Execute approved two-rack plan"* wording on 3+ rack stands; stale comment at `MultiApi.Woodland.cs:201`; `R-05` private paths in two Dec 15–16 review docs; closing notes on three already-merged Dec 24 handoffs.
  * **Parked / Optional:** `geometry.js` code split (757 KB — mesh/image data split already done in `628b6f899`, code split optional); rare infinite-hang local-server startup case + 3 minor notes from `571b5639`; minor late-fault-on-close launcher note from `c5ee6032`; broader unit-test sweep (the two previously failing Node tests, `test-scots-pine-adapter-readiness.mjs` and `test-camera-controls.mjs`, were updated in `5a7baffa`); optional beech idle preload; server-side ~300 ms 5-rack Money payload (~1.1 MB) & unread Money fields; `R-03`, `F-05`, `F-03`, `F-06`, tab helper; timing the updated 3D walk on the normal desktop.
* **Commercial Texture Licence Clearance:** Formal sign-off on commercial foliage/bark texture licences remains pending before Steam Early Access.
* **3D Spatial Woodland Audio:** Held for human-curated commercial/field recordings or first-party Irish woodland recordings.
* **Longer-Term Vision:** playable Scenario 3 (*New Farm Woodland*), mixed-species planting layouts, terrain/elevation/contours, progressive hydrology/streams/bridges/paths/roads, expanded tree library (including fruit & nut trees), community tutorial/language packs, Drone-to-Field Living Marteloscope pipeline, side-by-side woodland comparisons, large-estate scaling (10,000+ trees), and Unified Single-Engine 3D World.

### Universal Real-World Woodland Capture Blueprint — *Bring Your Own Woodland*
* **Start with the property.** Map its boundary in the right geographical location and lay it over the real terrain. The plan should work for any mix of species and ages, on sites of 0.5–500+ ha, including steep, wet or rocky ground. *Row Barcode* and *Rack Census* are optional shortcuts for plantations.
* **Divide the woodland into comparable areas.** Group ground with similar slopes, wetness, species and age structure. Choose ground plots in each group so a survey of one part of the wood is only applied to similar ground.
* **Combine evidence at different scales.** Use satellite and airborne images and historical records for the wider picture, then check against ground plots. For more detail, add a camera drone or a DIY ground scanner built around a Livox Mid-360 (about €1,500). Extract measurements directly from the survey data. Gaussian splats are optional.
* **Show what is known.** Record whether each tree is known to exist, the evidence for the terrain, confidence in species identification and uncertainty in each map tile. Label each record `Observed` (seen or measured), `Inferred` (estimated from other evidence), `Reconstructed` (rebuilt from earlier evidence) or `Missing` (no evidence available).
* **Open bottlenecks.** Blank CSV provenance currently defaults to `Observed`. Keep missing evidence explicit. Feed surveyed elevation into the terrain grid separately from `z_m`, which measures horizontal position. To move beyond the 3,000-tree cap, index trees by map tile.

### Landscape, Access & Recreation
* **Distant Irish landscape.** Add an Irish landscape backdrop on the far horizon in a later 3D pass.
* **Mountain Bike Trails, Economics, Management & 3D Riding (Long-Term, Optional)**
  * **Step 1 — Build and manage trails on the 2D Stand Map.** Lay out singletrack loops and place berms, ramps, jumps, rollers and boardwalks. Count the landowner’s hours for hand-cut trails. Price contractor work for machine-built sections and wooden features, including the value of timber kept for construction. Let the slope, ground conditions and Irish rain shape erosion and upkeep costs.
    * During thinning, divert riders, repair rack crossings and allow for roadside deadwood safety clearances. Track optional recreation income or grants that continuous cover forestry (CCF) could help preserve.
  * **Step 2 — Ride the same trail in 3D (Unity only).** Cycle the exact route and features built on the Stand Map and return over the decades as the woodland changes.

---

## 5. Technical Reference (For Developer Handoffs Only)
* **Repository:** `CCF` (`Tools/MultiRackSitkaP1Lab`, `/multi` UI, `Tools/CcfUnifiedLauncher`)
* **Protected `origin/main` (UNTOUCHED):** `bdeb6a324acaf4129c10fb0846faac8b64974360`
* **Live Shared 2D & Launcher Trunk (`origin/integration/2d-sim`):** `256c451f4f1168372cf9e5cc87aedca43da094f6` on 2027-01-01, plus the docs-only v1.90 commit that follows it (prior recorded tips `3d90e59f1efeeb2f7574eee42573b404113fbe68`, `7446a43507aff0820c761228146411d20165320a`, `7da86c9d760d6acf17bc748ecb466525d6cfd154`, `b5b0f96f83a103c26eec3dd2d07580ec7104b8f1`, `05602fbfe7f5141a7580b6dc13e151ab70f6eab8`)
  * Dual Stage 3 Playtest Checkpoints and the Stages 1–2 golden path: `feat/multi-2d-stage3-checkpoints-20270101` @ `c3cbcb3394debfc092e3cf64c321198df71b1d79` (review `c3820ed06dc9d843daf766965d9f2a9be9d9f547` — approved, no repairs)
  * Scenario 2 Stage 3 (sloped hillside engine `working-mixed-forest-v2`), combined in merge `7da86c9d760d6acf17bc748ecb466525d6cfd154` (review `fb971fdc1442e5815a46f105616ff90b21dd4ae2` — approved)
  * Scenario 2 Stage 4 (screen, guided lessons, open playtest access): `feat/multi-2d-scenario2-ui-and-open-access-20261225`, combined in merge `837a67863c6f4f61640952eb6cd8648adc689874` (review `986eb585f76d4daba1bfcc689f85c3e478a4b440` — approved)
  * "Go to Rack 2" button label fix, combined in merge `e987d1bc6` (`a007686c6`); Review Snapshot readability & Rack 1 draft card wording, combined in merge `b5b0f96f8`; Extend inspection & Work Plan Compare (Sub-Job 2C), combined in merge `ce5f07f12`
  * Agent rules card, combined in merge `24c4b8dd0e321763f9c25cd202f4d2950c923c28`: `docs/agent-rules-card-20261225` @ `5b9fac4d8c58748bd22a43eb9b0f2e1b31b1264f` (review `review/agent-rules-card-20261225` @ `1a134ba64d302daf71f7eb54c8f38c8a4b2c85bc` — GPT-6.3 Astra `INTEGRATION DECISION: APPROVED`)
* **Live Dedicated 3D Trunk (`origin/integration/unity-3d`):** `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1` on 2026-12-31 (prior recorded tips `b2d8610b4105d72b3f55c89a3fba2ac5db0c87f0`, `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e`, `8956a3b043400cfa5ecb18e2806bbe7cea204004`)
  * 3D Scenario 2 Mixed-Woodland Asset Packs merge: `b2d8610b4105d72b3f55c89a3fba2ac5db0c87f0` (`feat/unity-3d-scenario2-asset-packs-20261225`, approved)
  * 3D Playtest Repairs merge: `8956a3b043400cfa5ecb18e2806bbe7cea204004` (approved feature `6b219256f3af12b56c0374f0821c1221e1fbb8d3`, review `bd172254c3c300596945cab7d427156479c3986e`)
  * Unmerged 3D Codebase Audit reference branch (NEVER MERGE): `4f9debda567f330b028d1d7b5fc999fc42b88923`
* **Offline TreeGen Workshop Reference (No CCF Repo Edits):** `~/CCF-Asset-Workshop/procthreetree-eval-20261224/` (TreeGen v2.24.0, ProcThreeTree `ffd1b960b3c9f81afe7bac006042e3b5f5ddf658`, active pilot subfolder, external revision unverified in this repository)
