# Independent review — Agent Instructions Slim

- Scope: read-only independent G4 documentation review, except this review file.
- Candidate: `f79a68d154fccb3d739da62f70a7e48ce8f1a099`.
- Base: `d3e8ec8602fc0428ffbe481739a09cec23a20377`.
- Review branch: `review/multi-2d-agent-instructions-slim-20261204-v1`.
- Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-AgentInstructionsSlim-Review-20261204`.
- Reviewed 2026-12-04. Candidate files were inspected directly; the author's handoff was treated as a claim, not evidence.

All commands below ran in the absolute worktree above, through `wsl -d Ubuntu --cd /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-AgentInstructionsSlim-Review-20261204 --`. Shell pipelines used `bash -lc`. Commands in the table are the exact Linux commands; combined exploratory invocations were split into individual checks below.

## Evidence

| Check | Exact command | Observed result | Status |
|---|---|---|---|
| Initial revision | `git rev-parse HEAD` | `f79a68d154fccb3d739da62f70a7e48ce8f1a099` | PASS |
| Initial branch | `git branch --show-current` | `review/multi-2d-agent-instructions-slim-20261204-v1` | PASS |
| Initial cleanliness | `git status --short` | Empty output; no unrelated changes. | PASS |
| Allowed paths | `git diff --name-only d3e8ec86...HEAD` | Exactly the eight paths listed below, no others. | PASS |
| Entry size | `wc -c AGENTS.md` | `1620 AGENTS.md`, within 2500 bytes. | PASS |
| Live header size | `wc -c Docs/Project/coordination/active-tasks.md` | `791 Docs/Project/coordination/active-tasks.md`, within 4096 bytes. | PASS |
| Original entry size | `git show d3e8ec86:AGENTS.md &#124; wc -c` | `9157` | PASS |
| Archive size | `wc -c Docs/Project/coordination/archive/active-tasks-2026-11.md` | `448368 Docs/Project/coordination/archive/active-tasks-2026-11.md` | PASS |
| Archive digest | `sha256sum Docs/Project/coordination/archive/active-tasks-2026-11.md` | `a45b722413c2d27c2bf99c021cafcadc5d7ad80dc7e18ebda6c1e1fb2627b987` | PASS |
| Original digest | `git show d3e8ec86:Docs/Project/coordination/active-tasks.md &#124; sha256sum` | Same digest, filename field `-`; byte-identical archive. | PASS |
| Table paths | Python command A below | Eight `True <path>` lines, all table targets exist; assertion passed. | PASS |
| Text preservation | Python command B below, plus section-by-section inspection | `Missing substantive pre-audit lines: []`. All substantive pre-audit lines remain verbatim in the five-file instruction set. Reachability fails as detailed below. | PASS (text) / FAIL (reachability) |
| Protected paths | `git diff --name-only d3e8ec86...HEAD -- Tools/ Assets/ Packages/ ProjectSettings/ CLAUDE.md Docs/Project/instructions/shared-project-instructions.md Docs/Project/instructions/chatgpt-role.md Docs/Project/instructions/claude-role.md chatgpt-role.md claude-role.md` | Empty output. | PASS |
| Remote heads | `git ls-remote --heads origin main integration/2d-sim` | `d3e8ec8602fc0428ffbe481739a09cec23a20377 refs/heads/integration/2d-sim`; `bdeb6a324acaf4129c10fb0846faac8b64974360 refs/heads/main`. | PASS |
| Candidate history | `git log --oneline d3e8ec86..HEAD` | `f79a68d1 docs(handoff): agent instructions slim handoff`; `81cd0249 docs(agent-instructions): archive coordination log and split AGENTS.md references`. | PASS |
| Builds/runtime tests | No command run. | Not needed for this docs-only diff; no Unity/Blender/runtime verification claimed. Whether the author previously ran tests cannot be proved from Git. | NOT TESTED |

Exact eight-path result:

```text
AGENTS.md
Docs/Handoffs/MultiRack-Simulation-20261204/agent-instructions-slim/HANDOFF.md
Docs/Project/coordination/active-tasks.md
Docs/Project/coordination/archive/active-tasks-2026-11.md
Docs/Project/instructions/assets-blender.md
Docs/Project/instructions/ecology-teaching.md
Docs/Project/instructions/multi-agent.md
Docs/Project/instructions/unity-3d.md
```

