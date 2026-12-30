# Independent re-review: autonomy rules and pre-flight, repair 1 | 2026-12-30

Reviewed commit `fb78e133e8093ff4576439d27d4f18515001d0c7`, previously `f88cf7e365e446e9a171f7ddef73ef2c1db156a7`, base `9268706711e1e8130bc3a84bf3ad95d4bf91f29f`.
Fresh reviewer: a different model family from the builder, and not the first reviewer. Scope: the three repairs and what they could have broken. Nothing under review was changed.

**Result: B1, B2 and B3 are fixed. No new blocking findings.**

## Status of the three blockers

| ID | Status | Evidence |
|---|---|---|
| B1 script not executable | FIXED | The tree records `100755`. A fresh shallow, sparse clone from the live origin, with `core.fileMode=true`, passes 33 of 33. The live dry run works by its documented path. |
| B2 prune lost other worktrees | FIXED | The loss was reproduced with the old script and is gone with the new one. 12 of 12 attack cases pass (below). |
| B3 old startup list for new threads | FIXED | This review thread was created from CCF-Primary at `c1ef845b5ec40bcec60de190dd94133b461ebfc0`. It was given the short entry point naming only the quick card, not the seven-document list. |

### B1: does the new test catch the fault?

Yes. In a scratch clone the script was committed as `100644` while the file on disk stayed executable and `core.fileMode=false`. That is the original hiding condition. The new test failed, reporting `100644`.

### B2: attack cases

These used separate throwaway repositories with simulated disk readings. "Lost" means the worktree record was gone. Where a detached worktree was put back, the new script kept its HEAD and staged file, and its unpushed commit survived `git gc --prune=now`.

| Case | Old script | New script |
|---|---|---|
| Missing, unlocked, detached, unpushed commit and staged file | Lost | Kept |
| Two removals in one run, two missing worktrees | Lost | Kept, both eligible lanes removed |
| Worktree disappears during a removal | Lost | Kept |
| Empty folder left in its place, like an unmounted mount point | Lost | Kept |
| Real stale admin record that `git worktree list` does not show | Lost | Kept |
| Missing worktree plus floor-stop | Lost | Kept, first lane removed, second kept, exit 0 |
| Missing and locked | Kept, prune ran | Kept, prune skipped |
| Path replaced by a file | Kept | Kept |
| New worktree registered during a removal | Prune ran | Kept, prune skipped |
| Worktree disappears just before the prune preview | Not applicable, no preview | Kept |
| Prune preview fails | Not applicable, no preview | Prune skipped, next removal continues, exit 1 while below floor |
| All worktrees healthy, floor-stop | Prune ran, exit 0 | Prune ran, exit 0 |

With the unconditional prune put back into a scratch clone, the builder's new test fails with "prune lost the missing worktree registration", as it should.

### B3: the local coordination commit

- `c1ef845b5` has parent `a42eaadc42bda6d474365f39b67a78a9b14bb043` and changes exactly two files, `AGENTS.md` and the quick card.
- Its storage section is identical to the parent's. Its card is the same Git object as the target's card.
- The owner's one storage line is still an uncommitted edit, and is the only difference in the working `AGENTS.md`.
- All 4,679 file hashes in the final backup manifest match the folder now. Modified and untracked file lists match too. Backup checksums pass.
- It was not pushed. The origin branch is at a different commit and no remote branch contains it.

## Other checks

| Check | Result |
|---|---|
| Files changed from base to target: 5, all inside the fence | PASS |
| `bash -n`, `git diff --check` | PASS |
| `Executed-By` on all 7 commits and on the local coordination commit | PASS |
| No names, usernames or absolute host paths in added lines or commit messages | PASS |
| Repair cap 2, floors 20 and 18 GB, queueing, auto-merge and no polling agree in `AGENTS.md`, the card, both skills and CCF-Primary, where each covers the topic | PASS |
| Live `--dry-run`: exit 0, 3 valid pins, no listeners, both drives above the floor, 0 removed | PASS |
| Worktree list, refs, store listing, top-level folder listings and ports, before and after the dry run | Identical |
| `git merge-tree` onto live `integration/2d-sim` (still at the base commit) | PASS, no conflicts |

