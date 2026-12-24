The launcher keeps the Fell setting and tutorial progress through normal reopening and a return to the shipped launcher. All three previous blockers are resolved. I found no new blocker.

INTEGRATION DECISION: APPROVED

## Review scope

Reviewed detached `66082e5a219fb3c4510f99ad87a2bb4c075586ee` (code `a5e878d45a2b2a870aa50dcc12d4d5b24d51cbd8`). The delta from the second review changes only Core/Preferences.cs, Tests/PreferenceChecks.cs, WINDOWS-SMOKE-REPORT.md and routing-ledger.jsonl. The tip changes only the two records. No Desktop, page, server or smoke changes in this delta.

- First review of `46ef7f6a692f96fe1335c916ad049bd9f1081926` blocked downgrade loss of all shared settings. Recorded at `bc8b530c23e271db9081ac105337740707fc3353`.
- Second review of `4a6d54e291efe0213fc4df22642f4870e48f8710` cleared that loss and blocked the three cases below. Recorded at `78617301959efedf926477bae2c8f20c2c823e19`.

## Findings from replay

1. **Resolved, startup locks.** Hold either file exclusively only while generating Bootstrap, release it and send two page changes, one to each file. The previous Core returned true twice and lost the locked file's original settings. The final Core returned false twice in both cases, preserved those settings, saved the other edit and resumed normal saving on a fresh opening.
2. **Resolved, failed migration.** Put OFF in preferences.json and stale ON separately. Make auto-fell.json.tmp a directory and change only the theme. Both versions reported failure. The previous version reopened ON. The final version reopened OFF with the new theme. Denying deletion during value removal also kept the authoritative OFF. Preventing the second replacement left the old shared settings intact. With a separate setting the first write took effect. With an inline setting the shared copy retained precedence.
3. **Resolved, combined message size.** Use shipped Store to fill preferences.json to exactly 1,048,576 bytes with a tutorial string, keep OFF separately and switch ON. The generated snapshot was 1,048,608 characters. The previous Core rejected it. The final Core saved both and refused a message above 12,582,912 characters. File limits remain independent.

## Older-launcher compatibility

**No further guard is needed for the shipped launcher** at `fdb5702bbb44ce74dc2ee677932dd3209c042ce0`. For both OFF and ON, its actual reader saw all seven original strings. I changed the theme and flipped the toggle through its generated script. Returning to the new launcher kept the edited theme, six other strings and the last toggle from the new launcher. The shipped page cannot persist a toggle change. Explicit removal in the new launcher deleted the separate file both times.

For both values, the eight-key test format from 46ef7f6a loaded correctly and a successful save restored compatibility. Until that save, the shipped reader still rejects that test file and could overwrite it. This predates the delta and requires a file produced by the interim build. The shipped launcher cannot be retroactively changed.

## Remaining behaviours and severity

- **Low, session-only edits after an unread file.** Releasing the lock does not make an incomplete page snapshot safe. That file's edits are lost on reopening with a warning on failed save. Base could silently replace unread data. The new protection is appropriate. A readable damaged or oversized file may still be replaced, as at base.
- **Low, unread inline value.** Lock the eight-key shared file at startup, release it and save ON separately. Store reports false and the previously authoritative OFF wins on reopening. Confirmed in the probe. This combination did not exist at base. Preserving unread progress and the authoritative value is preferable to guessing which edit won.
- **Low, warning timing.** Home.OpenMapAsync creates a new Preferences for every view, including Reopen the map after disposal. ManagementView installs Bootstrap before navigation, blocks reload and routes preference messages through RackWalk.Parse to the same object's Store. False invokes WarnAboutStorage. As at base, the warning waits for a failed save and appears once per desktop window. Reopening the map resets the read flags but does not reset storageWarned. A second failure in that window gets no second dialog.
- **Low, sudden power loss.** Temporary writes and replacement without a forced disk flush already existed at base. The two files can reflect different moments after interruption. A power cut could damage data. No claim of crash-proof storage.
- **Low, unknown names.** Base also rejects the entire file on an unknown key. The same risk extends to the separate file. Future additions should keep both key sets compatible. Current normal saves respect the shipped set.
- **Informational.** Quote history was absent from the base allowlist and remains absent. With one quote there is no visible change. Memory exhaustion can prevent opening the woodland, a material environmental failure outside this delta. The server is unchanged from base. I did not establish a base reproduction under identical memory pressure. The report records no HTTP 409 in completed runs. There is no evidence of a change from base.

## Windows smoke and records

**Low, intermittent smoke reliability.** The base log already shows a map timeout. The later WebView2 overlap diagnosis remains plausible and its exact cause at base is unproven. The prior review recorded 12/12 successful rapid real-window openings. This does not exclude a rare player failure. The script reports its failures. I found no false success.

I inspected the two handoff records against the diff and logs. Their final counts and repair descriptions agree. Read the report's warning wording as once per window and its smoke attribution as an assessment. The diagnostic run listing all failures continued after errors and exited zero. Its 213 passes and 14 failures out of 227 are evidence of failure. The unchanged test runner stops on the first failure.

## Checks I ran

- Clean detached checkout, temporary Git exports, SDK 8.0.134, Release, one worker, shared compilation disabled. Four builds of launcher code with zero warnings and errors. Windows tests 227/227. Replacing only Preferences.cs with 4a6d54e2 gave 70 passes then failure reporting a short preferences.json lock.
- Independent synthetic probe using the three real Core assemblies in separate load contexts and their generated Bootstrap in Node with simulated Storage. Final **29/29**, previous **23/29**, shipped **4/8** on the reduced control set using the new requirements. The four shipped mismatches were the two lock cases, inline migration and combined setting. Base has no separate setting support and drops the unknown inline format.
- Final counts include four lock and reopening checks, one failed move, three size checks, six downgrade/removal/inline checks, two interrupted writes, one failed deletion, one unread inline case, ten damaged-file isolation cases and one named woodland sentinel checking contents, timestamp and directory entries. External logs are `final-a09dd-probe.log` and `final-a09dd-suite.log`.

## Evidence inspected separately

Builder logs show 227/227 launcher checks, 22/22 round trip, 30/30 desktop persistence, 25/25 desktop Scenario 1 and 3/3 smoke runs with kill, close and return all passing (9/9). All five final desktop and smoke guards reported 204 identical restored entries and job exit 0. Earlier Edge logs show 40/40 at 1280x720 and 40/40 at 1920x1080. No page or server change since those runs.

I ran no desktop, guard, smoke, Edge, Linux-only, Unity, real woodland load, installed package or power-loss test. I simulated stopping between writes by blocking the second replacement. Warning and Reopen behaviour were checked in source. No owner data was used. No review process remains.