Command A:

```sh
python3 -c "from pathlib import Path; import re; paths=re.findall(r'Docs/[A-Za-z0-9_./-]+\.md',Path('AGENTS.md').read_text()); print('\n'.join(str(Path(p).is_file())+' '+p for p in paths)); assert len(paths)==8 and all(Path(p).is_file() for p in paths)"
```

Command B:

```sh
python3 -c "from pathlib import Path; import subprocess; old=subprocess.check_output(['git','show','d3e8ec86:AGENTS.md'],text=True).split('## Legacy instruction migration audit')[0]; names=['AGENTS.md','Docs/Project/instructions/unity-3d.md','Docs/Project/instructions/assets-blender.md','Docs/Project/instructions/ecology-teaching.md','Docs/Project/instructions/multi-agent.md']; new='\n'.join(Path(p).read_text() for p in names); missing=[(i,l) for i,l in enumerate(old.splitlines(),1) if l.strip() and not l.startswith('#') and l not in new]; print('Missing substantive pre-audit lines:',missing); assert not missing"
```

Live coordination was also fetched independently from `https://raw.githubusercontent.com/jermur788/CCF/main/Docs/Project/coordination/active-tasks.md` using Python `urllib.request.urlopen`: 903010 bytes received. This is separate from the 448368-byte base-branch archive; no claim is made that the archive represents current main coordination or that live ownership has been cleared. No registry change was made.

One exploratory shell invocation failed because nested quoting misparsed a search expression. The size/protected-path/history checks were rerun successfully without that expression; their successful results are recorded above.

## Section-by-section preservation and routing

| Original section | Candidate destination | Assessment |
|---|---|---|
| Seven-item entry reading list and workflow ownership sentence | unity-3d.md:5–17 | Text preserved; improperly restricted to Unity sessions. |
| Repository and Unity rules, all 23 bullets | unity-3d.md:19–43 | Text preserved; general development rules become optional for non-Unity work. Root summaries cover only a subset. |
| Ecology and communication, both paragraphs | ecology-teaching.md:5–9 | Text preserved. Ecology routing is appropriate; general communication expectations are narrower in the root table than the destination's own “explanations for the user” trigger. |
| Verification, behavioral checks and disposable-script instructions | unity-3d.md:46–58 | Text preserved. Unity-specific checks are correctly scoped; general gameplay verification duties also apply to a 2D simulator. |
| Serialized Unity assets, all five bullets | unity-3d.md:60–66 | Text preserved; proper Unity destination. Root summary omits package/dependency single-writer status. |
| Blender/binaries, all four bullets | assets-blender.md:5–10 | Text preserved; appropriate on-demand destination. |
| Harness warnings, all five bullets | unity-3d.md:68–74 | Text preserved; appropriate for the described Unity harness. |
| Multi-agent, all five paragraphs | multi-agent.md:5–15 | Text preserved; dispatch/review/handoff route exists. Ordinary workers still need workflow/ownership checks at task start. |
| Legacy instruction migration audit | Removed | Explicitly requested historical-audit removal; not a finding. Its provenance table and concluding paragraph are absent; no unique operative rule was lost with them. |

## Findings

### F1 — major — Unqualified task-packet precedence can override the fences

**Location:** AGENTS.md:3.

“Task packet wins over this file” is an unconditional override immediately above “Never break these.” It does not distinguish an ordinary manager packet from explicit owner authorization. A packet can therefore appear to waive approval, frozen-reference, asset-preservation or ownership restrictions without the authority to do so.

This conflicts with the unchanged authority hierarchy in AgentWorkflow.md:17–25 and its requirement that task-level specs remain subordinate to user direction and accepted context. A packet selects bounded scope; it cannot grant itself higher authority.

**Required fix:** Say to read/follow the current packet within the project's authority hierarchy and retained safety rules. Require explicit authorization from the appropriate authority for exceptions. Keep the compact entry, but remove the blanket precedence grant.

### F2 — major — Shared context discovery is hidden behind a Unity-only condition

**Locations:** AGENTS.md:23,27–31; Docs/Project/instructions/unity-3d.md:5–17.

