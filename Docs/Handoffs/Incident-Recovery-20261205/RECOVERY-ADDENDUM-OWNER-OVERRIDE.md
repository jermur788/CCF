# CCF incident recovery — addendum: owner override and in-place restore — 2026-12-05

Supplements `RECOVERY-RESULT.md` (commit `283279f839fda145e59e466f103dd248e9d83a67`). Recovery lead unchanged (Claude Opus 5.5, assessor thread, host DESKTOP-DL1BQI7).

## Owner instruction (latest, overrides packet constraints where they conflict)

At ~08:05Z the owner stated there is no external drive, instructed "do what you can to restore it" and "remove any old worktree", and confirmed owner authority. Consequences accepted by that decision:

- **The original VHDX was never imaged.** The old distro was restarted and written to, so any remaining disk-level forensic recovery is effectively forfeited. Remote Git sources and agent records were used instead.
- Phase 3 ran **without** documented storage clearance. The 15 NVMe controller resets remain an open risk. **Storage is still NOT cleared.**

## Worktree removal (preceded by backup of every post-checkout file)

| Item | Action | Data handling |
|---|---|---|
| 17 orphan dirs `C:\Users\hp\.t3\worktrees\CCF-HP\*` (dead `.git`) | removed 08:14:14–08:15:34Z after per-path validation; 20.51 GB freed | All 83 files written after each tree's checkout window (19.7 MB) were copied and SHA-256 verified first. These include the complete Scenario 1 surround mockup (vendor payload + 24 screenshots), the view25d option-3 surround sources/evidence, and the chapter-2 R2/R3/R4 handoffs and reviews. The remaining files were unchanged checkout content of commits on origin. **Limitation:** detection was by modification time, not a byte comparison. |
| `C:\Users\Public\Documents\CCF-Phase0-611-Windows\Worktrees\CCF-Sen-1-611-CompactWornEarth-URP-Phase0` | `git worktree remove` (clean); branch `experiment/sen-1-611-compact-wornearth-urp-phase0-20261116-v1` @ `e994f0ae` kept (ancestor of `main`, behind 203) | Local-only ignored content (`Assets/CCF611Phase0Local_20261116`, `LocalPreview611` without its regenerable Library/Temp/Logs, `UserSettings`) was backed up first: 72 files, 14.7 MB, verified |
| 5 dead registrations in Windows clone (`ccf-598-review-source`, `ccf-603-review`, `wt591`, `wt594`, `wt606`) | `git worktree prune` (metadata only; directories already absent) | — |
| Non-CCF worktrees (myT3skills) | untouched | — |

## In-place restore (existing Ubuntu distro; fresh state)

- Distro health at restart: root rw, ext4 `errors_count=0`, no I/O errors. The distro had been restarted at 08:03:21Z by an unidentified client before the recovery lead used it.
- Fresh clone `/home/jer/Development/CCF-HP` from GitHub: `origin/main` = `bdeb6a32…`, `origin/integration/2d-sim` = `9ece9c51…` (locked refs matched); **`git fsck --full` PASS**.
- **`a7c12c85` re-materialised locally with identical SHA** (blob `9780f7af…`, tree `da541fc3…`, commit verified) as local branch `docs/shared-instructions-visual-preservation-20261130`. Not pushed, not adopted.
- Worktrees: `recovery/integration-2d-sim-20261205` @ 9ece9c51; `feat/multi-2d-intro-launch-fix-v1` @ 9ece9c51; `docs/multi-2d-scenario1-surround-mockup-20261204-v1` @ cc6be7ad, with its untracked `Docs/Mockups/2d-scenario1-surround-20261204/` restored. That folder holds the path-accurate salvaged sources, an exactly replayed `index.html`, and a vendor payload taken from the orphan copy (`pack-vendor.py` identical in both sources).
- P0 seed installed in each worktree; README 4-value check PASS (`9a99f781…34b3`). Not rebuilt.
- Toolchain (user-local, no sudo): .NET SDK 8.0.133 + 8.0.134 in `~/.dotnet` (official installer), Node v26.13.1 in `~/.local/node` (SHA-256 verified against nodejs.org SHASUMS256). Basic shell dotfiles came from `/etc/skel`. **No old auth or config was restored**; GitHub auth in WSL needs owner re-login.
- `~/.ccf-orch` repopulated from salvaged agent records (replayed edits preferred, `*.lastwrite` kept, `RECOVERED-README.md`). Recovery folder `/home/jer/Development/CCF-Recovery-20261205/` (38 MB) holds all salvaged material with manifests.

## Qualification on recovered `integration/2d-sim` @ 9ece9c51 (`build/2d-gate.sh --headless-only --p0ref-dir <verified seed>`)

| Stage | Result |
|---|---|
| G0 toolchain/preflight (dotnet 8.0.134, node v26.13.1) | PASS |
| G1 P0 reference (pre-seeded verified; network isolation proven) | PASS |
| G2 Core.Tests | PASS 404/404 |
| G2 Phase1.Save.Tests | PASS 104/104 |
| G2 ui-smoke-multiarea | FAIL 298/300: **J99** page witness, `TypeError … 'introActive'` at `multi/intro/intro.js:100` (`initIntro`) |
| G3–G7, B | NOT RUN (gate is fail-closed after G2) |

J99 is **pre-existing**, not recovery-induced. Earlier worker evidence records "J04, J05, J09, J10, J11, J99 — same pre-existing IDs", and it matches the owner-reported post-intro error targeted by the Intro launch-fix task. Tests were not weakened.

## Intro task

At the owner's request, the Intro launch-fix dispatch was relaunched verbatim in a **new** thread (same routing: DeepSeek V4.1 Flash coordinator), bound to the pre-cut worktree. It carries a recovery addendum that forbids recursive deletes and PowerShell-interpolated bash strings and documents the J99 baseline. The old destructive thread and the cleanup threads were not reused.

## Still outstanding

Storage clearance (resets; C: 90 % full); owner GitHub re-login in WSL; owner/Manager decisions on `a7c12c85`, the surround mockup and salvaged `.ccf-orch` content; explicit Manager release (the owner override does not by itself constitute Manager review).
