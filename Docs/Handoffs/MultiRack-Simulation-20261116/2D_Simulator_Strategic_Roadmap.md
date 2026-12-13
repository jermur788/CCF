# CCF 2D / Shared Forestry Simulator — Strategic Roadmap (v1.59)

**Status:** Working Strategic Roadmap (Updated 2026-12-13)
**Maintainer Role:** 2D Overall Strategy Manager / Delivery Manager
**Audience & Tone:** Plain, everyday forestry language with clear descriptive task names; exact file paths, SHAs, and code details belong in developer handoffs and integration records.

---

## 1. Product Vision, Scope & Guardrails
- **One Shared Forestry Engine, Complementary Views:** Keep the 2D simulator grounded in the shared pure-.NET forestry engine while keeping the 3D Unity project (`Assets/`), main branch, protected 3D reference stands (`Compact30`, `Legacy40`, `Enlarged80`, `Reference Future v1`), and frozen simulation baselines untouched.
- **First Player Build Scope — Scenario 1 + Matching Woodland Builder:** The first build shared with players pairs **Scenario 1** (*Transforming a Sitka Plantation* — 50-year continuous-cover journey) with a **Woodland Builder** that provides the **same features, same three tree assets (Sitka spruce, Sessile oak, and European beech), and same abilities** as Scenario 1 across **different plot sizes and rack counts**, rather than locking players into a single plot geometry once they unlock free play.
- **First-Time Tutorial & Permanent Woodland Builder Unlock:** When a player installs and opens the simulator for the very first time, they go through the tutorial once first; once they complete the tutorial once, the Woodland Builder unlocks permanently and remains available every time they launch thereafter.
- **Locked Default 3D Asset Rule — Highest-Quality Single Tier, One Model at a Time:**
  - Always use the **highest-quality interactive model** as the single default at every zoom level in the 2.5D stand view—do **not** build, pack, or wire lower-quality mid-distance or far-distance detail tiers.
  - Build and refine **one model at a time** in isolated offline workshops against locked **Sitka spruce Pass 5** as the visual yardstick so all effort goes into bark, branching, overcast Irish colour harmony, and deep internal crown shadows.
  - Only revisit multi-tier distance downgrades much later if genuinely higher-detail close-up models are created or if live testing on large stands shows real frame-rate trouble on integrated graphics.
- **Locked First-Thinning Framework Calibration (2026-12-13):** Preserve realistic **5–7 m Crop Tree framework spacing** with local area-coverage fallback so stands have no wide empty patches. Target the **~15–20% basal area removal** band for a standard **2-competitor-per-Crop-Tree** first thinning, while keeping a **1-competitor-only** pass as a valid lighter thinning (~7–12%).
- **Plain Language & Clean Live Screens:** Use everyday forestry terms on screen (always calling extraction corridors **racks** and **extraction racks**), keep internal calibration labels and academic caveats in documentation/specs rather than live UI clutter, never grade players on a single "right" thinning cut, and never treat provisional starting heuristics (such as **Extend Treatment** / sample-rack extrapolation) as final decision models.
- **Parallel Independent Lanes, Minimum Testing & Single-Integrator Combines:** Run non-overlapping lanes cleanly across engine, screen/tutorial, and offline 3D asset workshops, review on a separate fresh read-only thread before merging, use minimum necessary targeted checks, drop obsolete save-migration overhead, and bundle single-writer GitHub syncs when the roadmap updates.

---

## 2. Current State on the Shared 2D Branch
- **Combined & Live on Trunk:**
  - **Wave 1 & Intro Artwork V3b:** Smart Crop-Tree candidate pocket capping, Stage 1 playtest & tutorial polish, autumn transition intro artwork, and opening-screen rules.
  - **Universal Multi-Rack Clearance & Entrance Lock:** Enforces a **14.0 m minimum management-rack width**, creates N − 1 tree-free 4.0 m extraction racks for N planted racks across valid rectangular woodlands (30–120 m, 2–8 racks), aligns entrances deterministically, and dynamically caps Woodland Builder rack sliders.
  - **Local Survey & Drone-LiDAR Uploads (Part 1 Pure Engine Readers) & Everyday Landscape Features (Part 1 Pure Engine Rules):** Pure-engine readers and landscape placement/exclusion rules live on trunk.
  - **Stand Inspection Upgrade (Wave 2) & Stand-View Tidy-Up:** Seamless in-stand inspection, keyboard/mouse shortcuts, solid candidate rings, and all-racks angled stand visibility.
  - **Extend Treatment (Sample-Rack Extrapolation Part 2) + Scenario 1 Replica Preset:** Rack-to-rack thinning extrapolation and free-play Scenario 1 Replica preset live on trunk (with provisional starting rules clearly marked for future refinement).
  - **Woodland Builder Parity & Permanent Tutorial Unlock:** Combined cleanly onto the shared 2D branch (with the stale Roadmap row label tidied during combine). Minor carry-overs: narrow cancel-discard deferred-start edge case (logged for later polish) and older Scenario 2-era browser drivers held for the single post-combine test update.
  - **Initial Broadleaf Pass 3 Integration:** Sessile oak Pass 3 and European beech Pass 3 are on trunk for testing; live playtesting beside Sitka spruce Pass 5 showed both look too bright, flat, and cartoonish, triggering dedicated Pass 4 rebuilds offline.