The former universal substantial-work checklist is now reached only through the Unity/3D row, and line 31 explicitly tells 2D sessions to skip those documents. The root no longer routes them to current-milestone.md or game-brief.md; even an ecology session following ecology-teaching.md gets no research-index.md pointer. AgentWorkflow is itself conditional on “Authority and routing policy,” rather than a required task-start authority check.

Consequently, a compliant 2D worker can proceed from a packet without checking accepted scope/context, and an ecology worker can miss the project's research index. The existence of those paths elsewhere does not preserve their original reachability. This is a behavioral instruction change, not merely context reduction. It is not justified by the byte limit: 880 bytes remain under the 2500-byte cap.

**Required fix:** Restore a short task-start route to shared authority/current scope and relevant game/research context for all applicable sessions. Targeted relevant-section reading is compatible with slimming; a seven-document whole-file load need not be reinstated.

### F3 — major — General development and verification rules become Unity-only

**Locations:** AGENTS.md:23,25,31; Docs/Project/instructions/unity-3d.md:23–25,34–43,48–54; Docs/Project/instructions/ecology-teaching.md:3,9.

A non-Unity 2D simulator worker can obey the root while missing requirements to state intended files, explain material architecture/save-data trade-offs, check Git status before substantial work, protect shared .vscode/settings.json, use learner-maintainable focused C#, avoid silent rewrites/speculative whole-loop work, and verify observable gameplay behavior rather than compilation alone. Root “a verification” does not preserve the latter requirement: compilation would satisfy that summary.

Likewise, general communication rules are routed as “Ecology / teaching copy,” although they apply to explanations for the user beyond those subjects. Mixed scoping is therefore a functional problem, not an objection to the filename.

**Required fix:** Put shared development/communication/behavioral verification duties in a compact generally applicable route or root text, and keep only Unity-specific rules behind the Unity trigger. Ensure the table's conditions match destination applicability.

### F4 — minor — Duplicate generated-project rules disagree about exceptions

**Locations:** AGENTS.md:10; Docs/Project/instructions/unity-3d.md:30.

Root says never hand-edit generated .sln/.csproj files; the preserved rule allows doing so “with a specific reason.” The new root also adds bin to the prohibited generated folders. These are stricter changes, not lost fences, but the two exception policies are ambiguous once both files are read, especially alongside line 3.

**Suggested fix:** Use one consistent policy or explicitly identify the intended strengthened rule. This finding alone would not block approval.

## Verdict and remaining work

The archive, size, path-existence, protected-path and remote-head gates pass. No code, serialized Unity data, package files or protected shared instructions changed. No integration was performed.

G4 approval is withheld for F1–F3. Fix shared-context/general-rule routing and authority wording, then review the revised entry and destinations. Unity builds or gameplay tests are not required to resolve these documentation defects.

Only this review file is authorized for this lane. Dashboard ingestion/publication and Drive mirror synchronization were not performed or verified; the manager must track that outstanding operational follow-up.

Original review decision: NEEDS CHANGES.

## Re-review of 236ddccb

Independently inspected repaired candidate `236ddccb9f4c4df989a3daa9b0f6bbc35558d33c` at review merge HEAD `76de81d07f891e5cc778c76ba2531e60c831e8f5` on 2026-12-04. The author's repair summary was not used as verification evidence. Original findings and evidence above are retained as history; this section is the current assessment. Only this report is edited in this lane.

All commands ran with absolute worktree `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-AgentInstructionsSlim-Review-20261204`, through `wsl -d Ubuntu --cd <absolute-worktree> bash -lc <command>` or Python supplied on stdin through the same `--cd`. Initial `git status --short` returned no output; branch and HEAD matched the packet. No unrelated changes were present.

### New evidence

