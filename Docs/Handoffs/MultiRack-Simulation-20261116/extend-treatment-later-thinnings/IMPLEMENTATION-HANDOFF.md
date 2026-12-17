# Extend Treatment on second and later thinnings: implementation handoff

- Feature branch: `feat/multi-2d-extend-treatment-later-thinnings-20261217`, code commit `840a2df6c1cf5b3261f4af329ece776b2b719bc9`
- Base: `integration/2d-sim` at `4e9f838d7fa9c87baae062227ccb6517e4b80547`
- Status: independently reviewed, APPROVED (`INDEPENDENT-REVIEW.md`). **Not merged.** Combining needs the owner's go-ahead.

## Cause

There was no "first thinning only" rule. Competitor removals were proposed only around newly proposed Crop Trees. By the second thinning a target rack already has its Crop Trees, so nothing was proposed.

## Rule as built

- A target is on a later thinning when the saved Work Plan event record shows an executed Fell in that rack in an earlier year. Natural deaths, storm losses and genesis rack clearance do not count.
- On a later thinning, the target's standing Crop Trees, including ones marked by hand, are release centres too. Their marks never change.
- Each rival belongs to its nearest Crop Tree. This year's pending, approved and felled cuts count once toward the thinning quota and toward the 40% basal-area cap, so a repeat preview after Accept adds nothing.
- First-thinning proposals, comparability bands, caps, extraction racks, Prune protections, Pending-only staging, Quick-Mark and the save format are unchanged.

This is a simplified gameplay rule, not a measured forestry prescription.

## Result (Scenario 1 Replica, Rack 1 to Rack 2, six sample removals each time)

| Thinning | Year | Removals on base | Removals now |
|---|---|---|---|
| First | 0 | 6 | 6 (same trees) |
| Second | 5 | 0 | 4 |
| Third | 10 | 0 | 4 |

## Verification on the code commit (SDK 8.0.133)

| Check | Result |
|---|---|
| Solution and UI Release builds | 0 warnings, 0 errors each |
| Core tests, direct runner | 507/507 (base 505/505) |
| Module graph | PASS, acyclic, 1 script tag |
| Extend Treatment API suite | 89 passed (base 70); the new section fails without the fix |
| Preview rings; wave4-followup | 18 assertions; 1/1 |
| `git diff --check`; `.p0ref` SHA-256; protected ports | clean; unchanged; free |

The full 2D gate script was not run; the packet asked for the checks above.

## Known gaps

- A comparable rack that already has Crop Trees but was never felled still shows zero removals without a reason, as on the base (review Note 1).
- Review Notes 2 and 3 are older issues outside this change.

## Routing record

| Role | Provider / model / effort | Commit | Result |
|---|---|---|---|
| Coordinator | claudeAgent / claude-opus-5-5 / medium | n/a | done |
| Builder | codex / gpt-6.3-astra / high | `840a2df6` | done |
| Reviewer | claudeAgent / claude-opus-5-5 / high | `840a2df6` | approved |
