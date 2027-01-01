# CCF Agent Quick Card

Read this right after your task packet. It is the only general startup read. It is a summary: the authority order in `AGENTS.md` (user > decision log > milestone > game brief) wins over anything here.

## 1. Known paths and pins (do not search the whole drive)

| What | Where |
|---|---|
| 2D simulator, served at `/multi` | `Tools/MultiRackSitkaP1Lab` |
| Launcher | `Tools/CcfUnifiedLauncher` |
| 2D roadmap | `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` |
| Blender and asset workshop | `~/CCF-Asset-Workshop/` (outside the repo) |

**Which machine**
- Fedora desktop: 2D builds and browser suites. Unity is installed there too, but heavy GPU work goes to the laptop below.
- Dedicated-GPU Linux laptop: Unity `6000.6.0f1` 3D work and Blender workshops.
- Windows laptop (about 3.4 GB RAM): light launcher checks, playtests and docs only. No heavy builds or browser suites.

**Pins**
- .NET SDK `8.0.133`, set in `Tools/MultiRackSitkaP1Lab/global.json`; newer `8.0.1xx` patches also work. Never SDK 10.
- Frozen engine file `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` (git-ignored). Copy it read-only; never rebuild it. SHA-256: `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`
- WebGL browser runs: set `CCF_ANGLE=gl` and wrap in `timeout 180s`.
- Protected ports, leave alone: `:33767`, `:43649`, `:46593`, `:34567`.

## 2. Core guardrails

- Keep 2D (`integration/2d-sim`), 3D (`integration/unity-3d`) and protected `main` (`bdeb6a32` as of 2026-12-30) strictly separate.
- Simulation maths lives only in the engine: `Tools/MultiRackSitkaP1Lab/src/Core/**`.
- **Scenario 1 Focus Lock (2027-01-01).** Work only on Scenario 1 and what it needs until the owner accepts it from start to finish. Park other ideas in the roadmap. Only the owner lifts the lock or dispatches other work.
- Use plain forestry words on screen. Racks are always "racks", never "lanes" or "areas".
- **Reference-First Art Rule (2026-12-30).** Before creating or editing any 3D, 2.5D or UI visual asset, inspect real photographs or reference images supplied or approved by the owner. If none are accessible, STOP and ask the owner for references. Never improvise from text.
- No personal names, account handles or host paths in commits, docs or chat.
- No nested triple backticks in packets.
- **Agent-First Execution:** default to one self-contained agent handoff, end to end. Use an encrypted `request_secret` card when `sudo` is legitimately needed. Never hand the owner a multi-step shell runbook for work an agent can do. Full rule: `AGENTS.md`.

## 3. Do not waste effort

- **Pre-flight at task start.** Run `Tools/MultiRackSitkaP1Lab/build/ops/preflight-and-reclaim.sh` (dry run). Keep 20 GB free on the laptop, 18 GB on the Fedora Unity host. Below floor run it with `--apply` for finished worktrees only, subject to all five gates. Never use `--force` or `rm -rf`. Keep an idle lane with `git worktree lock <path>`.
  1. Clean, including ignored and untracked files outside disposable folders.
  2. HEAD reachable from a live origin tip.
  3. No live process or lock.
  4. No protected worktree or last valid frozen DLL.
  5. Only on a low filesystem. Stop as soon as it reaches the floor.
- **Queue packets.** When available queue 2-3 independent tasks per machine. Give each a separate branch and fresh cross-family review. Park a blocked task and move to the next.
- **Deep Queues of Tiny Tasks & Shift Staging (2027-01-01).** Split work into small tasks that can each be built, checked and reviewed alone. Queue enough to fill an unattended shift. Gather approved work on a staging branch or playtest build for the owner. Staging is not approval to merge into a shared branch.
- **Repair the whole class.** Fix every sibling case in scope together. Report any outside your fence. Maximum 2 repair rounds per task. If still unapproved, park and report.
- **Standing owner instruction (2026-12-30).** APPROVED non-visual work with zero conflicts and passing gates may merge automatically into its shared integration branch. Visual work and `main` always stop for owner review.
- **Notes, not blockers.** Once real product behaviour is verified passing, small wording, comment or test-helper nits are notes, not another repair and review loop. Required gates and safety rules still block.
- **No polling.** Use blocking commands with timeouts. Never use sleep or polling loops. Harness-tracked background jobs that notify on completion are fine. One heavy Unity job per machine at a time, under the lock in `AgentWorkflow.md`.
- **Keep output small.** Cap command output and read targeted line ranges.
- **Test the minimum needed.** Build once (Release), use `--no-build` where valid, and run only checks for the paths you changed. Required integration gates still apply.
- **Real-Path Verification (2027-01-01).** Check along the player's route: real screens, local server, engine and save. Reproduce a reported fault there first. Never inject progress or hand-edit state to get a pass. Name stand-ins and list what was not tested.
- **Automated Scenario 1 Golden-Path Gate (2027-01-01).** After a Release build, run `CCF_ANGLE=gl timeout 180s node tests/stage3-checkpoints/golden.mjs` from `Tools/MultiRackSitkaP1Lab` before merging any change that can affect Scenario 1 on the Stand Map. A failure blocks the merge. Never weaken it to pass. It covers Stages 1–2 only.
- **Open canonical docs on demand**, not up front (section 5).

## 4. Active models, speed and effort

Source: the owner's instruction of 2026-12-25, recorded in section 1 of the 2D roadmap (v1.84). It replaces the model preference in `AgentWorkflow.md`. A newer owner message or task packet wins.

- Standard speed only, no fast mode. Never Claude Sonnet 5.5. Never extra-high effort by default.
- Claude Opus 5.6 and GPT-6.3 Astra build and review, in either order. Never the same family for both. The reviewer starts on a fresh thread.
- Every commit carries the trailer `Executed-By: <provider/model/effort>`.

| Effort | Use for |
|---|---|
| Medium | Combines, docs syncs, read-only audits and status checks, CSS or wording tweaks, exact-fix repairs |
| High | Feature builds, saves, simulation maths, geometry, Unity or Blender, regression-proof tests, debugging an unknown cause |

## 5. Open only when the task touches it

- Authority, worktrees, locks, review gates, integration, handoffs: `Docs/Project/AgentWorkflow.md`
- Accepted decisions: `Docs/Project/decision-log.md`
- Scope unclear or not set by the packet: `Docs/Project/current-milestone.md`
- Starting substantial work: look up your task and files in the live `Docs/Project/coordination/active-tasks.md`
- Approved feature specs: `specs/`
- Everything else: the table in `AGENTS.md`