| Gate | Command / inspection | Result |
|---|---|---|
| 1 ? entry size | `wc -c AGENTS.md` | PASS: `2488 AGENTS.md`, <= 2500. |
| 2 ? bounded paths | `git diff --name-only d3e8ec86...HEAD` and Python exact allowlist assertion | PASS: the original eight allowed paths plus this report only; exact output below. |
| 3 ? archive integrity | `sha256sum Docs/Project/coordination/archive/active-tasks-2026-11.md`; `git show d3e8ec86:Docs/Project/coordination/active-tasks.md | sha256sum` | PASS: exact matching digest output below. |
| 4 ? coordination size | `wc -c Docs/Project/coordination/active-tasks.md` | PASS: `791 Docs/Project/coordination/active-tasks.md`, <= 4096. |
| 5 ? table paths | Python extracted every backtick-enclosed `.md` reference in table rows; bare filenames resolved under `Docs/Project/`; asserted 11 existing files | PASS: all eleven resolve; exact output below. The immediately preceding full `Docs/Project/decision-log.md` reference makes ?same folder? unambiguously `Docs/Project/`, including game-brief.md and research-index.md. |
| 6 ? protected paths | `git diff --name-only d3e8ec86...HEAD -- Tools/ Assets/ Packages/ ProjectSettings/ CLAUDE.md Docs/Project/instructions/shared-project-instructions.md Docs/Project/instructions/chatgpt-role.md Docs/Project/instructions/claude-role.md` | PASS: empty output. |
| 7 ? fences / preservation | Direct inspection, plus Python counted section bullets and repeated original pre-audit substantive-line preservation check | PASS for all 11 fences, 6 universal Working rules and verbatim text preservation. Applicability remains incomplete for F3; text existence alone does not close it. |
| 8 ? remote branches | `git ls-remote --heads origin main integration/2d-sim` | PASS: both unchanged; exact output below. |

Gate 2 exact output:

```text
AGENTS.md
Docs/Handoffs/MultiRack-Simulation-20261204/agent-instructions-slim/HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261204/agent-instructions-slim/INDEPENDENT-REVIEW.md
Docs/Project/coordination/active-tasks.md
Docs/Project/coordination/archive/active-tasks-2026-11.md
Docs/Project/instructions/assets-blender.md
Docs/Project/instructions/ecology-teaching.md
Docs/Project/instructions/multi-agent.md
Docs/Project/instructions/unity-3d.md
```

Gate 3 exact output, in command order:

```text
a45b722413c2d27c2bf99c021cafcadc5d7ad80dc7e18ebda6c1e1fb2627b987  Docs/Project/coordination/archive/active-tasks-2026-11.md
a45b722413c2d27c2bf99c021cafcadc5d7ad80dc7e18ebda6c1e1fb2627b987  -
```

Python path, preservation, bullet-count and allowlist exact output:

```text
True Docs/Project/AgentWorkflow.md
True Docs/Project/current-milestone.md
True Docs/Project/decision-log.md
True Docs/Project/game-brief.md
True Docs/Project/research-index.md
True Docs/Project/instructions/unity-3d.md
True Docs/Project/unity-project-overview.md
True Docs/Project/instructions/assets-blender.md
True Docs/Project/instructions/ecology-teaching.md
True Docs/Project/instructions/multi-agent.md
True Docs/Project/coordination/active-tasks.md
Missing substantive pre-audit lines: []
Never break these bullets: 11
Working rules bullets: 6
Unexpected changed paths: []
```

Gate 8 exact output (SHA and ref separated by a tab):

```text
d3e8ec8602fc0428ffbe481739a09cec23a20377	refs/heads/integration/2d-sim
bdeb6a324acaf4129c10fb0846faac8b64974360	refs/heads/main
```

Live main coordination was fetched again using Python `urllib.request.urlopen` against the same raw GitHub URL recorded above. Exact diagnostic output:

```text
Live main coordination fetched: 903010 bytes
Targeted live coordination matches: []
```

The targeted lookup searched case-insensitively for `agent-instructions-slim` and `agentinstructionsslim`. This is not a declaration that all relevant locks are absent; the packet grants this report-only lane. No coordination state was changed.

### Findings dispositions

| Finding | Disposition | Independent evidence |
|---|---|---|
| F1 | RESOLVED | AGENTS.md retains the requested opening verbatim, but the immediately following sentence explicitly subordinates scope to user > decision log > current milestone > game brief and forbids waiving owner approval, frozen baselines, asset preservation or the fences. Read together, these sentences remove the unqualified safety override. |
| F2 | RESOLVED | ?Every task start? routes all workers to AgentWorkflow and current milestone; ?When relevant? routes decision log, game brief and research index. The final sentence permits skipping only the two Unity rows. All paths resolve. Targeted relevant-section reading is acceptable as stated in the original review. |
| F3 | PARTIALLY RESOLVED | The six Working rules apply universally and restore intended-file declaration, architecture/save/package trade-offs, Git status, simple C#, no silent rewrites/speculative whole-loop work, observable verification and fact/assumption/proposal separation. However, the original finding's shared `.vscode/settings.json` protection and user-settings/external-workspace route remain only in unity-3d.md:40?41, which 2D workers explicitly skip. The full pre-change material gameplay/rendering/project-structure trade-off duty also remains only in unity-3d.md:24; the universal summary names only architecture, save-data and packages. The root Ecology / teaching copy trigger still does not match the destination's applicability to general user explanations, so the learner-oriented explanation duty is still not universally discoverable. These are retained portions of original F3, not new taste objections. |
| F4 | RESOLVED | The root generated `.sln`/`.csproj` rule now permits ?a specific reason?, matching the preserved Unity rule. The generated-folder prohibition, including bin, is unchanged from the initially reviewed candidate and does not create an exception-policy conflict. |

