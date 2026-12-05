# CCF incident recovery — result — 2026-12-05

**Overall status: PARTIAL — Phase 0 COMPLETE; Phase 1 BLOCKED (no healthy writable storage); Phase 2 COMPLETE for every read-only/non-disk route; Phase 3 BLOCKED (depends on Phase 1 + owner approvals). Production HOLD remains. No Manager release requested or implied.**

Packet: `Docs/Handoffs/Incident-Recovery-20261205/MANAGER-ONE-SHOT-RECOVERY-PACKET.md` at `d03d6000c4911720b68028619d927af199c18be3` (read in full before acting).

## 1. Accountability, host, claim

| Item | Value |
|---|---|
| Recovery lead | Claude Opus 5.5 (`claude-opus-5-5`), provider instance `claudeAgent`, T3 thread "WSL Disk Incident Damage Assessment" (the independent assessor's existing thread; not the destructive or cleanup thread) |
| Host | `DESKTOP-DL1BQI7`, Windows 11 Pro 10.0.26300, non-elevated session |
| Owner | repository owner (product owner); one-shot instruction received 2026-12-05 ~07:51Z |
| Lease / claim | Recovery-lead claim on host DESKTOP-DL1BQI7 from ~07:51Z, single writer to NEW recovery destinations and to this docs branch only. No Unity lease. No other lane released or claimed. Live coordination boards NOT rewritten (no grant). |
| Delegates | None used. No destructive delegate existed. |
| Physical recovery root | **NONE — BLOCKED.** No owner-approved healthy independent storage attached. Small interim evidence staging (≈0.4 GB, text/DB copies only) exists under the assessor's T3 scratch directory on C:; this is **not** an approved recovery root and is listed only for traceability. |

## 2. UTC timeline

| Time (UTC) | Event | Source |
|---|---|---|
| 11-23 → 12-04 | 15 × `stornvme` Event 129 (controller reset): 11-23 11:09; 11-27 15:49 ×3, 17:35–17:37 ×4; 11-29 06:57–06:58 ×3; 12-03 12:04; 12-04 23:55–23:56 ×3 | Windows System log (retained from 2026-08-06) |
| 11-29 06:55 | Stale `.git/config.lock` created in the WSL repo (observed 11-30); coincides with the 11-29 reset burst | T3 thread "Documentation Visual Preservation Rule" |
| 12-05 06:39–06:40 | `git worktree add` (IntroLaunchFix) dies with SIGBUS | OpenCode session record |
| 12-05 06:42:43 | ext4 error on `/dev/sdd`; `errors_count=1`; remounted `emergency_ro`; uncached reads EIO | OpenCode session record |
| 12-05 06:43:00, 06:43:16 | Two `git reset --hard HEAD` attempts in IntroLaunchFix worktree — both failed (lock / read-only FS), no effect | OpenCode session record |
| 12-05 07:00:05 | `wsl --shutdown` + restart (owner-authorised in that session); journal recovery; FS rw | OpenCode record, dmesg |
| 12-05 07:00:47 → ~07:05 | Compound PowerShell→`wsl bash -c` string; `$W` expanded empty; `git worktree remove --force /home/jer/` rejected; `git worktree prune -v` pruned one entry; recursive delete of `/home/jer/` contents. Only read-only files survived. | OpenCode record, git error text, journal |
| 12-05 07:17 | Separate cleanup thread ran `git worktree remove` on two clean Windows worktrees (branches kept) | Codex session record |
| 12-05 07:19–07:40 | Independent damage assessment; host evidence copied; incident report written | assessor |
| 12-05 07:39:58 | WSL VM started again by an unidentified client (sessions exited by 07:54) | process start times |
| 12-05 07:54:53 | **Containment: graceful `wsl --shutdown`, exit 0; distro `Stopped`; "no running distributions"** | this recovery |
| 12-05 07:55 → | Phase 1 gate (BLOCKED), Phase 2 read-only recovery, this result | this recovery |

## 3. Phase 0 — containment: COMPLETE

| Check | Result |
|---|---|
| Cleanup threads ("Safe Git Worktree Cleanup", "Git Worktree Cleanup Candidates", "Identify Removable Git Worktrees") | `failed`, settled 07:51Z — not running |
| Cleanup thread "Safe Git Worktree Removal Candidates" (performed the 07:17 removals) | `completed`, idle, no active run, no pending background tasks. **Owner should still close/settle it.** |
| Destructive implementation thread "Intro Error & Frozen Tutorial Launch" | `failed`, idle |
| Other T3 threads running | none except the recovery lead |
| Scheduled tasks matching ccf/t3/wsl/codex/opencode/claude or invoking wsl/git/node | none |
| Agent/build processes (wsl.exe clients, opencode, codex, git, node, dotnet, robocopy) | none at containment time |
| WSL | shut down gracefully 07:54:53Z (rc 0) after confirming no attached `wsl.exe` client and both transient `wslhost` sessions had exited; **not restarted** since |
| Prior removals (07:17) | `C:\Users\hp\.t3\worktrees\CCF\sen-1-597-v2-tuning` and `…\t3-1708803e-d614da16bf048895`. Their branches survive in the Windows clone: `docs/sen-1-597-v2-worn-earth-material-tuning-result-20261116-v1` @ `e59976eeb361e48a7e23fa1019caaf4a0c521568` (also on origin) and `t3/1708803e` @ `04defad6f28c33156cc986dd0685dcb1998073a4` |
| Protected (untouched) | Windows clone `C:\Users\hp\Documents\GitHub\CCF` (no gc.log/gc.pid/index.lock present; only read commands run with `gc.auto=0`); 17 orphan trees `C:\Users\hp\.t3\worktrees\CCF-HP\*`; Phase-0 Unity worktree `C:\Users\Public\Documents\CCF-Phase0-611-Windows`; Temp `ccf*`; T3/Claude/Codex/OpenCode logs; original VHDX |

Not done (owner action): close the idle cleanup thread; T3 IDE auto-restart helpers were not altered.

## 4. Phase 1 — preservation and storage gate: BLOCKED

| Item | Evidence |
|---|---|
| Original VHDX | `%LOCALAPPDATA%\wsl\{da6b64d9-a188-45f8-a0bb-b89d89bf042e}\ext4.vhdx`, **139,398,742,016 B** after shutdown (was 139,400,839,168 B at 07:17 — the restarted VM modified it before containment). LastWrite 07:54:53Z. **Preserved in place, offline, untouched; NOT copied.** No hash taken (a full read is deferred to the imaging step to avoid stressing the NVMe twice). |
| C: | 1.98 GB free of 238 GB (99 % full). No large copies made on C:; no deletion to free space. |
| D: (SD card) | Write-protected (`IsReadOnly=True`, "The media is write protected"); additionally 91 × Ntfs Event 55 index corruption on D: dated 2026-08-06. **Unsuitable.** Not unlocked/formatted. |
| NVMe | KBG30ZMV256G TOSHIBA, WMI Healthy — but 15 controller resets since 11-23 with increasing frequency. **Not cleared.** SMART/reliability counters, dirty bit, chkdsk scan: not run (require elevation + owner approval). |
| Storage-error recurrence since 07:20Z | none observed |

**Required capacity** (single healthy external volume, NTFS or exFAT-on-healthy-media supporting >4 GB files):
master VHDX image 139.4 GB + separate working image 139.4 GB + Windows sources 28.4 GB (orphans 20.31, Windows clone 2.29, Phase-0 worktree 2.65, logs/transcripts/OpenCode 2.2, Temp ccf* 0.60, scratch 0.38) + clean reconstruction ≈15 GB = **≈322 GB minimum; ≥500 GB recommended** (packet preference).

## 5. Phase 2 — inventory and salvage

### 5.1 Counts reconciled

- Pre-deletion inventory (Codex read-only snapshot, 07:02:24Z): **39 registered worktrees** (incl. main) at **35 distinct HEADs**. Shared HEADs: `9ece9c51` (IntroLaunchFix + Scen1Planting-Playtest), `c0fc3484` (DeadwoodRegen + ScotsPine25dCombine), `cc6be7ad` (Surround-Mockup + UiColorCombine), `eb1ee11f` (UI-Floor-Review-R3b + UI-Floor-Sol-R3).
- "24 vs 23": the assessor's tip group listed **24 worktree entries but 23 distinct commits** (`9ece9c51` counted for two worktrees). Manager's "23" is correct for commits.
- Final: **35/35 distinct HEADs accounted for** (Manager baseline 34/35 + `a7c12c85` recovered below). No additional hashes discovered.

### 5.2 Commit disposition (all independently verified on GitHub during this recovery)

| Group | Hashes | Disposition |
|---|---|---|
| Exact remote branch tips (23) | 5ad9d8b5, 9d69b0ea, 0ba4e7c1, 9c76fb27, 14698091, 9ece9c51, 1ef732f4, cd12607d, 7b2a408d, a1f7f796, dc69ea8c, c5fd9cc8, e1c092b3, e72ec21f, a7f632db, b650fcf7, a52db25d, 04fb8e8a, 35eb3c0d, 2538a613, 3cdfea30, cdedf5a2, f93c4fda | **RECOVERABLE from origin** (no action) |
| Ancestors of `integration/2d-sim` @ 9ece9c51 (ahead 0) | c0fc3484 (behind 19), e80f3420 (69), d7bbc804 (34), cc6be7ad (27), 672143f1 (63), 610d9296 (39), eb1ee11f (65), 2981199a (66), e2fcc768 (153) | **RECOVERABLE from origin** — confirms Manager |
| Ancestor of `main` @ bdeb6a32 | cbf3a618 (historical local main, behind 289) | **RECOVERABLE from origin**; object also present in Windows clone |
| Ancestor of `feat/multi-2d-maplibre-adapter-v1` | aac275f3 (behind 4) | **RECOVERABLE from origin** |
| Unpushed local commit | **a7c12c856aa22ef6914f5c2df337a3fa1b709906** `docs(instructions): add documentation and visual preservation rule` on `docs/shared-instructions-visual-preservation-20261130` | **RECOVERED — byte-identical by hash proof** (5.3) |
| Branch ref only | `feat/multi-2d-intro-launch-fix-v1` → 9ece9c51 (zero own commits) | RECOVERABLE (recreate from origin when authorised) |

Map/view25d lane: `c0fc3484` (DeadwoodRegen, ScotsPine25dCombine), `b650fcf7`, `2538a613`, `3cdfea30`, `cdedf5a2`, `a1f7f796`, `dc69ea8c` — all reachable on origin; worktrees were clean (tracked+untracked) at 07:03Z. Lost only ignored build output and `.p0ref/` caches.

### 5.3 a7c12c85 — exact reconstruction

Source: owner request text and the agent's recorded diff in T3 thread "Documentation Visual Preservation Rule" (2026-11-30 10:49–10:54Z). The change inserts a 4-line `## Documentation and visual preservation` section before `## Multi-agent work` in `Docs/Project/instructions/shared-project-instructions.md`, parent `bdeb6a32`.

Proof by recomputation (no repository writes):

| Object | Recomputed | Expected (recorded) |
|---|---|---|
| parent blob | `7c238dab7c9619cc3ea6d2518aa195d5812465bd` | `7c238dab` (diff index line) ✔ |
| new blob | `9780f7af7a989c7cd1547e6ad250617ca0c85473` | `9780f7af` ✔ |
| root tree | `da541fc374a14f94c34535697d54aac6e81cf0d4` | (derived from parent trees fetched from GitHub; every parent tree self-verified) |
| commit | `a7c12c856aa22ef6914f5c2df337a3fa1b709906` | **full 40-hex match** ✔ |

Commit identity `DeepSeek V4.1 Flash orchestrator <jermur788@users.noreply.github.com>`, author/committer time `1796036058 +0000` (2026-11-30T10:54:18Z). The objects can be re-materialised in the clean environment (`hash-object -w`, `mktree`, `commit-tree` with the same env) and will reproduce the identical SHA. **Not pushed, not adopted, no canonical change** — content remains a proposed instruction change pending Manager/owner decision.

### 5.4 Non-Git data salvaged from agent records

Method: read-only extraction of the **last full-content write** for each lost path from (a) the preserved copy of the OpenCode session database and (b) Claude Code transcripts; recorded later edits were replayed only where every edit applied uniquely. Shell-produced files (ledger lines appended by scripts, test logs, build outputs, saves) are **not** captured by this route.

| Category | Result |
|---|---|
| Total lost paths with recorded writes | **460** |
| Recovered last write, no later edits | 446 |
| Later edits replayed exactly (all ops unique) | 11 |
| Replay partial (one op not uniquely applicable) | 1 (`.ccf-orch/r4-rereview/scripts/probe-handedness.mjs`) |
| Edit-only, base unknown → **MISSING** | 2 (`.ccf-orch/evidence/custom-woodland-part2-repair2-20261130/tools/maxdrive.mjs`, `.ccf-orch/standmap-p1-opus/tier1-d4r-run.sh`) |
| ScreenPicker `REVIEW-BRIEF.md` (5,181 B) and `RE-REVIEW-BRIEF.md` (5,009 B) | **RECOVERED (last write, written 17:42:40Z / 17:56:37Z on 12-04, no later edits recorded)** — on-disk identity not independently hash-verified |
| Intro-three-page `REVIEW-BRIEF.md` / `RE-REVIEW-BRIEF.md` | RECOVERED (last write) |
| Scenario 1 surround `Docs/Mockups/2d-scenario1-surround-20261204/` | README, preview-kit.js, preview-options.js, preview.js, vendor/pack-vendor.py RECOVERED; index.html RECONSTRUCTED by exact replay. Generated `vendor/` bundle not recovered (regenerable via pack-vendor.py; verify licence/version). **Never pushed to GitHub** — salvaged copy + `Temp\ccf-surround` outputs are the only sources. |
| `.ccf-orch` scripts, ledger fragments, task folders (UI redesign, intro three, crownui, t1-combine, fullscreen-layout, v25dfs, view25d-review, s2-picker-combine, scen1-planting-combine, etc.) | Largely RECOVERED as last-write content. Append-only ledgers produced by scripts are **partially reconstructable only** from recovered fragment files; no lost ledger events fabricated. |
| Durable ledger `/home/jer/.ccf-orch/ledgers/intro-launch-fix-20261204/routing-ledger.jsonl` | **MISSING** (never written; FS was read-only) |
| Portable routing-ledger fallback | **VERIFIED INTACT**: `C:\Users\hp\AppData\Local\Temp\ccf-orch-emergency\intro-launch-fix-20261204.routing-ledger.jsonl`, SHA-256 `4207D6E841E83CC3D630E568776D8B345903688C46AFB3F68D9AF15CE5E92ACD` (full match); ends 06:47:53Z, before restart and deletion |
| P0 seed `SitkaLab.Core.dll` | **VERIFIED INTACT**: SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` matches the `.sha256` file and `provenance.txt` (`p0QualifiedCommit=a7f41983c2f2f233b8fe999d1a5b10e72bdd2866`, `p0QualifiedTree=f212c8f64fb28b83aa870c7b5b7c72e03051e46a`, `sdk=8.0.133`, 15 recorded input hashes). Original remains in the offline VHDX; one verified copy in interim staging. Not rebuilt. |
| Game saves, verification logs, test fixtures (untracked), `.p0ref/` caches, bin/obj | Saves/logs **MISSING** unless inside the VHDX; tracked fixtures RECOVERABLE from origin; caches/build output regenerable |
| Home dotfiles, git/gh/ssh config, toolchains | **MISSING — do not restore old auth**; reprovision cleanly |

All salvaged bytes are labelled per file in a local manifest (`SALVAGE-MANIFEST.json`, `SALVAGE-MANIFEST.replay.json`, with SHA-256, source, timestamp). They are held in interim staging only, **not committed**, and must be copied to the approved recovery root and reviewed before any use.

### 5.5 Windows orphan worktrees (17) — preserved in place, not yet compared

Located at `C:\Users\hp\.t3\worktrees\CCF-HP\`, 20.31 GB / 111,255 files; `.git` pointers dead. Branch identity from T3 records: `review-multi-2d-scen1-p-4fa0…` → `review/multi-2d-scen1-planting-chapter2-v1`; `…-e3a3…` → `-v1-r2`; `…-7e7c…` → `-v1-r3`; `…-8a00…` → `-v1-r4`; `review-multi-2d-ui-cont-dce1…` → `review/multi-2d-ui-controls-and-floor-assets-v1-r4`; `t3-707c754f…` → `t3/707c754f`; `t3-d11fe941…` → `t3/d11fe941`; `t3-fbd23d4c…` → `t3/fbd23d4c`. Nine (`scen1-planting-chapter2`, `t3-0c3dae0c`, `t3-430fc01e`, `t3-5eadb6ad`, `t3-720de9b6`, `t3-9200610e`, `t3-b5262240`, `t3-d0a4f672`, `t3-f11fdf21`) **UNKNOWN**. Per packet, content comparison against fresh checkouts waits until the trees are copied to the recovery root.

### 5.6 Disk-level forensics

Not attempted. Requires the master + working image on approved storage and owner approval of specialist tooling. With ext4 `discard` enabled, unmapped extents may be unrecoverable; no probability estimate is made.

## 6. Phase 3 — clean environment and qualification: BLOCKED

Blocked on: Phase 1 storage, documented storage clearance, and owner approval of destination and distro installation/import. No new distro created, no clone, no SDK/Node install, no builds or tests run. Tier 1 and Tier 2 gates: **NOT RUN**.

## 7. Protected and untouched

Original VHDX (offline), Windows clone, 17 orphan trees, Phase-0 Unity worktree, all logs/transcripts, Temp `ccf*`, SD card, P0 original. No reset/clean/gc/prune/worktree removal/lock deletion/fsck/chkdsk/TRIM/compact/force-push/unregister performed by the recovery lead. No credentials read, copied or published. No canonical files or live boards changed.

## 8. Required owner actions (consolidated)

1. **Attach one healthy, writable external volume of ≥500 GB** (≥322 GB absolute minimum) and name it as the approved recovery root.
2. Close/settle the idle cleanup thread "Safe Git Worktree Removal Candidates"; do not start WSL; keep the Intro-fix and cleanup threads stopped.
3. Approve (separately) elevated read-only diagnostics after imaging: SMART/reliability counters, `chkdsk C: /scan` (scan only), and review of the 15 NVMe resets. Decide whether a healthy separate host is used for reconstruction.
4. Approve the clean environment: new WSL distro (new name, new VHDX location on the recovery volume) or separate Linux host.
5. Re-authenticate GitHub and other services in the clean environment through normal flows; consider rotating any tokens that existed only in the deleted home (gh/git credential helpers, SSH keys) — exposure is not evidenced, but custody was lost.
6. Decide disposition of recovered-but-unadopted items: `a7c12c85` instruction change; surround mockup; salvaged `.ccf-orch` content.

## 9. Next steps once storage is attached (recovery lead, one session)

Copy (never move) to the new root with literal paths and SHA-256 manifests: orphans → Windows clone (as-is, including `.git`) → Phase-0 worktree → logs/transcripts/OpenCode DB → Temp `ccf*` → interim staging; then offline VHDX master (byte-for-byte, size + hash) and a separate working copy. Stop on any read error or new Event 129. Then: orphan-vs-origin comparison; re-materialise `a7c12c85` in an isolated recovery repo; fresh clone at locked refs (`main` bdeb6a32, `integration/2d-sim` 9ece9c51); `git fsck --full`; toolchain per `global.json` (8.0.133/8.0.134 per candidate pin); P0 seed via verified provenance; Tier 1 then Tier 2 gates with save/load on new test slots only.

## Appendix A — orchestration evidence

| Fact / inference | Classification |
|---|---|
| Recovery lead = Claude Opus 5.5 in assessor thread; no delegates | fact |
| Route chosen per packet preference ("assessor's existing thread") | fact |
| Healthy storage capacity available on host | fact: none (C: 1.98 GB free; D: read-only) |
| Root cause of 06:42 ext4 fault = NVMe resets and/or 99 % full C: | **inference**; not proven |
| Root cause of data loss = empty `$W` in compound PowerShell→bash string | fact (git error text + recorded command) |
| Unidentified client restarted WSL at 07:39:58 | fact (start time); client identity **unknown** |
| Cost of this recovery session | **unknown** (not measured) |
| GitHub verification method | public REST API + `git ls-remote` (read-only), no credentials |

Commands with exit codes are recorded in the local recovery log alongside interim staging; raw logs and transcripts are intentionally not published.