## New findings

None blocking.

## Notes (not blockers)

- R1. A few milliseconds remain between the prune preview and the prune itself. A drive disappearing in exactly that gap could still lose a record. `git worktree remove` already clears its own record, so removing the prune call later would close the gap completely.
- R2. One permanently stale record makes every later run skip prune. This is safe. The message says why, but the exit code does not reflect it.
- R3. The mode test reads the last commit, so it needs a Git checkout and does not see a mode change that is only staged.
- R4. The B3 fix exists only in this computer's local branch. Other computers do not get it. That older branch also lacks the pre-flight script, which its entry point states, so agents must run it from a current task checkout.
- The first review's notes N1 to N8 still stand as accepted notes.

## Not tested

A real `--apply` on the real repository, a native Fedora run, a physical drive unmount (simulated by moving folders), other filesystems, ShellCheck, Unity, Blender, .NET and browsers.

---

# Superseded first review of `f88cf7e36`

Kept for the record. Its verdict no longer applies.

Reviewed commit `f88cf7e365e446e9a171f7ddef73ef2c1db156a7`, base `9268706711e1e8130bc3a84bf3ad95d4bf91f29f`.
Fresh reviewer, different model family from the builder. Nothing under review was changed.

### Blocking findings

#### B1. The committed script cannot be run as documented, and its self-test fails on a clean checkout

`Tools/MultiRackSitkaP1Lab/build/ops/preflight-and-reclaim.sh` is committed as mode `100644`, not `100755`.

- Reproduce: `git ls-files -s Tools/MultiRackSitkaP1Lab/build/ops`, then run the script by path from a fresh checkout. Result: `Permission denied`, exit 126.
- The self-test runs the script directly (`tests/ops/test-preflight-and-reclaim.mjs:110`). On a clean checkout **23 of 29 tests fail** with `EACCES`. After `chmod +x` on a scratch copy, 29 of 29 pass.
- Why it was missed: the shared store has `core.fileMode=false`. The builder's file is executable on disk, but Git never recorded that and shows a clean status.
- `AGENTS.md:26`, the quick card and the orchestrate-work skill all tell agents to run this path directly.
- Fix: `git update-index --chmod=+x` on the script, commit, then rerun the suite from a **new** checkout or `git archive` copy.

#### B2. `--apply` can destroy unpushed work in a worktree that passed no gate

`preflight-and-reclaim.sh:396` runs `git worktree prune` for the whole repository. Prune also drops the record of every unlocked worktree whose folder is missing at that moment, for example on a drive that is not mounted. The script has just reported that same worktree as `SKIP ... missing or invalid checkout`.

- Reproduce in a throwaway repository: one eligible lane, plus a detached worktree in a second folder holding one unpushed commit and one staged file. Rename the second folder away to act as an unmounted drive. Run `--apply` with low free space, then rename it back.
- Result: the second worktree is `fatal: not a git repository`, its staging record is gone and no ref holds its commit. After `git gc --prune=now` the commit no longer exists (normal gc removes it after its grace period).
- Control: the same case with only the prune line removed leaves that worktree, its staged file and its commit intact, even after gc.
- This can happen here. The storage policy puts active Unity worktrees on a separate drive, that drive is set to be optional at boot, and it was **not mounted** during this review. No worktree is registered on it today, so nothing is at risk right now.
- Fix: `git worktree remove` already clears its own record. Skip prune, with a clear message, whenever any registered worktree is missing or prunable (or stop before removing anything). Add a test for an absent worktree with an unpushed detached commit.

#### B3. New worktree threads from CCF-Primary still get the old seven long documents