No new blocking defect was introduced by the repair. ?Same folder? has a clear antecedent; the new universal rules and more detailed Unity rules can coexist. The eleven fences remain present, with only the intended F4 exception alignment. The outstanding defect is incomplete closure of original F3, rather than a new issue.

### Required remaining repair and verdict

Make the remaining shared F3 duties discoverable outside the Unity-only route: protect tracked VS Code settings and point to user settings/external workspaces; cover material gameplay/rendering/project-structure trade-offs; route ordinary user explanations to the existing learner-oriented communication rules. This may be a compact generally applicable route rather than duplicated prose. Keep the 2500-byte gate and rerun it after repair. No implementation change by this reviewer is authorized.

G4 remains NEEDS CHANGES solely for the remaining F3 applicability gap. No merge, PR, Unity/build/runtime verification, dashboard ingestion/publication or Drive mirror refresh was performed. Dashboard and mirror synchronization remain an operational follow-up for the manager; no integrated or verified project state is claimed.

INTEGRATION DECISION: NEEDS CHANGES


## Final re-review of 9d69b0ea

Independent focused review on 2026-12-04 of repair `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`, present at review merge HEAD `92f3cc363cef7c628e8997da329a76efc0b0e316`. Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-AgentInstructionsSlim-Review-20261204`; branch: `review/multi-2d-agent-instructions-slim-20261204-v1`; comparison base: `d3e8ec8602fc0428ffbe481739a09cec23a20377`. Initial status was clean, with no unrelated local changes. This review changes only this report. Earlier findings remain historical; F1/F2/F4 are not reopened.

### Remaining F3 dispositions

| Remaining duty | Verdict | Independently inspected evidence |
|---|---|---|
| Shared VS Code settings protection | RESOLVED | A universal root fence now forbids routine edits to tracked `.vscode/settings.json` and directs local differences to user settings or an external `.code-workspace`. A 2D session encounters this without opening Unity guidance. |
| Full material trade-off explanation | RESOLVED | Universal Working rules explicitly require explaining material architecture, gameplay, rendering, save-data, package or project-structure trade-offs before changing. All previously missing categories are named. |
| General owner-explanation / learner guidance routing | RESOLVED | The table now routes `Ecology / teaching / explaining work to the owner` to `Docs/Project/instructions/ecology-teaching.md`. That file explicitly covers explanations for the user and retains brief unfamiliar-concept explanations, one clear recommendation, inspection before asking, and distinctions between facts, assumptions, proposals, changes and unresolved questions. The 2D exemption skips only the two Unity rows. |

F3 overall: **RESOLVED**. No new documentation defect found. These duties are discoverable by a 2D session.

### Re-run gates and evidence

All commands ran in the worktree above using WSL Bash or Python on stdin. The repair diff and the resulting root were inspected directly, rather than relying on the author's summary.

| Requested gate | Result |
|---|---|
| `wc -c AGENTS.md` | PASS: **2499 bytes**, within 2500. |
| Original fences, Working rules and authority rows | PASS: **12 fence bullets** (the original eleven plus VS Code), **6 Working rules**; both `Every task start` and `When relevant` authority/context rows remain. Direct semantic comparison of the compression found no removed fence. |
| `git diff --name-only d3e8ec86...HEAD` | PASS: exactly the eight authorized paths plus this report; full list below. Python exact-set assertion passed. |
| Archive SHA-256 versus base coordination | PASS: `sha256sum Docs/Project/coordination/archive/active-tasks-2026-11.md` and `git show d3e8ec86:Docs/Project/coordination/active-tasks.md \| sha256sum` both returned `a45b722413c2d27c2bf99c021cafcadc5d7ad80dc7e18ebda6c1e1fb2627b987`. |
| Live coordination file size | PASS: working-tree `Docs/Project/coordination/active-tasks.md` is **791 bytes**, within 4096. |
| Table references | PASS: extracted all **11** backtick-enclosed Markdown references and asserted each is a file. Bare `game-brief.md` and `research-index.md` inherit `Docs/Project/` from the immediately preceding full `Docs/Project/decision-log.md` reference; `(same folder)` is unambiguous. |
| Protected paths | PASS: `git diff --name-only d3e8ec86...HEAD -- Tools/ Assets/ Packages/ ProjectSettings/ CLAUDE.md Docs/Project/instructions/shared-project-instructions.md Docs/Project/instructions/chatgpt-role.md Docs/Project/instructions/claude-role.md` returned no output. |
| Remote main unchanged | PASS: `git ls-remote --heads origin main integration/2d-sim` returned `bdeb6a324acaf4129c10fb0846faac8b64974360` for main. |
| Remote integration unchanged at d3e8ec86 | **NOT SATISFIED: external branch movement.** The same command returned `db2e267db3e0a231c320832eeaddee308b912eee` for integration/2d-sim. `git show --no-patch --format=fuller` identifies a separate 2026-12-04 10:35:24 +0000 merge, "Combine Scenario 2 Working Mixed Forest Part 1 engine preset and pocket generator", with parents `d3e8ec86` and `fa495493`. `git log d3e8ec86..db2e267d` shows that Scenario 2 history, not this instruction repair. This reviewer did not move either branch. The packet's unchanged-integration assertion cannot be reported as passing; the integrator must use the actual current target. |
| Compression preservation | PASS: `Report unrelated changes; preserve user work` remains a root fence, alongside the pre-substantial-work Git-status rule. `make the smallest reasonable change` remains in the inspection fence, and `State intended files first` remains a Working rule. Handoffs remain an explicit table trigger and are covered by the mandatory task-start AgentWorkflow. Removing those words from sibling summaries did not remove the duties. All other fence categories remain explicit. |

Exact changed-path output:

```text
AGENTS.md
Docs/Handoffs/MultiRack-Simulation-20261204/agent-instructions-slim/HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261204/agent-instructions-slim/INDEPENDENT-REVIEW.md
Docs/Project/coordination/active-tasks.md
Docs/Project/coordination/archive/active-tasks-2026-11.md
Docs/Project/instructions/assets-blender.md
Docs/Project/instructions/ecology-teaching.md
Docs/Project/instructions/multi-agent.md
Docs/Project/instructions/unity-3d.md
```

The original pre-audit substantive-line preservation check was rerun across AGENTS.md and the four extracted instruction files: `Missing substantive pre-audit lines: []`. This confirms preserved detailed text in addition to the root applicability inspection; text existence alone was not used to close F3.

Authoritative main coordination was fetched read-only from `https://raw.githubusercontent.com/jermur788/CCF/main/Docs/Project/coordination/active-tasks.md`: **903010 bytes**, SHA-256 `ac9f0a228c7ba35bfb39a0c37102fce63187acc09a99860662af33e16cc2132d`. Targeted case-insensitive lookup for `agent-instructions-slim` and `agentinstructionsslim` returned no matches. This does not declare all locks absent; this report-only lane is authorized by the packet. No coordination file was edited.

An initial combined assertion run stopped on the changed remote integration SHA after the preceding local checks passed. Follow-up inspection established the separate Scenario 2 merge and fetched live coordination successfully. The remote discrepancy is reported, not suppressed or treated as a documentation defect.

### Final verdict

G4 focused documentation review: **APPROVE**. All three residual F3 duties are now discoverable outside Unity-only routes, the byte cap holds, and no new defect was found. This approves the reviewed instruction candidate; it does not claim integration into the now-advanced target or post-integration verification.

No merge, PR, Unity/build/runtime test, dashboard publication or Drive mirror refresh was performed. Runtime tests are unnecessary for this docs-only repair. Dashboard and mirror synchronization remain the manager's outstanding operational follow-up, as recorded previously.

INTEGRATION DECISION: APPROVE