- **Active In-Flight Lanes (Two-Device Live Playtest Sprint):**
  - **Candidate Crop Tree Spatial Coverage & Thinning Reach (Engine Only — Desktop):** Local area-coverage fallback ("best of a bad bunch" in empty patches) and relaxed neighbour spacing exclusion implemented on its feature branch; owner confirmed keeping 5–7 m spacing and the 2-competitor 15–20% basal-area target. Awaiting final reviewer sign-off before combining.
  - **Playtest UI, Settings, Work Plan & Stage 1/2 Fixes (Screen & Tutorial Only — Laptop):** Running Repair 2 + focused re-review to bundle:
    - Global removal of the yellow **"NEXT"** pillbox above highlighted controls.
    - Saved **Brightness** and **Stand Inspection Contrast** sliders in Settings (default background-tree opacity set to **0.15**, 10 percentage points lower than the 0.25 baseline).
    - Fix for the **Work Plan** tab lockup when clicking a Crop Tree—preserving felling disposition (*Keep for use*, *Leave as deadwood*, *Sell & Extract*) and worker choice (*Landowner* vs. *Contractor*) when returning an approved plan to draft, plus an **Edit plan** button.
    - Rebalanced **Stage 1** (complete Year-0 first thinning including the restored **~20% basal area** removal prompt before skipping 4 years) and **Stage 2** (pointing *Then vs. Now* to **History** instead of **Learn**, and focusing on growth review and follow-up thinning around existing Crop Trees so it never soft-locks).
  - **Offline 3D Broadleaf Pass 4 Overhauls (Matched Against Sitka Spruce Pass 5, Highest Quality Only):**
    - **Sessile Oak Pass 4 (Desktop):** Woodland-grown and open-grown oak rebuilt with muted overcast Irish greens, deep dark inner crown shadows, visible woody boughs, and crisp photo-scanned oak foliage.
    - **European Beech Pass 4 (Laptop):** European beech rebuilt with muted woodland greens, layered horizontal foliage plates with dark shadow crevices, smooth silver-grey bark, and crisp photo-scanned broadleaf sprays.
  - **Tree Inspector Mini-Illustrations (Local A · B · C Preview — Desktop):** 24 Sitka spruce and Sessile oak illustrations wired locally behind a temporary **A · B · C** switcher (default B), awaiting owner visual sign-off in Microsoft Edge before authoring matching European beech illustrations and removing the switcher.
- **Queued Immediately After Active Combines:**
  - **Single Post-Combine Test-Suite Update Pass:** Once **Playtest UI & Tutorial Fixes** combines (resolving routine overlap on shared screen/tutorial files with Woodland Builder Parity), update the older browser test drivers once (Scenario 2-era lock card + updated Stage 1/2 & UI checks) and fix the Linux system dotnet fallback in the two API test scripts.
  - **Single-Writer Roadmap v1.59 GitHub Sync:** Commit **v1.59** onto the shared 2D branch in the next single-integrator combine.

---

## 3. Parked & Future Roadmap Items
1. **Large-Stand Quick-Marking Helper:** Optional one-click helper for larger multi-rack woodlands outside the opening tutorial.
2. **Closer Mist Horizon & Countryside Detail Polish:** Pull distant mist closer so fewer outer fields are drawn and rendering budget supports richer nearby hedgerow/field detail.
3. **Later Scenarios & Systems:** Scenario 2 (*Working Mixed Forest*), Scenario 3 (*New Farm Woodland*), upload UI/save wiring, community tutorial/language packs, Drone-to-Field Living Marteloscope pipeline, and future 2D/3D convergence.

---

## 4. Changelog
- **v1.59 (2026-12-13):** Recorded the clean combine of **Woodland Builder Parity & Permanent Tutorial Unlock** (plus Stand Inspection Wave 2, Extend Treatment Part 2, Scenario 1 Replica, and initial Broadleaf Pass 3 on trunk); logged the live playtest findings and active four-lane two-device sprint (**Candidate Crop Tree Coverage** with locked 5–7 m / 2-competitor 15–20% BA ruling, **Playtest UI & Tutorial Fixes** in Repair 2 with saved Brightness & Stand Inspection Contrast sliders at 0.15 default, and offline **Sessile Oak Pass 4** / **European Beech Pass 4** rebuilds calibrated beside Sitka Spruce Pass 5); noted the local **Tree Inspector Illustrations (A · B · C)** preview awaiting live Edge pick and queued the single post-combine test-suite update pass.
- **v1.58 (2026-12-12):** Locked the permanent 3D asset default: use only the highest-quality interactive model at every zoom level (no mid- or far-distance lower-quality tiers built or wired) and build/refine one model at a time in offline workshops.
- **v1.57 (2026-12-12):** Locked the first-player-build scope to pair **Scenario 1** with a **Woodland Builder** sharing the same features, three tree species (Sitka spruce, Sessile oak, European beech), and abilities across different plot/rack sizes, with a required first-launch tutorial that permanently unlocks the Woodland Builder once completed for all future launches.
- **v1.56 (2026-12-12):** Recorded Universal Multi-Rack clearance & entrance lock, Local Survey & Drone-LiDAR Uploads Part 1, Everyday Landscape Features Part 1, Wave 1 + Intro V3b + Sitka Pass 5 comparison preference, Wave 2 & **Extend Treatment** / **Scenario 1 Replica** status, and bundled single-writer GitHub sync.
- **v1.55 (2026-12-11):** Logged Wave 1 playtest polish items and parked post-Demo-1 enhancements.