The files in the CCF-Primary folder are correct, but they are uncommitted. A T3 thread with its own worktree starts from the committed branch, which still has the old `AGENTS.md` and no quick card.

- Evidence: this review thread was created from `ops/workflow-foundation-v1` at `a42eaadc4` about three minutes after the CCF-Primary edit. It was given the old "Before substantial work, read" list of seven documents.
- Reproduce: `git show a42eaadc4:AGENTS.md`. `git cat-file -e a42eaadc4:Docs/Project/instructions/AGENT-QUICK-CARD.md` fails.
- This meets the packet's automatic reject condition. Threads that run directly in the CCF-Primary folder are fine.
- **Needs a decision above the builder.** The packet also says that branch must stay at `a42eaadc4`, so the builder could not fix this within its fence. Recommended: allow one commit on that branch holding only `AGENTS.md` and the card. Alternative: make new threads start from `origin/integration/2d-sim` once this work is merged there.

### Checks run

| Check | Result |
|---|---|
| Whole diff read, `bash -n`, `git diff --check` | PASS |
| File fence: 5 files, all allowed | PASS |
| `Executed-By` on all 4 commits; no names, usernames or absolute host paths added | PASS |
| Self-test, clean checkout | **FAIL**, 6 of 29 pass (B1) |
| Self-test, scratch copy made executable | PASS, 29 of 29 |
| Live `--dry-run` by its documented path | **FAIL**, exit 126 (B1) |
| Live `--dry-run` through `bash` | PASS, exit 0, 3 valid pins, no listeners, both drives above 24 GB, 0 removed |
| Registry, refs, top-level listings, store listing and ports before and after | Identical |
| Repair cap, floors, queueing, auto-merge, no polling in `AGENTS.md`, card, both skills and the CCF-Primary files | Agree |
| CCF-Primary branch and commit, other user files against the manifest, storage section, card byte-identical | PASS |
| Backup hashes | PASS |

**Broken on purpose.** Ten separate faults were put into scratch copies: last-pin check, worktree lock, recheck before removal, untracked data, failed pre-flight, prune, Unity lock, Library, current worktree, added `--force`. The self-test failed for all ten, as it should.

**Attempts to cause a wrong deletion** (own throwaway repositories). Correctly kept: intent-to-add file, data hidden by `info/exclude` and `showUntrackedFiles=no`, unreadable folder, nested repository outside disposable folders, a lane with a live process, `bin` as a symlink. A symlink inside `bin` lost only the link, not its target. The one real loss was B2; a lane moved by hand without `git worktree move` loses its record the same way.

### Notes (not blockers)

- N1. If a disposable folder contains a read-only subfolder, Git removes the record and most files, then fails. The script says "refused or failed", but an unregistered remnant is left that later runs cannot see. The 180 second removal timeout could also leave a half-removed lane. Neither loses pushed work.
- N2. An idle agent's worktree with no running process counts as eligible. The live run listed the builder's own checkout that way. Lock lanes that are still wanted, as the card says.
- N3. A lane whose origin branch has moved on is refused until someone fetches. Safe, but the message could suggest a fetch.
- N4. Lanes with a root `Library`, or with skip-worktree files, are never reclaimed. Safe, but retired Unity lanes may be the largest ones.
- N5. A separate Git repository inside `bin` or another disposable folder is deleted with it. This follows the written rule.
- N6. When a pin-permission test fails, its temporary folder is left behind because it is read-only.
- N7. `AgentWorkflow.md` still says independent review is not always required. The card overrides it and the handoff discloses it.
- N8. `main` and `integration/unity-3d` still carry older startup rules. Both were outside the fence; they need their own sync.

### Not tested

A real `--apply` on the real repository, a native Fedora run, a real unmounted drive (simulated by renaming a folder), delayed free-space reporting on other filesystems, activity hidden by `/proc` permissions, ShellCheck, Unity, Blender, .NET and browsers.

First review verdict (superseded): changes were needed.

INTEGRATION DECISION: APPROVED
