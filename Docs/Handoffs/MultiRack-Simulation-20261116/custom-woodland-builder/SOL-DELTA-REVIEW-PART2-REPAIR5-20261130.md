# Independent delta review — Custom Woodland Builder Part 2, Repair Cycle 5

INTEGRATION DECISION: NEEDS CHANGES — D-030: IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES — NOT merged to integration/2d-sim or main.

Gate G2 with a G3 test-integrity check. Both named Cycle 4 residuals pass their requested cases. Finding C remains open because `view.annualHistory = null` replaces the last good frame and throws on both plain and server-compacted replies. It also triggers the Money switch's local reset before the renderer throws. Findings A and B retain their prior acceptance. Integrated verification and owner acceptance are pending.

| Revision | SHA |
| --- | --- |
| [Candidate docs HEAD](https://github.com/jermur788/CCF/commit/d1769ad811336d8164d68496526870bbb3ac0d6a) | `d1769ad811336d8164d68496526870bbb3ac0d6a` |
| [Candidate code](https://github.com/jermur788/CCF/commit/f1c6edd07c73ada96ebf412262678cd06d96ecc0) | `f1c6edd07c73ada96ebf412262678cd06d96ecc0` |
| Reviewed base | `2d41cb21b300b39a15e4b859a661e73913ac4820` |
| Review-branch parent | `2fff5b5b631896840d27f62325172b306f3fcb70` |
| Integration base and GitHub integration ref | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Protected GitHub main ref | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Latest canonical-context change in candidate ancestry | `62e39ec621e38a84030c08b35a171e297056c9ed` |

## Reviewer provenance

| Stage | Model and effort | Evidence |
| --- | --- | --- |
| Requested | Fresh independent Sol reviewer, separate provider and model from the Claude Opus 5.5 builder | Coordinating task packet and reviewer thread title. The packet visible here does not give a requested effort. |
| Selected | `codex_3` / `gpt-6.2-sol` | T3 launch thread record. The selected-effort field was unavailable in the thread readback. |
| Resolved | `codex_3` / `gpt-6.2-sol` | T3 run ordinal 1. No separate resolved-effort field was exposed. |
| Executed | GPT-6.2 Sol, medium | Active Codex harness. T3 `executedModel` was null while running. |

T3 reported no parent or subagent relationship. I performed the review directly, without delegation. Thread ID `mcp:launch:32b536ef28a8d724f7808fea30a9ba61b52f12dc94e447b67a11df81a42244ad`. [CWB Part 2 Repair Cycle 5 — independent delta review (Sol)](t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:launch:32b536ef28a8d724f7808fea30a9ba61b52f12dc94e447b67a11df81a42244ad)

## Verification

| Criterion | Result | Evidence |
| --- | --- | --- |
| 1. Exact delta and protected refs | PASS | Five paths and +784/−40, matching the packet. Candidate clean at the pinned HEAD. Integration and main matched the protected SHAs at start and pre-push. See `fence.log`, `refs-pre-push.log` and post-push readback. |
| 2. Species and events residual | PASS | 12 independent corruptions per format, 24/24. Every tested real HTTP 200 preserved five reference identities and JSON bytes, showed the ordinary alert, cleared busy and produced zero page errors. See the exact table below and `live-final-{plain,native}.log`. |
| 3. Caller-refusal residual | PASS | 5/5 live command cases for `fallenDeadwood = null`. Direct and lane-read Money, Queue with both optional steps enabled, Spot Clear 200, and Spot Clear actual 409. All retained the frame and drafts and stopped before follow-ups. For the distinct annual-history corruption, see the blocker below. |
| 4. Node, negative control and walker | PASS | 252 passed, 0 failed, 0 skipped. The 231 non-root schema nodes gave 1,704 corruption cases. By diff, no Cycle 4 assertion was removed or weakened. The base export had 175 passed and 4 failed (C16–C19), exit 1. Its C16 threw on `species.find` and C17 announced false Money success. C18 and C19 lacked the read-failure alert. Boolean validation removed in a temporary module export gave 248 passed and 4 failed, exit 1, including the three boolean walker nodes and C11. See `node.log`, `negative.log`, `walker-control.log` and `schema-inventory.log`. |
| 5. Matrix and genuine populated records | PASS | 270/270 captured frames accepted, 0 refusals, 252 plain and 18 native compact, decoded twice. Separately, nine genuine server bodies accepted, seven after real Execute and two after Approve. Six post-Execute bodies contain both a real event and a matching prune record, including one native compact. See `matrix-validate.log`, `execute-http.log`, `execute-native-http.log` and both validation logs. |
| 6. Schema and consumer audit | FAIL | `annualHistory` is optional at the parent, but two always-run renderer functions dereference it. Independently reproduced false acceptance in both reply formats. The named nested list and record checks and the absence of `scotsPine.species` were confirmed. |
| 7. Build and committed Chromium run | PASS | SDK 8.0.133 build, 0 warnings and 0 errors. 1920 × 1080 result **41 passed, 0 failed** (static 1, full 35, restart/load 5). Zero unexpected console/runtime/network errors and two expected preview 409s. Native `birch-species-null` and `events-null` controls started with HTTP 200, `tablesCompacted: true`, 440,723 bytes each. The native Money result kept the draft and produced only the read-failure announcement. Clean Re-read cleared the alert and displayed Money On. See `ui-build.log`, `run.log` and screenshots. |
| 8. Command ordering, fence and handoff | FAIL | The named refusal paths stop correctly, and the snapshot/publish ordering is correct for data the validator rejects. Both Money paths still reset local state for a malformed payload that passes the schema. Browser runtime contradicted the handoff's whole-frame coverage claim. No wire format, server, simulation, forestry, save or build-source delta. |
| Integration, full integrated gates and dashboard | NOT TESTED | Review worktree only. Scope excluded integrated qualification and project/dashboard state writes. Dashboard synchronization remains outstanding for the coordinator. |

## Independent live controls

Re-read used a real page and real response in each case. The probe intercepted the reply after receipt and before JSON decoding. The initial lane reply on the dense five-lane woodland was natively compact, 296,512 bytes. The two-lane direct view was plain, 749,426 bytes. The independent browser probes finished 16 passed and 2 failed on plain replies, and 13 passed and 2 failed on native compact replies. The four failures are the two annual-history reproductions on each format. The snapshot checked `standOverview`, `view`, `scenes`, `stage4` and `ecology`.

| Changed field or collection | Plain | Native compact |
| --- | --- | --- |
| `ecology.birchAlder.species = null`, dictionary, `[null]` | 3/3 PASS | 3/3 PASS |
| `ecology.scotsPine.recruits = null`, `accounts` dictionary or `[null]`, `site.modifiers = null` | 4/4 PASS | 4/4 PASS |
| `view.events = [null]`, `[1]`, dictionary | 3/3 PASS | 3/3 PASS |
| Real executed event copied into `view.events`, then removed `executionKey` or `areas` | 2/2 PASS | 2/2 PASS |
| `view.annualHistory = null` | FAIL | FAIL |

For the caller tests I invoked the normal exported handlers in the real page, seeded local drafts, and recorded all requests and live announcements. Only the replacement's `stage4.areas[0].canopy.fallenDeadwood` was changed. The Spot Clear 409 control deliberately increased the outgoing plan-state revision to get the actual `PlayerPlanStateStale` server refusal before changing that reply.

| Case | Observed requests | Result |
| --- | --- | --- |
| Money direct, 753,785-byte HTTP 200 | Money POST only | PASS. Both drafts, selections and Money state kept. No success announcement or preview, history or structure read. |
| Money lane read, 266,506-byte native compact HTTP 200 | Money POST, overview GET, lane GET | PASS. Same frame and local state, same alert, no follow-up requests. |
| Queue direct with Shelter and Spot Clear ticked, 740,059-byte HTTP 200 | Plant POST only | PASS. Draft kept, `plantResult` null, no Shelter or Spot Clear POST and no queue success or preview. |
| Spot Clear direct, 740,033-byte HTTP 200 | Spot Clear POST only | PASS. Draft kept, `spotResult` null, no placeholder success or preview. |
| Spot Clear direct, 740,162-byte HTTP 409 | Spot Clear POST only | PASS. Same outcome. The 409 was counted separately from unexpected network errors. |

All five caller controls preserved the five frame identities and bytes, announced only the ordinary read failure, and ended with `busy` and `queueRunning` false. A real accepted command can advance server state before its replacement is refused by the client. The committed browser run confirmed that a clean Re-read recovers the server's new Money state. The earlier attempts at the independent Queue probe using an invalid species value and then a too-close point were setup failures. The final result used a legal `sessile-oak` location and actual HTTP 200.

## Blocking reproduction and source audit

1. Open a live two-lane custom woodland and click Re-read. Intercept the valid HTTP 200 `api/multi/view` body, set `view.annualHistory = null`, and leave all other members alone.
2. Repeat in a five-lane custom woodland, changing the matching native compact lane response after checking `tablesCompacted === true`.
3. Both reproductions changed the frame references and JSON, showed no ordinary read-failure alert, and emitted `TypeError: Cannot read properties of null (reading 'length')` from `renderHistory` at `panels/work-plan.js:466` through `publishPayload`. Busy eventually cleared. Injecting the same field on each of the two Money replacement paths also changed local drafts/selections, published the bad frame and threw with no alert.
4. `api.js:255` declares `annualHistory: opt(list(YEAR_RECORD))`. The real renderer always calls `renderHistory` and the pane buttons independently read `view.annualHistory.length` at `panels/work-plan.js:773`. The C# projected DTO carries a non-nullable list, and `TailOf(..., 0)` returns an empty list in bounded replies. Make the collection required at publication and cover null and absence on both formats. C13 currently treats absence as a positive case and its renderer stand-in omits that production dereference. Preserve the valid empty-list case and move absence out of that optional-fixture assumption.

The new declarations cover the structural dereferences of pending and approved order lists, event/annual-history area entries, prune-log entries, the options and cause-label records, and the three Phase 2 collections used together by the receipt. Some record leaves still use display fallbacks or read numeric/text values loosely, including account counts and pine moisture modifier values. The test claims should be limited to declared-node coverage. I found no `scotsPine.species` consumer, no field in the Scots pine wire contract and no `species` in the 234 captured frames with a pine section. Pine consumers use recruits, accounts and site modifiers. The boolean checker uses a strict type test. The schema contains zero `any` nodes, though the old unused switch branch, comment and walker filter remain.

For the cases the schema rejects, direct `applyOrRefreshFrame` validates before its callback. The lane path awaits a decoded and checked paired frame and verifies the request generation before the callback. Queue breaks before reporting or sending its next operation and clears both flags in `finally`. Spot Clear and Money exit before announcing success or scheduling follow-up reads. Money and Spot Clear release busy after the command response, before lane refresh, as before. Release acts once and the named live cases all settled. Concurrent user interaction during the lane refresh was not forced. Other refresh callers named in the implementation handoff, especially New Woodland and Load, remain outside the changed file set and may reset local state or announce after a refused replacement.

## Genuine execution evidence

In an isolated built-in MA-1 session at Year 0, I queued Prune for `MA-B-001`, approved the plan and sent Execute using the approval's fence, plan ID and execution key. Execute, View, paired-lane and single-lane replies each had one real event and one prune record with the same execution key. In a separate dense five-lane custom session at Year 1, I executed a real Prune on `MA-A-0001`. Its three-lane 444,307-byte HTTP 200 was natively compact and contained both records. Its single-lane plain reply also contained both. The five-lane Execute command reply carried the event and set `pruneLogTruncated: true` with an empty list. All accepted. No C# contract inference was needed for these shapes. This run does not cover every executed plan variation or populated accounts/recruits configuration.

## Reproduction commands and scope

The candidate worktree was read-only for tracked files. The .NET build used its ignored outputs. Fixture copies, saves, captures, Node exports and scripts stayed in the external evidence directory. Launch scripts isolated `XDG_DATA_HOME`, used ephemeral listeners, rejected the three protected port numbers and stopped their own processes. The committed driver ran the full and restart phases with separate server instances. Existing stale servers were left alone.

```bash
W=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CustomWoodland-UI-V3-20261130
P=Tools/MultiRackSitkaP1Lab
E=/home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review5-20261130
M=/home/jer/.ccf-orch/evidence/custom-woodland-part2-delta-review4-20261130
N=/home/jer/.local/share/vite-plus/bin/node
B=/home/jer/.ccf-orch/evidence/custom-woodland-part2-sol-20261130/browser-bin
cd "$W"
git status --porcelain=v1 -b
git diff --name-status 2d41cb21..d1769ad8
git diff --stat 2d41cb21..d1769ad8
git diff --check 2d41cb21..d1769ad8
git diff -U1 2d41cb21..d1769ad8 -- '*/compact-frame.test.mjs'
git fetch --no-tags origin main
git show FETCH_HEAD:Docs/Project/coordination/active-tasks.md
git ls-remote origin refs/heads/main refs/heads/integration/2d-sim \
  refs/heads/feat/multi-2d-custom-woodland-builder-ui-v3-v1 \
  refs/heads/review/multi-2d-custom-woodland-builder-ui-v3-v1
git merge-base HEAD origin/integration/2d-sim
"$N" --test "$P"/tests/custom-woodland-ui/*.test.mjs
git archive 2d41cb21 "$P/src/Ui/multi" | tar -x -C "$E/negative"
CWB_MULTI_ROOT="$E/negative/$P/src/Ui/multi" "$N" "$P/tests/custom-woodland-ui/compact-frame.test.mjs"
git archive d1769ad8 "$P/src/Ui/multi" | tar -x -C "$E/walker-control"
sed -i "/if (typeof value !== 'boolean') unreadableLaneData/d" "$E/walker-control/$P/src/Ui/multi/api.js"
CWB_MULTI_ROOT="$E/walker-control/$P/src/Ui/multi" "$N" "$P/tests/custom-woodland-ui/compact-frame.test.mjs"
(cd "$M" && "$N" validate-matrix.mjs "$W/$P/src/Ui/multi")
cd "$W/$P"
/home/jer/.dotnet-8.0.133/dotnet build src/Ui/SitkaP1.Ui.csproj
CWB_VIEWPORTS="1920 1080 vp1920" NODE="$N" \
  EDGE="$B/chrome-headless-shell-linux64/chrome-headless-shell" \
  LD_LIBRARY_PATH="$B/local-libs/usr/lib/x86_64-linux-gnu" \
  bash tests/custom-woodland-ui/run-custom-edge.sh "$E"
cd "$E"
python3 -u execute_probe.py
"$N" validate_executed.mjs "$W/$P/src/Ui/multi"
python3 -u execute_native.py
"$N" validate_executed_native.mjs "$W/$P/src/Ui/multi"
"$N" schema-inventory.mjs
python3 -u launch_live.py plain
python3 -u launch_live.py native
```

The feature diff is limited to `api.js`, `commands.js`, `compact-frame.test.mjs`, `drive-custom.mjs` and `IMPLEMENTATION-HANDOFF-PART2.md`. C#, Assets, Packages, ProjectSettings, wwwroot, Docs/Project, roadmap and build files are outside the delta. The live main coordination file was fetched at task start. This review used the packet's pinned review lane.

Full Unity, Core and save suites, 1280 × 720, module reconstruction and the broader 2D gate were outside this run. No independent live 409 Money or 3+ lane Queue/Spot Clear result is claimed. The committed Node cases cover lane and direct Queue/Spot paths. The review handoff is the only tracked file added in the review lane.
